import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, FindOptionsWhere, Not } from 'typeorm';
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
  DashboardDefect,
  summarizeJobs,
} from './helpers/admin-dashboard.aggregator';

interface DashboardDefectRow {
  defectId: number;
  status: string;
  severity: string;
  roundId: number;
  contractorName: string | null;
  subName: string | null;
  subNameEn: string | null;
  categoryName: string | null;
  categoryNameEn: string | null;
}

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

  // Plain rows: the dashboard reads every open defect, and building entities for them took most of the request.
  private async findDefectsOfRounds(
    roundIds: number[],
  ): Promise<DashboardDefect[]> {
    if (roundIds.length === 0) return [];
    const rows = await this.defectsRepo
      .createQueryBuilder('defect')
      .leftJoin('defect.round', 'round')
      .leftJoin('defect.subCategories', 'sub')
      .leftJoin('sub.category', 'category')
      .leftJoin('defect.updatedBy', 'contractor')
      .select('defect.defectId', 'defectId')
      .addSelect('defect.status', 'status')
      .addSelect('defect.severity', 'severity')
      .addSelect('round.roundId', 'roundId')
      .addSelect(
        'COALESCE(contractor.companyName, contractor.fullName)',
        'contractorName',
      )
      .addSelect('sub.name', 'subName')
      .addSelect('sub.nameEn', 'subNameEn')
      .addSelect('category.name', 'categoryName')
      .addSelect('category.nameEn', 'categoryNameEn')
      .where('round.roundId IN (:...roundIds)', { roundIds })
      .orderBy('defect.defectId', 'ASC')
      .getRawMany<DashboardDefectRow>();

    const defects = new Map<number, DashboardDefect>();
    for (const row of rows) {
      let defect = defects.get(row.defectId);
      if (!defect) {
        const { status, severity, roundId, contractorName } = row;
        defect = {
          status,
          severity,
          roundId,
          contractorName,
          subCategories: [],
        };
        defects.set(row.defectId, defect);
      }
      if (row.subName !== null) {
        defect.subCategories.push({
          name: row.subName,
          nameEn: row.subNameEn,
          category: row.categoryName
            ? { name: row.categoryName, nameEn: row.categoryNameEn }
            : null,
        });
      }
    }
    return [...defects.values()];
  }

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

    const teamWhere: FindOptionsWhere<Team> = { status: 'active' };
    if (selectedBranchId) {
      teamWhere.branchId = selectedBranchId;
    }

    // ยิง query หลักแบบขนานลด round-trip กับ Supabase
    const [branchRows, allJobs, rounds, allActiveTeams] = await Promise.all([
      this.branchRepo.find({
        where: { status: 'active' },
        select: { branchId: true, branchName: true },
        order: { branchName: 'ASC' },
      }),
      this.jobsRepo.find({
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
      }),
      this.roundsRepo.find({
        where: roundWhere,
        select: { roundId: true, scheduledDate: true },
        order: { scheduledDate: 'ASC' },
      }),
      this.teamsRepo.find({
        where: teamWhere,
        select: { team_Id: true, team_name: true },
        order: { team_name: 'ASC' },
      }),
    ]);

    const branches: DashboardBranchOption[] = branchRows.map((branch) => ({
      id: branch.branchId,
      name: branch.branchName ?? `Branch ${branch.branchId}`,
    }));

    const jobSummary = summarizeJobs(allJobs);
    const calendarEvents = buildCalendarEvents(rounds);
    const tasks = buildRecentTasks(allJobs.slice(0, 15));
    const { monthlyTrends, trends } = buildBusinessTrends(allJobs, targetDate);

    const latestRoundMap = buildLatestRoundMap(allJobs);
    const latestRoundIds = Array.from(latestRoundMap.values())
      .map((r) => r.roundId)
      .filter((id): id is number => typeof id === 'number' && id > 0);

    const defects = await this.findDefectsOfRounds(latestRoundIds);
    const jobIdByRound = new Map(
      [...latestRoundMap].map(([jobId, round]) => [round.roundId, jobId]),
    );

    const defectStats = aggregateDefects(defects, jobIdByRound);
    const pipeline = buildOperationalPipeline(allJobs, latestRoundMap);
    const jobDrilldowns = buildJobDrilldowns(
      allJobs,
      latestRoundMap,
      defectStats.jobDefectMap,
      defectStats.categoryNamesEn,
    );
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
    const [allJobs, allRounds] = await Promise.all([
      this.jobsRepo.find({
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
      }),
      this.roundsRepo.find({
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
      }),
    ]);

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
