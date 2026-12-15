"""Report Generator and downloadable PDF export endpoints."""

from __future__ import annotations

import json
import re
import uuid
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from ..config import load_settings
from ..database import get_db, utc_now_iso
from ..models import ReportRequest
from ..services.llm_service import (
    LLMNotConfiguredError,
    LLMProviderError,
    generate_completion,
    language_instruction,
)
from ..services.pdf_service import generate_pdf_report
from ..services.research_service import run_research

router = APIRouter(prefix="/api/reports", tags=["Report Generator"])


def _safe_filename(title: str, report_id: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", title.strip()).strip("_").lower()[:40]
    return f"{slug or 'deepali_report'}_{report_id}.pdf"


@router.get("")
def list_reports():
    with get_db() as conn:
        rows = conn.execute(
            "SELECT id, title, report_type, topic, language, content_markdown, pdf_filename, created_at "
            "FROM reports ORDER BY created_at DESC LIMIT 30"
        ).fetchall()
    return {"reports": [dict(r) for r in rows]}


@router.post("/generate", status_code=201)
def generate_report(payload: ReportRequest):
    cfg = load_settings()
    sources: list[dict[str, str]] = []
    research_context = ""

    if payload.include_research:
        research_res = run_research(
            query=payload.topic,
            language=payload.language,
            include_academic=True,
            settings=cfg,
        )
        sources = research_res.get("sources", [])
        if sources:
            research_context = "\n\n".join(
                f"- {s['title']} ({s['provider']}): {s['snippet']} [URL: {s['url']}]"
                for s in sources
            )

    generation_mode = "structured"
    markdown_content = ""

    if cfg.llm_configured:
        try:
            system_prompt = (
                "You are Deepali, a professional Technical & Academic Report Writer. "
                "Write a comprehensive, publication-ready document in clean Markdown using #, ##, ### headings, "
                "bullet lists, numbered steps, and clear sections (Executive Summary, Introduction/Objectives, "
                "Architecture/Methodology or Core Analysis, Key Findings/Implementation Details, Challenges & Solutions, "
                "and Conclusion & Future Scope). "
                f"{language_instruction(payload.language)}"
            )
            user_prompt = (
                f"Document Title: {payload.title}\n"
                f"Document Type: {payload.report_type}\n"
                f"Topic / Scope: {payload.topic}\n"
                f"Author: {payload.author}\n"
            )
            if payload.custom_notes.strip():
                user_prompt += f"\nUser Notes & Requirements:\n{payload.custom_notes.strip()}\n"
            if research_context:
                user_prompt += f"\nVerified Research Material:\n{research_context}\n"

            llm_resp = generate_completion(
                system_prompt=system_prompt,
                messages=[{"role": "user", "content": user_prompt}],
                temperature=0.45,
                max_tokens=3200,
                settings=cfg,
            )
            markdown_content = llm_resp.text
            generation_mode = "ai"
        except (LLMNotConfiguredError, LLMProviderError):
            markdown_content = ""

    if not markdown_content:
        notes_section = (
            f"## Project / User Notes\n{payload.custom_notes.strip()}\n\n"
            if payload.custom_notes.strip()
            else ""
        )
        research_section = ""
        if sources:
            items = "\n\n".join(
                f"### {s['title']} ({s['provider']})\n{s['snippet']}\n- Source URL: {s['url']}"
                for s in sources
            )
            research_section = f"## Verified Background Research\n{items}\n\n"

        markdown_content = (
            f"# {payload.title}\n\n"
            f"## Executive Summary\n"
            f"This **{payload.report_type}** covers **{payload.topic}**. "
            "It has been compiled by Deepali AI into a structured, print-ready document.\n\n"
            f"## Objectives & Scope\n"
            f"- Define the problem statement and scope for {payload.topic}.\n"
            "- Organize methodology, findings, and practical takeaways cleanly.\n"
            "- Export a formatted PDF suitable for academic or project submission.\n\n"
            f"{notes_section}"
            f"{research_section}"
            "## Conclusion & Next Steps\n"
            "Review the sections above and refine or expand with additional project metrics as needed. "
            "*(Tip: Add `LLM_API_KEY` in `backend/.env` to generate full AI-authored multi-page prose automatically.)*\n"
        )

    report_id = uuid.uuid4().hex[:10]
    pdf_filename = _safe_filename(payload.title, report_id)
    pdf_path = cfg.reports_dir / pdf_filename

    generate_pdf_report(
        output_path=pdf_path,
        title=payload.title,
        report_type=payload.report_type,
        topic=payload.topic,
        author=payload.author,
        language=payload.language,
        markdown_content=markdown_content,
        sources=sources,
    )

    now = utc_now_iso()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO reports (id, title, report_type, topic, language, content_markdown, sections_json, pdf_filename, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                report_id,
                payload.title.strip(),
                payload.report_type,
                payload.topic.strip(),
                payload.language,
                markdown_content,
                json.dumps(sources, ensure_ascii=False),
                pdf_filename,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()

    report_dict = dict(row)
    report_dict["generation_mode"] = generation_mode
    report_dict["sources"] = sources
    report_dict["pdf_url"] = f"/api/reports/{report_id}/pdf"
    return {"report": report_dict}


@router.get("/{report_id}/pdf")
def download_report_pdf(report_id: str):
    cfg = load_settings()
    with get_db() as conn:
        row = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Report not found.")

    pdf_path = cfg.reports_dir / row["pdf_filename"]
    if not pdf_path.exists():
        raise HTTPException(status_code=404, detail="Generated PDF file is missing on disk.")

    return FileResponse(
        path=str(pdf_path),
        media_type="application/pdf",
        filename=row["pdf_filename"],
    )


@router.delete("/{report_id}")
def delete_report(report_id: str):
    cfg = load_settings()
    with get_db() as conn:
        row = conn.execute("SELECT pdf_filename FROM reports WHERE id = ?", (report_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Report not found.")
        pdf_path = cfg.reports_dir / row["pdf_filename"]
        conn.execute("DELETE FROM reports WHERE id = ?", (report_id,))
    if pdf_path.exists():
        pdf_path.unlink(missing_ok=True)
    return {"deleted": True, "report_id": report_id}
