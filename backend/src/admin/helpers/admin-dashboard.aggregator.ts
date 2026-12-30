import { InspectionJob } from '../../inspection-jobs/entities/inspection-job.entity';
import { InspectionRound } from '../../inspection-rounds/entities/inspection-round.entity';
import { DefectStatus } from '../../defects/entities/defect.entity';
import { Team } from '../../teams/entities/team.entity';

export interface DashboardDefect {
  status: string;
  severity: string;
  roundId: number;
  contractorName: string | null;
  subCategories: {
    name: string;
    nameEn: string | null;
    category: { name: string; nameEn: string | null } | null;
  }[];
}
import {
  BusinessTrendOverview,
  DashboardStatusCode,
  DashboardStatusCount,
  DashboardTaskItem,
  JobDefectCategoryItem,
  JobDefectResolution,
  JobDrilldownItem,
  MonthlyTrendItem,
  OperationalPipeline,
  PropertyTypeItem,
  TeamWorkloadItem,
  TrendItem,
} from '../dto/dashboard-response.dto';
import {
  isConstructionInspectionType,
  mapHouseTypeIcon,
  mapJobStatus,
  mapRoundStatus,
  toStatusBreakdown,
} from './admin-status.mapper';

const OTHER_CATEGORY_TH = 'หมวดหมู่อื่นๆ';
const OTHER_CATEGORY_EN = 'Other';

const MONTH_NAMES_TH = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const CATEGORY_COLORS = [
  '#3B82F6', // Blue
  '#F97316', // Orange
  '#10B981', // Emerald
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#EAB308', // Yellow
  '#06B6D4', // Cyan
  '#64748B', // Slate
];

export interface JobSummaryCounts {
  totalProjects: number;
  inProgress: number;
  singleHouse: number;
  townhouse: number;
  condo: number;
  construction: number;
  homeStatusBreakdown: DashboardStatusCount[];
  constructionStatusBreakdown: DashboardStatusCount[];
}

export interface JobDefectStats {
  categories: Map<string, number>;
  pending: number;
  repaired: number;
  verified: number;
  majorCount: number;
  minorCount: number;
  contractorName: string | null;
}

export interface DefectAggregationResult {
  totalDefects: number;
  overallCompletionRate: number;
  topDefectCategories: JobDefectCategoryItem[];
  overallDefectResolution: JobDefectResolution;
  jobDefectMap: Map<number, JobDefectStats>;
  categoryNamesEn: Map<string, string | null>;
}

export function summarizeJobs(allJobs: InspectionJob[]): JobSummaryCounts {
  const totalProjects = allJobs.length;
  let inProgress = 0;
  let singleHouse = 0;
  let townhouse = 0;
  let condo = 0;
  let construction = 0;
  const homeStatusCounts = new Map<DashboardStatusCode, number>();
  const constructionStatusCounts = new Map<DashboardStatusCode, number>();

  for (const job of allJobs) {
    if (job.status === 'Active' || job.status === 'Draft') {
      inProgress++;
    }

    const isConstruction = isConstructionInspectionType(job.inspectionType);
    if (isConstruction) {
      construction++;
    }

    const { statusCode } = mapJobStatus(job.status);
    const statusCounts = isConstruction
      ? constructionStatusCounts
      : homeStatusCounts;
    statusCounts.set(statusCode, (statusCounts.get(statusCode) ?? 0) + 1);

    const houseTypeName = job.houseType?.name ?? '';
    if (houseTypeName.includes('บ้านเดี่ยว')) {
      singleHouse++;
    } else if (
      houseTypeName.includes('ทาวน์โฮม') ||
      houseTypeName.includes('ทาวน์เฮาส์')
    ) {
      townhouse++;
    } else if (houseTypeName.includes('คอนโด')) {
      condo++;
    }
  }

  return {
    totalProjects,
    inProgress,
    singleHouse,
    townhouse,
    condo,
    construction,
    homeStatusBreakdown: toStatusBreakdown(homeStatusCounts),
    constructionStatusBreakdown: toStatusBreakdown(constructionStatusCounts),
  };
}

export function buildCalendarEvents(rounds: InspectionRound[]): number[] {
  return rounds
    .filter((round: InspectionRound): boolean => round.scheduledDate !== null)
    .map((round: InspectionRound): number => {
      const d = new Date(round.scheduledDate);
      return !isNaN(d.getTime())
        ? parseInt(
            d.toLocaleDateString('en-US', {
              day: 'numeric',
              timeZone: 'Asia/Bangkok',
            }),
            10,
          )
        : 0;
    })
    .filter((day) => day > 0);
}

