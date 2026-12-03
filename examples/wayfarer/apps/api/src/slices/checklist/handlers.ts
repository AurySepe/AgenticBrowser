import { implement } from "@orpc/server";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { RequestContext } from "../../lib/context.js";
import { checklistContract } from "./routes.js";

export interface ChecklistDependencies {
  prisma: PrismaClient;
}

const os = implement(checklistContract).$context<RequestContext>();

export class ChecklistHandler {
  readonly #prisma: PrismaClient;

  constructor(deps: ChecklistDependencies) {
    this.#prisma = deps.prisma;
  }

  public toRouter() {
    return os.router({
      create: os.create.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const trip = await this.#prisma.trip.findFirst({
          where: { id: input.tripId, userId: context.userId },
          include: { checklist: { select: { position: true } } },
        });
        if (trip === null) throw errors.NOT_FOUND();
        const nextPos = trip.checklist.reduce((m, c) => Math.max(m, c.position + 1), 0);
        return this.#prisma.checklistItem.create({
          data: {
            tripId: trip.id,
            label: input.label.trim(),
            category: input.category.trim(),
            checked: false,
            position: nextPos,
          },
        });
      }),

      toggle: os.toggle.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const existing = await this.#prisma.checklistItem.findFirst({
          where: { id: input.itemId, trip: { userId: context.userId } },
        });
        if (existing === null) throw errors.NOT_FOUND();
        return this.#prisma.checklistItem.update({
          where: { id: existing.id },
          data: { checked: input.checked },
        });
      }),

      delete: os.delete.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const existing = await this.#prisma.checklistItem.findFirst({
          where: { id: input.itemId, trip: { userId: context.userId } },
        });
        if (existing === null) throw errors.NOT_FOUND();
        await this.#prisma.checklistItem.delete({ where: { id: existing.id } });
        return { deleted: true };
      }),
    });
  }
}
