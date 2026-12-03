import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AuthBusinessPort } from "../business/authBusinessPort.js";
import type { ConfirmationPort } from "../business/confirmationPort.js";
import type { TripBusinessPort } from "../business/tripBusinessPort.js";

export interface TripMcpRegistration {
  setAuthenticated(authenticated: boolean): void;
}

export interface TripMcpPlugin {
  serverInfo: {
    name: string;
    version: string;
  };
  register(
    server: McpServer,
    business: TripBusinessPort,
    auth: AuthBusinessPort,
    confirmation: ConfirmationPort,
  ): TripMcpRegistration;
}
