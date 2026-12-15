import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Calculator,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { AssistantMode, ChatMessage, LanguagePref } from "../types";
import { MarkdownView } from "./MarkdownView";
import { useVoiceInput } from "../hooks/useVoiceInput";

interface ChatViewProps {
  messages: ChatMessage[];
  mode: AssistantMode;
  language: LanguagePref;
  loading: boolean;
  error: string | null;
  autoSpeak: boolean;
  speakingId: string | null;
  ttsSupported: boolean;
  onModeChange: (mode: AssistantMode) => void;
  onSendMessage: (text: string) => Promise<void>;
  onSpeak: (text: string, id: string) => void;
  onStopSpeak: () => void;
  onOpenSetup: () => void;
}

const MODES: { id: AssistantMode; label: string }[] = [
  { id: "general", label: "General" },
  { id: "personal", label: "Personal" },
  { id: "study", label: "Study" },
  { id: "research", label: "Research" },
  { id: "calculator", label: "Calculator" },
  { id: "coding", label: "Coding" },
  { id: "report", label: "Report" },
];

const STARTER_PROMPTS: { label: string; mode: AssistantMode; prompt: string }[] = [
  {
    label: "Hinglish Daily Plan",
    mode: "personal",
    prompt: "Deepali, aaj meri B.Tech exam prep aur coding practice ke liye ek smart schedule banao.",
  },
  {
    label: "Explain DBMS Simply",
    mode: "study",
    prompt: "Explain ACID properties in DBMS in simple language with a real-life example.",
  },
  {
    label: "Live AI Research",
    mode: "research",
    prompt: "Retrieval-Augmented Generation",
  },
  {
    label: "Profit & Loss Step-by-Step",
    mode: "calculator",
    prompt: "CP 1250 SP 1600",
  },
  {
    label: "Debug Python Code",
    mode: "coding",
    prompt: "Why does `for i in range(len(arr)): arr.pop(i)` raise IndexError in Python, and how do I fix it?",
  },
  {
    label: "Hindi Intro",
    mode: "general",
    prompt: "नमस्ते दीपाली! तुम मेरी पढ़ाई और रोज़ के कामों में कैसे मदद कर सकती हो?",
  },
];

