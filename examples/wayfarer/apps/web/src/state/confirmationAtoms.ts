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
