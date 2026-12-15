"""FastAPI application entrypoint for Deepali AI."""

from __future__ import annotations

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import load_settings
from .database import init_db
from .routers import calculator, capabilities, chat, reports, research, tasks


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = load_settings()
    init_db(settings.db_path)
    yield


def create_app() -> FastAPI:
    settings = load_settings()
    app = FastAPI(
        title="Deepali AI Backend",
        description="Intelligent Personal AI Assistant API (Chat, Voice Support, Tasks, Study, Research, Calculator, Coding, PDF Reports)",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_origin_regex=settings.cors_origin_regex or None,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/")
    def root():
        return {
            "service": "Deepali AI Backend",
            "status": "ok",
            "health": "/api/health",
            "docs": "/docs",
        }

    @app.get("/api/health")
    def health():
        cfg = load_settings()
        return {
            "status": "ok",
            **cfg.public_status(),
        }

    app.include_router(chat.router)
    app.include_router(tasks.router)
    app.include_router(calculator.router)
    app.include_router(research.router)
    app.include_router(capabilities.router)
    app.include_router(reports.router)

    return app


app = create_app()
