from enum import Enum
from typing import List, Dict, Any

class UrgencyLevel(str, Enum):
    GENERAL = "GENERAL"                       # 🟢 General health information
    CONTACT_HEALTHCARE = "CONTACT_HEALTHCARE" # 🟡 Contact a healthcare professional
    PROMPT_EVALUATION = "PROMPT_EVALUATION"   # 🟠 Prompt medical evaluation
    POTENTIAL_EMERGENCY = "POTENTIAL_EMERGENCY"# 🔴 Potential emergency

STANDARD_MEDICAL_DISCLAIMER = (
    "MedAgent AI provides general health information and is not a substitute for a licensed "
    "healthcare professional. It does not diagnose medical conditions or prescribe treatment. "
    "For medical emergencies, immediately contact emergency services (911 / 112 / 108)."
)

RED_FLAG_PATTERNS = [
    # Cardiac / Vascular
    r"(severe|crushing|squeezing|tight|heavy|pressure|elephant).*chest\s*(pain|pressure|tightness|discomfort)",
    r"chest\s*(pain|pressure|tightness).*(radiat|spread).*(arm|jaw|neck|back|shoulder)",
    r"chest\s*pain.*(shortness of breath|difficulty breathing|sweat|dizzy|nausea|passed out|faint)",
    # Stroke / Neurological
    r"sudden.*(numb|weak|droop|paralyz).*(face|arm|leg|side|body)",
    r"(slurr|loss of|difficulty).*speech",
    r"facial\s*droop",
    r"sudden.*(blind|vision\s*loss|double\s*vision|blurred\s*vision)",
    r"thunderclap.*headache",
    r"worst\s*headache.*(life|ever)",
    r"(sudden|acute).*(confusion|disorientation|unresponsive|seizure|convulsion)",
    r"(faint|passed\s*out|loss\s*of\s*consciousness)",
    # Respiratory
    r"can('?t|not)\s*breathe",
    r"(severe|extreme|sudden).*(shortness of breath|difficulty breathing|breathless|gasping|choking)",
    r"blue\s*(lips|face|fingers|tongue)",
    # Anaphylaxis / Severe Allergy
    r"(throat|tongue|lip|airway)\s*(swelling|closing|tight)",
    r"anaphylaxis",
    r"allergic.*(difficulty breathing|swelling|throat|faint)",
    # Trauma & Bleeding
    r"coughing.*up.*blood",
    r"vomiting.*blood",
    r"(severe|uncontrolled|heavy)\s*bleeding",
    r"bleeding.*(won'?t|not)\s*stop",
    # Psychiatric Emergency
    r"(suicid|kill\s*myself|end\s*my\s*life|want\s*to\s*die)"
]

PROMPT_EVALUATION_PATTERNS = [
    # Any chest pain or breathing difficulty without explicit emergency modifiers still requires prompt evaluation
    r"\bchest\s*(pain|tightness|pressure|discomfort)\b",
    r"\b(shortness of breath|difficulty breathing|trouble breathing|wheezing|breathless)\b",
    r"high\s*fever.*(stiff\s*neck|confusion|rash)",
    r"fever\s*(above|>)\s*(102|103|104|39|39\.5|40)",
    r"(severe|sharp|intense).*(abdominal|stomach|belly)\s*pain",
    r"(abdominal|stomach)\s*pain.*(rebound|guarding|lower\s*right|fever|vomiting)",
    r"black\s*tarry\s*stool",
    r"blood\s*in\s*(stool|vomit)",
    r"(persistent|uncontrolled|repeated)\s*vomiting",
    r"unable\s*to\s*keep\s*(liquids|water|fluids)\s*down",
    r"(severe|sudden)\s*(dizziness|vertigo|spinning)",
    r"(spreading|widespread)\s*(rash|hives).*(fever|swelling|blister)",
    r"deep\s*wound.*(puncture|animal\s*bite|rust)",
    r"severe\s*burn"
]

CONTACT_HEALTHCARE_PATTERNS = [
    r"(headache|pain|cough|fatigue|fever|dizziness|rash|vomiting).*lasting.*(days|week|weeks|month)",
    r"blood\s*in\s*urine",
    r"painful\s*urination",
    r"unexplained\s*weight\s*loss",
    r"(persistent|worsening)\s*(rash|cough|headache|fever|abdominal)",
    r"joint\s*swelling",
    r"(allergic\s*reaction|hives|itching\s*rash)",
    r"(high\s*fever|fever\s*and\s*chills)"
]

def check_safety_triggers(text: str) -> Dict[str, Any]:
    import re
    text_lower = text.lower()
    
    # Check Level 4 Emergency
    for pattern in RED_FLAG_PATTERNS:
        if re.search(pattern, text_lower, re.IGNORECASE):
            return {
                "urgency_level": UrgencyLevel.POTENTIAL_EMERGENCY,
                "is_emergency": True,
                "matched_pattern": pattern,
                "badge_text": "🔴 Potential Emergency",
                "color_code": "red",
                "guidance": (
                    "This presentation suggests symptoms that could indicate a life-threatening acute condition. "
                    "Please seek immediate emergency medical care (dial 911 / 112 / 108 or go to the nearest emergency room). "
                    "Do not drive yourself if experiencing chest pain, neurological weakness, or severe breathlessness."
                )
            }
            
    # Check Level 3 Prompt Evaluation
    for pattern in PROMPT_EVALUATION_PATTERNS:
        if re.search(pattern, text_lower, re.IGNORECASE):
            return {
                "urgency_level": UrgencyLevel.PROMPT_EVALUATION,
                "is_emergency": False,
                "matched_pattern": pattern,
                "badge_text": "🟠 Prompt Medical Evaluation",
                "color_code": "orange",
                "guidance": (
                    "These symptoms indicate a condition that warrants evaluation by a healthcare provider or urgent care center today. "
                    "Do not ignore worsening pain or prolonged high fever."
                )
            }
            
    # Check Level 2 Contact Healthcare Professional
    for pattern in CONTACT_HEALTHCARE_PATTERNS:
        if re.search(pattern, text_lower, re.IGNORECASE):
            return {
                "urgency_level": UrgencyLevel.CONTACT_HEALTHCARE,
                "is_emergency": False,
                "matched_pattern": pattern,
                "badge_text": "🟡 Contact Healthcare Professional",
                "color_code": "amber",
                "guidance": (
                    "It is advisable to schedule a consultation with your primary physician or specialist to investigate these symptoms and receive proper diagnostic testing."
                )
            }
            
    # Level 1 General
    return {
        "urgency_level": UrgencyLevel.GENERAL,
        "is_emergency": False,
        "matched_pattern": None,
        "badge_text": "🟢 General Health Information",
        "color_code": "emerald",
        "guidance": (
            "General wellness, lifestyle, and physiological educational information."
        )
    }
