from typing import Dict, Any, List
from ..core.safety_rules import (
    UrgencyLevel,
    check_safety_triggers,
    STANDARD_MEDICAL_DISCLAIMER
)

class SafetyEngine:
    def __init__(self):
        self.disclaimer = STANDARD_MEDICAL_DISCLAIMER

    def evaluate(
        self,
        user_text: str,
        patient_context: Dict[str, Any] = None,
        severity: int = None,
        duration_days: int = None
    ) -> Dict[str, Any]:
        safety_eval = check_safety_triggers(user_text)
        risk_factors: List[str] = []

        # Escalate based on severity (if provided)
        if severity is not None and not safety_eval["is_emergency"]:
            if severity >= 9:
                safety_eval["urgency_level"] = UrgencyLevel.PROMPT_EVALUATION
                safety_eval["badge_text"] = "🟠 Prompt Medical Evaluation"
                safety_eval["color_code"] = "orange"
                safety_eval["guidance"] = (
                    "Severe symptoms (9-10/10) require prompt evaluation by a healthcare provider or urgent care center today."
                )
            elif severity >= 7 and safety_eval["urgency_level"] == UrgencyLevel.GENERAL:
                safety_eval["urgency_level"] = UrgencyLevel.CONTACT_HEALTHCARE
                safety_eval["badge_text"] = "🟡 Contact Healthcare Professional"
                safety_eval["color_code"] = "amber"
                safety_eval["guidance"] = (
                    "Moderate-to-severe symptoms warrant consulting a healthcare professional for proper assessment."
                )

        # Escalate based on duration (if provided)
        if duration_days is not None and duration_days >= 7 and safety_eval["urgency_level"] == UrgencyLevel.GENERAL:
            safety_eval["urgency_level"] = UrgencyLevel.CONTACT_HEALTHCARE
            safety_eval["badge_text"] = "🟡 Contact Healthcare Professional"
            safety_eval["color_code"] = "amber"
            risk_factors.append(f"Symptom duration of {duration_days} days")

        # Check if patient context introduces severe interaction, allergy, age, or chronic condition risk
        if patient_context:
            allergies = [a.lower() for a in patient_context.get("allergies", [])]
            chronic = [c for c in patient_context.get("chronic_conditions", []) if c]
            age = patient_context.get("age")
            text_lower = user_text.lower()

            for allergy in allergies:
                if allergy and allergy in text_lower:
                    safety_eval["allergy_warning"] = f"Caution: User-reported allergy to '{allergy}' identified in current discussion."
                    risk_factors.append(f"Reported allergy: {allergy}")
                    if safety_eval["urgency_level"] == UrgencyLevel.GENERAL:
                        safety_eval["urgency_level"] = UrgencyLevel.CONTACT_HEALTHCARE
                        safety_eval["badge_text"] = "🟡 Contact Healthcare Professional"
                        safety_eval["color_code"] = "amber"

            if isinstance(age, (int, float)):
                if age <= 5:
                    risk_factors.append(f"Pediatric age ({int(age)} yrs)")
                elif age >= 65:
                    risk_factors.append(f"Older adult ({int(age)} yrs)")
                if (age <= 5 or age >= 65) and safety_eval["urgency_level"] == UrgencyLevel.GENERAL and (severity or 5) >= 5:
                    safety_eval["urgency_level"] = UrgencyLevel.CONTACT_HEALTHCARE
                    safety_eval["badge_text"] = "🟡 Contact Healthcare Professional"
                    safety_eval["color_code"] = "amber"

            if chronic:
                risk_factors.extend([f"History: {c}" for c in chronic[:3]])

        return {
            "urgency_level": safety_eval["urgency_level"].value if hasattr(safety_eval["urgency_level"], "value") else safety_eval["urgency_level"],
            "is_emergency": safety_eval["is_emergency"],
            "badge_text": safety_eval["badge_text"],
            "color_code": safety_eval["color_code"],
            "guidance": safety_eval["guidance"],
            "risk_factors": risk_factors,
            "allergy_warning": safety_eval.get("allergy_warning"),
            "disclaimer": self.disclaimer,
            "emergency_numbers": {
                "US_Canada": "911",
                "Europe_India": "112",
                "India_Ambulance": "108",
                "UK": "999"
            }
        }

safety_engine = SafetyEngine()
