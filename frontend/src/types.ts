export type AssistantMode =
  | "general"
  | "personal"
  | "study"
  | "research"
  | "calculator"
  | "coding"
  | "report";

export type LanguagePref = "auto" | "English" | "Hindi" | "Hinglish";

export interface HealthStatus {
  status: string;
  assistant_name: string;
  llm_configured: boolean;
  provider: string;
  model: string;
}

export interface ResearchSource {
  title: string;
  url: string;
  snippet: string;
  provider: string;
}

export interface CalculationResult {
  id?: string;
  kind: "expression" | "percentage" | "average" | "profit_loss";
  expression: string;
  result: string;
  numeric_result: number | null;
  formula: string;
  steps: string[];
  created_at?: string;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  category: "Personal" | "Study" | "Work" | "Coding" | "Health";
  priority: "High" | "Medium" | "Low";
  status: "pending" | "completed";
  due_date: string;
  created_at: string;
  updated_at: string;
}

export interface MessageMetadata {
  action?: string;
  calculation?: CalculationResult;
  sources?: ResearchSource[];
  synthesis_mode?: string;
  task?: TaskItem;
  needs_api_key?: boolean;
  error?: boolean;
  provider?: string;
  model?: string;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  role: "user" | "assistant";
  content: string;
  mode: AssistantMode;
  metadata: MessageMetadata;
  created_at: string;
}

export interface SessionSummary {
  id: string;
  title: string;
  mode: AssistantMode;
  language: LanguagePref;
  created_at: string;
  updated_at: string;
  message_count?: number;
  messages?: ChatMessage[];
}

export interface ReportItem {
  id: string;
  title: string;
  report_type: string;
  topic: string;
  language: LanguagePref;
  content_markdown: string;
  pdf_filename: string;
  created_at: string;
  generation_mode?: string;
  sources?: ResearchSource[];
  pdf_url?: string;
}
