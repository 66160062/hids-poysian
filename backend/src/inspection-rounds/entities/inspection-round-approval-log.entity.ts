import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  RelationId,
} from 'typeorm';
import { InspectionRound } from './inspection-round.entity';
import { InspectionJob } from 'src/inspection-jobs/entities/inspection-job.entity';

export enum ApprovalLogAction {
  APPROVED = 'APPROVED',
  UNAPPROVED = 'UNAPPROVED',
  CANCELLED = 'CANCELLED',
}

// ตาราง Audit Trail แบบ append-only เก็บประวัติการอนุมัติ ยกเลิกอนุมัติ และยกเลิกรอบตรวจของแต่ละรอบ
// ห้าม UPDATE หรือ DELETE แถวเดิม เพื่อให้ตรวจสอบย้อนหลังได้ครบถ้วน
@Entity('inspection_round_approval_log')
export class InspectionRoundApprovalLog {
  @PrimaryGeneratedColumn()
  logId!: number;

  @Index()
  @ManyToOne(() => InspectionRound, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'round_id' })
  round!: InspectionRound;

  @RelationId((log: InspectionRoundApprovalLog) => log.round)
  roundId!: number;

  @Index()
  @ManyToOne(() => InspectionJob, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'job_id' })
  job!: InspectionJob;

  @RelationId((log: InspectionRoundApprovalLog) => log.job)
  jobId!: number;

  @Column({ type: 'varchar', length: 20 })
  action!: ApprovalLogAction;

  @Column({ name: 'actor_user_id', type: 'int', nullable: true })
  actorUserId!: number | null;

  @Column({ name: 'actor_role', type: 'varchar', length: 50, nullable: true })
  actorRole!: string | null;

  @Column({ name: 'actor_name', type: 'varchar', length: 255, nullable: true })
  actorName!: string | null;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @Column({ name: 'previous_round_status', type: 'varchar', length: 50 })
  previousRoundStatus!: string;

  @Column({ name: 'new_round_status', type: 'varchar', length: 50 })
  newRoundStatus!: string;

  @Column({
    name: 'previous_job_status',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  previousJobStatus!: string | null;

  @Column({
    name: 'new_job_status',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  newJobStatus!: string | null;

  @Column({ name: 'previous_approved_at', type: 'timestamp', nullable: true })
  previousApprovedAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;
}
