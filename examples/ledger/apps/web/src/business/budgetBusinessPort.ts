import type { QueryClient } from "@tanstack/react-query";
import {
  apiClient,
  type BudgetOverviewDto,
  type ExpenseCategory,
  type ExpenseDto,
  type ExpenseStatus,
} from "../api/client.js";

export interface CreateExpenseInput {
  title: string;
  category?: ExpenseCategory;
  amount: number;
  date?: string;
  notes?: string;
  status?: ExpenseStatus;
}

export interface BudgetBusinessPort {
  getOverview(): Promise<BudgetOverviewDto>;
  setMonthlyLimit(totalLimit: number): Promise<BudgetOverviewDto>;
  setCategoryLimit(category: ExpenseCategory, limitAmount: number): Promise<BudgetOverviewDto>;
  addExpense(input: CreateExpenseInput): Promise<ExpenseDto>;
  bulkAddExpenses(expenses: CreateExpenseInput[]): Promise<BudgetOverviewDto>;
  updateExpense(input: {
    expenseId: string;
    title?: string;
    category?: ExpenseCategory;
    amount?: number;
    date?: string;
    notes?: string;
    status?: ExpenseStatus;
  }): Promise<ExpenseDto>;
  deleteExpense(expenseId: string): Promise<void>;
  subscribeChange(listener: () => void): () => void;
}

export function createBudgetBusinessPort(deps: { queryClient: QueryClient }): BudgetBusinessPort {
  const { queryClient } = deps;
  const listeners = new Set<() => void>();

  const notify = async () => {
    await queryClient.invalidateQueries({ queryKey: ["budget-overview"] });
    for (const l of listeners) l();
  };

  return {
    async getOverview() {
      const { data, error } = await apiClient.GET("/budget");
      if (error || !data) throw new Error("Failed to load budget overview");
      return data;
    },

    async setMonthlyLimit(totalLimit) {
      const { data, error } = await apiClient.PATCH("/budget/limit", {
        body: { totalLimit },
      });
      if (error || !data) throw new Error("Failed to update monthly limit");
      await notify();
      return data;
    },

    async setCategoryLimit(category, limitAmount) {
      const { data, error } = await apiClient.PATCH("/budget/categories/{category}", {
        params: { path: { category } },
        body: { limitAmount },
      });
      if (error || !data) throw new Error("Failed to update category limit");
      await notify();
      return data;
    },

    async addExpense(input) {
      const { data, error } = await apiClient.POST("/expenses", {
        body: {
          title: input.title,
          category: input.category ?? "OTHER",
          amount: input.amount,
          date: input.date ?? "2026-10-15",
          notes: input.notes ?? "",
          status: input.status ?? "PLANNED",
        },
      });
      if (error || !data) throw new Error("Failed to add expense");
      await notify();
      return data;
    },

    async bulkAddExpenses(expenses) {
      const { data, error } = await apiClient.POST("/expenses/bulk", {
        body: {
          expenses: expenses.map((e) => ({
            title: e.title,
            category: e.category ?? "OTHER",
            amount: e.amount,
            date: e.date ?? "2026-10-15",
            notes: e.notes ?? "",
            status: e.status ?? "PLANNED",
          })),
        },
      });
      if (error || !data) throw new Error("Failed to add expenses");
      await notify();
      return data;
    },

    async updateExpense(input) {
      const body: Record<string, unknown> = {};
      if (input.title !== undefined) body["title"] = input.title;
      if (input.category !== undefined) body["category"] = input.category;
      if (input.amount !== undefined) body["amount"] = input.amount;
      if (input.date !== undefined) body["date"] = input.date;
      if (input.notes !== undefined) body["notes"] = input.notes;
      if (input.status !== undefined) body["status"] = input.status;

      const { data, error } = await apiClient.PATCH("/expenses/{expenseId}", {
        params: { path: { expenseId: input.expenseId } },
        body,
      });
      if (error || !data) throw new Error("Failed to update expense");
      await notify();
      return data;
    },

    async deleteExpense(expenseId) {
      const { error } = await apiClient.DELETE("/expenses/{expenseId}", {
        params: { path: { expenseId } },
      });
      if (error) throw new Error("Failed to delete expense");
      await notify();
    },

    subscribeChange(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
