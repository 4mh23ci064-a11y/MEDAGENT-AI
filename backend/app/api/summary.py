from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
from .auth import get_current_user, get_optional_user
from ..services.auth_service import auth_service
from ..services.summary_gen import summary_generator

router = APIRouter()


class Message(BaseModel):
    role: str
    content: str


class GenerateSummaryRequest(BaseModel):
    messages: List[Message] = Field(default_factory=list)
    patient_context: Dict[str, Any] = Field(default_factory=dict)
    triage_info: Optional[Dict[str, Any]] = None
    chief_complaint: Optional[str] = None
    duration_days: Optional[int] = None
    severity: Optional[int] = None
    report_findings: Optional[str] = None
    doctor_info: Optional[Dict[str, Any]] = None


class CreateHandoffRequest(GenerateSummaryRequest):
    consent_confirmed: bool = False
    doctor_name: str = ""
    specialty: str = "General Medicine"
    facility_name: str = ""
    reason: Optional[str] = ""


@router.post("/generate")
async def generate_consultation_summary(
    req: GenerateSummaryRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    msg_dicts = [{"role": m.role, "content": m.content} for m in req.messages]
    p_ctx = dict(req.patient_context or {})
    t_info = req.triage_info

    # Enrich from authenticated user's private profile & latest triage if not explicitly supplied
    if current_user:
        if not p_ctx:
            p_ctx = auth_service.get_patient_profile(current_user["id"]) or {}
        if not t_info:
            hist = auth_service.get_triage_history(current_user["id"], limit=1)
            if hist:
                t_info = hist[0]

    return await summary_generator.generate_handoff_async(
        messages=msg_dicts,
        patient_context=p_ctx,
        triage_info=t_info,
        chief_complaint=req.chief_complaint,
        duration_days=req.duration_days,
        severity=req.severity,
        report_findings=req.report_findings,
        doctor_info=req.doctor_info,
    )


@router.post("/handoff")
async def create_doctor_handoff(
    req: CreateHandoffRequest,
    current_user: dict = Depends(get_current_user),
):
    if not req.consent_confirmed:
        raise HTTPException(
            status_code=400,
            detail="Explicit patient consent is required before preparing a doctor handoff.",
        )

    p_ctx = dict(req.patient_context or auth_service.get_patient_profile(current_user["id"]) or {})
    t_info = req.triage_info
    if not t_info:
        hist = auth_service.get_triage_history(current_user["id"], limit=1)
        if hist:
            t_info = hist[0]

    msg_dicts = [{"role": m.role, "content": m.content} for m in req.messages]
    doc_info = {
        "doctor_name": req.doctor_name,
        "specialty": req.specialty,
        "facility_name": req.facility_name,
        "reason": req.reason,
    }
    handoff = await summary_generator.generate_handoff_async(
        messages=msg_dicts,
        patient_context=p_ctx,
        triage_info=t_info,
        chief_complaint=req.chief_complaint,
        duration_days=req.duration_days,
        severity=req.severity,
        report_findings=req.report_findings,
        doctor_info=doc_info,
    )

    # Honest status: prepared & stored securely in user's private handoff log (no external EHR push unless integrated)
    status = "Prepared & Ready for Clinician Review"
    auth_service.save_handoff_record(
        user_id=current_user["id"],
        handoff_id=handoff["summary_id"],
        doctor_name=req.doctor_name,
        specialty=req.specialty,
        facility_name=req.facility_name,
        chief_complaint=handoff["situation"]["chief_complaint"],
        status=status,
        handoff_data=handoff,
    )

    return {
        "status": "success",
        "handoff_status": status,
        "message": "Handoff summary prepared and saved securely to your account. Note: External clinic EHR delivery requires direct clinic portal or in-person sharing.",
        "handoff": handoff,
    }


@router.get("/handoffs")
async def list_user_handoffs(current_user: dict = Depends(get_current_user)):
    return {"user_id": current_user["id"], "handoffs": auth_service.get_handoffs_for_user(current_user["id"])}