export function buildRecentTasks(
  recentJobs: InspectionJob[],
): DashboardTaskItem[] {
  return recentJobs.map((job: InspectionJob): DashboardTaskItem => {
    let latestRound: InspectionRound | null = null;
    if (job.rounds && job.rounds.length > 0) {
      const activeRounds = job.rounds.filter((r) => r.status !== 'CANCELLED');
      if (activeRounds.length > 0) {
        const sortedRounds = [...activeRounds].sort(
          (a, b) => b.roundId - a.roundId,
        );
        latestRound = sortedRounds[0];
      }
    }

    const statusMapping = latestRound
      ? mapRoundStatus(latestRound.status, latestRound.roundNumber)
      : mapJobStatus(job.status);

    const iconMapping = mapHouseTypeIcon(job.houseType?.name ?? '');

    const firstTeamMember = latestRound?.teamMembers?.[0];
    const teamName: string =
      firstTeamMember?.team?.team_name ??
      firstTeamMember?.inspector?.team?.team_name ??
      'ยังไม่ระบุทีม';

    const customerName: string = job.customer?.fullName ?? 'ยังไม่ระบุลูกค้า';

    const referenceDate: Date = latestRound?.scheduledDate
      ? new Date(latestRound.scheduledDate)
      : new Date(job.createdAt);

    const isValidDate = !isNaN(referenceDate.getTime());
    const dateStr = isValidDate
      ? referenceDate.toLocaleDateString('th-TH', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          timeZone: 'Asia/Bangkok',
        })
      : 'ยังไม่ระบุวันที่';

    const timeStr = isValidDate
      ? referenceDate.toLocaleTimeString('th-TH', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'Asia/Bangkok',
        })
      : '';

    const meta = `${dateStr} • ${timeStr || 'ยังไม่ระบุเวลา'}`;

    const dayOfMonth = isValidDate
      ? parseInt(
          referenceDate.toLocaleDateString('en-US', {
            day: 'numeric',
            timeZone: 'Asia/Bangkok',
          }),
          10,
        )
      : 0;

    return {
      id: latestRound?.roundId ?? job.jobId,
      jobId: job.jobId ?? 0,
      inspectionType: job.inspectionType ?? '',
      title: job.projectName ?? 'ไม่ระบุโครงการ',
      meta,
      referenceDate: isValidDate ? referenceDate.toISOString() : null,
      status: statusMapping.displayStatus,
      statusCode: statusMapping.statusCode,
      roundNumber: latestRound?.roundNumber ?? null,
      statusBgClass: statusMapping.statusBgClass,
      statusTextColor: statusMapping.statusTextColor,
      icon: iconMapping.icon,
      avatarBgClass: iconMapping.avatarBgClass,
      avatarTextColor: iconMapping.avatarTextColor,
      day: dayOfMonth,
      team: teamName,
      customer: customerName,
      branchId: job.branchId,
      branchName: job.branch?.branchName ?? null,
    };
  });
}

