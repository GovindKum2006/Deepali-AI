import { useState } from "react";
import { Bug, Code2, Loader2, Sparkles } from "lucide-react";
import { api, ApiClientError } from "../api/client";
import type { LanguagePref } from "../types";
import { MarkdownView } from "./MarkdownView";

interface CodingAssistantViewProps {
  language: LanguagePref;
  onOpenSetup: () => void;
}

type CodingAction = "debug" | "explain" | "generate" | "optimize";
type TechStack = "Python" | "SQL" | "HTML" | "CSS" | "JavaScript" | "AI / ML";

export function CodingAssistantView({ language, onOpenSetup }: CodingAssistantViewProps) {
  const [tech, setTech] = useState<TechStack>("Python");
  const [action, setAction] = useState<CodingAction>("debug");
  const [prompt, setPrompt] = useState("");
  const [code, setCode] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsKey, setNeedsKey] = useState(false);
  const [result, setResult] = useState<{ content: string; model: string } | null>(null);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    setNeedsKey(false);
    try {
      const res = await api.runCoding({
        action,
        tech,
        prompt: prompt.trim(),
        code: code.trim(),
        error_message: errorMessage.trim(),
        language,
      });
      setResult({ content: res.content, model: res.model });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
        if (err.code === "LLM_NOT_CONFIGURED") setNeedsKey(true);
      } else {
        setError("Coding assistant request failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Code2 className="w-6 h-6 text-indigo-500" />
            <span>Coding &amp; AI Assistant</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Debug errors, explain code step-by-step, or write clean Python, SQL, HTML, CSS, JavaScript, and AI/ML solutions.
          </p>
        </div>

        <form
          onSubmit={handleRun}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-sm"
        >
          <div className="flex flex-wrap gap-2">
            {(["Python", "SQL", "HTML", "CSS", "JavaScript", "AI / ML"] as TechStack[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTech(t)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                  tech === t
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: "debug", label: "Debug Error" },
              { id: "explain", label: "Explain Step-by-Step" },
              { id: "generate", label: "Write Code" },
              { id: "optimize", label: "Optimize & Review" },
            ].map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAction(a.id as CodingAction)}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                  action === a.id
                    ? "bg-violet-600 text-white border-violet-600"
                    : "bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Task Description / Question
            </label>
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                action === "generate"
                  ? `e.g., Write a ${tech} function to find top 3 students by score...`
                  : "Describe what this code should do or what you want explained..."
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          {action !== "generate" && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Paste Your Code
              </label>
              <textarea
                rows={7}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={`Paste ${tech} code here...`}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950 text-slate-100 px-3.5 py-3 text-xs sm:text-sm font-mono"
              />
            </div>
          )}

          {action === "debug" && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Error Message / Traceback (Optional)
              </label>
              <textarea
                rows={2}
                value={errorMessage}
                onChange={(e) => setErrorMessage(e.target.value)}
                placeholder="Paste terminal error or stack trace..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs font-mono text-rose-600 dark:text-rose-300"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 transition"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : action === "debug" ? (
              <Bug className="w-4 h-4" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>Run Coding Assistant</span>
          </button>
        </form>

        {error && (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-sm text-amber-800 dark:text-amber-200 space-y-2">
            <p>{error}</p>
            {needsKey && (
              <button
                type="button"
                onClick={onOpenSetup}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-600 text-white hover:bg-amber-500 transition"
              >
                How to Configure LLM_API_KEY
              </button>
            )}
          </div>
        )}

        {result && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm">
            <div className="pb-3 mb-4 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              Deepali Coding Assistant • {tech} • {result.model}
            </div>
            <MarkdownView content={result.content} />
          </div>
        )}
      </div>
    </div>
  );
}
