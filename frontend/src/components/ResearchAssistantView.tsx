import { useState } from "react";
import { ExternalLink, Globe, Loader2, Search, Volume2, VolumeX } from "lucide-react";
import { api, ApiClientError } from "../api/client";
import type { LanguagePref, ResearchSource } from "../types";
import { MarkdownView } from "./MarkdownView";

interface ResearchAssistantViewProps {
  language: LanguagePref;
  ttsSupported: boolean;
  speakingId: string | null;
  onSpeak: (text: string, id: string) => void;
  onStopSpeak: () => void;
}

export function ResearchAssistantView({
  language,
  ttsSupported,
  speakingId,
  onSpeak,
  onStopSpeak,
}: ResearchAssistantViewProps) {
  const [query, setQuery] = useState("");
  const [includeAcademic, setIncludeAcademic] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    query: string;
    summary: string;
    sources: ResearchSource[];
    synthesis_mode: string;
  } | null>(null);

  const handleResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.researchTopic({
        query: query.trim(),
        language,
        include_academic: includeAcademic,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Research request failed.");
    } finally {
      setLoading(false);
    }
  };

  const isSpeaking = speakingId === "research-result";

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-6 h-6 text-indigo-500" />
            <span>Research Assistant</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Searches live Wikipedia, DuckDuckGo, and arXiv academic papers, summarizes findings, and provides verified links.
          </p>
        </div>

        <form
          onSubmit={handleResearch}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3 shadow-sm"
        >
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter any topic (e.g., Transformer architecture, Quantum computing, Green hydrogen)..."
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={!query.trim() || loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 transition shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              <span>Research Topic</span>
            </button>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeAcademic}
              onChange={(e) => setIncludeAcademic(e.target.checked)}
              className="rounded accent-indigo-600"
            />
            <span>Include arXiv academic research papers</span>
          </label>
        </form>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {data && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {data.synthesis_mode === "ai"
                    ? "AI-Synthesized Research Brief"
                    : "Verified Multi-Source Extract"}
                </span>
                {ttsSupported && (
                  <button
                    type="button"
                    onClick={() =>
                      isSpeaking ? onStopSpeak() : onSpeak(data.summary, "research-result")
                    }
                    className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{isSpeaking ? "Stop" : "Speak Summary"}</span>
                  </button>
                )}
              </div>
              <MarkdownView content={data.summary} />
            </div>

            <div className="lg:col-span-4 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Verified Source Links ({data.sources.length})
              </h3>
              {data.sources.length === 0 ? (
                <p className="text-xs text-slate-500">No external sources returned.</p>
              ) : (
                data.sources.map((src, idx) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500/60 transition shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        [{idx + 1}] {src.title}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    </div>
                    <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 mb-1.5">
                      {src.provider}
                    </span>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-3">
                      {src.snippet}
                    </p>
                  </a>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
