import type { AppDependencies } from "./app.js";
import { env } from "./lib/env.js";
import { prisma } from "./lib/prisma.js";
import { ActivitiesHandler } from "./slices/activities/handlers.js";
import { AuthHandler } from "./slices/auth/handlers.js";
import { ChecklistHandler } from "./slices/checklist/handlers.js";
import { DaysHandler } from "./slices/days/handlers.js";
import { HealthHandler } from "./slices/health/handlers.js";
import { TripsHandler } from "./slices/trips/handlers.js";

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
      now: () => new Date(),
    }),
    auth: new AuthHandler({ prisma, authSecret: env.AUTH_SECRET }),
    trips: new TripsHandler({ prisma }),
    days: new DaysHandler({ prisma }),
    activities: new ActivitiesHandler({ prisma }),
    checklist: new ChecklistHandler({ prisma }),
  };
}
