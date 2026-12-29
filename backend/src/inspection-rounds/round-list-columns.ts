import { InspectionRound } from './entities/inspection-round.entity';

/**
 * What a list of rounds sends. The AI summaries, link tokens and PDF hashes stay out:
 * no list shows them, and they are most of the bytes of a round.
 */
export const ROUND_LIST_COLUMNS = [
  'roundId',
  'roundNumber',
  'scheduledDate',
  'isBackdated',
  'status',
  'inspectedAt',
  'summaryCompletedAt',
  'submittedAt',
  'approvedAt',
  'completionPercent',
  'completionDefectScore',
  'completionSystemScore',
  'createdAt',
] as const satisfies readonly (keyof InspectionRound)[];
