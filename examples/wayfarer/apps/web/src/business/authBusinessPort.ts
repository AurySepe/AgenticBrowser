import type { QueryClient } from "@tanstack/react-query";
import { apiClient } from "../api/client.js";
import {
  authBootstrappingAtom,
  authTokenAtom,
  authUserAtom,
  type UserDto,
} from "../state/authAtoms.js";
import type { AppStore } from "../state/store.js";
import { activeDayIdAtom, activeTripIdAtom, selectedActivityIdAtom } from "../state/tripAtoms.js";

const STORAGE_KEY = "tripPlanner.authToken";

export interface AuthBusinessPort {
  isAuthenticated(): boolean;
  getCurrentUser(): UserDto | null;
  restoreSession(): Promise<void>;
  login(email: string, password: string): Promise<UserDto>;
  register(email: string, name: string, password: string): Promise<UserDto>;
  logout(): void;
  subscribeAuthChange(listener: (authenticated: boolean) => void): () => void;
}

export function createAuthBusinessPort(deps: {
  queryClient: QueryClient;
  store: AppStore;
}): AuthBusinessPort {
  const { queryClient, store } = deps;
  const listeners = new Set<(authenticated: boolean) => void>();

  const notify = (authenticated: boolean) => {
    for (const listener of listeners) {
      listener(authenticated);
    }
  };

  const setSession = (token: string, user: UserDto) => {
    localStorage.setItem(STORAGE_KEY, token);
    store.set(authTokenAtom, token);
    store.set(authUserAtom, user);
    notify(true);
  };

  const clearSession = () => {
    localStorage.removeItem(STORAGE_KEY);
    store.set(authTokenAtom, null);
    store.set(authUserAtom, null);
    store.set(activeTripIdAtom, null);
    store.set(activeDayIdAtom, null);
    store.set(selectedActivityIdAtom, null);
    queryClient.clear();
    notify(false);
  };

  return {
    isAuthenticated: () => store.get(authUserAtom) !== null,
    getCurrentUser: () => store.get(authUserAtom),

    async restoreSession() {
      store.set(authBootstrappingAtom, true);
      try {
        const storedToken = localStorage.getItem(STORAGE_KEY);
        if (!storedToken) {
          store.set(authTokenAtom, null);
          store.set(authUserAtom, null);
          return;
        }
        store.set(authTokenAtom, storedToken);
        const { data, error } = await apiClient.GET("/auth/me");
        if (error || !data) {
          clearSession();
          return;
        }
        store.set(authUserAtom, data);
        notify(true);
      } finally {
        store.set(authBootstrappingAtom, false);
      }
    },

    async login(email, password) {
      const { data, error } = await apiClient.POST("/auth/login", {
        body: { email, password },
      });
      if (error || !data) {
        throw new Error("Invalid email or password");
      }
      setSession(data.token, data.user);
      return data.user;
    },

    async register(email, name, password) {
      const { data, error } = await apiClient.POST("/auth/register", {
        body: { email, name, password },
      });
      if (error || !data) {
        throw new Error("Registration failed (email may already be in use)");
      }
      setSession(data.token, data.user);
      return data.user;
    },

    logout() {
      clearSession();
    },

    subscribeAuthChange(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
