from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from .auth import get_optional_user
from ..services.auth_service import auth_service
from ..services.triage_engine import triage_engine

router = APIRouter()

class SymptomTriageRequest(BaseModel):
    primary_symptom: str
    duration_days: Optional[int] = 1
    severity: int = Field(ge=1, le=10, default=5)
    red_flag_symptoms: List[str] = Field(default_factory=list)
    associated_symptoms: List[str] = Field(default_factory=list)
    follow_up_answers: Dict[str, str] = Field(default_factory=dict)
    patient_context: Dict[str, Any] = Field(default_factory=dict)
    language: str = "en"

@router.post("/evaluate")
async def evaluate_symptoms(req: SymptomTriageRequest, current_user: Optional[dict] = Depends(get_optional_user)):
    result = await triage_engine.evaluate_async(
        primary_symptom=req.primary_symptom,
        duration_days=req.duration_days,
        severity=req.severity,
        red_flag_symptoms=req.red_flag_symptoms,
        associated_symptoms=req.associated_symptoms,
        follow_up_answers=req.follow_up_answers,
        patient_context=req.patient_context,
        language=req.language,
    )
    if current_user:
        auth_service.save_triage_record(current_user["id"], result)
    auth_service.log_analytics_event("triage_evaluate", "symptom", req.primary_symptom[:80], "triage", "ok", 0)
    return result
