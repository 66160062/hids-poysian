-- Consolidated, transaction-safe, idempotent production recovery script
-- Aligned with TypeORM migrations:
--   1) 1764576000000-AddFeedbackBatch202612Schema
--   2) 1764576001000-AddForeignKeyIndexes
--
-- Safe to run once or repeatedly in Supabase SQL Editor (including pooler port 6543).
-- Subsequent deploys with TypeORM migrationsRun=true will remain idempotent.

BEGIN;

-- 1. inspection_job.customer_share_code + unique index
ALTER TABLE "inspection_job"
  ADD COLUMN IF NOT EXISTS "customer_share_code" varchar(16) NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_inspection_job_customer_share_code"
  ON "inspection_job" ("customer_share_code");

-- 2. house_type.plan_layout + condo/apartment backfill
ALTER TABLE "house_type"
  ADD COLUMN IF NOT EXISTS "plan_layout" varchar(10) NOT NULL DEFAULT 'FLOORS';

UPDATE "house_type"
  SET "plan_layout" = 'UNIT'
  WHERE btrim("name") IN ('คอนโดมิเนียม', 'อพาร์ทเม้นท์')
    AND "plan_layout" <> 'UNIT';

-- 3 & 4. house_plans.section + house_plans.section_label
ALTER TABLE "house_plans"
  ADD COLUMN IF NOT EXISTS "section" varchar(20) NOT NULL DEFAULT 'MAIN';

ALTER TABLE "house_plans"
  ADD COLUMN IF NOT EXISTS "section_label" varchar(100) NULL;

-- 5. inspection_round.is_backdated
ALTER TABLE "inspection_round"
  ADD COLUMN IF NOT EXISTS "is_backdated" boolean NOT NULL DEFAULT false;

-- 6. Foreign-key indexes (non-concurrent for transaction & pooler compatibility)
CREATE INDEX IF NOT EXISTS "IDX_aaa0f8e16c5233d9f079ca70e1"
  ON "defect" ("round_id", "room_id", "floor_id");

CREATE INDEX IF NOT EXISTS "IDX_3292393517fe17a7c58068c68c"
  ON "inspection_round" ("job_id");

CREATE INDEX IF NOT EXISTS "IDX_c3263cc4234ec10f4ee993bfec"
  ON "inspection_team_member" ("round_id");

CREATE INDEX IF NOT EXISTS "IDX_c2c39bb95a5fa9879a57aad32f"
  ON "inspection_team_member" ("inspector_id");

CREATE INDEX IF NOT EXISTS "IDX_c1f7ae35acae890ccd110a5352"
  ON "inspection_team_member" ("team_id");

CREATE INDEX IF NOT EXISTS "IDX_e2262a906a37770a56a1a7168d"
  ON "assignment" ("job_id");

CREATE INDEX IF NOT EXISTS "IDX_d5ec950c6a69ce9fefdc0b15d2"
  ON "assignment" ("inspector_id");

CREATE INDEX IF NOT EXISTS "IDX_5191e656779b9097c887024b19"
  ON "assignment" ("round_id");

CREATE INDEX IF NOT EXISTS "IDX_155dbc144ff2bd4713fdf1f6c7"
  ON "user" ("team_id");

COMMIT;
