import { InspectionJob } from '../../inspection-jobs/entities/inspection-job.entity';
import { InspectionRound } from '../../inspection-rounds/entities/inspection-round.entity';
import {
  DashboardStatusCode,
  DashboardStatusCount,
} from '../dto/dashboard-response.dto';
import { WorkListItem } from '../dto/work-list-response.dto';

/** ลำดับการแสดงผลสถานะงานใต้ตัวเลขรวมในการ์ดสรุป */
const STATUS_DISPLAY_ORDER: DashboardStatusCode[] = [
  'IN_PROGRESS',
  'PENDING_APPROVAL',
  'COMPLETED',
  'CANCELLED',
  'DRAFT',
];

/** ข้อความไทยของแต่ละสถานะ — Frontend แปลจาก statusCode เอง ส่วนนี้คงไว้ให้ field `status` เดิม */
const STATUS_LABEL_TH: Record<DashboardStatusCode, string> = {
  IN_PROGRESS: 'กำลังดำเนินการ',
  PENDING_APPROVAL: 'รออนุมัติ',
  COMPLETED: 'เสร็จสิ้น',
  CANCELLED: 'ยกเลิก',
  DRAFT: 'ร่าง',
};

export interface StatusDisplayInfo {
  displayStatus: string;
  statusCode: DashboardStatusCode;
  statusBgClass: string;
  statusTextColor: string;
}

export interface HouseTypeIconInfo {
  icon: string;
  avatarBgClass: string;
  avatarTextColor: string;
}

export function isConstructionInspectionType(
  inspectionType?: string | null,
): boolean {
  const value = inspectionType || '';
  return (
    value === 'CONSTRUCTION_INSPECTION' ||
    value === 'ตรวจก่อสร้าง' ||
    value === 'Construction' ||
    value === 'งานก่อสร้าง'
  );
}

/**
 * แปลง Map<สถานะ, จำนวน> เป็น array ที่เรียงลำดับตาม STATUS_DISPLAY_ORDER
 */
export function toStatusBreakdown(
  counts: Map<DashboardStatusCode, number>,
): DashboardStatusCount[] {
  return STATUS_DISPLAY_ORDER.filter((code) => counts.has(code)).map(
    (code) => ({
      status: STATUS_LABEL_TH[code],
      statusCode: code,
      count: counts.get(code) ?? 0,
    }),
  );
}

/**
 * Map สถานะของ InspectionRound → สีและข้อความที่ Frontend ต้องใช้
 */
export function mapRoundStatus(
  status: string,
  roundNumber?: number,
): StatusDisplayInfo {
  if (status === 'COMPLETED' || status === 'APPROVED') {
    return {
      displayStatus: roundNumber
        ? `${STATUS_LABEL_TH.COMPLETED} ${roundNumber}`
        : STATUS_LABEL_TH.COMPLETED,
      statusCode: 'COMPLETED',
      statusBgClass: 'bg-green-1',
      statusTextColor: 'positive',
    };
  }
  if (status === 'SUBMITTED') {
    return {
      displayStatus: STATUS_LABEL_TH.PENDING_APPROVAL,
      statusCode: 'PENDING_APPROVAL',
      statusBgClass: 'bg-orange-1',
      statusTextColor: 'orange-8',
    };
  }
  return {
    displayStatus: STATUS_LABEL_TH.IN_PROGRESS,
    statusCode: 'IN_PROGRESS',
    statusBgClass: 'bg-blue-1',
    statusTextColor: 'primary',
  };
}

/**
 * Map สถานะของ InspectionJob → สีและข้อความที่ Frontend ต้องใช้ (กรณีที่ยังไม่มีรอบนัดหมาย)
 */
