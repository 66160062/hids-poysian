type Check = (value: string) => string | null;

interface Rule {
  required?: 'always' | 'production';
  check?: Check;
}

const port: Check = (value) =>
  /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 65535
    ? null
    : 'must be a port number';

const boolean: Check = (value) =>
  /^(true|false)$/i.test(value.trim()) ? null : 'must be true or false';

const url: Check = (value) =>
  /^https?:\/\//.test(value) && URL.canParse(value)
    ? null
    : 'must be an http(s) URL';

/** Every variable the backend reads. `.env.example` documents the same names. */
export const ENV_RULES: Record<string, Rule> = {
  NODE_ENV: {},
  PORT: { check: port },

  DB_HOST: { required: 'always' },
  DB_PORT: { check: port },
  DB_USERNAME: { required: 'always' },
  DB_PASSWORD: {},
  DB_DATABASE: { required: 'always' },
  DB_SSL: { check: boolean },
  DB_SYNCHRONIZE: { check: boolean },
  DB_MIGRATIONS_RUN: { check: boolean },

  JWT_SECRET: { required: 'always' },

  SUPABASE_URL: { required: 'always', check: url },
  SUPABASE_SERVICE_ROLE_KEY: { required: 'always' },
  STORAGE_DRIVER: {},
  LOCAL_PUBLIC_URL: { check: url },

  // Without these two, reports render from localhost and customers get links to localhost.
  FRONTEND_URL: { required: 'production', check: url },
  LINK_BASE_URL: { required: 'production', check: url },

  SMTP_HOST: {},
  SMTP_PORT: { check: port },
  SMTP_USER: {},
  SMTP_PASS: {},
  MAIL_DRY_RUN: { check: boolean },

  AI_SUMMARY_PROVIDER: {},
  GROQ_API_KEY: {},
  GROQ_MODEL: {},
  GEMINI_API_KEY: {},
  GEMINI_MODEL: {},
  ANTHROPIC_API_KEY: {},
  ANTHROPIC_MODEL: {},
  OLLAMA_BASE_URL: { check: url },
  OLLAMA_MODEL: {},

  DISABLE_REPORT_SWEEP: { check: boolean },

  // Only for `npm run admin:create`.
  ADMIN_PASSWORD: {},

  // Render sets this one.
  RENDER_GIT_COMMIT: {},
};

/** Stops the boot with one message that lists every missing or malformed variable, never its value. */
export const validateEnv = (
  env: Record<string, unknown>,
): Record<string, unknown> => {
  const isProduction = env.NODE_ENV === 'production';
  const problems = Object.entries(ENV_RULES).flatMap(
    ([name, { required, check }]) => {
      const value = env[name];
      if (typeof value !== 'string' || value === '') {
        const isRequired =
          required === 'always' || (required === 'production' && isProduction);
        return isRequired ? [`${name} is not set`] : [];
      }
      const problem = check?.(value);
      return problem ? [`${name} ${problem}`] : [];
    },
  );
  if (problems.length > 0) {
    throw new Error(
      `Invalid environment (see backend/.env.example):\n${problems.map((problem) => `  - ${problem}`).join('\n')}`,
    );
  }
  return env;
};
