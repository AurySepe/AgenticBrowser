import {
  pendingConfirmationAtom,
  type ConfirmationViewModel,
} from "../state/budgetAtoms.js";
import type { AppStore } from "../state/store.js";

export type ConfirmationRequestInput = Omit<ConfirmationViewModel, "id">;

export interface ConfirmationPort {
  requestConfirmation(input: ConfirmationRequestInput): Promise<boolean>;
  resolveCurrent(approved: boolean): void;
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
        queue.push({
          viewModel: { id: `confirm-${String(nextId++)}`, ...input },
          resolve,
        });
        if (queue.length === 1) syncAtom();
      });
    },
    resolveCurrent(approved) {
      const current = queue.shift();
      if (!current) return;
      syncAtom();
      current.resolve(approved);
    },
  };
}