export function buildBusinessTrends(
  allJobs: InspectionJob[],
  targetDate: Date,
): { monthlyTrends: MonthlyTrendItem[]; trends: BusinessTrendOverview } {
  const now = new Date(targetDate);

  // Weekly Trends (7 วันย้อนหลัง)
  const weeklyTrends: TrendItem[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const y = d.getFullYear();
    const m = d.getMonth();
    const day = d.getDate();
    const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const label = `${day} ${MONTH_NAMES_TH[m]}`;

    let homeCount = 0;
    let constCount = 0;
    for (const job of allJobs) {
      const jobDate = new Date(job.createdAt);
      if (
        jobDate.getFullYear() === y &&
        jobDate.getMonth() === m &&
        jobDate.getDate() === day
      ) {
        if (isConstructionInspectionType(job.inspectionType)) {
          constCount++;
        } else {
          homeCount++;
        }
      }
    }

    weeklyTrends.push({
      key,
      label,
      homeInspection: homeCount,
      construction: constCount,
      total: homeCount + constCount,
    });
  }

  // Monthly Trends (6 เดือนล่าสุด)
  const monthlyTrends: MonthlyTrendItem[] = [];
  const monthlyTrendItems: TrendItem[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
    const monthLabel = `${MONTH_NAMES_TH[m]} ${(y + 543) % 100}`;

    let homeCount = 0;
    let constCount = 0;
    for (const job of allJobs) {
      const jobDate = new Date(job.createdAt);
      if (jobDate.getFullYear() === y && jobDate.getMonth() === m) {
        if (isConstructionInspectionType(job.inspectionType)) {
          constCount++;
        } else {
          homeCount++;
        }
      }
    }

    monthlyTrendItems.push({
      key: monthKey,
      label: monthLabel,
      homeInspection: homeCount,
      construction: constCount,
      total: homeCount + constCount,
    });

    monthlyTrends.push({
      monthKey,
      monthLabel,
      homeInspection: homeCount,
      construction: constCount,
      total: homeCount + constCount,
    });
  }

  // Yearly Trends (5 ปีย้อนหลัง)
  const yearlyTrends: TrendItem[] = [];
  for (let i = 4; i >= 0; i--) {
    const y = now.getFullYear() - i;
    const key = String(y);
    const label = `${y + 543}`;

    let homeCount = 0;
    let constCount = 0;
    for (const job of allJobs) {
      const jobDate = new Date(job.createdAt);
      if (jobDate.getFullYear() === y) {
        if (isConstructionInspectionType(job.inspectionType)) {
          constCount++;
        } else {
          homeCount++;
        }
      }
    }

    yearlyTrends.push({
      key,
      label,
      homeInspection: homeCount,
      construction: constCount,
      total: homeCount + constCount,
    });
  }

  return {
    monthlyTrends,
    trends: {
      weekly: weeklyTrends,
      monthly: monthlyTrendItems,
      yearly: yearlyTrends,
    },
  };
}

export function buildLatestRoundMap(
  allJobs: InspectionJob[],
): Map<number, InspectionRound> {
  const latestRoundMap = new Map<number, InspectionRound>();
  for (const job of allJobs) {
    if (job.rounds && job.rounds.length > 0) {
      const activeRounds = job.rounds.filter((r) => r.status !== 'CANCELLED');
      if (activeRounds.length > 0) {
        const sortedRounds = [...activeRounds].sort(
          (a, b) => b.roundNumber - a.roundNumber || b.roundId - a.roundId,
        );
        latestRoundMap.set(job.jobId, sortedRounds[0]);
      }
    }
  }
  return latestRoundMap;
}

