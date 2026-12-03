import { implement } from "@orpc/server";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { ensureDefaultMonthlyBudget } from "../../lib/seedBudget.js";
import { budgetsContract } from "./routes.js";

const ALL_CATEGORIES = [
  "TRAVEL",
  "FOOD",
  "ACCOMMODATION",
  "TRANSPORT",
  "ENTERTAINMENT",
  "UTILITIES",
  "OTHER",
] as const;

export async function buildBudgetOverview(prisma: PrismaClient) {
  const budget = await ensureDefaultMonthlyBudget(prisma);
  const totalPaid = budget.expenses
    .filter((e) => e.status === "PAID")
    .reduce((s, e) => s + e.amount, 0);
  const totalPlanned = budget.expenses
    .filter((e) => e.status === "PLANNED")
    .reduce((s, e) => s + e.amount, 0);
  const totalSpent = totalPaid + totalPlanned;
  const remaining = budget.totalLimit - totalSpent;

  const limitByCat = new Map(budget.categoryLimits.map((c) => [c.category, c.limitAmount]));
  const categories = ALL_CATEGORIES.map((category) => {
    const limitAmount = limitByCat.get(category) ?? 0;
    const spentAmount = budget.expenses
      .filter((e) => e.category === category)
      .reduce((s, e) => s + e.amount, 0);
    return {
      category,
      limitAmount,
      spentAmount,
      remainingAmount: limitAmount - spentAmount,
      overBudget: spentAmount > limitAmount && limitAmount > 0,
    };
  });

  return {
    id: budget.id,
    month: budget.month,
    title: budget.title,
    currency: budget.currency,
    totalLimit: budget.totalLimit,
    totalSpent,
    totalPaid,
    totalPlanned,
    remaining,
    overBudget: totalSpent > budget.totalLimit,
    categories,
    expenses: budget.expenses.map((e) => ({
      id: e.id,
      monthlyBudgetId: e.monthlyBudgetId,
      title: e.title,
      category: e.category,
      amount: e.amount,
      date: e.date,
      notes: e.notes,
      status: e.status,
    })),
  };
}

const os = implement(budgetsContract);

export class BudgetsHandler {
  readonly #prisma: PrismaClient;

  constructor(deps: { prisma: PrismaClient }) {
    this.#prisma = deps.prisma;
  }

  public toRouter() {
    return os.router({
      getOverview: os.getOverview.handler(async () => buildBudgetOverview(this.#prisma)),

      setMonthlyLimit: os.setMonthlyLimit.handler(async ({ input }) => {
        const budget = await ensureDefaultMonthlyBudget(this.#prisma);
        await this.#prisma.monthlyBudget.update({
          where: { id: budget.id },
          data: { totalLimit: input.totalLimit },
        });
        return buildBudgetOverview(this.#prisma);
      }),

      setCategoryLimit: os.setCategoryLimit.handler(async ({ input }) => {
        const budget = await ensureDefaultMonthlyBudget(this.#prisma);
        await this.#prisma.categoryLimit.upsert({
          where: {
            monthlyBudgetId_category: {
              monthlyBudgetId: budget.id,
              category: input.category,
            },
          },
          update: { limitAmount: input.limitAmount },
          create: {
            monthlyBudgetId: budget.id,
            category: input.category,
            limitAmount: input.limitAmount,
          },
        });
        return buildBudgetOverview(this.#prisma);
      }),
    });
  }
}
