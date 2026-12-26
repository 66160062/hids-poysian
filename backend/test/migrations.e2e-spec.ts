import { DataSource } from 'typeorm';
import { buildTypeOrmOptions } from '../src/database/typeorm.config';
import {
  recreateDatabase,
  TestDatabase,
  testDatabase,
} from './support/test-database';

const connect = (db: TestDatabase): Promise<DataSource> => {
  const env: Record<string, string> = {
    DB_HOST: db.host,
    DB_PORT: String(db.port),
    DB_USERNAME: db.username,
    DB_PASSWORD: db.password,
    DB_DATABASE: db.database,
    DB_MIGRATIONS_RUN: 'false',
  };
  return new DataSource(buildTypeOrmOptions((key) => env[key])).initialize();
};

/** Statements that would add a table or column, or change a column's type, to match the entities. */
const missingFromDatabase = async (db: DataSource): Promise<string[]> => {
  const { upQueries } = await db.driver.createSchemaBuilder().log();
  return upQueries
    .map(({ query }) => query)
    .filter((query) => /^CREATE TABLE| ADD "| TYPE /.test(query));
};

describe('database migrations', () => {
  let connection: DataSource;

  beforeEach(async () => {
    const db = testDatabase('hids_e2e_migrations');
    await recreateDatabase(db);
    connection = await connect(db);
  });

  afterEach(() => connection.destroy());

  it('build every table and column the entities use from an empty database', async () => {
    await connection.runMigrations();

    expect(await missingFromDatabase(connection)).toEqual([]);
  });

  it('add only the initial schema record to a database that ran the later ones', async () => {
    await connection.runMigrations();
    await connection.query(`INSERT INTO "room" (room_name) VALUES ('ครัว')`);
    await connection.query(
      `DELETE FROM "migrations" WHERE name = 'InitialSchema1764575999000'`,
    );

    const ran = await connection.runMigrations();

    expect(ran.map(({ name }) => name)).toEqual(['InitialSchema1764575999000']);
    expect(await connection.query(`SELECT room_name FROM "room"`)).toEqual([
      { room_name: 'ครัว' },
    ]);
  });

  it('leave the data alone in a database that synchronize built', async () => {
    await connection.synchronize();
    await connection.query(`INSERT INTO "room" (room_name) VALUES ('ครัว')`);

    await connection.runMigrations();

    expect(await connection.query(`SELECT room_name FROM "room"`)).toEqual([
      { room_name: 'ครัว' },
    ]);
    expect(await missingFromDatabase(connection)).toEqual([]);
  });
});