export function aggregateDefects(
  defects: DashboardDefect[],
  jobIdByRound: Map<number, number>,
): DefectAggregationResult {
  let totalDefects = 0;
  let totalVerified = 0;
  let globalPending = 0;
  let globalRepaired = 0;
  const globalCategories = new Map<string, number>();
  const categoryNamesEn = new Map<string, string | null>([
    [OTHER_CATEGORY_TH, OTHER_CATEGORY_EN],
  ]);

  const registerCategoryName = (sub: {
    name?: string | null;
    nameEn?: string | null;
    category?: { name?: string | null; nameEn?: string | null } | null;
  }): string => {
    const name = sub.category?.name || sub.name || OTHER_CATEGORY_TH;
    if (!categoryNamesEn.has(name)) {
      categoryNamesEn.set(
        name,
        sub.category?.name ? sub.category.nameEn || null : sub.nameEn || null,
      );
    }
    return name;
  };

  const jobDefectMap = new Map<number, JobDefectStats>();

  for (const defect of defects) {
    const jobId = jobIdByRound.get(defect.roundId);
    if (!jobId) continue;

    totalDefects++;
    const statusLower = (defect.status || '').toLowerCase();
    const isVerified =
      statusLower === String(DefectStatus.VERIFIED) ||
      statusLower === 'verified';
    const isRepaired =
      statusLower === String(DefectStatus.REPAIRED) ||
      statusLower === 'repaired';

    if (isVerified) {
      totalVerified++;
    } else if (isRepaired) {
      globalRepaired++;
    } else {
      globalPending++;
    }

    if (!jobDefectMap.has(jobId)) {
      jobDefectMap.set(jobId, {
        categories: new Map<string, number>(),
        pending: 0,
        repaired: 0,
        verified: 0,
        majorCount: 0,
        minorCount: 0,
        contractorName: defect.contractorName,
      });
    }

    const entry = jobDefectMap.get(jobId)!;
    if (isVerified) {
      entry.verified++;
    } else if (isRepaired) {
      entry.repaired++;
    } else {
      entry.pending++;
    }

    if (defect.severity?.toLowerCase() === 'major') {
      entry.majorCount++;
    } else {
      entry.minorCount++;
    }

    const seenCategories = new Set<string>();
    if (defect.subCategories && defect.subCategories.length > 0) {
      for (const sub of defect.subCategories) {
        seenCategories.add(registerCategoryName(sub));
      }
    }
    if (seenCategories.size === 0) {
      seenCategories.add(OTHER_CATEGORY_TH);
    }

    for (const catName of seenCategories) {
      globalCategories.set(catName, (globalCategories.get(catName) || 0) + 1);
      entry.categories.set(catName, (entry.categories.get(catName) || 0) + 1);
    }
  }

  const overallCompletionRate =
    totalDefects > 0 ? Math.round((totalVerified / totalDefects) * 100) : 0;

  const sortedGlobalCategories = Array.from(globalCategories.entries()).sort(
    (a, b) => b[1] - a[1],
  );
  const totalCatPoints = sortedGlobalCategories.reduce(
    (sum, [, count]) => sum + count,
    0,
  );

  const top5 = sortedGlobalCategories.slice(0, 5);
  const restCount = sortedGlobalCategories
    .slice(5)
    .reduce((sum, [, count]) => sum + count, 0);

  const topDefectCategories: JobDefectCategoryItem[] = top5.map(
    ([catName, count], idx) => ({
      categoryId: idx + 1,
      categoryName: catName,
      categoryNameEn: categoryNamesEn.get(catName) ?? null,
      count,
      percentage:
        totalCatPoints > 0 ? Math.round((count / totalCatPoints) * 100) : 0,
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    }),
  );

  if (restCount > 0) {
    topDefectCategories.push({
      categoryId: 6,
      categoryName: OTHER_CATEGORY_TH,
      categoryNameEn: OTHER_CATEGORY_EN,
      count: restCount,
      percentage:
        totalCatPoints > 0 ? Math.round((restCount / totalCatPoints) * 100) : 0,
      color: '#94A3B8',
    });
  }

  return {
    totalDefects,
    overallCompletionRate,
    topDefectCategories,
    overallDefectResolution: {
      pending: globalPending,
      repaired: globalRepaired,
      verified: totalVerified,
      total: totalDefects,
      completionRate: overallCompletionRate,
    },
    jobDefectMap,
    categoryNamesEn,
  };
}

