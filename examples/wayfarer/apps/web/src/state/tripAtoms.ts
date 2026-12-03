import { atom } from "jotai";

export const activeTripIdAtom = atom<string | null>(null);
export const activeDayIdAtom = atom<string | null>(null);
export const selectedActivityIdAtom = atom<string | null>(null);
export const categoryFilterAtom = atom<string>("ALL");
