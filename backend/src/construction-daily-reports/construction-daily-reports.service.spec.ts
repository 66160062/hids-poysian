import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { ConstructionDailyReportsService } from './construction-daily-reports.service';
import { CreateConstructionDailyReportDto } from './dto/create-construction-daily-report.dto';
import { PersonnelType } from './entities/daily-personnel.entity';
import { StorageService } from 'src/storage/storage.service';

describe('ConstructionDailyReportsService', () => {
  let service: ConstructionDailyReportsService;
  let mockDataSource: {
    transaction: jest.Mock;
    getRepository: jest.Mock;
  };

  let storageService: { uploadImage: jest.Mock; deleteFile: jest.Mock };

  // Factory สำหรับสร้าง mock EntityManager ที่ใช้ใน transaction callback
  const createMockManager = (overrides?: {
    roundFindOneBy?: jest.Mock;
  }): EntityManager => {
    const savedReport = {
      dailyReportId: 1,
      reportDate: '2026-06-19',
      weather: 'Sunny',
      workingPeriod: '08:00 - 17:00',
    };

    const fullReport = {
      ...savedReport,
      workItems: [{ workItemId: 1, description: 'เทปูน' }],
      personnels: [
        {
          personnelId: 1,
          name: 'ช่างไม้',
          type: PersonnelType.WORKER,
          count: 3,
        },
      ],
      issues: [{ issueId: 1, description: 'ปูนขาด', note: 'รอดำเนินการ' }],
      accidents: [
        {
          accidentReportId: 1,
          accidentCount: 1,
          description: 'คนงานตกจากนั่งร้าน',
        },
      ],
      machines: [
        {
          dailyMachineId: 1,
          machineSize: 'PC200',
          quantity: 2,
          workingHours: 8,
        },
      ],
    };

    const repoMocks: Record<string, Record<string, jest.Mock>> = {};

    const getRepoMock = (entityClass: { name: string }) => {
      const name = entityClass.name;
      if (!repoMocks[name]) {
        repoMocks[name] = {
          existsBy: jest.fn().mockResolvedValue(true),
          findOneBy: jest.fn(),
          findOneOrFail: jest.fn(),
          create: jest.fn((data: Record<string, unknown>) => data),
          save: jest.fn(
            (data: Record<string, unknown> | Record<string, unknown>[]) =>
              Array.isArray(data) ? data : { ...data, ...savedReport },
          ),
        };
      }
      return repoMocks[name];
    };

    const manager = {
      getRepository: jest.fn((entityClass: { name: string }) => {
        const repo = getRepoMock(entityClass);

        // Override สำหรับ InspectionRound.findOneBy
        if (entityClass.name === 'InspectionRound') {
          repo.findOneBy =
            overrides?.roundFindOneBy ??
            jest.fn().mockResolvedValue({ roundId: 1 });
        }

        // Override สำหรับ ConstructionDailyReport.findOneOrFail
        if (entityClass.name === 'ConstructionDailyReport') {
          repo.findOneOrFail = jest.fn().mockResolvedValue(fullReport);
        }

        return repo;
      }),
    } as unknown as EntityManager;

    return manager;
  };

  beforeEach(async () => {
    mockDataSource = {
      transaction: jest.fn(),
      // eslint-disable-next-line @typescript-eslint/unbound-method
      getRepository: createMockManager().getRepository as jest.Mock,
    };
    storageService = {
      uploadImage: jest.fn().mockResolvedValue('https://example.com/mock.jpg'),
      deleteFile: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConstructionDailyReportsService,
        { provide: DataSource, useValue: mockDataSource },
        { provide: StorageService, useValue: storageService },
      ],
    }).compile();

    service = module.get<ConstructionDailyReportsService>(
      ConstructionDailyReportsService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const photo = (name: string) =>
      ({ buffer: Buffer.from(name) }) as Express.Multer.File;

    const validDto: CreateConstructionDailyReportDto = {
      roundId: 1,
      reportDate: '2026-06-19',
      weather: 'Sunny',
      workingPeriod: '08:00 - 17:00',
      workItems: [
        {
          description: 'เทปูนพื้น',
          location: 'ห้องรับแขก',
          unit: 'ตร.ม.',
          actualPercent: 80,
        },
      ],
      personnels: [
        { name: 'ช่างไม้', type: PersonnelType.WORKER, count: 3 },
        { name: 'วิศวกรสนาม', type: PersonnelType.PERSONNEL, count: 1 },
      ],
      issues: [{ description: 'ปูนขาด', note: 'รอดำเนินการ' }],
      accidents: [{ accidentCount: 1, description: 'คนงานตกจากนั่งร้าน' }],
      machines: [
        {
          machineName: 'รถแบ็คโฮ',
          machineSize: 'PC200',
          quantity: 2,
          workingHours: 8,
        },
      ],
    };

    it('should create daily report with all child entities including accidents and machines in a transaction', async () => {
      const manager = createMockManager();

      mockDataSource.transaction.mockImplementation(
        async (cb: (manager: EntityManager) => Promise<unknown>) => cb(manager),
      );

      const result = await service.create(JSON.stringify(validDto), [], {}, 1);

      // ตรวจว่า transaction ถูกเรียก
      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);

      // ตรวจว่า getRepository ถูกเรียกสำหรับ entity ต่างๆ
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(manager.getRepository).toHaveBeenCalled();

      // ตรวจว่า result มี relations กลับมาครบทุกตาราง
      expect(result).toHaveProperty('workItems');
      expect(result).toHaveProperty('personnels');
      expect(result).toHaveProperty('issues');
      expect(result).toHaveProperty('accidents');
      expect(result).toHaveProperty('machines');
    });

    it('should throw NotFoundException when round does not exist', async () => {
      const manager = createMockManager({
        roundFindOneBy: jest.fn().mockResolvedValue(null),
      });

      mockDataSource.transaction.mockImplementation(
        async (cb: (manager: EntityManager) => Promise<unknown>) => cb(manager),
      );

      await expect(
        service.create(JSON.stringify(validDto), [], {}, 1),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('should create report without optional child entities', async () => {
      const dtoWithoutChildren: CreateConstructionDailyReportDto = {
        roundId: 1,
        reportDate: '2026-06-19',
        weather: 'Rainy',
      };

      const manager = createMockManager();

      mockDataSource.transaction.mockImplementation(
        async (cb: (manager: EntityManager) => Promise<unknown>) => cb(manager),
      );

      const result = await service.create(
        JSON.stringify(dtoWithoutChildren),
        [],
        {},
        1,
      );

      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
      expect(result).toBeDefined();
    });

    it('should propagate errors and rollback transaction', async () => {
      mockDataSource.transaction.mockRejectedValue(
        new Error('Database connection lost'),
      );

      await expect(
        service.create(JSON.stringify(validDto), [], {}, 1),
      ).rejects.toThrow('Database connection lost');
    });

    it('rejects a payload that is not JSON before it uploads anything', async () => {
      await expect(
        service.create('{oops', [], { photos: [photo('a')] }, 1),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(storageService.uploadImage).not.toHaveBeenCalled();
    });

    it('finishes the uploads before it opens the transaction', async () => {
      const steps: string[] = [];
      storageService.uploadImage.mockImplementation(() => {
        steps.push('upload');
        return Promise.resolve('https://example.com/mock.jpg');
      });
      mockDataSource.transaction.mockImplementation(
        (cb: (manager: EntityManager) => Promise<unknown>) => {
          steps.push('transaction');
          return cb(createMockManager());
        },
      );

      await service.create(
        JSON.stringify(validDto),
        ['งานปูน'],
        { panoramaFile: [photo('pano')], photos: [photo('a')] },
        1,
      );

      expect(steps).toEqual(['upload', 'upload', 'transaction']);
    });

    it('removes the uploaded photos when the report is not saved', async () => {
      storageService.uploadImage
        .mockResolvedValueOnce('https://example.com/pano.jpg')
        .mockResolvedValueOnce('https://example.com/a.jpg');
      mockDataSource.transaction.mockRejectedValue(new Error('save failed'));

      await expect(
        service.create(
          JSON.stringify(validDto),
          [],
          { panoramaFile: [photo('pano')], photos: [photo('a')] },
          1,
        ),
      ).rejects.toThrow('save failed');

      expect(storageService.deleteFile.mock.calls).toEqual([
        ['https://example.com/pano.jpg'],
        ['https://example.com/a.jpg'],
      ]);
    });

    it('should create report with only accidents (no machines)', async () => {
      const dtoWithAccidentsOnly: CreateConstructionDailyReportDto = {
        roundId: 1,
        reportDate: '2026-06-19',
        accidents: [{ accidentCount: 2, description: 'อุปกรณ์ชำรุด' }],
      };

      const manager = createMockManager();

      mockDataSource.transaction.mockImplementation(
        async (cb: (manager: EntityManager) => Promise<unknown>) => cb(manager),
      );

      const result = await service.create(
        JSON.stringify(dtoWithAccidentsOnly),
        [],
        {},
        1,
      );

      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
      expect(result).toHaveProperty('accidents');
    });

    it('should create report with only machines (no accidents)', async () => {
      const dtoWithMachinesOnly: CreateConstructionDailyReportDto = {
        roundId: 1,
        reportDate: '2026-06-19',
        machines: [
          {
            machineName: 'รถเครน',
            machineSize: '50T',
            quantity: 1,
            workingHours: 4,
          },
        ],
      };

      const manager = createMockManager();

      mockDataSource.transaction.mockImplementation(
        async (cb: (manager: EntityManager) => Promise<unknown>) => cb(manager),
      );

      const result = await service.create(
        JSON.stringify(dtoWithMachinesOnly),
        [],
        {},
        1,
      );

      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
      expect(result).toHaveProperty('machines');
    });
  });

  describe('findByRound', () => {
    it('should throw NotFoundException when no report exists for roundId', async () => {
      const repoMock = {
        findOne: jest.fn().mockResolvedValue(null),
      };
      mockDataSource.getRepository = jest.fn().mockReturnValue(repoMock);

      await expect(service.findByRound(999)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('should return report with all relations including accidents and machines when found', async () => {
      const expectedReport = {
        dailyReportId: 1,
        reportDate: '2026-06-19',
        workItems: [{ workItemId: 1 }],
        personnels: [{ personnelId: 1 }],
        issues: [{ issueId: 1 }],
        accidents: [{ accidentReportId: 1 }],
        machines: [{ dailyMachineId: 1 }],
      };

      const repoMock = {
        findOne: jest.fn().mockResolvedValue(expectedReport),
      };
      mockDataSource.getRepository = jest.fn().mockReturnValue(repoMock);

      const result = await service.findByRound(1);

      expect(result).toEqual(expectedReport);
      expect(repoMock.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { round: { roundId: 1 } },
          relationLoadStrategy: 'query',
        }),
      );
    });
  });

  describe('findPreviousRoundWorkItems', () => {
    it('should return empty array when current round is not found', async () => {
      const roundRepoMock = { findOne: jest.fn().mockResolvedValue(null) };
      mockDataSource.getRepository = jest.fn().mockReturnValue(roundRepoMock);

      const result = await service.findPreviousRoundWorkItems(999);

      expect(result).toEqual([]);
    });

    it('should return empty array when roundNumber is 1 (first round)', async () => {
      const roundRepoMock = {
        findOne: jest.fn().mockResolvedValue({
          roundId: 1,
          roundNumber: 1,
          job: { jobId: 10 },
        }),
      };
      mockDataSource.getRepository = jest.fn().mockReturnValue(roundRepoMock);

      const result = await service.findPreviousRoundWorkItems(1);

      expect(result).toEqual([]);
    });

    it('should return empty array when previous round does not exist', async () => {
      const findOneMock = jest
        .fn()
        // 1st call: current round (found)
        .mockResolvedValueOnce({
          roundId: 2,
          roundNumber: 2,
          job: { jobId: 10 },
        })
        // 2nd call: previous round (not found)
        .mockResolvedValueOnce(null);

      mockDataSource.getRepository = jest.fn().mockReturnValue({
        findOne: findOneMock,
      });

      const result = await service.findPreviousRoundWorkItems(2);

      expect(result).toEqual([]);
    });

    it('should return empty array when previous round has no daily report', async () => {
      // Separate mocks for InspectionRound and ConstructionDailyReport repos
      const roundFindOneMock = jest
        .fn()
        .mockResolvedValueOnce({
          roundId: 2,
          roundNumber: 2,
          job: { jobId: 10 },
        })
        .mockResolvedValueOnce({ roundId: 1, roundNumber: 1 });

      const reportFindOneMock = jest.fn().mockResolvedValue(null);

      mockDataSource.getRepository = jest
        .fn()
        .mockImplementation((entity: { name: string }) => {
          if (entity.name === 'InspectionRound') {
            return { findOne: roundFindOneMock };
          }
          return { findOne: reportFindOneMock };
        });

      const result = await service.findPreviousRoundWorkItems(2);

      expect(result).toEqual([]);
    });

    it('should return only work items with actualPercent < 100 (filter out 100%)', async () => {
      const workItemsFromPrevious = [
        {
          workItemId: 1,
          description: 'เทปูนพื้น',
          actualPercent: 80,
          location: 'ห้องรับแขก',
          unit: 'ตร.ม.',
        },
        {
          workItemId: 2,
          description: 'ทาสีผนัง',
          actualPercent: 100,
          location: 'ห้องนอน',
          unit: 'ตร.ม.',
        },
        {
          workItemId: 3,
          description: 'ติดตั้งประตู',
          actualPercent: 50,
          location: 'ห้องน้ำ',
          unit: 'ชิ้น',
        },
      ];

      const roundFindOneMock = jest
        .fn()
        .mockResolvedValueOnce({
          roundId: 3,
          roundNumber: 3,
          job: { jobId: 10 },
        })
        .mockResolvedValueOnce({ roundId: 2, roundNumber: 2 });

      const reportFindOneMock = jest
        .fn()
        .mockResolvedValue({ workItems: workItemsFromPrevious });

      mockDataSource.getRepository = jest
        .fn()
        .mockImplementation((entity: { name: string }) => {
          if (entity.name === 'InspectionRound') {
            return { findOne: roundFindOneMock };
          }
          return { findOne: reportFindOneMock };
        });

      const result = await service.findPreviousRoundWorkItems(3);

      // Should return 2 items (80% and 50%), filter out 100%
      expect(result).toHaveLength(2);
      expect(result[0].description).toBe('เทปูนพื้น');
      expect(result[0].actualPercent).toBe(80);
      expect(result[1].description).toBe('ติดตั้งประตู');
      expect(result[1].actualPercent).toBe(50);
    });
  });

  describe('findPreviousRoundCrew', () => {
    it('should return null when the current round is the first round', async () => {
      mockDataSource.getRepository = jest.fn().mockReturnValue({
        findOne: jest.fn().mockResolvedValue({
          roundId: 1,
          roundNumber: 1,
          job: { jobId: 10 },
        }),
      });

      await expect(service.findPreviousRoundCrew(1)).resolves.toBeNull();
    });

    it('should return null when the previous round has no daily report', async () => {
      const roundFindOneMock = jest
        .fn()
        .mockResolvedValueOnce({
          roundId: 2,
          roundNumber: 2,
          job: { jobId: 10 },
        })
        .mockResolvedValueOnce({ roundId: 1, roundNumber: 1 });
      mockDataSource.getRepository = jest
        .fn()
        .mockImplementation((entity: { name: string }) =>
          entity.name === 'InspectionRound'
            ? { findOne: roundFindOneMock }
            : { findOne: jest.fn().mockResolvedValue(null) },
        );

      await expect(service.findPreviousRoundCrew(2)).resolves.toBeNull();
    });

    it('should return working period, weather, personnels and machines from the previous round report', async () => {
      const roundFindOneMock = jest
        .fn()
        .mockResolvedValueOnce({
          roundId: 3,
          roundNumber: 3,
          job: { jobId: 10 },
        })
        .mockResolvedValueOnce({ roundId: 2, roundNumber: 2 });
      const personnels = [
        { name: 'ช่างไม้', type: PersonnelType.WORKER, count: 4, hours: 8 },
      ];
      const machines = [
        { machineName: 'รถแบ็คโฮ', quantity: 1, workingHours: 6 },
      ];
      const reportFindOneMock = jest.fn().mockResolvedValue({
        workingPeriod: '08:00 - 17:00',
        weather: 'Rainy',
        personnels,
        machines,
      });
      mockDataSource.getRepository = jest
        .fn()
        .mockImplementation((entity: { name: string }) =>
          entity.name === 'InspectionRound'
            ? { findOne: roundFindOneMock }
            : { findOne: reportFindOneMock },
        );

      const result = await service.findPreviousRoundCrew(3);

      expect(reportFindOneMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { round: { roundId: 2 } },
          relations: ['personnels', 'machines'],
        }),
      );
      expect(result).toEqual({
        workingPeriod: '08:00 - 17:00',
        weather: 'Rainy',
        personnels,
        machines,
      });
    });
  });
});
