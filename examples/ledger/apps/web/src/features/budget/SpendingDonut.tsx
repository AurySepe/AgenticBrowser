import type { CategoryBreakdownDto } from "../../api/client.js";
import { CATEGORY_COLORS } from "./budgetMeta.js";

interface SpendingDonutProps {
  categories: CategoryBreakdownDto[];
  totalSpent: number;
  currency: string;
}

export function SpendingDonut({ categories, totalSpent, currency }: SpendingDonutProps) {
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
