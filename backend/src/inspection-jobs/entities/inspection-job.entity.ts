import { Address } from 'src/addresses/entities/address.entity';
import { Customer } from 'src/customers/entities/customer.entity';
import { HouseType } from 'src/house-types/entities/house-type.entity';
import { Contractor } from 'src/contractor/entities/contractor.entity';
import { Branch } from 'src/branches/entities/branch.entity';
import { HousePlan } from 'src/house-plans/entities/house-plan.entity';
import { User } from 'src/users/entities/user.entity';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { InspectionRound } from 'src/inspection-rounds/entities/inspection-round.entity';

@Entity()
export class InspectionJob {
  @PrimaryGeneratedColumn()
  jobId!: number;

  @Column({ type: 'varchar', length: 50 })
  inspectionType!: string;

  @Column({
    type: 'varchar',
    length: 255,
  })
  projectName!: string;

  @Column({
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  projectNameEn!: string | null;

  @Column({
    type: 'varchar',
    length: 255,
  })
  locationCoordinate!: string;

  @Column({ type: 'real' })
  usableArea!: number;

  @Column({
    type: 'varchar',
    length: 255,
    default: '/project-images/unknown.jpg',
  })
  projectImageUrl!: string;

  @Column({ type: 'varchar', length: 50, default: 'Active' })
  status!: string;

  @Column({ type: 'boolean', default: false })
  contractorShareEnabled!: boolean;

  @Column({ type: 'int', default: 0 })
  contractorShareGeneration!: number;

  @Column({ type: 'text', nullable: true })
  contractorShareToken!: string | null;

  @Column({
    name: 'customer_share_code',
    type: 'varchar',
    length: 16,
    nullable: true,
    unique: true,
  })
  customerShareCode!: string | null;

  @Column({ name: 'branch_id', type: 'int', nullable: true })
  branchId!: number | null;

  @CreateDateColumn()
  createdAt!: Date;

  // เวลาที่แอดมินปิดงาน (อนุมัติรอบที่ defect ผ่านครบ) — ใช้คู่กับ createdAt คำนวณระยะเวลาดำเนินงานทั้งงาน
  @Column({ name: 'completed_at', type: 'timestamp', nullable: true })
  completedAt!: Date | null;

  @DeleteDateColumn()
  deletedAt!: Date;

  @ManyToOne(() => Customer)
  @JoinColumn({ name: 'customer_id' })
  customer!: Customer;

  @ManyToOne(() => Address)
  @JoinColumn({ name: 'address_id' })
  address!: Address;

  @ManyToOne(() => HouseType)
  @JoinColumn({ name: 'house_type_id' })
  houseType!: HouseType;

  @ManyToOne(() => Contractor, { nullable: true })
  @JoinColumn({ name: 'contractor_id' })
  contractor!: Contractor;

  @ManyToOne(() => Branch, { nullable: true })
  @JoinColumn({ name: 'branch_id' })
  branch!: Branch | null;

  // แอดมินที่ติดต่อลูกค้าแล้วเปิดงานนี้ — ใช้แสดงเป็น "ผู้ประสานงาน" (Coordinator) ในหน้ารายละเอียดงานและรายงาน PDF
  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'created_by' })
  createdBy!: User | null;

  @OneToMany(() => InspectionRound, (round) => round.job)
  rounds!: InspectionRound[];

  @OneToMany(() => HousePlan, (plan) => plan.job)
  housePlans!: HousePlan[];
}
