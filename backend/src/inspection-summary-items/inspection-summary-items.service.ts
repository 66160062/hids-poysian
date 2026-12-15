import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Not, Repository } from 'typeorm';
import { InspectionSummaryItem } from './entities/inspection-summary-item.entity';
import { InspectionRound } from 'src/inspection-rounds/entities/inspection-round.entity';
import { SummaryTemplate } from 'src/summary-templates/entities/summary-template.entity';
import { SummaryTemplateOption } from 'src/summary-template-options/entities/summary-template-option.entity';
import { CreateInspectionSummaryItemDto } from './dto/create-inspection-summary-item.dto';
import { UpdateInspectionSummaryItemDto } from './dto/update-inspection-summary-item.dto';
import { CreateInspectionSummaryItemPhotoDto } from './dto/create-inspection-summary-item-photo.dto';
import { RoundSummaryItemDto } from './dto/replace-round-summary-items.dto';
import {
  REPORT_ITEM_THUMB_WIDTH,
  StorageService,
} from 'src/storage/storage.service';

export const MAX_PHOTOS_PER_TEMPLATE = 3;

const AMPS_TH_RE = /^([\d.,/()\s-]+)\s*แอมป์$/;
const THAI_CHAR_RE = /[ก-๙]/;
const FALLBACK_GROUP_EN: Readonly<Record<string, string>> = {
  ขนาดเมนเบรคเกอร์: 'Main Breaker Size',
};

const autoTranslateCustomValue = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const ampMatch = AMPS_TH_RE.exec(trimmed);
  if (ampMatch) {
    return `${ampMatch[1].trim()} Amps`;
  }
  if (!THAI_CHAR_RE.test(trimmed)) {
    return trimmed;
  }
  return null;
};

@Injectable()
export class InspectionSummaryItemsService {
  constructor(
    @InjectRepository(InspectionSummaryItem)
    private readonly itemsRepo: Repository<InspectionSummaryItem>,

    @InjectRepository(InspectionRound)
    private readonly roundsRepo: Repository<InspectionRound>,

    @InjectRepository(SummaryTemplate)
    private readonly templatesRepo: Repository<SummaryTemplate>,

    @InjectRepository(SummaryTemplateOption)
    private readonly optionsRepo: Repository<SummaryTemplateOption>,

    private readonly dataSource: DataSource,

    private readonly storageService: StorageService,
  ) {}

  async create(dto: CreateInspectionSummaryItemDto) {
    const round = await this.roundsRepo.findOneByOrFail({
      roundId: dto.roundId,
    });
    const template = await this.templatesRepo.findOneByOrFail({
      templateId: dto.templateId,
    });
    const option = await this.optionsRepo.findOneByOrFail({
      optionId: dto.optionId,
    });

    const item = this.itemsRepo.create({
      round,
      template,
      option,
      detailValue: dto.detailValue,
    });

    return this.itemsRepo.save(item);
  }

  findAll() {
    return this.itemsRepo.find({
      relations: ['round', 'template', 'option', 'refItem'],
    });
  }

  findOne(id: number) {
    return this.itemsRepo.findOneOrFail({
      where: { itemId: id },
      relations: ['round', 'template', 'option', 'refItem'],
    });
  }

  findByRound(roundId: number) {
    return this.itemsRepo.find({
      where: { round: { roundId } },
      relations: ['template', 'option', 'refItem'],
    });
  }

  async update(id: number, dto: UpdateInspectionSummaryItemDto) {
    const item = await this.itemsRepo.findOneByOrFail({ itemId: id });

    if (dto.optionId) {
      item.option = await this.optionsRepo.findOneByOrFail({
        optionId: dto.optionId,
      });
    }
    if (dto.detailValue !== undefined) {
      // คำแปลเดิมใช้กับข้อความใหม่ไม่ได้ ล้างทิ้งให้แปลใหม่ตอน render PDF อังกฤษ
      if (dto.detailValue !== item.detailValue) item.detailValueEn = null;
      item.detailValue = dto.detailValue;
    }

    return this.itemsRepo.save(item);
  }

  async remove(id: number) {
    const item = await this.itemsRepo.findOneByOrFail({ itemId: id });

    await this.storageService.deleteFile(item.photoUrl);

    return this.itemsRepo.remove(item);
  }

