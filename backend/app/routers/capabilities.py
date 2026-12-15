"""Dedicated Study Assistant and Coding Assistant endpoints."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from ..models import CodingRequest, StudyRequest
from ..services.llm_service import (
    LLMNotConfiguredError,
    LLMProviderError,
    generate_completion,
    language_instruction,
)

router = APIRouter(prefix="/api", tags=["Study & Coding Assistants"])


@router.post("/study")
def study_assistant(payload: StudyRequest):
    action_prompts = {
        "explain": (
            f"Explain the topic '{payload.topic}' for a {payload.level} student in simple, crystal-clear language. "
            "Include: (1) Simple intuition/analogy, (2) Core concepts step by step, (3) Real-world example, and (4) Quick summary."
        ),
        "notes": (
            f"Create well-organized revision notes for '{payload.topic}' tailored to {payload.level}. "
            "Use clear headings, bullet definitions, key formulas/points, and a quick-recall cheat sheet."
        ),
        "exam_questions": (
            f"Generate {payload.question_count} exam practice questions on '{payload.topic}' for {payload.level}. "
            "Include a mix of MCQs (with answer key) and short/long descriptive questions with concise model answers."
        ),
        "assignment_help": (
            f"Help the student understand and solve their assignment on '{payload.topic}' ({payload.level}). "
            "Walk through the methodology step by step so they genuinely learn."
        ),
    }

    system_prompt = (
        "You are Deepali, an encouraging, crystal-clear Study Assistant for students. "
        f"{language_instruction(payload.language)}"
    )
    user_content = action_prompts[payload.action]
    if payload.extra_context.strip():
        user_content += f"\n\nAdditional Student Context / Question:\n{payload.extra_context.strip()}"

    try:
        resp = generate_completion(
            system_prompt=system_prompt,
            messages=[{"role": "user", "content": user_content}],
            temperature=0.5,
        )
        return {
            "topic": payload.topic,
            "action": payload.action,
            "content": resp.text,
            "provider": resp.provider,
            "model": resp.model,
        }
    except LLMNotConfiguredError as exc:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "LLM_NOT_CONFIGURED",
                "message": str(exc),
            },
        ) from exc
    except LLMProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.post("/coding")
def coding_assistant(payload: CodingRequest):
    if payload.action in ("debug", "explain", "optimize") and not payload.code.strip() and not payload.prompt.strip():
        raise HTTPException(status_code=400, detail="Please paste your code or describe the problem.")

    action_guides = {
        "debug": (
            f"Debug the following {payload.tech} code and error. "
            "1) Identify the exact root cause clearly. 2) Provide the corrected code in a fenced code block. 3) Explain what changed."
        ),
        "explain": (
            f"Explain the following {payload.tech} code step by step (line-by-line or block-by-block), "
            "including time/space complexity or key concepts if relevant."
        ),
        "generate": (
            f"Write clean, modular, well-commented {payload.tech} code for the user's request, "
            "followed by a concise explanation of how it works and how to run/test it."
        ),
        "optimize": (
            f"Review and optimize the following {payload.tech} code for readability, correctness, and performance. "
            "Show the improved version and explain every improvement."
        ),
    }

    system_prompt = (
        "You are Deepali, a senior Software & AI Engineer serving as a Coding Assistant for Python, SQL, HTML, CSS, JavaScript, and AI/ML. "
        "Be precise, verify edge cases, and always format code in proper fenced markdown blocks with language tags. "
        f"{language_instruction(payload.language)}"
    )

    parts = [action_guides[payload.action]]
    if payload.prompt.strip():
        parts.append(f"Task / Question:\n{payload.prompt.strip()}")
    if payload.code.strip():
        parts.append(f"Code:\n```\n{payload.code.strip()}\n```")
    if payload.error_message.strip():
        parts.append(f"Error / Traceback:\n```\n{payload.error_message.strip()}\n```")

    try:
        resp = generate_completion(
            system_prompt=system_prompt,
            messages=[{"role": "user", "content": "\n\n".join(parts)}],
            temperature=0.3,
        )
        return {
            "tech": payload.tech,
            "action": payload.action,
            "content": resp.text,
            "provider": resp.provider,
            "model": resp.model,
        }
    except LLMNotConfiguredError as exc:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "LLM_NOT_CONFIGURED",
                "message": str(exc),
            },
        ) from exc
    except LLMProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
