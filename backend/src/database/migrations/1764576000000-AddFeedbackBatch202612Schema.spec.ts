import { QueryRunner } from 'typeorm';
import { AddFeedbackBatch202612Schema1764576000000 } from './1764576000000-AddFeedbackBatch202612Schema';

const createMockQueryRunner = () => {
  const query = jest.fn<Promise<undefined>, [string]>(() =>
    Promise.resolve(undefined),
  );
  const queryRunner = { query } as unknown as QueryRunner;
  return { queryRunner, query };
};

const normalizeSql = (sql: string): string => sql.replace(/\s+/g, ' ').trim();

describe('AddFeedbackBatch202612Schema1764576000000', () => {
  const migration = new AddFeedbackBatch202612Schema1764576000000();

  it('has the expected TypeORM migration name', () => {
    expect(migration.name).toBe('AddFeedbackBatch202612Schema1764576000000');
  });

  describe('up()', () => {
    it('runs idempotent DDL for all 5 PR #179 columns, unique index, and condo/apartment backfill', async () => {
      const { queryRunner, query } = createMockQueryRunner();

      await migration.up(queryRunner);

      const statements = query.mock.calls.map(([sql]) => normalizeSql(sql));

      // 1. inspection_job.customer_share_code + unique index
      const shareCodeColIdx = statements.findIndex((s) =>
        /ALTER TABLE "?inspection_job"? ADD COLUMN IF NOT EXISTS "?customer_share_code"? varchar\(16\)/i.test(
          s,
        ),
      );
      const shareCodeUniqueIdx = statements.findIndex((s) =>
        /CREATE UNIQUE INDEX IF NOT EXISTS "?uq_inspection_job_customer_share_code"? ON "?inspection_job"?\s*\("?customer_share_code"?\)/i.test(
          s,
        ),
      );
      expect(shareCodeColIdx).toBeGreaterThanOrEqual(0);
      expect(shareCodeUniqueIdx).toBeGreaterThan(shareCodeColIdx);

      // 2. house_type.plan_layout + condo/apartment backfill
      const planLayoutColIdx = statements.findIndex((s) =>
        /ALTER TABLE "?house_type"? ADD COLUMN IF NOT EXISTS "?plan_layout"? varchar\(10\) NOT NULL DEFAULT 'FLOORS'/i.test(
          s,
        ),
      );
      const planLayoutBackfillIdx = statements.findIndex((s) =>
        /UPDATE "?house_type"? SET "?plan_layout"? = 'UNIT' WHERE btrim\("?name"?\) IN \('คอนโดมิเนียม', 'อพาร์ทเม้นท์'\) AND "?plan_layout"? <> 'UNIT'/i.test(
          s,
        ),
      );
      expect(planLayoutColIdx).toBeGreaterThanOrEqual(0);
      expect(planLayoutBackfillIdx).toBeGreaterThan(planLayoutColIdx);

      // 3. house_plans.section
      expect(
        statements.some((s) =>
          /ALTER TABLE "?house_plans"? ADD COLUMN IF NOT EXISTS "?section"? varchar\(20\) NOT NULL DEFAULT 'MAIN'/i.test(
            s,
          ),
        ),
      ).toBe(true);

      // 4. house_plans.section_label
      expect(
        statements.some((s) =>
          /ALTER TABLE "?house_plans"? ADD COLUMN IF NOT EXISTS "?section_label"? varchar\(100\)/i.test(
            s,
          ),
        ),
      ).toBe(true);

      // 5. inspection_round.is_backdated
      expect(
        statements.some((s) =>
          /ALTER TABLE "?inspection_round"? ADD COLUMN IF NOT EXISTS "?is_backdated"? boolean NOT NULL DEFAULT false/i.test(
            s,
          ),
        ),
      ).toBe(true);

      expect(statements).toHaveLength(7);
    });
  });

  describe('down()', () => {
    it('reverts the unique index and all 5 columns cleanly with IF EXISTS', async () => {
      const { queryRunner, query } = createMockQueryRunner();

      await migration.down(queryRunner);

      const statements = query.mock.calls.map(([sql]) => normalizeSql(sql));

      const dropIdxPos = statements.findIndex((s) =>
        /DROP INDEX IF EXISTS "?uq_inspection_job_customer_share_code"?/i.test(
          s,
        ),
      );
      const dropShareCodePos = statements.findIndex((s) =>
        /ALTER TABLE "?inspection_job"? DROP COLUMN IF EXISTS "?customer_share_code"?/i.test(
          s,
        ),
      );
      expect(dropIdxPos).toBeGreaterThanOrEqual(0);
      expect(dropShareCodePos).toBeGreaterThan(dropIdxPos);

      expect(
        statements.some((s) =>
          /ALTER TABLE "?house_type"? DROP COLUMN IF EXISTS "?plan_layout"?/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /ALTER TABLE "?house_plans"? DROP COLUMN IF EXISTS "?section"?/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /ALTER TABLE "?house_plans"? DROP COLUMN IF EXISTS "?section_label"?/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /ALTER TABLE "?inspection_round"? DROP COLUMN IF EXISTS "?is_backdated"?/i.test(
            s,
          ),
        ),
      ).toBe(true);

      expect(statements).toHaveLength(6);
    });
  });
});
