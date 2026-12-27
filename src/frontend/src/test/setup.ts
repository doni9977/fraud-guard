import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { dropSession } from '../api/client';
import i18n from '../i18n';
import { resetAllStores } from '../lib/storage';
import { server } from './server';

window.scrollTo = () => undefined;

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(async () => {
  server.resetHandlers();
  dropSession();
  resetAllStores();
  localStorage.clear();
  await i18n.changeLanguage('en');
});
afterAll(() => server.close());
