"""Application configuration loaded securely from environment variables and .env."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BACKEND_DIR / ".env"

DEFAULT_MODELS = {
    "gemini": "gemini-3.5-flash-lite",
    "openai": "gpt-4o-mini",
    "groq": "llama-3.3-70b-versatile",
    "openrouter": "google/gemini-2.5-flash",
    "custom": "gpt-4o-mini",
}


def _parse_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in ('"', "'"):
            val = val[1:-1]
        values[key] = val
    return values


PLACEHOLDER_API_KEYS = {
    "",
    "YOUR_API_KEY",
    "your_api_key_here",
    "your_secret_api_key_here",
    "REPLACE_ME",
}


@dataclass
class Settings:
    llm_provider: str
    llm_api_key: str
    llm_model: str
    llm_base_url: str
    host: str
    port: int
    cors_origins: list[str]
    cors_origin_regex: str
    data_dir: Path
    db_path: Path
    reports_dir: Path

    @property
    def llm_configured(self) -> bool:
        key = self.llm_api_key.strip()
        return bool(key) and key not in PLACEHOLDER_API_KEYS

    def public_status(self) -> dict[str, object]:
        return {
            "assistant_name": "Deepali",
            "llm_configured": self.llm_configured,
            "provider": self.llm_provider,
            "model": self.llm_model,
        }


def load_settings() -> Settings:
    env_values = _parse_env_file(ENV_PATH)

    def get(key: str, default: str = "") -> str:
        # Environment variables take precedence over .env file if explicitly non-empty
        env_val = os.environ.get(key)
        if env_val is not None and env_val.strip() != "":
            return env_val.strip()
        return env_values.get(key, default).strip()

    provider = get("LLM_PROVIDER", "gemini").lower()
    if provider not in DEFAULT_MODELS:
        provider = "gemini"

    model = get("LLM_MODEL", "") or DEFAULT_MODELS[provider]
    cors_raw = get("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    cors_origins = [origin.strip() for origin in cors_raw.split(",") if origin.strip()]
    cors_origin_regex = get("CORS_ORIGIN_REGEX", r"https://.*\.vercel\.app")

    data_dir = BACKEND_DIR / "data"
    reports_dir = BACKEND_DIR / "generated_reports"
    data_dir.mkdir(parents=True, exist_ok=True)
    reports_dir.mkdir(parents=True, exist_ok=True)

    return Settings(
        llm_provider=provider,
        llm_api_key=get("LLM_API_KEY", ""),
        llm_model=model,
        llm_base_url=get("LLM_BASE_URL", ""),
        host=get("HOST", "127.0.0.1"),
        port=int(get("PORT", "8000") or "8000"),
        cors_origins=cors_origins,
        cors_origin_regex=cors_origin_regex,
        data_dir=data_dir,
        db_path=data_dir / "deepali.db",
        reports_dir=reports_dir,
    )
