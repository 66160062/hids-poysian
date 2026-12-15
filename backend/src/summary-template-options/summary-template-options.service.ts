import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SummaryTemplateOption } from './entities/summary-template-option.entity';

import { CreateSummaryTemplateOptionDto } from './dto/create-summary-template-option.dto';
import { UpdateSummaryTemplateOptionDto } from './dto/update-summary-template-option.dto';
import { SummaryTemplate } from 'src/summary-templates/entities/summary-template.entity';

const normalizeNullableText = (
  value: string | null | undefined,
): string | null => {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

@Injectable()
export class SummaryTemplateOptionsService {
  constructor(
    @InjectRepository(SummaryTemplateOption)
    private readonly optionsRepo: Repository<SummaryTemplateOption>,

    @InjectRepository(SummaryTemplate)
    private readonly templatesRepo: Repository<SummaryTemplate>,
  ) {}

  async create(dto: CreateSummaryTemplateOptionDto) {
    const template = await this.templatesRepo.findOneByOrFail({
      templateId: dto.templateId,
    });
    const option = this.optionsRepo.create({
      template,
      value: dto.value.trim(),
      valueEn: normalizeNullableText(dto.valueEn),
      group: normalizeNullableText(dto.group),
      groupEn: normalizeNullableText(dto.groupEn),
      type: dto.type ?? 'radio',
    });
    return this.optionsRepo.save(option);
  }

  findAll() {
    return this.optionsRepo.find({
      relations: ['template'],
      order: { optionId: 'ASC' },
    });
  }

  findOne(id: number) {
    return this.optionsRepo.findOneOrFail({
      where: { optionId: id },
      relations: ['template'],
    });
  }

  async update(id: number, dto: UpdateSummaryTemplateOptionDto) {
    const option = await this.optionsRepo.findOneOrFail({
      where: { optionId: id },
      relations: ['template'],
    });
    const prevTemplateId = option.template?.templateId;
    const prevGroup = option.group;

    if (dto.templateId !== undefined && dto.templateId !== prevTemplateId) {
      option.template = await this.templatesRepo.findOneByOrFail({
        templateId: dto.templateId,
      });
    }
    if (dto.value !== undefined) {
      option.value = dto.value.trim();
    }
    if (dto.valueEn !== undefined) {
      option.valueEn = normalizeNullableText(dto.valueEn);
    }
    if (dto.group !== undefined) {
      option.group = normalizeNullableText(dto.group);
    }
    if (dto.groupEn !== undefined) {
      option.groupEn = normalizeNullableText(dto.groupEn);
    }
    if (dto.type !== undefined) {
      option.type = dto.type;
    }

    const saved = await this.optionsRepo.save(option);

    // หน้ากรอกสรุปรายงานอ่าน type (radio/checkbox) และ groupEn ต่อกลุ่ม
    // หากแก้ type หรือ groupEn ของตัวเลือกในกลุ่มเดิม ให้ sync ตัวเลือกอื่นในกลุ่มเดียวกันให้ตรงกัน
    const targetTemplateId = saved.template?.templateId ?? prevTemplateId;
    const targetGroup = saved.group;
    const shouldSyncGroup =
      targetTemplateId !== undefined &&
      targetGroup !== null &&
      targetGroup === prevGroup &&
      (dto.type !== undefined || dto.groupEn !== undefined);

    if (shouldSyncGroup && this.optionsRepo.createQueryBuilder) {
      const updates: Partial<SummaryTemplateOption> = {};
      if (dto.type !== undefined) updates.type = saved.type;
      if (dto.groupEn !== undefined) updates.groupEn = saved.groupEn;

      await this.optionsRepo
        .createQueryBuilder()
        .update(SummaryTemplateOption)
        .set(updates)
        .where('template_id = :templateId', { templateId: targetTemplateId })
        .andWhere('"group" = :group', { group: targetGroup })
        .andWhere('option_id <> :optionId', { optionId: saved.optionId })
        .execute();
    }

    return saved;
  }

  async remove(id: number) {
    const option = await this.optionsRepo.findOneByOrFail({ optionId: id });
    return this.optionsRepo.remove(option);
  }
}
