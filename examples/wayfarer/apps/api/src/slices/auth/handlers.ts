import { implement } from "@orpc/server";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { hashPassword, signAuthToken, verifyPassword } from "../../lib/auth.js";
import type { RequestContext } from "../../lib/context.js";
import { seedDemoTripForUser } from "../../lib/seedDemoTrip.js";
import { authContract } from "./routes.js";

export interface AuthDependencies {
  prisma: PrismaClient;
  authSecret: string;
}

const os = implement(authContract).$context<RequestContext>();

export class AuthHandler {
  readonly #prisma: PrismaClient;
  readonly #authSecret: string;

  constructor(deps: AuthDependencies) {
    this.#prisma = deps.prisma;
    this.#authSecret = deps.authSecret;
  }

  public toRouter() {
    return os.router({
      register: os.register.handler(async ({ input, errors }) => {
        const email = input.email.trim().toLowerCase();
        const existing = await this.#prisma.user.findUnique({ where: { email } });
        if (existing !== null) {
          throw errors.CONFLICT();
        }

        const user = await this.#prisma.user.create({
          data: {
            email,
            name: input.name.trim(),
            passwordHash: hashPassword(input.password),
          },
        });

        await seedDemoTripForUser(this.#prisma, user.id);

        const token = signAuthToken(user.id, this.#authSecret, Date.now());
        return {
          token,
          user: { id: user.id, email: user.email, name: user.name },
        };
      }),

      login: os.login.handler(async ({ input, errors }) => {
        const email = input.email.trim().toLowerCase();
        const user = await this.#prisma.user.findUnique({ where: { email } });
        if (user === null || !verifyPassword(input.password, user.passwordHash)) {
          throw errors.UNAUTHORIZED();
        }

        const token = signAuthToken(user.id, this.#authSecret, Date.now());
        return {
          token,
          user: { id: user.id, email: user.email, name: user.name },
        };
      }),

      me: os.me.handler(async ({ context, errors }) => {
        if (context.userId === null) {
          throw errors.UNAUTHORIZED();
        }
        const user = await this.#prisma.user.findUnique({
          where: { id: context.userId },
        });
        if (user === null) {
          throw errors.UNAUTHORIZED();
        }
        return { id: user.id, email: user.email, name: user.name };
      }),
    });
  }
}
