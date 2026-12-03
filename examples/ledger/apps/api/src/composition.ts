import type { AppDependencies } from "./app.js";
import { prisma } from "./lib/prisma.js";
import { BudgetsHandler } from "./slices/budgets/handlers.js";
import { ExpensesHandler } from "./slices/expenses/handlers.js";
import { HealthHandler } from "./slices/health/handlers.js";

export function createProductionDependencies(): AppDependencies {
  return {
    health: new HealthHandler({
      checkDatabase: async () => {
        try {
          await prisma.$queryRaw`SELECT 1`;
          return true;
        } catch {
          return false;
        }
      },
    }),
    budgets: new BudgetsHandler({ prisma }),
    expenses: new ExpensesHandler({ prisma }),
  };
}
