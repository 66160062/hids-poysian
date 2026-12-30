import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  Index,
  JoinColumn,
} from 'typeorm';
import { InspectionJob } from 'src/inspection-jobs/entities/inspection-job.entity';
import { Floor } from 'src/floor/entities/floor.entity';

@Entity('house_plans')
@Index('IDX_house_plans_job', ['job'])
export class HousePlan {
  @PrimaryGeneratedColumn()
  planId!: number;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  // ชื่อภาษาอังกฤษ (optional) — เติมคู่กับ name เฉพาะตอนสร้างชื่อ default อัตโนมัติ (ดู
  // Frontend useDefaultPlanName.ts) ชื่อที่ผู้ใช้พิมพ์เองจะไม่มีคำแปลอัตโนมัติ ต้องกรอกเพิ่มเอง
  @Column({ type: 'varchar', length: 255, nullable: true })
  nameEn!: string | null;

  @Column({ type: 'varchar', length: 255 })
  imageUrl!: string;

  @Column({ type: 'int', default: 0 })
  orderIndex!: number;

  // MAIN = แปลนหลักของชั้น (ได้ 1 ต่อชั้น), EXTENSION = แปลนส่วนต่อเติม (หลายแผ่นต่อชั้น แยกด้วย sectionLabel)
  @Column({ type: 'varchar', length: 20, default: 'MAIN' })
  section!: 'MAIN' | 'EXTENSION';

  @Column({ type: 'varchar', length: 100, nullable: true })
  sectionLabel!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @ManyToOne(() => InspectionJob, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'job_id' })
  job!: InspectionJob;

  @ManyToOne(() => Floor, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'floor_id' })
  floor!: Floor | null;
}
