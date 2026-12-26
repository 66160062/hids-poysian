import { ChildProcess, execFile, spawn } from 'child_process';
import { existsSync, mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { promisify } from 'util';
import {
  FakeServices,
  PRINT_STUB_PATH,
  startFakeServices,
} from './fake-services';
import {
  recreateDatabase,
  SUPER_ADMIN,
  testDatabase,
  TestDatabase,
} from './test-database';

const BACKEND = resolve(__dirname, '../..');
const SERVER_ENTRY = join(BACKEND, 'dist/main.js');
const START_TIMEOUT_MS = 60_000;
// Render kills a process that is still running this long after SIGTERM.
const STOP_TIMEOUT_MS = 30_000;
// Windows cannot deliver SIGTERM to another process, so there it arrives over IPC.
const SIGTERM_OVER_IPC = `data:text/javascript,process.on('message', () => process.emit('SIGTERM'))`;
const LOG_LINES_ON_FAILURE = 40;

export interface Stack {
  apiUrl: string;
  fakesUrl: string;
  database: TestDatabase;
  /** Sends SIGTERM and waits for the exit, like a deploy on Render does. */
  stopServer: () => Promise<void>;
  /** Starts the server again on the same database and fake services. */
  startServer: (extraEnv?: NodeJS.ProcessEnv) => Promise<void>;
  /** Runs a script of the backend with the environment of the server. */
  run: (
    script: string,
    args?: string[],
    extraEnv?: NodeJS.ProcessEnv,
  ) => Promise<void>;
  stop: () => Promise<void>;
}

export interface StackOptions {
  database: string;
  port: number;
  /** Where Puppeteer opens the print page. Defaults to a stub that is ready at once. */
  frontendUrl?: string;
}

// Only what Node and Chrome need to run. Real keys in the developer's shell never reach the server.
const systemEnv = (): NodeJS.ProcessEnv =>
  Object.fromEntries(
    [
      'PATH',
      'Path',
      'HOME',
      'USERPROFILE',
      'LOCALAPPDATA',
      'APPDATA',
      'SystemRoot',
      'TEMP',
      'TMP',
      'TMPDIR',
      'PUPPETEER_CACHE_DIR',
      'PUPPETEER_EXECUTABLE_PATH',
    ].flatMap((key) => (process.env[key] ? [[key, process.env[key]]] : [])),
  );

const serverEnv = (
  database: TestDatabase,
  fakes: FakeServices,
  options: StackOptions,
): NodeJS.ProcessEnv => ({
  ...systemEnv(),
  PORT: String(options.port),
  DB_HOST: database.host,
  DB_PORT: String(database.port),
  DB_USERNAME: database.username,
  DB_PASSWORD: database.password,
  DB_DATABASE: database.database,
  JWT_SECRET: 'e2e-only-secret',
  SUPABASE_URL: fakes.url,
  SUPABASE_SERVICE_ROLE_KEY: 'e2e-only-key',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: String(fakes.smtpPort),
  SMTP_USER: 'noreply@hids.test',
  SMTP_PASS: 'e2e-only-pass',
  FRONTEND_URL: options.frontendUrl ?? `${fakes.url}${PRINT_STUB_PATH}`,
  LINK_BASE_URL: options.frontendUrl ?? 'http://frontend.hids.test',
  // The release step has already run them.
  DB_MIGRATIONS_RUN: 'false',
  DISABLE_REPORT_SWEEP: 'true',
});

const isUp = (url: string): Promise<boolean> =>
  fetch(url).then(
    (response) => response.ok,
    () => false,
  );

const waitUntilUp = async (
  url: string,
  server: ChildProcess,
  log: string[],
): Promise<void> => {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline && server.exitCode === null) {
    if (await isUp(url)) return;
    await new Promise((done) => setTimeout(done, 200));
  }
  throw new Error(
    `Backend did not start (exit code ${server.exitCode}):\n${log.slice(-LOG_LINES_ON_FAILURE).join('')}`,
  );
};

const stopProcess = (server: ChildProcess): Promise<void> =>
  new Promise((done, fail) => {
    if (server.exitCode !== null || server.signalCode !== null) return done();
    const timer = setTimeout(() => {
      server.kill('SIGKILL');
      fail(new Error(`Backend still ran ${STOP_TIMEOUT_MS} ms after SIGTERM`));
    }, STOP_TIMEOUT_MS);
    server.once('exit', () => {
      clearTimeout(timer);
      done();
    });
    if (process.platform === 'win32') server.send('SIGTERM');
    else server.kill('SIGTERM');
  });

/** Runs the built backend like production does, against a new local database and fake services. */
export const startStack = async (options: StackOptions): Promise<Stack> => {
  if (!existsSync(SERVER_ENTRY)) {
    throw new Error('dist/main.js is missing. Run "npm run build" first.');
  }
  const apiUrl = `http://127.0.0.1:${options.port}`;
  if (await isUp(apiUrl)) {
    throw new Error(`Something is already listening on ${apiUrl}`);
  }
  const database = testDatabase(options.database);
  await recreateDatabase(database);
  const fakes = await startFakeServices();

  const env = serverEnv(database, fakes, options);
  // The app reads .env from its working directory, and backend/.env can hold live credentials.
  const cwd = mkdtempSync(join(tmpdir(), 'hids-e2e-'));
  // Asynchronous, because the fake services answer from this process.
  const run = async (
    script: string,
    args: string[] = [],
    extraEnv: NodeJS.ProcessEnv = {},
  ) => {
    await promisify(execFile)(
      process.execPath,
      [join(BACKEND, script), ...args],
      { env: { ...env, ...extraEnv }, cwd },
    );
  };
  // The release step, `npm run migration:run:prod`.
  await run('node_modules/typeorm/cli.js', [
    'migration:run',
    '-d',
    join(BACKEND, 'dist/database/data-source.js'),
  ]);
  // `npm run admin:create`. The API has no public sign-up.
  await run(
    'dist/cli/create-admin.js',
    [`--email=${SUPER_ADMIN.email}`, '--name=Super Admin'],
    { ADMIN_PASSWORD: SUPER_ADMIN.password },
  );

  const log: string[] = [];
  let server: ChildProcess | undefined;

  const startServer = async (extraEnv: NodeJS.ProcessEnv = {}) => {
    server = spawn(
      process.execPath,
      ['--import', SIGTERM_OVER_IPC, SERVER_ENTRY],
      {
        env: { ...env, ...extraEnv },
        cwd,
        stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      },
    );
    for (const stream of [server.stdout, server.stderr]) {
      stream?.on('data', (chunk: Buffer) => {
        log.push(chunk.toString());
        if (process.env.E2E_SERVER_LOG) process.stdout.write(chunk);
      });
    }
    await waitUntilUp(apiUrl, server, log);
  };
  const stopServer = async () => {
    if (server) await stopProcess(server);
  };
  const stop = async () => {
    try {
      await stopServer();
    } finally {
      await fakes.stop();
    }
  };

  try {
    await startServer();
  } catch (error) {
    await stop();
    throw error;
  }
  return {
    apiUrl,
    fakesUrl: fakes.url,
    database,
    startServer,
    stopServer,
    run,
    stop,
  };
};
