import { z } from "zod";

export const ExpenseCategorySchema = z.enum([
  "TRAVEL",
  "FOOD",
  "ACCOMMODATION",
  "TRANSPORT",
  "ENTERTAINMENT",
  "UTILITIES",
  "OTHER",
]);

export const ExpenseStatusSchema = z.enum(["PLANNED", "PAID"]);

export const ExpenseDtoSchema = z.object({
  id: z.string(),
  monthlyBudgetId: z.string(),
  title: z.string(),
  category: ExpenseCategorySchema,
  amount: z.number(),
  date: z.string(),
  notes: z.string(),
  status: ExpenseStatusSchema,
});

export const CategoryBreakdownDtoSchema = z.object({
  category: ExpenseCategorySchema,
  limitAmount: z.number(),
  spentAmount: z.number(),
  remainingAmount: z.number(),
  overBudget: z.boolean(),
});

export const BudgetOverviewDtoSchema = z.object({
  id: z.string(),
  month: z.string(),
  title: z.string(),
  currency: z.string(),
  totalLimit: z.number(),
  totalSpent: z.number(),
  totalPaid: z.number(),
  totalPlanned: z.number(),
  remaining: z.number(),
  overBudget: z.boolean(),
  categories: z.array(CategoryBreakdownDtoSchema),
  expenses: z.array(ExpenseDtoSchema),
});

export const UpdateBudgetLimitInputSchema = z.object({
  totalLimit: z.number().nonnegative(),
});

export const UpdateCategoryLimitInputSchema = z.object({
  category: ExpenseCategorySchema,
  limitAmount: z.number().nonnegative(),
});
