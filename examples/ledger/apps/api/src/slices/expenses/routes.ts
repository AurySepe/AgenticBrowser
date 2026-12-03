import { oc } from "@orpc/contract";
import { z } from "zod";
import { BudgetOverviewDtoSchema, ExpenseDtoSchema } from "../budgets/schemas.js";
import {
  BulkCreateExpensesInputSchema,
  CreateExpenseInputSchema,
  ExpenseIdInputSchema,
  UpdateExpenseInputSchema,
} from "./schemas.js";

export const expensesContract = {
  create: oc
    .route({ method: "POST", path: "/expenses", summary: "Add an expense", tags: ["Expenses"] })
    .input(CreateExpenseInputSchema)
    .output(ExpenseDtoSchema),

  bulkCreate: oc
    .route({
      method: "POST",
      path: "/expenses/bulk",
      summary: "Add multiple expenses in one request",
      tags: ["Expenses"],
    })
    .input(BulkCreateExpensesInputSchema)
    .output(BudgetOverviewDtoSchema),

  update: oc
    .route({ method: "PATCH", path: "/expenses/{expenseId}", summary: "Update an expense", tags: ["Expenses"] })
    .input(UpdateExpenseInputSchema)
    .output(ExpenseDtoSchema)
    .errors({ NOT_FOUND: { status: 404, message: "Expense not found" } }),

  delete: oc
    .route({ method: "DELETE", path: "/expenses/{expenseId}", summary: "Delete an expense", tags: ["Expenses"] })
    .input(ExpenseIdInputSchema)
    .output(z.object({ deleted: z.boolean() }))
    .errors({ NOT_FOUND: { status: 404, message: "Expense not found" } }),
};
