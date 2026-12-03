import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { AgenticBrowserTransport, isAgenticBrowser } from "agentic-browser-bridge";
import { z } from "zod";
import type { BudgetBusinessPort } from "../business/budgetBusinessPort.js";
import type { ConfirmationPort } from "../business/confirmationPort.js";

const ExpenseCategoryEnum = z.enum([
  "TRAVEL",
  "FOOD",
  "ACCOMMODATION",
  "TRANSPORT",
  "ENTERTAINMENT",
  "UTILITIES",
  "OTHER",
]);
const ExpenseStatusEnum = z.enum(["PLANNED", "PAID"]);

function jsonContent(payload: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }],
  };
}

export async function startBudgetMcp(deps: {
  business: BudgetBusinessPort;
  confirmation: ConfirmationPort;
}): Promise<void> {
  if (!isAgenticBrowser()) return;

  const { business, confirmation } = deps;
  const server = new McpServer({ name: "Ledger", version: "1.0.0" });

  server.registerResource(
    "ledger-overview",
    "ledger://overview",
    {
      description: "Full Ledger monthly budget overview including limits, totals, category breakdowns, and expenses.",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: JSON.stringify(await business.getOverview(), null, 2),
        },
      ],
    }),
  );

  server.registerResource(
    "ledger-categories",
    "ledger://categories",
    {
      description: "Per-category spending vs limits in Ledger for the current month.",
      mimeType: "application/json",
    },
    async (uri) => {
      const overview = await business.getOverview();
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(overview.categories, null, 2),
          },
        ],
      };
    },
  );

  server.registerResource(
    "ledger-expenses",
    "ledger://expenses",
    {
      description: "All paid and planned expenses in Ledger for the current month.",
      mimeType: "application/json",
    },
    async (uri) => {
      const overview = await business.getOverview();
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(overview.expenses, null, 2),
          },
        ],
      };
    },
  );

  server.registerResource(
    "ledger-expense-item",
    new ResourceTemplate("ledger://expense/{expenseId}", {
      list: async () => {
        const overview = await business.getOverview();
        return {
          resources: overview.expenses.map((exp) => ({
            uri: `ledger://expense/${exp.id}`,
            name: exp.title,
            description: `${exp.date} | ${exp.category} | ${String(exp.amount)} ${overview.currency} | ${exp.status}`,
            mimeType: "application/json",
          })),
        };
      },
    }),
    {
      description: "Individual expense entry in Ledger.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const expenseId =
        typeof variables["expenseId"] === "string" ? variables["expenseId"] : "";
      const overview = await business.getOverview();
      const expense = overview.expenses.find((e) => e.id === expenseId);
      if (!expense) throw new Error("Expense not found");
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify({ month: overview.month, currency: overview.currency, expense }, null, 2),
          },
        ],
      };
    },
  );

  server.registerTool(
    "ledger_get_overview",
    {
      description: "Read the Ledger monthly budget overview, remaining balance, category limits, and all expenses.",
      annotations: { readOnlyHint: true },
    },
    async () => jsonContent(await business.getOverview()),
  );

  server.registerTool(
    "ledger_add_expense",
    {
      description: "Add a single expense (planned or paid) to Ledger.",
      inputSchema: {
        title: z.string().min(1),
        category: ExpenseCategoryEnum.optional(),
        amount: z.number().nonnegative(),
        date: z.string().optional().describe("YYYY-MM-DD"),
        notes: z.string().optional(),
        status: ExpenseStatusEnum.optional(),
      },
    },
    async (input) => jsonContent(await business.addExpense(input)),
  );

  server.registerTool(
    "ledger_add_expenses_bulk",
    {
      description: "Add multiple expenses to Ledger in one step.",
      inputSchema: {
        expenses: z.array(
          z.object({
            title: z.string().min(1),
            category: ExpenseCategoryEnum.optional(),
            amount: z.number().nonnegative(),
            date: z.string().optional(),
            notes: z.string().optional(),
            status: ExpenseStatusEnum.optional(),
          }),
        ),
      },
    },
    async ({ expenses }) => jsonContent(await business.bulkAddExpenses(expenses)),
  );

  server.registerTool(
    "ledger_update_expense",
    {
      description: "Update an existing Ledger expense's amount, category, title, notes, or status.",
      inputSchema: {
        expenseId: z.string(),
        title: z.string().min(1).optional(),
        category: ExpenseCategoryEnum.optional(),
        amount: z.number().nonnegative().optional(),
        date: z.string().optional(),
        notes: z.string().optional(),
        status: ExpenseStatusEnum.optional(),
      },
    },
    async (input) => jsonContent(await business.updateExpense(input)),
  );

  server.registerTool(
    "ledger_delete_expense",
    {
      description:
        "Delete an expense from Ledger. Paid expenses require in-app confirmation in the Ledger UI.",
      annotations: { destructiveHint: true },
      inputSchema: { expenseId: z.string() },
    },
    async ({ expenseId }) => {
      const overview = await business.getOverview();
      const target = overview.expenses.find((e) => e.id === expenseId);
      if (target?.status === "PAID") {
        const approved = await confirmation.requestConfirmation({
          title: "Delete paid expense?",
          message: `The agent wants to delete the paid expense "${target.title}" (${String(target.amount)} ${overview.currency}) in Ledger.`,
          confirmLabel: "Delete expense",
          cancelLabel: "Cancel",
          tone: "danger",
        });
        if (!approved) {
          return {
            isError: true,
            content: [{ type: "text" as const, text: "Deletion cancelled by user in Ledger UI." }],
          };
        }
      }
      await business.deleteExpense(expenseId);
      return jsonContent({ deleted: true, expenseId });
    },
  );

  server.registerTool(
    "ledger_set_monthly_limit",
    {
      description: "Update the total monthly budget limit in Ledger.",
      inputSchema: { totalLimit: z.number().nonnegative() },
    },
    async ({ totalLimit }) => jsonContent(await business.setMonthlyLimit(totalLimit)),
  );

  server.registerTool(
    "ledger_set_category_limit",
    {
      description: "Update the spending limit for a specific expense category in Ledger.",
      inputSchema: {
        category: ExpenseCategoryEnum,
        limitAmount: z.number().nonnegative(),
      },
    },
    async ({ category, limitAmount }) =>
      jsonContent(await business.setCategoryLimit(category, limitAmount)),
  );

  await server.connect(new AgenticBrowserTransport({ name: "Ledger" }));

  business.subscribeChange(() => {
    server.sendResourceListChanged();
  });
}
