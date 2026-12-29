import { MigrationInterface, QueryRunner } from 'typeorm';

// Not CONCURRENTLY: migrations run in a transaction, and these tables are small.
const INDEXES: readonly (readonly [
  name: string,
  table: string,
  columns: string,
])[] = [
  [
    'IDX_notification_role_created',
    'notification',
    '"recipient_role", "created_at"',
  ],
  [
    'IDX_notification_user_created',
    'notification',
    '"recipient_user_id", "created_at"',
  ],
  ['IDX_activity_log_job', 'activity_log', '"job_id"'],
  [
    'IDX_inspection_summary_item_round',
    'inspection_summary_item',
    '"round_id"',
  ],
  ['IDX_house_plans_job', 'house_plans', '"job_id"'],
  ['IDX_repair_record_defect', 'repair_record', '"defect_id"'],
  ['IDX_daily_report_round', 'daily_report', '"round_id"'],
  ['IDX_daily_work_item_report', 'daily_work_item', '"daily_report_id"'],
  ['IDX_daily_personnel_report', 'daily_personnel', '"daily_report_id"'],
  ['IDX_daily_issue_report', 'daily_issue', '"daily_report_id"'],
  ['IDX_accident_report_report', 'accident_report', '"daily_report_id"'],
  ['IDX_daily_machine_report', 'daily_machine', '"daily_report_id"'],
  ['IDX_daily_report_image_report', 'daily_report_image', '"daily_report_id"'],
];

export class AddReadPathIndexes1764576005000 implements MigrationInterface {
  name = 'AddReadPathIndexes1764576005000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [name, table, columns] of INDEXES) {
      await queryRunner.query(
        `CREATE INDEX IF NOT EXISTS "${name}" ON "${table}" (${columns})`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const [name] of INDEXES) {
      await queryRunner.query(`DROP INDEX IF EXISTS "${name}"`);
    }
  }
}
