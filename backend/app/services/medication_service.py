import asyncio
import difflib
import json
import os
import re
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
from google.genai import types

from .agent_engine import agent_engine
from .rag_engine import rag_engine

OPENFDA_LABEL_URL = "https://api.fda.gov/drug/label.json"
RXNAV_APPROX_URL = "https://rxnav.nlm.nih.gov/REST/approximateTerm.json"
RXNAV_SPELLING_URL = "https://rxnav.nlm.nih.gov/REST/spellingsuggestions.json"

# Verified Indian & Global brand-to-generic / active-ingredient reference map
# Used strictly for normalization & disambiguation — never assumes strength without confirmation.
BRAND_NORMALIZATION_MAP: Dict[str, Dict[str, Any]] = {
    "dolo": {"generic": "Paracetamol (Acetaminophen)", "fda_term": "acetaminophen", "country": "IN", "ingredients": ["Paracetamol"]},
    "dolo 650": {"generic": "Paracetamol (Acetaminophen)", "fda_term": "acetaminophen", "strength": "650 mg", "form": "Tablet", "country": "IN", "ingredients": ["Paracetamol"]},
    "crocin": {"generic": "Paracetamol (Acetaminophen)", "fda_term": "acetaminophen", "country": "IN", "ingredients": ["Paracetamol"]},
    "calpol": {"generic": "Paracetamol (Acetaminophen)", "fda_term": "acetaminophen", "country": "IN/UK", "ingredients": ["Paracetamol"]},
    "paracetamol": {"generic": "Paracetamol (Acetaminophen)", "fda_term": "acetaminophen", "country": "Global", "ingredients": ["Paracetamol"]},
    "acetaminophen": {"generic": "Acetaminophen (Paracetamol)", "fda_term": "acetaminophen", "country": "US/Global", "ingredients": ["Acetaminophen"]},
    "tylenol": {"generic": "Acetaminophen (Paracetamol)", "fda_term": "acetaminophen", "country": "US", "ingredients": ["Acetaminophen"]},
    "pan": {"generic": "Pantoprazole", "fda_term": "pantoprazole", "country": "IN", "ingredients": ["Pantoprazole"]},
    "pan 40": {"generic": "Pantoprazole", "fda_term": "pantoprazole", "strength": "40 mg", "form": "Tablet", "country": "IN", "ingredients": ["Pantoprazole"]},
    "pantocid": {"generic": "Pantoprazole", "fda_term": "pantoprazole", "country": "IN", "ingredients": ["Pantoprazole"]},
    "pantoprazole": {"generic": "Pantoprazole", "fda_term": "pantoprazole", "country": "Global", "ingredients": ["Pantoprazole"]},
    "pan d": {"generic": "Pantoprazole + Domperidone", "fda_term": "pantoprazole", "form": "Capsule", "country": "IN", "ingredients": ["Pantoprazole", "Domperidone"]},
    "cetzine": {"generic": "Cetirizine", "fda_term": "cetirizine", "country": "IN", "ingredients": ["Cetirizine"]},
    "okacet": {"generic": "Cetirizine", "fda_term": "cetirizine", "country": "IN", "ingredients": ["Cetirizine"]},
    "zyrtec": {"generic": "Cetirizine", "fda_term": "cetirizine", "country": "US/Global", "ingredients": ["Cetirizine"]},
    "cetirizine": {"generic": "Cetirizine", "fda_term": "cetirizine", "country": "Global", "ingredients": ["Cetirizine"]},
    "allegra": {"generic": "Fexofenadine", "fda_term": "fexofenadine", "country": "Global", "ingredients": ["Fexofenadine"]},
    "fexofenadine": {"generic": "Fexofenadine", "fda_term": "fexofenadine", "country": "Global", "ingredients": ["Fexofenadine"]},
    "augmentin": {"generic": "Amoxicillin and Clavulanate Potassium", "fda_term": "amoxicillin", "country": "Global", "ingredients": ["Amoxicillin", "Clavulanic Acid"]},
    "augmentin 625": {"generic": "Amoxicillin and Clavulanate Potassium", "fda_term": "amoxicillin", "strength": "500 mg / 125 mg", "form": "Tablet", "country": "IN/UK", "ingredients": ["Amoxicillin", "Clavulanic Acid"]},
    "amoxicillin": {"generic": "Amoxicillin", "fda_term": "amoxicillin", "country": "Global", "ingredients": ["Amoxicillin"]},
    "azithral": {"generic": "Azithromycin", "fda_term": "azithromycin", "country": "IN", "ingredients": ["Azithromycin"]},
    "zithromax": {"generic": "Azithromycin", "fda_term": "azithromycin", "country": "US", "ingredients": ["Azithromycin"]},
    "azithromycin": {"generic": "Azithromycin", "fda_term": "azithromycin", "country": "Global", "ingredients": ["Azithromycin"]},
    "combiflam": {"generic": "Ibuprofen + Paracetamol", "fda_term": "ibuprofen", "strength": "400 mg / 325 mg", "form": "Tablet", "country": "IN", "ingredients": ["Ibuprofen", "Paracetamol"]},
    "ibuprofen": {"generic": "Ibuprofen", "fda_term": "ibuprofen", "country": "Global", "ingredients": ["Ibuprofen"]},
    "advil": {"generic": "Ibuprofen", "fda_term": "ibuprofen", "country": "US", "ingredients": ["Ibuprofen"]},
    "brufen": {"generic": "Ibuprofen", "fda_term": "ibuprofen", "country": "IN/Global", "ingredients": ["Ibuprofen"]},
    "ecosprin": {"generic": "Aspirin (Acetylsalicylic Acid)", "fda_term": "aspirin", "country": "IN", "ingredients": ["Aspirin"]},
    "aspirin": {"generic": "Aspirin (Acetylsalicylic Acid)", "fda_term": "aspirin", "country": "Global", "ingredients": ["Aspirin"]},
    "glycomet": {"generic": "Metformin", "fda_term": "metformin", "country": "IN", "ingredients": ["Metformin"]},
    "glucophage": {"generic": "Metformin", "fda_term": "metformin", "country": "Global", "ingredients": ["Metformin"]},
    "metformin": {"generic": "Metformin", "fda_term": "metformin", "country": "Global", "ingredients": ["Metformin"]},
    "atorva": {"generic": "Atorvastatin", "fda_term": "atorvastatin", "country": "IN", "ingredients": ["Atorvastatin"]},
    "lipitor": {"generic": "Atorvastatin", "fda_term": "atorvastatin", "country": "US", "ingredients": ["Atorvastatin"]},
    "atorvastatin": {"generic": "Atorvastatin", "fda_term": "atorvastatin", "country": "Global", "ingredients": ["Atorvastatin"]},
    "amlong": {"generic": "Amlodipine", "fda_term": "amlodipine", "country": "IN", "ingredients": ["Amlodipine"]},
    "norvasc": {"generic": "Amlodipine", "fda_term": "amlodipine", "country": "US", "ingredients": ["Amlodipine"]},
    "amlodipine": {"generic": "Amlodipine", "fda_term": "amlodipine", "country": "Global", "ingredients": ["Amlodipine"]},
    "omez": {"generic": "Omeprazole", "fda_term": "omeprazole", "country": "IN", "ingredients": ["Omeprazole"]},
    "prilosec": {"generic": "Omeprazole", "fda_term": "omeprazole", "country": "US", "ingredients": ["Omeprazole"]},
    "omeprazole": {"generic": "Omeprazole", "fda_term": "omeprazole", "country": "Global", "ingredients": ["Omeprazole"]},
    "montair lc": {"generic": "Montelukast + Levocetirizine", "fda_term": "montelukast", "country": "IN", "ingredients": ["Montelukast", "Levocetirizine"]},
    "lisinopril": {"generic": "Lisinopril", "fda_term": "lisinopril", "country": "Global", "ingredients": ["Lisinopril"]},
    "levothyroxine": {"generic": "Levothyroxine", "fda_term": "levothyroxine", "country": "Global", "ingredients": ["Levothyroxine"]},
    "thyronorm": {"generic": "Levothyroxine", "fda_term": "levothyroxine", "country": "IN", "ingredients": ["Levothyroxine"]},
    "warfarin": {"generic": "Warfarin", "fda_term": "warfarin", "country": "Global", "ingredients": ["Warfarin"], "high_risk": True},
    "insulin": {"generic": "Insulin", "fda_term": "insulin", "country": "Global", "ingredients": ["Insulin"], "high_risk": True},
}

