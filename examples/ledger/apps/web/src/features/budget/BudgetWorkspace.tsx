import { useQuery } from "@tanstack/react-query";
import { useAtom } from "jotai";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import type { CategoryBreakdownDto, ExpenseCategory, ExpenseStatus } from "../../api/client.js";
import { budgetBusinessPort } from "../../bootstrap.js";
import { agentChatPort } from "../../business/agentChatPort.js";
import { categoryFilterAtom, statusFilterAtom } from "../../state/budgetAtoms.js";

const CATEGORIES: ExpenseCategory[] = [
  "ACCOMMODATION",
  "FOOD",
  "TRAVEL",
  "TRANSPORT",
  "UTILITIES",
  "ENTERTAINMENT",
  "OTHER",
];

const CATEGORY_COLORS: Record<ExpenseCategory, { hex: string; badge: string; label: string }> = {
  ACCOMMODATION: { hex: "#2563EB", badge: "bg-blue-50 text-blue-700 border-blue-200", label: "Housing & Stay" },
  FOOD: { hex: "#F59E0B", badge: "bg-amber-50 text-amber-800 border-amber-200", label: "Food & Dining" },
  TRAVEL: { hex: "#0D9488", badge: "bg-teal-50 text-teal-700 border-teal-200", label: "Travel" },
  TRANSPORT: { hex: "#6366F1", badge: "bg-indigo-50 text-indigo-700 border-indigo-200", label: "Transport" },
  UTILITIES: { hex: "#64748B", badge: "bg-slate-100 text-slate-700 border-slate-200", label: "Utilities" },
  ENTERTAINMENT: { hex: "#EC4899", badge: "bg-pink-50 text-pink-700 border-pink-200", label: "Leisure" },
  OTHER: { hex: "#94A3B8", badge: "bg-slate-100 text-slate-600 border-slate-200", label: "Other" },
};

