import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSummaryItemCustomValue1764576002000 implements MigrationInterface {
  public readonly name = 'AddSummaryItemCustomValue1764576002000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "inspection_summary_item" ADD COLUMN IF NOT EXISTS "custom_group" varchar(255) NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_summary_item" ADD COLUMN IF NOT EXISTS "custom_group_en" varchar(255) NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_summary_item" ADD COLUMN IF NOT EXISTS "custom_value" varchar(255) NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_summary_item" ADD COLUMN IF NOT EXISTS "custom_value_en" varchar(255) NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "inspection_summary_item" DROP COLUMN IF EXISTS "custom_value_en"`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_summary_item" DROP COLUMN IF EXISTS "custom_value"`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_summary_item" DROP COLUMN IF EXISTS "custom_group_en"`,
    );
    await queryRunner.query(
      `ALTER TABLE "inspection_summary_item" DROP COLUMN IF EXISTS "custom_group"`,
    );
  }
}
