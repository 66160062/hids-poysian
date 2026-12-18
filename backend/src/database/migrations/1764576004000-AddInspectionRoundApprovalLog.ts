import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInspectionRoundApprovalLog1764576004000 implements MigrationInterface {
  public readonly name = 'AddInspectionRoundApprovalLog1764576004000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "inspection_round_approval_log" (
        "log_id" SERIAL NOT NULL,
        "round_id" integer NOT NULL,
        "job_id" integer NOT NULL,
        "action" character varying(20) NOT NULL,
        "actor_user_id" integer,
        "actor_role" character varying(50),
        "actor_name" character varying(255),
        "reason" text,
        "previous_round_status" character varying(50) NOT NULL,
        "new_round_status" character varying(50) NOT NULL,
        "previous_job_status" character varying(50),
        "new_job_status" character varying(50),
        "previous_approved_at" TIMESTAMP,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_inspection_round_approval_log" PRIMARY KEY ("log_id"),
        CONSTRAINT "FK_inspection_round_approval_log_round" FOREIGN KEY ("round_id") REFERENCES "inspection_round"("round_id") ON DELETE CASCADE,
        CONSTRAINT "FK_inspection_round_approval_log_job" FOREIGN KEY ("job_id") REFERENCES "inspection_job"("job_id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_inspection_round_approval_log_round_id" ON "inspection_round_approval_log" ("round_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_inspection_round_approval_log_job_id" ON "inspection_round_approval_log" ("job_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_inspection_round_approval_log_job_id"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_inspection_round_approval_log_round_id"`,
    );
    await queryRunner.query(
      `DROP TABLE IF EXISTS "inspection_round_approval_log"`,
    );
  }
}
