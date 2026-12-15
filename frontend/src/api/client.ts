import type {
  AssistantMode,
  CalculationResult,
  ChatMessage,
  HealthStatus,
  LanguagePref,
  ReportItem,
  ResearchSource,
  SessionSummary,
  TaskItem,
} from "../types";

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

export class ApiClientError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(apiUrl(path), {
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers || {}),
      },
      ...init,
    });
  } catch {
    throw new ApiClientError(
      "Cannot reach Deepali AI backend server. Check that the backend service is running.",
      0,
      "NETWORK_ERROR"
    );
  }

  const text = await resp.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }

  if (!resp.ok) {
    const detail = data.detail;
    if (detail && typeof detail === "object") {
      const obj = detail as Record<string, unknown>;
      throw new ApiClientError(
        String(obj.message || "Request failed"),
        resp.status,
        obj.code ? String(obj.code) : undefined
      );
    }
    throw new ApiClientError(
      String(detail || data.message || `Request failed (${resp.status})`),
      resp.status
    );
  }

  return data as T;
}

export const api = {
  health: () => request<HealthStatus>("/api/health"),

  // Sessions & Chat
  listSessions: () => request<{ sessions: SessionSummary[] }>("/api/sessions"),
  createSession: (payload: { title?: string; mode?: AssistantMode; language?: LanguagePref }) =>
    request<{ session: SessionSummary }>("/api/sessions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getSession: (id: string) => request<{ session: SessionSummary }>(`/api/sessions/${id}`),
  updateSession: (id: string, payload: Partial<Pick<SessionSummary, "title" | "mode" | "language">>) =>
    request<{ session: SessionSummary }>(`/api/sessions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteSession: (id: string) =>
    request<{ deleted: boolean }>(`/api/sessions/${id}`, { method: "DELETE" }),
  sendChat: (payload: {
    session_id?: string | null;
    message: string;
    mode: AssistantMode;
    language: LanguagePref;
  }) =>
    request<{
      session_id: string;
      user_message: ChatMessage;
      assistant_message: ChatMessage;
    }>("/api/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Tasks / Personal Assistant
  listTasks: (status?: string) =>
    request<{ tasks: TaskItem[] }>(status ? `/api/tasks?status=${encodeURIComponent(status)}` : "/api/tasks"),
  createTask: (payload: {
    title: string;
    description?: string;
    category: TaskItem["category"];
    priority: TaskItem["priority"];
    due_date?: string;
  }) =>
    request<{ task: TaskItem }>("/api/tasks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTask: (id: string, payload: Partial<TaskItem>) =>
    request<{ task: TaskItem }>(`/api/tasks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteTask: (id: string) =>
    request<{ deleted: boolean }>(`/api/tasks/${id}`, { method: "DELETE" }),
  generateDailyPlan: (payload: {
    focus_goal: string;
    available_hours: number;
    language: LanguagePref;
  }) =>
    request<{ plan: string; plan_mode: string; task_count: number }>("/api/tasks/plan", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Calculator
  solveCalculation: (payload: Record<string, unknown>) =>
    request<{ calculation: CalculationResult }>("/api/calculator/solve", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getCalcHistory: () => request<{ history: CalculationResult[] }>("/api/calculator/history"),
  clearCalcHistory: () =>
    request<{ cleared: boolean }>("/api/calculator/history", { method: "DELETE" }),

  // Research
  researchTopic: (payload: {
    query: string;
    language: LanguagePref;
    include_academic: boolean;
  }) =>
    request<{
      query: string;
      summary: string;
      sources: ResearchSource[];
      synthesis_mode: string;
      provider?: string;
      model?: string;
    }>("/api/research", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Study Assistant
  runStudy: (payload: {
    action: "explain" | "notes" | "exam_questions" | "assignment_help";
    topic: string;
    level: "School" | "B.Tech / Undergraduate" | "Beginner" | "Advanced";
    language: LanguagePref;
    question_count: number;
    extra_context: string;
  }) =>
    request<{ topic: string; action: string; content: string; provider: string; model: string }>(
      "/api/study",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  // Coding Assistant
  runCoding: (payload: {
    action: "debug" | "explain" | "generate" | "optimize";
    tech: "Python" | "SQL" | "HTML" | "CSS" | "JavaScript" | "AI / ML";
    prompt: string;
    code: string;
    error_message: string;
    language: LanguagePref;
  }) =>
    request<{ tech: string; action: string; content: string; provider: string; model: string }>(
      "/api/coding",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  // Reports & PDF
  listReports: () => request<{ reports: ReportItem[] }>("/api/reports"),
  generateReport: (payload: {
    title: string;
    report_type: string;
    topic: string;
    author: string;
    language: LanguagePref;
    include_research: boolean;
    custom_notes: string;
  }) =>
    request<{ report: ReportItem }>("/api/reports/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteReport: (id: string) =>
    request<{ deleted: boolean }>(`/api/reports/${id}`, { method: "DELETE" }),
  getReportPdfUrl: (id: string) => apiUrl(`/api/reports/${id}/pdf`),
};