  async createPhotoItem(
    file: Express.Multer.File,
    dto: CreateInspectionSummaryItemPhotoDto,
  ) {
    if (!file) {
      throw new BadRequestException('ไม่พบไฟล์รูปภาพ');
    }

    const round = await this.roundsRepo.findOneByOrFail({
      roundId: dto.roundId,
    });
    const template = await this.templatesRepo.findOneByOrFail({
      templateId: dto.templateId,
    });

    // นับก่อนอัปโหลด จะได้ไม่มีไฟล์ค้างใน Storage ถ้าเกินจำนวน
    const existingPhotoCount = await this.itemsRepo.count({
      where: {
        round: { roundId: dto.roundId },
        template: { templateId: dto.templateId },
        photoUrl: Not(IsNull()),
      },
    });
    if (existingPhotoCount >= MAX_PHOTOS_PER_TEMPLATE) {
      throw new BadRequestException(
        `อัปโหลดรูปได้สูงสุด ${MAX_PHOTOS_PER_TEMPLATE} รูปต่อหัวข้อ`,
      );
    }

    const photoUrl = await this.storageService.uploadImage(
      file.buffer,
      `inspection-photos/round-${dto.roundId}/template-${dto.templateId}`,
    );
    this.storageService.pregenerateThumbnail?.(
      photoUrl,
      REPORT_ITEM_THUMB_WIDTH,
      file.buffer,
    );

    let refItem: InspectionSummaryItem | undefined;
    if (dto.refItemId) {
      refItem =
        (await this.itemsRepo.findOneBy({ itemId: dto.refItemId })) ??
        undefined;
    }

    const item = this.itemsRepo.create({
      round,
      template,
      refItem,
      photoUrl,
    });

    return this.itemsRepo.save(item);
  }

  async upsert(dto: CreateInspectionSummaryItemDto) {
    // เช็คว่ามีอยู่แล้วไหม
    const existing = await this.itemsRepo.findOne({
      where: {
        round: { roundId: dto.roundId },
        template: { templateId: dto.templateId },
        option: { optionId: dto.optionId },
      },
    });

    if (existing) return existing; // มีแล้วไม่ต้องทำอะไร

    return this.create(dto); // ไม่มีค่อย insert
  }

  async deleteByRoundAndTemplate(roundId: number, templateId: number) {
    return this.itemsRepo.delete({
      round: { roundId },
      template: { templateId },
    });
  }

  async deleteByRound(roundId: number) {
    // สำคัญ: ต้อง "ไม่" ลบ item ประเภท photo ไปด้วย เพราะหน้ารายงานเรียก endpoint นี้
    // ทุกครั้งที่กด "บันทึกรายงาน" เพื่อล้างคำตอบเก่าก่อนสร้างใหม่ (ไม่ใช่ล้างรูปที่อัปโหลดไว้แล้ว)
    const photoItems = await this.itemsRepo.find({
      where: { round: { roundId }, photoUrl: Not(IsNull()) },
      select: { itemId: true },
    });
    const keepIds = photoItems.map((i) => i.itemId);

    if (keepIds.length === 0) {
      return this.itemsRepo.delete({ round: { roundId } });
    }

    return this.itemsRepo
      .createQueryBuilder()
      .delete()
      .from(InspectionSummaryItem)
      .where('round_id = :roundId', { roundId })
      .andWhere('item_id NOT IN (:...keepIds)', { keepIds })
      .execute();
  }

