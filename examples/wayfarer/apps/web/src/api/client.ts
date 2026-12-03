import createClient from "openapi-fetch";
import { authTokenAtom } from "../state/authAtoms.js";
import { appStore } from "../state/store.js";
import type { paths } from "./schema.js";

const baseUrl =
  typeof import.meta.env.VITE_API_URL === "string" && import.meta.env.VITE_API_URL.length > 0
    ? import.meta.env.VITE_API_URL
    : "http://localhost:3001";

export const apiClient = createClient<paths>({ baseUrl });

apiClient.use({
  onRequest({ request }) {
    const token = appStore.get(authTokenAtom);
    if (token !== null) {
      request.headers.set("Authorization", `Bearer ${token}`);
    }
    return request;
  },
});

export type WeatherType = "SUNNY" | "CLOUDY" | "RAINY" | "WINDY";
export type ActivityCategory = "FOOD" | "MUSEUM" | "OUTDOOR" | "TRANSPORT" | "STAY" | "OTHER";

export interface ActivityDto {
  id: string;
  dayId: string;
  title: string;
  notes: string;
  location: string;
  startTime: string;
  endTime: string;
  category: ActivityCategory;
  estimatedCost: number;
  booked: boolean;
  position: number;
}

export interface TripDayDto {
  id: string;
  tripId: string;
  dayNumber: number;
  date: string;
  title: string;
  weather: WeatherType;
  activities: ActivityDto[];
}

export interface ChecklistItemDto {
  id: string;
  tripId: string;
  label: string;
  category: string;
  checked: boolean;
  position: number;
}

export interface TripSummaryDto {
  id: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  currency: string;
  budgetLimit: number;
  dayCount: number;
  totalEstimatedCost: number;
}

export interface TripDetailDto {
  id: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  currency: string;
  budgetLimit: number;
  totalEstimatedCost: number;
  days: TripDayDto[];
  checklist: ChecklistItemDto[];
}
