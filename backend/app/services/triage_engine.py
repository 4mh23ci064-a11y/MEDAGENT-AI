import asyncio
import json
import re
from typing import Any, Dict, List, Optional, Tuple

from .agent_engine import agent_engine
from .rag_engine import rag_engine
from .safety_engine import safety_engine

# Triage tier ordering so deterministic red-flag screening can never be downgraded
TIER_RANK = {
    "GENERAL": 1,             # Self-care
    "CONTACT_HEALTHCARE": 2,  # Non-urgent
    "PROMPT_EVALUATION": 3,   # Urgent
    "POTENTIAL_EMERGENCY": 4, # Emergency
}

TIER_TO_CATEGORY = {
    "GENERAL": "Self-care",
    "CONTACT_HEALTHCARE": "Non-urgent",
    "PROMPT_EVALUATION": "Urgent",
    "POTENTIAL_EMERGENCY": "Emergency",
}

CATEGORY_TO_TIER = {
    "self-care": "GENERAL",
    "non-urgent": "CONTACT_HEALTHCARE",
    "urgent": "PROMPT_EVALUATION",
    "emergency": "POTENTIAL_EMERGENCY",
}

TIER_BADGES = {
    "GENERAL": ("🟢 Self-care / General Guidance", "emerald"),
    "CONTACT_HEALTHCARE": ("🟡 Non-urgent — Consult Healthcare Professional", "amber"),
    "PROMPT_EVALUATION": ("🟠 Urgent — Prompt Medical Evaluation", "orange"),
    "POTENTIAL_EMERGENCY": ("🔴 Emergency — Seek Immediate Care", "red"),
}

AUTHORITATIVE_DOMAINS = (
    "who.int",
    "mohfw.gov.in",
    "icmr.gov.in",
    "icmr.nic.in",
    "nhp.gov.in",
    "nhs.uk",
    "cdc.gov",
    "medlineplus.gov",
    "nih.gov",
    "ncbi.nlm.nih.gov",
    "mayoclinic.org",
    "clevelandclinic.org",
)

# Validated baseline authoritative references by symptom domain (used only when live search is unavailable)
ESTABLISHED_REFERENCES = {
    "headache": {"name": "MedlinePlus – Headache", "url": "https://medlineplus.gov/headache.html", "type": "Established Reference"},
    "fever": {"name": "WHO / NHS – Fever Guidance", "url": "https://www.nhs.uk/conditions/fever-in-adults/", "type": "Established Reference"},
    "chest": {"name": "CDC – Heart Attack & Chest Pain Warning Signs", "url": "https://www.cdc.gov/heart-disease/about/heart-attack.html", "type": "Established Reference"},
    "breathing": {"name": "NHS – Shortness of Breath", "url": "https://www.nhs.uk/conditions/shortness-of-breath/", "type": "Established Reference"},
    "abdominal": {"name": "MedlinePlus – Abdominal Pain", "url": "https://medlineplus.gov/abdominalpain.html", "type": "Established Reference"},
    "vomiting": {"name": "NHS – Vomiting in Adults", "url": "https://www.nhs.uk/conditions/vomiting-in-adults/", "type": "Established Reference"},
    "dizziness": {"name": "NHS – Dizziness", "url": "https://www.nhs.uk/conditions/dizziness/", "type": "Established Reference"},
    "rash": {"name": "MedlinePlus – Rashes", "url": "https://medlineplus.gov/rashes.html", "type": "Established Reference"},
    "allergy": {"name": "NHS – Anaphylaxis & Severe Allergic Reaction", "url": "https://www.nhs.uk/conditions/anaphylaxis/", "type": "Established Reference"},
    "bleeding": {"name": "MedlinePlus – Bleeding First Aid", "url": "https://medlineplus.gov/bleeding.html", "type": "Established Reference"},
    "neuro": {"name": "CDC – Stroke Signs and Symptoms", "url": "https://www.cdc.gov/stroke/signs-symptoms/index.html", "type": "Established Reference"},
    "cough": {"name": "NHS – Cough & Cold Guidance", "url": "https://www.nhs.uk/conditions/cough/", "type": "Established Reference"},
}


