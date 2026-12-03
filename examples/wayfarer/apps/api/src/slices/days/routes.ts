import { oc } from "@orpc/contract";
import { TripDayDtoSchema } from "../trips/schemas.js";
import { ReplaceDayActivitiesInputSchema, UpdateDayInputSchema } from "./schemas.js";

export const daysContract = {
  update: oc
    .route({ method: "PATCH", path: "/days/{dayId}", summary: "Update day title or weather", tags: ["Days"] })
    .input(UpdateDayInputSchema)
    .output(TripDayDtoSchema)
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
      NOT_FOUND: { status: 404, message: "Day not found" },
    }),

  replaceActivities: oc
    .route({
      method: "PUT",
      path: "/days/{dayId}/activities",
      summary: "Replace all activities in a day",
      tags: ["Days"],
    })
    .input(ReplaceDayActivitiesInputSchema)
    .output(TripDayDtoSchema)
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
      NOT_FOUND: { status: 404, message: "Day not found" },
      BAD_REQUEST: { status: 400, message: "Invalid time range" },
      CONFLICT: { status: 409, message: "Activities contain overlapping time slots" },
    }),
};
