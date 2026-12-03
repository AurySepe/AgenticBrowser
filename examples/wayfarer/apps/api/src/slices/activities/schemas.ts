import { z } from "zod";
import { ActivityCategorySchema } from "../trips/schemas.js";

export const CreateActivityInputSchema = z.object({
  dayId: z.string(),
  title: z.string().min(1).max(140),
  notes: z.string().default(""),
  location: z.string().default(""),
  startTime: z.string().default("10:00"),
  endTime: z.string().default("11:30"),
  category: ActivityCategorySchema.default("OTHER"),
  estimatedCost: z.number().nonnegative().default(0),
  booked: z.boolean().default(false),
});

export const UpdateActivityInputSchema = z.object({
  activityId: z.string(),
  title: z.string().min(1).max(140).optional(),
  notes: z.string().optional(),
  location: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  category: ActivityCategorySchema.optional(),
  estimatedCost: z.number().nonnegative().optional(),
  booked: z.boolean().optional(),
});

export const MoveActivityInputSchema = z.object({
  activityId: z.string(),
  targetDayId: z.string(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  position: z.number().int().nonnegative().optional(),
});

export const ActivityIdInputSchema = z.object({
  activityId: z.string(),
});