  async replaceForRound(roundId: number, items: RoundSummaryItemDto[]) {
    const round = await this.roundsRepo.findOneByOrFail({ roundId });

    const templateIds = [...new Set(items.map((i) => i.templateId))];
    const optionIds = [
      ...new Set(
        items
          .map((i) => i.optionId)
          .filter((id): id is number => typeof id === 'number'),
      ),
    ];
    const customTemplateIds = [
      ...new Set(
        items
          .filter((i) => i.optionId === undefined && i.customValue?.trim())
          .map((i) => i.templateId),
      ),
    ];

    const [templates, options, customGroupOptions] = await Promise.all([
      templateIds.length
        ? this.templatesRepo.findBy({ templateId: In(templateIds) })
        : Promise.resolve<SummaryTemplate[]>([]),
      optionIds.length
        ? this.optionsRepo.findBy({ optionId: In(optionIds) })
        : Promise.resolve<SummaryTemplateOption[]>([]),
      customTemplateIds.length && typeof this.optionsRepo.find === 'function'
        ? this.optionsRepo.find({
            where: { template: { templateId: In(customTemplateIds) } },
            relations: ['template'],
          })
        : Promise.resolve<SummaryTemplateOption[]>([]),
    ]);

    const templateById = new Map(templates.map((t) => [t.templateId, t]));
    const optionById = new Map(options.map((o) => [o.optionId, o]));
    const groupEnByKey = new Map<string, string>();
    for (const opt of customGroupOptions) {
      const grp = opt.group?.trim();
      const grpEn = opt.groupEn?.trim();
      if (opt.template && grp && grpEn) {
        groupEnByKey.set(`${opt.template.templateId}|${grp}`, grpEn);
      }
    }

    const previous = await this.itemsRepo.find({
      where: { round: { roundId }, photoUrl: IsNull() },
      relations: ['template'],
      select: {
        itemId: true,
        detailValue: true,
        detailValueEn: true,
        customGroup: true,
        customValue: true,
        customValueEn: true,
      },
    });
    const translationByKey = new Map<string, string>();
    const customTranslationByKey = new Map<string, string>();
    for (const old of previous) {
      if (old.detailValueEn && old.template) {
        translationByKey.set(
          `${old.template.templateId}|${old.detailValue}`,
          old.detailValueEn,
        );
      }
      if (old.customValueEn && old.customValue && old.template) {
        customTranslationByKey.set(
          `${old.template.templateId}|${old.customGroup ?? ''}|${old.customValue}`,
          old.customValueEn,
        );
      }
    }

    const rows = items.map((item) => {
      const template = templateById.get(item.templateId);
      if (!template) {
        throw new BadRequestException(
          `ไม่พบหัวข้อ ${item.templateId} หรือตัวเลือก ${item.optionId ?? ''}`,
        );
      }

      const detailValue = item.detailValue ?? '';
      const detailValueEn =
        detailValue.trim() !== ''
          ? (translationByKey.get(`${template.templateId}|${detailValue}`) ??
            null)
          : null;

      if (item.optionId !== undefined) {
        const option = optionById.get(item.optionId);
        if (!option) {
          throw new BadRequestException(
            `ไม่พบหัวข้อ ${item.templateId} หรือตัวเลือก ${item.optionId}`,
          );
        }
        return {
          round,
          template,
          option,
          detailValue,
          detailValueEn,
          customGroup: null,
          customGroupEn: null,
          customValue: null,
          customValueEn: null,
        };
      }

      const customGroup = item.customGroup?.trim() ?? '';
      const customValue = item.customValue?.trim() ?? '';
      if (!customGroup || !customValue) {
        throw new BadRequestException(
          `ต้องระบุ optionId หรือ customGroup และ customValue สำหรับหัวข้อ ${item.templateId}`,
        );
      }

      const customGroupEn =
        groupEnByKey.get(`${template.templateId}|${customGroup}`) ??
        FALLBACK_GROUP_EN[customGroup] ??
        null;
      const customValueEn =
        autoTranslateCustomValue(customValue) ??
        customTranslationByKey.get(
          `${template.templateId}|${customGroup}|${customValue}`,
        ) ??
        null;

      return {
        round,
        template,
        option: null,
        detailValue,
        detailValueEn,
        customGroup,
        customGroupEn,
        customValue,
        customValueEn,
      };
    });

    // ต้องเก็บ item ประเภทรูปไว้ เพราะรายการที่ส่งมาแทนที่เป็นแค่คำตอบ ไม่รวมรูปที่อัปโหลดแยกไว้
    return this.dataSource.transaction(async (manager) => {
      await manager
        .createQueryBuilder()
        .delete()
        .from(InspectionSummaryItem)
        .where('round_id = :roundId', { roundId })
        .andWhere('photo_url IS NULL')
        .execute();
      if (!rows.length) return [];
      return manager.save(manager.create(InspectionSummaryItem, rows));
    });
  }
}
