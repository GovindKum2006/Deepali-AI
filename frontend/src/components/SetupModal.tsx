import { KeyRound, X } from "lucide-react";
import type { HealthStatus } from "../types";

interface SetupModalProps {
  open: boolean;
  health: HealthStatus | null;
  onClose: () => void;
  onRefreshHealth: () => void;
}

export function SetupModal({ open, health, onClose, onRefreshHealth }: SetupModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Backend LLM Configuration
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                API keys are stored securely in <code>backend/.env</code> — never in frontend code.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-500">Status:</span>
            <span
              className={`font-semibold ${
                health?.llm_configured ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {health?.llm_configured ? "Connected" : "LLM_API_KEY Not Set"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Configured Provider:</span>
            <span className="font-mono text-slate-800 dark:text-slate-200">
              {health?.provider || "gemini"} ({health?.model || "gemini-2.5-flash"})
            </span>
          </div>
        </div>

        <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2.5 leading-relaxed">
          <p className="font-semibold text-slate-800 dark:text-slate-100">
            How to connect Gemini, OpenAI, Groq, or OpenRouter:
          </p>
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>
              Copy <code>backend/.env.example</code> to <code>backend/.env</code>.
            </li>
            <li>
              Set <code>LLM_PROVIDER=gemini</code> (or <code>openai</code>, <code>groq</code>, <code>openrouter</code>) and paste your secret key into <code>LLM_API_KEY=...</code>.
            </li>
            <li>
              Restart the FastAPI backend (<code>uvicorn app.main:app --reload</code>) and click <strong>Recheck Connection</strong>.
            </li>
          </ol>
          <pre className="p-3 rounded-xl bg-slate-950 text-slate-100 text-[11px] overflow-x-auto">
{`LLM_PROVIDER=gemini
LLM_API_KEY=your_api_key_here
LLM_MODEL=gemini-2.5-flash`}
          </pre>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onRefreshHealth}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Recheck Connection
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
