import { OpenAPIGenerator } from "@orpc/openapi";
import { OpenAPIHandler as NodeOpenAPIHandler } from "@orpc/openapi/node";
import { OpenAPIReferencePlugin } from "@orpc/openapi/plugins";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";
import type { BudgetsHandler } from "./slices/budgets/handlers.js";
import { budgetsContract } from "./slices/budgets/routes.js";
import type { ExpensesHandler } from "./slices/expenses/handlers.js";
import { expensesContract } from "./slices/expenses/routes.js";
import type { HealthHandler } from "./slices/health/handlers.js";
import { healthContract } from "./slices/health/routes.js";

export interface AppDependencies {
  health: HealthHandler;
  budgets: BudgetsHandler;
  expenses: ExpensesHandler;
}

export const appContract = {
  health: healthContract,
  budgets: budgetsContract,
  expenses: expensesContract,
};

export const openApiInfo = {
  title: "Budget Tracker API",
  version: "1.0.0",
};

function createRouter(deps: AppDependencies) {
  return {
    health: deps.health.toRouter(),
    budgets: deps.budgets.toRouter(),
    expenses: deps.expenses.toRouter(),
  };
}

function createPlugins() {
  return [
    new OpenAPIReferencePlugin({
      schemaConverters: [new ZodToJsonSchemaConverter()],
      specPath: "/openapi.json",
      docsPath: "/docs",
      docsTitle: "Budget Tracker API Reference",
      docsProvider: "scalar",
      specGenerateOptions: { info: openApiInfo },
    }),
  ];
}

export function createNodeApp(deps: AppDependencies) {
  return new NodeOpenAPIHandler(createRouter(deps), { plugins: createPlugins() });
}

export async function createOpenApiDocument() {
  const generator = new OpenAPIGenerator({
    schemaConverters: [new ZodToJsonSchemaConverter()],
  });
  return generator.generate(appContract, { info: openApiInfo });
}