HIGH_RISK_KEYWORDS = {
    "warfarin", "insulin", "heparin", "methotrexate", "digoxin", "lithium",
    "chemotherapy", "clozapine", "amiodarone", "phenytoin", "carbamazepine",
    "morphine", "oxycodone", "fentanyl", "apixaban", "rivaroxaban",
}

# Verified clinical interaction pairs (active ingredient pairs)
VERIFIED_INTERACTIONS: List[Dict[str, str]] = [
    {
        "a": "paracetamol", "b": "acetaminophen",
        "severity": "Major (Duplicate Active Ingredient)",
        "why": "Both medicines contain the exact same active ingredient (paracetamol/acetaminophen). Taking them together can cause unintentional overdose and acute liver toxicity.",
        "symptoms": "Nausea, vomiting, loss of appetite, upper-right abdominal pain, yellowing of skin/eyes.",
        "next_step": "Do not combine duplicate paracetamol/acetaminophen products without checking total daily dose with a pharmacist or doctor.",
        "source": "FDA Acetaminophen Prescribing Information / CDSCO",
    },
    {
        "a": "ibuprofen", "b": "aspirin",
        "severity": "Major",
        "why": "Combining NSAIDs (ibuprofen) with aspirin increases gastrointestinal bleeding risk and ibuprofen may interfere with the antiplatelet cardioprotective effect of low-dose aspirin.",
        "symptoms": "Stomach pain, black/tarry stools, heartburn, unusual bruising or bleeding.",
        "next_step": "Consult your prescribing physician or pharmacist before taking ibuprofen alongside aspirin.",
        "source": "FDA Drug Label / NIH MedlinePlus",
    },
    {
        "a": "ibuprofen", "b": "warfarin",
        "severity": "Major",
        "why": "NSAIDs like ibuprofen inhibit platelet function and irritate the gastric mucosa, significantly raising bleeding risk when taken with warfarin.",
        "symptoms": "Unexplained bruising, nosebleeds, bleeding gums, blood in urine or dark stools.",
        "next_step": "Avoid combining unless specifically directed and monitored by your physician.",
        "source": "FDA Warfarin & Ibuprofen Prescribing Information",
    },
    {
        "a": "paracetamol", "b": "warfarin",
        "severity": "Moderate",
        "why": "Regular or high-dose paracetamol/acetaminophen can enhance the anticoagulant effect of warfarin and increase INR/bleeding risk.",
        "symptoms": "Easy bruising, prolonged bleeding from cuts, dark stools.",
        "next_step": "Discuss occasional vs regular use and INR monitoring with your clinician.",
        "source": "NHS / FDA Drug Label",
    },
    {
        "a": "metformin", "b": "alcohol",
        "severity": "Major",
        "why": "Excessive alcohol intake with metformin increases the risk of lactic acidosis and hypoglycemia.",
        "symptoms": "Unusual muscle pain, trouble breathing, dizziness, severe fatigue, coldness.",
        "next_step": "Limit or avoid alcohol while taking metformin and review with your doctor.",
        "source": "FDA Metformin Prescribing Information",
    },
    {
        "a": "lisinopril", "b": "ibuprofen",
        "severity": "Moderate",
        "why": "NSAIDs can reduce the blood-pressure-lowering effect of ACE inhibitors (lisinopril) and increase the risk of kidney function decline.",
        "symptoms": "Elevated blood pressure, swelling in ankles/feet, reduced urination.",
        "next_step": "Monitor blood pressure and consult your doctor or pharmacist before regular NSAID use.",
        "source": "FDA Lisinopril Label",
    },
    {
        "a": "cetirizine", "b": "alcohol",
        "severity": "Moderate",
        "why": "Both cause central nervous system depression, increasing drowsiness and impairing alertness.",
        "symptoms": "Marked drowsiness, slowed reaction time, dizziness.",
        "next_step": "Avoid alcohol and use caution when driving or operating machinery.",
        "source": "FDA Cetirizine / MedlinePlus",
    },
]

