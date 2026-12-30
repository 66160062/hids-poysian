import { Module } from '@nestjs/common';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { InspectionJobsModule } from './inspection-jobs/inspection-jobs.module';
import { CustomersModule } from './customers/customers.module';
import { AddressesModule } from './addresses/addresses.module';
import { HouseTypesModule } from './house-types/house-types.module';
import { DefectsModule } from './defects/defects.module';
import { DefectSubCategoriesModule } from './defect-sub-categories/defect-sub-categories.module';
import { DefectCategoriesModule } from './defect-categories/defect-categories.module';
import { InspectionTeamMembersModule } from './inspection-team-members/inspection-team-members.module';
import { TeamsModule } from './teams/teams.module';
import { ContractorModule } from './contractor/contractor.module';
import { RepairRecordsModule } from './repair-records/repair-records.module';
import { InspectionRoundsModule } from './inspection-rounds/inspection-rounds.module';
import { SummaryTemplateOptionsModule } from './summary-template-options/summary-template-options.module';
import { SummaryTemplatesModule } from './summary-templates/summary-templates.module';
import { InspectionSummaryItemsModule } from './inspection-summary-items/inspection-summary-items.module';
import { FloorModule } from './floor/floor.module';
import { SubRoomsModule } from './sub-rooms/sub-rooms.module';
import { RoomsModule } from './rooms/rooms.module';
import { DailyReportsModule } from './daily-reports/daily-reports.module';
import { AdminModule } from './admin/admin.module';
import { ConstructionDailyReportsModule } from './construction-daily-reports/construction-daily-reports.module';
import { RatingsModule } from './ratings/ratings.module';
import { NotificationsModule } from './notifications/notifications.module';
import { BranchesModule } from './branches/branches.module';
import { MailModule } from './mail/mail.module';
import { StorageModule } from './storage/storage.module';
import { ActivityLogsModule } from './activity-logs/activity-logs.module';
import { ReportsModule } from './reports/reports.module';
import { AiSummaryModule } from './ai-summary/ai-summary.module';
import { TranslateModule } from './translate/translate.module';
import { HousePlansModule } from './house-plans/house-plans.module';
import { AssignmentsModule } from './assignments/assignments.module';
import { buildTypeOrmOptions } from './database/typeorm.config';
import { validateEnv } from './config/env.validation';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService): TypeOrmModuleOptions =>
        buildTypeOrmOptions((key: string) => configService.get<string>(key)),
      inject: [ConfigService],
    }),
    StorageModule,
    AiSummaryModule,
    TranslateModule,
    ReportsModule,
    ActivityLogsModule,
    AuthModule,
    UsersModule,
    InspectionJobsModule,
    CustomersModule,
    AddressesModule,
    HouseTypesModule,
    DefectsModule,
    DefectSubCategoriesModule,
    DefectCategoriesModule,
    InspectionTeamMembersModule,
    TeamsModule,
    ContractorModule,
    RepairRecordsModule,
    InspectionRoundsModule,
    SummaryTemplateOptionsModule,
    SummaryTemplatesModule,
    InspectionSummaryItemsModule,
    FloorModule,
    SubRoomsModule,
    RoomsModule,
    DailyReportsModule,
    AdminModule,
    ConstructionDailyReportsModule,
    RatingsModule,
    NotificationsModule,
    BranchesModule,
    MailModule,
    HousePlansModule,
    AssignmentsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
