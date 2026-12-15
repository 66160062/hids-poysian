// Fails when a branch changes the database schema in a TypeORM entity without adding a migration.
// Production runs with synchronize off, so an entity column with no migration ships as
// "column does not exist" (Postgres 42703) — see PR #180.
//
// Usage: node scripts/check-entity-migrations.mjs [base-ref]   (default: origin/main)
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ENTITY_FILE = /^backend\/src\/.+\.entity\.ts$/;
const MIGRATION_FILE = /^backend\/src\/database\/migrations\/(?!.*\.spec\.ts$).+\.ts$/;
// Decorators that change tables or columns. @RelationId and plain code changes do not.
const SCHEMA_DECORATOR =
  /@(Entity|Column|PrimaryColumn|PrimaryGeneratedColumn|CreateDateColumn|UpdateDateColumn|DeleteDateColumn|VersionColumn|ManyToOne|OneToOne|ManyToMany|JoinColumn|JoinTable|Index|Unique|Check)\b/;

/**
 * @param {{ status: string, path: string }[]} changes  name-status entries of the branch diff
 * @param {(path: string) => string} patchOf  unified diff (-U0) of one file
 * @returns {string[]} entity files whose schema changed with no migration on the branch
 */
export function unmigratedEntities(changes, patchOf) {
  const hasMigration = changes.some((c) => c.status !== 'D' && MIGRATION_FILE.test(c.path));
  if (hasMigration) return [];
  return changes
    .filter((c) => ENTITY_FILE.test(c.path) && c.status !== 'D')
    .filter((c) => {
      if (c.status === 'A') return true;
      return patchOf(c.path)
        .split('\n')
        .some((line) => /^[+-](?![+-])/.test(line) && SCHEMA_DECORATOR.test(line));
    })
    .map((c) => c.path);
}

function main() {
  const base = process.argv[2] ?? 'origin/main';
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
  const range = `${base}...HEAD`;
  const changes = git('diff', '--name-status', '--no-renames', range)
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [status, path] = line.split('\t');
      return { status: status[0], path };
    });
  const offenders = unmigratedEntities(changes, (path) => git('diff', '-U0', range, '--', path));
  if (offenders.length) {
    console.error(
      `Schema change without a migration (production has synchronize off):\n${offenders
        .map((p) => `  - ${p}`)
        .join('\n')}\n` +
        'Add a migration under backend/src/database/migrations (see the existing ones for the idempotent pattern).',
    );
    process.exit(1);
  }
  console.log(`check-entity-migrations: ok (${range})`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main();
