import { queryClient } from "./api/queryClient.js";
import { createBudgetBusinessPort } from "./business/budgetBusinessPort.js";
import { createConfirmationPort } from "./business/confirmationPort.js";
import { startBudgetMcp } from "./mcp/startBudgetMcp.js";
import { appStore } from "./state/store.js";

export const budgetBusinessPort = createBudgetBusinessPort({ queryClient });
export const confirmationPort = createConfirmationPort(appStore);

let started = false;

export function bootstrapApp(): void {
  if (started) return;
  started = true;
  void startBudgetMcp({
    business: budgetBusinessPort,
    confirmation: confirmationPort,
  }).catch((err) => {
    console.error("[BudgetTrackerMCP] Failed to start browser MCP server:", err);
  });
}
