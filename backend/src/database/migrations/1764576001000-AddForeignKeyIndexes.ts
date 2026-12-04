import { MigrationInterface, QueryRunner } from 'typeorm';

interface ForeignKeyIndexDefinition {
  readonly name: string;
  readonly table: string;
  readonly columns: readonly string[];
}

const FOREIGN_KEY_INDEXES: readonly ForeignKeyIndexDefinition[] = [
  {
    name: 'IDX_aaa0f8e16c5233d9f079ca70e1',
    table: 'defect',
    columns: ['round_id', 'room_id', 'floor_id'],
  },
  {
    name: 'IDX_3292393517fe17a7c58068c68c',
    table: 'inspection_round',
    columns: ['job_id'],
  },
  {
    name: 'IDX_c3263cc4234ec10f4ee993bfec',
    table: 'inspection_team_member',
    columns: ['round_id'],
  },
  {
    name: 'IDX_c2c39bb95a5fa9879a57aad32f',
    table: 'inspection_team_member',
    columns: ['inspector_id'],
  },
  {
    name: 'IDX_c1f7ae35acae890ccd110a5352',
    table: 'inspection_team_member',
    columns: ['team_id'],
  },
  {
    name: 'IDX_e2262a906a37770a56a1a7168d',
    table: 'assignment',
    columns: ['job_id'],
  },
  {
    name: 'IDX_d5ec950c6a69ce9fefdc0b15d2',
    table: 'assignment',
    columns: ['inspector_id'],
  },
  {
    name: 'IDX_5191e656779b9097c887024b19',
    table: 'assignment',
    columns: ['round_id'],
  },
  {
    name: 'IDX_155dbc144ff2bd4713fdf1f6c7',
    table: 'user',
    columns: ['team_id'],
  },
];

export class AddForeignKeyIndexes1764576001000 implements MigrationInterface {
  public readonly name = 'AddForeignKeyIndexes1764576001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Non-concurrent CREATE INDEX IF NOT EXISTS is required for TypeORM
    // transactional migrations and Supabase pooler (port 6543) transaction mode.
    for (const index of FOREIGN_KEY_INDEXES) {
      const columnList = index.columns.map((col) => `"${col}"`).join(', ');
      await queryRunner.query(
        `CREATE INDEX IF NOT EXISTS "${index.name}" ON "${index.table}" (${columnList})`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const index of [...FOREIGN_KEY_INDEXES].reverse()) {
      await queryRunner.query(`DROP INDEX IF EXISTS "${index.name}"`);
    }
  }
}
