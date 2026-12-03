import {
  pendingConfirmationAtom,
  type ConfirmationViewModel,
} from "../state/confirmationAtoms.js";
import type { AppStore } from "../state/store.js";

export type ConfirmationRequestInput = Omit<ConfirmationViewModel, "id">;

export interface ConfirmationPort {
  requestConfirmation(input: ConfirmationRequestInput): Promise<boolean>;
  resolveCurrent(approved: boolean): void;
  cancelAll(): void;
}

interface QueuedConfirmation {
  viewModel: ConfirmationViewModel;
  resolve: (approved: boolean) => void;
}

export function createConfirmationPort(store: AppStore): ConfirmationPort {
  let nextId = 1;
  const queue: QueuedConfirmation[] = [];

  const syncAtom = () => {
    const head = queue[0];
    store.set(pendingConfirmationAtom, head !== undefined ? head.viewModel : null);
  };

  return {
    requestConfirmation(input) {
      return new Promise<boolean>((resolve) => {
        const viewModel: ConfirmationViewModel = {
          id: `confirm-${String(nextId++)}`,
          title: input.title,
          message: input.message,
          confirmLabel: input.confirmLabel,
          cancelLabel: input.cancelLabel,
          tone: input.tone,
        };
        queue.push({ viewModel, resolve });
        if (queue.length === 1) {
          syncAtom();
        }
      });
    },

    resolveCurrent(approved) {
      const current = queue.shift();
      if (current === undefined) return;
      syncAtom();
      current.resolve(approved);
    },

    cancelAll() {
      const pending = queue.splice(0, queue.length);
      syncAtom();
      for (const item of pending) {
        item.resolve(false);
      }
    },
  };
}
