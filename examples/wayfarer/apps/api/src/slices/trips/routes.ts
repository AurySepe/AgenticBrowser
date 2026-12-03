import { oc } from "@orpc/contract";
import { z } from "zod";
import {
  CreateTripInputSchema,
  TripDetailDtoSchema,
  TripIdInputSchema,
  TripSummaryDtoSchema,
  UpdateTripInputSchema,
} from "./schemas.js";

export const tripsContract = {
  list: oc
    .route({ method: "GET", path: "/trips", summary: "List user trips", tags: ["Trips"] })
    .output(z.array(TripSummaryDtoSchema))
    .errors({ UNAUTHORIZED: { status: 401, message: "Authentication required" } }),

  getById: oc
    .route({ method: "GET", path: "/trips/{tripId}", summary: "Get trip details", tags: ["Trips"] })
    .input(TripIdInputSchema)
    .output(TripDetailDtoSchema)
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
      NOT_FOUND: { status: 404, message: "Trip not found" },
    }),

  create: oc
    .route({ method: "POST", path: "/trips", summary: "Create a new trip", tags: ["Trips"] })
    .input(CreateTripInputSchema)
    .output(TripDetailDtoSchema)
    .errors({ UNAUTHORIZED: { status: 401, message: "Authentication required" } }),

  update: oc
    .route({ method: "PATCH", path: "/trips/{tripId}", summary: "Update trip settings", tags: ["Trips"] })
    .input(UpdateTripInputSchema)
    .output(TripDetailDtoSchema)
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
      NOT_FOUND: { status: 404, message: "Trip not found" },
    }),

  delete: oc
    .route({ method: "DELETE", path: "/trips/{tripId}", summary: "Delete a trip", tags: ["Trips"] })
    .input(TripIdInputSchema)
    .output(z.object({ deleted: z.boolean() }))
    .errors({
      UNAUTHORIZED: { status: 401, message: "Authentication required" },
      NOT_FOUND: { status: 404, message: "Trip not found" },
    }),
};
