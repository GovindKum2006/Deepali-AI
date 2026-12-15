"""Pydantic schemas for Deepali AI API endpoints."""

from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field

AssistantMode = Literal[
    "general",
    "personal",
    "study",
    "research",
    "calculator",
    "coding",
    "report",
]

LanguagePref = Literal["auto", "English", "Hindi", "Hinglish"]


class SessionCreate(BaseModel):
    title: str = Field(default="New Conversation", max_length=120)
    mode: AssistantMode = "general"
    language: LanguagePref = "auto"


class SessionUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=120)
    mode: AssistantMode | None = None
    language: LanguagePref | None = None


class ChatRequest(BaseModel):
    session_id: str | None = None
    message: str = Field(..., min_length=1, max_length=8000)
    mode: AssistantMode = "general"
    language: LanguagePref = "auto"


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(default="", max_length=1000)
    category: Literal["Personal", "Study", "Work", "Coding", "Health"] = "Personal"
    priority: Literal["High", "Medium", "Low"] = "Medium"
    due_date: str = Field(default="", max_length=40)


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=1000)
    category: Literal["Personal", "Study", "Work", "Coding", "Health"] | None = None
    priority: Literal["High", "Medium", "Low"] | None = None
    status: Literal["pending", "completed"] | None = None
    due_date: str | None = Field(default=None, max_length=40)


class DailyPlanRequest(BaseModel):
    focus_goal: str = Field(default="", max_length=500)
    available_hours: float = Field(default=6.0, ge=1.0, le=18.0)
    language: LanguagePref = "English"


class CalculatorRequest(BaseModel):
    kind: Literal["expression", "percentage", "average", "profit_loss"] = "expression"
    expression: str = Field(default="", max_length=500)
    # Percentage fields
    percentage_mode: Literal["percent_of", "what_percent", "increase_by", "decrease_by"] = "percent_of"
    value_a: float | None = None
    value_b: float | None = None
    # Average fields
    numbers: list[float] | None = None
    # Profit & Loss fields
    cost_price: float | None = None
    selling_price: float | None = None
    quantity: float = Field(default=1.0, gt=0)


class StudyRequest(BaseModel):
    action: Literal["explain", "notes", "exam_questions", "assignment_help"] = "explain"
    topic: str = Field(..., min_length=1, max_length=500)
    level: Literal["School", "B.Tech / Undergraduate", "Beginner", "Advanced"] = "B.Tech / Undergraduate"
    language: LanguagePref = "English"
    question_count: int = Field(default=5, ge=1, le=15)
    extra_context: str = Field(default="", max_length=3000)


class ResearchRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=300)
    language: LanguagePref = "English"
    include_academic: bool = True


class CodingRequest(BaseModel):
    action: Literal["debug", "explain", "generate", "optimize"] = "explain"
    tech: Literal["Python", "SQL", "HTML", "CSS", "JavaScript", "AI / ML"] = "Python"
    prompt: str = Field(default="", max_length=3000)
    code: str = Field(default="", max_length=12000)
    error_message: str = Field(default="", max_length=4000)
    language: LanguagePref = "English"


class ReportRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    report_type: Literal[
        "Project Documentation",
        "Research Report",
        "Technical Summary",
        "Study Notes Report",
    ] = "Project Documentation"
    topic: str = Field(..., min_length=2, max_length=1000)
    author: str = Field(default="Prepared with Deepali AI", max_length=120)
    language: LanguagePref = "English"
    include_research: bool = True
    custom_notes: str = Field(default="", max_length=6000)


class ApiErrorDetail(BaseModel):
    code: str
    message: str
    details: dict[str, Any] | None = None
