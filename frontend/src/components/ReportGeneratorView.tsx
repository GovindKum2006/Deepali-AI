import { useEffect, useState } from "react";
import { Download, FileText, Loader2, Trash2 } from "lucide-react";
import { api, ApiClientError } from "../api/client";
import type { LanguagePref, ReportItem } from "../types";
import { MarkdownView } from "./MarkdownView";

interface ReportGeneratorViewProps {
  language: LanguagePref;
}

export function ReportGeneratorView({ language }: ReportGeneratorViewProps) {
  const [title, setTitle] = useState("");
  const [reportType, setReportType] = useState("Project Documentation");
  const [topic, setTopic] = useState("");
  const [author, setAuthor] = useState("B.Tech Final Year Project");
  const [includeResearch, setIncludeResearch] = useState(true);
  const [customNotes, setCustomNotes] = useState("");

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [activeReport, setActiveReport] = useState<ReportItem | null>(null);

  const loadReports = async () => {
    try {
      const res = await api.listReports();
      setReports(res.reports);
      if (res.reports.length > 0 && !activeReport) {
        setActiveReport(res.reports[0]);
      }
    } catch {
      // ignore initial fetch error
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !topic.trim() || generating) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await api.generateReport({
        title: title.trim(),
        report_type: reportType,
        topic: topic.trim(),
        author: author.trim() || "Deepali AI",
        language: language === "auto" ? "English" : language,
        include_research: includeResearch,
        custom_notes: customNotes.trim(),
      });
      setActiveReport(res.report);
      setReports((prev) => [res.report, ...prev]);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to generate report.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteReport(id);
      setReports((prev) => prev.filter((r) => r.id !== id));
      if (activeReport?.id === id) {
        setActiveReport(null);
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-6 h-6 text-indigo-500" />
            <span>Report Generator &amp; PDF Studio</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Generate structured project documentation, research reports, and downloadable formatted PDFs.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Form + History */}
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={handleGenerate}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3 shadow-sm"
            >
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Report Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Deepali AI: Intelligent Personal Assistant"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Document Type
                  </label>
                  <select
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="Project Documentation">Project Documentation</option>
                    <option value="Research Report">Research Report</option>
                    <option value="Technical Summary">Technical Summary</option>
                    <option value="Study Notes Report">Study Notes Report</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Author / Subtitle
                  </label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Topic / Scope
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Retrieval-Augmented Generation for Education"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Custom Outline / Key Points (Optional)
                </label>
                <textarea
                  rows={3}
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder="Include architecture stack, metrics, or custom sections..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeResearch}
                  onChange={(e) => setIncludeResearch(e.target.checked)}
                  className="rounded accent-indigo-600"
                />
                <span>Enrich report with live Wikipedia &amp; arXiv references</span>
              </label>

              <button
                type="submit"
                disabled={!title.trim() || !topic.trim() || generating}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold py-2.5 transition"
              >
                {generating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileText className="w-4 h-4" />
                )}
                <span>Generate Report &amp; PDF</span>
              </button>
            </form>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            {/* Saved Reports List */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                Generated Reports ({reports.length})
              </h3>
              {reports.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  Generated reports and downloadable PDFs appear here.
                </p>
              ) : (
                <ul className="space-y-2 max-h-64 overflow-y-auto">
                  {reports.map((rep) => (
                    <li
                      key={rep.id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition ${
                        activeReport?.id === rep.id
                          ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30"
                          : "border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveReport(rep)}
                        className="text-left min-w-0 flex-1"
                      >
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {rep.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{rep.report_type}</p>
                      </button>
                      <a
                        href={api.getReportPdfUrl(rep.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/50"
                        title="Download PDF"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDelete(rep.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                        title="Delete report"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Right Preview */}
          <div className="lg:col-span-7">
            {activeReport ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      {activeReport.report_type}
                    </span>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      {activeReport.title}
                    </h3>
                  </div>
                  <a
                    href={api.getReportPdfUrl(activeReport.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-4 py-2.5 transition shadow-sm"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download PDF</span>
                  </a>
                </div>
                <div className="max-h-[600px] overflow-y-auto pr-2">
                  <MarkdownView content={activeReport.content_markdown} />
                </div>
              </div>
            ) : (
              <div className="h-full min-h-[360px] rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center p-8 text-center text-slate-500">
                <FileText className="w-10 h-10 text-slate-400 mb-3" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No Report Selected
                </p>
                <p className="text-xs mt-1 max-w-sm">
                  Fill out the form on the left to generate a structured document and export a print-ready PDF.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
