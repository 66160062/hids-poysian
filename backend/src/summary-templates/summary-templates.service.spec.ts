import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SummaryTemplatesService } from './summary-templates.service';
import { SummaryTemplate } from './entities/summary-template.entity';

describe('SummaryTemplatesService', () => {
  let service: SummaryTemplatesService;
  let templatesRepo: {
    create: jest.Mock;
    save: jest.Mock;
    find: jest.Mock;
    findOneOrFail: jest.Mock;
    findOneByOrFail: jest.Mock;
    remove: jest.Mock;
  };

  beforeEach(async () => {
    templatesRepo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOneOrFail: jest.fn(),
      findOneByOrFail: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SummaryTemplatesService,
        {
          provide: getRepositoryToken(SummaryTemplate),
          useValue: templatesRepo,
        },
      ],
    }).compile();

    service = module.get<SummaryTemplatesService>(SummaryTemplatesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('loads relations in deterministic order and sorts house direction options', async () => {
    templatesRepo.find.mockResolvedValue([
      {
        templateId: 1,
        label: 'ทิศทางของบ้าน',
        options: [
          { optionId: 59, value: 'ตะวันออกเฉียงใต้' },
          { optionId: 1, value: 'เหนือ' },
          { optionId: 5, value: 'ตะวันตกเฉียงใต้' },
          { optionId: 6, value: 'ตะวันออกเฉียงเหนือ' },
          { optionId: 2, value: 'ใต้' },
          { optionId: 60, value: 'ตะวันตกเฉียงเหนือ' },
          { optionId: 3, value: 'ตะวันออก' },
          { optionId: 4, value: 'ตะวันตก' },
        ],
      },
    ]);

    const result = await service.findAll();

    expect(templatesRepo.find).toHaveBeenCalledWith({
      relations: ['options'],
      order: { templateId: 'ASC', options: { optionId: 'ASC' } },
    });
    expect(result[0].options.map((o) => o.value)).toEqual([
      'เหนือ',
      'ใต้',
      'ตะวันออก',
      'ตะวันตก',
      'ตะวันออกเฉียงเหนือ',
      'ตะวันออกเฉียงใต้',
      'ตะวันตกเฉียงใต้',
      'ตะวันตกเฉียงเหนือ',
    ]);
  });

  it('updates trimmed fields onto the loaded template before saving', async () => {
    templatesRepo.findOneByOrFail.mockResolvedValue({
      templateId: 4,
      category: 'เดิม',
      label: 'เดิม',
      categoryEn: null,
      labelEn: null,
    });
    templatesRepo.save.mockImplementation((value: unknown) => value);

    await expect(
      service.update(4, { label: '  ใหม่  ', labelEn: ' New ' }),
    ).resolves.toMatchObject({
      templateId: 4,
      label: 'ใหม่',
      labelEn: 'New',
    });
  });

  it('hard-removes a template once loaded', async () => {
    templatesRepo.findOneByOrFail.mockResolvedValue({ templateId: 4 });

    await service.remove(4);

    expect(templatesRepo.remove).toHaveBeenCalledWith({ templateId: 4 });
  });
});
