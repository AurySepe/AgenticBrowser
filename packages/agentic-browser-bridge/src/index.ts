export {
  getAgenticMcp,
  isAgenticBrowser,
  attachResource,
  draftPrompt,
  sendPrompt,
} from './bridge.js';

export {
  AgenticBrowserTransport,
  type AgenticBrowserTransportOptions,
} from './transport.js';

export type {
  PageResourcePayload,
  PagePromptPayload,
  AgenticMcpConnection,
  AgenticMcpGlobal,
} from './types.js';
