import { createHash } from 'crypto';
import { Defect } from '../../defects/entities/defect.entity';
import { InspectionSummaryItem } from '../../inspection-summary-items/entities/inspection-summary-item.entity';
import { InspectionRound } from '../../inspection-rounds/entities/inspection-round.entity';

export interface ReportDataHashes {
  base: string;
  en: string;
}

/**
 * Pure SHA-256 hash builder for a round's report data (base Thai + English translation overlay).
 * Extracted from ReportsService so hashing logic can be read and tested independently of TypeORM.
 */
export function computeReportHashesFromData(
  defects: Pick<
    Defect,
    'defectId' | 'updatedAt' | 'descriptionEn' | 'contractorNoteEn'
  >[],
  summaryItems: InspectionSummaryItem[],
  round: InspectionRound | null,
): ReportDataHashes {
  const defectPart = defects
    .map((d) => `${d.defectId}:${d.updatedAt.getTime()}`)
    .join('|');

  const summaryPart = JSON.stringify(
    summaryItems.map((item) => [
      item.itemId,
      item.template?.templateId ?? null,
      item.template?.category ?? '',
      item.template?.label ?? '',
      item.option?.optionId ?? null,
      item.option?.group ?? item.customGroup ?? '',
      item.option?.value ?? item.customValue ?? '',
      item.detailValue ?? '',
      item.photoUrl ?? '',
    ]),
  );

  const branch = round?.job?.branch;
  const branchPart = JSON.stringify(
    round?.job
      ? [
          round.job.branchId ?? null,
          branch?.branchName ?? null,
          branch?.phoneNumber ?? null,
          branch?.mailAddress ?? null,
          branch?.facebook ?? null,
          branch?.line ?? null,
          branch?.logoUrl ?? null,
        ]
      : null,
  );

  const contractor = round?.job?.contractor;
  const contractorPart = JSON.stringify(
    round?.job
      ? [
          contractor?.fullName ?? null,
          contractor?.companyName ?? null,
          contractor?.phoneNumber ?? null,
        ]
      : null,
  );

  const base = createHash('sha256')
    .update(`${defectPart}##${summaryPart}##${branchPart}##${contractorPart}`)
    .digest('hex');

  const translationPart = JSON.stringify([
    defects.map((d) => [d.descriptionEn ?? '', d.contractorNoteEn ?? '']),
    summaryItems.map((item) => [
      item.template?.categoryEn ?? '',
      item.template?.labelEn ?? '',
      item.option?.groupEn ?? item.customGroupEn ?? '',
      item.option?.valueEn ?? item.customValueEn ?? '',
      item.detailValueEn ?? '',
    ]),
  ]);

  const en = createHash('sha256')
    .update(`${base}##${translationPart}`)
    .digest('hex');

  return { base, en };
}
