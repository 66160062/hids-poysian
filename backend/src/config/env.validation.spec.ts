import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { ENV_RULES, validateEnv } from './env.validation';

const complete = {
  DB_HOST: 'localhost',
  DB_USERNAME: 'hids',
  DB_DATABASE: 'hids',
  JWT_SECRET: 'secret',
  SUPABASE_URL: 'https://project.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'key',
};

describe('validateEnv', () => {
  it('accepts the required variables alone in development', () => {
    expect(validateEnv(complete)).toEqual(complete);
  });

  it('treats an empty optional variable as not set', () => {
    expect(() => validateEnv({ ...complete, DB_PORT: '' })).not.toThrow();
  });

  it('names every missing and malformed variable in one error', () => {
    expect(() =>
      validateEnv({
        ...complete,
        JWT_SECRET: undefined,
        DB_HOST: '',
        SMTP_PORT: 'smtp',
        DB_SSL: 'yes',
        SUPABASE_URL: 'project.supabase.co',
      }),
    ).toThrow(
      [
        '  - DB_HOST is not set',
        '  - DB_SSL must be true or false',
        '  - JWT_SECRET is not set',
        '  - SUPABASE_URL must be an http(s) URL',
        '  - SMTP_PORT must be a port number',
      ].join('\n'),
    );
  });

  it('does not print the value of a malformed variable', () => {
    expect(() =>
      validateEnv({ ...complete, SUPABASE_URL: 'pasted-secret' }),
    ).toThrow(expect.not.stringContaining('pasted-secret') as string);
  });

  it('requires the public URLs in production', () => {
    expect(() => validateEnv({ ...complete, NODE_ENV: 'production' })).toThrow(
      '  - FRONTEND_URL is not set\n  - LINK_BASE_URL is not set',
    );
  });
});

describe('the list of environment variables', () => {
  const backend = join(__dirname, '../..');

  const namesReadBySource = (): string[] => {
    const read =
      /(?:process\.env\.|(?:getEnv|\.get(?:OrThrow)?(?:<\w+>)?)\(\s*')([A-Z][A-Z0-9_]+)/g;
    const names = readdirSync(join(backend, 'src'), {
      recursive: true,
      encoding: 'utf8',
    })
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.spec.ts'))
      .flatMap((file) => [
        ...readFileSync(join(backend, 'src', file), 'utf8').matchAll(read),
      ])
      .map(([, name]) => name);
    return [...new Set(names)].sort();
  };

  it('matches what the source reads', () => {
    expect(Object.keys(ENV_RULES).sort()).toEqual(namesReadBySource());
  });

  it('matches .env.example', () => {
    const example = readFileSync(join(backend, '.env.example'), 'utf8');
    const documented = [...example.matchAll(/^#? ?([A-Z][A-Z0-9_]+)=/gm)].map(
      ([, name]) => name,
    );

    expect(documented.sort()).toEqual(Object.keys(ENV_RULES).sort());
  });
});
