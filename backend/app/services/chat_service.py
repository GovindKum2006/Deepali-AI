"""Session management, conversation memory, and multi-mode Deepali AI chat orchestration."""

from __future__ import annotations

import json
import re
import uuid
from typing import Any

from ..config import Settings, load_settings
from ..database import get_db, utc_now_iso
from .calculator_service import try_natural_calculation
from .llm_service import (
    LLMNotConfiguredError,
    LLMProviderError,
    generate_completion,
    language_instruction,
)
from .research_service import run_research

MODE_INSTRUCTIONS = {
    "general": (
        "You are Deepali, an intelligent, warm, and highly capable Personal AI Assistant. "
        "Give clear, accurate, well-structured answers across daily questions, learning, and productivity."
    ),
    "personal": (
        "You are Deepali in Personal Assistant mode. Help the user plan their day, break down goals, "
        "prioritize tasks, and stay organized with practical schedules and clear action items."
    ),
    "study": (
        "You are Deepali in Study Assistant mode. Explain difficult academic and technical concepts in simple, "
        "intuitive language with examples, generate practice exam questions or revision notes when asked, and help with assignments."
    ),
    "research": (
        "You are Deepali in Research Assistant mode. Synthesize accurate insights from the provided live sources, "
        "cite source numbers like [1], [2], and present structured summaries with clear takeaways."
    ),
    "calculator": (
        "You are Deepali in Calculator & Math Assistant mode. Show formulas clearly and walk through every calculation step by step."
    ),
    "coding": (
        "You are Deepali in Coding Assistant mode. Help with Python, SQL, HTML, CSS, JavaScript, and AI/ML. "
        "Debug errors accurately, explain code step by step, and provide clean, runnable code blocks."
    ),
    "report": (
        "You are Deepali in Report & Documentation Assistant mode. Help draft structured, professional project reports, "
        "technical documentation, and executive summaries."
    ),
}


def create_session(title: str = "New Conversation", mode: str = "general", language: str = "auto") -> dict[str, Any]:
    session_id = uuid.uuid4().hex[:12]
    now = utc_now_iso()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO sessions (id, title, mode, language, summary, created_at, updated_at)
            VALUES (?, ?, ?, ?, '', ?, ?)
            """,
            (session_id, title.strip() or "New Conversation", mode, language, now, now),
        )
    return get_session(session_id)


def list_sessions() -> list[dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT s.*, COUNT(m.id) AS message_count
            FROM sessions s
            LEFT JOIN messages m ON m.session_id = s.id
            GROUP BY s.id
            ORDER BY s.updated_at DESC
            """
        ).fetchall()
    return [dict(r) for r in rows]


def get_session(session_id: str) -> dict[str, Any] | None:
    with get_db() as conn:
        row = conn.execute("SELECT * FROM sessions WHERE id = ?", (session_id,)).fetchone()
        if not row:
            return None
        msgs = conn.execute(
            "SELECT * FROM messages WHERE session_id = ? ORDER BY created_at ASC",
            (session_id,),
        ).fetchall()
    session_dict = dict(row)
    parsed_msgs = []
    for m in msgs:
        d = dict(m)
        try:
            d["metadata"] = json.loads(d.pop("metadata_json") or "{}")
        except json.JSONDecodeError:
            d["metadata"] = {}
        parsed_msgs.append(d)
    session_dict["messages"] = parsed_msgs
    return session_dict


def update_session(session_id: str, *, title: str | None = None, mode: str | None = None, language: str | None = None) -> dict[str, Any] | None:
    existing = get_session(session_id)
    if not existing:
        return None
    new_title = title.strip() if title is not None and title.strip() else existing["title"]
    new_mode = mode or existing["mode"]
    new_lang = language or existing["language"]
    now = utc_now_iso()
    with get_db() as conn:
        conn.execute(
            "UPDATE sessions SET title = ?, mode = ?, language = ?, updated_at = ? WHERE id = ?",
            (new_title, new_mode, new_lang, now, session_id),
        )
    return get_session(session_id)


def delete_session(session_id: str) -> bool:
    with get_db() as conn:
        cur = conn.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
        return cur.rowcount > 0


