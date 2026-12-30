import { Stack, startStack } from './support/stack';

declare global {
  var e2eStack: Stack | undefined;
}

export default async function globalSetup(): Promise<void> {
  const stack = await startStack({ database: 'hids_e2e', port: 3100 });
  globalThis.e2eStack = stack;
  process.env.E2E_API_URL = stack.apiUrl;
  process.env.E2E_FAKES_URL = stack.fakesUrl;
}
