import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HousePlan } from './entities/house-plan.entity';
import { InspectionJob } from 'src/inspection-jobs/entities/inspection-job.entity';
import { Floor } from 'src/floor/entities/floor.entity';
import { CreateHousePlanDto } from './dto/create-house-plan.dto';
import { UpdateHousePlanDto } from './dto/update-house-plan.dto';
import { StorageService } from 'src/storage/storage.service';
import { normalizeFloorLabel } from 'src/floor/floor-label.util';

export type PlanSection = 'MAIN' | 'EXTENSION';
export type PlanLayout = 'FLOORS' | 'UNIT';

@Injectable()
export class HousePlansService {
  constructor(
    @InjectRepository(HousePlan)
    private readonly housePlansRepo: Repository<HousePlan>,

    @InjectRepository(InspectionJob)
    private readonly jobsRepo: Repository<InspectionJob>,

    @InjectRepository(Floor)
    private readonly floorRepo: Repository<Floor>,

    private readonly storageService: StorageService,
  ) {}

  async findByJob(jobId: number): Promise<HousePlan[]> {
    return this.housePlansRepo.find({
      where: { job: { jobId } },
      order: {
        floor: { floorOrder: { direction: 'ASC', nulls: 'LAST' } },
        // 'MAIN' > 'EXTENSION' ตามตัวอักษร จึงเรียง DESC เพื่อให้แปลนหลักมาก่อนส่วนต่อเติม
        section: 'DESC',
        orderIndex: 'ASC',
        createdAt: 'ASC',
      },
      relations: ['floor'],
    });
  }

  async findOne(planId: number): Promise<HousePlan> {
    const plan = await this.housePlansRepo.findOne({
      where: { planId },
      relations: ['floor', 'job', 'job.houseType'],
    });
    if (!plan) {
      throw new NotFoundException(`ไม่พบข้อมูลแปลน (ID: ${planId})`);
    }
    return plan;
  }

  planNamesFor(
    floor: Floor,
    opts: {
      section: PlanSection;
      sectionLabel?: string | null;
      layout: PlanLayout;
    },
  ): { name: string; nameEn: string | null } {
    const label = floor.label.trim();
    const labelEn = floor.labelEn?.trim() || null;
    let name: string;
    let nameEn: string | null;
    if (opts.layout === 'UNIT') {
      // ห้องชุดชั้นแรกไม่ต้องบอกชั้น ชั้นอื่นต่อท้ายด้วยชื่อชั้น
      const isFirst =
        normalizeFloorLabel(label) === 'ชั้น 1' ||
        (labelEn !== null && normalizeFloorLabel(labelEn) === 'floor 1');
      name = isFirst ? 'แปลนห้องชุด' : `แปลนห้องชุด ${label}`;
      nameEn = isFirst
        ? 'Unit Plan'
        : labelEn
          ? `Unit Plan – ${labelEn}`
          : null;
    } else {
      name = `แปลน${label}`;
      nameEn = labelEn ? `${labelEn} Plan` : null;
    }
    const ext = opts.sectionLabel?.trim();
    if (opts.section === 'EXTENSION' && ext) {
      name = `${name} - ${ext}`;
      nameEn = nameEn ? `${nameEn} – ${ext}` : null;
    }
    return { name, nameEn };
  }

  // หนึ่งงานตรวจมีได้หนึ่งแปลนหลักต่อชั้น (ไม่มี unique index ใน DB เพราะ production ปิด synchronize)
  private async assertFloorFree(
    jobId: number,
    floorId: number,
    excludePlanId?: number,
  ): Promise<void> {
    const existing = await this.housePlansRepo.findOne({
      where: { job: { jobId }, floor: { floorId }, section: 'MAIN' },
    });
    if (existing && existing.planId !== excludePlanId) {
      throw new ConflictException('ชั้นนี้มีแปลนแล้ว');
    }
  }

  // ส่วนต่อเติมในชั้นเดียวกันห้ามชื่อซ้ำกัน (เทียบแบบ normalize)
  private async assertSectionFree(
    jobId: number,
    floorId: number,
    sectionLabel: string,
    excludePlanId?: number,
  ): Promise<void> {
    const target = normalizeFloorLabel(sectionLabel);
    const existing = await this.housePlansRepo.find({
      where: { job: { jobId }, floor: { floorId }, section: 'EXTENSION' },
    });
    const clash = existing.some(
      (p) =>
        p.planId !== excludePlanId &&
        p.sectionLabel != null &&
        normalizeFloorLabel(p.sectionLabel) === target,
    );
    if (clash) {
      throw new ConflictException('ชั้นนี้มีส่วนต่อเติมชื่อนี้แล้ว');
    }
  }

