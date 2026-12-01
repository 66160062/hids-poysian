ALTER TABLE house_type ADD COLUMN IF NOT EXISTS plan_layout varchar(10) NOT NULL DEFAULT 'FLOORS';
UPDATE house_type SET plan_layout = 'UNIT' WHERE btrim(name) IN ('คอนโดมิเนียม', 'อพาร์ทเม้นท์');
ALTER TABLE house_plans ADD COLUMN IF NOT EXISTS section varchar(20) NOT NULL DEFAULT 'MAIN';
ALTER TABLE house_plans ADD COLUMN IF NOT EXISTS section_label varchar(100);
-- SELECT name, plan_layout FROM house_type;
