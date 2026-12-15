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

const sortTemplateOptions = (template: SummaryTemplate): SummaryTemplate => {
  if (!Array.isArray(template.options)) return template;

  template.options.sort((a, b) => {
    if (template.label?.trim() === 'ทิศทางของบ้าน') {
      const rankA = HOUSE_DIRECTION_ORDER.get(a.value?.trim() ?? '');
      const rankB = HOUSE_DIRECTION_ORDER.get(b.value?.trim() ?? '');
      if (rankA !== undefined && rankB !== undefined) return rankA - rankB;
      if (rankA !== undefined) return -1;
      if (rankB !== undefined) return 1;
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
    });
    return this.templatesRepo.save(template);
  }

  async findAll() {
    const templates = await this.templatesRepo.find({
      relations: ['options'],
      order: { templateId: 'ASC', options: { optionId: 'ASC' } },
    });
    return Array.isArray(templates)
      ? templates.map(sortTemplateOptions)
      : templates;
  }

  async findOne(id: number) {
    const template = await this.templatesRepo.findOneOrFail({
      where: { templateId: id },
      relations: ['options'],
      order: { options: { optionId: 'ASC' } },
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
    return this.templatesRepo.save(template);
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
