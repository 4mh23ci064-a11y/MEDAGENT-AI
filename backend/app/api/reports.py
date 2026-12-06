from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel
from typing import Optional, Dict, Any
from .auth import get_optional_user
from ..services.auth_service import auth_service
from ..services.doc_analyzer import doc_analyzer
from ..services.pdf_exporter import generate_report_pdf_bytes

router = APIRouter()

ALLOWED_REPORT_MIMES = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".txt": "text/plain",
    ".csv": "text/csv",
}


class ReportTextRequest(BaseModel):
    text: str
    patient_context: Optional[Dict[str, Any]] = None


def _resolve_patient_context(current_user: Optional[dict], provided: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if provided:
        return provided
    if current_user:
        return auth_service.get_patient_profile(current_user["id"])
    return None


@router.post("/analyze-text")
async def analyze_report_text(req: ReportTextRequest, current_user: Optional[dict] = Depends(get_optional_user)):
    if not req.text or not req.text.strip():
        raise HTTPException(status_code=400, detail="Report text cannot be empty.")
    p_ctx = _resolve_patient_context(current_user, req.patient_context)
    res = await doc_analyzer.analyze_text_async(req.text, patient_context=p_ctx)
    if current_user:
        auth_service.save_report_record(current_user["id"], res)
    auth_service.log_analytics_event("report_text", "diagnostics", "text_report", "reports", "ok", 0)
    return res


@router.post("/upload")
async def upload_and_analyze_report(file: UploadFile = File(...), current_user: Optional[dict] = Depends(get_optional_user)):
    try:
        content = await file.read()
        if not content:
            raise HTTPException(status_code=400, detail="Uploaded file is empty.")
        if len(content) > 10 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="File size exceeds the 10 MB limit.")

        filename = file.filename or "report"
        lower = filename.lower()
        mime_type = None
        for ext, m in ALLOWED_REPORT_MIMES.items():
            if lower.endswith(ext):
                mime_type = m
                break
        if not mime_type:
            raise HTTPException(status_code=400, detail="Unsupported file format. Please upload PDF, PNG, JPG, JPEG, WEBP, TXT, or CSV.")

        # Validate binary signatures & integrity before AI processing
        if mime_type == "application/pdf":
            if not content.lstrip().startswith(b"%PDF-"):
                raise HTTPException(status_code=400, detail="Invalid or corrupted PDF file.")
            try:
                import io
                from pypdf import PdfReader
                reader = PdfReader(io.BytesIO(content))
                if reader.is_encrypted:
                    raise HTTPException(status_code=400, detail="This PDF is password-protected. Please upload an unlocked PDF.")
                if len(reader.pages) == 0:
                    raise HTTPException(status_code=400, detail="The uploaded PDF has no pages.")
            except HTTPException:
                raise
            except Exception:
                raise HTTPException(status_code=400, detail="Could not read PDF. The file may be corrupted or unsupported.")
        elif mime_type.startswith("image/"):
            try:
                import io
                from PIL import Image
                img = Image.open(io.BytesIO(content))
                img.verify()
            except Exception:
                raise HTTPException(status_code=400, detail="Invalid or corrupted image file. Please upload a valid PNG, JPEG, or WEBP image.")

        p_ctx = _resolve_patient_context(current_user, None)
        res = await doc_analyzer.analyze_file_async(
            file_bytes=content,
            mime_type=mime_type,
            filename=filename,
            patient_context=p_ctx,
        )
        if current_user:
            auth_service.save_report_record(current_user["id"], res)
        return res
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process document: {str(e)}")


@router.post("/export-pdf")
async def export_analysis_pdf(analysis: Dict[str, Any]):
    if not analysis or not isinstance(analysis, dict):
        raise HTTPException(status_code=400, detail="Valid analysis payload is required.")
    pdf_bytes = generate_report_pdf_bytes(analysis)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="infiHeal_AI_Report_Analysis.pdf"'},
    )

@router.get("/samples")
async def get_sample_reports():
    import json
    import os
    demo_path = os.path.join(os.path.dirname(__file__), "..", "data", "demo_data.json")
    if os.path.exists(demo_path):
        with open(demo_path, "r", encoding="utf-8") as f:
            data = json.load(f)
            for sc in data.get("scenarios", []):
                if sc.get("id") == "scenario_lab_report":
                    return sc.get("sample_report", {})
    return {}
