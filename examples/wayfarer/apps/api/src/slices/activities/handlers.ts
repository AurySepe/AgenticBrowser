import { implement } from "@orpc/server";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { RequestContext } from "../../lib/context.js";
import { findOverlappingActivity, validateTimeRange } from "../../lib/timeSlots.js";
import { activitiesContract } from "./routes.js";

export interface ActivitiesDependencies {
  prisma: PrismaClient;
}

const os = implement(activitiesContract).$context<RequestContext>();

export class ActivitiesHandler {
  readonly #prisma: PrismaClient;

  constructor(deps: ActivitiesDependencies) {
    this.#prisma = deps.prisma;
  }

  public toRouter() {
    return os.router({
      create: os.create.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const day = await this.#prisma.tripDay.findFirst({
          where: { id: input.dayId, trip: { userId: context.userId } },
          include: { activities: true },
        });
        if (day === null) throw errors.NOT_FOUND();

        const range = validateTimeRange(input.startTime, input.endTime);
        if (!range.ok) throw errors.BAD_REQUEST({ message: range.message });

        const conflict = findOverlappingActivity(range.startMin, range.endMin, day.activities);
        if (conflict !== null) {
          throw errors.CONFLICT({
            message: `Time slot ${range.start}–${range.end} overlaps with "${conflict.title}" (${conflict.startTime}–${conflict.endTime}).`,
          });
        }

        const nextPos = day.activities.reduce((m, a) => Math.max(m, a.position + 1), 0);
        const created = await this.#prisma.activity.create({
          data: {
            dayId: day.id,
            title: input.title.trim(),
            notes: input.notes,
            location: input.location,
            startTime: range.start,
            endTime: range.end,
            category: input.category,
            estimatedCost: input.estimatedCost,
            booked: input.booked,
            position: nextPos,
          },
        });
        return created;
      }),

      update: os.update.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const existing = await this.#prisma.activity.findFirst({
          where: { id: input.activityId, day: { trip: { userId: context.userId } } },
          include: { day: { include: { activities: true } } },
        });
        if (existing === null) throw errors.NOT_FOUND();

        const nextStart = input.startTime ?? existing.startTime;
        const nextEnd = input.endTime ?? existing.endTime;
        const range = validateTimeRange(nextStart, nextEnd);
        if (!range.ok) throw errors.BAD_REQUEST({ message: range.message });

        const conflict = findOverlappingActivity(
          range.startMin,
          range.endMin,
          existing.day.activities,
          existing.id,
        );
        if (conflict !== null) {
          throw errors.CONFLICT({
            message: `Time slot ${range.start}–${range.end} overlaps with "${conflict.title}" (${conflict.startTime}–${conflict.endTime}).`,
          });
        }

        const data: Record<string, unknown> = {
          startTime: range.start,
          endTime: range.end,
        };
        if (input.title !== undefined) data["title"] = input.title.trim();
        if (input.notes !== undefined) data["notes"] = input.notes;
        if (input.location !== undefined) data["location"] = input.location;
        if (input.category !== undefined) data["category"] = input.category;
        if (input.estimatedCost !== undefined) data["estimatedCost"] = input.estimatedCost;
        if (input.booked !== undefined) data["booked"] = input.booked;

        return this.#prisma.activity.update({ where: { id: existing.id }, data });
      }),

      move: os.move.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const existing = await this.#prisma.activity.findFirst({
          where: { id: input.activityId, day: { trip: { userId: context.userId } } },
        });
        const targetDay = await this.#prisma.tripDay.findFirst({
          where: { id: input.targetDayId, trip: { userId: context.userId } },
          include: { activities: true },
        });
        if (existing === null || targetDay === null) throw errors.NOT_FOUND();

        const nextStart = input.startTime ?? existing.startTime;
        const nextEnd = input.endTime ?? existing.endTime;
        const range = validateTimeRange(nextStart, nextEnd);
        if (!range.ok) throw errors.BAD_REQUEST({ message: range.message });

        const conflict = findOverlappingActivity(
          range.startMin,
          range.endMin,
          targetDay.activities,
          existing.id,
        );
        if (conflict !== null) {
          throw errors.CONFLICT({
            message: `Time slot ${range.start}–${range.end} overlaps with "${conflict.title}" (${conflict.startTime}–${conflict.endTime}).`,
          });
        }

        const nextPos =
          input.position ?? targetDay.activities.reduce((m, a) => Math.max(m, a.position + 1), 0);

        return this.#prisma.activity.update({
          where: { id: existing.id },
          data: {
            dayId: targetDay.id,
            position: nextPos,
            startTime: range.start,
            endTime: range.end,
          },
        });
      }),

      delete: os.delete.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const existing = await this.#prisma.activity.findFirst({
          where: { id: input.activityId, day: { trip: { userId: context.userId } } },
        });
        if (existing === null) throw errors.NOT_FOUND();
        await this.#prisma.activity.delete({ where: { id: existing.id } });
        return { deleted: true };
      }),
    });
  }
}
