import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unmigratedEntities } from './check-entity-migrations.mjs';

const ENTITY = 'backend/src/inspection-rounds/entities/inspection-round.entity.ts';
const patches = {
  addColumn: '@@ -1 +1,2 @@\n+  @Column({ type: \'boolean\', default: false })\n+  isBackdated!: boolean;',
  comment: '@@ -1 +1 @@\n-  // old note\n+  // new note',
  relationId: '@@ -1 +1,2 @@\n+  @RelationId((r: InspectionRound) => r.job)\n+  jobId!: number;',
};

test('flags an added column with no migration', () => {
  const out = unmigratedEntities([{ status: 'M', path: ENTITY }], () => patches.addColumn);
  assert.deepEqual(out, [ENTITY]);
});

test('passes when the branch adds a migration', () => {
  const out = unmigratedEntities(
    [
      { status: 'M', path: ENTITY },
      { status: 'A', path: 'backend/src/database/migrations/1765000000000-AddIsBackdated.ts' },
    ],
    () => patches.addColumn,
  );
  assert.deepEqual(out, []);
});

test('a migration spec alone does not count as a migration', () => {
  const out = unmigratedEntities(
    [
      { status: 'M', path: ENTITY },
      { status: 'A', path: 'backend/src/database/migrations/1765000000000-AddIsBackdated.spec.ts' },
    ],
    () => patches.addColumn,
  );
  assert.deepEqual(out, [ENTITY]);
});

test('ignores entity edits that do not touch the schema', () => {
  assert.deepEqual(unmigratedEntities([{ status: 'M', path: ENTITY }], () => patches.comment), []);
  assert.deepEqual(unmigratedEntities([{ status: 'M', path: ENTITY }], () => patches.relationId), []);
});

test('a new entity file always needs a migration', () => {
  const path = 'backend/src/foo/entities/foo.entity.ts';
  assert.deepEqual(unmigratedEntities([{ status: 'A', path }], () => ''), [path]);
});

test('deleting an entity file is not flagged here', () => {
  assert.deepEqual(unmigratedEntities([{ status: 'D', path: ENTITY }], () => ''), []);
});
