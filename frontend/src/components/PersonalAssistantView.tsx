import { useEffect, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api, ApiClientError } from "../api/client";
import type { LanguagePref, TaskItem } from "../types";
import { MarkdownView } from "./MarkdownView";

interface PersonalAssistantViewProps {
  language: LanguagePref;
}

const PRIORITY_BADGE: Record<TaskItem["priority"], string> = {
  High: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800/60",
  Medium: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800/60",
  Low: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60",
};

export function PersonalAssistantView({ language }: PersonalAssistantViewProps) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "completed">("all");
  const [error, setError] = useState<string | null>(null);

  // Add Task Form
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TaskItem["category"]>("Study");
  const [priority, setPriority] = useState<TaskItem["priority"]>("High");
  const [dueDate, setDueDate] = useState("");
  const [creating, setCreating] = useState(false);

  // Daily Planner
  const [focusGoal, setFocusGoal] = useState("");
  const [hours, setHours] = useState(6);
  const [planLoading, setPlanLoading] = useState(false);
  const [dailyPlan, setDailyPlan] = useState<{ plan: string; plan_mode: string } | null>(null);

  const loadTasks = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listTasks();
      setTasks(res.tasks);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load tasks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || creating) return;
    setCreating(true);
    setError(null);
    try {
      const res = await api.createTask({
        title: title.trim(),
        category,
        priority,
        due_date: dueDate,
      });
      setTasks((prev) => [res.task, ...prev]);
      setTitle("");
      setDueDate("");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not create task.");
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (task: TaskItem) => {
    const nextStatus = task.status === "pending" ? "completed" : "pending";
    try {
      const res = await api.updateTask(task.id, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? res.task : t)));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not update task.");
    }
  };

  const handleDelete = async (taskId: string) => {
    try {
      await api.deleteTask(taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not delete task.");
    }
  };

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanLoading(true);
    setError(null);
    try {
      const res = await api.generateDailyPlan({
        focus_goal: focusGoal.trim(),
        available_hours: hours,
        language,
      });
      setDailyPlan({ plan: res.plan, plan_mode: res.plan_mode });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to generate daily plan.");
    } finally {
      setPlanLoading(false);
    }
  };

  const filteredTasks = tasks.filter((t) => (filter === "all" ? true : t.status === filter));
  const pendingCount = tasks.filter((t) => t.status === "pending").length;
  const completedCount = tasks.filter((t) => t.status === "completed").length;

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Personal Assistant &amp; Daily Planner
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Manage to-do lists, prioritize work, and let Deepali organize your day.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
              {pendingCount} Pending
            </span>
            <span className="px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
              {completedCount} Completed
            </span>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: To-Do List Manager */}
          <div className="lg:col-span-7 space-y-4">
            <form
              onSubmit={handleCreateTask}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-sm"
            >
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Add New Task
              </h3>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Prepare OS Unit-3 notes or submit DBMS lab file..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TaskItem["category"])}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="Study">Study</option>
                  <option value="Work">Work</option>
                  <option value="Coding">Coding</option>
                  <option value="Personal">Personal</option>
                  <option value="Health">Health</option>
                </select>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskItem["priority"])}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="High">High Priority</option>
                  <option value="Medium">Medium Priority</option>
                  <option value="Low">Low Priority</option>
                </select>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
                />
                <button
                  type="submit"
                  disabled={!title.trim() || creating}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold px-3 py-2 transition"
                >
                  {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>Add Task</span>
                </button>
              </div>
            </form>

            {/* Task Filter & List */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Your To-Do List
                </h3>
                <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                  {(["all", "pending", "completed"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilter(tab)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition ${
                        filter === tab
                          ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <div className="py-10 flex items-center justify-center text-slate-400 text-sm gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading tasks...
                </div>
              ) : filteredTasks.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No tasks in this view. Add a task above or tell Deepali in Chat: &ldquo;add task: revise ML notes&rdquo;.
                </p>
              ) : (
                <ul className="space-y-2">
                  {filteredTasks.map((task) => {
                    const done = task.status === "completed";
                    return (
                      <li
                        key={task.id}
                        className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition ${
                          done
                            ? "border-slate-200/60 dark:border-slate-800/60 bg-slate-50/70 dark:bg-slate-950/40 opacity-70"
                            : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggle(task)}
                          className="flex items-start gap-3 text-left min-w-0 flex-1"
                        >
                          {done ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-400 hover:text-indigo-500 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-medium ${
                                done
                                  ? "line-through text-slate-400"
                                  : "text-slate-900 dark:text-slate-100"
                              }`}
                            >
                              {task.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              <span
                                className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${
                                  PRIORITY_BADGE[task.priority]
                                }`}
                              >
                                {task.priority}
                              </span>
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {task.category}
                              </span>
                              {task.due_date && (
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Due: {task.due_date}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(task.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                          title="Delete task"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Right: Daily Work Organizer */}
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={handleGeneratePlan}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-indigo-500" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Organize My Day
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Deepali builds a structured schedule from your pending tasks and focus goal.
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Today&apos;s Primary Goal
                </label>
                <input
                  type="text"
                  value={focusGoal}
                  onChange={(e) => setFocusGoal(e.target.value)}
                  placeholder="e.g., Finish minor project demo & prepare viva"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Available Productive Hours: <strong>{hours} hrs</strong>
                </label>
                <input
                  type="range"
                  min={1}
                  max={14}
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <button
                type="submit"
                disabled={planLoading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 text-white text-sm font-semibold py-2.5 transition"
              >
                {planLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>Generate Daily Plan</span>
              </button>
            </form>

            {dailyPlan && (
              <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-slate-900 p-4 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    {dailyPlan.plan_mode === "ai" ? "AI Personalized Plan" : "Priority Time-Blocked Plan"}
                  </span>
                </div>
                <MarkdownView content={dailyPlan.plan} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