def _save_message(session_id: str, role: str, content: str, mode: str, metadata: dict[str, Any] | None = None) -> dict[str, Any]:
    msg_id = uuid.uuid4().hex[:12]
    now = utc_now_iso()
    meta_json = json.dumps(metadata or {}, ensure_ascii=False)
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO messages (id, session_id, role, content, mode, metadata_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (msg_id, session_id, role, content, mode, meta_json, now),
        )
        conn.execute("UPDATE sessions SET updated_at = ? WHERE id = ?", (now, session_id))
    return {
        "id": msg_id,
        "session_id": session_id,
        "role": role,
        "content": content,
        "mode": mode,
        "metadata": metadata or {},
        "created_at": now,
    }


def _maybe_create_task_from_message(message: str) -> dict[str, Any] | None:
    """Detect explicit task-creation commands like 'add task: ...' or 'todo: ...'."""
    match = re.match(
        r"^(?:add\s+(?:a\s+)?task|create\s+(?:a\s+)?task|add\s+to-?do|remind\s+me\s+to|task)\s*[:\-]?\s+(.+)$",
        message.strip(),
        flags=re.IGNORECASE,
    )
    if not match:
        return None
    raw_title = match.group(1).strip()
    if len(raw_title) < 2:
        return None

    priority = "Medium"
    if re.search(r"\b(urgent|high\s+priority|important|asap)\b", raw_title, re.IGNORECASE):
        priority = "High"
    elif re.search(r"\b(low\s+priority|whenever|later)\b", raw_title, re.IGNORECASE):
        priority = "Low"

    category = "Personal"
    if re.search(r"\b(exam|study|assignment|notes|lecture|syllabus|homework)\b", raw_title, re.IGNORECASE):
        category = "Study"
    elif re.search(r"\b(code|bug|python|sql|react|api|project|deploy)\b", raw_title, re.IGNORECASE):
        category = "Coding"
    elif re.search(r"\b(meeting|client|office|report|presentation)\b", raw_title, re.IGNORECASE):
        category = "Work"

    task_id = uuid.uuid4().hex[:10]
    now = utc_now_iso()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO tasks (id, title, description, category, priority, status, due_date, created_at, updated_at)
            VALUES (?, ?, '', ?, ?, 'pending', '', ?, ?)
            """,
            (task_id, raw_title[:200], category, priority, now, now),
        )
        row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return dict(row) if row else None


def _get_pending_tasks_context() -> str:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT title, category, priority, due_date FROM tasks WHERE status = 'pending' ORDER BY created_at DESC LIMIT 12"
        ).fetchall()
    if not rows:
        return "User currently has no pending tasks."
    lines = [
        f"- [{r['priority']}] {r['title']} ({r['category']}{', due ' + r['due_date'] if r['due_date'] else ''})"
        for r in rows
    ]
    return "User's current pending tasks:\n" + "\n".join(lines)


def handle_chat_message(
    *,
    session_id: str | None,
    user_message: str,
    mode: str = "general",
    language: str = "auto",
    settings: Settings | None = None,
) -> dict[str, Any]:
    cfg = settings or load_settings()

    if session_id:
        session = get_session(session_id)
        if not session:
            session = create_session(title=user_message[:45], mode=mode, language=language)
    else:
        clean_title = " ".join(user_message.split())[:48] or "New Conversation"
        session = create_session(title=clean_title, mode=mode, language=language)

    sid = session["id"]
    # Auto-title if session still has default title
    if session["title"] == "New Conversation" and len(session.get("messages", [])) == 0:
        auto_title = " ".join(user_message.split())[:48]
        if auto_title:
            update_session(sid, title=auto_title, mode=mode, language=language)

    user_msg_record = _save_message(sid, "user", user_message, mode)

    # 1. Check for deterministic natural-language task creation
    created_task = _maybe_create_task_from_message(user_message)
    if created_task:
        reply = (
            f"Done! I added that to your To-Do list:\n\n"
            f"- **Task:** {created_task['title']}\n"
            f"- **Category:** {created_task['category']}\n"
            f"- **Priority:** {created_task['priority']}\n\n"
            "You can view, complete, or plan around it in the **Personal Assistant** tab anytime."
        )
        assistant_msg = _save_message(
            sid,
            "assistant",
            reply,
            mode,
            {"action": "task_created", "task": created_task},
        )
        return {
            "session_id": sid,
            "user_message": user_msg_record,
            "assistant_message": assistant_msg,
        }

    # 2. Check for deterministic calculation (especially in calculator mode or clear math query)
    calc_result = try_natural_calculation(user_message)
    if calc_result is not None and (mode == "calculator" or not cfg.llm_configured or len(user_message) < 80):
        steps_md = "\n".join(f"{idx}. {step}" for idx, step in enumerate(calc_result.steps, start=1))
        reply = (
            f"**Result:** `{calc_result.result}`\n\n"
            f"**Formula:** {calc_result.formula}\n\n"
            f"**Step-by-Step Calculation:**\n{steps_md}"
        )
        assistant_msg = _save_message(
            sid,
            "assistant",
            reply,
            mode,
            {"action": "calculation", "calculation": calc_result.to_dict()},
        )
        return {
            "session_id": sid,
            "user_message": user_msg_record,
            "assistant_message": assistant_msg,
        }

    # 3. Research mode uses live external sources first
    if mode == "research":
        research_data = run_research(query=user_message, language=language, include_academic=True, settings=cfg)
        assistant_msg = _save_message(
            sid,
            "assistant",
            research_data["summary"],
            mode,
            {
                "action": "research",
                "sources": research_data["sources"],
                "synthesis_mode": research_data["synthesis_mode"],
            },
        )
        return {
            "session_id": sid,
            "user_message": user_msg_record,
            "assistant_message": assistant_msg,
        }

    # 4. General / Study / Coding / Personal / Report conversational AI via configured LLM
    history_rows = session.get("messages", [])[-16:]
    conversation_messages = [
        {"role": m["role"], "content": m["content"]}
        for m in history_rows
        if m["role"] in ("user", "assistant")
    ]
    conversation_messages.append({"role": "user", "content": user_message})

    extra_context = ""
    if mode == "personal":
        extra_context = f"\n\n{_get_pending_tasks_context()}"

    system_prompt = (
        f"{MODE_INSTRUCTIONS.get(mode, MODE_INSTRUCTIONS['general'])}\n"
        f"{language_instruction(language)}\n"
        "Remember relevant context from earlier messages in this session. "
        "Keep answers clear, structured with headings/bullet points when helpful, and never invent fake links or fake actions."
        f"{extra_context}"
    )

    try:
        llm_resp = generate_completion(
            system_prompt=system_prompt,
            messages=conversation_messages,
            temperature=0.55 if mode in ("coding", "study") else 0.65,
            settings=cfg,
        )
        assistant_msg = _save_message(
            sid,
            "assistant",
            llm_resp.text,
            mode,
            {"provider": llm_resp.provider, "model": llm_resp.model},
        )
        return {
            "session_id": sid,
            "user_message": user_msg_record,
            "assistant_message": assistant_msg,
        }
    except LLMNotConfiguredError as exc:
        setup_msg = (
            "### Deepali LLM API Key Not Configured Yet\n\n"
            f"{exc}\n\n"
            "**Quick Setup (2 minutes):**\n"
            "1. Copy `backend/.env.example` to `backend/.env`.\n"
            "2. Set `LLM_PROVIDER` (`gemini`, `openai`, `groq`, or `openrouter`) and paste your `LLM_API_KEY`.\n"
            "3. Restart the FastAPI server.\n\n"
            "Meanwhile, **Calculator**, **Live Web Research**, **To-Do Task Manager**, and **PDF Report Export** work immediately!"
        )
        assistant_msg = _save_message(
            sid,
            "assistant",
            setup_msg,
            mode,
            {"needs_api_key": True},
        )
        return {
            "session_id": sid,
            "user_message": user_msg_record,
            "assistant_message": assistant_msg,
        }
    except LLMProviderError as exc:
        err_msg = f"I couldn't reach the configured LLM provider right now: `{exc}`"
        assistant_msg = _save_message(
            sid,
            "assistant",
            err_msg,
            mode,
            {"error": True},
        )
        return {
            "session_id": sid,
            "user_message": user_msg_record,
            "assistant_message": assistant_msg,
        }
