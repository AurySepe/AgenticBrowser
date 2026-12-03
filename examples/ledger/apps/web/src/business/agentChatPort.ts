import {
  attachResource,
  draftPrompt,
  isAgenticBrowser,
} from "agentic-browser-bridge";
import type { BudgetOverviewDto } from "../api/client.js";

export const agentChatPort = {
  isAvailable: () => isAgenticBrowser(),

  attachBudgetOverview(overview: BudgetOverviewDto) {
    if (!isAgenticBrowser()) return;
    attachResource({
      uri: "ledger://overview",
      name: `Ledger: ${overview.title}`,
      mimeType: "application/json",
      text: JSON.stringify(overview, null, 2),
    });
  },

  draftAnalyzePrompt(overview: BudgetOverviewDto) {
    if (!isAgenticBrowser()) return;
    draftPrompt({
      text: "Analyze my current Ledger monthly budget, highlight any categories over limit, and suggest concrete ways to bring planned expenses under budget.",
      resources: [
        {
          uri: "ledger://overview",
          name: `Ledger: ${overview.title}`,
          mimeType: "application/json",
          text: JSON.stringify(overview, null, 2),
        },
      ],
    });
  },
};
