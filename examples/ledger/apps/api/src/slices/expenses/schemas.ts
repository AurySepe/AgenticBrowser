import { z } from "zod";
import { ExpenseCategorySchema, ExpenseStatusSchema } from "../budgets/schemas.js";

export const CreateExpenseInputSchema = z.object({
  title: z.string().min(1).max(160),
  category: ExpenseCategorySchema.default("OTHER"),
  amount: z.number().nonnegative(),
  date: z.string().default("2026-10-15"),
  notes: z.string().default(""),
  status: ExpenseStatusSchema.default("PLANNED"),
});

export const BulkCreateExpensesInputSchema = z.object({
  expenses: z.array(CreateExpenseInputSchema),
});

export const UpdateExpenseInputSchema = z.object({
  expenseId: z.string(),
  title: z.string().min(1).max(160).optional(),
  category: ExpenseCategorySchema.optional(),
  amount: z.number().nonnegative().optional(),
  date: z.string().optional(),
  notes: z.string().optional(),
  status: ExpenseStatusSchema.optional(),
});

export const ExpenseIdInputSchema = z.object({
  expenseId: z.string(),
});
