import type { QueryClient } from "@tanstack/react-query";
import {
  apiClient,
  type ActivityCategory,
  type ActivityDto,
  type ChecklistItemDto,
  type TripDayDto,
  type TripDetailDto,
  type TripSummaryDto,
  type WeatherType,
} from "../api/client.js";
import type { AppStore } from "../state/store.js";
import {
  activeDayIdAtom,
  activeTripIdAtom,
  categoryFilterAtom,
  selectedActivityIdAtom,
} from "../state/tripAtoms.js";

export interface TripUiState {
  activeTripId: string | null;
  activeDayId: string | null;
  selectedActivityId: string | null;
  categoryFilter: string;
}

export interface CreateActivityInput {
  dayId: string;
  title: string;
  notes?: string;
  location?: string;
  startTime?: string;
  endTime?: string;
  category?: ActivityCategory;
  estimatedCost?: number;
  booked?: boolean;
}

export interface UpdateActivityInput {
  activityId: string;
  title?: string;
  notes?: string;
  location?: string;
  startTime?: string;
  endTime?: string;
  category?: ActivityCategory;
  estimatedCost?: number;
  booked?: boolean;
}

export interface TripBusinessPort {
  getUiState(): TripUiState;
  selectTrip(tripId: string): void;
  selectDay(dayId: string): void;
  selectActivity(activityId: string | null): void;
  setCategoryFilter(category: string): void;
  listTrips(): Promise<TripSummaryDto[]>;
  getActiveTrip(): Promise<TripDetailDto | null>;
  createTrip(input: {
    title: string;
    destination: string;
    startDate: string;
    endDate: string;
    dayCount?: number;
    currency?: string;
    budgetLimit?: number;
  }): Promise<TripDetailDto>;
  updateDay(input: {
    dayId: string;
    title?: string;
    weather?: WeatherType;
  }): Promise<TripDayDto>;
  replaceDayActivities(
    dayId: string,
    activities: Array<Omit<CreateActivityInput, "dayId">>,
  ): Promise<TripDayDto>;
  addActivity(input: CreateActivityInput): Promise<ActivityDto>;
  updateActivity(input: UpdateActivityInput): Promise<ActivityDto>;
  moveActivity(input: {
    activityId: string;
    targetDayId: string;
    startTime?: string;
    endTime?: string;
    position?: number;
  }): Promise<ActivityDto>;
  deleteActivity(activityId: string): Promise<void>;
  addChecklistItem(input: {
    tripId: string;
    label: string;
    category?: string;
  }): Promise<ChecklistItemDto>;
  toggleChecklistItem(itemId: string, checked: boolean): Promise<ChecklistItemDto>;
  deleteChecklistItem(itemId: string): Promise<void>;
  subscribeVisibleStateChange(listener: () => void): () => void;
}