class SymptomTriageEngine:
    """
    Evidence-based Symptom Triage Pipeline:
    Input Validation -> Symptom Extraction -> Clinical Red-Flag Screening ->
    Knowledge Retrieval (RAG + Google Search Grounding) -> Evidence-Based Triage ->
    AI Response Generation -> Safety Validation -> Structured Dashboard Payload.
    """

    def _validate_and_normalize_input(
        self,
        primary_symptom: str,
        duration_days: Optional[int],
        severity: int,
        red_flag_symptoms: List[str],
        associated_symptoms: List[str],
        follow_up_answers: Optional[Dict[str, str]],
    ) -> Tuple[str, int, int]:
        cleaned = (primary_symptom or "").strip()
        if not cleaned:
            cleaned = "General symptom consultation"
        safe_duration = max(0, min(int(duration_days or 1), 3650))
        safe_severity = max(1, min(int(severity or 5), 10))
        return cleaned, safe_duration, safe_severity

    def _extract_symptoms(
        self,
        primary_symptom: str,
        red_flag_symptoms: List[str],
        associated_symptoms: List[str],
        follow_up_answers: Optional[Dict[str, str]],
    ) -> List[str]:
        extracted = [primary_symptom]
        extracted.extend([s for s in associated_symptoms if s])
        extracted.extend([s for s in red_flag_symptoms if s])
        if follow_up_answers:
            for k, v in follow_up_answers.items():
                if v and str(v).strip():
                    extracted.append(f"{k}: {str(v).strip()}")
        return extracted

    def _get_established_sources(self, text_lower: str, rag_docs: List[Dict[str, Any]]) -> List[Dict[str, str]]:
        sources: List[Dict[str, str]] = []
        seen_urls = set()

        for doc in rag_docs:
            for src in doc.get("sources", []):
                name = src.get("name") or src.get("title") or "Clinical Knowledge Base"
                url = src.get("url", "")
                if url and url not in seen_urls:
                    seen_urls.add(url)
                    sources.append({
                        "name": name,
                        "url": url,
                        "type": "Local Clinical KB",
                        "date": src.get("date", "Established Clinical Reference"),
                    })

        keyword_map = [
            ("headache", ["headache", "migraine", "head pain"]),
            ("fever", ["fever", "chills", "temperature", "pyrexia"]),
            ("chest", ["chest", "heart", "palpitation"]),
            ("breathing", ["breath", "wheez", "asthma", "shortness", "choking", "airway"]),
            ("abdominal", ["abdominal", "stomach", "belly", "tummy", "abdomen"]),
            ("vomiting", ["vomit", "nausea", "throwing up"]),
            ("dizziness", ["dizz", "vertigo", "lightheaded", "faint"]),
            ("rash", ["rash", "skin", "itch", "hives"]),
            ("allergy", ["allerg", "anaphylaxis", "swelling", "throat", "lip"]),
            ("bleeding", ["bleed", "blood", "hemorrhage"]),
            ("neuro", ["weakness", "numb", "slurr", "speech", "vision", "droop", "seizure", "confusion", "stroke"]),
            ("cough", ["cough", "cold", "sore throat", "runny nose", "flu"]),
        ]
        for key, words in keyword_map:
            if any(w in text_lower for w in words):
                ref = ESTABLISHED_REFERENCES[key]
                if ref["url"] not in seen_urls:
                    seen_urls.add(ref["url"])
                    sources.append({
                        "name": ref["name"],
                        "url": ref["url"],
                        "type": ref["type"],
                        "date": "Established Medical Reference",
                    })
        return sources[:5]

    async def _call_gemini_triage(
        self,
        combined_text: str,
        primary_symptom: str,
        duration_days: int,
        severity: int,
        red_flag_symptoms: List[str],
        associated_symptoms: List[str],
        follow_up_answers: Optional[Dict[str, str]],
        patient_context: Dict[str, Any],
        safety_result: Dict[str, Any],
        rag_docs: List[Dict[str, Any]],
        language: str,
    ) -> Tuple[Optional[Dict[str, Any]], List[Dict[str, str]], str]:
        """
        Generate structured clinical triage guidance via Gemini with low temperature (0.2).
        Attempts Google Search grounding when appropriate (non-emergency) to retrieve verified sources.
        Returns: (parsed_json_or_none, verified_web_sources, realtime_status)
        """
        client = agent_engine._gemini_client
        if not client:
            return None, [], "unavailable_fallback"

        from google.genai import types

        rag_context_lines = []
        for d in rag_docs:
            rag_context_lines.append(f"- {d.get('title', 'Condition')}: {d.get('summary', '')[:300]}")
        rag_context_str = "\n".join(rag_context_lines) if rag_context_lines else "No specific local KB match."

        age = patient_context.get("age", "Not specified")
        sex = patient_context.get("biological_sex", "Not specified")
        allergies = ", ".join(patient_context.get("allergies", [])) or "None reported"
        meds = ", ".join(patient_context.get("medications", [])) or "None reported"
        chronic = ", ".join(patient_context.get("chronic_conditions", [])) or "None reported"

        followup_str = json.dumps(follow_up_answers, ensure_ascii=False) if follow_up_answers else "None provided yet"

        is_emergency = safety_result.get("is_emergency", False)
        min_tier = safety_result.get("urgency_level", "GENERAL")

        system_instruction = (
            "You are MedAgent AI's clinical symptom triage assistant. "
            "Follow strict medical safety rules:\n"
            "1. NEVER claim a confirmed diagnosis. Use 'possible explanations' and clearly explain uncertainty.\n"
            "2. NEVER prescribe medications or specific dosages, and NEVER advise stopping prescribed medications.\n"
            "3. NEVER classify potentially dangerous symptoms (e.g., chest pain, breathing difficulty, severe bleeding, "
            "sudden neurological deficits, severe allergic swelling) as harmless self-care.\n"
            "4. If emergency warning signs exist, prioritize immediate emergency care (112 / 108 in India, 911 elsewhere), "
            "do NOT delay with unnecessary questions, and leave safe_self_care empty.\n"
            "5. If information is insufficient (e.g., user only enters 'headache' or 'fever'), ask targeted clinical follow-up "
            "questions (onset, location, severity, triggers, associated red flags) instead of jumping to a disease.\n"
            "6. Respond ONLY with valid JSON matching the exact schema requested. Do not wrap in markdown fences if avoidable."
        )

        user_prompt = f"""Analyze this symptom intake and return a JSON object:

PATIENT INTAKE:
- Primary Symptom: {primary_symptom}
- Duration: {duration_days} day(s)
- Severity: {severity}/10
- Selected Red Flags: {', '.join(red_flag_symptoms) or 'None'}
- Associated Symptoms: {', '.join(associated_symptoms) or 'None'}
- Follow-up Answers: {followup_str}
- Patient Profile: Age={age}, Sex={sex}, Allergies={allergies}, Medications={meds}, Chronic Conditions={chronic}
- Preferred Language: {language}

CLINICAL SCREENING FLOOR:
- Minimum Urgency Level: {min_tier} (Category: {TIER_TO_CATEGORY.get(min_tier, 'Self-care')})
- Deterministic Emergency Triggered: {is_emergency}

LOCAL CLINICAL KB CONTEXT:
{rag_context_str}

Return ONLY valid JSON with these exact keys:
{{
  "triage_category": "Emergency" | "Urgent" | "Non-urgent" | "Self-care",
  "symptom_summary": "Clear 1-2 sentence summary of reported symptoms, duration, severity, and patient risk context.",
  "follow_up_questions": ["Up to 4 targeted clinical questions (empty list if Emergency)"],
  "possible_explanations": ["2-4 educational possibilities with uncertainty clearly stated (NOT diagnoses)"],
  "recommended_next_steps": ["3-4 concrete, prioritized action steps"],
  "safe_self_care": ["General comfort/self-care measures ONLY if Non-urgent or Self-care; MUST be [] if Emergency or Urgent"],
  "warning_signs": ["Specific red-flag signs that require immediate emergency care (call 112 / 108 / 911)"],
  "when_to_consult_doctor": "Clear guidance on when and how soon to see a healthcare professional.",
  "uncertainty_note": "Brief statement on limitations of symptom-based guidance without physical exam or tests."
}}"""

        candidate_models = ["gemini-3.5-flash-lite", "gemini-3.5-flash"]
        web_sources: List[Dict[str, str]] = []
        realtime_status = "unavailable_fallback"
        raw_text = ""

        for model_name in candidate_models:
            # Try with Google Search grounding for non-emergencies to retrieve current authoritative sources
            if not is_emergency:
                try:
                    search_cfg = types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        temperature=0.2,
                        max_output_tokens=1100,
                        tools=[types.Tool(google_search=types.GoogleSearch())],
                    )
                    resp = await asyncio.wait_for(
                        client.aio.models.generate_content(
                            model=model_name,
                            contents=user_prompt,
                            config=search_cfg,
                        ),
                        timeout=6.0,
                    )
                    if resp and resp.text:
                        raw_text = resp.text
                        realtime_status = "retrieved"
                        # Extract verified grounding metadata URLs if present
                        try:
                            candidates = getattr(resp, "candidates", None) or []
                            if candidates:
                                gm = getattr(candidates[0], "grounding_metadata", None)
                                chunks = getattr(gm, "grounding_chunks", None) or []
                                for ch in chunks:
                                    web = getattr(ch, "web", None)
                                    if web and getattr(web, "uri", None):
                                        uri = web.uri
                                        title = getattr(web, "title", None) or uri
                                        is_auth = any(dom in uri.lower() for dom in AUTHORITATIVE_DOMAINS)
                                        web_sources.append({
                                            "name": title,
                                            "url": uri,
                                            "type": "Authoritative Real-Time Search" if is_auth else "Real-Time Search Grounding",
                                            "date": "Retrieved live",
                                        })
                        except Exception:
                            pass
                        break
                except Exception as search_err:
                    print(f"[TriageEngine] Search grounding unavailable on {model_name}: {search_err}")

            # Standard low-temperature JSON generation fallback
            try:
                std_cfg = types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.2,
                    max_output_tokens=1100,
                    response_mime_type="application/json",
                )
                resp = await asyncio.wait_for(
                    client.aio.models.generate_content(
                        model=model_name,
                        contents=user_prompt,
                        config=std_cfg,
                    ),
                    timeout=6.0,
                )
                if resp and resp.text:
                    raw_text = resp.text
                    realtime_status = "unavailable_fallback"
                    break
            except Exception as std_err:
                print(f"[TriageEngine] Model {model_name} failed: {std_err}")

        if not raw_text:
            return None, [], "unavailable_fallback"

        # Parse JSON safely
        try:
            cleaned = raw_text.strip()
            cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
            cleaned = re.sub(r"\s*```$", "", cleaned)
            parsed = json.loads(cleaned)
            if isinstance(parsed, dict):
                return parsed, web_sources[:5], realtime_status
        except Exception as parse_err:
            print(f"[TriageEngine] JSON parse error: {parse_err}")

        return None, web_sources[:5], realtime_status

    def _build_deterministic_fallback(
        self,
        primary_symptom: str,
        duration_days: int,
        severity: int,
        safety_result: Dict[str, Any],
        extracted_symptoms: List[str],
    ) -> Dict[str, Any]:
        """Safe, symptom-aware fallback when Gemini API is unavailable."""
        tier = safety_result["urgency_level"]
        category = TIER_TO_CATEGORY.get(tier, "Self-care")
        is_emergency = safety_result["is_emergency"]
        text_lower = " ".join(extracted_symptoms).lower()

        if is_emergency:
            return {
                "triage_category": "Emergency",
                "symptom_summary": f"Reported '{primary_symptom}' (severity {severity}/10, duration {duration_days} day(s)) with emergency warning signs.",
                "follow_up_questions": [],
                "possible_explanations": [
                    "These symptoms may indicate an acute, potentially life-threatening medical emergency requiring immediate in-person evaluation."
                ],
                "recommended_next_steps": [
                    "Call emergency medical services immediately (112 or 108 in India, 911 in US/Canada) or go to the nearest emergency department.",
                    "Do not drive yourself to the hospital.",
                    "Keep airways clear and stay with someone if possible while waiting for help.",
                ],
                "safe_self_care": [],
                "warning_signs": [
                    "Worsening chest pain, severe shortness of breath, fainting, confusion, uncontrolled bleeding, or sudden weakness/speech changes."
                ],
                "when_to_consult_doctor": "Seek emergency medical care immediately without delay.",
                "uncertainty_note": "Automated emergency screening cannot replace emergency medical assessment.",
            }

        # Targeted follow-up questions based on symptom domain
        questions = [
            f"When exactly did '{primary_symptom}' start, and did it begin suddenly or gradually?",
            "What makes the symptom better or worse?",
            "Have you noticed any new symptoms such as fever, dizziness, shortness of breath, or persistent vomiting?",
        ]
        if "headache" in text_lower:
            questions = [
                "Where is the headache located (one side, both sides, forehead, or back of head)?",
                "Did the headache come on suddenly like a thunderclap, or gradually?",
                "Do you have fever, stiff neck, vision changes, nausea, or sensitivity to light?",
            ]
        elif "fever" in text_lower:
            questions = [
                "What is your highest measured temperature, and how long has the fever lasted?",
                "Do you have cough, sore throat, body aches, rash, or painful urination?",
                "Are you able to keep fluids down comfortably?",
            ]
        elif "cough" in text_lower or "cold" in text_lower:
            questions = [
                "Is the cough dry or producing mucus/phlegm (and what color)?",
                "Are you experiencing shortness of breath, chest tightness, or wheezing?",
                "Do you have a fever or known asthma/respiratory conditions?",
            ]
        elif "abdominal" in text_lower or "stomach" in text_lower:
            questions = [
                "Where in the abdomen is the pain located (upper, lower right, lower left, or generalized)?",
                "Is the pain constant, cramping, or sharp, and is it related to eating?",
                "Do you have fever, persistent vomiting, diarrhea, or blood in your stool?",
            ]

        next_steps = [
            safety_result.get("guidance", "Monitor symptoms closely and consult a healthcare professional if they persist or worsen."),
            "Keep a brief log of symptom timing, severity, and any triggers.",
            "Seek prompt care if any warning signs develop.",
        ]
        self_care = []
        if category in ("Self-care", "Non-urgent"):
            self_care = [
                "Rest and maintain adequate hydration with water or oral rehydration fluids as tolerated.",
                "Avoid known triggers and do not take new medications without checking allergies and labels or consulting a pharmacist/doctor.",
            ]

        return {
            "triage_category": category,
            "symptom_summary": f"Reported '{primary_symptom}' for {duration_days} day(s) with rated severity {severity}/10.",
            "follow_up_questions": questions,
            "possible_explanations": [
                "Multiple benign or medical conditions can cause these symptoms; a clinician's evaluation is needed to determine the exact cause."
            ],
            "recommended_next_steps": next_steps,
            "safe_self_care": self_care,
            "warning_signs": [
                "Sudden worsening of pain, difficulty breathing, chest pain, confusion, fainting, persistent vomiting, or high fever."
            ],
            "when_to_consult_doctor": (
                "Seek medical evaluation today (urgent care or clinic)."
                if category == "Urgent"
                else "Consult a healthcare professional if symptoms persist beyond 2-3 days, worsen, or cause concern."
            ),
            "uncertainty_note": "General guidance only; not a medical diagnosis. Real-time AI/web retrieval was unavailable for this response.",
        }

    def _validate_and_enforce_safety(
        self,
        ai_data: Dict[str, Any],
        safety_result: Dict[str, Any],
    ) -> Tuple[Dict[str, Any], Dict[str, Any]]:
        """
        Safety Validation layer:
        - Never allows LLM to downgrade deterministic red-flag/urgency tier.
        - Allows LLM to escalate if it detects a higher clinical risk.
        - Strips home remedies / self-care if Emergency or Urgent.
        """
        det_tier = safety_result["urgency_level"]
        ai_cat_raw = str(ai_data.get("triage_category", "")).strip().lower()
        ai_tier = CATEGORY_TO_TIER.get(ai_cat_raw, det_tier)

        final_tier = det_tier if TIER_RANK[det_tier] >= TIER_RANK[ai_tier] else ai_tier
        final_category = TIER_TO_CATEGORY[final_tier]
        is_emergency = final_tier == "POTENTIAL_EMERGENCY"

        badge_text, color_code = TIER_BADGES[final_tier]

        updated_safety = dict(safety_result)
        updated_safety["urgency_level"] = final_tier
        updated_safety["triage_category"] = final_category
        updated_safety["is_emergency"] = is_emergency
        updated_safety["badge_text"] = badge_text
        updated_safety["color_code"] = color_code

        if is_emergency:
            ai_data["safe_self_care"] = []
            ai_data["follow_up_questions"] = []
            if not any("112" in s or "108" in s or "911" in s for s in ai_data.get("recommended_next_steps", [])):
                ai_data.setdefault("recommended_next_steps", []).insert(
                    0,
                    "Seek immediate emergency medical care: call 112 or 108 (India) / 911 (US/Canada) or go to the nearest emergency room.",
                )
        elif final_tier == "PROMPT_EVALUATION":
            ai_data["safe_self_care"] = []

        ai_data["triage_category"] = final_category
        return ai_data, updated_safety

    async def evaluate_async(
        self,
        primary_symptom: str,
        duration_days: Optional[int] = 1,
        severity: int = 5,
        red_flag_symptoms: Optional[List[str]] = None,
        associated_symptoms: Optional[List[str]] = None,
        follow_up_answers: Optional[Dict[str, str]] = None,
        patient_context: Optional[Dict[str, Any]] = None,
        language: str = "en",
    ) -> Dict[str, Any]:
        red_flags = red_flag_symptoms or []
        associated = associated_symptoms or []
        p_ctx = patient_context or {}

        # 1. Input Validation
        norm_symptom, norm_duration, norm_severity = self._validate_and_normalize_input(
            primary_symptom, duration_days, severity, red_flags, associated, follow_up_answers
        )

        # 2. Symptom Extraction
        extracted = self._extract_symptoms(norm_symptom, red_flags, associated, follow_up_answers)
        combined_desc = f"{norm_symptom}. Duration: {norm_duration} days. Severity: {norm_severity}/10. "
        if red_flags:
            combined_desc += "Red flags: " + ", ".join(red_flags) + ". "
        if associated:
            combined_desc += "Associated: " + ", ".join(associated) + ". "
        if follow_up_answers:
            combined_desc += "Follow-up details: " + "; ".join(f"{k}: {v}" for k, v in follow_up_answers.items() if v) + ". "

        # 3. Clinical Red-Flag Screening
        safety_result = safety_engine.evaluate(
            combined_desc,
            patient_context=p_ctx,
            severity=norm_severity,
            duration_days=norm_duration,
        )

        # 4. Relevant Medical Knowledge Retrieval (RAG)
        rag_docs = rag_engine.search(norm_symptom + " " + " ".join(associated), top_k=3)

        # 5 & 6. Evidence-Based Triage + AI Response Generation (with Google Search Grounding when appropriate)
        ai_data, web_sources, realtime_status = await self._call_gemini_triage(
            combined_text=combined_desc,
            primary_symptom=norm_symptom,
            duration_days=norm_duration,
            severity=norm_severity,
            red_flag_symptoms=red_flags,
            associated_symptoms=associated,
            follow_up_answers=follow_up_answers,
            patient_context=p_ctx,
            safety_result=safety_result,
            rag_docs=rag_docs,
            language=language,
        )

        if not ai_data:
            ai_data = self._build_deterministic_fallback(
                norm_symptom, norm_duration, norm_severity, safety_result, extracted
            )

        # 7. Safety Validation
        validated_report, final_safety = self._validate_and_enforce_safety(ai_data, safety_result)

        # Merge verified web sources + established clinical references (never fabricated)
        established = self._get_established_sources(combined_desc.lower(), rag_docs)
        all_sources = web_sources + [s for s in established if s["url"] not in {w["url"] for w in web_sources}]

        validated_report["medical_sources"] = all_sources[:6]
        validated_report["realtime_status"] = realtime_status
        validated_report["realtime_disclosure"] = (
            "Includes live-retrieved web references verified via Google Search grounding."
            if realtime_status == "retrieved" and web_sources
            else "Real-time web search unavailable or not applicable; guidance uses validated clinical triage rules and established medical references."
        )

        # Keep guidance concise & aligned with validated summary
        final_safety["guidance"] = validated_report.get("symptom_summary") or final_safety["guidance"]

        return {
            "assessment": final_safety,
            "triage_report": validated_report,
            "input_summary": {
                "primary_symptom": norm_symptom,
                "duration_days": norm_duration,
                "severity": norm_severity,
                "red_flags": red_flags,
                "associated_symptoms": associated,
                "extracted_symptoms": extracted,
            },
            "next_steps": validated_report.get("recommended_next_steps", []),
        }


triage_engine = SymptomTriageEngine()