export function ChatView({
  messages,
  mode,
  language,
  loading,
  error,
  speakingId,
  ttsSupported,
  onModeChange,
  onSendMessage,
  onSpeak,
  onStopSpeak,
  onOpenSetup,
}: ChatViewProps) {
  const [input, setInput] = useState("");
  const baseInputRef = useRef("");
  const endRef = useRef<HTMLDivElement>(null);

  const voice = useVoiceInput(language, (transcript, isFinal) => {
    const prefix = baseInputRef.current ? `${baseInputRef.current} ` : "";
    setInput(`${prefix}${transcript}`);
    if (isFinal) {
      baseInputRef.current = `${prefix}${transcript}`.trim();
    }
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    if (voice.isListening) {
      voice.stopListening();
    }
    setInput("");
    baseInputRef.current = "";
    await onSendMessage(trimmed);
  };

  const handleToggleMic = () => {
    if (voice.isListening) {
      voice.stopListening();
    } else {
      baseInputRef.current = input.trim();
      voice.startListening();
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Mode Pills */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/50 backdrop-blur flex items-center gap-2 overflow-x-auto">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0 mr-1">
          Mode:
        </span>
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onModeChange(m.id)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition shrink-0 ${
              mode === m.id
                ? "bg-indigo-600 text-white shadow-sm shadow-indigo-500/30"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
        {messages.length === 0 && (
          <div className="max-w-3xl mx-auto pt-4 sm:pt-8">
            <div className="rounded-2xl border border-indigo-200/70 dark:border-indigo-500/20 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/80 dark:from-indigo-950/40 dark:via-slate-900 dark:to-violet-950/30 p-6 sm:p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                    Namaste! I&apos;m Deepali
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                    Your Personal AI Assistant for English, Hindi &amp; Hinglish — text or voice.
                  </p>
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                Ask me anything, add tasks with <code className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-xs">add task: ...</code>, calculate math &amp; profit/loss step-by-step, research live Wikipedia &amp; arXiv sources, debug code, or speak directly using the microphone.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {STARTER_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      onModeChange(item.mode);
                      onSendMessage(item.prompt);
                    }}
                    className="text-left p-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 hover:border-indigo-400 dark:hover:border-indigo-500/60 hover:shadow-sm transition group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        {item.label}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                        {item.mode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {item.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.role === "user";
          const isSpeaking = speakingId === msg.id;

          return (
            <div
              key={msg.id}
              className={`max-w-3xl mx-auto flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
            >
              {!isUser && (
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shrink-0 mt-1 shadow-sm">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`rounded-2xl px-4 py-3 max-w-[88%] sm:max-w-[82%] shadow-sm ${
                  isUser
                    ? "bg-indigo-600 text-white rounded-br-md"
                    : "bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-md"
                }`}
              >
                {isUser ? (
                  <p className="text-sm sm:text-base whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                ) : (
                  <>
                    <MarkdownView content={msg.content} />

                    {/* Calculation Step Card */}
                    {msg.metadata?.calculation && (
                      <div className="mt-3 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 mb-1">
                          <Calculator className="w-3.5 h-3.5" />
                          <span>Verified Python Math Engine ({msg.metadata.calculation.kind})</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Expression: <code>{msg.metadata.calculation.expression}</code>
                        </p>
                      </div>
                    )}

                    {/* Task Created Card */}
                    {msg.metadata?.task && (
                      <div className="mt-3 p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 flex items-center gap-2 text-xs text-indigo-800 dark:text-indigo-200">
                        <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span>
                          Saved to Personal Tasks: <strong>{msg.metadata.task.title}</strong> ({msg.metadata.task.priority})
                        </span>
                      </div>
                    )}

                    {/* Research Sources Card */}
                    {msg.metadata?.sources && msg.metadata.sources.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                          Verified Sources ({msg.metadata.sources.length})
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {msg.metadata.sources.map((src, i) => (
                            <a
                              key={src.url}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/60 bg-slate-50/70 dark:bg-slate-950/60 transition flex items-start justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 truncate">
                                  [{i + 1}] {src.title}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {src.provider}
                                </p>
                              </div>
                              <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Needs API Key Action */}
                    {msg.metadata?.needs_api_key && (
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={onOpenSetup}
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition"
                        >
                          View API Key Setup Instructions
                        </button>
                      </div>
                    )}

                    {/* Footer Controls: Mode + TTS */}
                    <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/70 flex items-center justify-between gap-3 text-[11px] text-slate-400">
                      <span className="capitalize">
                        Deepali • {msg.mode}
                        {msg.metadata?.model ? ` • ${msg.metadata.model}` : ""}
                      </span>
                      {ttsSupported && (
                        <button
                          type="button"
                          onClick={() => (isSpeaking ? onStopSpeak() : onSpeak(msg.content, msg.id))}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md transition ${
                            isSpeaking
                              ? "bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300"
                              : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
                          }`}
                          title={isSpeaking ? "Stop speaking" : "Read response aloud"}
                        >
                          {isSpeaking ? (
                            <>
                              <VolumeX className="w-3.5 h-3.5" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>Speak</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>

              {isUser && (
                <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0 mt-1">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="max-w-3xl mx-auto flex gap-3 justify-start">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="rounded-2xl rounded-bl-md px-4 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
              <span>Deepali is thinking...</span>
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Voice / API Error Banner */}
      {(error || voice.error) && (
        <div className="mx-4 sm:mx-6 mb-2 px-3.5 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{voice.error || error}</span>
          {voice.error && (
            <button type="button" onClick={voice.clearError} className="underline shrink-0">
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-slate-900/90 backdrop-blur"
      >
        <div className="max-w-3xl mx-auto flex items-end gap-2">
          <button
            type="button"
            onClick={handleToggleMic}
            disabled={!voice.isSupported}
            title={
              !voice.isSupported
                ? "Speech recognition not supported in this browser"
                : voice.isListening
                  ? "Stop listening"
                  : "Speak to Deepali (Hindi / English / Hinglish)"
            }
            className={`p-3 rounded-xl border transition shrink-0 ${
              voice.isListening
                ? "bg-red-500 border-red-500 text-white mic-listening"
                : voice.isSupported
                  ? "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                  : "bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed"
            }`}
          >
            {voice.isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <div className="flex-1 relative">
            <textarea
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={
                voice.isListening
                  ? "Listening... speak now"
                  : `Message Deepali (${mode} mode, ${language === "auto" ? "Hindi / English / Hinglish" : language})...`
              }
              className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm sm:text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 max-h-36"
            />
          </div>

          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="p-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 disabled:cursor-not-allowed text-white transition shadow-sm shadow-indigo-500/25 shrink-0"
            title="Send message"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </div>
      </form>
    </div>
  );
}
