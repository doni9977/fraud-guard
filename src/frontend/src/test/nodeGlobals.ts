import { transferableAbortController } from 'node:util';

// Newer Node versions and jsdom define the same globals, and the wrong one wins in two cases:
// - Node 25+ has its own localStorage, which is unusable without a file and hides the one of jsdom;
// - the fetch of Node accepts only its own AbortSignal, but jsdom replaces AbortController.
const { jsdom } = globalThis as unknown as { jsdom?: { window: Window } };
if (jsdom) {
  Object.defineProperty(globalThis, 'localStorage', {
    value: jsdom.window.localStorage,
    configurable: true,
  });
  globalThis.AbortController = transferableAbortController().constructor as typeof AbortController;
}
