# Building a New Example App

`examples/` currently includes **Wayfarer** (a trip planner) and **Ledger** (a monthly budget tracker), but the same pattern works for almost any app where humans and agents collaborate — booking and map search, spreadsheets, slide editors, project boards, CRM tools, and more.

Contributions of new example apps under `examples/` are very welcome. You can use any frontend framework or stack you like (React, Vue, Svelte, vanilla TypeScript, etc.).

## Recommended Structure

The simplest way to build an app for AgenticBrowser is to separate **core logic and state** from the **two frontends** (`ui/` and `mcp/`):

```text
examples/my-app/
├── README.md        # What the app shows and how to run it
├── package.json
└── src/
    ├── core/        # Shared state, business actions, validation, auth
    ├── ui/          # Standard visual UI (calls core/)
    └── mcp/         # In-page MCP server (calls the exact same core/)
```

When both `ui/` and `mcp/` call the same functions in `core/`:
- Every change made by an agent tool updates the visual UI immediately.
- Validation rules and authentication apply identically to human clicks and agent tool calls.
- Adding MCP to an existing web app is just adding a thin `mcp/` module — no separate backend MCP server or UI hacks needed.

## Connecting to AgenticBrowser

1. Add the local bridge package and standard MCP SDK to your frontend:
   ```json
   {
     "dependencies": {
       "@modelcontextprotocol/sdk": "^1.x",
       "agentic-browser-bridge": "file:../../packages/agentic-browser-bridge"
     }
   }
   ```
   *(Adjust the relative path if your app is a monorepo like `examples/wayfarer/apps/web`.)*

2. Start an in-page `McpServer` when running inside AgenticBrowser:
   ```ts
   import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
   import { AgenticBrowserTransport, isAgenticBrowser } from 'agentic-browser-bridge';
   import { z } from 'zod';
   import { addItem, getItems } from '../core/store';

   export async function startAppMcp() {
     if (!isAgenticBrowser()) return;

     const server = new McpServer({ name: 'my-app', version: '1.0.0' });

     server.registerTool(
       'my_app_add_item',
       {
         description: 'Add a new item to the board.',
         inputSchema: { title: z.string() },
       },
       async ({ title }) => {
         const item = await addItem(title);
         return { content: [{ type: 'text', text: JSON.stringify(item) }] };
       },
     );

     const transport = new AgenticBrowserTransport({
       name: 'my-app',
       title: 'My App',
     });

     await server.connect(transport);
   }
   ```

3. Use `UI → Chat` helpers from `agentic-browser-bridge` so users can point at items or trigger workflows directly from buttons:
   ```ts
   import { attachResource, draftPrompt, sendPrompt } from 'agentic-browser-bridge';

   // Attach a structured @ chip to the chat composer
   attachResource({ uri: `myapp://item/${item.id}`, name: item.title });

   // Pre-fill a prompt the user can review before sending
   draftPrompt({ text: 'Suggest an alternative for this item.', resources: [...] });

   // Trigger an agent workflow directly from a UI button
   sendPrompt({ text: 'Organize this view by priority.', resources: [...] });
   ```

## Good Patterns to Include

- **Dynamic tools**: enable or disable tools based on app state (e.g. login status or active view) and call `server.sendToolListChanged()` so the open chat updates live.
- **Private UI-only inputs**: keep passwords, tokens, or payment details strictly inside the GUI so the agent never sees them.
- **Human-only confirmations**: for destructive or irreversible actions, pause inside the tool handler and await an in-app confirmation dialog before executing.
- **Zero cross-app coupling**: keep your example completely independent from other apps in `examples/` — the agent itself can bridge multiple open tabs automatically.

## Submitting Your Example

1. Place your project in `examples/<your-app-name>/`.
2. Add a short `README.md` inside your folder explaining what interaction patterns it demonstrates and how to start it locally.
3. Open a pull request against the repository.
