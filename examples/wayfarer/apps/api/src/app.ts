import { OpenAPIGenerator } from "@orpc/openapi";
import { OpenAPIHandler as NodeOpenAPIHandler } from "@orpc/openapi/node";
import { OpenAPIReferencePlugin } from "@orpc/openapi/plugins";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";
import type { ActivitiesHandler } from "./slices/activities/handlers.js";
import { activitiesContract } from "./slices/activities/routes.js";
import type { AuthHandler } from "./slices/auth/handlers.js";
import { authContract } from "./slices/auth/routes.js";
import type { ChecklistHandler } from "./slices/checklist/handlers.js";
import { checklistContract } from "./slices/checklist/routes.js";
import type { DaysHandler } from "./slices/days/handlers.js";
import { daysContract } from "./slices/days/routes.js";
import type { HealthHandler } from "./slices/health/handlers.js";
import { healthContract } from "./slices/health/routes.js";
import type { TripsHandler } from "./slices/trips/handlers.js";
import { tripsContract } from "./slices/trips/routes.js";

export interface AppDependencies {
  health: HealthHandler;
  auth: AuthHandler;
  trips: TripsHandler;
  days: DaysHandler;
  activities: ActivitiesHandler;
  checklist: ChecklistHandler;
}

export const appContract = {
  health: healthContract,
  auth: authContract,
  trips: tripsContract,
  days: daysContract,
  activities: activitiesContract,
  checklist: checklistContract,
};

export const openApiInfo = {
  title: "Trip Planner API",
  version: "1.0.0",
};

function createRouter(deps: AppDependencies) {
  return {
    health: deps.health.toRouter(),
    auth: deps.auth.toRouter(),
    trips: deps.trips.toRouter(),
    days: deps.days.toRouter(),
    activities: deps.activities.toRouter(),
    checklist: deps.checklist.toRouter(),
  };
}

function createPlugins() {
  return [
    new OpenAPIReferencePlugin({
      schemaConverters: [new ZodToJsonSchemaConverter()],
      specPath: "/openapi.json",
      docsPath: "/docs",
      docsTitle: "Trip Planner API Reference",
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
