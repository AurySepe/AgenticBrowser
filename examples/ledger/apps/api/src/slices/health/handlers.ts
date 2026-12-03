import { implement } from "@orpc/server";
import { healthContract } from "./routes.js";

const os = implement(healthContract);

export class HealthHandler {
  readonly #checkDatabase: () => Promise<boolean>;

  constructor(deps: { checkDatabase: () => Promise<boolean> }) {
    this.#checkDatabase = deps.checkDatabase;
  }

  public toRouter() {
    return os.router({
      check: os.check.handler(async ({ errors }) => {
        const timestamp = new Date().toISOString();
        if (await this.#checkDatabase()) {
          return { status: "ok", database: "connected", timestamp };
        }
        throw errors.SERVICE_UNAVAILABLE({
          data: { status: "degraded", database: "disconnected", timestamp },
        });
      }),
    });
  }
}
