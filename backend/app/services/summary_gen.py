import asyncio
import json
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from .agent_engine import agent_engine


class SummaryGenerator:
    def generate_doctor_summary(
        self,
        messages: List[Dict[str, str]],
        patient_context: Optional[Dict[str, Any]] = None,
        triage_info: Optional[Dict[str, Any]] = None,
        chief_complaint: Optional[str] = None,
        duration_days: Optional[int] = None,
        severity: Optional[int] = None,
        report_findings: Optional[str] = None,
        doctor_info: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Produce a structured clinical SBAR + 10-section handoff summary for healthcare providers.
        Never invents missing patient data; clearly distinguishes patient-reported vs AI-interpreted info.
        """
        p_ctx = patient_context or {}
        t_info = triage_info or {}
        d_info = doctor_info or {}

        user_statements = [m.get("content", "").strip() for m in messages if m.get("role") == "user" and m.get("content")]
        combined_user_text = " | ".join(user_statements) if user_statements else ""

        patient_name = p_ctx.get("name") or "Not provided"
        age = p_ctx.get("age") if p_ctx.get("age") is not None else "Not provided"
        sex = p_ctx.get("biological_sex") or "Not provided"
        allergies_list = p_ctx.get("allergies") or []
        meds_list = p_ctx.get("medications") or []
        chronic_list = p_ctx.get("chronic_conditions") or p_ctx.get("conditions") or []

        allergies = ", ".join(allergies_list) if isinstance(allergies_list, list) and allergies_list else "None reported"
        medications = ", ".join(meds_list) if isinstance(meds_list, list) and meds_list else "None reported"
        chronic_conditions = ", ".join(chronic_list) if isinstance(chronic_list, list) and chronic_list else (str(chronic_list) if chronic_list else "None reported")

        final_complaint = (chief_complaint or "").strip() or (user_statements[0] if user_statements else "Not specified")
        urgency = (
            t_info.get("badge_text")
            or (t_info.get("triage_category") and f"{t_info.get('triage_category')} (from Triage)")
            or "Pending clinical evaluation"
        )

        dur_text = f"{duration_days} day(s)" if duration_days is not None else "Not specified"
        sev_text = f"{severity}/10" if severity is not None else "Not specified"
        summary_id = f"HND-{int(datetime.now().timestamp())}"
        generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

        handoff_sections = {
            "A_patient_overview": {
                "source": "Patient-Reported / Authorized Profile",
                "name": patient_name,
                "age": age,
                "biological_sex": sex,
                "emergency_contact": p_ctx.get("emergency_contact") or "Not provided",
            },
            "B_chief_complaint": {
                "source": "Patient-Reported",
                "complaint": final_complaint,
                "reason_for_consultation": d_info.get("reason") or "Clinical evaluation and professional guidance",
            },
            "C_symptoms_and_duration": {
                "source": "Patient-Reported",
                "reported_symptoms": combined_user_text[:600] if combined_user_text else final_complaint,
                "duration": dur_text,
                "severity": sev_text,
            },
            "D_relevant_medical_history": {
                "source": "Patient-Reported Profile",
                "chronic_conditions": chronic_conditions,
                "current_medications": medications,
                "known_allergies": allergies,
            },
            "E_available_medical_reports": {
                "source": "Extracted / Patient-Provided Report Findings",
                "findings": (report_findings or "").strip() or "No medical report findings attached.",
            },
            "F_important_findings": {
                "source": "AI-Synthesized Highlights (Requires Clinician Verification)",
                "highlights": [
                    f"Primary concern: {final_complaint}",
                    f"Reported duration: {dur_text} | Severity: {sev_text}",
                    f"Allergies flagged: {allergies}",
                ],
            },
            "G_ai_triage_assessment": {
                "source": "AI-Generated Triage Summary (Not a Diagnosis)",
                "urgency": urgency,
                "triage_notes": t_info.get("guidance") or "Automated intake summary only; requires in-person clinical assessment.",
            },
            "H_urgency_and_warning_signs": {
                "source": "Clinical Safety Screening",
                "warning_signs": t_info.get("warning_signs") or [
                    "Chest pain, severe shortness of breath, sudden weakness/numbness, confusion, uncontrolled bleeding, or fainting."
                ],
                "emergency_guidance": "If emergency warning signs develop, seek immediate emergency care (112 / 108 in India, 911 elsewhere).",
            },
            "I_questions_for_doctor": [
                "What are the most likely clinical explanations for these symptoms given my history?",
                "Which diagnostic tests or physical examinations do you recommend?",
                "What specific warning signs should prompt urgent or emergency care?",
                "Are any adjustments needed to my current medications or self-care?",
            ],
            "J_timestamp_and_source": {
                "handoff_id": summary_id,
                "generated_at": generated_at,
                "target_doctor": d_info.get("doctor_name") or "Not yet selected",
                "target_specialty": d_info.get("specialty") or "General Medicine",
                "target_facility": d_info.get("facility_name") or "Not specified",
                "label": "AI-generated clinical handoff summary requiring licensed professional review.",
            },
        }

        return {
            "summary_id": summary_id,
            "generated_at": generated_at,
            "patient_header": {
                "name": patient_name,
                "age": age,
                "allergies": allergies,
                "current_medications": medications,
            },
            "situation": {
                "chief_complaint": final_complaint,
                "urgency_classification": urgency,
                "consultation_focus": "Pre-appointment clinical synthesis for healthcare provider review",
            },
            "background": {
                "patient_reported_history": combined_user_text[:500] if combined_user_text else final_complaint,
                "known_conditions": chronic_conditions,
                "onset_timeline": f"Duration: {dur_text}, Severity: {sev_text}",
            },
            "assessment": {
                "ai_safety_triage": urgency,
                "key_symptoms_noted": [s.strip() for s in final_complaint.split(",") if len(s.strip()) > 2][:4],
                "safety_precautions": "AI-generated summary requiring direct physical examination and clinical validation.",
            },
            "recommendation": {
                "suggested_clinical_examinations": [
                    "Targeted physical examination and vital signs review (BP, HR, SpO2, Temp)",
                    "Diagnostic laboratory or imaging workup as clinically indicated",
                ],
                "questions_for_doctor": handoff_sections["I_questions_for_doctor"],
            },
            "handoff_sections": handoff_sections,
            "disclaimer": "AI-generated clinical handoff summary requiring professional review. This is not an official medical record or diagnosis.",
        }

    async def generate_handoff_async(
        self,
        messages: List[Dict[str, str]],
        patient_context: Optional[Dict[str, Any]] = None,
        triage_info: Optional[Dict[str, Any]] = None,
        chief_complaint: Optional[str] = None,
        duration_days: Optional[int] = None,
        severity: Optional[int] = None,
        report_findings: Optional[str] = None,
        doctor_info: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        base = self.generate_doctor_summary(
            messages=messages,
            patient_context=patient_context,
            triage_info=triage_info,
            chief_complaint=chief_complaint,
            duration_days=duration_days,
            severity=severity,
            report_findings=report_findings,
            doctor_info=doctor_info,
        )

        client = agent_engine._gemini_client
        if not client:
            return base

        try:
            from google.genai import types
            prompt = f"""Refine the AI-synthesized highlights and doctor questions for this pre-consultation handoff summary.
STRICT RULES:
- Use ONLY the provided patient data. NEVER invent symptoms, ages, labs, or diagnoses.
- Return valid JSON with keys: "highlights" (list of 3-4 concise clinical bullet strings) and "questions_for_doctor" (list of 3-4 focused questions).

DATA:
Chief complaint: {base['situation']['chief_complaint']}
Patient history: {base['background']['patient_reported_history']}
Known conditions: {base['background']['known_conditions']}
Medications: {base['patient_header']['current_medications']}
Allergies: {base['patient_header']['allergies']}
Report findings: {base['handoff_sections']['E_available_medical_reports']['findings']}
Triage urgency: {base['situation']['urgency_classification']}"""

            cfg = types.GenerateContentConfig(
                temperature=0.2,
                max_output_tokens=512,
                response_mime_type="application/json",
            )
            resp = await asyncio.wait_for(
                client.aio.models.generate_content(
                    model="gemini-3.5-flash-lite",
                    contents=prompt,
                    config=cfg,
                ),
                timeout=10.0,
            )
            if resp and resp.text:
                cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", resp.text.strip())
                parsed = json.loads(cleaned)
                if isinstance(parsed.get("highlights"), list) and parsed["highlights"]:
                    base["handoff_sections"]["F_important_findings"]["highlights"] = parsed["highlights"][:4]
                if isinstance(parsed.get("questions_for_doctor"), list) and parsed["questions_for_doctor"]:
                    base["handoff_sections"]["I_questions_for_doctor"] = parsed["questions_for_doctor"][:4]
                    base["recommendation"]["questions_for_doctor"] = parsed["questions_for_doctor"][:4]
        except Exception as err:
            print(f"[SummaryGenerator] Gemini refinement fallback: {err}")

        return base


summary_generator = SummaryGenerator()
