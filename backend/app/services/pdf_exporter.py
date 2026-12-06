import io
import textwrap
from datetime import datetime, timezone
from typing import Any, Dict, List
from PIL import Image, ImageDraw, ImageFont


def _load_font(size: int, bold: bool = False):
    candidates = (
        ["C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf", "DejaVuSans-Bold.ttf"]
        if bold
        else ["C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf", "DejaVuSans.ttf"]
    )
    for path in candidates:
        try:
            return ImageFont.truetype(path, size)
        except Exception:
            continue
    return ImageFont.load_default()


def generate_report_pdf_bytes(analysis: Dict[str, Any]) -> bytes:
    """
    Generate a clean, multi-page A4 medical analysis PDF from the actual Report Analyzer output.
    Uses Pillow (zero external dependencies) with headers, footers, page numbers, and wrapped tables.
    """
    PAGE_W, PAGE_H = 1240, 1754  # 150 DPI A4
    MARGIN_X = 72
    CONTENT_W = PAGE_W - 2 * MARGIN_X
    TOP_Y = 120
    BOTTOM_Y = PAGE_H - 95

    font_title = _load_font(30, bold=True)
    font_h2 = _load_font(20, bold=True)
    font_bold = _load_font(16, bold=True)
    font_body = _load_font(16, bold=False)
    font_small = _load_font(13, bold=False)

    pages: List[Image.Image] = []

    def new_page() -> tuple[Image.Image, ImageDraw.ImageDraw, int]:
        img = Image.new("RGB", (PAGE_W, PAGE_H), "#FFFFFF")
        draw = ImageDraw.Draw(img)
        # Top Header Bar
        draw.rectangle([0, 0, PAGE_W, 88], fill="#071426")
        draw.text((MARGIN_X, 22), "infiHeal AI — Medical Report Analysis", fill="#20D9E8", font=font_title)
        gen_date = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
        draw.text((PAGE_W - MARGIN_X - 240, 34), f"Generated: {gen_date}", fill="#A4F2D0", font=font_small)
        pages.append(img)
        return img, draw, TOP_Y

    img, draw, y = new_page()

    def ensure_space(needed: int):
        nonlocal img, draw, y
        if y + needed > BOTTOM_Y:
            img, draw, y = new_page()

    def draw_wrapped(text: str, font, color="#1E293B", indent=0, line_h=24, width_chars=88):
        nonlocal y
        for raw_line in (text or "").splitlines() or [""]:
            wrapped = textwrap.wrap(raw_line, width=max(30, width_chars - indent // 9)) or [""]
            for line in wrapped:
                ensure_space(line_h + 4)
                draw.text((MARGIN_X + indent, y), line, fill=color, font=font)
                y += line_h

    def draw_heading(title: str):
        nonlocal y
        ensure_space(46)
        y += 8
        draw.rectangle([MARGIN_X, y, MARGIN_X + CONTENT_W, y + 32], fill="#EAF7FC")
        draw.text((MARGIN_X + 12, y + 5), title, fill="#071426", font=font_h2)
        y += 42

    sr = analysis.get("structured_report") or {}
    ov = sr.get("overview") or {}

    # 1. Report Overview
    draw_heading("1. Report Overview")
    draw_wrapped(f"Report Type: {ov.get('report_type', 'Medical Report')}", font_bold, "#071426")
    if analysis.get("filename"):
        draw_wrapped(f"Source File: {analysis.get('filename')}", font_body)
    draw_wrapped(f"Report Date: {ov.get('test_date', 'Not provided in report')}", font_body)
    draw_wrapped(f"Tests Identified: {analysis.get('test_count', 0)} | Abnormal / Attention: {analysis.get('abnormal_count', 0)}", font_body)
    draw_wrapped(f"Extraction Quality: {ov.get('extraction_quality', 'Standard')} ({ov.get('readability_note', '')})", font_body)

    # 2. Extracted Test Results Table
    results = analysis.get("results") or []
    draw_heading("2. Extracted Test Results (Direct from Report)")
    if not results:
        draw_wrapped("No structured numeric test parameters were extracted from this document.", font_body, "#475569")
    else:
        ensure_space(38)
        draw.rectangle([MARGIN_X, y, MARGIN_X + CONTENT_W, y + 30], fill="#071426")
        draw.text((MARGIN_X + 10, y + 6), "Test Parameter", fill="#FFFFFF", font=font_small)
        draw.text((MARGIN_X + 360, y + 6), "Result", fill="#FFFFFF", font=font_small)
        draw.text((MARGIN_X + 540, y + 6), "Reference Range", fill="#FFFFFF", font=font_small)
        draw.text((MARGIN_X + 860, y + 6), "Status", fill="#FFFFFF", font=font_small)
        y += 34

        for idx, r in enumerate(results):
            ensure_space(56)
            bg = "#F8FAFC" if idx % 2 == 0 else "#FFFFFF"
            draw.rectangle([MARGIN_X, y, MARGIN_X + CONTENT_W, y + 30], fill=bg)
            tname = str(r.get("test_name", ""))[:36]
            val_str = f"{r.get('value', '')} {r.get('unit', '')}".strip()[:20]
            ref_str = str(r.get("reference_range", "Not provided"))[:32]
            status = str(r.get("status", "Not determined"))
            st_color = "#B91C1C" if r.get("is_critical") else ("#B45309" if status in ("High", "Low", "Abnormal") else ("#047857" if status == "Normal" else "#475569"))

            draw.text((MARGIN_X + 10, y + 6), tname, fill="#071426", font=font_small)
            draw.text((MARGIN_X + 360, y + 6), val_str, fill="#071426", font=font_small)
            draw.text((MARGIN_X + 540, y + 6), ref_str, fill="#475569", font=font_small)
            draw.text((MARGIN_X + 860, y + 6), status, fill=st_color, font=font_small)
            y += 32

            expl = r.get("explanation") or r.get("note")
            if expl:
                draw_wrapped(f"Note: {expl}", font_small, "#475569", indent=16, line_h=18, width_chars=96)

    # 3. Abnormal Findings
    abnormal_findings = sr.get("abnormal_findings") or []
    if abnormal_findings:
        draw_heading("3. Abnormal Findings")
        for item in abnormal_findings:
            draw_wrapped(f"- {item}", font_body, "#1E293B", indent=10)

    # 4. Overall Summary & Medical Interpretation (AI-Generated)
    draw_heading("4. Summary & AI Interpretation (Informational Only)")
    draw_wrapped(analysis.get("summary") or ov.get("overall_summary") or "", font_body)
    if sr.get("medical_interpretation"):
        y += 6
        draw_wrapped(sr["medical_interpretation"], font_body, "#334155")

    # 5. Recommendations & Doctor Discussion Questions
    draw_heading("5. Recommendations & Questions for Your Doctor")
    for rec in (sr.get("recommendations") or []):
        draw_wrapped(f"- {rec}", font_body, "#1E293B", indent=10)
    for q in (analysis.get("doctor_questions") or []):
        draw_wrapped(f"? {q}", font_body, "#0F766E", indent=10)

    # 6. Medical Disclaimer
    draw_heading("6. Medical Disclaimer")
    draw_wrapped(
        analysis.get("disclaimer")
        or "This AI-generated report interpretation is for educational purposes only and does not constitute a medical diagnosis or replace a qualified physician.",
        font_small,
        "#475569",
        line_h=20,
        width_chars=96,
    )

    # Add page numbers & footers to every page
    total_pages = len(pages)
    for idx, p in enumerate(pages, start=1):
        d = ImageDraw.Draw(p)
        d.line([MARGIN_X, PAGE_H - 68, PAGE_W - MARGIN_X, PAGE_H - 68], fill="#CBDCE8", width=1)
        d.text((MARGIN_X, PAGE_H - 52), "infiHeal AI • Informational Report Only (Not a Diagnosis)", fill="#64748B", font=font_small)
        d.text((PAGE_W - MARGIN_X - 110, PAGE_H - 52), f"Page {idx} of {total_pages}", fill="#64748B", font=font_small)

    out = io.BytesIO()
    pages[0].save(out, format="PDF", save_all=True, append_images=pages[1:], resolution=150.0)
    return out.getvalue()
