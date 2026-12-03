import { createStore } from "jotai";

export const appStore = createStore();
export type AppStore = typeof appStore;
