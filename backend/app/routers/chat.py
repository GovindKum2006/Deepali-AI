"""Chat and session history endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models import ChatRequest, SessionCreate, SessionUpdate
from ..services import chat_service

router = APIRouter(prefix="/api", tags=["Chat & History"])


@router.get("/sessions")
def list_sessions():
    return {"sessions": chat_service.list_sessions()}


@router.post("/sessions", status_code=201)
def create_session(payload: SessionCreate):
    session = chat_service.create_session(
        title=payload.title,
        mode=payload.mode,
        language=payload.language,
    )
    return {"session": session}


@router.get("/sessions/{session_id}")
def get_session(session_id: str):
    session = chat_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Conversation session not found.")
    return {"session": session}


@router.patch("/sessions/{session_id}")
def update_session(session_id: str, payload: SessionUpdate):
    session = chat_service.update_session(
        session_id,
        title=payload.title,
        mode=payload.mode,
        language=payload.language,
    )
    if not session:
        raise HTTPException(status_code=404, detail="Conversation session not found.")
    return {"session": session}


@router.delete("/sessions/{session_id}")
def delete_session(session_id: str):
    deleted = chat_service.delete_session(session_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Conversation session not found.")
    return {"deleted": True, "session_id": session_id}


@router.post("/chat")
def send_chat(payload: ChatRequest):
    return chat_service.handle_chat_message(
        session_id=payload.session_id,
        user_message=payload.message,
        mode=payload.mode,
        language=payload.language,
    )