# Simple in-memory TTL cache for public non-PHI medicine lookups (1 hour)
_MED_CACHE: Dict[str, Tuple[float, Dict[str, Any]]] = {}
_CACHE_TTL_SEC = 3600


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")


def _clean_text(val: Any, max_len: int = 750) -> str:
    if isinstance(val, list):
        val = " ".join(str(x) for x in val if x)
    if not val:
        return ""
    s = re.sub(r"\s+", " ", str(val)).strip()
    if len(s) > max_len:
        s = s[: max_len - 3].rsplit(" ", 1)[0] + "..."
    return s


def _normalize_query(raw: str) -> Tuple[str, Optional[Dict[str, Any]]]:
    cleaned = re.sub(r"\s+", " ", raw.strip().lower())
    # Remove common dosage suffix tokens for lookup while keeping original
    if cleaned in BRAND_NORMALIZATION_MAP:
        return cleaned, BRAND_NORMALIZATION_MAP[cleaned]
    base = re.sub(r"\b(\d+\s*(mg|mcg|g|ml|iu)|tablet|tablets|tab|capsule|cap|syrup)\b", "", cleaned).strip()
    if base in BRAND_NORMALIZATION_MAP:
        return base, BRAND_NORMALIZATION_MAP[base]
    # Fuzzy match against known brand/generic keys
    close = difflib.get_close_matches(cleaned, list(BRAND_NORMALIZATION_MAP.keys()), n=1, cutoff=0.82)
    if close:
        return close[0], BRAND_NORMALIZATION_MAP[close[0]]
    return cleaned, None


