"""Live research service fetching reliable sources (Wikipedia, arXiv, DuckDuckGo) with optional AI synthesis."""

from __future__ import annotations

import xml.etree.ElementTree as ET
from dataclasses import dataclass
from typing import Any
from urllib.parse import quote
import requests

from ..config import Settings, load_settings
from .llm_service import (
    LLMNotConfiguredError,
    LLMProviderError,
    generate_completion,
    language_instruction,
)

HEADERS = {"User-Agent": "DeepaliAI-ResearchAssistant/1.0 (BTech Project)"}


@dataclass
class ResearchSource:
    title: str
    url: str
    snippet: str
    provider: str

    def to_dict(self) -> dict[str, str]:
        return {
            "title": self.title,
            "url": self.url,
            "snippet": self.snippet,
            "provider": self.provider,
        }


def fetch_wikipedia_sources(query: str, limit: int = 3) -> list[ResearchSource]:
    sources: list[ResearchSource] = []
    try:
        search_resp = requests.get(
            "https://en.wikipedia.org/w/api.php",
            params={
                "action": "query",
                "list": "search",
                "srsearch": query,
                "srlimit": limit,
                "format": "json",
                "utf8": 1,
            },
            headers=HEADERS,
            timeout=10,
        )
        search_resp.raise_for_status()
        hits = search_resp.json().get("query", {}).get("search", [])
    except requests.RequestException:
        return sources

    for hit in hits[:limit]:
        title = hit.get("title", "").strip()
        if not title:
            continue
        encoded_title = quote(title.replace(" ", "_"))
        summary_text = ""
        page_url = f"https://en.wikipedia.org/wiki/{encoded_title}"
        try:
            sum_resp = requests.get(
                f"https://en.wikipedia.org/api/rest_v1/page/summary/{encoded_title}",
                headers=HEADERS,
                timeout=8,
            )
            if sum_resp.status_code == 200:
                sum_data = sum_resp.json()
                summary_text = (sum_data.get("extract") or "").strip()
                content_urls = sum_data.get("content_urls", {}).get("desktop", {})
                page_url = content_urls.get("page") or page_url
        except requests.RequestException:
            pass

        if not summary_text:
            raw_snippet = hit.get("snippet", "")
            summary_text = (
                raw_snippet.replace('<span class="searchmatch">', "")
                .replace("</span>", "")
                .strip()
            )

        if summary_text:
            sources.append(
                ResearchSource(
                    title=title,
                    url=page_url,
                    snippet=summary_text[:700],
                    provider="Wikipedia",
                )
            )
    return sources


def fetch_arxiv_sources(query: str, limit: int = 2) -> list[ResearchSource]:
    sources: list[ResearchSource] = []
    try:
        resp = requests.get(
            "https://export.arxiv.org/api/query",
            params={
                "search_query": f"all:{query}",
                "start": 0,
                "max_results": limit,
            },
            headers=HEADERS,
            timeout=10,
        )
        resp.raise_for_status()
        root = ET.fromstring(resp.text)
    except (requests.RequestException, ET.ParseError):
        return sources

    ns = {"atom": "http://www.w3.org/2005/Atom"}
    for entry in root.findall("atom:entry", ns):
        title_el = entry.find("atom:title", ns)
        summary_el = entry.find("atom:summary", ns)
        id_el = entry.find("atom:id", ns)
        title = " ".join((title_el.text or "").split()) if title_el is not None else ""
        summary = " ".join((summary_el.text or "").split()) if summary_el is not None else ""
        url = (id_el.text or "").strip() if id_el is not None else ""
        if title and url:
            sources.append(
                ResearchSource(
                    title=title,
                    url=url,
                    snippet=summary[:600],
                    provider="arXiv",
                )
            )
    return sources


def fetch_duckduckgo_sources(query: str) -> list[ResearchSource]:
    sources: list[ResearchSource] = []
    try:
        resp = requests.get(
            "https://api.duckduckgo.com/",
            params={
                "q": query,
                "format": "json",
                "no_html": 1,
                "skip_disambig": 1,
            },
            headers=HEADERS,
            timeout=8,
        )
        resp.raise_for_status()
        data = resp.json()
    except (requests.RequestException, ValueError):
        return sources

    abstract = (data.get("AbstractText") or "").strip()
    abstract_url = (data.get("AbstractURL") or "").strip()
    heading = (data.get("Heading") or query).strip()
    source_name = (data.get("AbstractSource") or "DuckDuckGo").strip()

    if abstract and abstract_url:
        sources.append(
            ResearchSource(
                title=f"{heading} ({source_name})",
                url=abstract_url,
                snippet=abstract[:650],
                provider=source_name,
            )
        )
    return sources


def run_research(
    *,
    query: str,
    language: str = "English",
    include_academic: bool = True,
    settings: Settings | None = None,
) -> dict[str, Any]:
    cfg = settings or load_settings()

    wiki_sources = fetch_wikipedia_sources(query, limit=3)
    ddg_sources = fetch_duckduckgo_sources(query)
    arxiv_sources = fetch_arxiv_sources(query, limit=2) if include_academic else []

    seen_urls: set[str] = set()
    sources: list[ResearchSource] = []
    for src in [*ddg_sources, *wiki_sources, *arxiv_sources]:
        if src.url and src.url not in seen_urls:
            seen_urls.add(src.url)
            sources.append(src)

    if not sources:
        return {
            "query": query,
            "summary": (
                f"No live external articles could be retrieved for '{query}' right now. "
                "Please check your internet connection or try a broader search term."
            ),
            "sources": [],
            "synthesis_mode": "none",
        }

    source_context = "\n\n".join(
        f"[{idx + 1}] {src.title} ({src.provider})\nURL: {src.url}\nExcerpt: {src.snippet}"
        for idx, src in enumerate(sources)
    )

    if cfg.llm_configured:
        try:
            system_prompt = (
                "You are Deepali, an accurate Research Assistant. "
                "Synthesize a clear, well-structured research brief ONLY using the verified retrieved sources below. "
                "Cite source numbers like [1], [2] inline, include key findings as bullet points, and list a brief takeaway. "
                f"{language_instruction(language)}"
            )
            llm_resp = generate_completion(
                system_prompt=system_prompt,
                messages=[
                    {
                        "role": "user",
                        "content": f"Research Topic: {query}\n\nVerified Sources:\n{source_context}",
                    }
                ],
                temperature=0.35,
                settings=cfg,
            )
            return {
                "query": query,
                "summary": llm_resp.text,
                "sources": [s.to_dict() for s in sources],
                "synthesis_mode": "ai",
                "provider": llm_resp.provider,
                "model": llm_resp.model,
            }
        except (LLMNotConfiguredError, LLMProviderError):
            # Fall back to deterministic multi-source brief if LLM call fails
            pass

    # Deterministic extractive synthesis from verified retrieved sources
    bullets = []
    for idx, src in enumerate(sources, start=1):
        bullets.append(f"### [{idx}] {src.title} (*{src.provider}*)\n{src.snippet}\n- **Source:** {src.url}")

    extractive_summary = (
        f"## Research Summary: {query}\n\n"
        "Here are the verified live findings retrieved from reliable knowledge bases "
        "(configure `LLM_API_KEY` in `backend/.env` to enable AI cross-source synthesis in Hindi, English, or Hinglish):\n\n"
        + "\n\n".join(bullets)
    )

    return {
        "query": query,
        "summary": extractive_summary,
        "sources": [s.to_dict() for s in sources],
        "synthesis_mode": "extractive",
    }
