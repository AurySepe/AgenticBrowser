# Technical Architecture

This document explains how **AgenticBrowser** and **`agentic-browser-bridge`** connect browser tabs to an external OpenCode agent host.

---

## 1. Components

1. **`electron/tabPreload.ts`**
   - Runs in the sandboxed preload of each browser tab (`contextIsolation: true`, `sandbox: true`).
   - Exposes `window.agenticMcp` with:
     - `connect({ name }, onMessage)` → returns `{ send, disconnect }` (guarded by an incremental `connectionId` so React `<StrictMode>` double-mounts never unregister newer connections).
     - `attachResource(resource)`
     - `draftPrompt(payload)`
     - `sendPrompt(payload)` (requires per-origin user approval in the sidebar).

2. **`packages/agentic-browser-bridge`**
   - Zero-runtime-dependency TypeScript package providing:
     - `AgenticBrowserTransport`: implements the official `@modelcontextprotocol/sdk` `Transport` interface over `window.agenticMcp.connect(...)`.
     - Typed helpers (`isAgenticBrowser`, `attachResource`, `draftPrompt`, `sendPrompt`) that safely no-op outside AgenticBrowser.

3. **`electron/pageMcpBridge.ts`**
   - Maps each tab's IPC channel to a local Streamable HTTP / SSE endpoint (`http://127.0.0.1:<port>/mcp/<tabId>`).
   - Registers/unregisters each active tab as a remote MCP server in OpenCode (`mcp.add` + `mcp.connect`), supports per-tab ON/OFF toggles, and refreshes OpenCode cleanly when `notifications/tools/list_changed` arrives without interrupting in-flight tool calls.

4. **`electron/opencodeService.ts` & `src/sidebar/`**
   - Spawns an embedded `opencode` server (`@opencode-ai/sdk/v2`), streams SSE events, manages projects/sessions, and renders the responsive React agent sidebar (`Composer` with grouped `@` resources/files/agents, `ModelPicker`, `McpStatusPicker`, and `Streamdown` markdown).

---

## 2. Why HTTP on `localhost`?

`PageMcpBridge` exposes a local HTTP/SSE endpoint solely because **OpenCode** runs as a separate process and connects to MCP servers via `stdio` or `remote` HTTP. In a tightly coupled host where the `McpClient` runs directly in the browser's main process, Electron IPC / `MessagePort` can connect directly without HTTP.
