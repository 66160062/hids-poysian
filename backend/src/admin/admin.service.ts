import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, FindOptionsWhere, In, Not } from 'typeorm';
import { InspectionJob } from '../inspection-jobs/entities/inspection-job.entity';
import { InspectionRound } from '../inspection-rounds/entities/inspection-round.entity';
import { Defect } from '../defects/entities/defect.entity';
import { Branch } from '../branches/entities/branch.entity';
import { Team } from '../teams/entities/team.entity';
import {
  DashboardBranchOption,
  DashboardResponse,
} from './dto/dashboard-response.dto';
import { WorkListResponse } from './dto/work-list-response.dto';
import { buildWorkListItems } from './helpers/admin-status.mapper';
import {
  aggregateDefects,
  buildBusinessTrends,
  buildCalendarEvents,
  buildJobDrilldowns,
  buildLatestRoundMap,
  buildOperationalPipeline,
  buildPropertyTypes,
  buildRecentTasks,
  buildTeamWorkloads,
  summarizeJobs,
} from './helpers/admin-dashboard.aggregator';

/**
 * AdminService — ดึงข้อมูลสถิติสำหรับหน้า Admin Dashboard และ Work List
 * แยก pure aggregation/mapping logic ไปไว้ใน `helpers/` เพื่อให้อ่านและทดสอบได้ง่าย
 */
