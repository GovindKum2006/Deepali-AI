import { useEffect, useState } from "react";
import { Calculator, History, Loader2, Trash2 } from "lucide-react";
import { api, ApiClientError } from "../api/client";
import type { CalculationResult } from "../types";

type CalcTab = "expression" | "percentage" | "average" | "profit_loss";

export function CalculatorView() {
  const [tab, setTab] = useState<CalcTab>("expression");
  const [expression, setExpression] = useState("(125 * 8) + 25% of 400");
  // Percentage
  const [pctMode, setPctMode] = useState<"percent_of" | "what_percent" | "increase_by" | "decrease_by">("percent_of");
  const [valA, setValA] = useState("18");
  const [valB, setValB] = useState("2500");
  // Average
  const [numbersInput, setNumbersInput] = useState("78, 85, 92, 69, 88");
  // Profit & Loss
  const [cp, setCp] = useState("1200");
  const [sp, setSp] = useState("1560");
  const [qty, setQty] = useState("1");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<CalculationResult | null>(null);
  const [history, setHistory] = useState<CalculationResult[]>([]);

  const loadHistory = async () => {
    try {
      const res = await api.getCalcHistory();
      setHistory(res.history);
    } catch {
      // ignore initial history load error
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleSolve = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      let payload: Record<string, unknown> = { kind: tab };
      if (tab === "expression") {
        payload = { kind: "expression", expression };
      } else if (tab === "percentage") {
        payload = {
          kind: "percentage",
          percentage_mode: pctMode,
          value_a: Number(valA),
          value_b: Number(valB),
        };
      } else if (tab === "average") {
        const nums = numbersInput
          .split(/[\s,]+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map(Number);
        if (nums.some(Number.isNaN) || nums.length === 0) {
          throw new ApiClientError("Enter valid numbers separated by commas or spaces.", 400);
        }
        payload = { kind: "average", numbers: nums };
      } else if (tab === "profit_loss") {
        payload = {
          kind: "profit_loss",
          cost_price: Number(cp),
          selling_price: Number(sp),
          quantity: Number(qty) || 1,
        };
      }

      const res = await api.solveCalculation(payload);
      setCurrent(res.calculation);
      setHistory((prev) => [res.calculation, ...prev].slice(0, 25));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Calculation failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleClearHistory = async () => {
    try {
      await api.clearCalcHistory();
      setHistory([]);
    } catch {
      // ignore
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Calculator className="w-6 h-6 text-indigo-500" />
            <span>Smart Calculator</span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Evaluate expressions, percentages, averages/statistics, and profit &amp; loss with full step-by-step solutions.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <form
              onSubmit={handleSolve}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-sm"
            >
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: "expression", label: "Expression" },
                  { id: "percentage", label: "Percentage" },
                  { id: "average", label: "Average / Stats" },
                  { id: "profit_loss", label: "Profit & Loss" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTab(t.id as CalcTab);
                      setError(null);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                      tab === t.id
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {tab === "expression" && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Mathematical Expression (supports +, -, *, /, ^, %, sqrt, sin, cos, log, factorial, pi)
                  </label>
                  <input
                    type="text"
                    value={expression}
                    onChange={(e) => setExpression(e.target.value)}
                    placeholder="e.g., (450 * 18%) + sqrt(144)"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
              )}

              {tab === "percentage" && (
                <div className="space-y-3">
                  <select
                    value={pctMode}
                    onChange={(e) => setPctMode(e.target.value as typeof pctMode)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="percent_of">What is A% of B?</option>
                    <option value="what_percent">A is what % of B?</option>
                    <option value="increase_by">Increase A by B%</option>
                    <option value="decrease_by">Decrease A by B%</option>
                  </select>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Value A</label>
                      <input
                        type="number"
                        step="any"
                        value={valA}
                        onChange={(e) => setValA(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Value B</label>
                      <input
                        type="number"
                        step="any"
                        value={valB}
                        onChange={(e) => setValB(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {tab === "average" && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Enter Numbers (comma or space separated)
                  </label>
                  <textarea
                    rows={2}
                    value={numbersInput}
                    onChange={(e) => setNumbersInput(e.target.value)}
                    placeholder="e.g., 75, 82, 91, 68, 84"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
              )}

              {tab === "profit_loss" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Cost Price (CP)</label>
                    <input
                      type="number"
                      step="any"
                      value={cp}
                      onChange={(e) => setCp(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Selling Price (SP)</label>
                    <input
                      type="number"
                      step="any"
                      value={sp}
                      onChange={(e) => setSp(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Quantity</label>
                    <input
                      type="number"
                      step="any"
                      min="1"
                      value={qty}
                      onChange={(e) => setQty(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold py-2.5 transition"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calculator className="w-4 h-4" />}
                <span>Calculate with Steps</span>
              </button>
            </form>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            {current && (
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Solution ({current.kind.replace("_", " ")})
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Formula: {current.formula}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/50">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{current.expression}</p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {current.result}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Step-by-Step Breakdown:
                  </h4>
                  <ol className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-decimal pl-5">
                    {current.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              </div>
            )}
          </div>

          {/* Calculation History */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <History className="w-4 h-4 text-indigo-500" />
                  <span>Recent Calculations</span>
                </h3>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  Your calculation history will appear here.
                </p>
              ) : (
                <ul className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                  {history.map((item, idx) => (
                    <li key={item.id || idx}>
                      <button
                        type="button"
                        onClick={() => setCurrent(item)}
                        className="w-full text-left p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/60 bg-slate-50/70 dark:bg-slate-950/60 transition"
                      >
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.expression}
                        </p>
                        <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                          = {item.result}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
