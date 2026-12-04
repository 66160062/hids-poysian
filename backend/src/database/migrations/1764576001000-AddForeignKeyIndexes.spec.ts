import { QueryRunner } from 'typeorm';
import { AddForeignKeyIndexes1764576001000 } from './1764576001000-AddForeignKeyIndexes';

const createMockQueryRunner = () => {
  const query = jest.fn<Promise<undefined>, [string]>(() =>
    Promise.resolve(undefined),
  );
  const queryRunner = { query } as unknown as QueryRunner;
  return { queryRunner, query };
};

const normalizeSql = (sql: string): string => sql.replace(/\s+/g, ' ').trim();

const EXPECTED_INDEXES: ReadonlyArray<{
  name: string;
  table: string;
  columns: readonly string[];
}> = [
  {
    name: 'IDX_aaa0f8e16c5233d9f079ca70e1',
    table: 'defect',
    columns: ['round_id', 'room_id', 'floor_id'],
  },
  {
    name: 'IDX_3292393517fe17a7c58068c68c',
    table: 'inspection_round',
    columns: ['job_id'],
  },
  {
    name: 'IDX_c3263cc4234ec10f4ee993bfec',
    table: 'inspection_team_member',
    columns: ['round_id'],
  },
  {
    name: 'IDX_c2c39bb95a5fa9879a57aad32f',
    table: 'inspection_team_member',
    columns: ['inspector_id'],
  },
  {
    name: 'IDX_c1f7ae35acae890ccd110a5352',
    table: 'inspection_team_member',
    columns: ['team_id'],
  },
  {
    name: 'IDX_e2262a906a37770a56a1a7168d',
    table: 'assignment',
    columns: ['job_id'],
  },
  {
    name: 'IDX_d5ec950c6a69ce9fefdc0b15d2',
    table: 'assignment',
    columns: ['inspector_id'],
  },
  {
    name: 'IDX_5191e656779b9097c887024b19',
    table: 'assignment',
    columns: ['round_id'],
  },
  {
    name: 'IDX_155dbc144ff2bd4713fdf1f6c7',
    table: 'user',
    columns: ['team_id'],
  },
];

describe('AddForeignKeyIndexes1764576001000', () => {
  const migration = new AddForeignKeyIndexes1764576001000();

  it('has the expected TypeORM migration name', () => {
    expect(migration.name).toBe('AddForeignKeyIndexes1764576001000');
  });

  describe('up()', () => {
    it('creates all 9 FK indexes idempotently without CONCURRENTLY (transaction-safe for pooler port 6543)', async () => {
      const { queryRunner, query } = createMockQueryRunner();

      await migration.up(queryRunner);

      const statements = query.mock.calls.map(([sql]) => normalizeSql(sql));
      expect(statements).toHaveLength(EXPECTED_INDEXES.length);

      for (const stmt of statements) {
        expect(stmt).not.toMatch(/\bCONCURRENTLY\b/i);
      }

      for (const idx of EXPECTED_INDEXES) {
        const colsPattern = idx.columns
          .map((col) => `"?${col}"?`)
          .join(',\\s*');
        const regex = new RegExp(
          `^CREATE INDEX IF NOT EXISTS "?${idx.name}"? ON "?${idx.table}"? \\(${colsPattern}\\)$`,
          'i',
        );
        expect(statements.some((s) => regex.test(s))).toBe(true);
      }
    });
  });

  describe('down()', () => {
    it('drops all 9 FK indexes cleanly with DROP INDEX IF EXISTS', async () => {
      const { queryRunner, query } = createMockQueryRunner();

      await migration.down(queryRunner);

      const statements = query.mock.calls.map(([sql]) => normalizeSql(sql));
      expect(statements).toHaveLength(EXPECTED_INDEXES.length);

      for (const idx of EXPECTED_INDEXES) {
        const regex = new RegExp(`^DROP INDEX IF EXISTS "?${idx.name}"?$`, 'i');
        expect(statements.some((s) => regex.test(s))).toBe(true);
      }
    });
  });
});
