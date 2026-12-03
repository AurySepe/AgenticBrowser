import { queryClient } from "./api/queryClient.js";
import { createAgentChatPort } from "./business/agentChatPort.js";
import { createAuthBusinessPort } from "./business/authBusinessPort.js";
import { createConfirmationPort } from "./business/confirmationPort.js";
import { createTripBusinessPort } from "./business/tripBusinessPort.js";
import { defaultTripMcpPlugin } from "./mcp/defaultTripMcpPlugin.js";
import { startBrowserMcp } from "./mcp/startBrowserMcp.js";
import { appStore } from "./state/store.js";

export const authBusinessPort = createAuthBusinessPort({
  queryClient,
  store: appStore,
});

export const tripBusinessPort = createTripBusinessPort({
  queryClient,
  store: appStore,
});

export const confirmationPort = createConfirmationPort(appStore);

export const agentChatPort = createAgentChatPort({
  authPort: authBusinessPort,
});

let started = false;

export function bootstrapApp(): void {
  if (started) return;
  started = true;

  void (async () => {
    await authBusinessPort.restoreSession();
    try {
      await startBrowserMcp({
        business: tripBusinessPort,
        auth: authBusinessPort,
        confirmation: confirmationPort,
        plugin: defaultTripMcpPlugin,
      });
    } catch (error) {
      console.error("[TripPlannerMCP] Failed to start browser MCP server:", error);
    }
  })();
}
