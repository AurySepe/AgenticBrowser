import { motion } from "motion/react";
import { Trash2 } from "lucide-react";
import type { ExpenseDto } from "../../api/client.js";
import { CATEGORY_COLORS } from "./budgetMeta.js";

interface ExpenseRowProps {
  expense: ExpenseDto;
  currency: string;
  onToggleStatus: (expense: ExpenseDto) => void;
  onDelete: (expenseId: string) => void;
}

export function ExpenseRow({ expense, currency, onToggleStatus, onDelete }: ExpenseRowProps) {
  const meta = CATEGORY_COLORS[expense.category];

  return (
    <motion.div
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
          <span className="text-sm font-semibold text-slate-900 truncate">{expense.title}</span>
          <span className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${meta.badge}`}>
            {meta.label}
          </span>
        </div>
        <div className="text-[11px] text-slate-400 mt-0.5 font-mono-num">
          {expense.date}
          {expense.notes ? <span className="font-sans text-slate-500"> · {expense.notes}</span> : null}
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => onToggleStatus(expense)}
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition cursor-pointer ${
            expense.status === "PAID"
              ? "bg-blue-50 text-blue-700 hover:bg-blue-100"
              : "bg-amber-50 text-amber-700 hover:bg-amber-100"
          }`}
          title="Click to toggle Paid / Planned"
        >
          {expense.status}
        </button>
        <span className="font-mono-num text-sm font-bold text-slate-900 min-w-18 text-right">
          {expense.amount.toFixed(0)} {currency}
        </span>
        <button
          type="button"
          onClick={() => onDelete(expense.id)}
          className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
          title="Delete expense"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </motion.div>
  );
}
