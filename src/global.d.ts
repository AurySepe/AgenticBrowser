import type { BrowserAPI } from '../electron/types';

declare global {
  interface Window {
    browserAPI: BrowserAPI;
  }
}

export {};
