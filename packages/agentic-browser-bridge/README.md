# agentic-browser-bridge

Minimal TypeScript bridge and official `@modelcontextprotocol/sdk` `Transport` for web apps running inside **AgenticBrowser**.

## Usage

```ts
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  AgenticBrowserTransport,
  isAgenticBrowser,
  attachResource,
  draftPrompt,
  sendPrompt,
} from 'agentic-browser-bridge';

const server = new McpServer({
  name: 'my-web-app',
  version: '1.0.0',
});

server.registerTool(
  'ping',
  { description: 'Ping the web app', inputSchema: { message: z.string().optional() } },
  async ({ message }) => ({
    content: [{ type: 'text', text: `pong: ${message ?? 'ok'}` }],
  })
);

if (isAgenticBrowser()) {
  await server.connect(new AgenticBrowserTransport({ name: 'my-web-app' }));
}
```
