import { QueryClientProvider } from "@tanstack/react-query";
import { Provider as JotaiProvider } from "jotai";
import { queryClient } from "./api/queryClient.js";
import { BudgetWorkspace } from "./features/budget/BudgetWorkspace.js";
import { ConfirmationModal } from "./features/confirmation/ConfirmationModal.js";
import { appStore } from "./state/store.js";

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <JotaiProvider store={appStore}>
        <BudgetWorkspace />
        <ConfirmationModal />
      </JotaiProvider>
    </QueryClientProvider>
  );
}
