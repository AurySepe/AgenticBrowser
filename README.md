# AgenticBrowser

A proof-of-concept browser where a web app's visual interface and its MCP server live side by side, share the same state, and talk directly to each other.

https://github.com/user-attachments/assets/6173aa72-566d-4030-8ff0-392e36b49aa5

## The Idea

A graphical interface and an MCP server are both frontends to the same software. One is a frontend for humans; the other is a frontend for AI agents.

In practice, people often need both at the same time. You might be looking at an app yourself while also asking an agent to handle repetitive work, explain something on the page, or reorganize data for you. Today, using both together is awkward because they are completely separate:

- You have to switch back and forth between the app window and your agent app.
- The two interfaces do not talk to each other, so changes made by the agent do not automatically update what you are looking at (and vice versa).
- Each interface tries to do everything, even though some tasks are much easier by clicking in a UI and others are much easier to delegate to an agent.
- Referencing something you see on screen is clumsy: you have to describe it in text instead of just pointing at it.

If a single frontend exposes both a human UI and an MCP server over the same shared state — and both live in the same window — the two sides can work together directly. You keep the clarity and speed of a visual interface, while the agent handles the parts where language and automation are better.

In practice, what we call an **AgenticBrowser** here is simply the combination of a normal web browser and a classic agent app (like Claude, ChatGPT, or OpenCode) in one place. Because the browser already hosts every open tab in the same workspace, this also extends across multiple apps: two completely independent web apps can be used together by the same agent without any custom integration between them.

More generally, this idea is not specific to the browser. It applies to **any application with a graphical interface**, including native desktop apps — where the operating system plays the same role the browser plays for the web.

## What Is Included

To test this idea in practice, this repository includes:

1. **AgenticBrowser** — An Electron split-pane browser with a web view on the left and an OpenCode-powered agent chat on the right. Each tab can connect an in-page MCP server and send context or prompt drafts directly to the chat.
2. **`agentic-browser-bridge`** — A small TypeScript library (`packages/agentic-browser-bridge`) that adapts `window.agenticMcp` into a standard `@modelcontextprotocol/sdk` `Transport` plus typed helpers for UI-to-chat actions.
3. **Two independent demo apps (`examples/`)**:
   - **Wayfarer** (`examples/wayfarer`): a trip planner with login-gated MCP tools, an interactive Lisbon map, time-conflict checks, a pre-trip prep list, and in-app confirmation dialogs when the agent tries to change a booked reservation.
   - **Ledger** (`examples/ledger`): a monthly budget tracker with category limits and a spending chart. It knows nothing about Wayfarer, but when both are open in two tabs, the agent can move trip costs into Ledger, spot when the budget is exceeded, and adjust flexible activities in Wayfarer to fix it.

## Further Reading

- [Why a Shared Frontend & Container](./docs/vision.md) — The reasoning behind combining human and agent frontends, and what the OS equivalent looks like for native apps.
- [Interaction Patterns](./docs/ux-patterns.md) — Dynamic tools, UI-only sensitive inputs, human-only confirmations, live updates, and cross-app workflows.
- [Comparison with WebMCP and MCP Apps](./docs/comparison.md) — How this relates to WebMCP and MCP Apps, and what is still missing for a full two-way experience.
- [Building a New Example App](./docs/building-an-example.md) — How to structure a new app with a shared `core/`, `ui/`, and `mcp/` and add it to `examples/`.
- [Technical Architecture](./docs/architecture.md) — How Electron IPC, `PageMcpBridge`, OpenCode, and `agentic-browser-bridge` are wired together.

---

## Running the Proof of Concept

> This is a proof of concept built to test the interaction model, not a full replacement for your daily browser.

### Prerequisites

- **Node.js** 20+ and **pnpm**
- **OpenCode CLI** installed globally and configured with at least one provider:
  ```bash
  npm install -g opencode-ai
  ```

### Start AgenticBrowser

```bash
npm install
npm run dev
```

Or build and run without the Vite dev server:

```bash
npm start
```

### Start the Demo Apps (Wayfarer & Ledger)

```bash
npm run setup:examples
npm run dev:examples
```

Then open both URLs inside AgenticBrowser:
- **Wayfarer**: `http://localhost:5174`
- **Ledger**: `http://localhost:5175`

## Contributing New Examples

Wayfarer and Ledger are just two starting examples. If you want to explore how this dual-frontend model works in other domains — such as booking and map search, spreadsheets, slide editors, project boards, or anything else — you are welcome to build a new example app and add it to `examples/`.

See [Building a New Example App](./docs/building-an-example.md) for a simple guide on structuring `core/`, `ui/`, and `mcp/` with `agentic-browser-bridge`.

## License

[MIT](./LICENSE)
