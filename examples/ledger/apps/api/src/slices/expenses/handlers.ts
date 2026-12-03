import { implement } from "@orpc/server";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { ensureDefaultMonthlyBudget } from "../../lib/seedBudget.js";
import { buildBudgetOverview } from "../budgets/handlers.js";
import { expensesContract } from "./routes.js";

const os = implement(expensesContract);

export class ExpensesHandler {
  readonly #prisma: PrismaClient;

  constructor(deps: { prisma: PrismaClient }) {
    this.#prisma = deps.prisma;
  }

  public toRouter() {
    return os.router({
      create: os.create.handler(async ({ input }) => {
        const budget = await ensureDefaultMonthlyBudget(this.#prisma);
        return this.#prisma.expense.create({
          data: {
            monthlyBudgetId: budget.id,
            title: input.title.trim(),
            category: input.category,
            amount: input.amount,
            date: input.date,
            notes: input.notes,
            status: input.status,
          },
        });
      }),

      bulkCreate: os.bulkCreate.handler(async ({ input }) => {
        const budget = await ensureDefaultMonthlyBudget(this.#prisma);
        await this.#prisma.$transaction(async (tx) => {
          for (const item of input.expenses) {
            await tx.expense.create({
              data: {
                monthlyBudgetId: budget.id,
                title: item.title.trim(),
                category: item.category,
                amount: item.amount,
                date: item.date,
                notes: item.notes,
                status: item.status,
              },
            });
          }
        });
        return buildBudgetOverview(this.#prisma);
      }),

      update: os.update.handler(async ({ input, errors }) => {
        const existing = await this.#prisma.expense.findUnique({
          where: { id: input.expenseId },
        });
        if (existing === null) throw errors.NOT_FOUND();
        const data: Record<string, unknown> = {};
        if (input.title !== undefined) data["title"] = input.title.trim();
        if (input.category !== undefined) data["category"] = input.category;
        if (input.amount !== undefined) data["amount"] = input.amount;
        if (input.date !== undefined) data["date"] = input.date;
        if (input.notes !== undefined) data["notes"] = input.notes;
        if (input.status !== undefined) data["status"] = input.status;
        return this.#prisma.expense.update({ where: { id: existing.id }, data });
      }),

      delete: os.delete.handler(async ({ input, errors }) => {
        const existing = await this.#prisma.expense.findUnique({
          where: { id: input.expenseId },
        });
        if (existing === null) throw errors.NOT_FOUND();
        await this.#prisma.expense.delete({ where: { id: existing.id } });
        return { deleted: true };
      }),
    });
  }
}
