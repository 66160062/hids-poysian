import { MigrationInterface, QueryRunner } from 'typeorm';

// The schema as it was before the first tracked migration (1764576000000), when TypeORM
// `synchronize` still created the tables. Later changes belong in later migrations.
const TABLES: readonly string[] = [
  `CREATE TABLE "branch" (
    "branch_id" SERIAL NOT NULL,
    "branch_name" character varying(255),
    "phone_number" character varying(10),
    "mail_address" character varying(255),
    "facebook" character varying(255),
    "line" character varying(30),
    "logo_url" character varying(255),
    "status" character varying(50) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
    "deleted_at" TIMESTAMP,
    CONSTRAINT "PK_30ca7f4dce440475a49dba3d48c" PRIMARY KEY ("branch_id")
  )`,
  `CREATE TABLE "team" (
    "team_id" SERIAL NOT NULL,
    "team_name" character varying(255) NOT NULL,
    "logo_url" character varying(255),
    "contact_info" character varying(255),
    "status" character varying(50) NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
    "deleted_at" TIMESTAMP,
    "branch_id" integer,
    CONSTRAINT "PK_a35a345d4436b82adf6bb76f3ce" PRIMARY KEY ("team_id")
  )`,
  `CREATE TABLE "user" (
    "id" SERIAL NOT NULL,
    "full_name" character varying NOT NULL,
    "phone_number" character varying NOT NULL,
    "email" character varying NOT NULL,
    "line_id" character varying DEFAULT '',
    "password" character varying NOT NULL,
    "role" character varying NOT NULL,
    "image_url" character varying(255) NOT NULL DEFAULT '/project-images/unknown.jpg',
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "deleted_at" TIMESTAMP,
    "branch_id" integer,
    "team_id" integer,
    CONSTRAINT "PK_cace4a159ff9f2512dd42373760" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE "address" (
    "address_id" SERIAL NOT NULL,
    "house_number" character varying(50),
    "floor" character varying(50),
    "soi" character varying(50),
    "sub_district" character varying(255),
    "district" character varying(255),
    "province" character varying(255),
    "postal_code" character varying(50),
    "deleted_at" TIMESTAMP,
    CONSTRAINT "PK_db4aae0a059fd4ef7709cb802b0" PRIMARY KEY ("address_id")
  )`,
  `CREATE TABLE "customer" (
    "customer_id" SERIAL NOT NULL,
    "full_name" character varying(255) NOT NULL,
    "phone_number" character varying(255) NOT NULL,
    "phone_number2" character varying(255),
    "phone_number3" character varying(255),
    "email" character varying(255) NOT NULL,
    "email2" character varying(255),
    "email3" character varying(255),
    "line_id" character varying(255) NOT NULL,
    "preferred_locale" character varying(10) NOT NULL DEFAULT 'th-TH',
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
    "deleted_at" TIMESTAMP,
    CONSTRAINT "PK_cde3d123fc6077bcd75eb051226" PRIMARY KEY ("customer_id")
  )`,
  `CREATE TABLE "house_type" (
    "house_type_id" SERIAL NOT NULL,
    "name" character varying(255) NOT NULL,
    "name_en" character varying(255),
    "deleted_at" TIMESTAMP,
    CONSTRAINT "PK_0704676d3718de7984c3544157c" PRIMARY KEY ("house_type_id")
  )`,
  `CREATE TABLE "contractor" (
    "contractor_id" SERIAL NOT NULL,
    "full_name" character varying(255) NOT NULL,
    "phone_number" character varying(255) NOT NULL,
    "email" character varying(255),
    "company_name" character varying(255),
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
    "deleted_at" TIMESTAMP,
    CONSTRAINT "PK_bec868b835778ba36b29f1e4c18" PRIMARY KEY ("contractor_id")
  )`,
  `CREATE TABLE "floor" (
    "floor_id" SERIAL NOT NULL,
    "label" character varying NOT NULL,
    "label_en" character varying(255),
    "floor_order" integer,
    CONSTRAINT "PK_45e4850aab53c1130ba72995e74" PRIMARY KEY ("floor_id")
  )`,
  `CREATE TABLE "house_plans" (
    "plan_id" SERIAL NOT NULL,
    "name" character varying(255) NOT NULL,
    "name_en" character varying(255),
    "image_url" character varying(255) NOT NULL,
    "order_index" integer NOT NULL DEFAULT '0',
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
    "job_id" integer,
    "floor_id" integer,
    CONSTRAINT "PK_077ca3cd27cdac0a8abee6f4727" PRIMARY KEY ("plan_id")
  )`,
  `CREATE TABLE "inspection_team_member" (
    "id" SERIAL NOT NULL,
    "assigned_at" TIMESTAMP NOT NULL DEFAULT now(),
    "deleted_at" TIMESTAMP,
    "round_id" integer,
    "inspector_id" integer,
    "team_id" integer,
    CONSTRAINT "PK_99a7b973d592cbaf1a896cc3ee4" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE "inspection_round" (
    "round_id" SERIAL NOT NULL,
    "round_number" integer NOT NULL,
    "scheduled_date" TIMESTAMP,
    "status" character varying(50) NOT NULL DEFAULT 'SCHEDULED',
    "inspected_at" TIMESTAMP,
    "summary_completed_at" TIMESTAMP,
    "submitted_at" TIMESTAMP,
    "signature_image_url" character varying(255),
    "customer_token" character varying(255),
    "customer_token_expired_at" TIMESTAMP,
    "contractor_token" character varying(255),
    "contractor_token_expired_at" TIMESTAMP,
    "approved_at" TIMESTAMP,
    "last_pdf_hash" character varying(64),
    "last_pdf_url" character varying(500),
    "last_pdf_generated_at" TIMESTAMP,
    "last_pdf_hash_en" character varying(64),
    "last_pdf_url_en" character varying(500),
    "last_pdf_generated_at_en" TIMESTAMP,
    "repair_alert_sent_at" TIMESTAMP,
    "completion_percent" integer,
    "completion_defect_score" integer,
    "completion_system_score" integer,
    "ai_summary_text" text,
    "ai_summary_provider" character varying(50),
    "ai_summary_data_hash" character varying(64),
    "ai_summary_text_en" text,
    "ai_summary_en_data_hash" character varying(64),
    "ai_summary_generated_at" TIMESTAMP,
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "deleted_at" TIMESTAMP,
    "job_id" integer,
    CONSTRAINT "PK_5ba32fb24c737f07c7e2fcc3e17" PRIMARY KEY ("round_id")
  )`,
  `CREATE TABLE "inspection_job" (
    "job_id" SERIAL NOT NULL,
    "inspection_type" character varying(50) NOT NULL,
    "project_name" character varying(255) NOT NULL,
    "project_name_en" character varying(255),
    "location_coordinate" character varying(255) NOT NULL,
    "usable_area" real NOT NULL,
    "project_image_url" character varying(255) NOT NULL DEFAULT '/project-images/unknown.jpg',
    "status" character varying(50) NOT NULL DEFAULT 'Active',
    "contractor_share_enabled" boolean NOT NULL DEFAULT false,
    "contractor_share_generation" integer NOT NULL DEFAULT '0',
    "contractor_share_token" text,
    "branch_id" integer,
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "completed_at" TIMESTAMP,
    "deleted_at" TIMESTAMP,
    "customer_id" integer,
    "address_id" integer,
    "house_type_id" integer,
    "contractor_id" integer,
    "created_by" integer,
    CONSTRAINT "PK_e3cde907e221a083de61296e177" PRIMARY KEY ("job_id")
  )`,
  `CREATE TABLE "defect_sub_category" (
    "sub_category_id" SERIAL NOT NULL,
    "name" character varying(255) NOT NULL,
    "name_en" character varying(255),
    "category_id" integer,
    CONSTRAINT "PK_c9bc1b59c49ffb28af2991de7ce" PRIMARY KEY ("sub_category_id")
  )`,
  `CREATE TABLE "defect_category" (
    "category_id" SERIAL NOT NULL,
    "name" character varying(255) NOT NULL,
    "name_en" character varying(255),
    CONSTRAINT "PK_d7f6002375ebfd17177a8e93c4d" PRIMARY KEY ("category_id")
  )`,
  `CREATE TABLE "room" (
    "room_id" SERIAL NOT NULL,
    "room_name" character varying(255) NOT NULL,
    "room_name_en" character varying(255),
    CONSTRAINT "PK_483751c0abab68ed1ac952ae920" PRIMARY KEY ("room_id")
  )`,
  `CREATE TABLE "sub_room" (
    "sub_room_id" SERIAL NOT NULL,
    "room_name" character varying NOT NULL,
    "room_name_en" character varying(255),
    CONSTRAINT "PK_5feb4e7c6f764a1bbbadf9af5f7" PRIMARY KEY ("sub_room_id")
  )`,
  `CREATE TABLE "defect" (
    "defect_id" SERIAL NOT NULL,
    "description" text DEFAULT '-',
    "description_en" text,
    "severity" character varying(50) NOT NULL,
    "image_url" character varying(255) NOT NULL DEFAULT '/defect-images/unknown.jpg',
    "image_file_size" integer,
    "contractor_image_url" character varying(255),
    "contractor_image_file_size" integer,
    "contractor_note" text,
    "contractor_note_en" text,
    "status" character varying(50) NOT NULL DEFAULT 'pending_repair',
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
    "plan_x" numeric(5,2),
    "plan_y" numeric(5,2),
    "location_zone" character varying(100),
    "round_id" integer,
    "room_id" integer,
    "sub_room_id" integer,
    "floor_id" integer,
    "inspector_id" integer,
    "updated_by" integer,
    "plan_id" integer,
    CONSTRAINT "PK_c22f77399e09bfb8162e7fdc9bf" PRIMARY KEY ("defect_id")
  )`,
  `CREATE TABLE "repair_record" (
    "repair_id" SERIAL NOT NULL,
    "description" text NOT NULL,
    "image_url" character varying(255) NOT NULL,
    "file_size" integer NOT NULL,
    "repaired_at" TIMESTAMP NOT NULL,
    "deleted_at" TIMESTAMP,
    "defect_id" integer,
    "contractor_id" integer,
    CONSTRAINT "REL_40b98ce964eee7a2ffd6a1db72" UNIQUE ("defect_id"),
    CONSTRAINT "PK_29f4f73ba61299210c4e446b69a" PRIMARY KEY ("repair_id")
  )`,
  `CREATE TABLE "summary_template" (
    "template_id" SERIAL NOT NULL,
    "category" character varying(255) NOT NULL,
    "label" character varying(255) NOT NULL,
    "category_en" character varying(255),
    "label_en" character varying(255),
    CONSTRAINT "PK_0f1ceaf49120d9038f74fa998fb" PRIMARY KEY ("template_id")
  )`,
  `CREATE TABLE "summary_template_option" (
    "option_id" SERIAL NOT NULL,
    "value" character varying(255) NOT NULL,
    "group" character varying(255),
    "type" character varying(50) NOT NULL DEFAULT 'radio',
    "value_en" character varying(255),
    "group_en" character varying(255),
    "template_id" integer,
    CONSTRAINT "PK_995f9f2893d39d27702554ed890" PRIMARY KEY ("option_id")
  )`,
  `CREATE TABLE "inspection_summary_item" (
    "item_id" SERIAL NOT NULL,
    "detail_value" text,
    "detail_value_en" text,
    "photo_url" text,
    "round_id" integer,
    "template_id" integer,
    "option_id" integer,
    "ref_item_id" integer,
    CONSTRAINT "PK_621d7ab87234e435ccebba0925d" PRIMARY KEY ("item_id")
  )`,
  `CREATE TABLE "daily_work_item" (
    "work_item_id" SERIAL NOT NULL,
    "sequence" integer,
    "location" character varying(100),
    "description" text,
    "unit" character varying(100),
    "planned_percent" real,
    "actual_percent" real,
    "remaining_percent" real,
    "note" text,
    "deleted_at" TIMESTAMP,
    "daily_report_id" integer,
    CONSTRAINT "PK_98f7d658e90ec30375789388ef1" PRIMARY KEY ("work_item_id")
  )`,
  `CREATE TABLE "daily_personnel" (
    "personnel_id" SERIAL NOT NULL,
    "name" character varying(100),
    "type" character varying(20) NOT NULL DEFAULT 'PERSONNEL',
    "count" integer,
    "hours" real,
    "deleted_at" TIMESTAMP,
    "daily_report_id" integer,
    CONSTRAINT "PK_c126471dc77c40883ad2bdd1879" PRIMARY KEY ("personnel_id")
  )`,
  `CREATE TABLE "daily_issue" (
    "issue_id" SERIAL NOT NULL,
    "description" text,
    "note" character varying(100),
    "deleted_at" TIMESTAMP,
    "daily_report_id" integer,
    CONSTRAINT "PK_958ed90572ace2960728e72db28" PRIMARY KEY ("issue_id")
  )`,
  `CREATE TABLE "accident_report" (
    "accident_report_id" SERIAL NOT NULL,
    "accident_count" integer,
    "description" text,
    "deleted_at" TIMESTAMP,
    "daily_report_id" integer,
    CONSTRAINT "PK_a5e39b6e5ebf97ed9e2f3d3331a" PRIMARY KEY ("accident_report_id")
  )`,
  `CREATE TABLE "machine_type" (
    "machine_type_id" SERIAL NOT NULL,
    "name" character varying(100) NOT NULL,
    "description" text,
    "deleted_at" TIMESTAMP,
    CONSTRAINT "PK_752a3b5793d47ff10dc9c02476c" PRIMARY KEY ("machine_type_id")
  )`,
  `CREATE TABLE "daily_machine" (
    "daily_machine_id" SERIAL NOT NULL,
    "machine_size" character varying(50),
    "quantity" integer NOT NULL DEFAULT '1',
    "working_hours" numeric(5,2),
    "daily_report_id" integer,
    "machine_type_id" integer,
    CONSTRAINT "PK_a8a310c5056a1e00727e71314ea" PRIMARY KEY ("daily_machine_id")
  )`,
  `CREATE TABLE "daily_report_image" (
    "image_id" SERIAL NOT NULL,
    "sequence" integer,
    "image_type" character varying(100),
    "image_url" character varying(255),
    "caption" character varying(255),
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "deleted_at" TIMESTAMP,
    "daily_report_id" integer,
    CONSTRAINT "PK_9a9c17e24791b36fa941291be11" PRIMARY KEY ("image_id")
  )`,
  `CREATE TABLE "daily_report" (
    "daily_report_id" SERIAL NOT NULL,
    "report_date" character varying(50) NOT NULL,
    "contractor_name" character varying(100),
    "reporter_name" character varying(100),
    "position" character varying(100),
    "weather" character varying(100),
    "working_period" character varying(100),
    "contractor_signature_url" character varying(100),
    "contractor_signed_at" TIMESTAMP,
    "inspector_signature_url" character varying(100),
    "inspector_signed_at" TIMESTAMP,
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "deleted_at" TIMESTAMP,
    "pdf_url" character varying(255),
    "generated_at" TIMESTAMP,
    "round_id" integer,
    "created_by" integer,
    CONSTRAINT "PK_73d8812844129226665a21d6641" PRIMARY KEY ("daily_report_id")
  )`,
  `CREATE TABLE "ratings" (
    "rating_id" SERIAL NOT NULL,
    "score" integer NOT NULL,
    "comment" text,
    "token_hash" character varying(64),
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "job_id" integer,
    CONSTRAINT "PK_dc4f636dd0dd5a75e84115a606f" PRIMARY KEY ("rating_id")
  )`,
  `CREATE TABLE "notification" (
    "notification_id" SERIAL NOT NULL,
    "type" character varying(20) NOT NULL DEFAULT 'info',
    "message" character varying(500) NOT NULL,
    "message_en" character varying(500),
    "is_read" boolean NOT NULL DEFAULT false,
    "recipient_role" character varying(20),
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "recipient_user_id" integer,
    "job_id" integer,
    "round_id" integer,
    CONSTRAINT "PK_fc4db99eb33f32cea47c5b6a39c" PRIMARY KEY ("notification_id")
  )`,
  `CREATE TABLE "activity_log" (
    "activity_id" SERIAL NOT NULL,
    "type" character varying(50) NOT NULL,
    "color" character varying(20) NOT NULL,
    "title" character varying(255) NOT NULL,
    "sub" character varying(255),
    "title_en" character varying(255),
    "sub_en" character varying(255),
    "created_at" TIMESTAMP NOT NULL DEFAULT now(),
    "job_id" integer,
    "round_id" integer,
    CONSTRAINT "PK_d1abd493dd58053d8e0269d56be" PRIMARY KEY ("activity_id")
  )`,
  `CREATE TABLE "assignment" (
    "id" SERIAL NOT NULL,
    "assigned_at" TIMESTAMP NOT NULL DEFAULT now(),
    "deleted_at" TIMESTAMP,
    "job_id" integer,
    "inspector_id" integer,
    "round_id" integer,
    CONSTRAINT "PK_43c2f5a3859f54cedafb270f37e" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE "defect_sub_category_map" (
    "defect_defect_id" integer NOT NULL,
    "defect_sub_category_sub_category_id" integer NOT NULL,
    CONSTRAINT "PK_c654b72587b71d594eb062f00cd" PRIMARY KEY ("defect_defect_id", "defect_sub_category_sub_category_id")
  )`,
];