function SpendingDonut({
  categories,
  totalSpent,
  currency,
}: {
  categories: CategoryBreakdownDto[];
  totalSpent: number;
  currency: string;
}) {
  const nonZero = categories.filter((c) => c.spentAmount > 0);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="14"
          />
          {nonZero.map((cat) => {
            const share = totalSpent > 0 ? cat.spentAmount / totalSpent : 0;
            const dash = share * circumference;
            const currentOffset = offset;
            offset += dash;
            return (
              <circle
                key={cat.category}
                cx="64"
                cy="64"
                r={radius}
                fill="none"
                stroke={CATEGORY_COLORS[cat.category].hex}
                strokeWidth="14"
                strokeDasharray={`${String(dash)} ${String(circumference - dash)}`}
                strokeDashoffset={-currentOffset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Total
          </span>
          <span className="font-mono-num text-sm font-bold text-slate-900">
            {totalSpent.toFixed(0)}
          </span>
          <span className="text-[10px] text-slate-400">{currency}</span>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 gap-1.5 min-w-0">
        {nonZero.slice(0, 5).map((cat) => {
          const sharePct = totalSpent > 0 ? Math.round((cat.spentAmount / totalSpent) * 100) : 0;
          return (
            <div key={cat.category} className="flex items-center justify-between text-xs gap-2">
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: CATEGORY_COLORS[cat.category].hex }}
                />
                <span className="text-slate-600 truncate">
                  {CATEGORY_COLORS[cat.category].label}
                </span>
              </span>
              <span className="font-mono-num font-semibold text-slate-800 shrink-0">
                {sharePct}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function BudgetWorkspace() {
  const [statusFilter, setStatusFilter] = useAtom(statusFilterAtom);
  const [categoryFilter, setCategoryFilter] = useAtom(categoryFilterAtom);
  const chatAvailable = agentChatPort.isAvailable();

  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingLimit, setEditingLimit] = useState(false);
  const [limitDraft, setLimitDraft] = useState("");

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("50");
  const [date, setDate] = useState("2026-10-15");
  const [category, setCategory] = useState<ExpenseCategory>("TRAVEL");
  const [status, setStatus] = useState<ExpenseStatus>("PLANNED");

  const overviewQuery = useQuery({
    queryKey: ["budget-overview"],
    queryFn: () => budgetBusinessPort.getOverview(),
  });

  const overview = overviewQuery.data ?? null;

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await budgetBusinessPort.addExpense({
      title: title.trim(),
      amount: Math.max(0, Number(amount) || 0),
      category,
      status,
      date,
    });
    setTitle("");
    setShowAddForm(false);
  };

  const handleSaveLimit = async (e: FormEvent) => {
    e.preventDefault();
    const val = Number(limitDraft);
    if (!Number.isFinite(val) || val < 0) return;
    await budgetBusinessPort.setMonthlyLimit(val);
    setEditingLimit(false);
  };

  if (overviewQuery.isLoading || !overview) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F6FA] text-sm text-slate-500">
        Loading financial ledger...
      </div>
    );
  }

  const pct = overview.totalLimit > 0 ? (overview.totalSpent / overview.totalLimit) * 100 : 0;
  const paidPct = overview.totalLimit > 0 ? (overview.totalPaid / overview.totalLimit) * 100 : 0;
  const plannedPct =
    overview.totalLimit > 0 ? (overview.totalPlanned / overview.totalLimit) * 100 : 0;

  const filteredExpenses = overview.expenses.filter((exp) => {
    if (statusFilter !== "ALL" && exp.status !== statusFilter) return false;
    if (categoryFilter !== "ALL" && exp.category !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (!exp.title.toLowerCase().includes(q) && !exp.notes.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F3F6FA] text-slate-900 flex flex-col">
      {/* Crisp Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md px-5 py-3">
        <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white shadow-xs">
              <CreditCard className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2.5">
              <span className="text-base font-bold tracking-tight text-slate-900">Ledger</span>
              <span className="h-4 w-px bg-slate-200" />
              <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                {overview.month}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {chatAvailable && (
              <>
                <button
                  type="button"
                  onClick={() => agentChatPort.attachBudgetOverview(overview)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  <Paperclip className="h-3.5 w-3.5 text-slate-500" />
                  Attach Snapshot
                </button>
                <button
                  type="button"
                  onClick={() => agentChatPort.draftAnalyzePrompt(overview)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 shadow-xs transition cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Analyze Budget
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 p-5 space-y-5">
        {/* Over-budget alert strip */}
        <AnimatePresence initial={false}>
          {overview.overBudget && (
            <motion.div
              key="over-budget-alert"
              initial={{ opacity: 0, y: -10, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: -8, height: 0, overflow: "hidden" }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800"
            >
              <div className="flex items-center gap-2.5 text-xs font-medium">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                <span>
                  You are currently{" "}
                  <strong className="font-mono-num">
                    {Math.abs(overview.remaining).toFixed(0)} {overview.currency}
                  </strong>{" "}
                  over your monthly limit for {overview.month}.
                </span>
              </div>
              {chatAvailable && (
                <button
                  type="button"
                  onClick={() => agentChatPort.draftAnalyzePrompt(overview)}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-700 shrink-0 cursor-pointer"
                >
                  Fix with AI
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* 4-Card Executive KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Card 1: Monthly Limit */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Monthly Limit</span>
              <button
                type="button"
                onClick={() => {
                  setLimitDraft(String(overview.totalLimit));
                  setEditingLimit((v) => !v);
                }}
                className="text-slate-400 hover:text-blue-600 cursor-pointer"
                title="Edit monthly limit"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
            {editingLimit ? (
              <form onSubmit={(e) => void handleSaveLimit(e)} className="mt-2 flex gap-1.5">
                <input
                  type="number"
                  min={0}
                  value={limitDraft}
                  onChange={(e) => setLimitDraft(e.target.value)}
                  className="w-full rounded-md border border-blue-400 px-2 py-1 text-sm font-mono-num focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-md bg-blue-600 px-2.5 text-xs font-semibold text-white cursor-pointer"
                >
                  OK
                </button>
              </form>
            ) : (
              <div className="mt-1.5 font-mono-num text-2xl font-bold text-slate-900">
                {overview.totalLimit.toFixed(0)}{" "}
                <span className="text-xs font-medium text-slate-400">{overview.currency}</span>
              </div>
            )}
            <div className="mt-2 text-[11px] text-slate-400">{overview.title}</div>
          </div>

          {/* Card 2: Total Committed */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Committed</span>
              <span className="font-mono-num font-semibold text-slate-700">
                {Math.round(pct)}%
              </span>
            </div>
            <div className="mt-1.5 font-mono-num text-2xl font-bold text-slate-900">
              {overview.totalSpent.toFixed(0)}{" "}
              <span className="text-xs font-medium text-slate-400">{overview.currency}</span>
            </div>
            <div className="mt-2.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
              <div
                className="h-full bg-[#2563EB] transition-all"
                style={{ width: `${Math.min(100, paidPct)}%` }}
                title="Paid"
              />
              <div
                className={`h-full transition-all ${overview.overBudget ? "bg-rose-500" : "bg-amber-400"}`}
                style={{ width: `${Math.min(100 - Math.min(100, paidPct), plannedPct)}%` }}
                title="Planned"
              />
            </div>
          </div>

          {/* Card 3: Paid vs Planned */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="text-xs font-medium text-slate-500">Paid vs Planned</div>
            <div className="mt-2 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
                  Paid
                </span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {overview.totalPaid.toFixed(0)} {overview.currency}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  Planned
                </span>
                <span className="font-mono-num font-semibold text-amber-700">
                  {overview.totalPlanned.toFixed(0)} {overview.currency}
                </span>
              </div>
            </div>
          </div>

          {/* Card 4: Balance / Status */}
          <div
            className={`rounded-xl border p-4 shadow-2xs ${
              overview.overBudget
                ? "border-rose-200 bg-rose-50/70"
                : "border-emerald-200 bg-emerald-50/60"
            }`}
          >
            <div
              className={`flex items-center justify-between text-xs font-semibold ${
                overview.overBudget ? "text-rose-700" : "text-emerald-700"
              }`}
            >
              <span>{overview.overBudget ? "Over Limit" : "Safe Remaining"}</span>
              {overview.overBudget ? (
                <TrendingUp className="h-4 w-4" />
              ) : (
                <TrendingDown className="h-4 w-4" />
              )}
            </div>
            <div
              className={`mt-1.5 font-mono-num text-2xl font-bold ${
                overview.overBudget ? "text-rose-700" : "text-emerald-800"
              }`}
            >
              {overview.overBudget ? "+" : ""}
              {Math.abs(overview.remaining).toFixed(0)}{" "}
              <span className="text-xs font-medium opacity-75">{overview.currency}</span>
            </div>
            <div
              className={`mt-2 text-[11px] flex items-center gap-1 ${
                overview.overBudget ? "text-rose-600" : "text-emerald-700"
              }`}
            >
              {overview.overBudget ? (
                <>
                  <AlertTriangle className="h-3 w-3" /> Exceeds monthly cap
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3 w-3" /> Within monthly target
                </>
              )}
            </div>
          </div>
        </section>

        {/* Main 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Donut + Category Caps */}
          <aside className="lg:col-span-5 space-y-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs">
              <h2 className="text-sm font-bold text-slate-900 mb-4">Spending Distribution</h2>
              <SpendingDonut
                categories={overview.categories}
                totalSpent={overview.totalSpent}
                currency={overview.currency}
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Category Limits</h2>
                {categoryFilter !== "ALL" && (
                  <button
                    type="button"
                    onClick={() => setCategoryFilter("ALL")}
                    className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    Clear filter
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {overview.categories.map((cat) => {
                  const catPct =
                    cat.limitAmount > 0 ? (cat.spentAmount / cat.limitAmount) * 100 : 0;
                  const isSelected = categoryFilter === cat.category;
                  const meta = CATEGORY_COLORS[cat.category];
                  return (
                    <button
                      key={cat.category}
                      type="button"
                      onClick={() => setCategoryFilter(isSelected ? "ALL" : cat.category)}
                      className={`w-full text-left rounded-lg border p-3 transition cursor-pointer ${
                        isSelected
                          ? "border-blue-500 bg-blue-50/50 ring-1 ring-blue-500/20"
                          : "border-slate-100 bg-slate-50/70 hover:bg-slate-50 hover:border-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-slate-800 flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-xs"
                            style={{ backgroundColor: meta.hex }}
                          />
                          {meta.label}
                        </span>
                        <span
                          className={`font-mono-num text-[11px] font-semibold ${
                            cat.overBudget ? "text-rose-600" : "text-slate-600"
                          }`}
                        >
                          {cat.spentAmount.toFixed(0)} / {cat.limitAmount.toFixed(0)}{" "}
                          {overview.currency}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, catPct)}%`,
                            backgroundColor: cat.overBudget ? "#E11D48" : meta.hex,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Right: Transaction Ledger */}
          <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white shadow-2xs flex flex-col overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Transactions ({filteredExpenses.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Click any status badge to toggle Planned / Paid
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter..."
                    className="w-32 sm:w-40 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
                  {(["ALL", "PLANNED", "PAID"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`rounded-md px-2.5 py-1 font-semibold transition cursor-pointer ${
                        statusFilter === st
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddForm((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New
                </button>
              </div>
            </div>

            {showAddForm && (
              <form
                onSubmit={(e) => void handleAdd(e)}
                className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Expense title..."
                  className="flex-1 min-w-40 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_COLORS[c].label}
                    </option>
                  ))}
                </select>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ExpenseStatus)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="PLANNED">Planned</option>
                  <option value="PAID">Paid</option>
                </select>
                <input
                  type="text"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono-num"
                />
                <input
                  type="number"
                  min={0}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono-num"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  Save
                </button>
              </form>
            )}

            <div className="divide-y divide-slate-100 flex-1 overflow-hidden">
              <AnimatePresence initial={false} mode="popLayout">
                {filteredExpenses.length === 0 ? (
                  <motion.div
                    key="empty-expenses"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    className="p-8 text-center text-xs text-slate-400"
                  >
                    No matching expenses found.
                  </motion.div>
                ) : (
                  filteredExpenses.map((exp) => {
                    const meta = CATEGORY_COLORS[exp.category];
                    return (
                      <motion.div
                        key={exp.id}
                        layout
                        initial={{
                          opacity: 0,
                          x: -24,
                          scale: 0.94,
                        }}
                        animate={{
                          opacity: 1,
                          x: 0,
                          scale: [0.94, 1.02, 1],
                          backgroundColor: [
                            "rgba(37, 99, 235, 0.24)",
                            "rgba(37, 99, 235, 0.14)",
                            "rgba(255, 255, 255, 0)",
                          ],
                          boxShadow: [
                            "inset 5px 0 0 #2563EB",
                            "inset 5px 0 0 #2563EB",
                            "inset 0px 0 0 rgba(37, 99, 235, 0)",
                          ],
                        }}
                        exit={{
                          opacity: 0,
                          x: 24,
                          scale: 0.94,
                          backgroundColor: "rgba(244, 63, 94, 0.18)",
                          transition: { duration: 0.22, ease: "easeIn" },
                        }}
                        transition={{
                          opacity: { duration: 0.24 },
                          x: { duration: 0.34, ease: "easeOut" },
                          scale: { duration: 0.4, times: [0, 0.55, 1], ease: "easeOut" },
                          backgroundColor: { duration: 1.2, times: [0, 0.35, 1], ease: "easeOut" },
                          boxShadow: { duration: 1.2, times: [0, 0.35, 1], ease: "easeOut" },
                          layout: { duration: 0.3, ease: "easeInOut" },
                        }}
                        className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 hover:bg-slate-50/80 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {exp.title}
                            </span>
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${meta.badge}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 font-mono-num">
                            {exp.date}
                            {exp.notes ? (
                              <span className="font-sans text-slate-500"> · {exp.notes}</span>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void budgetBusinessPort.updateExpense({
                                expenseId: exp.id,
                                status: exp.status === "PAID" ? "PLANNED" : "PAID",
                              })
                            }
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                              exp.status === "PAID"
                                ? "bg-blue-50 text-blue-700 hover:bg-blue-100"
                                : "bg-amber-50 text-amber-700 hover:bg-amber-100"
                            }`}
                            title="Click to toggle Paid / Planned"
                          >
                            {exp.status}
                          </button>
                          <span className="font-mono-num text-sm font-bold text-slate-900 min-w-18 text-right">
                            {exp.amount.toFixed(0)} {overview.currency}
                          </span>
                          <button
                            type="button"
                            onClick={() => void budgetBusinessPort.deleteExpense(exp.id)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            title="Delete expense"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </AnimatePresence>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
