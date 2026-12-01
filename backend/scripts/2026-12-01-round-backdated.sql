ALTER TABLE inspection_round ADD COLUMN IF NOT EXISTS is_backdated boolean NOT NULL DEFAULT false;
