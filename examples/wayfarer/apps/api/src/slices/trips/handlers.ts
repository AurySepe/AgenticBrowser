import { implement } from "@orpc/server";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { RequestContext } from "../../lib/context.js";
import { tripsContract } from "./routes.js";

export interface TripsDependencies {
  prisma: PrismaClient;
}

const os = implement(tripsContract).$context<RequestContext>();

function addDays(isoDate: string, offset: number): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  parsed.setUTCDate(parsed.getUTCDate() + offset);
  return parsed.toISOString().slice(0, 10);
}

export async function loadTripDetail(prisma: PrismaClient, tripId: string, userId: string) {
  const trip = await prisma.trip.findFirst({
    where: { id: tripId, userId },
    include: {
      days: {
        orderBy: { dayNumber: "asc" },
        include: {
          activities: { orderBy: [{ startTime: "asc" }, { endTime: "asc" }, { position: "asc" }] },
        },
      },
      checklist: { orderBy: { position: "asc" } },
    },
  });
  if (trip === null) return null;

  const totalEstimatedCost = trip.days.reduce(
    (sum, day) => sum + day.activities.reduce((daySum, a) => daySum + a.estimatedCost, 0),
    0,
  );

  return {
    id: trip.id,
    title: trip.title,
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    currency: trip.currency,
    budgetLimit: trip.budgetLimit,
    totalEstimatedCost,
    days: trip.days.map((d) => ({
      id: d.id,
      tripId: d.tripId,
      dayNumber: d.dayNumber,
      date: d.date,
      title: d.title,
      weather: d.weather,
      activities: d.activities.map((a) => ({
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
    })),
    checklist: trip.checklist.map((c) => ({
      id: c.id,
      tripId: c.tripId,
      label: c.label,
      category: c.category,
      checked: c.checked,
      position: c.position,
    })),
  };
}

export class TripsHandler {
  readonly #prisma: PrismaClient;

  constructor(deps: TripsDependencies) {
    this.#prisma = deps.prisma;
  }

  public toRouter() {
    return os.router({
      list: os.list.handler(async ({ context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const trips = await this.#prisma.trip.findMany({
          where: { userId: context.userId },
          orderBy: { createdAt: "desc" },
          include: {
            days: { include: { activities: { select: { estimatedCost: true } } } },
          },
        });
        return trips.map((t) => ({
          id: t.id,
          title: t.title,
          destination: t.destination,
          startDate: t.startDate,
          endDate: t.endDate,
          currency: t.currency,
          budgetLimit: t.budgetLimit,
          dayCount: t.days.length,
          totalEstimatedCost: t.days.reduce(
            (sum, d) => sum + d.activities.reduce((s, a) => s + a.estimatedCost, 0),
            0,
          ),
        }));
      }),

      getById: os.getById.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const detail = await loadTripDetail(this.#prisma, input.tripId, context.userId);
        if (detail === null) throw errors.NOT_FOUND();
        return detail;
      }),

      create: os.create.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const daysData = Array.from({ length: input.dayCount }, (_, idx) => ({
          dayNumber: idx + 1,
          date: addDays(input.startDate, idx),
          title: `Day ${String(idx + 1)}`,
          weather: "SUNNY" as const,
        }));
        const created = await this.#prisma.trip.create({
          data: {
            userId: context.userId,
            title: input.title.trim(),
            destination: input.destination.trim(),
            startDate: input.startDate,
            endDate: input.endDate,
            currency: input.currency,
            budgetLimit: input.budgetLimit,
            days: { create: daysData },
          },
        });
        const detail = await loadTripDetail(this.#prisma, created.id, context.userId);
        if (detail === null) throw errors.UNAUTHORIZED();
        return detail;
      }),

      update: os.update.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const existing = await this.#prisma.trip.findFirst({
          where: { id: input.tripId, userId: context.userId },
        });
        if (existing === null) throw errors.NOT_FOUND();

        const data: { title?: string; destination?: string; budgetLimit?: number } = {};
        if (input.title !== undefined) data.title = input.title.trim();
        if (input.destination !== undefined) data.destination = input.destination.trim();
        if (input.budgetLimit !== undefined) data.budgetLimit = input.budgetLimit;

        await this.#prisma.trip.update({ where: { id: existing.id }, data });
        const detail = await loadTripDetail(this.#prisma, existing.id, context.userId);
        if (detail === null) throw errors.NOT_FOUND();
        return detail;
      }),

      delete: os.delete.handler(async ({ input, context, errors }) => {
        if (context.userId === null) throw errors.UNAUTHORIZED();
        const existing = await this.#prisma.trip.findFirst({
          where: { id: input.tripId, userId: context.userId },
        });
        if (existing === null) throw errors.NOT_FOUND();
        await this.#prisma.trip.delete({ where: { id: existing.id } });
        return { deleted: true };
      }),
    });
  }
}
