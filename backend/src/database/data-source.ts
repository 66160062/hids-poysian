import { createRequire } from 'module';
import { DataSource } from 'typeorm';
import { buildTypeOrmOptions } from './typeorm.config';

interface DotenvModule {
  config: () => unknown;
}

const isDotenvModule = (value: unknown): value is DotenvModule =>
  typeof value === 'object' &&
  value !== null &&
  'config' in value &&
  typeof (value as { config?: unknown }).config === 'function';

const loadDotenvIfAvailable = (): void => {
  try {
    const localRequire = createRequire(__filename);
    const mod: unknown = localRequire('dotenv');
    if (isDotenvModule(mod)) {
      mod.config();
    }
  } catch {
    // dotenv is installed as a devDependency and may not exist in production (--omit=dev).
  }
};

loadDotenvIfAvailable();

/** For the migration commands, src/cli and scripts/. Connecting never changes the schema. */
export const AppDataSource = new DataSource({
  ...buildTypeOrmOptions((key: string): string | undefined => process.env[key]),
  migrationsRun: false,
  synchronize: false,
});
