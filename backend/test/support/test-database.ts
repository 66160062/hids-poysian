import { hash } from 'bcrypt';
import { DataSource } from 'typeorm';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1'];

export interface TestDatabase {
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
}

/** Tests drop and create databases, so anything but this machine is refused. */
export const testDatabase = (database: string): TestDatabase => {
  const host = process.env.E2E_DB_HOST ?? '127.0.0.1';
  if (!LOCAL_HOSTS.includes(host)) {
    throw new Error(
      `Refusing to run tests against non-local DB host "${host}"`,
    );
  }
  return {
    host,
    port: Number(process.env.E2E_DB_PORT ?? 55432),
    username: process.env.E2E_DB_USERNAME ?? 'hids_test',
    password: process.env.E2E_DB_PASSWORD ?? 'hids_test',
    database,
  };
};

export const withConnection = async <T>(
  db: TestDatabase,
  run: (connection: DataSource) => Promise<T>,
): Promise<T> => {
  const connection = await new DataSource({
    type: 'postgres',
    ...db,
  }).initialize();
  try {
    return await run(connection);
  } finally {
    await connection.destroy();
  }
};

export const recreateDatabase = async (db: TestDatabase): Promise<void> => {
  console.log(`e2e database: ${db.host}:${db.port}/${db.database}`);
  await withConnection({ ...db, database: 'postgres' }, async (admin) => {
    await admin.query(`DROP DATABASE IF EXISTS "${db.database}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${db.database}"`);
  });
};

export const SUPER_ADMIN = {
  email: 'super@hids.test',
  password: 'super-admin-pass',
};

/** The API has no public sign-up, so the first account has to come from SQL. */
export const seedSuperAdmin = async (db: TestDatabase): Promise<void> => {
  const password = await hash(SUPER_ADMIN.password, 4);
  await withConnection(db, (connection) =>
    connection.query(
      `INSERT INTO "user" (full_name, phone_number, email, password, role)
       VALUES ('Super Admin', '0800000000', $1, $2, 'super_admin')`,
      [SUPER_ADMIN.email, password],
    ),
  );
};
