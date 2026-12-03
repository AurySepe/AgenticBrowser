import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { AgenticBrowserTransport, isAgenticBrowser } from "agentic-browser-bridge";
import type { AuthBusinessPort } from "../business/authBusinessPort.js";
import type { ConfirmationPort } from "../business/confirmationPort.js";
import type { TripBusinessPort } from "../business/tripBusinessPort.js";
import type { TripMcpPlugin } from "./types.js";

export interface StartBrowserMcpOptions {
  business: TripBusinessPort;
  auth: AuthBusinessPort;
  confirmation: ConfirmationPort;
  plugin: TripMcpPlugin;
}

export interface BrowserMcpHandle {
  stop: () => Promise<void>;
}

export async function startBrowserMcp(
  options: StartBrowserMcpOptions,
): Promise<BrowserMcpHandle | null> {
  if (!isAgenticBrowser()) {
    return null;
  }

  const { business, auth, confirmation, plugin } = options;
  const server = new McpServer(plugin.serverInfo);
  const registration = plugin.register(server, business, auth, confirmation);

  registration.setAuthenticated(auth.isAuthenticated());

  const transport = new AgenticBrowserTransport({
    name: plugin.serverInfo.name,
  });

  await server.connect(transport);

  const unsubscribeAuth = auth.subscribeAuthChange((authenticated) => {
    registration.setAuthenticated(authenticated);
    server.sendToolListChanged();
    server.sendResourceListChanged();
  });

  const unsubscribeState = business.subscribeVisibleStateChange(() => {
    if (auth.isAuthenticated()) {
      server.sendResourceListChanged();
    }
  });

  return {
    stop: async () => {
      unsubscribeAuth();
      unsubscribeState();
      await server.close();
    },
  };
}
