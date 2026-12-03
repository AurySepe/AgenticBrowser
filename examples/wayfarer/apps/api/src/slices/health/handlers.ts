import { implement } from "@orpc/server";
import { healthContract } from "./routes.js";

export interface HealthDependencies {
  checkDatabase: () => Promise<boolean>;
  now: () => Date;
}

const os = implement(healthContract);

export class HealthHandler {
  readonly #checkDatabase: () => Promise<boolean>;
  readonly #now: () => Date;

  constructor(deps: HealthDependencies) {
    this.#checkDatabase = deps.checkDatabase;
    this.#now = deps.now;
  }

  public toRouter() {
    return os.router({
      check: os.check.handler(async ({ errors }) => {
        const timestamp = this.#now().toISOString();
        const isConnected = await this.#checkDatabase();

        if (isConnected) {
          return {
            status: "ok",
            database: "connected",
            timestamp,
          };
        }

        throw errors.SERVICE_UNAVAILABLE({
          data: {
            status: "degraded",
            database: "disconnected",
            timestamp,
          },
        });
      }),
    });
  }
}
