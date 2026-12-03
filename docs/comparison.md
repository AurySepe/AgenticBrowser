# Comparison with WebMCP and MCP Apps

Two existing initiatives — **WebMCP** and **MCP Apps** — also explore bringing visual interfaces and AI agents closer together. Both move in an interesting direction, but each comes with structural limits that prevent the kind of unified, synergistic experience AgenticBrowser is aiming for.

## WebMCP

### What it does
WebMCP (W3C WebML CG) proposes a browser API (`navigator.modelContext` / `document.modelContext`) that lets web pages expose JavaScript tools directly to a browser agent, mainly as a cleaner and more reliable alternative to DOM scraping and browser automation.

### Why it is incomplete
- **It reinvents a standard that already exists**: MCP is already designed for exposing tools, dynamic resources, templates, and live change notifications, and it is more complete than a minimal JS tool API. Instead of inventing a separate browser-only protocol, a web app can just run standard MCP over a browser transport.
- **It is mostly one-directional (`Agent → Page`)**: WebMCP focuses on letting an agent invoke actions on a page, not on a two-way workflow where the human and the agent collaborate continuously. It does not cover direct `UI → Chat` interactions (such as attaching a specific on-screen item as structured context, drafting a prompt from a button, or triggering an agent workflow from the UI) or a shared split-pane workspace where both frontends stay in sync.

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
