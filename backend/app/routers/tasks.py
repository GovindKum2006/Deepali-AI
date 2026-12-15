"""Personal Assistant endpoints: To-Do CRUD and Daily Work Planning."""

from __future__ import annotations

import uuid
from fastapi import APIRouter, HTTPException

from ..config import load_settings
from ..database import get_db, utc_now_iso
from ..models import DailyPlanRequest, TaskCreate, TaskUpdate
from ..services.llm_service import (
    LLMNotConfiguredError,
    LLMProviderError,
    generate_completion,
    language_instruction,
)

router = APIRouter(prefix="/api/tasks", tags=["Personal Assistant"])

PRIORITY_RANK = {"High": 0, "Medium": 1, "Low": 2}


@router.get("")
def list_tasks(status: str | None = None, category: str | None = None):
    query = "SELECT * FROM tasks WHERE 1=1"
    params: list[str] = []
    if status in ("pending", "completed"):
        query += " AND status = ?"
        params.append(status)
    if category:
        query += " AND category = ?"
        params.append(category)
    query += " ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC"

    with get_db() as conn:
        rows = conn.execute(query, params).fetchall()
    return {"tasks": [dict(r) for r in rows]}


@router.post("", status_code=201)
def create_task(payload: TaskCreate):
    task_id = uuid.uuid4().hex[:10]
    now = utc_now_iso()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO tasks (id, title, description, category, priority, status, due_date, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?)
            """,
            (
                task_id,
                payload.title.strip(),
                payload.description.strip(),
                payload.category,
                payload.priority,
                payload.due_date.strip(),
                now,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return {"task": dict(row)}


@router.patch("/{task_id}")
def update_task(task_id: str, payload: TaskUpdate):
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Task not found.")
        cur = dict(existing)
        now = utc_now_iso()
        conn.execute(
            """
            UPDATE tasks
            SET title = ?, description = ?, category = ?, priority = ?, status = ?, due_date = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                payload.title.strip() if payload.title is not None else cur["title"],
                payload.description.strip() if payload.description is not None else cur["description"],
                payload.category or cur["category"],
                payload.priority or cur["priority"],
                payload.status or cur["status"],
                payload.due_date.strip() if payload.due_date is not None else cur["due_date"],
                now,
                task_id,
            ),
        )
        updated = conn.execute("SELECT * FROM tasks WHERE id = ?", (task_id,)).fetchone()
    return {"task": dict(updated)}


@router.delete("/{task_id}")
def delete_task(task_id: str):
    with get_db() as conn:
        cur = conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Task not found.")
    return {"deleted": True, "task_id": task_id}


@router.post("/plan")
def generate_daily_plan(payload: DailyPlanRequest):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM tasks WHERE status = 'pending' ORDER BY created_at ASC"
        ).fetchall()
    pending_tasks = sorted([dict(r) for r in rows], key=lambda t: PRIORITY_RANK.get(t["priority"], 1))

    cfg = load_settings()
    task_summary = (
        "\n".join(
            f"- [{t['priority']}] {t['title']} (Category: {t['category']}"
            f"{', Due: ' + t['due_date'] if t['due_date'] else ''})"
            for t in pending_tasks
        )
        or "No pending tasks recorded yet."
    )

    if cfg.llm_configured:
        try:
            system_prompt = (
                "You are Deepali, an expert Personal Productivity Assistant. "
                "Create a realistic, time-blocked daily schedule based on the user's pending tasks, priority levels, "
                "available hours, and main goal. Include short breaks and a quick end-of-day review tip. "
                f"{language_instruction(payload.language)}"
            )
            user_prompt = (
                f"Available Productive Hours: {payload.available_hours}\n"
                f"Primary Focus Goal: {payload.focus_goal or 'Complete high-priority pending tasks'}\n\n"
                f"Pending To-Do List:\n{task_summary}"
            )
            llm_resp = generate_completion(
                system_prompt=system_prompt,
                messages=[{"role": "user", "content": user_prompt}],
                temperature=0.5,
                settings=cfg,
            )
            return {
                "plan": llm_resp.text,
                "plan_mode": "ai",
                "task_count": len(pending_tasks),
            }
        except (LLMNotConfiguredError, LLMProviderError):
            pass

    # Deterministic priority-based time-blocking fallback when LLM key is absent
    if not pending_tasks:
        plan_text = (
            f"### Smart Daily Plan ({payload.available_hours:g} hrs)\n\n"
            f"**Primary Focus:** {payload.focus_goal or 'Plan your top 3 priorities'}\n\n"
            "You have 0 pending tasks in your To-Do list. Add a few tasks above and click **Generate Daily Plan** "
            "for a prioritized time-blocked schedule!"
        )
    else:
        total_mins = int(payload.available_hours * 60)
        slot_mins = max(25, min(90, total_mins // max(1, len(pending_tasks))))
        current_hour = 9
        current_min = 0
        blocks: list[str] = []
        for idx, t in enumerate(pending_tasks[:8], start=1):
            start_str = f"{current_hour:02d}:{current_min:02d}"
            end_total = current_hour * 60 + current_min + slot_mins
            end_h, end_m = divmod(end_total, 60)
            end_str = f"{end_h % 24:02d}:{end_m:02d}"
            due_note = f" *(Due: {t['due_date']})*" if t["due_date"] else ""
            blocks.append(
                f"{idx}. **{start_str} – {end_str}** | `[{t['priority']}]` **{t['title']}** ({t['category']}){due_note}"
            )
            # Add 10-minute buffer
            next_total = end_total + 10
            current_hour, current_min = divmod(next_total, 60)

        plan_text = (
            f"### Prioritized Daily Schedule ({payload.available_hours:g} hrs)\n\n"
            f"**Focus Goal:** {payload.focus_goal or 'Tackle High-priority items first'}\n\n"
            + "\n".join(blocks)
            + "\n\n*Tip: Configure `LLM_API_KEY` in `backend/.env` for AI-personalized coaching and Hinglish/Hindi plans.*"
        )

    return {
        "plan": plan_text,
        "plan_mode": "priority_schedule",
        "task_count": len(pending_tasks),
    }
