# Deepali AI — Personal Intelligent Assistant

Deepali AI is a full-stack Personal AI Assistant built with **React + TypeScript + Tailwind CSS** on the frontend and **Python FastAPI + SQLite + ReportLab** on the backend. Designed as a modular, production-structured B.Tech project, Deepali supports **Hindi, English, and Hinglish** communication via both text and voice.

---

## Features & Capabilities

1. **Multilingual Chat Studio (Text & Voice)**
   - Assistant persona (**Deepali**) communicates naturally in **English**, **Hindi (हिन्दी)**, and **Hinglish**.
   - **Voice Input**: Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) with `hi-IN` and `en-IN` support.
   - **Text-to-Speech (TTS)**: Browser `speechSynthesis` with per-message Listen/Stop buttons and Auto-Speak toggle.
   - **Session Memory & Chat History**: Persisted in SQLite (`backend/data/deepali.db`) so conversations and context carry across turns.
   - **Dark & Light Mode** + responsive desktop/mobile layout.

2. **Personal Assistant**
   - SQLite-backed To-Do list (category, priority, due date, pending/completed filters).
   - Quick natural-language creation in chat (e.g., `add task: submit DBMS assignment high priority`).
   - **Daily Planner**: Generates time-blocked daily schedules from your pending tasks and focus goals.

3. **Study Assistant**
   - Simplify complex topics, generate structured revision notes, create MCQ + descriptive exam questions, and help with assignments across School, Beginner, B.Tech, and Advanced levels.

4. **Research Assistant**
   - Live external research via **Wikipedia**, **DuckDuckGo Instant Answer**, and **arXiv** APIs.
   - Summarizes findings (with AI synthesis when `LLM_API_KEY` is configured, or multi-source extracts otherwise) and displays verified clickable source links.

5. **Calculator**
   - Safe, deterministic Python math evaluation engine (`ast`-based, no `eval()`).
   - Supports general BODMAS/scientific expressions, **Percentages**, **Averages & Statistics** (Mean, Median, Mode, Range, Std Dev), and **Profit & Loss** with full step-by-step breakdowns and persistent history.

6. **Coding Assistant**
   - Supports **Python, SQL, HTML, CSS, JavaScript, and AI / ML**.
   - Debugs errors/tracebacks, explains code step-by-step, generates code, and optimizes existing snippets.

7. **Report Generator & PDF Studio**
   - Generates structured project documentation, research reports, technical summaries, and study reports.
   - Exports formatted, print-ready **PDF files** using **ReportLab** (`backend/generated_reports/`).

---

## Project Structure

```text
AL assistant/
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── run.py
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, lifespan, /api/health
│   │   ├── config.py            # Secure env/config loader (never exposes secrets)
│   │   ├── database.py          # SQLite schema & connection helper
│   │   ├── models.py            # Pydantic request/response schemas
│   │   ├── routers/             # Modular API routes (chat, tasks, calculator, research, capabilities, reports)
│   │   └── services/            # Business logic (llm_service, calculator_service, research_service, pdf_service, chat_service)
│   └── tests/
│       └── test_backend.py      # Unit tests for calculator, DB, and PDF generation
└── frontend/
    ├── package.json
    ├── vite.config.ts           # Vite dev server + /api proxy to FastAPI
    └── src/
        ├── App.tsx              # Dashboard shell, sidebar, chat history, theme/language toggles
        ├── api/client.ts        # Typed API client
        ├── hooks/               # useVoiceInput.ts & useSpeechSynthesis.ts
        └── components/          # ChatView, PersonalAssistantView, StudyAssistantView, ResearchAssistantView, CalculatorView, CodingAssistantView, ReportGeneratorView, MarkdownView, SetupModal
```

---

## Setup & Running Locally

### 1. Backend Setup (FastAPI)

```powershell
cd backend
pip install -r requirements.txt
copy .env.example .env
```

Edit `backend/.env` and add your LLM API key (never place keys in frontend code):

```env
LLM_PROVIDER=gemini
LLM_API_KEY=your_secret_api_key_here
LLM_MODEL=gemini-2.5-flash
```

Supported `LLM_PROVIDER` values:
- `gemini` (Google AI Studio — default model `gemini-2.5-flash`)
- `openai` (`gpt-4o-mini`)
- `groq` (`llama-3.3-70b-versatile`)
- `openrouter` (`google/gemini-2.5-flash`)
- `custom` (any OpenAI-compatible `LLM_BASE_URL`)

Start the backend server:

```powershell
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Interactive API docs will be available at `http://127.0.0.1:8000/docs`.

### 2. Frontend Setup (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in Chrome or Edge (recommended for full Web Speech API voice input & synthesis support).

---

## Running Tests

```powershell
python -m unittest discover -s backend/tests -v
```