const INDEXES: readonly string[] = [
  `CREATE UNIQUE INDEX "IDX_ee5da881a103c04740a61debd4" ON "ratings" ("token_hash") `,
  `CREATE INDEX "IDX_40c29bdab7a8587ffd2a1f8d7c" ON "defect_sub_category_map" ("defect_defect_id") `,
  `CREATE INDEX "IDX_fdb43e778eb28cfbcd671cba1c" ON "defect_sub_category_map" ("defect_sub_category_sub_category_id") `,
];

const FOREIGN_KEYS: readonly string[] = [
  `ALTER TABLE "team" ADD CONSTRAINT "FK_5f14bbac39eb1ccb101a950b153" FOREIGN KEY ("branch_id") REFERENCES "branch"("branch_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "user" ADD CONSTRAINT "FK_09210cab0384d041d5f3b337e8e" FOREIGN KEY ("branch_id") REFERENCES "branch"("branch_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "user" ADD CONSTRAINT "FK_155dbc144ff2bd4713fdf1f6c77" FOREIGN KEY ("team_id") REFERENCES "team"("team_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "house_plans" ADD CONSTRAINT "FK_99104932fcf7b2e7b572ae9e9f9" FOREIGN KEY ("job_id") REFERENCES "inspection_job"("job_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
  `ALTER TABLE "house_plans" ADD CONSTRAINT "FK_de384857df85a78b5d98ad93a4e" FOREIGN KEY ("floor_id") REFERENCES "floor"("floor_id") ON DELETE SET NULL ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_team_member" ADD CONSTRAINT "FK_c3263cc4234ec10f4ee993bfeca" FOREIGN KEY ("round_id") REFERENCES "inspection_round"("round_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_team_member" ADD CONSTRAINT "FK_c2c39bb95a5fa9879a57aad32ff" FOREIGN KEY ("inspector_id") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_team_member" ADD CONSTRAINT "FK_c1f7ae35acae890ccd110a53526" FOREIGN KEY ("team_id") REFERENCES "team"("team_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_round" ADD CONSTRAINT "FK_3292393517fe17a7c58068c68c9" FOREIGN KEY ("job_id") REFERENCES "inspection_job"("job_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_job" ADD CONSTRAINT "FK_2e4da51c0ea1c79b7041c029adc" FOREIGN KEY ("customer_id") REFERENCES "customer"("customer_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_job" ADD CONSTRAINT "FK_19e1568f35a0c180b1fd85b95fc" FOREIGN KEY ("address_id") REFERENCES "address"("address_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_job" ADD CONSTRAINT "FK_8022f361775e808a463cc1f033c" FOREIGN KEY ("house_type_id") REFERENCES "house_type"("house_type_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_job" ADD CONSTRAINT "FK_ca0799ca6156c2af429b8b2d4fb" FOREIGN KEY ("contractor_id") REFERENCES "contractor"("contractor_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_job" ADD CONSTRAINT "FK_b8adca6a1bf19d673e71d3d3743" FOREIGN KEY ("branch_id") REFERENCES "branch"("branch_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_job" ADD CONSTRAINT "FK_4328a648b0abc7786c997c9d66d" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "defect_sub_category" ADD CONSTRAINT "FK_288f226e3a4eaf3cf00d52c5ca4" FOREIGN KEY ("category_id") REFERENCES "defect_category"("category_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "defect" ADD CONSTRAINT "FK_90575c1f082c98e408bbf6cd78a" FOREIGN KEY ("round_id") REFERENCES "inspection_round"("round_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "defect" ADD CONSTRAINT "FK_27b3ed811642568cd78a818d79d" FOREIGN KEY ("room_id") REFERENCES "room"("room_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "defect" ADD CONSTRAINT "FK_898739115c792b5817848ce7a77" FOREIGN KEY ("sub_room_id") REFERENCES "sub_room"("sub_room_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "defect" ADD CONSTRAINT "FK_d759f0eb5ca916ea3d241b8e122" FOREIGN KEY ("floor_id") REFERENCES "floor"("floor_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "defect" ADD CONSTRAINT "FK_ef435e0010b3b33a274a02477a4" FOREIGN KEY ("inspector_id") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "defect" ADD CONSTRAINT "FK_3b33c0ab68464bba9d29297b43b" FOREIGN KEY ("updated_by") REFERENCES "contractor"("contractor_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "defect" ADD CONSTRAINT "FK_40f5f030f7e4456ae090ad9a1aa" FOREIGN KEY ("plan_id") REFERENCES "house_plans"("plan_id") ON DELETE SET NULL ON UPDATE NO ACTION`,
  `ALTER TABLE "repair_record" ADD CONSTRAINT "FK_40b98ce964eee7a2ffd6a1db724" FOREIGN KEY ("defect_id") REFERENCES "defect"("defect_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "repair_record" ADD CONSTRAINT "FK_4d34835fc07b43d065ac5b07c43" FOREIGN KEY ("contractor_id") REFERENCES "contractor"("contractor_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "summary_template_option" ADD CONSTRAINT "FK_9ef670c4dbd856f8eefd492c27e" FOREIGN KEY ("template_id") REFERENCES "summary_template"("template_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_summary_item" ADD CONSTRAINT "FK_12b2f372517e570dff302c1df34" FOREIGN KEY ("round_id") REFERENCES "inspection_round"("round_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_summary_item" ADD CONSTRAINT "FK_3ad4cb5de41225383f44f087322" FOREIGN KEY ("template_id") REFERENCES "summary_template"("template_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_summary_item" ADD CONSTRAINT "FK_01233b7191103269f41443e8abc" FOREIGN KEY ("option_id") REFERENCES "summary_template_option"("option_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "inspection_summary_item" ADD CONSTRAINT "FK_50138f48321e9d50e1bbf305f64" FOREIGN KEY ("ref_item_id") REFERENCES "inspection_summary_item"("item_id") ON DELETE SET NULL ON UPDATE NO ACTION`,
  `ALTER TABLE "daily_work_item" ADD CONSTRAINT "FK_ed89f5eea8784a3ea98320f8bd5" FOREIGN KEY ("daily_report_id") REFERENCES "daily_report"("daily_report_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "daily_personnel" ADD CONSTRAINT "FK_653ae379db54f51a1280207ac7c" FOREIGN KEY ("daily_report_id") REFERENCES "daily_report"("daily_report_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "daily_issue" ADD CONSTRAINT "FK_bb02378cd892914000b706aecb9" FOREIGN KEY ("daily_report_id") REFERENCES "daily_report"("daily_report_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "accident_report" ADD CONSTRAINT "FK_c1e869774c40a6a6ac0b7a390dd" FOREIGN KEY ("daily_report_id") REFERENCES "daily_report"("daily_report_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "daily_machine" ADD CONSTRAINT "FK_5d93547bd286b22953dc5227950" FOREIGN KEY ("daily_report_id") REFERENCES "daily_report"("daily_report_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "daily_machine" ADD CONSTRAINT "FK_f04c01db18564434f78f6655a41" FOREIGN KEY ("machine_type_id") REFERENCES "machine_type"("machine_type_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "daily_report_image" ADD CONSTRAINT "FK_1a5282265d01ee9ed2c6170497a" FOREIGN KEY ("daily_report_id") REFERENCES "daily_report"("daily_report_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
  `ALTER TABLE "daily_report" ADD CONSTRAINT "FK_57e4d6128080676622f969da2c2" FOREIGN KEY ("round_id") REFERENCES "inspection_round"("round_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "daily_report" ADD CONSTRAINT "FK_8c3e4b4221703610d2cb0bb819f" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "ratings" ADD CONSTRAINT "FK_77e54384258e12a34faa920196d" FOREIGN KEY ("job_id") REFERENCES "inspection_job"("job_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
  `ALTER TABLE "notification" ADD CONSTRAINT "FK_7d7f411e854516f615ba846c6a4" FOREIGN KEY ("recipient_user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
  `ALTER TABLE "notification" ADD CONSTRAINT "FK_05ec87c8d9cdfe9e7e692c9ddac" FOREIGN KEY ("job_id") REFERENCES "inspection_job"("job_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
  `ALTER TABLE "notification" ADD CONSTRAINT "FK_19b0a3a330b2d91c43aa09337c2" FOREIGN KEY ("round_id") REFERENCES "inspection_round"("round_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
  `ALTER TABLE "activity_log" ADD CONSTRAINT "FK_797e8ffdbd0f0baf1a69c31160a" FOREIGN KEY ("job_id") REFERENCES "inspection_job"("job_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
  `ALTER TABLE "activity_log" ADD CONSTRAINT "FK_a1cae580d924cd29f8dfc65f6ab" FOREIGN KEY ("round_id") REFERENCES "inspection_round"("round_id") ON DELETE CASCADE ON UPDATE NO ACTION`,
  `ALTER TABLE "assignment" ADD CONSTRAINT "FK_e2262a906a37770a56a1a7168d4" FOREIGN KEY ("job_id") REFERENCES "inspection_job"("job_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "assignment" ADD CONSTRAINT "FK_d5ec950c6a69ce9fefdc0b15d26" FOREIGN KEY ("inspector_id") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "assignment" ADD CONSTRAINT "FK_5191e656779b9097c887024b193" FOREIGN KEY ("round_id") REFERENCES "inspection_round"("round_id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
  `ALTER TABLE "defect_sub_category_map" ADD CONSTRAINT "FK_40c29bdab7a8587ffd2a1f8d7cd" FOREIGN KEY ("defect_defect_id") REFERENCES "defect"("defect_id") ON DELETE CASCADE ON UPDATE CASCADE`,
  `ALTER TABLE "defect_sub_category_map" ADD CONSTRAINT "FK_fdb43e778eb28cfbcd671cba1cf" FOREIGN KEY ("defect_sub_category_sub_category_id") REFERENCES "defect_sub_category"("sub_category_id") ON DELETE CASCADE ON UPDATE CASCADE`,
];

export class InitialSchema1764575999000 implements MigrationInterface {
  public readonly name = 'InitialSchema1764575999000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Databases that `synchronize` built already have every table, production included.
    if (await queryRunner.hasTable('inspection_job')) return;

    for (const statement of [...TABLES, ...INDEXES, ...FOREIGN_KEYS]) {
      await queryRunner.query(statement);
    }
  }

  public down(): Promise<void> {
    // Reverting would drop every table and its data. Drop the database on purpose instead.
    return Promise.reject(new Error('InitialSchema cannot be reverted'));
  }
}
