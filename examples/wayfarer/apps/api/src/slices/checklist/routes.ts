import { oc } from "@orpc/contract";
import { z } from "zod";
import { ChecklistItemDtoSchema } from "../trips/schemas.js";
import {
  ChecklistItemIdInputSchema,
  CreateChecklistItemInputSchema,
  ToggleChecklistItemInputSchema,
} from "./schemas.js";

export const checklistContract = {
  create: oc
    .route({ method: "POST", path: "/checklist", summary: "Add checklist item", tags: ["Checklist"] })
    .input(CreateChecklistItemInputSchema)
    .output(ChecklistItemDtoSchema)
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
      NOT_FOUND: { status: 404, message: "Trip not found" },
    }),

  toggle: oc
    .route({ method: "PATCH", path: "/checklist/{itemId}", summary: "Toggle checklist item", tags: ["Checklist"] })
    .input(ToggleChecklistItemInputSchema)
    .output(ChecklistItemDtoSchema)
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
      NOT_FOUND: { status: 404, message: "Checklist item not found" },
    }),

  delete: oc
    .route({ method: "DELETE", path: "/checklist/{itemId}", summary: "Delete checklist item", tags: ["Checklist"] })
    .input(ChecklistItemIdInputSchema)
    .output(z.object({ deleted: z.boolean() }))
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
      NOT_FOUND: { status: 404, message: "Checklist item not found" },
    }),
};
