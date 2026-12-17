import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SummaryTemplateOptionsService } from './summary-template-options.service';
import { SummaryTemplateOption } from './entities/summary-template-option.entity';
import { SummaryTemplate } from 'src/summary-templates/entities/summary-template.entity';

describe('SummaryTemplateOptionsService', () => {
  let service: SummaryTemplateOptionsService;
  let optionsRepo: {
    create: jest.Mock;
    save: jest.Mock;
    find: jest.Mock;
    findOneOrFail: jest.Mock;
    findOneByOrFail: jest.Mock;
    remove: jest.Mock;
  };
  let templatesRepo: { findOneByOrFail: jest.Mock };

  beforeEach(async () => {
    optionsRepo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOneOrFail: jest.fn(),
      findOneByOrFail: jest.fn(),
      remove: jest.fn(),
    };
    templatesRepo = { findOneByOrFail: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SummaryTemplateOptionsService,
        {
          provide: getRepositoryToken(SummaryTemplateOption),
          useValue: optionsRepo,
        },
        {
          provide: getRepositoryToken(SummaryTemplate),
          useValue: templatesRepo,
        },
      ],
    }).compile();

    service = module.get<SummaryTemplateOptionsService>(
      SummaryTemplateOptionsService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('attaches the parent template and persists all option fields when creating', async () => {
    templatesRepo.findOneByOrFail.mockResolvedValue({ templateId: 2 });
    optionsRepo.create.mockImplementation((value: unknown) => value);
    optionsRepo.save.mockImplementation((value: unknown) => value);

    const result = await service.create({
      templateId: 2,
      value: '  ตะวันออกเฉียงใต้  ',
      valueEn: ' Southeast ',
      group: ' ทิศทาง ',
      groupEn: ' Direction ',
      type: 'radio',
    });

    expect(templatesRepo.findOneByOrFail).toHaveBeenCalledWith({
      templateId: 2,
    });
    expect(result).toMatchObject({
      value: 'ตะวันออกเฉียงใต้',
      valueEn: 'Southeast',
      group: 'ทิศทาง',
      groupEn: 'Direction',
      type: 'radio',
      template: { templateId: 2 },
    });
  });

  it('defaults type to radio and normalizes blank optional fields to null', async () => {
    templatesRepo.findOneByOrFail.mockResolvedValue({ templateId: 2 });
    optionsRepo.create.mockImplementation((value: unknown) => value);
    optionsRepo.save.mockImplementation((value: unknown) => value);

    const result = await service.create({
      templateId: 2,
      value: 'ดี',
      valueEn: '   ',
      group: '',
    });

    expect(result).toMatchObject({
      value: 'ดี',
      valueEn: null,
      group: null,
      groupEn: null,
      type: 'radio',
      isActive: true,
      sortOrder: 0,
      template: { templateId: 2 },
    });
  });

  it('updates isActive and sortOrder and reorders options sequentially', async () => {
    optionsRepo.findOneOrFail.mockResolvedValue({
      optionId: 9,
      value: 'ดี',
      group: null,
      groupEn: null,
      type: 'radio',
      isActive: true,
      sortOrder: 0,
      template: { templateId: 2 },
    });
    optionsRepo.save.mockImplementation((value: unknown) => value);

    await expect(
      service.update(9, { isActive: false, sortOrder: 4 }),
    ).resolves.toMatchObject({
      optionId: 9,
      isActive: false,
      sortOrder: 4,
    });

    const update = jest.fn().mockResolvedValue({ affected: 1 });
    (optionsRepo as Record<string, unknown>).update = update;

    await expect(service.reorder([22, 11])).resolves.toEqual({ updated: 2 });
    expect(update).toHaveBeenNthCalledWith(
      1,
      { optionId: 22 },
      { sortOrder: 1 },
    );
    expect(update).toHaveBeenNthCalledWith(
      2,
      { optionId: 11 },
      { sortOrder: 2 },
    );
  });

  it('updates option fields and syncs sibling options in the same group when type or groupEn changes', async () => {
    const execute = jest.fn().mockResolvedValue({ affected: 1 });
    const qb = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      execute,
    };
    (optionsRepo as Record<string, unknown>).createQueryBuilder = jest
      .fn()
      .mockReturnValue(qb);

    optionsRepo.findOneOrFail.mockResolvedValue({
      optionId: 9,
      value: 'ดี',
      group: 'รายละเอียด',
      groupEn: 'Details',
      type: 'radio',
      template: { templateId: 2 },
    });
    optionsRepo.save.mockImplementation((value: unknown) => value);

    await expect(
      service.update(9, { value: 'แย่', type: 'checkbox' }),
    ).resolves.toMatchObject({
      optionId: 9,
      value: 'แย่',
      type: 'checkbox',
    });

    expect(qb.set).toHaveBeenCalledWith({ type: 'checkbox' });
    expect(execute).toHaveBeenCalledTimes(1);
  });

  it('hard-removes an option once loaded', async () => {
    optionsRepo.findOneByOrFail.mockResolvedValue({ optionId: 9 });

    await service.remove(9);

    expect(optionsRepo.remove).toHaveBeenCalledWith({ optionId: 9 });
  });
});
