import { useState } from "react";
import { BookOpen, GraduationCap, Loader2, Volume2, VolumeX } from "lucide-react";
import { api, ApiClientError } from "../api/client";
import type { LanguagePref } from "../types";
import { MarkdownView } from "./MarkdownView";

interface StudyAssistantViewProps {
  language: LanguagePref;
  ttsSupported: boolean;
  speakingId: string | null;
  onSpeak: (text: string, id: string) => void;
  onStopSpeak: () => void;
  onOpenSetup: () => void;
}

type StudyAction = "explain" | "notes" | "exam_questions" | "assignment_help";
type StudyLevel = "School" | "B.Tech / Undergraduate" | "Beginner" | "Advanced";

export function StudyAssistantView({
  language,
  ttsSupported,
  speakingId,
  onSpeak,
  onStopSpeak,
  onOpenSetup,
}: StudyAssistantViewProps) {
  const [action, setAction] = useState<StudyAction>("explain");
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState<StudyLevel>("B.Tech / Undergraduate");
  const [questionCount, setQuestionCount] = useState(5);
  const [extraContext, setExtraContext] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsKey, setNeedsKey] = useState(false);
  const [result, setResult] = useState<{ content: string; model: string } | null>(null);

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() || loading) return;
    setLoading(true);
    setError(null);
    setNeedsKey(false);
    try {
      const res = await api.runStudy({
        action,
        topic: topic.trim(),
        level,
        language,
        question_count: questionCount,
        extra_context: extraContext.trim(),
      });
      setResult({ content: res.content, model: res.model });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
        if (err.code === "LLM_NOT_CONFIGURED") setNeedsKey(true);
      } else {
        setError("Study request failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const isSpeaking = speakingId === "study-result";

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-indigo-500" />
            <span>Study Assistant</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Simplify complex concepts, generate revision notes, practice exam questions, and get assignment guidance.
          </p>
        </div>

        <form
          onSubmit={handleRun}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-sm"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: "explain", label: "Explain Topic" },
              { id: "notes", label: "Revision Notes" },
              { id: "exam_questions", label: "Exam Questions" },
              { id: "assignment_help", label: "Assignment Help" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setAction(item.id as StudyAction)}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                  action === item.id
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-400"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Topic / Subject
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Deadlock in Operating Systems, Backpropagation, SQL Normalization..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Level
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as StudyLevel)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                <option value="School">School</option>
                <option value="Beginner">Beginner</option>
                <option value="B.Tech / Undergraduate">B.Tech / Undergraduate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          {action === "exam_questions" && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Number of Questions: <strong>{questionCount}</strong>
              </label>
              <input
                type="range"
                min={3}
                max={12}
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Assignment Question or Specific Focus (Optional)
            </label>
            <textarea
              rows={2}
              value={extraContext}
              onChange={(e) => setExtraContext(e.target.value)}
              placeholder="Paste your syllabus subtopics, assignment prompt, or specific doubts..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={!topic.trim() || loading}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 transition"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpen className="w-4 h-4" />}
            <span>Generate Study Material</span>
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
            <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                Deepali Study Guide • {result.model}
              </span>
              {ttsSupported && (
                <button
                  type="button"
                  onClick={() =>
                    isSpeaking ? onStopSpeak() : onSpeak(result.content, "study-result")
                  }
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{isSpeaking ? "Stop Speaking" : "Listen"}</span>
                </button>
              )}
            </div>
            <MarkdownView content={result.content} />
          </div>
        )}
      </div>
    </div>
  );
}
