import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { startStack } from '../backend/test/support/stack';
import { API_PORT, APP_PORT, APP_URL } from './addresses.mjs';
import { serveFolder } from './static-server';

const APP_FOLDER = resolve(__dirname, '../Frontend/dist/spa');

export default async function globalSetup(): Promise<() => Promise<void>> {
  if (!existsSync(APP_FOLDER)) {
    throw new Error('Frontend/dist/spa is missing. Run "npm run build:e2e" first.');
  }
  const app = await serveFolder(APP_FOLDER, APP_PORT);
  const stack = await startStack({
    database: 'hids_browser',
    port: API_PORT,
    frontendUrl: APP_URL,
  });
  process.env.E2E_API_URL = stack.apiUrl;
  process.env.E2E_FAKES_URL = stack.fakesUrl;

  return async () => {
    await stack.stop();
    app.closeAllConnections();
    app.close();
  };
}
