import { InspectionJob } from 'src/inspection-jobs/entities/inspection-job.entity';
import { InspectionRound } from '../entities/inspection-round.entity';

export function isConstructionJob(job?: InspectionJob | null): boolean {
  return (
    job?.inspectionType === 'CONSTRUCTION_INSPECTION' ||
    job?.inspectionType === 'Construction' ||
    job?.inspectionType === 'ตรวจก่อสร้าง'
  );
}

export function formatThaiDate(date: Date): string {
  return date.toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatEnglishDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function buildApprovalNotification(round: InspectionRound) {
  const primaryInspectorId = round.teamMembers?.[0]?.inspector?.id ?? null;
  return {
    type: 'REPORT_APPROVED',
    recipientUserId: primaryInspectorId,
    title: 'Report approved',
    message: `Inspection report #${round.roundId} has been approved.`,
    payload: {
      roundId: round.roundId,
      jobId: round.job?.jobId ?? null,
      status: round.status,
      approvedAt: round.approvedAt,
    },
  };
}
