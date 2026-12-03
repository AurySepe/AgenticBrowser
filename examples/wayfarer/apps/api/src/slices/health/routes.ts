import { oc } from "@orpc/contract";
import { HealthResponseSchema } from "./schemas.js";

export const healthContract = {
  check: oc
    .route({
      method: "GET",
      path: "/health",
      summary: "Health check",
      description: "Returns API and database connectivity status.",
      tags: ["System"],
    })
    .output(HealthResponseSchema)
    .errors({
      SERVICE_UNAVAILABLE: {
        status: 503,
        message: "Database unreachable",
        data: HealthResponseSchema,
      },
    }),
};
