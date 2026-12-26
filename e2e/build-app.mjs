// Builds both apps for the browser tests. The API address is baked into the frontend bundle.
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { API_URL } from './addresses.mjs';

for (const [folder, env] of [
  ['backend', {}],
  ['Frontend', { VITE_API_URL: API_URL }],
]) {
  execSync('npm run build', {
    cwd: fileURLToPath(new URL(`../${folder}`, import.meta.url)),
    env: { ...process.env, ...env },
    stdio: 'inherit',
  });
}
