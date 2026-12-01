-- Task 5: short customer share link code (re-runnable)
ALTER TABLE inspection_job
  ADD COLUMN IF NOT EXISTS customer_share_code varchar(16) NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_inspection_job_customer_share_code
  ON inspection_job(customer_share_code);