@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(InspectionJob)
    private readonly jobsRepo: Repository<InspectionJob>,
    @InjectRepository(InspectionRound)
    private readonly roundsRepo: Repository<InspectionRound>,
    @InjectRepository(Defect)
    private readonly defectsRepo: Repository<Defect>,
    @InjectRepository(Branch)
    private readonly branchRepo: Repository<Branch>,
    @InjectRepository(Team)
    private readonly teamsRepo: Repository<Team>,
  ) {}

  /**
   * ดึงข้อมูล Dashboard สถิติรวมและรายการงานในเดือนที่ระบุ
   */
  async getDashboardData(
    dateString?: string,
    branchId?: number,
  ): Promise<DashboardResponse> {
    const selectedBranchId =
      typeof branchId === 'number' && Number.isInteger(branchId) && branchId > 0
        ? branchId
        : undefined;
    const jobWhere: FindOptionsWhere<InspectionJob> | undefined =
      selectedBranchId ? { branchId: selectedBranchId } : undefined;

    const branchRows = await this.branchRepo.find({
      where: { status: 'active' },
      select: { branchId: true, branchName: true },
      order: { branchName: 'ASC' },
    });
    const branches: DashboardBranchOption[] = branchRows.map((branch) => ({
      id: branch.branchId,
      name: branch.branchName ?? `Branch ${branch.branchId}`,
    }));

    const allJobs = await this.jobsRepo.find({
      where: jobWhere,
      relations: [
        'customer',
        'houseType',
        'branch',
        'rounds',
        'rounds.teamMembers',
        'rounds.teamMembers.inspector',
        'rounds.teamMembers.inspector.team',
        'rounds.teamMembers.team',
      ],
      select: {
        jobId: true,
        projectName: true,
        status: true,
        inspectionType: true,
        branchId: true,
        createdAt: true,
        customer: { customerId: true, fullName: true },
        houseType: { house_type_id: true, name: true },
        branch: { branchId: true, branchName: true },
        rounds: {
          roundId: true,
          roundNumber: true,
          status: true,
          scheduledDate: true,
          inspectedAt: true,
          submittedAt: true,
          completionPercent: true,
          teamMembers: {
            id: true,
            inspector: {
              id: true,
              fullName: true,
              team: { team_Id: true, team_name: true },
            },
            team: { team_Id: true, team_name: true },
          },
        },
      },
      order: { createdAt: 'DESC' },
    });

    const jobSummary = summarizeJobs(allJobs);

    const targetDate = dateString ? new Date(dateString) : new Date();
    const startOfMonth = new Date(
      targetDate.getFullYear(),
      targetDate.getMonth(),
      1,
      0,
      0,
      0,
      0,
    );
    const endOfMonth = new Date(
      targetDate.getFullYear(),
      targetDate.getMonth() + 1,
      0,
      23,
      59,
      59,
      999,
    );

    const roundWhere: FindOptionsWhere<InspectionRound> = selectedBranchId
      ? {
          scheduledDate: Between(startOfMonth, endOfMonth),
          status: Not('CANCELLED'),
          job: { branchId: selectedBranchId },
        }
      : {
          scheduledDate: Between(startOfMonth, endOfMonth),
          status: Not('CANCELLED'),
        };

    const rounds = await this.roundsRepo.find({
      where: roundWhere,
      select: { roundId: true, scheduledDate: true },
      order: { scheduledDate: 'ASC' },
    });

    const calendarEvents = buildCalendarEvents(rounds);
    const tasks = buildRecentTasks(allJobs.slice(0, 15));
    const { monthlyTrends, trends } = buildBusinessTrends(allJobs, targetDate);

    const latestRoundMap = buildLatestRoundMap(allJobs);
    const latestRoundIds = Array.from(latestRoundMap.values())
      .map((r) => r.roundId)
      .filter((id): id is number => typeof id === 'number' && id > 0);

    const defects =
      latestRoundIds.length > 0
        ? await this.defectsRepo.find({
            where: { round: { roundId: In(latestRoundIds) } },
            relations: [
              'round',
              'round.job',
              'subCategories',
              'subCategories.category',
              'updatedBy',
            ],
            select: {
              defectId: true,
              status: true,
              severity: true,
              round: { roundId: true, job: { jobId: true } },
              subCategories: {
                subCategoryId: true,
                name: true,
                nameEn: true,
                category: { categoryId: true, name: true, nameEn: true },
              },
              updatedBy: {
                contractorId: true,
                fullName: true,
                companyName: true,
              },
            },
          })
        : [];

    const defectStats = aggregateDefects(defects);
    const pipeline = buildOperationalPipeline(allJobs, latestRoundMap);
    const jobDrilldowns = buildJobDrilldowns(
      allJobs,
      latestRoundMap,
      defectStats.jobDefectMap,
      defectStats.categoryNamesEn,
    );

    const teamWhere: FindOptionsWhere<Team> = { status: 'active' };
    if (selectedBranchId) {
      teamWhere.branchId = selectedBranchId;
    }
    const allActiveTeams = await this.teamsRepo.find({
      where: teamWhere,
      select: { team_Id: true, team_name: true },
      order: { team_name: 'ASC' },
    });

    const teamWorkloads = buildTeamWorkloads(
      allActiveTeams,
      allJobs,
      latestRoundMap,
      defectStats.jobDefectMap,
    );
    const propertyTypes = buildPropertyTypes(jobSummary);

    return {
      ...jobSummary,
      totalDefects: defectStats.totalDefects,
      overallCompletionRate: defectStats.overallCompletionRate,
      branches,
      calendarEvents,
      tasks,
      monthlyTrends,
      trends,
      jobDrilldowns,
      teamWorkloads,
      propertyTypes,
      topDefectCategories: defectStats.topDefectCategories,
      overallDefectResolution: defectStats.overallDefectResolution,
      operationalPipeline: pipeline.operationalPipeline,
      avgCompletionScore: pipeline.avgCompletionScore,
      scheduledThisMonth: rounds.length,
      pendingApprovalCount: pipeline.pendingApprovalCount,
      completedCount: pipeline.completedCount,
      deliverySuccessRate:
        jobSummary.totalProjects > 0
          ? Math.round(
              (pipeline.completedCount / jobSummary.totalProjects) * 100,
            )
          : 0,
    };
  }

  /**
   * ดึงข้อมูลรายการทำงานทั้งหมดสำหรับหน้า Admin Work List
   */
  async getAllWorkList(): Promise<WorkListResponse> {
    const allJobs = await this.jobsRepo.find({
      relations: ['customer', 'houseType'],
      select: {
        jobId: true,
        projectName: true,
        status: true,
        usableArea: true,
        createdAt: true,
        customer: { customerId: true, fullName: true },
        houseType: { house_type_id: true, name: true },
      },
      order: { createdAt: 'DESC' },
    });

    const allRounds = await this.roundsRepo.find({
      relations: [
        'job',
        'teamMembers',
        'teamMembers.inspector',
        'teamMembers.inspector.team',
        'teamMembers.team',
      ],
      select: {
        roundId: true,
        roundNumber: true,
        status: true,
        scheduledDate: true,
        job: { jobId: true },
        teamMembers: {
          id: true,
          inspector: {
            id: true,
            team: { team_Id: true, team_name: true },
          },
          team: { team_Id: true, team_name: true },
        },
      },
      order: { scheduledDate: 'DESC' },
    });

    return buildWorkListItems(allJobs, allRounds);
  }

  /**
   * Sync existing jobs with their latest rounds to fix DB inconsistencies
   */
  async syncJobStatuses(): Promise<{ synced: number }> {
    const jobs = await this.jobsRepo.find({
      relations: ['rounds'],
      select: {
        jobId: true,
        status: true,
        completedAt: true,
        rounds: {
          roundId: true,
          status: true,
          approvedAt: true,
        },
      },
    });
    let count = 0;

    for (const job of jobs) {
      if (!job.rounds || job.rounds.length === 0) continue;

      const sortedRounds = [...job.rounds].sort(
        (a, b) => b.roundId - a.roundId,
      );
      const latestRound = sortedRounds[0];

      let newStatus = job.status;
      if (
        latestRound.status === 'APPROVED' ||
        latestRound.status === 'COMPLETED'
      ) {
        newStatus = job.status === 'Completed' ? 'Completed' : 'Active';
      } else if (latestRound.status === 'SUBMITTED') {
        newStatus = 'Pending';
      } else if (
        latestRound.status === 'Active' ||
        latestRound.status === 'SCHEDULED' ||
        latestRound.status === 'DRAFT'
      ) {
        newStatus = 'Active';
      }

      const newCompletedAt =
        newStatus === 'Completed'
          ? (job.completedAt ?? latestRound.approvedAt ?? null)
          : null;

      if (
        job.status !== newStatus ||
        job.completedAt?.getTime() !== newCompletedAt?.getTime()
      ) {
        job.status = newStatus;
        job.completedAt = newCompletedAt;
        await this.jobsRepo.save(job);
        count++;
      }
    }

    return { synced: count };
  }
}