export function createTripBusinessPort(deps: {
  queryClient: QueryClient;
  store: AppStore;
}): TripBusinessPort {
  const { queryClient, store } = deps;
  const listeners = new Set<() => void>();

  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const extractErrorMessage = (error: unknown, fallback: string): string => {
    if (error && typeof error === "object" && "message" in error && typeof error.message === "string") {
      return error.message;
    }
    return fallback;
  };

  const invalidateAll = async () => {
    await queryClient.invalidateQueries({ queryKey: ["trips"] });
    const activeTripId = store.get(activeTripIdAtom);
    if (activeTripId !== null) {
      await queryClient.invalidateQueries({ queryKey: ["trip", activeTripId] });
    }
    notify();
  };

  return {
    getUiState: () => ({
      activeTripId: store.get(activeTripIdAtom),
      activeDayId: store.get(activeDayIdAtom),
      selectedActivityId: store.get(selectedActivityIdAtom),
      categoryFilter: store.get(categoryFilterAtom),
    }),

    selectTrip(tripId) {
      store.set(activeTripIdAtom, tripId);
      store.set(activeDayIdAtom, null);
      store.set(selectedActivityIdAtom, null);
      notify();
    },

    selectDay(dayId) {
      store.set(activeDayIdAtom, dayId);
      store.set(selectedActivityIdAtom, null);
      notify();
    },

    selectActivity(activityId) {
      store.set(selectedActivityIdAtom, activityId);
      notify();
    },

    setCategoryFilter(category) {
      store.set(categoryFilterAtom, category);
      notify();
    },

    async listTrips() {
      const { data, error } = await apiClient.GET("/trips");
      if (error || !data) throw new Error("Failed to load trips");
      return data;
    },

    async getActiveTrip() {
      let tripId = store.get(activeTripIdAtom);
      if (tripId === null) {
        const trips = await this.listTrips();
        const first = trips[0];
        if (first === undefined) return null;
        tripId = first.id;
        store.set(activeTripIdAtom, tripId);
      }

      const { data, error } = await apiClient.GET("/trips/{tripId}", {
        params: { path: { tripId } },
      });
      if (error || !data) return null;

      const currentDayId = store.get(activeDayIdAtom);
      if (currentDayId === null || !data.days.some((d) => d.id === currentDayId)) {
        const firstDay = data.days[0];
        if (firstDay !== undefined) {
          store.set(activeDayIdAtom, firstDay.id);
        }
      }
      return data;
    },

    async createTrip(input) {
      const { data, error } = await apiClient.POST("/trips", {
        body: {
          title: input.title,
          destination: input.destination,
          startDate: input.startDate,
          endDate: input.endDate,
          dayCount: input.dayCount ?? 3,
          currency: input.currency ?? "EUR",
          budgetLimit: input.budgetLimit ?? 800,
        },
      });
      if (error || !data) throw new Error("Failed to create trip");
      store.set(activeTripIdAtom, data.id);
      store.set(activeDayIdAtom, data.days[0]?.id ?? null);
      await invalidateAll();
      return data;
    },

    async updateDay(input) {
      const body: { title?: string; weather?: WeatherType } = {};
      if (input.title !== undefined) body.title = input.title;
      if (input.weather !== undefined) body.weather = input.weather;
      const { data, error } = await apiClient.PATCH("/days/{dayId}", {
        params: { path: { dayId: input.dayId } },
        body,
      });
      if (error || !data) throw new Error("Failed to update day");
      await invalidateAll();
      return data;
    },

    async replaceDayActivities(dayId, activities) {
      const { data, error } = await apiClient.PUT("/days/{dayId}/activities", {
        params: { path: { dayId } },
        body: {
          activities: activities.map((a) => ({
            title: a.title,
            notes: a.notes ?? "",
            location: a.location ?? "",
            startTime: a.startTime ?? "10:00",
            endTime: a.endTime ?? "11:30",
            category: a.category ?? "OTHER",
            estimatedCost: a.estimatedCost ?? 0,
            booked: a.booked ?? false,
          })),
        },
      });
      if (error || !data) throw new Error(extractErrorMessage(error, "Failed to replace day activities"));
      await invalidateAll();
      return data;
    },

    async addActivity(input) {
      const { data, error } = await apiClient.POST("/activities", {
        body: {
          dayId: input.dayId,
          title: input.title,
          notes: input.notes ?? "",
          location: input.location ?? "",
          startTime: input.startTime ?? "10:00",
          endTime: input.endTime ?? "11:30",
          category: input.category ?? "OTHER",
          estimatedCost: input.estimatedCost ?? 0,
          booked: input.booked ?? false,
        },
      });
      if (error || !data) throw new Error(extractErrorMessage(error, "Failed to add activity"));
      await invalidateAll();
      return data;
    },

    async updateActivity(input) {
      const body: Record<string, unknown> = {};
      if (input.title !== undefined) body["title"] = input.title;
      if (input.notes !== undefined) body["notes"] = input.notes;
      if (input.location !== undefined) body["location"] = input.location;
      if (input.startTime !== undefined) body["startTime"] = input.startTime;
      if (input.endTime !== undefined) body["endTime"] = input.endTime;
      if (input.category !== undefined) body["category"] = input.category;
      if (input.estimatedCost !== undefined) body["estimatedCost"] = input.estimatedCost;
      if (input.booked !== undefined) body["booked"] = input.booked;

      const { data, error } = await apiClient.PATCH("/activities/{activityId}", {
        params: { path: { activityId: input.activityId } },
        body,
      });
      if (error || !data) throw new Error(extractErrorMessage(error, "Failed to update activity"));
      await invalidateAll();
      return data;
    },

    async moveActivity(input) {
      const body: {
        targetDayId: string;
        startTime?: string;
        endTime?: string;
        position?: number;
      } = { targetDayId: input.targetDayId };
      if (input.startTime !== undefined) body.startTime = input.startTime;
      if (input.endTime !== undefined) body.endTime = input.endTime;
      if (input.position !== undefined) body.position = input.position;

      const { data, error } = await apiClient.POST("/activities/{activityId}/move", {
        params: { path: { activityId: input.activityId } },
        body,
      });
      if (error || !data) throw new Error(extractErrorMessage(error, "Failed to move activity"));
      await invalidateAll();
      return data;
    },

    async deleteActivity(activityId) {
      const { error } = await apiClient.DELETE("/activities/{activityId}", {
        params: { path: { activityId } },
      });
      if (error) throw new Error("Failed to delete activity");
      if (store.get(selectedActivityIdAtom) === activityId) {
        store.set(selectedActivityIdAtom, null);
      }
      await invalidateAll();
    },

    async addChecklistItem(input) {
      const { data, error } = await apiClient.POST("/checklist", {
        body: {
          tripId: input.tripId,
          label: input.label,
          category: input.category ?? "General",
        },
      });
      if (error || !data) throw new Error("Failed to add checklist item");
      await invalidateAll();
      return data;
    },

    async toggleChecklistItem(itemId, checked) {
      const { data, error } = await apiClient.PATCH("/checklist/{itemId}", {
        params: { path: { itemId } },
        body: { checked },
      });
      if (error || !data) throw new Error("Failed to update checklist item");
      await invalidateAll();
      return data;
    },

    async deleteChecklistItem(itemId) {
      const { error } = await apiClient.DELETE("/checklist/{itemId}", {
        params: { path: { itemId } },
      });
      if (error) throw new Error("Failed to delete checklist item");
      await invalidateAll();
    },

    subscribeVisibleStateChange(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
