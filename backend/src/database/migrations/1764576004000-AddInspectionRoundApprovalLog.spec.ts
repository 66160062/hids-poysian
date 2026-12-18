import { QueryRunner } from 'typeorm';
import { AddInspectionRoundApprovalLog1764576004000 } from './1764576004000-AddInspectionRoundApprovalLog';

const createMockQueryRunner = () => {
  const query = jest.fn<Promise<undefined>, [string]>(() =>
    Promise.resolve(undefined),
  );
  const queryRunner = { query } as unknown as QueryRunner;
  return { queryRunner, query };
};

const normalizeSql = (sql: string): string => sql.replace(/\s+/g, ' ').trim();

describe('AddInspectionRoundApprovalLog1764576004000', () => {
  const migration = new AddInspectionRoundApprovalLog1764576004000();

  it('has the expected TypeORM migration name', () => {
    expect(migration.name).toBe('AddInspectionRoundApprovalLog1764576004000');
  });

  describe('up()', () => {
    it('creates inspection_round_approval_log table and indexes idempotently', async () => {
      const { queryRunner, query } = createMockQueryRunner();

      await migration.up(queryRunner);

      const statements = query.mock.calls.map(([sql]) => normalizeSql(sql));

      expect(
        statements.some((s) =>
          /CREATE TABLE IF NOT EXISTS "?inspection_round_approval_log"?/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /CREATE INDEX IF NOT EXISTS "?IDX_inspection_round_approval_log_round_id"?/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /CREATE INDEX IF NOT EXISTS "?IDX_inspection_round_approval_log_job_id"?/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(statements).toHaveLength(3);
    });
  });

  describe('down()', () => {
    it('drops indexes and table cleanly with IF EXISTS', async () => {
      const { queryRunner, query } = createMockQueryRunner();

      await migration.down(queryRunner);

      const statements = query.mock.calls.map(([sql]) => normalizeSql(sql));

      expect(
        statements.some((s) =>
          /DROP INDEX IF EXISTS "?IDX_inspection_round_approval_log_job_id"?/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /DROP INDEX IF EXISTS "?IDX_inspection_round_approval_log_round_id"?/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /DROP TABLE IF EXISTS "?inspection_round_approval_log"?/i.test(s),
        ),
      ).toBe(true);
      expect(statements).toHaveLength(3);
    });
  });
});
