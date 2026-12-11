import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import i18n from '../i18n';
import { clearSessionMessages } from '../lib/session';
import { resetAllStores } from '../lib/storage';
import { server } from './server';

window.scrollTo = () => undefined;

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(async () => {
  server.resetHandlers();
  resetAllStores();
  clearSessionMessages();
  localStorage.clear();
  await i18n.changeLanguage('en');
});
afterAll(() => server.close());
