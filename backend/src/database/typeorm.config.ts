import { AddReadPathIndexes1764576005000 } from './migrations/1764576005000-AddReadPathIndexes';
import { MigrationInterface } from 'typeorm';
import { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { User } from '../users/entities/user.entity';
import { InspectionJob } from '../inspection-jobs/entities/inspection-job.entity';
import { Customer } from '../customers/entities/customer.entity';
import { Address } from '../addresses/entities/address.entity';
import { HouseType } from '../house-types/entities/house-type.entity';
import { InspectionTeamMember } from '../inspection-team-members/entities/inspection-team-member.entity';
import { Team } from '../teams/entities/team.entity';
import { InspectionRound } from '../inspection-rounds/entities/inspection-round.entity';
import { InspectionRoundApprovalLog } from '../inspection-rounds/entities/inspection-round-approval-log.entity';
import { DefectCategory } from '../defect-categories/entities/defect-category.entity';
import { DefectSubCategory } from '../defect-sub-categories/entities/defect-sub-category.entity';
import { RepairRecord } from '../repair-records/entities/repair-record.entity';
import { Contractor } from '../contractor/entities/contractor.entity';
import { Defect } from '../defects/entities/defect.entity';
import { SummaryTemplateOption } from '../summary-template-options/entities/summary-template-option.entity';
import { SummaryTemplate } from '../summary-templates/entities/summary-template.entity';
import { InspectionSummaryItem } from '../inspection-summary-items/entities/inspection-summary-item.entity';
import { Floor } from '../floor/entities/floor.entity';
import { SubRoom } from '../sub-rooms/entities/sub-room.entity';
import { Room } from '../rooms/entities/room.entity';
import { ConstructionDailyReport } from '../construction-daily-reports/entities/construction-daily-report.entity';
import { DailyWorkItem } from '../construction-daily-reports/entities/daily-work-item.entity';
import { DailyPersonnel } from '../construction-daily-reports/entities/daily-personnel.entity';
import { DailyIssue } from '../construction-daily-reports/entities/daily-issue.entity';
import { AccidentReport } from '../construction-daily-reports/entities/accident-report.entity';
import { DailyMachine } from '../construction-daily-reports/entities/daily-machine.entity';
import { MachineType } from '../construction-daily-reports/entities/machine-type.entity';
import { DailyReportImage } from '../construction-daily-reports/entities/daily-report-image.entity';
import { Rating } from '../ratings/entities/rating.entity';
import { Notification } from '../notifications/entities/notification.entity';
import { Branch } from '../branches/entities/branch.entity';
import { HousePlan } from '../house-plans/entities/house-plan.entity';
import { ActivityLog } from '../activity-logs/entities/activity-log.entity';
import { Assignment } from '../assignments/entities/assignment.entity';
import { InitialSchema1764575999000 } from './migrations/1764575999000-InitialSchema';
import { AddFeedbackBatch202612Schema1764576000000 } from './migrations/1764576000000-AddFeedbackBatch202612Schema';
import { AddForeignKeyIndexes1764576001000 } from './migrations/1764576001000-AddForeignKeyIndexes';
import { AddSummaryItemCustomValue1764576002000 } from './migrations/1764576002000-AddSummaryItemCustomValue';
import { AddSummaryTemplateActiveAndOrder1764576003000 } from './migrations/1764576003000-AddSummaryTemplateActiveAndOrder';
import { AddInspectionRoundApprovalLog1764576004000 } from './migrations/1764576004000-AddInspectionRoundApprovalLog';

export type EnvGetter = (key: string) => string | undefined;
export type EntityConstructor = new () => object;
export type MigrationConstructor = new () => MigrationInterface;

export const ENTITIES: readonly EntityConstructor[] = [
  User,
  InspectionJob,
  Customer,
  Address,
  HouseType,
  InspectionTeamMember,
  Team,
  InspectionRound,
  InspectionRoundApprovalLog,
  DefectCategory,
  DefectSubCategory,
  RepairRecord,
  Contractor,
  Defect,
  SummaryTemplateOption,
  SummaryTemplate,
  InspectionSummaryItem,
  Floor,
  SubRoom,
  Room,
  ConstructionDailyReport,
  DailyWorkItem,
  DailyPersonnel,
  DailyIssue,
  AccidentReport,
  DailyMachine,
  MachineType,
  DailyReportImage,
  Rating,
  Notification,
  Branch,
  HousePlan,
  ActivityLog,
  Assignment,
];

export const MIGRATIONS: readonly MigrationConstructor[] = [
  InitialSchema1764575999000,
  AddFeedbackBatch202612Schema1764576000000,
  AddForeignKeyIndexes1764576001000,
  AddSummaryItemCustomValue1764576002000,
  AddSummaryTemplateActiveAndOrder1764576003000,
  AddInspectionRoundApprovalLog1764576004000,
  AddReadPathIndexes1764576005000,
];

const DEFAULT_DB_PORT = 5432;

const parseOptionalBoolean = (
  value: string | undefined,
): boolean | undefined => {
  if (value === undefined) {
    return undefined;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true') {
    return true;
  }
  if (normalized === 'false') {
    return false;
  }
  return undefined;
};

const parsePort = (value: string | undefined): number => {
  if (!value) {
    return DEFAULT_DB_PORT;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) || parsed < 1 || parsed > 65535
    ? DEFAULT_DB_PORT
    : parsed;
};

export const buildTypeOrmOptions = (
  getEnv: EnvGetter,
): PostgresConnectionOptions => {
  const isProduction = getEnv('NODE_ENV') === 'production';

  // Off everywhere, so development builds its schema from the same migrations as production
  // and a branch cannot change a shared database by starting. DB_SYNCHRONIZE=true opts in.
  const synchronize = parseOptionalBoolean(getEnv('DB_SYNCHRONIZE')) ?? false;

  // Automatically execute pending idempotent migrations when synchronize is off;
  // allow explicit override via DB_MIGRATIONS_RUN=true|false.
  const migrationsRun =
    parseOptionalBoolean(getEnv('DB_MIGRATIONS_RUN')) ?? !synchronize;

  const useSsl = parseOptionalBoolean(getEnv('DB_SSL')) ?? isProduction;

  return {
    type: 'postgres',
    host: getEnv('DB_HOST'),
    port: parsePort(getEnv('DB_PORT')),
    username: getEnv('DB_USERNAME'),
    password: getEnv('DB_PASSWORD'),
    database: getEnv('DB_DATABASE'),
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    extra: {
      // ป้องกัน connection ค้างหรือโดนตัดเงียบๆ กับ Supabase Transaction Pooler (:6543)
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      keepAlive: true,
    },
    entities: [...ENTITIES],
    migrations: [...MIGRATIONS],
    synchronize,
    migrationsRun,
    namingStrategy: new SnakeNamingStrategy(),
  };
};
