import { implement } from "@orpc/server";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { RequestContext } from "../../lib/context.js";
import { findOverlappingActivity, validateTimeRange } from "../../lib/timeSlots.js";
import { daysContract } from "./routes.js";

export interface DaysDependencies {
  prisma: PrismaClient;
}

const os = implement(daysContract).$context<RequestContext>();

export class DaysHandler {
  readonly #prisma: PrismaClient;

  constructor(deps: DaysDependencies) {
    this.#prisma = deps.prisma;
  }

  public toRouter() {
    return os.router({
      update: os.update.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const day = await this.#prisma.tripDay.findFirst({
          where: { id: input.dayId, trip: { userId: context.userId } },
        });
        if (day === null) throw errors.NOT_FOUND();

        const data: { title?: string; weather?: "SUNNY" | "CLOUDY" | "RAINY" | "WINDY" } = {};
        if (input.title !== undefined) data.title = input.title.trim();
        if (input.weather !== undefined) data.weather = input.weather;

        const updated = await this.#prisma.tripDay.update({
          where: { id: day.id },
          data,
          include: { activities: { orderBy: [{ startTime: "asc" }, { endTime: "asc" }, { position: "asc" }] } },
        });

        return {
          id: updated.id,
          tripId: updated.tripId,
          dayNumber: updated.dayNumber,
          date: updated.date,
          title: updated.title,
          weather: updated.weather,
          activities: updated.activities.map((a) => ({
            id: a.id,
            dayId: a.dayId,
            title: a.title,
            notes: a.notes,
            location: a.location,
            startTime: a.startTime,
            endTime: a.endTime,
            category: a.category,
            estimatedCost: a.estimatedCost,
            booked: a.booked,
            position: a.position,
          })),
        };
      }),

      replaceActivities: os.replaceActivities.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const day = await this.#prisma.tripDay.findFirst({
          where: { id: input.dayId, trip: { userId: context.userId } },
        });
        if (day === null) throw errors.NOT_FOUND();

        const validated: Array<{
          title: string;
          notes: string;
          location: string;
          startTime: string;
          endTime: string;
          category: "FOOD" | "MUSEUM" | "OUTDOOR" | "TRANSPORT" | "STAY" | "OTHER";
          estimatedCost: number;
          booked: boolean;
        }> = [];

        for (const item of input.activities) {
          const range = validateTimeRange(item.startTime, item.endTime);
          if (!range.ok) throw errors.BAD_REQUEST({ message: `${item.title}: ${range.message}` });
          const conflict = findOverlappingActivity(range.startMin, range.endMin, validated);
          if (conflict !== null) {
            throw errors.CONFLICT({
              message: `"${item.title}" (${range.start}–${range.end}) overlaps with "${conflict.title}" (${conflict.startTime}–${conflict.endTime}).`,
            });
          }
          validated.push({
            title: item.title.trim(),
            notes: item.notes,
            location: item.location,
            startTime: range.start,
            endTime: range.end,
            category: item.category,
            estimatedCost: item.estimatedCost,
            booked: item.booked,
          });
        }

        await this.#prisma.$transaction(async (tx) => {
          await tx.activity.deleteMany({ where: { dayId: day.id } });
          for (const [idx, item] of validated.entries()) {
            await tx.activity.create({
              data: {
                dayId: day.id,
                title: item.title,
                notes: item.notes,
                location: item.location,
                startTime: item.startTime,
                endTime: item.endTime,
                category: item.category,
                estimatedCost: item.estimatedCost,
                booked: item.booked,
                position: idx,
              },
            });
          }
        });

        const updated = await this.#prisma.tripDay.findUniqueOrThrow({
          where: { id: day.id },
          include: { activities: { orderBy: [{ startTime: "asc" }, { endTime: "asc" }, { position: "asc" }] } },
        });

        return {
          id: updated.id,
          tripId: updated.tripId,
          dayNumber: updated.dayNumber,
          date: updated.date,
          title: updated.title,
          weather: updated.weather,
          activities: updated.activities.map((a) => ({
            id: a.id,
            dayId: a.dayId,
            title: a.title,
            notes: a.notes,
            location: a.location,
            startTime: a.startTime,
            endTime: a.endTime,
            category: a.category,
            estimatedCost: a.estimatedCost,
            booked: a.booked,
            position: a.position,
          })),
        };
      }),
    });
  }
}
