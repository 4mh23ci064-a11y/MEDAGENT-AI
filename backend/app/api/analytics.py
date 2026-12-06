import csv
import io
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response

from .auth import require_admin
from ..services.auth_service import auth_service
from ..services.pdf_exporter import generate_report_pdf_bytes

router = APIRouter()


@router.get("/metrics")
async def get_analytics_metrics(
    period: str = Query(default="all", pattern="^(daily|weekly|monthly|all|custom)$"),
    start_date: Optional[str] = Query(default=None),
    end_date: Optional[str] = Query(default=None),
    feature: Optional[str] = Query(default="all"),
    admin_user: dict = Depends(require_admin),
) -> Dict[str, Any]:
    """
    Admin-only endpoint returning real, aggregated, de-identified operational metrics.
    """
    return auth_service.get_admin_analytics(
        period=period,
        start_date=start_date,
        end_date=end_date,
        feature_filter=feature,
    )


@router.get("/audit-logs")
async def get_admin_audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    admin_user: dict = Depends(require_admin),
) -> Dict[str, Any]:
    """
    Admin-only endpoint returning privacy-conscious operational audit logs.
    """
    logs = auth_service.get_audit_logs(limit=limit)
    return {"count": len(logs), "logs": logs}


@router.get("/users")
async def get_admin_user_activity(
    limit: int = Query(default=50, ge=1, le=200),
    admin_user: dict = Depends(require_admin),
) -> Dict[str, Any]:
    """
    Admin-only endpoint returning privacy-safe user account activity overview.
    """
    auth_service.log_audit_event(
        actor_user_id=admin_user.get("id"),
        actor_email=admin_user.get("email", ""),
        action="view_user_activity",
        target="users_overview",
        status="success",
    )
    users = auth_service.get_admin_user_activity(limit=limit)
    return {"count": len(users), "users": users}


@router.get("/export")
async def export_admin_analytics(
    format: str = Query(default="csv", pattern="^(csv|pdf)$"),
    period: str = Query(default="all", pattern="^(daily|weekly|monthly|all|custom)$"),
    start_date: Optional[str] = Query(default=None),
    end_date: Optional[str] = Query(default=None),
    feature: Optional[str] = Query(default="all"),
    admin_user: dict = Depends(require_admin),
):
    """
    Export aggregated, de-identified platform analytics as CSV or PDF (Admin only).
    """
    data = auth_service.get_admin_analytics(
        period=period,
        start_date=start_date,
        end_date=end_date,
        feature_filter=feature,
    )
    auth_service.log_audit_event(
        actor_user_id=admin_user.get("id"),
        actor_email=admin_user.get("email", ""),
        action="export_analytics",
        target=f"format={format},period={period}",
        status="success",
    )

    ov = data["overview"]
    sa = data["search_analytics"]

    if format == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["infiHeal AI Aggregated Platform Analytics", f"Period: {period}", f"Feature: {feature}"])
        writer.writerow(["Privacy Notice", data["privacy_notice"]])
        writer.writerow([])
        writer.writerow(["Metric", "Value"])
        for k, v in ov.items():
            writer.writerow([k, v])
        writer.writerow([])
        writer.writerow(["Category", "Term", "Count"])
        for cat_name, items in [
            ("Top Medicines", sa.get("top_medicines", [])),
            ("Top Symptoms", sa.get("top_symptoms", [])),
            ("Top Hospital Specialties", sa.get("top_hospital_specialties", [])),
            ("Top Doctor Specialties", sa.get("top_doctor_specialties", [])),
            ("Top Locations", sa.get("top_locations", [])),
        ]:
            for item in items:
                writer.writerow([cat_name, item["term"], item["count"]])
        return Response(
            content=buf.getvalue().encode("utf-8"),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="mediagent_analytics_{period}.csv"'},
        )

    # PDF export using existing Pillow PDF generator
    summary_payload = {
        "structured_report": {
            "overview": {"report_type": f"infiHeal AI Admin Analytics ({period})"},
            "extracted_tests": [
                {"name": k.replace("_", " ").title(), "value": str(v), "unit": "", "reference_range": "-", "status": "Metric"}
                for k, v in ov.items()
            ],
            "overall_summary": data["privacy_notice"],
            "doctor_questions": [
                f"Top Medicines: {', '.join(x['term'] + ' (' + str(x['count']) + ')' for x in sa.get('top_medicines', [])) or 'No data yet'}",
                f"Top Symptoms: {', '.join(x['term'] + ' (' + str(x['count']) + ')' for x in sa.get('top_symptoms', [])) or 'No data yet'}",
                f"Top Locations: {', '.join(x['term'] + ' (' + str(x['count']) + ')' for x in sa.get('top_locations', [])) or 'No data yet'}",
            ],
            "disclaimer": "Authorized Administrator Export — Aggregated & De-identified Operational Data Only.",
        }
    }
    pdf_bytes = generate_report_pdf_bytes(summary_payload)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="mediagent_analytics_{period}.pdf"'},
    )
