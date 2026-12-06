import time
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from pydantic import BaseModel

from ..services.auth_service import auth_service
from ..services.medication_service import medication_service
from ..services.rag_engine import rag_engine

router = APIRouter()


class MedicationQuestionRequest(BaseModel):
    medicine_query: str
    question: str
    country: Optional[str] = "IN"


class MultiMedicineRequest(BaseModel):
    medicines: List[str]


def _safe_log_med_event(event_type: str, query_term: str, latency_ms: int, status: str = "ok"):
    try:
        if hasattr(auth_service, "log_analytics_event"):
            auth_service.log_analytics_event(
                event_type=event_type,
                category="medication",
                query_term=query_term[:100],
                feature="medications",
                status=status,
                latency_ms=latency_ms,
            )
    except Exception:
        pass


@router.get("/search")
async def search_medications(q: str = Query(..., min_length=2), country: str = Query(default="IN")):
    t0 = time.perf_counter()
    # Support comma-separated multiple medicines or single medicine
    parts = [p.strip() for p in q.split(",") if p.strip()]
    results = []
    for part in parts[:4]:
        prof = await medication_service.identify_and_lookup_medicine(part, country=country)
        if prof.get("found"):
            results.append(prof)
        else:
            # Keep fallback shape for similar suggestions
            results.append(prof)

    # Also check legacy rag_engine if nothing found
    if not any(r.get("found") for r in results):
        med = rag_engine.get_medication_by_name(q)
        if med:
            results = [{**med, "found": True}]

    latency = int((time.perf_counter() - t0) * 1000)
    _safe_log_med_event("medication_search", q, latency, "ok" if any(r.get("found") for r in results) else "not_found")
    found_only = [r for r in results if r.get("found")]
    return {
        "query": q,
        "results": found_only if found_only else [],
        "unverified": [r for r in results if not r.get("found")],
        "latency_ms": latency,
    }


@router.get("/all")
async def list_all_medications():
    meds = []
    for doc in rag_engine.documents:
        if doc["type"] == "medication":
            meds.append(doc["raw_item"])
    return {"count": len(meds), "medications": meds}


@router.post("/interactions")
async def check_drug_interactions(medications: List[str]):
    t0 = time.perf_counter()
    report = await medication_service.check_interactions_comprehensive(medications)
    latency = int((time.perf_counter() - t0) * 1000)
    _safe_log_med_event("interaction_check", ", ".join(medications[:4]), latency)
    return report


@router.post("/analyze-multiple")
async def analyze_multiple_medicines(req: MultiMedicineRequest):
    t0 = time.perf_counter()
    report = await medication_service.check_interactions_comprehensive(req.medicines)
    profiles = []
    for m in req.medicines[:6]:
        profiles.append(await medication_service.identify_and_lookup_medicine(m))
    latency = int((time.perf_counter() - t0) * 1000)
    _safe_log_med_event("multi_medicine_analysis", ", ".join(req.medicines[:4]), latency)
    return {"profiles": profiles, "interaction_report": report, "latency_ms": latency}


@router.post("/ask")
async def ask_medication_ai(req: MedicationQuestionRequest):
    if not req.medicine_query.strip() or not req.question.strip():
        raise HTTPException(status_code=400, detail="Both medicine_query and question are required.")
    t0 = time.perf_counter()
    res = await medication_service.answer_medication_question(
        medicine_query=req.medicine_query,
        question=req.question,
        country=req.country or "IN",
    )
    latency = int((time.perf_counter() - t0) * 1000)
    _safe_log_med_event("medication_qa", req.medicine_query, latency)
    res["latency_ms"] = latency
    return res


@router.post("/recognize-image")
async def recognize_medicine_or_prescription(file: UploadFile = File(...)):
    t0 = time.perf_counter()
    content = await file.read()
    res = await medication_service.recognize_medicine_image(
        file_bytes=content,
        filename=file.filename or "upload.png",
        content_type=file.content_type or "application/octet-stream",
    )
    latency = int((time.perf_counter() - t0) * 1000)
    if not res.get("success"):
        _safe_log_med_event("rx_image_recognition", file.filename or "invalid", latency, "error")
        raise HTTPException(status_code=400, detail=res.get("error", "Could not process medicine image."))
    _safe_log_med_event("rx_image_recognition", f"{len(res.get('extracted_medicines', []))} items", latency)
    res["latency_ms"] = latency
    return res
