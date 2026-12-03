import createClient from "openapi-fetch";
import type { paths } from "./schema.js";

const baseUrl =
  typeof import.meta.env.VITE_API_URL === "string" && import.meta.env.VITE_API_URL.length > 0
    ? import.meta.env.VITE_API_URL
    : "http://localhost:3002";

export const apiClient = createClient<paths>({ baseUrl });

export type ExpenseCategory =
  | "TRAVEL"
  | "FOOD"
  | "ACCOMMODATION"
  | "TRANSPORT"
  | "ENTERTAINMENT"
  | "UTILITIES"
  | "OTHER";

export type ExpenseStatus = "PLANNED" | "PAID";

export interface ExpenseDto {
  id: string;
  monthlyBudgetId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  notes: string;
  status: ExpenseStatus;
}

export interface CategoryBreakdownDto {
  category: ExpenseCategory;
  limitAmount: number;
  spentAmount: number;
  remainingAmount: number;
  overBudget: boolean;
}

export interface BudgetOverviewDto {
  id: string;
  month: string;
  title: string;
  currency: string;
  totalLimit: number;
  totalSpent: number;
  totalPaid: number;
  totalPlanned: number;
  remaining: number;
  overBudget: boolean;
  categories: CategoryBreakdownDto[];
  expenses: ExpenseDto[];
}
