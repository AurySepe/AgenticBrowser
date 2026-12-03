import { z } from "zod";

export const WeatherTypeSchema = z.enum(["SUNNY", "CLOUDY", "RAINY", "WINDY"]);
export const ActivityCategorySchema = z.enum([
  "FOOD",
  "MUSEUM",
  "OUTDOOR",
  "TRANSPORT",
  "STAY",
  "OTHER",
]);

export const ActivityDtoSchema = z.object({
  id: z.string(),
  dayId: z.string(),
  title: z.string(),
  notes: z.string(),
  location: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  category: ActivityCategorySchema,
  estimatedCost: z.number(),
  booked: z.boolean(),
  position: z.number().int(),
});

export const TripDayDtoSchema = z.object({
  id: z.string(),
  tripId: z.string(),
  dayNumber: z.number().int(),
  date: z.string(),
  title: z.string(),
  weather: WeatherTypeSchema,
  activities: z.array(ActivityDtoSchema),
});

export const ChecklistItemDtoSchema = z.object({
  id: z.string(),
  tripId: z.string(),
  label: z.string(),
  category: z.string(),
  checked: z.boolean(),
  position: z.number().int(),
});

export const TripSummaryDtoSchema = z.object({
  id: z.string(),
  title: z.string(),
  destination: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  currency: z.string(),
  budgetLimit: z.number(),
  dayCount: z.number().int(),
  totalEstimatedCost: z.number(),
});

export const TripDetailDtoSchema = z.object({
  id: z.string(),
  title: z.string(),
  destination: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  currency: z.string(),
  budgetLimit: z.number(),
  totalEstimatedCost: z.number(),
  days: z.array(TripDayDtoSchema),
  checklist: z.array(ChecklistItemDtoSchema),
});

export const CreateTripInputSchema = z.object({
  title: z.string().min(1).max(120),
  destination: z.string().min(1).max(120),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  dayCount: z.number().int().min(1).max(14).default(3),
  currency: z.string().min(1).max(8).default("EUR"),
  budgetLimit: z.number().nonnegative().default(800),
});

export const UpdateTripInputSchema = z.object({
  tripId: z.string(),
  title: z.string().min(1).max(120).optional(),
  destination: z.string().min(1).max(120).optional(),
  budgetLimit: z.number().nonnegative().optional(),
});

export const TripIdInputSchema = z.object({
  tripId: z.string(),
});
