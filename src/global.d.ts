import type { BrowserAPI, OpenCodeAPI } from '../electron/types';

declare global {
  interface Window {
    browserAPI: BrowserAPI;
    opencodeAPI: OpenCodeAPI;
  }
}

export {};
