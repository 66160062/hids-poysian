import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { CreateFloorDto } from './dto/create-floor.dto';
import { UpdateFloorDto } from './dto/update-floor.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Floor } from './entities/floor.entity';
import { Repository } from 'typeorm';
import { normalizeFloorLabel } from './floor-label.util';

// ชั้นมาตรฐาน 10 ชั้น + ชั้นลอย (ไม่รวมแถว "ชั้นอื่นๆ" ที่ floorOrder ว่างเสมอ)
export const STANDARD_FLOORS: ReadonlyArray<{
  label: string;
  labelEn: string;
  floorOrder: number;
}> = [
  ...Array.from({ length: 10 }, (_, i) => ({
    label: `ชั้น ${i + 1}`,
    labelEn: `Floor ${i + 1}`,
    floorOrder: (i + 1) * 10,
  })),
  { label: 'ชั้นลอย', labelEn: 'Mezzanine', floorOrder: 110 },
];

@Injectable()
export class FloorService implements OnModuleInit {
  private readonly logger = new Logger(FloorService.name);

  constructor(
    @InjectRepository(Floor)
    private readonly floorRepo: Repository<Floor>,
  ) {}

  async onModuleInit() {
    try {
      await this.ensureStandardFloors();
    } catch (err) {
      this.logger.error(
        'Failed to seed standard floors',
        err instanceof Error ? err.stack : String(err),
      );
    }
  }

  // id ของชั้นต่างกันระหว่าง dev/production จึงจับคู่ด้วย label (normalize แบบเดียวกับ resolveCustomFloor) เท่านั้น
  async ensureStandardFloors(): Promise<void> {
    const existing = await this.floorRepo.find();
    const byLabel = new Map<string, Floor>();
    for (const f of existing) {
      const key = normalizeFloorLabel(f.label);
      if (!byLabel.has(key)) byLabel.set(key, f);
    }

    const toSave: Array<Partial<Floor>> = [];
    for (const std of STANDARD_FLOORS) {
      const row = byLabel.get(normalizeFloorLabel(std.label));
      if (!row) {
        toSave.push(this.floorRepo.create(std));
        continue;
      }
      const needsOrder = row.floorOrder !== std.floorOrder;
      const needsEn = !row.labelEn;
      if (needsOrder || needsEn) {
        row.floorOrder = std.floorOrder;
        if (needsEn) row.labelEn = std.labelEn;
        toSave.push(row);
      }
    }
    if (toSave.length > 0) await this.floorRepo.save(toSave);
  }

  create(createFloorDto: CreateFloorDto) {
    const floor = this.floorRepo.create(createFloorDto);
    return this.floorRepo.save(floor);
  }

  // ชั้นมาตรฐานเรียงตาม floor_order ส่วนชั้นที่ผู้ตรวจพิมพ์เอง (floor_order ว่าง) ต่อท้ายตามลำดับที่สร้าง
  findAll() {
    return this.floorRepo.find({
      order: {
        floorOrder: { direction: 'ASC', nulls: 'LAST' },
        floorId: 'ASC',
      },
    });
  }

  findOne(id: number) {
    return this.floorRepo.findOneBy({ floorId: id });
  }

  async update(id: number, updateFloorDto: UpdateFloorDto): Promise<Floor> {
    const floor = await this.findOne(id);
    if (!floor) {
      throw new NotFoundException(`Floor #${id} not found`);
    }
    Object.assign(floor, updateFloorDto);
    return this.floorRepo.save(floor);
  }

  async remove(id: number) {
    try {
      const res = await this.floorRepo.delete({ floorId: id });
      if (res.affected === 0) {
        throw new NotFoundException(`Floor #${id} not found`);
      }
      return res;
    } catch (error: unknown) {
      const err = error as { code?: string };
      if (err?.code === '23503') {
        throw new BadRequestException(
          'ไม่สามารถลบชั้นนี้ได้เนื่องจากมีรายการจุดบกพร่อง (Defect) ใช้งานอยู่',
        );
      }
      throw error;
    }
  }
}