  private async assertSlotFree(
    jobId: number,
    floorId: number,
    section: PlanSection,
    sectionLabel: string | null,
    excludePlanId?: number,
  ): Promise<void> {
    if (section === 'MAIN') {
      await this.assertFloorFree(jobId, floorId, excludePlanId);
    } else {
      await this.assertSectionFree(
        jobId,
        floorId,
        sectionLabel ?? '',
        excludePlanId,
      );
    }
  }

  private requireSectionLabel(
    section: PlanSection,
    sectionLabel: string | null | undefined,
  ): string | null {
    if (section === 'MAIN') return null;
    const trimmed = sectionLabel?.trim();
    if (!trimmed) {
      throw new BadRequestException('กรุณาระบุชื่อส่วนต่อเติม');
    }
    return trimmed;
  }

  async create(
    jobId: number,
    file: Express.Multer.File | undefined,
    dto: CreateHousePlanDto,
  ): Promise<HousePlan> {
    if (!file) {
      throw new BadRequestException('กรุณาอัปโหลดรูปภาพแปลน');
    }

    const job = await this.jobsRepo.findOne({
      where: { jobId },
      relations: ['houseType'],
    });
    if (!job) {
      throw new NotFoundException(`ไม่พบข้อมูลงานตรวจ (ID: ${jobId})`);
    }

    const floor = await this.floorRepo.findOneBy({ floorId: dto.floorId });
    if (!floor) {
      throw new NotFoundException(`ไม่พบข้อมูลชั้น (ID: ${dto.floorId})`);
    }
    const section: PlanSection = dto.section ?? 'MAIN';
    const sectionLabel = this.requireSectionLabel(section, dto.sectionLabel);
    await this.assertSlotFree(jobId, floor.floorId, section, sectionLabel);

    const imageUrl = await this.storageService.uploadImage(
      file.buffer,
      'house-plans',
    );

    const plan = this.housePlansRepo.create({
      ...this.planNamesFor(floor, {
        section,
        sectionLabel,
        layout: job.houseType?.planLayout ?? 'FLOORS',
      }),
      section,
      sectionLabel,
      imageUrl,
      orderIndex: dto.orderIndex ?? 0,
      job,
      floor,
    });

    return this.housePlansRepo.save(plan);
  }

  async update(planId: number, dto: UpdateHousePlanDto): Promise<HousePlan> {
    const plan = await this.findOne(planId);
    const restructured =
      dto.floorId !== undefined ||
      dto.section !== undefined ||
      dto.sectionLabel !== undefined;
    if (restructured) {
      let floor = plan.floor;
      if (dto.floorId !== undefined) {
        floor = await this.floorRepo.findOneBy({ floorId: dto.floorId });
        if (!floor) {
          throw new NotFoundException(`ไม่พบข้อมูลชั้น (ID: ${dto.floorId})`);
        }
      }
      const section: PlanSection = dto.section ?? plan.section ?? 'MAIN';
      const sectionLabel = this.requireSectionLabel(
        section,
        dto.sectionLabel !== undefined ? dto.sectionLabel : plan.sectionLabel,
      );
      // แปลนเก่าที่ไม่มีชั้นยังตั้งชื่อใหม่ไม่ได้ จึงเก็บชื่อเดิมไว้
      if (floor) {
        await this.assertSlotFree(
          plan.job.jobId,
          floor.floorId,
          section,
          sectionLabel,
          planId,
        );
        plan.floor = floor;
        Object.assign(
          plan,
          this.planNamesFor(floor, {
            section,
            sectionLabel,
            layout: plan.job.houseType?.planLayout ?? 'FLOORS',
          }),
        );
      }
      plan.section = section;
      plan.sectionLabel = sectionLabel;
    } else {
      if (dto.name !== undefined) plan.name = dto.name;
      if (dto.nameEn !== undefined) plan.nameEn = dto.nameEn;
    }
    return this.housePlansRepo.save(plan);
  }

  async remove(planId: number): Promise<HousePlan> {
    const plan = await this.findOne(planId);
    if (plan.imageUrl) {
      await this.storageService.deleteFile(plan.imageUrl);
    }
    return this.housePlansRepo.remove(plan);
  }
}
