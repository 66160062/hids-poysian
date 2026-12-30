import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ForbiddenException } from '@nestjs/common';
import { InspectionJobsService } from './inspection-jobs.service';
import { InspectionJob } from './entities/inspection-job.entity';
import { Customer } from 'src/customers/entities/customer.entity';
import { Address } from 'src/addresses/entities/address.entity';
import { HouseType } from 'src/house-types/entities/house-type.entity';
import { Contractor } from 'src/contractor/entities/contractor.entity';
import { Branch } from 'src/branches/entities/branch.entity';
import { DataSource } from 'typeorm';

describe('InspectionJobsService', () => {
  let service: InspectionJobsService;
  let inspectionsRepo: {
    findOneBy: jest.Mock;
    findOne: jest.Mock;
    softDelete: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let dataSource: { query: jest.Mock };

  beforeEach(async () => {
    inspectionsRepo = {
      findOneBy: jest.fn(),
      findOne: jest.fn(),
      softDelete: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    dataSource = { query: jest.fn() };
    const repoMock = {
      findOneBy: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InspectionJobsService,
        {
          provide: getRepositoryToken(InspectionJob),
          useValue: inspectionsRepo,
        },
        { provide: getRepositoryToken(Customer), useValue: repoMock },
        { provide: getRepositoryToken(Address), useValue: repoMock },
        { provide: getRepositoryToken(HouseType), useValue: repoMock },
        { provide: getRepositoryToken(Contractor), useValue: repoMock },
        { provide: getRepositoryToken(Branch), useValue: repoMock },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = module.get<InspectionJobsService>(InspectionJobsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should reject updates for locked jobs', async () => {
    inspectionsRepo.findOneBy.mockResolvedValue({
      jobId: 12,
      status: 'Locked',
    });

    await expect(
      service.update(12, { projectName: 'Updated' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('should reject deletes for locked jobs', async () => {
    inspectionsRepo.findOneBy.mockResolvedValue({
      jobId: 12,
      status: 'Locked',
    });

    await expect(service.remove(12)).rejects.toBeInstanceOf(ForbiddenException);
    expect(inspectionsRepo.softDelete).not.toHaveBeenCalled();
  });

  describe('isReadyForRound2 decoupled from contractor repair threshold', () => {
    it('returns isReadyForRound2=true with 0% contractorProgress when latest round is APPROVED and has open defects', async () => {
      inspectionsRepo.findOne.mockResolvedValue({
        jobId: 10,
        status: 'Active',
        rounds: [{ roundId: 101, roundNumber: 1, status: 'APPROVED' }],
      });
      dataSource.query.mockResolvedValue([
        { latest_round_id: 101, total: '4', repaired: '0', latest_open: '4' },
      ]);

      const result = await service.findOne(10);

      expect(result.contractorProgress).toBe(0);
      expect(result.isReadyForRound2).toBe(true);
      expect(dataSource.query).toHaveBeenCalledWith(expect.any(String), [
        [101],
      ]);
    });

    it('returns isReadyForRound2=false when latest round is not APPROVED even if contractorProgress >= 50%', async () => {
      inspectionsRepo.findOne.mockResolvedValue({
        jobId: 10,
        status: 'Active',
        rounds: [{ roundId: 101, roundNumber: 1, status: 'SUBMITTED' }],
      });
      dataSource.query.mockResolvedValue([
        { latest_round_id: 101, total: '4', repaired: '3', latest_open: '4' },
      ]);

      const result = await service.findOne(10);

      expect(result.contractorProgress).toBe(75);
      expect(result.isReadyForRound2).toBe(false);
    });

    it('returns isReadyForRound2=false when job is Completed', async () => {
      inspectionsRepo.findOne.mockResolvedValue({
        jobId: 10,
        status: 'Completed',
        rounds: [{ roundId: 101, roundNumber: 1, status: 'APPROVED' }],
      });
      dataSource.query.mockResolvedValue([
        { latest_round_id: 101, total: '4', repaired: '4', latest_open: '1' },
      ]);

      const result = await service.findOne(10);

      expect(result.isReadyForRound2).toBe(false);
    });

    it('returns isReadyForRound2=false when latest round has 0 open defects', async () => {
      inspectionsRepo.findOne.mockResolvedValue({
        jobId: 10,
        status: 'Active',
        rounds: [
          { roundId: 101, roundNumber: 1, status: 'APPROVED' },
          { roundId: 102, roundNumber: 2, status: 'APPROVED' },
        ],
      });
      dataSource.query.mockResolvedValue([
        { latest_round_id: 102, total: '6', repaired: '3', latest_open: '0' },
      ]);

      const result = await service.findOne(10);

      expect(result.contractorProgress).toBe(50);
      expect(result.isReadyForRound2).toBe(false);
      expect(dataSource.query).toHaveBeenCalledWith(expect.any(String), [
        [102],
      ]);
    });

    it('computes isReadyForRound2 consistently in findAll without contractor progress', async () => {
      const qb = {
        leftJoin: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([
          [
            {
              jobId: 20,
              status: 'Active',
              rounds: [{ roundId: 201, roundNumber: 1, status: 'APPROVED' }],
            },
            {
              jobId: 21,
              status: 'Draft',
              rounds: [],
            },
            {
              jobId: 22,
              status: 'Active',
              rounds: [{ roundId: 221, roundNumber: 1, status: 'APPROVED' }],
            },
          ],
          3,
        ]),
      };
      inspectionsRepo.createQueryBuilder.mockReturnValue(qb);
      dataSource.query.mockResolvedValueOnce([
        { latest_round_id: 201, total: '3', repaired: '0', latest_open: '3' },
      ]);

      const result = await service.findAll(1, 10);

      expect(result.data[0].contractorProgress).toBe(0);
      expect(result.data[0].isReadyForRound2).toBe(true);
      expect(result.data[1].contractorProgress).toBe(0);
      expect(result.data[1].isReadyForRound2).toBe(false);
      // ไม่มี defect เลย ถือว่าซ่อมครบ แต่ไม่มีอะไรให้เปิดรอบถัดไป
      expect(result.data[2].contractorProgress).toBe(100);
      expect(result.data[2].isReadyForRound2).toBe(false);
      expect(dataSource.query).toHaveBeenCalledTimes(1);
    });
  });
});
