import {
  attachResource,
  draftPrompt,
  isAgenticBrowser,
  sendPrompt,
  type PageResourcePayload,
} from "agentic-browser-bridge";
import type { ActivityDto, TripDayDto, TripDetailDto } from "../api/client.js";
import type { AuthBusinessPort } from "./authBusinessPort.js";

export interface AgentChatPort {
  isAvailable(): boolean;
  attachTrip(trip: TripDetailDto): void;
  attachDay(trip: TripDetailDto, day: TripDayDto): void;
  attachActivity(trip: TripDetailDto, day: TripDayDto, activity: ActivityDto): void;
  draftAlternativeActivity(trip: TripDetailDto, day: TripDayDto, activity: ActivityDto): void;
  draftPrepSuggestions(trip: TripDetailDto): void;
  sendOptimizeDay(trip: TripDetailDto, day: TripDayDto): void;
}

export function createAgentChatPort(deps: {
  authPort: Pick<AuthBusinessPort, "isAuthenticated">;
}): AgentChatPort {
  const isAvailable = () => isAgenticBrowser() && deps.authPort.isAuthenticated();

  const makeActivityResource = (
    trip: TripDetailDto,
    day: TripDayDto,
    activity: ActivityDto,
  ): PageResourcePayload => ({
    uri: `wayfarer://activity/${activity.id}`,
    name: `Wayfarer Activity: ${activity.title}`,
    mimeType: "application/json",
    text: JSON.stringify(
      { tripTitle: trip.title, destination: trip.destination, dayNumber: day.dayNumber, weather: day.weather, activity },
      null,
      2,
    ),
  });

  const makeDayResource = (trip: TripDetailDto, day: TripDayDto): PageResourcePayload => ({
    uri: `wayfarer://day/${day.id}`,
    name: `Wayfarer Day ${String(day.dayNumber)}: ${day.title}`,
    mimeType: "application/json",
    text: JSON.stringify(
      { tripTitle: trip.title, destination: trip.destination, currency: trip.currency, day },
      null,
      2,
    ),
  });

  return {
    isAvailable,

    attachTrip(trip) {
      if (!isAvailable()) return;
      attachResource({
        uri: "wayfarer://trip/active",
        name: `Wayfarer Trip: ${trip.title}`,
        mimeType: "application/json",
        text: JSON.stringify(trip, null, 2),
      });
    },

    attachDay(trip, day) {
      if (!isAvailable()) return;
      attachResource(makeDayResource(trip, day));
    },

    attachActivity(trip, day, activity) {
      if (!isAvailable()) return;
      attachResource(makeActivityResource(trip, day, activity));
    },

    draftAlternativeActivity(trip, day, activity) {
      if (!isAvailable()) return;
      draftPrompt({
        text: `Suggest a cheaper or better-fitting alternative for "${activity.title}" in ${trip.destination} and update it using the Wayfarer MCP tools.`,
        resources: [makeActivityResource(trip, day, activity)],
      });
    },

    draftPrepSuggestions(trip) {
      if (!isAvailable()) return;
      draftPrompt({
        text: `Review my ${trip.title} itinerary and add any missing pre-trip preparation tasks (tickets to book, passes/eSIM to buy, or admin tasks) to Wayfarer's Pre-Trip Prep list.`,
        resources: [
          {
            uri: "wayfarer://trip/active",
            name: `Wayfarer Trip: ${trip.title}`,
            mimeType: "application/json",
            text: JSON.stringify(trip, null, 2),
          },
        ],
      });
    },

    sendOptimizeDay(trip, day) {
      if (!isAvailable()) return;
      sendPrompt({
        text: `Review Day ${String(day.dayNumber)} (${day.title}, weather: ${day.weather}) in ${trip.destination} inside Wayfarer. Reorder or adjust unbooked activities to fit the weather and minimize travel time, keeping all booked items untouched.`,
        resources: [makeDayResource(trip, day)],
      });
    },
  };
}
