"""Secure backend LLM client supporting Gemini, OpenAI, Groq, OpenRouter, and custom endpoints."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any
import requests

from ..config import Settings, load_settings


class LLMNotConfiguredError(RuntimeError):
    """Raised when no LLM_API_KEY is configured in backend/.env."""


class LLMProviderError(RuntimeError):
    """Raised when the upstream LLM API returns an error or times out."""


@dataclass
class LLMResponse:
    text: str
    provider: str
    model: str


OPENAI_COMPATIBLE_URLS = {
    "openai": "https://api.openai.com/v1/chat/completions",
    "groq": "https://api.groq.com/openai/v1/chat/completions",
    "openrouter": "https://openrouter.ai/api/v1/chat/completions",
}


def language_instruction(language: str) -> str:
    if language == "Hindi":
        return "Respond primarily in natural, clear Hindi (Devanagari script), keeping technical terms readable."
    if language == "Hinglish":
        return "Respond in natural, friendly Hinglish (Hindi written in Roman script mixed naturally with English technical terms)."
    if language == "English":
        return "Respond in clear, natural English."
    return (
        "Match the user's language naturally: if the user writes in Hindi (Devanagari), reply in Hindi; "
        "if they write in Hinglish (Roman Hindi + English), reply in Hinglish; otherwise reply in English."
    )


def generate_completion(
    *,
    system_prompt: str,
    messages: list[dict[str, str]],
    temperature: float = 0.6,
    max_tokens: int = 2048,
    settings: Settings | None = None,
) -> LLMResponse:
    cfg = settings or load_settings()
    if not cfg.llm_configured:
        raise LLMNotConfiguredError(
            "LLM API key is not configured. Add LLM_API_KEY in backend/.env (see backend/.env.example) and restart the backend."
        )

    provider = cfg.llm_provider
    if provider == "gemini":
        text = _call_gemini(
            api_key=cfg.llm_api_key,
            model=cfg.llm_model,
            system_prompt=system_prompt,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        return LLMResponse(text=text, provider=provider, model=cfg.llm_model)

    base_url = cfg.llm_base_url or OPENAI_COMPATIBLE_URLS.get(provider, "")
    if not base_url:
        raise LLMProviderError(
            f"Unsupported LLM_PROVIDER '{provider}' without LLM_BASE_URL."
        )

    text = _call_openai_compatible(
        url=base_url,
        api_key=cfg.llm_api_key,
        model=cfg.llm_model,
        system_prompt=system_prompt,
        messages=messages,
        temperature=temperature,
        max_tokens=max_tokens,
    )
    return LLMResponse(text=text, provider=provider, model=cfg.llm_model)


def _call_gemini(
    *,
    api_key: str,
    model: str,
    system_prompt: str,
    messages: list[dict[str, str]],
    temperature: float,
    max_tokens: int,
) -> str:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    contents: list[dict[str, Any]] = []
    for msg in messages:
        role = "model" if msg.get("role") == "assistant" else "user"
        contents.append({"role": role, "parts": [{"text": msg.get("content", "")}]})

    payload: dict[str, Any] = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": max_tokens,
        },
    }

    try:
        resp = requests.post(
            url,
            params={"key": api_key},
            json=payload,
            timeout=45,
        )
    except requests.RequestException as exc:
        raise LLMProviderError(f"Failed to connect to Gemini API: {exc}") from exc

    if resp.status_code >= 400:
        detail = _extract_error_message(resp)
        raise LLMProviderError(f"Gemini API error ({resp.status_code}): {detail}")

    data = resp.json()
    candidates = data.get("candidates") or []
    if not candidates:
        raise LLMProviderError("Gemini API returned no response candidates.")

    parts = candidates[0].get("content", {}).get("parts", [])
    text = "".join(part.get("text", "") for part in parts).strip()
    if not text:
        raise LLMProviderError("Gemini API returned an empty response.")
    return text


def _call_openai_compatible(
    *,
    url: str,
    api_key: str,
    model: str,
    system_prompt: str,
    messages: list[dict[str, str]],
    temperature: float,
    max_tokens: int,
) -> str:
    endpoint = url if url.endswith("/chat/completions") else f"{url.rstrip('/')}/chat/completions"
    formatted_messages = [{"role": "system", "content": system_prompt}]
    for msg in messages:
        role = msg.get("role", "user")
        if role not in ("user", "assistant", "system"):
            role = "user"
        formatted_messages.append({"role": role, "content": msg.get("content", "")})

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "messages": formatted_messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }

    try:
        resp = requests.post(endpoint, headers=headers, json=payload, timeout=45)
    except requests.RequestException as exc:
        raise LLMProviderError(f"Failed to connect to LLM provider: {exc}") from exc

    if resp.status_code >= 400:
        detail = _extract_error_message(resp)
        raise LLMProviderError(f"LLM API error ({resp.status_code}): {detail}")

    data = resp.json()
    choices = data.get("choices") or []
    if not choices:
        raise LLMProviderError("LLM provider returned no choices.")
    text = (choices[0].get("message") or {}).get("content", "").strip()
    if not text:
        raise LLMProviderError("LLM provider returned an empty response.")
    return text


def _extract_error_message(resp: requests.Response) -> str:
    try:
        data = resp.json()
        if isinstance(data, dict):
            err = data.get("error")
            if isinstance(err, dict):
                return str(err.get("message") or err)
            return str(data.get("detail") or data.get("message") or data)
    except Exception:
        pass
    return resp.text[:300]
