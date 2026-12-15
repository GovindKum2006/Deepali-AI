"""Live Web Research Assistant endpoint."""

from __future__ import annotations

from fastapi import APIRouter

from ..models import ResearchRequest
from ..services.research_service import run_research

router = APIRouter(prefix="/api", tags=["Research Assistant"])


@router.post("/research")
def research_topic(payload: ResearchRequest):
    return run_research(
        query=payload.query.strip(),
        language=payload.language,
        include_academic=payload.include_academic,
    )
