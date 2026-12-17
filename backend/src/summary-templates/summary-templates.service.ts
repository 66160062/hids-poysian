import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SummaryTemplate } from './entities/summary-template.entity';
import { CreateSummaryTemplateDto } from './dto/create-summary-template.dto';
import { UpdateSummaryTemplateDto } from './dto/update-summary-template.dto';
import { SummaryTemplateOption } from 'src/summary-template-options/entities/summary-template-option.entity';

const HOUSE_DIRECTION_ORDER: ReadonlyMap<string, number> = new Map([
  ['เหนือ', 0],
  ['ใต้', 1],
  ['ตะวันออก', 2],
  ['ตะวันตก', 3],
  ['ตะวันออกเฉียงเหนือ', 4],
  ['ตะวันออกเฉียงใต้', 5],
  ['ตะวันตกเฉียงใต้', 6],
  ['ตะวันตกเฉียงเหนือ', 7],
]);

const normalizeNullableText = (
  value: string | null | undefined,
): string | null => {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const LEADING_NUMBER_RE = /^\s*(\d+(?:\.\d+)?)/;

const extractLeadingNumber = (
  value: string | null | undefined,
): number | null => {
  const match = LEADING_NUMBER_RE.exec(value ?? '');
  if (!match) return null;
  const parsed = Number.parseFloat(match[1]);
  return Number.isNaN(parsed) ? null : parsed;
};

const normalizeGroupKey = (group: string | null | undefined): string =>
  (group ?? '').trim();

const sortTemplateOptions = (template: SummaryTemplate): SummaryTemplate => {
  if (!Array.isArray(template.options)) return template;

  // ล็อกลำดับกลุ่มตาม optionId ที่เล็กที่สุดของแต่ละกลุ่ม เพื่อไม่ให้การเพิ่มตัวเลือกใหม่ทำให้กลุ่มสลับตำแหน่ง
  const groupMinId = new Map<string, number>();
  for (const opt of template.options) {
    const key = normalizeGroupKey(opt.group);
    const prev = groupMinId.get(key);
    if (prev === undefined || opt.optionId < prev) {
      groupMinId.set(key, opt.optionId);
    }
  }

  template.options.sort((a, b) => {
    const groupA = normalizeGroupKey(a.group);
    const groupB = normalizeGroupKey(b.group);
    if (groupA !== groupB) {
      return (
        (groupMinId.get(groupA) ?? Number.MAX_SAFE_INTEGER) -
        (groupMinId.get(groupB) ?? Number.MAX_SAFE_INTEGER)
      );
    }

    const orderA = a.sortOrder ?? 0;
    const orderB = b.sortOrder ?? 0;
    if (orderA !== orderB) return orderA - orderB;

    if (
      orderA === 0 &&
      orderB === 0 &&
      template.label?.trim() === 'ทิศทางของบ้าน'
    ) {
      const rankA = HOUSE_DIRECTION_ORDER.get(a.value?.trim() ?? '');
      const rankB = HOUSE_DIRECTION_ORDER.get(b.value?.trim() ?? '');
      if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
      if (rankA !== undefined) return -1;
      if (rankB !== undefined) return 1;
    }

    // ตัวเลือกในกลุ่มเดียวกันที่ขึ้นต้นด้วยตัวเลข (เช่น 1/2/3 Pole, 50/100/150 แอมป์) ให้เรียงจากน้อยไปมาก
    const numA = extractLeadingNumber(a.value);
    const numB = extractLeadingNumber(b.value);
    if (numA !== null && numB !== null) {
      if (numA !== numB) return numA - numB;
      const cmp = (a.value ?? '').localeCompare(b.value ?? '', undefined, {
        numeric: true,
      });
      if (cmp !== 0) return cmp;
    }

    return a.optionId - b.optionId;
  });

  return template;
};

@Injectable()
export class SummaryTemplatesService {
  constructor(
    @InjectRepository(SummaryTemplate)
    private readonly templatesRepo: Repository<SummaryTemplate>,
  ) {}

  create(dto: CreateSummaryTemplateDto) {
    const template = this.templatesRepo.create({
      category: dto.category.trim(),
      label: dto.label.trim(),
      categoryEn: normalizeNullableText(dto.categoryEn),
      labelEn: normalizeNullableText(dto.labelEn),
      isActive: dto.isActive ?? true,
      sortOrder: dto.sortOrder ?? 0,
    });
    return this.templatesRepo.save(template);
  }

  async findAll() {
    const templates = await this.templatesRepo.find({
      relations: ['options'],
      order: {
        sortOrder: 'ASC',
        templateId: 'ASC',
        options: { sortOrder: 'ASC', optionId: 'ASC' },
      },
    });
    return Array.isArray(templates)
      ? templates.map(sortTemplateOptions)
      : templates;
  }

  async findOne(id: number) {
    const template = await this.templatesRepo.findOneOrFail({
      where: { templateId: id },
      relations: ['options'],
      order: { options: { sortOrder: 'ASC', optionId: 'ASC' } },
    });
    return sortTemplateOptions(template);
  }

  async update(id: number, dto: UpdateSummaryTemplateDto) {
    const template = await this.templatesRepo.findOneByOrFail({
      templateId: id,
    });
    if (dto.category !== undefined) {
      template.category = dto.category.trim();
    }
    if (dto.label !== undefined) {
      template.label = dto.label.trim();
    }
    if (dto.categoryEn !== undefined) {
      template.categoryEn = normalizeNullableText(dto.categoryEn);
    }
    if (dto.labelEn !== undefined) {
      template.labelEn = normalizeNullableText(dto.labelEn);
    }
    if (dto.isActive !== undefined) {
      template.isActive = dto.isActive;
    }
    if (dto.sortOrder !== undefined) {
      template.sortOrder = dto.sortOrder;
    }
    return this.templatesRepo.save(template);
  }

  async reorder(ids: number[]) {
    if (ids.length === 0) return { updated: 0 };

    const updateOne = async (
      runUpdate: (templateId: number, sortOrder: number) => Promise<unknown>,
    ) => {
      for (let i = 0; i < ids.length; i += 1) {
        await runUpdate(ids[i], i + 1);
      }
      return { updated: ids.length };
    };

    if (this.templatesRepo.manager?.transaction) {
      return this.templatesRepo.manager.transaction((manager) =>
        updateOne((templateId, sortOrder) =>
          manager
            .createQueryBuilder()
            .update(SummaryTemplate)
            .set({ sortOrder })
            .where('template_id = :templateId', { templateId })
            .execute(),
        ),
      );
    }

    return updateOne((templateId, sortOrder) =>
      this.templatesRepo.update({ templateId }, { sortOrder }),
    );
  }

  async remove(id: number) {
    const template = await this.templatesRepo.findOneByOrFail({
      templateId: id,
    });
    if (this.templatesRepo.manager?.transaction) {
      return this.templatesRepo.manager.transaction(async (manager) => {
        await manager
          .createQueryBuilder()
          .delete()
          .from(SummaryTemplateOption)
          .where('template_id = :templateId', { templateId: id })
          .execute();
        return manager.remove(SummaryTemplate, template);
      });
    }
    return this.templatesRepo.remove(template);
  }
}