export function mapJobStatus(status: string): StatusDisplayInfo {
  if (status === 'Active') {
    return {
      displayStatus: STATUS_LABEL_TH.IN_PROGRESS,
      statusCode: 'IN_PROGRESS',
      statusBgClass: 'bg-blue-1',
      statusTextColor: 'primary',
    };
  }
  if (status === 'Completed') {
    return {
      displayStatus: STATUS_LABEL_TH.COMPLETED,
      statusCode: 'COMPLETED',
      statusBgClass: 'bg-green-1',
      statusTextColor: 'positive',
    };
  }
  if (status === 'Cancelled') {
    return {
      displayStatus: STATUS_LABEL_TH.CANCELLED,
      statusCode: 'CANCELLED',
      statusBgClass: 'bg-red-1',
      statusTextColor: 'negative',
    };
  }
  if (status === 'Pending') {
    return {
      displayStatus: STATUS_LABEL_TH.PENDING_APPROVAL,
      statusCode: 'PENDING_APPROVAL',
      statusBgClass: 'bg-orange-1',
      statusTextColor: 'orange-8',
    };
  }
  return {
    displayStatus: STATUS_LABEL_TH.DRAFT,
    statusCode: 'DRAFT',
    statusBgClass: 'bg-grey-2',
    statusTextColor: 'grey-8',
  };
}

/**
 * Map ประเภทบ้าน → ไอคอนและสี Avatar ของ Frontend
 */
export function mapHouseTypeIcon(houseTypeName: string): HouseTypeIconInfo {
  if (houseTypeName.includes('คอนโด')) {
    return {
      icon: 'domain',
      avatarBgClass: 'bg-blue-1',
      avatarTextColor: 'primary',
    };
  }
  if (houseTypeName.includes('ก่อสร้าง')) {
    return {
      icon: 'roofing',
      avatarBgClass: 'bg-purple-1',
      avatarTextColor: 'purple',
    };
  }
  return {
    icon: 'home',
    avatarBgClass: 'bg-green-1',
    avatarTextColor: 'positive',
  };
}

/**
 * เชื่อมโยงรายการ InspectionJob กับรอบตรวจล่าสุดสำหรับหน้า Admin Work List
 */
export function buildWorkListItems(
  allJobs: InspectionJob[],
  allRounds: InspectionRound[],
): WorkListItem[] {
  const roundsByJobId = new Map<number, InspectionRound>();
  for (const round of allRounds) {
    const jId = round.job?.jobId;
    if (jId && !roundsByJobId.has(jId)) {
      roundsByJobId.set(jId, round);
    }
  }

  return allJobs.map((job: InspectionJob): WorkListItem => {
    const latestRound = roundsByJobId.get(job.jobId);

    let displayStatus = 'ร่าง';
    let statusBgClass = 'bg-grey-2';
    let statusTextColor = 'grey-8';
    let statusKey = 'waiting';

    if (job.status === 'Completed') {
      const info = latestRound
        ? mapRoundStatus(latestRound.status, latestRound.roundNumber)
        : mapJobStatus(job.status);
      displayStatus = info.displayStatus;
      statusBgClass = info.statusBgClass;
      statusTextColor = info.statusTextColor;
      statusKey = 'others';
    } else if (latestRound && latestRound.status === 'SUBMITTED') {
      const info = mapRoundStatus(latestRound.status, latestRound.roundNumber);
      displayStatus = info.displayStatus;
      statusBgClass = info.statusBgClass;
      statusTextColor = info.statusTextColor;
      statusKey = 'waiting';
    } else {
      const info = mapJobStatus(job.status);
      displayStatus = info.displayStatus;
      statusBgClass = info.statusBgClass;
      statusTextColor = info.statusTextColor;
      statusKey =
        info.statusCode === 'COMPLETED' || info.statusCode === 'CANCELLED'
          ? 'others'
          : info.statusCode === 'PENDING_APPROVAL'
            ? 'waiting'
            : 'in_progress';
    }

    const firstTeamMember = latestRound?.teamMembers?.[0];
    const teamName: string =
      firstTeamMember?.team?.team_name ??
      firstTeamMember?.inspector?.team?.team_name ??
      'ไม่ระบุทีม';

    const dateVal = latestRound?.scheduledDate ?? job.createdAt;
    const dateStr = dateVal ? dateVal.toISOString() : null;

    return {
      id: job.jobId,
      title: job.projectName ?? 'ไม่ระบุโครงการ',
      status: displayStatus,
      statusBgClass,
      statusTextColor,
      statusKey,
      type: job.houseType?.name ?? 'ไม่ระบุประเภท',
      area: job.usableArea ?? 0,
      team: teamName,
      customer: job.customer?.fullName ?? 'ไม่ระบุลูกค้า',
      date: dateStr,
    };
  });
}