class MedicationService:
    async def _fetch_openfda_label(self, term: str) -> Optional[Dict[str, Any]]:
        safe_term = re.sub(r'[^a-zA-Z0-9\s\-]', '', term).strip()
        if not safe_term:
            return None
        queries = [
            f'openfda.generic_name:"{safe_term}"',
            f'openfda.brand_name:"{safe_term}"',
            f'openfda.substance_name:"{safe_term}"',
        ]
        try:
            async with httpx.AsyncClient(timeout=5.5) as client:
                for q in queries:
                    resp = await client.get(OPENFDA_LABEL_URL, params={"search": q, "limit": 1})
                    if resp.status_code == 200:
                        data = resp.json()
                        results = data.get("results") or []
                        if results:
                            return results[0]
        except Exception as e:
            print(f"[MedicationService] OpenFDA lookup unavailable for '{term}': {e}")
        return None

    async def _fetch_rxnav_matches(self, term: str) -> List[str]:
        try:
            async with httpx.AsyncClient(timeout=4.5) as client:
                resp = await client.get(RXNAV_APPROX_URL, params={"term": term, "maxEntries": 4})
                if resp.status_code == 200:
                    data = resp.json()
                    cands = (data.get("approximateGroup") or {}).get("candidate") or []
                    names = []
                    for c in cands:
                        n = c.get("name")
                        if n and n not in names:
                            names.append(n)
                    return names[:4]
        except Exception as e:
            print(f"[MedicationService] RxNav lookup unavailable for '{term}': {e}")
        return []

    def _find_similar_names(self, query: str) -> List[str]:
        q_low = query.strip().lower()
        candidates = list(BRAND_NORMALIZATION_MAP.keys())
        for doc in rag_engine.documents:
            if doc.get("type") == "medication":
                item = doc["raw_item"]
                candidates.append(item.get("name", ""))
                candidates.append(item.get("generic_name", ""))
        unique = sorted({c for c in candidates if c})
        matches = difflib.get_close_matches(q_low, [u.lower() for u in unique], n=4, cutoff=0.55)
        return [m.title() for m in matches if m != q_low]

    def _local_registry_match(self, query: str) -> Optional[Dict[str, Any]]:
        med = rag_engine.get_medication_by_name(query)
        if med:
            return med
        norm_key, norm_meta = _normalize_query(query)
        if norm_meta:
            med = rag_engine.get_medication_by_name(norm_meta["generic"].split("(")[0].strip())
            if med:
                return med
        results = rag_engine.search(norm_key, top_k=2)
        for r in results:
            if r.get("type") == "medication":
                item = r["raw_item"]
                if norm_key in item.get("name", "").lower() or norm_key in item.get("generic_name", "").lower():
                    return item
        return None

    async def identify_and_lookup_medicine(self, query: str, country: str = "IN") -> Dict[str, Any]:
        clean_q = re.sub(r"\s+", " ", query.strip())
        if not clean_q or len(clean_q) < 2:
            return {"found": False, "error": "Please enter at least 2 characters for a medicine name."}

        cache_key = f"{country}:{clean_q.lower()}"
        cached = _MED_CACHE.get(cache_key)
        if cached and (time.time() - cached[0]) < _CACHE_TTL_SEC:
            return cached[1]

        norm_key, norm_meta = _normalize_query(clean_q)
        fda_query = norm_meta["fda_term"] if norm_meta else norm_key
        local_med = self._local_registry_match(clean_q)

        # Parallel live lookup against OpenFDA & NIH RxNav
        fda_res, rxnav_res = await asyncio.gather(
            self._fetch_openfda_label(fda_query),
            self._fetch_rxnav_matches(clean_q),
            return_exceptions=True,
        )
        if isinstance(fda_res, Exception):
            fda_res = None
        if isinstance(rxnav_res, Exception):
            rxnav_res = []

        now_ts = _now_iso()
        sources: List[Dict[str, Any]] = []
        similar_names = self._find_similar_names(clean_q)
        if rxnav_res:
            for r in rxnav_res:
                if r.lower() != clean_q.lower() and r not in similar_names:
                    similar_names.append(r)

        if not fda_res and not local_med and not norm_meta:
            return {
                "found": False,
                "query": clean_q,
                "message": f"Could not reliably verify '{clean_q}' in OpenFDA or the local clinical registry.",
                "similar_matches": similar_names[:5],
                "sources": [],
                "last_checked": now_ts,
                "disclaimer": "Please verify the exact spelling, strength, and active ingredient on your medicine strip or with a pharmacist.",
            }

        openfda_meta = (fda_res or {}).get("openfda") or {}
        if fda_res:
            sources.append({
                "source_name": "U.S. FDA Drug Label Database (OpenFDA)",
                "url": "https://open.fda.gov/apis/drug/label/",
                "last_checked": now_ts,
                "is_live": True,
                "note": "Official FDA prescribing label; Indian/regional brand strengths may differ.",
            })
        if rxnav_res:
            sources.append({
                "source_name": "NIH National Library of Medicine (RxNav/RxNorm)",
                "url": "https://rxnav.nlm.nih.gov/",
                "last_checked": now_ts,
                "is_live": True,
                "note": "Standardized clinical drug nomenclature.",
            })
        if local_med or norm_meta:
            sources.append({
                "source_name": "infiHeal AI Verified Clinical Reference Registry (CDSCO/WHO/NHS aligned)",
                "url": "",
                "last_checked": now_ts,
                "is_live": False,
                "note": "Curated general reference information; confirm specific brand composition on packaging.",
            })

        brand_name = (
            ", ".join(openfda_meta.get("brand_name", [])[:3])
            or (clean_q.title() if norm_meta else "")
            or (local_med or {}).get("name", clean_q.title())
        )
        generic_name = (
            (norm_meta or {}).get("generic")
            or ", ".join(openfda_meta.get("generic_name", [])[:2])
            or (local_med or {}).get("generic_name", "Not confirmed")
        )
        active_ingredients = (
            (norm_meta or {}).get("ingredients")
            or openfda_meta.get("substance_name", [])[:4]
            or ([local_med["generic_name"]] if local_med else [])
        )
        strength = (norm_meta or {}).get("strength") or (
            re.search(r"\b\d+\s*(?:mg|mcg|g|ml|iu)\b", clean_q, re.I).group(0)
            if re.search(r"\b\d+\s*(?:mg|mcg|g|ml|iu)\b", clean_q, re.I)
            else "Varies by product — confirm exact strength on your strip/prescription"
        )
        dosage_form = (
            (norm_meta or {}).get("form")
            or ", ".join(openfda_meta.get("dosage_form", [])[:2])
            or "Tablet / Capsule / Oral formulation (verify packaging)"
        )

        is_high_risk = bool((norm_meta or {}).get("high_risk")) or any(
            k in f"{clean_q} {generic_name}".lower() for k in HIGH_RISK_KEYWORDS
        )

        indications = _clean_text((fda_res or {}).get("indications_and_usage")) or _clean_text((fda_res or {}).get("purpose")) or (local_med or {}).get("indications") or "Not provided in retrieved label."
        how_works = _clean_text((fda_res or {}).get("clinical_pharmacology")) or _clean_text((fda_res or {}).get("mechanism_of_action")) or (local_med or {}).get("mechanism") or "Refer to official prescribing monograph or ask your pharmacist."
        dosage_label = _clean_text((fda_res or {}).get("dosage_and_administration")) or "Follow your doctor's prescription or official package instructions. Never exceed the maximum daily dose."
        side_effects = _clean_text((fda_res or {}).get("adverse_reactions")) or ", ".join((local_med or {}).get("common_side_effects", [])) or "Refer to official product leaflet."
        warnings = _clean_text((fda_res or {}).get("boxed_warning")) or _clean_text((fda_res or {}).get("warnings_and_cautions")) or _clean_text((fda_res or {}).get("warnings")) or ", ".join((local_med or {}).get("serious_warnings", [])) or "Seek medical attention if severe allergic reaction or unexpected symptoms occur."
        contraindications = _clean_text((fda_res or {}).get("contraindications")) or "Do not use if allergic to any active ingredient. Confirm with your doctor for liver, kidney, or cardiac conditions."
        drug_interactions_txt = _clean_text((fda_res or {}).get("drug_interactions")) or "; ".join(
            f"{i.get('interacting_substance')} ({i.get('severity')}): {i.get('description')}"
            for i in (local_med or {}).get("interactions", [])
        ) or "Check all concurrent prescription, OTC, and herbal medicines with a pharmacist."
        pregnancy_txt = _clean_text((fda_res or {}).get("pregnancy")) or _clean_text((fda_res or {}).get("pregnancy_or_breast_feeding")) or "Consult your obstetrician or doctor before use during pregnancy or breastfeeding."
        storage_txt = _clean_text((fda_res or {}).get("storage_and_handling")) or "Store in a cool, dry place away from moisture, heat, and direct sunlight, out of reach of children."

        profile = {
            "found": True,
            "query": clean_q,
            "id": (local_med or {}).get("id") or re.sub(r"[^a-z0-9]+", "_", clean_q.lower()).strip("_"),
            "name": clean_q.title() if norm_meta else (local_med or {}).get("name") or generic_name.title(),
            "medicine_name": clean_q.title(),
            "brand_name": brand_name,
            "generic_name": generic_name,
            "active_ingredients": active_ingredients,
            "strength": strength,
            "dosage_form": dosage_form,
            "country_market": (norm_meta or {}).get("country") or country,
            "drug_class": (local_med or {}).get("drug_class") or (", ".join(openfda_meta.get("pharm_class_epc", [])[:2]) or "Verified Medication"),
            "used_for": indications,
            "how_it_works": how_works,
            "indications": indications,
            "how_generally_taken": dosage_label,
            "food_instructions": (
                "Check product label or your doctor's prescription — food timing depends on the exact formulation and reason for use."
            ),
            "common_side_effects": (local_med or {}).get("common_side_effects") or [side_effects],
            "side_effects_summary": side_effects,
            "serious_warning_signs": (local_med or {}).get("serious_warnings") or [warnings],
            "precautions": (local_med or {}).get("precautions") or [warnings],
            "contraindications": contraindications,
            "known_medicine_interactions": drug_interactions_txt,
            "food_alcohol_interactions": "Avoid alcohol unless your doctor confirms it is safe with this medicine.",
            "missed_dose_guidance": "If you miss a dose, take it as soon as you remember unless it is nearly time for your next scheduled dose. Never double-dose to make up for a missed dose.",
            "storage_instructions": storage_txt,
            "pregnancy_breastfeeding": pregnancy_txt,
            "important_warnings": warnings,
            "high_risk_medication": is_high_risk,
            "similar_matches": similar_names[:4],
            "sources": sources,
            "is_live_verified": bool(fda_res or rxnav_res),
            "last_checked": now_ts,
            "questions_for_doctor": (local_med or {}).get("questions_for_doctor") or [
                "What exact dose and duration should I follow for my condition?",
                "Should I take this before or after food?",
                "Are there any interactions with my current medicines or supplements?",
            ],
            "disclaimer": "General medicine reference only — not a substitute for your doctor's prescription or pharmacist's advice.",
        }
        _MED_CACHE[cache_key] = (time.time(), profile)
        return profile

    async def check_interactions_comprehensive(self, medicines: List[str]) -> Dict[str, Any]:
        cleaned_list = [m.strip() for m in medicines if m and m.strip()]
        if len(cleaned_list) < 2:
            return {
                "medications_checked": cleaned_list,
                "identified_medicines": [],
                "duplicate_ingredients": [],
                "interactions_count": 0,
                "interactions": [],
                "completeness_status": "insufficient_input",
                "safety_notice": "Please enter at least 2 medicines to check for interactions or duplicate ingredients.",
                "last_checked": _now_iso(),
            }

        profiles = await asyncio.gather(*(self.identify_and_lookup_medicine(m) for m in cleaned_list))
        identified = []
        ingredient_map: Dict[str, List[str]] = {}

        for raw_name, prof in zip(cleaned_list, profiles):
            ings = [i.lower() for i in prof.get("active_ingredients", []) if i] if prof.get("found") else []
            identified.append({
                "input_name": raw_name,
                "found": prof.get("found", False),
                "generic_name": prof.get("generic_name", "Unverified"),
                "active_ingredients": prof.get("active_ingredients", []),
                "is_live_verified": prof.get("is_live_verified", False),
            })
            for ing in ings:
                norm_ing = "paracetamol" if "acetaminophen" in ing or "paracetamol" in ing else ing
                ingredient_map.setdefault(norm_ing, []).append(raw_name)

        duplicates = [
            {"ingredient": ing.title(), "medicines": meds, "warning": f"Duplicate active ingredient ({ing.title()}) found across multiple products — risk of accidental overdose."}
            for ing, meds in ingredient_map.items()
            if len(meds) > 1
        ]

        interactions: List[Dict[str, Any]] = []
        seen_pairs = set()
        # 1) Check curated clinical interaction rules
        all_ings_per_med = [
            (m["input_name"], [i.lower() for i in m["active_ingredients"]] + [m["input_name"].lower()])
            for m in identified
        ]
        for idx1 in range(len(all_ings_per_med)):
            for idx2 in range(idx1 + 1, len(all_ings_per_med)):
                m1, ings1 = all_ings_per_med[idx1]
                m2, ings2 = all_ings_per_med[idx2]
                for rule in VERIFIED_INTERACTIONS:
                    match_ab = any(rule["a"] in x for x in ings1) and any(rule["b"] in y for y in ings2)
                    match_ba = any(rule["b"] in x for x in ings1) and any(rule["a"] in y for y in ings2)
                    if match_ab or match_ba:
                        key = tuple(sorted([m1.lower(), m2.lower()]) + [rule["source"]])
                        if key not in seen_pairs:
                            seen_pairs.add(key)
                            interactions.append({
                                "drug_1": m1,
                                "drug_2": m2,
                                "severity": rule["severity"],
                                "why_it_matters": rule["why"],
                                "description": rule["why"],
                                "warning_symptoms": rule["symptoms"],
                                "recommended_next_step": rule["next_step"],
                                "source": rule["source"],
                            })

        # 2) Check OpenFDA label interaction text cross-mentions
        for i, prof1 in enumerate(profiles):
            inter_txt = (prof1.get("known_medicine_interactions") or "").lower()
            if not inter_txt:
                continue
            for j, prof2 in enumerate(profiles):
                if i == j:
                    continue
                target_terms = [t.lower() for t in prof2.get("active_ingredients", []) if len(t) > 3]
                for t in target_terms:
                    if t in inter_txt:
                        pair_key = tuple(sorted([cleaned_list[i].lower(), cleaned_list[j].lower()]) + ["openfda"])
                        if pair_key not in seen_pairs:
                            seen_pairs.add(pair_key)
                            interactions.append({
                                "drug_1": cleaned_list[i],
                                "drug_2": cleaned_list[j],
                                "severity": "Label-Documented Interaction (Verify Severity)",
                                "why_it_matters": f"{prof1.get('generic_name')} prescribing label references {t.title()} under drug interactions.",
                                "description": f"{prof1.get('generic_name')} label mentions potential interaction with {t.title()}.",
                                "warning_symptoms": "Consult your pharmacist or physician for clinical significance.",
                                "recommended_next_step": "Confirm safe co-administration and spacing with your pharmacist.",
                                "source": "OpenFDA Drug Label",
                            })

        unverified_count = sum(1 for item in identified if not item["found"])
        completeness = (
            "incomplete_unverified_medicines"
            if unverified_count > 0
            else "partial_reference_check"
        )

        return {
            "medications_checked": cleaned_list,
            "identified_medicines": identified,
            "duplicate_ingredients": duplicates,
            "interactions_count": len(interactions) + len(duplicates),
            "interactions": interactions,
            "completeness_status": completeness,
            "advice": (
                "Important: Absence of an interaction in this reference check does NOT guarantee a combination is safe for you. "
                "Always confirm with your prescribing doctor or pharmacist, especially regarding strength, age, kidney/liver function, and supplements."
            ),
            "last_checked": _now_iso(),
        }

    async def answer_medication_question(self, medicine_query: str, question: str, country: str = "IN") -> Dict[str, Any]:
        # Support multiple comma/and-separated medicines in one question
        parts = [p.strip() for p in re.split(r",|\band\b", medicine_query) if p.strip()]
        if len(parts) >= 2:
            interaction_report = await self.check_interactions_comprehensive(parts)
            profiles = await asyncio.gather(*(self.identify_and_lookup_medicine(p, country) for p in parts[:4]))
        else:
            interaction_report = None
            profiles = [await self.identify_and_lookup_medicine(medicine_query, country)]

        grounded_context = json.dumps(
            {
                "profiles": [
                    {
                        "name": p.get("medicine_name"),
                        "generic": p.get("generic_name"),
                        "active_ingredients": p.get("active_ingredients"),
                        "used_for": p.get("used_for"),
                        "how_generally_taken": p.get("how_generally_taken"),
                        "food_instructions": p.get("food_instructions"),
                        "common_side_effects": p.get("common_side_effects"),
                        "serious_warning_signs": p.get("serious_warning_signs"),
                        "contraindications": p.get("contraindications"),
                        "missed_dose_guidance": p.get("missed_dose_guidance"),
                        "pregnancy_breastfeeding": p.get("pregnancy_breastfeeding"),
                        "high_risk": p.get("high_risk_medication"),
                    }
                    for p in profiles
                ],
                "interactions": interaction_report,
            },
            ensure_ascii=False,
        )

        answer_text = ""
        if agent_engine._gemini_client:
            prompt = (
                "You are a Pharmacology Information Assistant. Answer the user's EXACT medication question using ONLY the verified grounded data below.\n"
                "STRICT SAFETY RULES:\n"
                "1. NEVER invent a dosage, frequency, or duration.\n"
                "2. NEVER assume every medicine is taken after food or in the morning.\n"
                "3. Clearly distinguish standard product-label information from the user's personal prescription.\n"
                "4. If the medicine is high-risk (e.g., warfarin, insulin) or info is missing/ambiguous, state that clearly and advise confirming with a doctor/pharmacist.\n"
                "5. Keep the answer concise, structured, and directly focused on the user's question.\n\n"
                f"User Question: {question}\n"
                f"Verified Grounded Data:\n{grounded_context[:6000]}"
            )
            for model_name in ("gemini-3.5-flash-lite", "gemini-3.5-flash"):
                try:
                    resp = await agent_engine._gemini_client.aio.models.generate_content(
                        model=model_name,
                        contents=prompt,
                        config=types.GenerateContentConfig(temperature=0.1, max_output_tokens=700),
                    )
                    if resp.text:
                        answer_text = resp.text.strip()
                        break
                except Exception as e:
                    print(f"[MedicationService] AI Q&A error on {model_name}: {e}")

        if not answer_text:
            # Deterministic grounded fallback when LLM quota is unavailable
            p0 = profiles[0]
            if not p0.get("found"):
                answer_text = (
                    f"I could not reliably verify '{medicine_query}' in the retrieved databases. "
                    "Please check the exact spelling or generic/active ingredient on the packaging and consult a pharmacist."
                )
            else:
                answer_text = (
                    f"**{p0.get('medicine_name')} ({p0.get('generic_name')})**\n"
                    f"- **Active Ingredients:** {', '.join(p0.get('active_ingredients', [])) or 'Not confirmed'}\n"
                    f"- **Uses:** {p0.get('used_for')}\n"
                    f"- **General Label Guidance:** {p0.get('how_generally_taken')}\n"
                    f"- **Food & Timing:** {p0.get('food_instructions')}\n"
                    f"- **Precautions & Warnings:** {p0.get('important_warnings')}\n\n"
                    "Note: General reference information only — always follow your prescribing doctor's exact schedule."
                )

        return {
            "question": question,
            "medicine_query": medicine_query,
            "answer": answer_text,
            "profiles": profiles,
            "interaction_report": interaction_report,
            "last_checked": _now_iso(),
        }

    async def recognize_medicine_image(self, file_bytes: bytes, filename: str, content_type: str) -> Dict[str, Any]:
        ext = os.path.splitext(filename.lower())[1]
        if ext not in {".png", ".jpg", ".jpeg", ".pdf"}:
            return {"success": False, "error": "Unsupported file type. Upload PNG, JPG, JPEG, or PDF."}
        if len(file_bytes) == 0 or len(file_bytes) > 10 * 1024 * 1024:
            return {"success": False, "error": "File is empty or exceeds 10 MB limit."}

        extracted: Dict[str, Any] = {
            "document_type": "unknown",
            "medicines": [],
            "unclear_text": [],
            "needs_user_confirmation": True,
        }

        if agent_engine._gemini_client:
            mime = "application/pdf" if ext == ".pdf" else ("image/png" if ext == ".png" else "image/jpeg")
            prompt = (
                "Inspect this medicine strip, medicine box, or prescription image/PDF.\n"
                "Return ONLY valid JSON with keys:\n"
                '{"document_type": "medicine_packaging|prescription|unreadable", '
                '"medicines": [{"name": "", "strength": "", "dosage_form": "", "packaging_info": "", "prescribed_instructions": "", "confidence": "high|medium|low"}], '
                '"unclear_text": ["list any illegible handwriting or blurred text"]}\n'
                "STRICT RULES:\n"
                "- Do NOT invent unreadable medicine names or strengths.\n"
                "- Strictly separate packaging_info from prescribed_instructions.\n"
                "- If handwriting is unclear, put it in unclear_text and set confidence to low."
            )
            for model_name in ("gemini-3.5-flash-lite", "gemini-3.5-flash"):
                try:
                    resp = await agent_engine._gemini_client.aio.models.generate_content(
                        model=model_name,
                        contents=[types.Part.from_bytes(data=file_bytes, mime_type=mime), prompt],
                        config=types.GenerateContentConfig(temperature=0.0, response_mime_type="application/json"),
                    )
                    if resp.text:
                        parsed = json.loads(resp.text.strip())
                        if isinstance(parsed, dict):
                            extracted.update(parsed)
                            break
                except Exception as e:
                    print(f"[MedicationService] Rx vision error on {model_name}: {e}")

        # Verify each extracted medicine against trusted sources
        verified_meds = []
        for med in extracted.get("medicines", [])[:6]:
            name = (med.get("name") or "").strip()
            if not name:
                continue
            lookup = await self.identify_and_lookup_medicine(name)
            verified_meds.append({
                "extracted_name": name,
                "extracted_strength": med.get("strength", ""),
                "dosage_form": med.get("dosage_form", ""),
                "packaging_info": med.get("packaging_info", ""),
                "prescribed_instructions": med.get("prescribed_instructions", ""),
                "confidence": med.get("confidence", "medium"),
                "verified_profile": lookup if lookup.get("found") else None,
            })

        return {
            "success": True,
            "filename": filename,
            "document_type": extracted.get("document_type", "unknown"),
            "extracted_medicines": verified_meds,
            "unclear_text": extracted.get("unclear_text", []),
            "needs_user_confirmation": True,
            "safety_notice": "Please confirm the extracted medicine names and strengths before using them for interaction checks or clinical questions. Unclear handwriting is never converted into a schedule.",
            "last_checked": _now_iso(),
        }


medication_service = MedicationService()
