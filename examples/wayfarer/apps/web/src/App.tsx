import { QueryClientProvider } from "@tanstack/react-query";
import { Provider as JotaiProvider, useAtomValue } from "jotai";
import { queryClient } from "./api/queryClient.js";
import { AuthScreen } from "./features/auth/AuthScreen.js";
import { ConfirmationModal } from "./features/confirmation/ConfirmationModal.js";
import { TripWorkspace } from "./features/trip/TripWorkspace.js";
import { authBootstrappingAtom, authUserAtom } from "./state/authAtoms.js";
import { appStore } from "./state/store.js";

function AppContent() {
  const bootstrapping = useAtomValue(authBootstrappingAtom);
  const user = useAtomValue(authUserAtom);

  if (bootstrapping) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-sm text-slate-400">
        Restoring session...
      </div>
    );
  }

  return (
    <>
      {user === null ? <AuthScreen /> : <TripWorkspace />}
      <ConfirmationModal />
    </>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <JotaiProvider store={appStore}>
        <AppContent />
      </JotaiProvider>
    </QueryClientProvider>
  );
}