export function buildOperationalPipeline(
  allJobs: InspectionJob[],
  latestRoundMap: Map<number, InspectionRound>,
): {
  operationalPipeline: OperationalPipeline;
  avgCompletionScore: number | null;
  pendingApprovalCount: number;
  completedCount: number;
} {
  let unassignedCount = 0;
  let scheduledCount = 0;
  let pendingApprovalCount = 0;
  let completedCount = 0;
  let totalScoreSum = 0;
  let scoreJobCount = 0;

  for (const job of allJobs) {
    const latestRound = latestRoundMap.get(job.jobId);
    const roundStatus = latestRound?.status?.toUpperCase() || '';
    const jobStatus = job.status;
    const isSubmittedOrApproved =
      roundStatus === 'SUBMITTED' ||
      roundStatus === 'PENDING_APPROVAL' ||
      roundStatus === 'APPROVED' ||
      roundStatus === 'COMPLETED' ||
      jobStatus === 'Completed' ||
      latestRound?.submittedAt != null;

    if (
      isSubmittedOrApproved &&
      latestRound?.completionPercent != null &&
      latestRound.completionPercent > 0
    ) {
      totalScoreSum += latestRound.completionPercent;
      scoreJobCount++;
    }

    if (jobStatus === 'Completed' || roundStatus === 'APPROVED') {
      completedCount++;
    } else if (
      roundStatus === 'SUBMITTED' ||
      roundStatus === 'PENDING_APPROVAL' ||
      jobStatus === 'Pending' ||
      jobStatus === 'Locked'
    ) {
      pendingApprovalCount++;
    } else if (
      roundStatus === 'SCHEDULED' ||
      roundStatus === 'IN_PROGRESS' ||
      jobStatus === 'Active'
    ) {
      scheduledCount++;
    } else {
      unassignedCount++;
    }
  }

  const totalPipeline = allJobs.length || 1;
  const operationalPipeline: OperationalPipeline = {
    unassignedCount,
    scheduledCount,
    pendingApprovalCount,
    completedCount,
    total: allJobs.length,
    stages: [
      {
        key: 'unassigned',
        labelTh: 'รอนัดหมาย / ร่าง',
        labelEn: 'Draft / Unassigned',
        count: unassignedCount,
        percentage: Math.round((unassignedCount / totalPipeline) * 100),
        color: '#94A3B8',
        icon: 'edit_note',
        hint: 'งานเปิดใหม่ยังไม่ได้นัดตรวจ',
      },
      {
        key: 'scheduled',
        labelTh: 'อยู่ระหว่างนัดตรวจ',
        labelEn: 'Scheduled / In Progress',
        count: scheduledCount,
        percentage: Math.round((scheduledCount / totalPipeline) * 100),
        color: '#3B82F6',
        icon: 'event_available',
        hint: 'ลงตารางตรวจหน้างานแล้ว',
      },
      {
        key: 'pendingApproval',
        labelTh: 'รออนุมัติเล่มรายงาน',
        labelEn: 'Pending Review',
        count: pendingApprovalCount,
        percentage: Math.round((pendingApprovalCount / totalPipeline) * 100),
        color: '#F59E0B',
        icon: 'pending_actions',
        hint: 'ตรวจเสร็จ รอออกรายงานส่งมอบ',
      },
      {
        key: 'completed',
        labelTh: 'ส่งมอบเล่มสำเร็จ',
        labelEn: 'Completed',
        count: completedCount,
        percentage: Math.round((completedCount / totalPipeline) * 100),
        color: '#10B981',
        icon: 'verified',
        hint: 'ปิดงานและส่งมอบเล่มแล้ว',
      },
    ],
  };

  return {
    operationalPipeline,
    avgCompletionScore:
      scoreJobCount > 0 ? Math.round(totalScoreSum / scoreJobCount) : null,
    pendingApprovalCount,
    completedCount,
  };
}

export function buildJobDrilldowns(
  allJobs: InspectionJob[],
  latestRoundMap: Map<number, InspectionRound>,
  jobDefectMap: Map<number, JobDefectStats>,
  categoryNamesEn: Map<string, string | null>,
): JobDrilldownItem[] {
  return allJobs.map((job) => {
    const entry = jobDefectMap.get(job.jobId);
    const pending = entry?.pending || 0;
    const repaired = entry?.repaired || 0;
    const verified = entry?.verified || 0;
    const total = pending + repaired + verified;
    const completionRate = total > 0 ? Math.round((verified / total) * 100) : 0;
    const latestRound = latestRoundMap.get(job.jobId);

    const defectCategories: JobDefectCategoryItem[] = [];
    if (entry && entry.categories.size > 0) {
      let colorIdx = 0;
      let sumCat = 0;
      for (const count of entry.categories.values()) sumCat += count;

      entry.categories.forEach((count, catName) => {
        defectCategories.push({
          categoryId: colorIdx + 1,
          categoryName: catName,
          categoryNameEn: categoryNamesEn.get(catName) ?? null,
          count,
          percentage: sumCat > 0 ? Math.round((count / sumCat) * 100) : 0,
          color: CATEGORY_COLORS[colorIdx % CATEGORY_COLORS.length],
        });
        colorIdx++;
      });
    }

    defectCategories.sort((a, b) => b.count - a.count);

    const { statusCode } = mapJobStatus(job.status);
    const firstMember = latestRound?.teamMembers?.[0];
    const inspectorName =
      firstMember?.inspector?.fullName ?? firstMember?.team?.team_name ?? null;

    const roundStatus = latestRound?.status?.toUpperCase() || '';
    const isSubmittedOrApproved =
      roundStatus === 'SUBMITTED' ||
      roundStatus === 'PENDING_APPROVAL' ||
      roundStatus === 'APPROVED' ||
      roundStatus === 'COMPLETED' ||
      job.status === 'Completed' ||
      latestRound?.submittedAt != null;

    return {
      jobId: job.jobId,
      title: job.projectName ?? 'ไม่ระบุโครงการ',
      customerName: job.customer?.fullName ?? 'ลูกค้าทั่วไป',
      inspectionType: job.inspectionType ?? 'ตรวจบ้าน',
      status: job.status,
      statusCode,
      contractorName: entry?.contractorName ?? null,
      inspectorName,
      completionScore: isSubmittedOrApproved
        ? (latestRound?.completionPercent ?? null)
        : null,
      roundNumber: latestRound?.roundNumber ?? null,
      totalRounds: job.rounds?.length ?? 1,
      majorCount: entry?.majorCount || 0,
      minorCount: entry?.minorCount || 0,
      defectCategories,
      resolution: {
        pending,
        repaired,
        verified,
        total,
        completionRate,
      },
    };
  });
}

