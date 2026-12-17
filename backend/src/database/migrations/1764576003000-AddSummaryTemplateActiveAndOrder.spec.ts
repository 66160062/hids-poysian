import { QueryRunner } from 'typeorm';
import { AddSummaryTemplateActiveAndOrder1764576003000 } from './1764576003000-AddSummaryTemplateActiveAndOrder';

const createMockQueryRunner = () => {
  const query = jest.fn<Promise<undefined>, [string]>(() =>
    Promise.resolve(undefined),
  );
  const queryRunner = { query } as unknown as QueryRunner;
  return { queryRunner, query };
};

const normalizeSql = (sql: string): string => sql.replace(/\s+/g, ' ').trim();

describe('AddSummaryTemplateActiveAndOrder1764576003000', () => {
  const migration = new AddSummaryTemplateActiveAndOrder1764576003000();

  it('has the expected TypeORM migration name', () => {
    expect(migration.name).toBe(
      'AddSummaryTemplateActiveAndOrder1764576003000',
    );
  });

  describe('up()', () => {
    it('adds idempotent is_active and sort_order columns to summary_template and summary_template_option', async () => {
      const { queryRunner, query } = createMockQueryRunner();

      await migration.up(queryRunner);

      const statements = query.mock.calls.map(([sql]) => normalizeSql(sql));

      expect(
        statements.some((s) =>
          /ALTER TABLE "?summary_template"? ADD COLUMN IF NOT EXISTS "?is_active"? boolean NOT NULL DEFAULT true/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /ALTER TABLE "?summary_template"? ADD COLUMN IF NOT EXISTS "?sort_order"? integer NOT NULL DEFAULT 0/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /ALTER TABLE "?summary_template_option"? ADD COLUMN IF NOT EXISTS "?is_active"? boolean NOT NULL DEFAULT true/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /ALTER TABLE "?summary_template_option"? ADD COLUMN IF NOT EXISTS "?sort_order"? integer NOT NULL DEFAULT 0/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(statements).toHaveLength(4);
    });
  });

  describe('down()', () => {
    it('drops all 4 columns cleanly with IF EXISTS', async () => {
      const { queryRunner, query } = createMockQueryRunner();

      await migration.down(queryRunner);

      const statements = query.mock.calls.map(([sql]) => normalizeSql(sql));

      expect(
        statements.some((s) =>
          /ALTER TABLE "?summary_template_option"? DROP COLUMN IF EXISTS "?sort_order"?/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /ALTER TABLE "?summary_template_option"? DROP COLUMN IF EXISTS "?is_active"?/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /ALTER TABLE "?summary_template"? DROP COLUMN IF EXISTS "?sort_order"?/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(
        statements.some((s) =>
          /ALTER TABLE "?summary_template"? DROP COLUMN IF EXISTS "?is_active"?/i.test(
            s,
          ),
        ),
      ).toBe(true);
      expect(statements).toHaveLength(4);
    });
  });
});
