import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Calculator,
  Code2,
  FileText,
  Globe,
  ListTodo,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { api, ApiClientError } from "./api/client";
import { CalculatorView } from "./components/CalculatorView";
import { ChatView } from "./components/ChatView";
import { CodingAssistantView } from "./components/CodingAssistantView";
import { PersonalAssistantView } from "./components/PersonalAssistantView";
import { ReportGeneratorView } from "./components/ReportGeneratorView";
import { ResearchAssistantView } from "./components/ResearchAssistantView";
import { SetupModal } from "./components/SetupModal";
import { StudyAssistantView } from "./components/StudyAssistantView";
import { useSpeechSynthesis } from "./hooks/useSpeechSynthesis";
import type {
  AssistantMode,
  ChatMessage,
  HealthStatus,
  LanguagePref,
  SessionSummary,
} from "./types";

type ActiveTab =
  | "chat"
  | "personal"
  | "study"
  | "research"
  | "calculator"
  | "coding"
  | "report";

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "chat", label: "Deepali Chat", icon: MessageSquare },
  { id: "personal", label: "Personal Assistant", icon: ListTodo },
  { id: "study", label: "Study Assistant", icon: BookOpen },
  { id: "research", label: "Research Assistant", icon: Globe },
  { id: "calculator", label: "Calculator", icon: Calculator },
  { id: "coding", label: "Coding Assistant", icon: Code2 },
  { id: "report", label: "Report Generator", icon: FileText },
];

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem("deepali_theme");
    return saved ? saved === "dark" : true;
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("chat");
  const [language, setLanguage] = useState<LanguagePref>("auto");
  const [chatMode, setChatMode] = useState<AssistantMode>("general");
  const [autoSpeak, setAutoSpeak] = useState(false);

  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);

  // Chat & History State
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const tts = useSpeechSynthesis();

  // Apply Dark / Light Mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
      localStorage.setItem("deepali_theme", "dark");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("deepali_theme", "light");
    }
  }, [darkMode]);

  const refreshHealth = useCallback(async () => {
    try {
      const h = await api.health();
      setHealth(h);
    } catch {
      setHealth(null);
    }
  }, []);

  const refreshSessions = useCallback(async () => {
    try {
      const res = await api.listSessions();
      setSessions(res.sessions);
    } catch {
      // backend might still be starting
    }
  }, []);

  useEffect(() => {
    refreshHealth();
    refreshSessions();
  }, [refreshHealth, refreshSessions]);

  const handleSelectSession = async (sessionId: string) => {
    setActiveTab("chat");
    setSidebarOpen(false);
    setChatError(null);
    try {
      const res = await api.getSession(sessionId);
      setActiveSessionId(res.session.id);
      setMessages(res.session.messages || []);
      setChatMode(res.session.mode || "general");
    } catch (err) {
      setChatError(err instanceof ApiClientError ? err.message : "Failed to load conversation.");
    }
  };

  const handleNewChat = () => {
    setActiveTab("chat");
    setActiveSessionId(null);
    setMessages([]);
    setChatError(null);
    setSidebarOpen(false);
  };

  const handleDeleteSession = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    try {
      await api.deleteSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setMessages([]);
      }
    } catch {
      // ignore
    }
  };

  const handleSendMessage = async (text: string) => {
    setChatLoading(true);
    setChatError(null);

    // Optimistic user message bubble
    const tempUserId = `temp-${Date.now()}`;
    const optimisticMsg: ChatMessage = {
      id: tempUserId,
      session_id: activeSessionId || "pending",
      role: "user",
      content: text,
      mode: chatMode,
      metadata: {},
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const res = await api.sendChat({
        session_id: activeSessionId,
        message: text,
        mode: chatMode,
        language,
      });

      setActiveSessionId(res.session_id);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempUserId),
        res.user_message,
        res.assistant_message,
      ]);

      if (autoSpeak && tts.isSupported) {
        tts.speak(res.assistant_message.content, res.assistant_message.id, language);
      }

      refreshSessions();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempUserId));
      setChatError(err instanceof ApiClientError ? err.message : "Failed to send message.");
    } finally {
      setChatLoading(false);
    }
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || "Deepali AI";

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-72 shrink-0 flex flex-col border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900 transition-transform duration-200 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Brand */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/25">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Deepali AI
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Personal AI Assistant
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* New Chat Button */}
        <div className="p-3">
          <button
            type="button"
            onClick={handleNewChat}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold py-2.5 px-3 shadow-sm shadow-indigo-500/25 transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Chat</span>
          </button>
        </div>

        {/* Feature Workspaces */}
        <div className="px-3 pb-2">
          <p className="px-2 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Capabilities
          </p>
          <nav className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition ${
                    isActive
                      ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Chat History Section */}
        <div className="flex-1 min-h-0 flex flex-col px-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <p className="px-2 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Chat History ({sessions.length})
          </p>
          <div className="flex-1 overflow-y-auto space-y-1 pb-3">
            {sessions.length === 0 ? (
              <p className="px-2 py-4 text-xs text-slate-400">
                Your saved conversations will appear here.
              </p>
            ) : (
              sessions.map((s) => {
                const selected = activeSessionId === s.id && activeTab === "chat";
                return (
                  <div
                    key={s.id}
                    onClick={() => handleSelectSession(s.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSelectSession(s.id);
                    }}
                    className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition text-xs ${
                      selected
                        ? "bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <span className="truncate flex-1">{s.title}</span>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteSession(e, s.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-rose-500 transition"
                      title="Delete conversation"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 shrink-0 px-3 sm:px-5 border-b border-slate-200 dark:border-slate-800/80 bg-white/85 dark:bg-slate-900/85 backdrop-blur flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
              title="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white truncate">
              {activeNavLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* LLM Status Pill */}
            <button
              type="button"
              onClick={() => setSetupOpen(true)}
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                health?.llm_configured
                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60"
                  : "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60"
              }`}
              title="View backend LLM API status & setup"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  health?.llm_configured ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <span>
                {health
                  ? health.llm_configured
                    ? `${health.provider} • Ready`
                    : "Setup API Key"
                  : "Backend Offline"}
              </span>
            </button>

            {/* Language Selector */}
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguagePref)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              title="Response & Voice Language"
            >
              <option value="auto">Auto (EN / HI / Hinglish)</option>
              <option value="English">English</option>
              <option value="Hindi">Hindi (हिन्दी)</option>
              <option value="Hinglish">Hinglish</option>
            </select>

            {/* Auto-Speak Toggle */}
            {tts.isSupported && (
              <button
                type="button"
                onClick={() => {
                  if (autoSpeak) tts.stop();
                  setAutoSpeak((v) => !v);
                }}
                className={`p-2 rounded-xl border text-xs transition ${
                  autoSpeak
                    ? "bg-indigo-600 border-indigo-600 text-white"
                    : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                }`}
                title={autoSpeak ? "Auto-speak responses ON" : "Auto-speak responses OFF"}
              >
                {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            )}

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 min-h-0 overflow-hidden">
          {activeTab === "chat" && (
            <ChatView
              messages={messages}
              mode={chatMode}
              language={language}
              loading={chatLoading}
              error={chatError}
              autoSpeak={autoSpeak}
              speakingId={tts.speakingId}
              ttsSupported={tts.isSupported}
              onModeChange={setChatMode}
              onSendMessage={handleSendMessage}
              onSpeak={(txt, id) => tts.speak(txt, id, language)}
              onStopSpeak={tts.stop}
              onOpenSetup={() => setSetupOpen(true)}
            />
          )}
          {activeTab === "personal" && <PersonalAssistantView language={language} />}
          {activeTab === "study" && (
            <StudyAssistantView
              language={language}
              ttsSupported={tts.isSupported}
              speakingId={tts.speakingId}
              onSpeak={(txt, id) => tts.speak(txt, id, language)}
              onStopSpeak={tts.stop}
              onOpenSetup={() => setSetupOpen(true)}
            />
          )}
          {activeTab === "research" && (
            <ResearchAssistantView
              language={language}
              ttsSupported={tts.isSupported}
              speakingId={tts.speakingId}
              onSpeak={(txt, id) => tts.speak(txt, id, language)}
              onStopSpeak={tts.stop}
            />
          )}
          {activeTab === "calculator" && <CalculatorView />}
          {activeTab === "coding" && (
            <CodingAssistantView language={language} onOpenSetup={() => setSetupOpen(true)} />
          )}
          {activeTab === "report" && <ReportGeneratorView language={language} />}
        </main>
      </div>

      <SetupModal
        open={setupOpen}
        health={health}
        onClose={() => setSetupOpen(false)}
        onRefreshHealth={refreshHealth}
      />
    </div>
  );
}
