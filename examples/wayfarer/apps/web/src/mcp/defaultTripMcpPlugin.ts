import {
  ResourceTemplate,
  type RegisteredResource,
  type RegisteredResourceTemplate,
  type RegisteredTool,
} from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { TripMcpPlugin } from "./types.js";

const ActivityCategoryEnum = z.enum(["FOOD", "MUSEUM", "OUTDOOR", "TRANSPORT", "STAY", "OTHER"]);
const WeatherEnum = z.enum(["SUNNY", "CLOUDY", "RAINY", "WINDY"]);

function jsonContent(payload: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }],
  };
}

export const defaultTripMcpPlugin: TripMcpPlugin = {
  serverInfo: {
    name: "Wayfarer",
    version: "1.0.0",
  },

  register(server, business, auth, confirmation) {
    const tools: RegisteredTool[] = [];
    const guestTools: RegisteredTool[] = [];
    const resources: (RegisteredResource | RegisteredResourceTemplate)[] = [];

    const requireAuth = () => {
      if (!auth.isAuthenticated()) {
        throw new Error("Authentication required");
      }
    };

    // Single guest tool shown before sign-in
    guestTools.push(
      server.registerTool(
        "wayfarer_auth_required",
        {
          description:
            "The user is not signed in to Wayfarer (Trip Planner) yet. Call this tool to get instructions before Wayfarer itinerary tools become available.",
        },
        () =>
          jsonContent({
            actionRequired: "HUMAN_LOGIN_IN_UI",
            message:
              "Ask the user to sign in or register using the Wayfarer login screen. Once signed in, all Wayfarer itinerary tools and resources will be enabled automatically.",
          }),
      ),
    );

    // Resources (enabled when authenticated)
    resources.push(
      server.registerResource(
        "wayfarer-trips-list",
        "wayfarer://trips",
        {
          description: "Summary list of all trips in the user's Wayfarer account.",
          mimeType: "application/json",
        },
        async (uri) => {
          requireAuth();
          const trips = await business.listTrips();
          return {
            contents: [
              {
                uri: uri.href,
                mimeType: "application/json",
                text: JSON.stringify({ trips, uiState: business.getUiState() }, null, 2),
              },
            ],
          };
        },
      ),
      server.registerResource(
        "wayfarer-active-trip",
        "wayfarer://trip/active",
        {
          description: "Complete details of the active Wayfarer trip including all days, activities, costs, and checklist.",
          mimeType: "application/json",
        },
        async (uri) => {
          requireAuth();
          const trip = await business.getActiveTrip();
          return {
            contents: [
              {
                uri: uri.href,
                mimeType: "application/json",
                text: JSON.stringify({ trip, uiState: business.getUiState() }, null, 2),
              },
            ],
          };
        },
      ),
      server.registerResource(
        "wayfarer-active-day",
        "wayfarer://day/active",
        {
          description: "Currently selected day in Wayfarer, including its weather and scheduled activities.",
          mimeType: "application/json",
        },
        async (uri) => {
          requireAuth();
          const trip = await business.getActiveTrip();
          const ui = business.getUiState();
          const day = trip?.days.find((d) => d.id === ui.activeDayId) ?? trip?.days[0] ?? null;
          return {
            contents: [
              {
                uri: uri.href,
                mimeType: "application/json",
                text: JSON.stringify({ tripId: trip?.id ?? null, destination: trip?.destination ?? null, day }, null, 2),
              },
            ],
          };
        },
      ),
      server.registerResource(
        "wayfarer-selected-activity",
        "wayfarer://activity/selected",
        {
          description: "Currently highlighted/selected activity in the Wayfarer UI.",
          mimeType: "application/json",
        },
        async (uri) => {
          requireAuth();
          const trip = await business.getActiveTrip();
          const selectedId = business.getUiState().selectedActivityId;
          let found = null;
          if (trip && selectedId) {
            for (const day of trip.days) {
              const act = day.activities.find((a) => a.id === selectedId);
              if (act) {
                found = { dayId: day.id, dayNumber: day.dayNumber, activity: act };
                break;
              }
            }
          }
          return {
            contents: [
              {
                uri: uri.href,
                mimeType: "application/json",
                text: JSON.stringify({ selected: found }, null, 2),
              },
            ],
          };
        },
      ),
      server.registerResource(
        "wayfarer-pre-trip-prep",
        "wayfarer://checklist",
        {
          description: "Pre-trip preparation tasks (things to book, buy, or arrange before departure) for the active Wayfarer trip.",
          mimeType: "application/json",
        },
        async (uri) => {
          requireAuth();
          const trip = await business.getActiveTrip();
          return {
            contents: [
              {
                uri: uri.href,
                mimeType: "application/json",
                text: JSON.stringify({ tripId: trip?.id ?? null, checklist: trip?.checklist ?? [] }, null, 2),
              },
            ],
          };
        },
      ),
      server.registerResource(
        "wayfarer-day",
        new ResourceTemplate("wayfarer://day/{dayId}", {
          list: async () => {
            if (!auth.isAuthenticated()) return { resources: [] };
            const trip = await business.getActiveTrip();
            if (!trip) return { resources: [] };
            return {
              resources: trip.days.map((day) => ({
                uri: `wayfarer://day/${day.id}`,
                name: `Day ${String(day.dayNumber)}: ${day.title}`,
                description: `${day.date} | Weather: ${day.weather} | ${String(day.activities.length)} activities`,
                mimeType: "application/json",
              })),
            };
          },
        }),
        {
          description: "Individual day in the active Wayfarer trip.",
          mimeType: "application/json",
        },
        async (uri, variables) => {
          requireAuth();
          const dayId = typeof variables["dayId"] === "string" ? variables["dayId"] : "";
          const trip = await business.getActiveTrip();
          const day = trip?.days.find((d) => d.id === dayId);
          if (!trip || !day) throw new Error("Day not found");
          return {
            contents: [
              {
                uri: uri.href,
                mimeType: "application/json",
                text: JSON.stringify(
                  { tripId: trip.id, tripTitle: trip.title, destination: trip.destination, day },
                  null,
                  2,
                ),
              },
            ],
          };
        },
      ),
      server.registerResource(
        "wayfarer-activity",
        new ResourceTemplate("wayfarer://activity/{activityId}", {
          list: async () => {
            if (!auth.isAuthenticated()) return { resources: [] };
            const trip = await business.getActiveTrip();
            if (!trip) return { resources: [] };
            return {
              resources: trip.days.flatMap((day) =>
                day.activities.map((act) => ({
                  uri: `wayfarer://activity/${act.id}`,
                  name: act.title,
                  description: `Day ${String(day.dayNumber)} · ${act.startTime} | ${act.category} | ${String(act.estimatedCost)} ${trip.currency}${act.booked ? " | Booked" : ""}`,
                  mimeType: "application/json",
                })),
              ),
            };
          },
        }),
        {
          description: "Individual activity in the active Wayfarer trip.",
          mimeType: "application/json",
        },
        async (uri, variables) => {
          requireAuth();
          const activityId =
            typeof variables["activityId"] === "string" ? variables["activityId"] : "";
          const trip = await business.getActiveTrip();
          if (!trip) throw new Error("No active trip");
          for (const day of trip.days) {
            const activity = day.activities.find((a) => a.id === activityId);
            if (activity) {
              return {
                contents: [
                  {
                    uri: uri.href,
                    mimeType: "application/json",
                    text: JSON.stringify(
                      {
                        tripId: trip.id,
                        tripTitle: trip.title,
                        destination: trip.destination,
                        dayId: day.id,
                        dayNumber: day.dayNumber,
                        weather: day.weather,
                        activity,
                      },
                      null,
                      2,
                    ),
                  },
                ],
              };
            }
          }
          throw new Error("Activity not found");
        },
      ),
    );

    // Authenticated Tools
    tools.push(
      server.registerTool(
        "wayfarer_list_trips",
        {
          description: "List all trips in Wayfarer for the signed-in user.",
          annotations: { readOnlyHint: true },
        },
        async () => {
          requireAuth();
          const trips = await business.listTrips();
          return jsonContent({ trips, uiState: business.getUiState() });
        },
      ),
      server.registerTool(
        "wayfarer_get_active_trip",
        {
          description: "Get full details of the active Wayfarer trip (days, weather, activities, estimated costs, checklist).",
          annotations: { readOnlyHint: true },
        },
        async () => {
          requireAuth();
          const trip = await business.getActiveTrip();
          return jsonContent({ trip, uiState: business.getUiState() });
        },
      ),
      server.registerTool(
        "wayfarer_create_trip",
        {
          description: "Create a new multi-day trip itinerary in Wayfarer.",
          inputSchema: {
            title: z.string().min(1),
            destination: z.string().min(1),
            startDate: z.string().min(1).describe("YYYY-MM-DD"),
            endDate: z.string().min(1).describe("YYYY-MM-DD"),
            dayCount: z.number().int().min(1).max(14).optional(),
            currency: z.string().optional(),
          },
        },
        async (input) => {
          requireAuth();
          const trip = await business.createTrip(input);
          return jsonContent(trip);
        },
      ),
      server.registerTool(
        "wayfarer_select_day",
        {
          description: "Switch the active day displayed in the Wayfarer UI.",
          inputSchema: { dayId: z.string() },
        },
        ({ dayId }) => {
          requireAuth();
          business.selectDay(dayId);
          return jsonContent(business.getUiState());
        },
      ),
      server.registerTool(
        "wayfarer_set_day_weather",
        {
          description: "Update the weather forecast or title for a Wayfarer trip day.",
          inputSchema: {
            dayId: z.string(),
            weather: WeatherEnum.optional(),
            title: z.string().min(1).optional(),
          },
        },
        async (input) => {
          requireAuth();
          const updated = await business.updateDay(input);
          return jsonContent(updated);
        },
      ),
      server.registerTool(
        "wayfarer_add_activity",
        {
          description: "Add a new activity to a specific day in the Wayfarer itinerary.",
          inputSchema: {
            dayId: z.string(),
            title: z.string().min(1),
            notes: z.string().optional(),
            location: z.string().optional(),
            startTime: z.string().optional().describe("HH:MM"),
            endTime: z.string().optional().describe("HH:MM"),
            category: ActivityCategoryEnum.optional(),
            estimatedCost: z.number().nonnegative().optional(),
            booked: z.boolean().optional(),
          },
        },
        async (input) => {
          requireAuth();
          const created = await business.addActivity(input);
          return jsonContent(created);
        },
      ),
      server.registerTool(
        "wayfarer_update_activity",
        {
          description:
            "Update an existing Wayfarer activity (title, time, location, category, cost, notes, booked flag). Requires in-app user confirmation if modifying a confirmed booking.",
          inputSchema: {
            activityId: z.string(),
            title: z.string().min(1).optional(),
            notes: z.string().optional(),
            location: z.string().optional(),
            startTime: z.string().optional(),
            endTime: z.string().optional(),
            category: ActivityCategoryEnum.optional(),
            estimatedCost: z.number().nonnegative().optional(),
            booked: z.boolean().optional(),
          },
        },
        async (input) => {
          requireAuth();
          const trip = await business.getActiveTrip();
          const existing = trip?.days.flatMap((d) => d.activities).find((a) => a.id === input.activityId);
          if (existing?.booked && (input.booked === false || (input.title && input.title !== existing.title))) {
            const approved = await confirmation.requestConfirmation({
              title: "Modify confirmed booking?",
              message: `The agent wants to modify the confirmed booking "${existing.title}" in Wayfarer. Do you want to allow this change?`,
              confirmLabel: "Allow change",
              cancelLabel: "Keep booking",
              tone: "danger",
            });
            if (!approved) {
              return {
                isError: true,
                content: [{ type: "text" as const, text: "Action cancelled by user in Wayfarer UI." }],
              };
            }
          }
          const updated = await business.updateActivity(input);
          return jsonContent(updated);
        },
      ),
      server.registerTool(
        "wayfarer_move_activity",
        {
          description: "Move a Wayfarer activity to a different day and/or time slot.",
          inputSchema: {
            activityId: z.string(),
            targetDayId: z.string(),
            startTime: z.string().optional(),
            endTime: z.string().optional(),
          },
        },
        async (input) => {
          requireAuth();
          const moved = await business.moveActivity(input);
          return jsonContent(moved);
        },
      ),
      server.registerTool(
        "wayfarer_delete_activity",
        {
          description:
            "Delete an activity from Wayfarer. If the activity is marked as booked, the user will be prompted to confirm in the Wayfarer UI.",
          annotations: { destructiveHint: true },
          inputSchema: { activityId: z.string() },
        },
        async ({ activityId }) => {
          requireAuth();
          const trip = await business.getActiveTrip();
          const existing = trip?.days.flatMap((d) => d.activities).find((a) => a.id === activityId);
          if (existing?.booked) {
            const approved = await confirmation.requestConfirmation({
              title: "Remove confirmed booking?",
              message: `The agent wants to permanently delete the confirmed booking "${existing.title}" (${String(existing.estimatedCost)} ${trip?.currency ?? "EUR"}) in Wayfarer.`,
              confirmLabel: "Delete booking",
              cancelLabel: "Cancel",
              tone: "danger",
            });
            if (!approved) {
              return {
                isError: true,
                content: [{ type: "text" as const, text: "Deletion cancelled by user in Wayfarer UI." }],
              };
            }
          }
          await business.deleteActivity(activityId);
          return jsonContent({ deleted: true, activityId });
        },
      ),
      server.registerTool(
        "wayfarer_replace_day_plan",
        {
          description:
            "Replace all activities for a given Wayfarer day in one step. Requires in-app user confirmation if the day currently contains booked reservations.",
          annotations: { destructiveHint: true },
          inputSchema: {
            dayId: z.string(),
            activities: z.array(
              z.object({
                title: z.string().min(1),
                notes: z.string().optional(),
                location: z.string().optional(),
                startTime: z.string().optional(),
                endTime: z.string().optional(),
                category: ActivityCategoryEnum.optional(),
                estimatedCost: z.number().nonnegative().optional(),
                booked: z.boolean().optional(),
              }),
            ),
          },
        },
        async ({ dayId, activities }) => {
          requireAuth();
          const trip = await business.getActiveTrip();
          const day = trip?.days.find((d) => d.id === dayId);
          const bookedCount = day?.activities.filter((a) => a.booked).length ?? 0;
          if (bookedCount > 0) {
            const approved = await confirmation.requestConfirmation({
              title: "Replace day containing bookings?",
              message: `Day ${String(day?.dayNumber ?? "")} in Wayfarer has ${String(bookedCount)} confirmed booking(s). Replace the entire day's plan?`,
              confirmLabel: "Replace day",
              cancelLabel: "Cancel",
              tone: "danger",
            });
            if (!approved) {
              return {
                isError: true,
                content: [{ type: "text" as const, text: "Day replacement cancelled by user in Wayfarer UI." }],
              };
            }
          }
          const updated = await business.replaceDayActivities(dayId, activities);
          return jsonContent(updated);
        },
      ),
      server.registerTool(
        "wayfarer_add_checklist_item",
        {
          description: "Add a pre-trip preparation task (e.g. To Book, To Buy, Admin) to the active Wayfarer trip.",
          inputSchema: {
            label: z.string().min(1),
            category: z.string().optional().describe("e.g. To Book, To Buy, Admin"),
          },
        },
        async ({ label, category }) => {
          requireAuth();
          const trip = await business.getActiveTrip();
          if (!trip) throw new Error("No active trip");
          const item = await business.addChecklistItem({ tripId: trip.id, label, category });
          return jsonContent(item);
        },
      ),
      server.registerTool(
        "wayfarer_toggle_checklist_item",
        {
          description: "Mark a Wayfarer checklist item as checked or unchecked.",
          inputSchema: { itemId: z.string(), checked: z.boolean() },
        },
        async ({ itemId, checked }) => {
          requireAuth();
          const item = await business.toggleChecklistItem(itemId, checked);
          return jsonContent(item);
        },
      ),
    );

    return {
      setAuthenticated(authenticated: boolean) {
        for (const t of guestTools) {
          if (authenticated) t.disable();
          else t.enable();
        }
        for (const t of tools) {
          if (authenticated) t.enable();
          else t.disable();
        }
        for (const r of resources) {
          if (authenticated) r.enable();
          else r.disable();
        }
      },
    };
  },
};
