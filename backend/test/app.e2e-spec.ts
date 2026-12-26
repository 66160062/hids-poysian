import { spawnSync } from 'child_process';
import { tmpdir } from 'os';
import { resolve } from 'path';
import { call } from './support/api';

describe('AppController (e2e)', () => {
  it('/ (GET)', () => {
    return call('get', '/').expect(200).expect('Hello World!');
  });
});

describe('starting without configuration', () => {
  it('stops at once and names the variables to set', () => {
    const { status, stderr } = spawnSync(
      process.execPath,
      [resolve(__dirname, '../dist/main.js')],
      { env: {}, cwd: tmpdir(), encoding: 'utf8', timeout: 30_000 },
    );

    expect(status).toBe(1);
    expect(stderr).toContain('DB_HOST is not set');
    expect(stderr).toContain('JWT_SECRET is not set');
  });
});
