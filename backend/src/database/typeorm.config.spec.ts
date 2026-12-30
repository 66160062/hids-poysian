import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { buildTypeOrmOptions, ENTITIES, MIGRATIONS } from './typeorm.config';
import { InitialSchema1764575999000 } from './migrations/1764575999000-InitialSchema';
import { AddFeedbackBatch202612Schema1764576000000 } from './migrations/1764576000000-AddFeedbackBatch202612Schema';
import { AddForeignKeyIndexes1764576001000 } from './migrations/1764576001000-AddForeignKeyIndexes';
import { AddSummaryItemCustomValue1764576002000 } from './migrations/1764576002000-AddSummaryItemCustomValue';
import { AddSummaryTemplateActiveAndOrder1764576003000 } from './migrations/1764576003000-AddSummaryTemplateActiveAndOrder';
import { AddInspectionRoundApprovalLog1764576004000 } from './migrations/1764576004000-AddInspectionRoundApprovalLog';
import { AddReadPathIndexes1764576005000 } from './migrations/1764576005000-AddReadPathIndexes';

const makeEnvGetter =
  (env: Record<string, string | undefined>) =>
  (key: string): string | undefined =>
    env[key];

describe('buildTypeOrmOptions', () => {
  it('configures safe defaults for production (synchronize off, migrationsRun on, ssl enabled)', () => {
    const options = buildTypeOrmOptions(
      makeEnvGetter({
        NODE_ENV: 'production',
        DB_HOST: 'db.example.supabase.co',
        DB_PORT: '6543',
        DB_USERNAME: 'postgres',
        DB_PASSWORD: 'secret',
        DB_DATABASE: 'postgres',
      }),
    );

    expect(options.type).toBe('postgres');
    expect(options.host).toBe('db.example.supabase.co');
    expect(options.port).toBe(6543);
    expect(options.username).toBe('postgres');
    expect(options.password).toBe('secret');
    expect(options.database).toBe('postgres');
    expect(options.synchronize).toBe(false);
    expect(options.migrationsRun).toBe(true);
    expect(options.ssl).toEqual({ rejectUnauthorized: false });
    expect(options.extra).toEqual({
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      keepAlive: true,
    });
  });

  it('configures development defaults when NODE_ENV=development', () => {
    const options = buildTypeOrmOptions(
      makeEnvGetter({
        NODE_ENV: 'development',
      }),
    );

    expect(options.synchronize).toBe(false);
    expect(options.migrationsRun).toBe(true);
    expect(options.ssl).toBe(false);
    expect(options.port).toBe(5432);
  });

  it('configures development defaults when NODE_ENV is unset', () => {
    const options = buildTypeOrmOptions(makeEnvGetter({}));

    expect(options.synchronize).toBe(false);
    expect(options.migrationsRun).toBe(true);
    expect(options.ssl).toBe(false);
  });

  it('honors explicit DB_SYNCHRONIZE overrides in both environments', () => {
    const prodSyncOn = buildTypeOrmOptions(
      makeEnvGetter({
        NODE_ENV: 'production',
        DB_SYNCHRONIZE: 'true',
      }),
    );
    expect(prodSyncOn.synchronize).toBe(true);
    expect(prodSyncOn.migrationsRun).toBe(false);

    const devSyncOff = buildTypeOrmOptions(
      makeEnvGetter({
        NODE_ENV: 'development',
        DB_SYNCHRONIZE: 'false',
      }),
    );
    expect(devSyncOff.synchronize).toBe(false);
    expect(devSyncOff.migrationsRun).toBe(true);
  });

  it('honors explicit DB_MIGRATIONS_RUN overrides in both environments', () => {
    const prodMigrationsOff = buildTypeOrmOptions(
      makeEnvGetter({
        NODE_ENV: 'production',
        DB_MIGRATIONS_RUN: 'false',
      }),
    );
    expect(prodMigrationsOff.synchronize).toBe(false);
    expect(prodMigrationsOff.migrationsRun).toBe(false);

    const devMigrationsOn = buildTypeOrmOptions(
      makeEnvGetter({
        NODE_ENV: 'development',
        DB_MIGRATIONS_RUN: 'true',
      }),
    );
    expect(devMigrationsOn.synchronize).toBe(false);
    expect(devMigrationsOn.migrationsRun).toBe(true);
  });

  it('honors explicit DB_SSL overrides in both environments', () => {
    const prodSslOff = buildTypeOrmOptions(
      makeEnvGetter({
        NODE_ENV: 'production',
        DB_SSL: 'false',
      }),
    );
    expect(prodSslOff.ssl).toBe(false);

    const devSslOn = buildTypeOrmOptions(
      makeEnvGetter({
        NODE_ENV: 'development',
        DB_SSL: 'true',
      }),
    );
    expect(devSslOn.ssl).toEqual({ rejectUnauthorized: false });
  });

  it('falls back to port 5432 when DB_PORT is invalid or out of TCP range', () => {
    for (const invalidPort of ['not-a-number', '0', '-1', '65536', '70000']) {
      const options = buildTypeOrmOptions(
        makeEnvGetter({
          DB_PORT: invalidPort,
        }),
      );
      expect(options.port).toBe(5432);
    }

    expect(buildTypeOrmOptions(makeEnvGetter({ DB_PORT: '1' })).port).toBe(1);
    expect(buildTypeOrmOptions(makeEnvGetter({ DB_PORT: '65535' })).port).toBe(
      65535,
    );
  });

  it('configures SnakeNamingStrategy, all entities, and both migration classes', () => {
    const options = buildTypeOrmOptions(
      makeEnvGetter({ NODE_ENV: 'production' }),
    );

    expect(options.namingStrategy).toBeInstanceOf(SnakeNamingStrategy);
    expect(Array.isArray(options.entities)).toBe(true);
    expect(options.entities).toHaveLength(ENTITIES.length);
    expect(ENTITIES.length).toBeGreaterThan(0);

    expect(options.migrations).toEqual(
      expect.arrayContaining([
        AddFeedbackBatch202612Schema1764576000000,
        AddForeignKeyIndexes1764576001000,
        AddSummaryItemCustomValue1764576002000,
        AddSummaryTemplateActiveAndOrder1764576003000,
        AddInspectionRoundApprovalLog1764576004000,
      ]),
    );
    expect(MIGRATIONS).toEqual([
      InitialSchema1764575999000,
      AddFeedbackBatch202612Schema1764576000000,
      AddForeignKeyIndexes1764576001000,
      AddSummaryItemCustomValue1764576002000,
      AddSummaryTemplateActiveAndOrder1764576003000,
      AddInspectionRoundApprovalLog1764576004000,
      AddReadPathIndexes1764576005000,
    ]);
  });
});
