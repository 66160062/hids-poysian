import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFeedbackBatch202612Schema1764576000000 implements MigrationInterface {
  public readonly name = 'AddFeedbackBatch202612Schema1764576000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. inspection_job.customer_share_code + unique index
    await queryRunner.query(
      `ALTER TABLE "inspection_job" ADD COLUMN IF NOT EXISTS "customer_share_code" varchar(16) NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "uq_inspection_job_customer_share_code" ON "inspection_job" ("customer_share_code")`,
    );

    // 2. house_type.plan_layout + condo/apartment backfill
    await queryRunner.query(
      `ALTER TABLE "house_type" ADD COLUMN IF NOT EXISTS "plan_layout" varchar(10) NOT NULL DEFAULT 'FLOORS'`,
    );
    await queryRunner.query(
      `UPDATE "house_type" SET "plan_layout" = 'UNIT' WHERE btrim("name") IN ('คอนโดมิเนียม', 'อพาร์ทเม้นท์') AND "plan_layout" <> 'UNIT'`,
    );

    // 3 & 4. house_plans.section + house_plans.section_label
    await queryRunner.query(
      `ALTER TABLE "house_plans" ADD COLUMN IF NOT EXISTS "section" varchar(20) NOT NULL DEFAULT 'MAIN'`,
    );
    await queryRunner.query(
      `ALTER TABLE "house_plans" ADD COLUMN IF NOT EXISTS "section_label" varchar(100) NULL`,
    );

    // 5. inspection_round.is_backdated
    await queryRunner.query(
      `ALTER TABLE "inspection_round" ADD COLUMN IF NOT EXISTS "is_backdated" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "inspection_round" DROP COLUMN IF EXISTS "is_backdated"`,
    );
    await queryRunner.query(
      `ALTER TABLE "house_plans" DROP COLUMN IF EXISTS "section_label"`,
    );
    await queryRunner.query(
      `ALTER TABLE "house_plans" DROP COLUMN IF EXISTS "section"`,
    );
    await queryRunner.query(
      `ALTER TABLE "house_type" DROP COLUMN IF EXISTS "plan_layout"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "uq_inspection_job_customer_share_code"`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_job" DROP COLUMN IF EXISTS "customer_share_code"`,
    );
  }
}
