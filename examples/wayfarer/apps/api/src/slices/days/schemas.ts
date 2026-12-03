import { z } from "zod";
import { ActivityCategorySchema, WeatherTypeSchema } from "../trips/schemas.js";

export const UpdateDayInputSchema = z.object({
  dayId: z.string(),
  title: z.string().min(1).max(120).optional(),
  weather: WeatherTypeSchema.optional(),
});

export const ReplaceDayActivitiesInputSchema = z.object({
  dayId: z.string(),
  activities: z.array(
    z.object({
      title: z.string().min(1).max(140),
      notes: z.string().default(""),
      location: z.string().default(""),
      startTime: z.string().default("10:00"),
      endTime: z.string().default("11:30"),
      category: ActivityCategorySchema.default("OTHER"),
      estimatedCost: z.number().nonnegative().default(0),
      booked: z.boolean().default(false),
    }),
  ),
});
