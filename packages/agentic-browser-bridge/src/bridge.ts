import type {
  AgenticMcpGlobal,
  PagePromptPayload,
  PageResourcePayload,
} from './types.js';

/**
 * Returns the `window.agenticMcp` bridge if running inside AgenticBrowser, or `null` otherwise.
 */
export function getAgenticMcp(): AgenticMcpGlobal | null {
  if (typeof window === 'undefined') return null;
  return window.agenticMcp ?? null;
}

/**
 * Returns `true` when the page is running inside AgenticBrowser with MCP bridge support.
 */
export function isAgenticBrowser(): boolean {
  return getAgenticMcp() !== null;
}

/**
 * Attaches an inline resource to the active AgenticBrowser chat input.
 * Returns `false` if the bridge is unavailable.
 */
export function attachResource(resource: PageResourcePayload): boolean {
  const api = getAgenticMcp();
  if (!api) return false;
  api.attachResource(resource);
  return true;
}

/**
 * Populates the AgenticBrowser chat composer with a draft prompt (without sending).
 * Returns `false` if the bridge is unavailable.
 */
export function draftPrompt(payload: PagePromptPayload): boolean {
  const api = getAgenticMcp();
  if (!api) return false;
  api.draftPrompt(payload);
  return true;
}

/**
 * Sends a prompt from the page to AgenticBrowser chat (subject to origin approval).
 * Returns `false` if the bridge is unavailable.
 */
export function sendPrompt(payload: PagePromptPayload): boolean {
  const api = getAgenticMcp();
  if (!api) return false;
  api.sendPrompt(payload);
  return true;
}