export function buildTeamWorkloads(
  allActiveTeams: Team[],
  allJobs: InspectionJob[],
  latestRoundMap: Map<number, InspectionRound>,
  jobDefectMap: Map<number, JobDefectStats>,
): TeamWorkloadItem[] {
  const teamMap = new Map<
    number,
    {
      teamName: string;
      scheduled: number;
      inProgress: number;
      pendingApproval: number;
      completed: number;
      total: number;
    }
  >();

  for (const team of allActiveTeams) {
    teamMap.set(team.team_Id, {
      teamName: team.team_name,
      scheduled: 0,
      inProgress: 0,
      pendingApproval: 0,
      completed: 0,
      total: 0,
    });
  }

  for (const job of allJobs) {
    const sortedRounds = [...(job.rounds || [])].sort(
      (a, b) => b.roundNumber - a.roundNumber || b.roundId - a.roundId,
    );
    let foundTeamId: number | undefined;

    for (const round of sortedRounds) {
      for (const member of round.teamMembers || []) {
        const tId = member.team?.team_Id ?? member.inspector?.team?.team_Id;
        if (tId) {
          foundTeamId = tId;
          break;
        }
      }
      if (foundTeamId) break;
    }

    if (foundTeamId && teamMap.has(foundTeamId)) {
      const t = teamMap.get(foundTeamId)!;
      const latestRound = latestRoundMap.get(job.jobId);
      const roundStatus = latestRound?.status?.toUpperCase() || '';
      const defectEntry = jobDefectMap.get(job.jobId);
      const hasRecordedDefects =
        defectEntry != null &&
        defectEntry.pending + defectEntry.repaired + defectEntry.verified > 0;

      if (
        job.status === 'Completed' ||
        roundStatus === 'APPROVED' ||
        roundStatus === 'COMPLETED'
      ) {
        t.completed++;
        t.total++;
      } else if (
        roundStatus === 'SUBMITTED' ||
        roundStatus === 'PENDING_APPROVAL' ||
        job.status === 'Pending' ||
        job.status === 'Locked'
      ) {
        t.pendingApproval++;
        t.total++;
      } else if (
        roundStatus === 'IN_PROGRESS' ||
        hasRecordedDefects ||
        latestRound?.inspectedAt != null
      ) {
        t.inProgress++;
        t.total++;
      } else {
        t.scheduled++;
        t.total++;
      }
    }
  }

  return Array.from(teamMap.entries()).map(([teamId, data]) => ({
    teamId,
    teamName: data.teamName,
    scheduledCount: data.scheduled,
    inProgressCount: data.inProgress,
    pendingApprovalCount: data.pendingApproval,
    completedCount: data.completed,
    totalCount: data.total,
  }));
}

export function buildPropertyTypes(
  summary: Pick<
    JobSummaryCounts,
    'totalProjects' | 'singleHouse' | 'townhouse' | 'condo' | 'construction'
  >,
): PropertyTypeItem[] {
  const totalTypes = summary.totalProjects || 1;
  return [
    {
      name: 'บ้านเดี่ยว',
      count: summary.singleHouse,
      percentage: Math.round((summary.singleHouse / totalTypes) * 100),
      color: '#3B82F6',
    },
    {
      name: 'ทาวน์โฮม',
      count: summary.townhouse,
      percentage: Math.round((summary.townhouse / totalTypes) * 100),
      color: '#10B981',
    },
    {
      name: 'คอนโดมิเนียม',
      count: summary.condo,
      percentage: Math.round((summary.condo / totalTypes) * 100),
      color: '#F97316',
    },
    {
      name: 'งานก่อสร้าง/อื่นๆ',
      count: summary.construction,
      percentage: Math.round((summary.construction / totalTypes) * 100),
      color: '#8B5CF6',
    },
  ];
}
