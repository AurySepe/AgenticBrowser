import { oc } from "@orpc/contract";
import { z } from "zod";
import { ActivityDtoSchema } from "../trips/schemas.js";
import {
  ActivityIdInputSchema,
  CreateActivityInputSchema,
  MoveActivityInputSchema,
  UpdateActivityInputSchema,
} from "./schemas.js";

export const activitiesContract = {
  create: oc
    .route({ method: "POST", path: "/activities", summary: "Create an activity", tags: ["Activities"] })
    .input(CreateActivityInputSchema)
    .output(ActivityDtoSchema)
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
      NOT_FOUND: { status: 404, message: "Day not found" },
      BAD_REQUEST: { status: 400, message: "Invalid time range" },
      CONFLICT: { status: 409, message: "Time slot overlaps with another activity" },
    }),

  update: oc
    .route({ method: "PATCH", path: "/activities/{activityId}", summary: "Update an activity", tags: ["Activities"] })
    .input(UpdateActivityInputSchema)
    .output(ActivityDtoSchema)
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
      NOT_FOUND: { status: 404, message: "Activity not found" },
      BAD_REQUEST: { status: 400, message: "Invalid time range" },
      CONFLICT: { status: 409, message: "Time slot overlaps with another activity" },
    }),

  move: oc
    .route({ method: "POST", path: "/activities/{activityId}/move", summary: "Move activity to another day/time", tags: ["Activities"] })
    .input(MoveActivityInputSchema)
    .output(ActivityDtoSchema)
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
      NOT_FOUND: { status: 404, message: "Activity or target day not found" },
      BAD_REQUEST: { status: 400, message: "Invalid time range" },
      CONFLICT: { status: 409, message: "Time slot overlaps with another activity" },
    }),

  delete: oc
    .route({ method: "DELETE", path: "/activities/{activityId}", summary: "Delete an activity", tags: ["Activities"] })
    .input(ActivityIdInputSchema)
    .output(z.object({ deleted: z.boolean() }))
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
      NOT_FOUND: { status: 404, message: "Activity not found" },
    }),
};
