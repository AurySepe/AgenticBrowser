import type { ExpenseCategory } from "../../api/client.js";

export const CATEGORIES: ExpenseCategory[] = [
  "ACCOMMODATION",
  "FOOD",
  "TRAVEL",
  "TRANSPORT",
  "UTILITIES",
  "ENTERTAINMENT",
  "OTHER",
];

export const CATEGORY_COLORS: Record<ExpenseCategory, { hex: string; badge: string; label: string }> = {
  ACCOMMODATION: { hex: "#2563EB", badge: "bg-blue-50 text-blue-700 border-blue-200", label: "Housing & Stay" },
  FOOD: { hex: "#F59E0B", badge: "bg-amber-50 text-amber-800 border-amber-200", label: "Food & Dining" },
  TRAVEL: { hex: "#0D9488", badge: "bg-teal-50 text-teal-700 border-teal-200", label: "Travel" },
  TRANSPORT: { hex: "#6366F1", badge: "bg-indigo-50 text-indigo-700 border-indigo-200", label: "Transport" },
  UTILITIES: { hex: "#64748B", badge: "bg-slate-100 text-slate-700 border-slate-200", label: "Utilities" },
  ENTERTAINMENT: { hex: "#EC4899", badge: "bg-pink-50 text-pink-700 border-pink-200", label: "Leisure" },
  OTHER: { hex: "#94A3B8", badge: "bg-slate-100 text-slate-600 border-slate-200", label: "Other" },
};
