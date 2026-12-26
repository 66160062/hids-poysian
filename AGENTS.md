# Agent and team rules

These rules apply to everyone who changes this repo: people and coding agents.

## Set up once

Run `npm install` at the repo root.
That installs the pre-commit hook (`.husky/pre-commit`).
`backend/` and `Frontend/` still install separately.

## Rules and what enforces them

Each rule is paired with what enforces it.
When you get corrected, fix the mistake and add a row.
If a row already existed and nothing enforced it, that is a repeat: enforce it in the same change.
Delete a row once its mistake can no longer happen.

| Rule | Enforced by | Evidence |
| --- | --- | --- |
| Add no new ESLint errors. Existing backend errors are frozen. | Ratchet: `backend/eslint-suppressions.json`. `npm run lint` in `.husky/pre-commit` (staged files) and `.github/workflows/ci.yml`. | 290 backend errors in 51 files when the ratchet started (dbef53c). |
| Backend specs type-check, not only pass. | `npm run typecheck` (`tsc --noEmit`) in the hook and CI. ts-jest does not type-check across files. | caca3d6: five specs imported `JwtService` twice, and `tsc` failed on `main` while jest passed. |
| Never pass `i18n.global.locale` where a string is expected. It is a `Ref` because vue-i18n runs with `legacy: false`. Use `currentLocale()` from `Frontend/src/composables/useLocalizedField.ts`, or `locale.value` from `useI18n()`. | `no-restricted-syntax` in `Frontend/eslint.config.js`. | 2bb2ed9: the defect lists threw `locale.startsWith is not a function`. |
| A change to an entity's schema ships with a migration in `backend/src/database/migrations/`. Every environment runs with `synchronize` off. | `scripts/check-entity-migrations.mjs`, run by the `schema` job in CI. `backend/test/migrations.e2e-spec.ts` builds an empty database from the migrations and compares it with the entities. | #180 fixed Postgres 42703 "column does not exist". 2bbb708 added `isBackdated` with only an SQL script. |
| Every environment variable the backend reads is in `ENV_RULES` (`backend/src/config/env.validation.ts`) and `backend/.env.example`. | `env.validation.spec.ts` compares both lists with the source. | The README listed `SMTP_SECURE`, which nothing read, and left out `LINK_BASE_URL` and `FRONTEND_URL`. |
| Every UI string exists in `Frontend/src/i18n/th-TH/` and `Frontend/src/i18n/en-US/`. | `th-TH/index.ts` ends with `satisfies MessageSchema`, so `vue-tsc` fails on a missing Thai key. `vue-tsc` runs in the hook and CI. | |
| Only error and warning toasts render. Show success inline. | `Frontend/src/boot/notify.ts` passes only `type` or `color` `negative` and `warning` (`Frontend/src/utils/notifyFilter.ts`). | 3cdc648: with every toast muted, about 25 failed saves, deletes, and approvals were invisible. |
| Let database errors reach the global filter. Do not catch `QueryFailedError` or `EntityNotFoundError` to return 500. | `TypeOrmExceptionFilter` in `backend/src/main.ts` maps them to 404, 400, and 409. | 43600fb: before the filter, every not-found and every bad id returned 500. |
| Push every commit before the PR merges. Start new work from a fresh `origin/main`. | Judgment call: no mechanical check. Check the PR's commit list before you merge. | #179 merged without two pushed-later commits. They had to be redone in #181. |

## Maintain the lint ratchet

After you fix old errors, run `npm run lint:prune` in `backend/`.
Never add entries to `backend/eslint-suppressions.json` by hand.
Use `npm run lint:fix` for auto-fixes. `npm run lint` never rewrites files.

## Branch and PR flow

1. Branch from `main`. Name the branch `feat/…`, `fix/…`, or `chore/…`.
2. Open the PR into `main`.
3. Wait for the `CI` workflow to pass before you merge.

Do not skip the hook with `--no-verify`. CI runs the same checks.
