import { z } from "zod";

export const CreateChecklistItemInputSchema = z.object({
  tripId: z.string(),
  label: z.string().min(1).max(160),
  category: z.string().min(1).max(40).default("General"),
});

export const ToggleChecklistItemInputSchema = z.object({
  itemId: z.string(),
  checked: z.boolean(),
});

export const ChecklistItemIdInputSchema = z.object({
  itemId: z.string(),
});
