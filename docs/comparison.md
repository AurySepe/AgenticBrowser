# Comparison with WebMCP and MCP Apps

Two existing initiatives — **WebMCP** and **MCP Apps** — also explore bringing visual interfaces and AI agents closer together. Both move in an interesting direction, but each comes with structural limits that prevent the kind of unified, synergistic experience AgenticBrowser is aiming for.

## WebMCP

### What it does
WebMCP (W3C WebML CG) proposes a browser API (`navigator.modelContext` / `document.modelContext`) that lets web pages expose JavaScript tools directly to a browser agent, reusing the page's live state and authenticated session instead of relying on DOM scraping.

### What feels missing
WebMCP is a very strong idea and moves in the same direction as AgenticBrowser, validating the value of exposing agent capabilities directly from the web frontend. Two choices, however, leave the experience incomplete:

- **A lighter, separate spec instead of full MCP**: Rather than letting pages run a standard MCP server over a browser transport, WebMCP defines a smaller, browser-specific tool-only API. That leaves out standard MCP primitives like dynamic `Resources` and `ResourceTemplate`s, and splits the ecosystem when `@modelcontextprotocol/sdk` already works well and is more complete.
- **No `UI → Chat` bridge**: WebMCP focuses on `Agent → Page` (`registerTool` / `provideContext`), but does not define how the visual UI talks back to the agent chat—such as attaching an on-screen item as structured context (`attachResource`), pre-filling a prompt (`draftPrompt`), or triggering an agent workflow from a button (`sendPrompt`). Without that return path, human and agent still cannot collaborate smoothly in both directions.

## MCP Apps (`SEP-1865`)

### What it does
MCP Apps extends MCP so that an MCP server can return small interactive UI widgets (rendered inside sandboxed iframes) directly inside a chat conversation.

### Why it is incomplete
- **It mixes UI rendering with the MCP server**: An MCP server should expose tools and resources, not be responsible for building and serving visual interfaces. Mixing the two complicates development for no real benefit.
- **It puts the chat at the center and weakens the UI**: Trying to fit miniature, ephemeral widgets inside chat bubbles does not scale to full, rich applications (maps, dashboards, multi-view workspaces, or cross-app workflows). Instead of leveraging the mature web stack and the real web app that already exists, it produces a weaker, far less customizable version of the UI locked inside a chat thread.

## How AgenticBrowser Differs

AgenticBrowser keeps concerns clean and builds on what already works:

- **Standard web apps stay standard web apps**: You build your GUI normally with whatever web stack you already use, with full layout, routing, state, and customizability.
- **Standard MCP stays standard MCP**: The frontend exposes tools and dynamic resources using the regular `@modelcontextprotocol/sdk` over the browser bridge—no new protocol to learn and no UI code stuffed inside a backend MCP server.
- **Easy to add to well-structured apps**: If a frontend app already follows clean architecture—separating core business logic and state from the visual presentation layer—adding an MCP interface is straightforward. The MCP server simply calls the same core functions and reads/writes the same shared state that the GUI already uses.
- **Both frontends work side by side**: The browser hosts the full web app and the agent chat in the same window, allowing real two-way collaboration (`Agent → UI` via shared state and MCP, and `UI → Chat` via direct resource attachments and prompt helpers).
