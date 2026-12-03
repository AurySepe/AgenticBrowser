import { atom } from "jotai";

export interface ConfirmationViewModel {
  id: string;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  tone: "danger" | "default";
}

export const pendingConfirmationAtom = atom<ConfirmationViewModel | null>(null);
export const statusFilterAtom = atom<"ALL" | "PLANNED" | "PAID">("ALL");
export const categoryFilterAtom = atom<string>("ALL");
