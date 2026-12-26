import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, Not } from 'typeorm';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { InspectionRoundsService } from './inspection-rounds.service';
import { InspectionRound } from './entities/inspection-round.entity';
import {
  ApprovalLogAction,
  InspectionRoundApprovalLog,
} from './entities/inspection-round-approval-log.entity';
import { InspectionJob } from 'src/inspection-jobs/entities/inspection-job.entity';
import { InspectionTeamMember } from 'src/inspection-team-members/entities/inspection-team-member.entity';
import { User } from 'src/users/entities/user.entity';
import { Defect, DefectStatus } from 'src/defects/entities/defect.entity';
import { ActivityLogsService } from 'src/activity-logs/activity-logs.service';
import { MailService } from 'src/mail/mail.service';
import { NotificationsService } from 'src/notifications/notifications.service';
import { AuthService } from 'src/auth/auth.service';
import { ContractorService } from 'src/contractor/contractor.service';
import { StorageService } from 'src/storage/storage.service';
import { ReportsService } from 'src/reports/reports.service';

function createQueryRunnerMock() {
  const lockedQb = {
    setLock: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };
  const managerRoundRepo = {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
  };
  return {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    lockedQb,
    managerRoundRepo,
    manager: {
      create: jest.fn((_entity, value) => value),
      save: jest.fn((value) => value),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      findOneByOrFail: jest.fn(),
      findOneOrFail: jest.fn(),
      count: jest.fn().mockResolvedValue(1),
      createQueryBuilder: jest.fn(() => lockedQb),
      getRepository: jest.fn(() => managerRoundRepo),
    },
  };
}

describe('InspectionRoundsService', () => {
  let service: InspectionRoundsService;
  let roundsRepo: {
    find: jest.Mock;
    findOne: jest.Mock;
    findOneByOrFail: jest.Mock;
    findOneOrFail: jest.Mock;
    save: jest.Mock;
    softRemove: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let jobsRepo: {
    findOneByOrFail: jest.Mock;
    findOneOrFail: jest.Mock;
    find: jest.Mock;
    save: jest.Mock;
  };
  let approvalLogsRepo: {
    find: jest.Mock;
    count: jest.Mock;
  };
  let usersRepo: {
    findOne: jest.Mock;
  };
  let defectsRepo: {
    count: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let activityLogsService: { log: jest.Mock; logForRound: jest.Mock };
  let mailService: { sendApprovalEmail: jest.Mock };
  let reportsService: {
    getLatestReportPdf: jest.Mock;
    cancelPendingForRound: jest.Mock;
  };
  let notificationsService: { create: jest.Mock };
  let authService: { generateLinkToken: jest.Mock };
  let contractorService: { create: jest.Mock; update: jest.Mock };
  let storageService: { uploadImage: jest.Mock };
  let queryRunner: ReturnType<typeof createQueryRunnerMock>;
  let dataSource: { createQueryRunner: jest.Mock };

  beforeEach(async () => {
    roundsRepo = {
      find: jest.fn(),
      findOne: jest.fn(),
      findOneByOrFail: jest.fn(),
      findOneOrFail: jest.fn(),
      save: jest.fn(),
      softRemove: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    jobsRepo = {
      findOneByOrFail: jest.fn(),
      findOneOrFail: jest.fn(),
      find: jest.fn(),
      save: jest.fn(),
    };
    approvalLogsRepo = {
      find: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    };
    usersRepo = {
      findOne: jest.fn().mockResolvedValue({ id: 1, fullName: 'Admin One' }),
    };
    defectsRepo = {
      count: jest.fn().mockResolvedValue(0),
      createQueryBuilder: jest.fn(() => ({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getCount: jest.fn().mockResolvedValue(0),
      })),
    };
    activityLogsService = { log: jest.fn(), logForRound: jest.fn() };
    mailService = { sendApprovalEmail: jest.fn().mockResolvedValue(undefined) };
    reportsService = {
      getLatestReportPdf: jest.fn().mockResolvedValue(Buffer.from('%PDF')),
      cancelPendingForRound: jest.fn(),
    };
    notificationsService = { create: jest.fn() };
    authService = {
      generateLinkToken: jest.fn().mockResolvedValue({
        url: 'http://localhost:9000/#/view/prj-1?token=mock-token',
      }),
    };
    contractorService = {
      create: jest.fn(),
      update: jest.fn(),
    };
    storageService = {
      uploadImage: jest.fn(),
    };
    queryRunner = createQueryRunnerMock();
    dataSource = { createQueryRunner: jest.fn(() => queryRunner) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InspectionRoundsService,
        { provide: getRepositoryToken(InspectionRound), useValue: roundsRepo },
        {
          provide: getRepositoryToken(InspectionRoundApprovalLog),
          useValue: approvalLogsRepo,
        },
        { provide: getRepositoryToken(InspectionJob), useValue: jobsRepo },
        { provide: getRepositoryToken(InspectionTeamMember), useValue: {} },
        { provide: getRepositoryToken(User), useValue: usersRepo },
        { provide: getRepositoryToken(Defect), useValue: defectsRepo },
        { provide: DataSource, useValue: dataSource },
        { provide: ActivityLogsService, useValue: activityLogsService },
        { provide: MailService, useValue: mailService },
        { provide: NotificationsService, useValue: notificationsService },
        { provide: AuthService, useValue: authService },
        { provide: ContractorService, useValue: contractorService },
        { provide: StorageService, useValue: storageService },
        { provide: ReportsService, useValue: reportsService },
      ],
    }).compile();

    service = module.get<InspectionRoundsService>(InspectionRoundsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('rejects a scheduled date in the past', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      await expect(
        service.create({
          jobId: 1,
          scheduledDate: yesterday.toISOString(),
        } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects creating a new round on a job that is already closed', async () => {
      jobsRepo.findOneByOrFail.mockResolvedValue({
        jobId: 1,
        status: 'Completed',
      });

      await expect(
        service.create({ jobId: 1 } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(roundsRepo.findOne).not.toHaveBeenCalled();
    });

    it('rejects creating a new round while the previous one is still open', async () => {
      jobsRepo.findOneByOrFail.mockResolvedValue({ jobId: 1 });
      roundsRepo.findOne.mockResolvedValue({ status: 'SUBMITTED' });

      await expect(
        service.create({ jobId: 1 } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('allows creating a new round once the previous one is approved', async () => {
      jobsRepo.findOneByOrFail.mockResolvedValue({
        jobId: 1,
        status: 'Active',
      });
      roundsRepo.findOne.mockResolvedValue({
        status: 'APPROVED',
        roundId: 5,
        summaryCompletedAt: null,
      });

      const result = await service.create({ jobId: 1 } as never);

      expect(queryRunner.startTransaction).toHaveBeenCalled();
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(result).toMatchObject({ jobId: 1 });
      expect(activityLogsService.log).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          type: 'round_scheduled',
          titleEn: expect.stringContaining('Inspection round') as unknown,
        }),
        undefined,
      );
    });

    it('rolls back the transaction when saving fails', async () => {
      jobsRepo.findOneByOrFail.mockResolvedValue({
        jobId: 1,
        status: 'Active',
      });
      roundsRepo.findOne.mockResolvedValue(null);
      queryRunner.manager.save.mockRejectedValueOnce(new Error('db error'));

      await expect(service.create({ jobId: 1 } as never)).rejects.toThrow(
        'db error',
      );
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
      expect(queryRunner.release).toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('rejects a scheduled date in the past for a regular round', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 2);
      roundsRepo.findOneByOrFail.mockResolvedValue({
        roundId: 1,
        isBackdated: false,
      });

      await expect(
        service.update(1, { scheduledDate: yesterday.toISOString() } as never),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(roundsRepo.save).not.toHaveBeenCalled();
    });

    it('allows a scheduled date in the past for a backdated round', async () => {
      const past = new Date();
      past.setDate(past.getDate() - 15);
      roundsRepo.findOneByOrFail.mockResolvedValue({
        roundId: 1,
        isBackdated: true,
      });
      roundsRepo.save.mockImplementation((value) => value);

      await expect(
        service.update(1, { scheduledDate: past.toISOString() } as never),
      ).resolves.toMatchObject({ roundId: 1, isBackdated: true });
    });

    it('merges the dto onto the loaded round before saving', async () => {
      roundsRepo.findOneByOrFail.mockResolvedValue({
        roundId: 1,
        status: 'DRAFT',
      });
      roundsRepo.save.mockImplementation((value) => value);

      await expect(
        service.update(1, { status: 'READY' }),
      ).resolves.toMatchObject({ roundId: 1, status: 'READY' });
    });
  });

  describe('submit', () => {
    it('rejects when the inspection has not been confirmed yet', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        inspectedAt: null,
        job: { inspectionType: 'Standard' },
      });

      await expect(service.submit(1)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects a non-construction round when the summary has not been confirmed', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        inspectedAt: new Date(),
        summaryCompletedAt: null,
        job: { inspectionType: 'Standard' },
      });

      await expect(service.submit(1)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('allows a construction round to submit without a completed summary', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        inspectedAt: new Date(),
        summaryCompletedAt: null,
        job: {
          jobId: 4,
          inspectionType: 'CONSTRUCTION_INSPECTION',
          status: 'Active',
        },
      });
      defectsRepo.count.mockResolvedValueOnce(3);

      const result = await service.submit(1);

      expect(result).toMatchObject({ status: 'SUBMITTED' });
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(activityLogsService.log).toHaveBeenCalledWith(
        4,
        expect.objectContaining({ type: 'round_submitted', sub: '3 รายการ' }),
        1,
      );
    });
  });

  describe('approveReport', () => {
    it('rejects approving a round that has not been submitted', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        status: 'DRAFT',
      });

      await expect(service.approveReport(1)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('closes the job and stamps completedAt when every defect in the round is verified', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        roundNumber: 1,
        status: 'SUBMITTED',
        job: { jobId: 1, status: 'Pending', inspectionType: 'Standard' },
        teamMembers: [{ inspector: { id: 9 } }],
      });
      defectsRepo.count.mockResolvedValueOnce(0);

      const { data, notification } = await service.approveReport(1);

      expect(defectsRepo.count).toHaveBeenCalledWith({
        where: {
          round: { roundId: 1 },
          status: Not(DefectStatus.VERIFIED),
        },
      });
      expect(data.job.status).toBe('Completed');
      expect(data.job.completedAt).toBe(data.approvedAt);
      expect(notification).toMatchObject({
        type: 'REPORT_APPROVED',
        recipientUserId: 9,
      });
      expect(activityLogsService.log).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          type: 'round_approved',
          sub: 'ปิดงานเรียบร้อย',
        }),
        1,
      );
    });

    it('keeps the job Active while the round still has unverified defects, even on round 2+', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        roundNumber: 3,
        status: 'SUBMITTED',
        job: { jobId: 1, status: 'Pending', inspectionType: 'Standard' },
        teamMembers: [],
      });
      defectsRepo.count.mockResolvedValueOnce(2);

      const { data } = await service.approveReport(1);

      expect(data.job.status).toBe('Active');
      expect(data.job.completedAt).toBeNull();
    });

    it('keeps the round-number rule for construction jobs', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        roundNumber: 1,
        status: 'SUBMITTED',
        job: {
          jobId: 1,
          status: 'Pending',
          inspectionType: 'CONSTRUCTION_INSPECTION',
        },
        teamMembers: [],
      });

      const { data } = await service.approveReport(1);

      expect(defectsRepo.count).not.toHaveBeenCalled();
      expect(data.job.status).toBe('Active');
    });

    it('emails the customer the approval with the report PDF attached', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        roundNumber: 2,
        status: 'SUBMITTED',
        job: {
          jobId: 1,
          status: 'Pending',
          projectName: 'บ้านตัวอย่าง',
          customer: { email: 'customer@example.com', fullName: 'คุณลูกค้า' },
        },
        teamMembers: [],
      });

      await service.approveReport(1);
      await new Promise((resolve) => setImmediate(resolve));

      expect(authService.generateLinkToken).toHaveBeenCalledWith(1, 'customer');
      expect(reportsService.getLatestReportPdf).toHaveBeenCalledWith(
        1,
        'th-TH',
      );
      expect(mailService.sendApprovalEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          customerEmail: 'customer@example.com',
          customerName: 'คุณลูกค้า',
          projectName: 'บ้านตัวอย่าง',
          roundNumber: 2,
          tokenUrl: 'http://localhost:9000/#/view/prj-1?token=mock-token',
          pdfBuffer: Buffer.from('%PDF'),
        }),
      );
    });

    it('emails the customer with the English PDF when preferredLocale is en-US', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        roundNumber: 2,
        status: 'SUBMITTED',
        job: {
          jobId: 1,
          status: 'Pending',
          projectName: 'บ้านตัวอย่าง',
          customer: {
            email: 'customer@example.com',
            fullName: 'คุณลูกค้า',
            preferredLocale: 'en-US',
          },
        },
        teamMembers: [],
      });

      await service.approveReport(1);
      await new Promise((resolve) => setImmediate(resolve));

      expect(reportsService.getLatestReportPdf).toHaveBeenCalledWith(
        1,
        'en-US',
      );
    });

    it('names the round in the log when the server stops before its email is sent', async () => {
      jest.useFakeTimers();
      const logError = jest.spyOn(Logger.prototype, 'error');
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 7,
        roundNumber: 1,
        status: 'SUBMITTED',
        job: {
          jobId: 1,
          status: 'Pending',
          customer: { email: 'customer@example.com' },
        },
        teamMembers: [],
      });
      mailService.sendApprovalEmail.mockReturnValue(new Promise(() => {}));
      await service.approveReport(7);

      const stopped = service.onModuleDestroy();
      await jest.advanceTimersByTimeAsync(15_000);
      await stopped;

      expect(logError).toHaveBeenCalledWith(expect.stringContaining('Round 7'));
      jest.useRealTimers();
    });

    it('skips emailing when the job has no customer email on file', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        roundNumber: 1,
        status: 'SUBMITTED',
        job: { jobId: 1, status: 'Pending' },
        teamMembers: [],
      });

      await service.approveReport(1);
      await new Promise((resolve) => setImmediate(resolve));

      expect(reportsService.getLatestReportPdf).not.toHaveBeenCalled();
      expect(mailService.sendApprovalEmail).not.toHaveBeenCalled();
    });
  });

  describe('confirmInspection / confirmSummary', () => {
    it('stamps inspectedAt on the loaded round', async () => {
      roundsRepo.findOneByOrFail.mockResolvedValue({ roundId: 1 });
      roundsRepo.save.mockImplementation((value) => value);

      const result = await service.confirmInspection(1);

      expect(result.inspectedAt).toBeInstanceOf(Date);
      expect(activityLogsService.logForRound).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ type: 'round_inspected' }),
      );
    });

    it('stamps summaryCompletedAt on the loaded round', async () => {
      roundsRepo.findOneByOrFail.mockResolvedValue({ roundId: 1 });
      roundsRepo.save.mockImplementation((value) => value);

      const result = await service.confirmSummary(1);

      expect(result.summaryCompletedAt).toBeInstanceOf(Date);
    });
  });

  describe('updateJobInfo', () => {
    it('creates a contractor and links it to the job when the job has none yet', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        job: { jobId: 4, contractor: null },
      });
      contractorService.create.mockResolvedValue({
        contractorId: 9,
        fullName: 'สมชาย',
        phoneNumber: '0812345678',
      });
      jobsRepo.findOneOrFail.mockResolvedValue({
        jobId: 4,
        contractor: { contractorId: 9 },
      });

      await service.updateJobInfo(
        1,
        {
          contractorFullName: 'สมชาย',
          contractorPhoneNumber: '0812345678',
        },
        {},
      );

      expect(contractorService.create).toHaveBeenCalledWith({
        fullName: 'สมชาย',
        phoneNumber: '0812345678',
        email: undefined,
        companyName: undefined,
      });
      expect(contractorService.update).not.toHaveBeenCalled();
      expect(jobsRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          jobId: 4,
          contractor: expect.objectContaining({ contractorId: 9 }),
        }),
      );
    });

    it('updates the existing contractor instead of creating a new one', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        job: { jobId: 4, contractor: { contractorId: 9 } },
      });
      jobsRepo.findOneOrFail.mockResolvedValue({ jobId: 4 });

      await service.updateJobInfo(
        1,
        {
          contractorFullName: 'สมชาย 2',
          contractorPhoneNumber: '0898765432',
        },
        {},
      );

      expect(contractorService.update).toHaveBeenCalledWith(9, {
        fullName: 'สมชาย 2',
        phoneNumber: '0898765432',
        email: undefined,
        companyName: undefined,
      });
      expect(contractorService.create).not.toHaveBeenCalled();
    });

    it('skips the contractor entirely when the name/phone are not both provided', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        job: { jobId: 4, contractor: null },
      });
      jobsRepo.findOneOrFail.mockResolvedValue({ jobId: 4 });

      await service.updateJobInfo(1, { contractorFullName: 'สมชาย' }, {});

      expect(contractorService.create).not.toHaveBeenCalled();
      expect(contractorService.update).not.toHaveBeenCalled();
    });

    it('uploads the project image and stores its returned URL', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 1,
        job: { jobId: 4, contractor: null },
      });
      storageService.uploadImage.mockResolvedValueOnce(
        'https://cdn.example.com/project.jpg',
      );
      jobsRepo.findOneOrFail.mockResolvedValue({ jobId: 4 });

      const projectImageFile = {
        buffer: Buffer.from('a'),
      } as Express.Multer.File;

      await service.updateJobInfo(
        1,
        {},
        {
          projectImageUrl: [projectImageFile],
        },
      );

      expect(jobsRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          projectImageUrl: 'https://cdn.example.com/project.jpg',
        }),
      );
    });
  });

  describe('unapproveReport', () => {
    const baseRound = () => ({
      roundId: 10,
      roundNumber: 1,
      status: 'APPROVED',
      approvedAt: new Date('2026-12-01T10:00:00Z'),
      lastPdfHash: 'hash-th',
      lastPdfUrl: 'https://cdn/th.pdf',
      lastPdfGeneratedAt: new Date('2026-12-01T09:50:00Z'),
      lastPdfHashEn: 'hash-en',
      lastPdfUrlEn: 'https://cdn/en.pdf',
      lastPdfGeneratedAtEn: new Date('2026-12-01T09:55:00Z'),
      job: {
        jobId: 100,
        projectName: 'บ้านพฤกษา',
        projectNameEn: 'Baan Pruksa',
        status: 'Completed',
        completedAt: new Date('2026-12-01T10:00:00Z'),
        branchId: 1,
      },
      teamMembers: [{ inspector: { id: 7 } }],
    });

    it('reverts round to SUBMITTED, clears PDF caches, reopens Completed job, logs immutable audit, and sends neutral activity log + staff notifications', async () => {
      const round = baseRound();
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 10 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);
      queryRunner.managerRoundRepo.find.mockResolvedValue([]);
      queryRunner.manager.count.mockResolvedValue(1);

      const result = await service.unapproveReport(
        10,
        { sub: 1, role: 'admin', branchId: 1 },
        { reason: 'พบรายการ defect ตกหล่นในห้องน้ำชั้น 2' },
      );

      expect(result.status).toBe('SUBMITTED');
      expect(result.approvedAt).toBeNull();
      expect(result.lastPdfHash).toBeNull();
      expect(result.lastPdfUrl).toBeNull();
      expect(result.lastPdfGeneratedAt).toBeNull();
      expect(result.lastPdfHashEn).toBeNull();
      expect(result.lastPdfUrlEn).toBeNull();
      expect(result.lastPdfGeneratedAtEn).toBeNull();
      expect(round.job.status).toBe('Pending');
      expect(round.job.completedAt).toBeNull();
      expect(queryRunner.commitTransaction).toHaveBeenCalled();
      expect(reportsService.cancelPendingForRound).toHaveBeenCalledWith(10);

      // Audit log created with full details
      expect(queryRunner.manager.create).toHaveBeenCalledWith(
        InspectionRoundApprovalLog,
        expect.objectContaining({
          action: ApprovalLogAction.UNAPPROVED,
          actorUserId: 1,
          actorRole: 'admin',
          actorName: 'Admin One',
          reason: 'พบรายการ defect ตกหล่นในห้องน้ำชั้น 2',
          previousRoundStatus: 'APPROVED',
          newRoundStatus: 'SUBMITTED',
          previousJobStatus: 'Completed',
          newJobStatus: 'Pending',
        }),
      );

      // Customer-visible activity log must NOT contain the internal reason
      expect(activityLogsService.log).toHaveBeenCalledWith(
        100,
        expect.objectContaining({
          type: 'round_unapproved',
          title: 'อยู่ระหว่างปรับปรุงรายงานรอบที่ 1',
        }),
        10,
      );
      const firstCall = activityLogsService.log.mock.calls[0] as unknown[];
      const activityPayload = firstCall[1] as {
        title: string;
        sub?: string;
      };
      expect(activityPayload.title).not.toContain('ห้องน้ำชั้น 2');
      expect(activityPayload.sub).toBeUndefined();

      // Admin + Inspector notifications sent
      expect(notificationsService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientRole: 'admin',
          jobId: 100,
          roundId: 10,
        }),
      );
      expect(notificationsService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientUserId: 7,
          jobId: 100,
          roundId: 10,
        }),
      );
    });

    it('reverts round to SCHEDULED when sendBackToInspector is true', async () => {
      const round = baseRound();
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 10 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);

      const result = await service.unapproveReport(
        10,
        { sub: 1, role: 'super_admin', branchId: null },
        {
          reason: 'ต้องให้วิศวกรเข้าถ่ายรูปหน้างานเพิ่มเติม',
          sendBackToInspector: true,
        },
      );

      expect(result.status).toBe('SCHEDULED');
    });

    it('throws ConflictException when round is not APPROVED', async () => {
      const round = { ...baseRound(), status: 'SUBMITTED' };
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 10 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);

      await expect(
        service.unapproveReport(
          10,
          { sub: 1, role: 'admin', branchId: 1 },
          { reason: 'เหตุผลครบสิบตัวอักษรแน่นอน' },
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('throws ForbiddenException when admin belongs to a different branch', async () => {
      const round = baseRound();
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 10 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);

      await expect(
        service.unapproveReport(
          10,
          { sub: 2, role: 'admin', branchId: 99 },
          { reason: 'เหตุผลครบสิบตัวอักษรแน่นอน' },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    });

    it('throws BadRequestException when job is Cancelled', async () => {
      const round = baseRound();
      round.job.status = 'Cancelled';
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 10 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);

      await expect(
        service.unapproveReport(
          10,
          { sub: 1, role: 'super_admin' },
          { reason: 'เหตุผลครบสิบตัวอักษรแน่นอน' },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws BadRequestException when a subsequent round has already started', async () => {
      const round = baseRound();
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 10 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);
      queryRunner.managerRoundRepo.find.mockResolvedValue([
        {
          roundId: 11,
          roundNumber: 2,
          status: 'SUBMITTED',
          inspectedAt: new Date(),
        },
      ]);

      await expect(
        service.unapproveReport(
          10,
          { sub: 1, role: 'super_admin' },
          { reason: 'เหตุผลครบสิบตัวอักษรแน่นอน' },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('sends an anomaly alert to super_admin when unapproved more than 3 times', async () => {
      const round = baseRound();
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 10 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);
      queryRunner.manager.count.mockResolvedValue(4);

      await service.unapproveReport(
        10,
        { sub: 1, role: 'admin', branchId: 1 },
        { reason: 'ยกเลิกอนุมัติซ้ำเพื่อแก้ไขข้อมูลรอบที่ 1' },
      );

      expect(notificationsService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientRole: 'super_admin',
          jobId: 100,
          roundId: 10,
        }),
      );
    });
  });

  describe('getUnapprovePreview', () => {
    it('returns canUnapprove=false with blockReason when a later round is already inspected', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 10,
        roundNumber: 1,
        status: 'APPROVED',
        approvedAt: new Date(),
        job: { jobId: 100, status: 'Active', branchId: 1 },
      });
      roundsRepo.find.mockResolvedValue([
        {
          roundId: 11,
          roundNumber: 2,
          status: 'SCHEDULED',
          inspectedAt: new Date(),
        },
      ]);

      const preview = await service.getUnapprovePreview(10, {
        sub: 1,
        role: 'admin',
        branchId: 1,
      });

      expect(preview.canUnapprove).toBe(false);
      expect(preview.blockReason).toContain('รอบที่ 2');
    });
  });

  describe('approveReport (revised)', () => {
    it('passes isRevised=true to MailService when round was previously unapproved', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 10,
        roundNumber: 1,
        status: 'SUBMITTED',
        approvedAt: null,
        job: {
          jobId: 100,
          projectName: 'บ้านพฤกษา',
          status: 'Pending',
          customer: {
            fullName: 'คุณลูกค้า',
            email: 'customer@example.com',
            preferredLocale: 'th-TH',
          },
        },
        teamMembers: [],
      });
      defectsRepo.count.mockResolvedValue(1);
      approvalLogsRepo.count.mockResolvedValue(1);

      await service.approveReport(10, { sub: 1, role: 'admin' });
      await new Promise((resolve) => setImmediate(resolve));

      expect(mailService.sendApprovalEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          isRevised: true,
        }),
      );
    });
  });

  describe('cancelRound', () => {
    const baseScheduledRound = () => ({
      roundId: 20,
      roundNumber: 1,
      status: 'SCHEDULED',
      scheduledDate: new Date('2026-12-25T09:00:00Z'),
      approvedAt: null,
      inspectedAt: null,
      lastPdfHash: 'hash-th',
      lastPdfUrl: 'https://cdn/th.pdf',
      lastPdfGeneratedAt: new Date('2026-12-20T09:00:00Z'),
      lastPdfHashEn: 'hash-en',
      lastPdfUrlEn: 'https://cdn/en.pdf',
      lastPdfGeneratedAtEn: new Date('2026-12-20T09:05:00Z'),
      job: {
        jobId: 200,
        projectName: 'บ้านพฤกษา',
        projectNameEn: 'Baan Pruksa',
        status: 'Active',
        branchId: 1,
      },
      teamMembers: [{ inspector: { id: 7 } }],
    });

    it('cancels a SCHEDULED round, reverts job to Draft when no other active rounds remain, clears PDF caches, logs audit + neutral activity + staff notifications', async () => {
      const round = baseScheduledRound();
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 20 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);
      queryRunner.managerRoundRepo.findOne.mockResolvedValue(null);
      queryRunner.manager.count.mockResolvedValue(0);

      const result = await service.cancelRound(
        20,
        { sub: 1, role: 'admin', branchId: 1 },
        { reason: 'กดเปิดรอบตรวจผิดวัน ต้องนัดหมายใหม่' },
      );

      expect(result.status).toBe('CANCELLED');
      expect(result.lastPdfHash).toBeNull();
      expect(result.lastPdfUrl).toBeNull();
      expect(result.lastPdfHashEn).toBeNull();
      expect(result.lastPdfUrlEn).toBeNull();
      expect(round.job.status).toBe('Draft');
      expect(reportsService.cancelPendingForRound).toHaveBeenCalledWith(20);

      expect(queryRunner.manager.create).toHaveBeenCalledWith(
        InspectionRoundApprovalLog,
        expect.objectContaining({
          action: ApprovalLogAction.CANCELLED,
          reason: 'กดเปิดรอบตรวจผิดวัน ต้องนัดหมายใหม่',
          previousRoundStatus: 'SCHEDULED',
          newRoundStatus: 'CANCELLED',
          previousJobStatus: 'Active',
          newJobStatus: 'Draft',
        }),
      );

      expect(activityLogsService.log).toHaveBeenCalledWith(
        200,
        expect.objectContaining({
          type: 'round_cancelled',
          title: 'ยกเลิกนัดหมายตรวจรอบที่ 1',
        }),
        20,
      );
      // ห้ามรั่วไหลเหตุผลภายในของแอดมินไปยัง ActivityLog ของลูกค้า
      expect(
        JSON.stringify(activityLogsService.log.mock.calls[0]),
      ).not.toContain('กดเปิดรอบตรวจผิดวัน');

      expect(notificationsService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientRole: 'admin',
          jobId: 200,
          roundId: 20,
        }),
      );
      expect(notificationsService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientUserId: 7,
          jobId: 200,
          roundId: 20,
        }),
      );
    });

    it('reverts Pending job back to Active when cancelling a SUBMITTED round that has a prior non-cancelled round', async () => {
      const round = baseScheduledRound();
      round.roundNumber = 2;
      round.status = 'SUBMITTED';
      round.job.status = 'Pending';
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 20 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);
      queryRunner.managerRoundRepo.findOne.mockResolvedValue(null);
      queryRunner.manager.count.mockResolvedValue(1);

      await service.cancelRound(
        20,
        { sub: 1, role: 'admin', branchId: 1 },
        { reason: 'สร้างรอบตรวจซ้ำซ้อนโดยไม่ได้ตั้งใจ' },
      );

      expect(round.status).toBe('CANCELLED');
      expect(round.job.status).toBe('Active');
    });

    it('throws ConflictException when round is already CANCELLED', async () => {
      const round = baseScheduledRound();
      round.status = 'CANCELLED';
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 20 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);

      await expect(
        service.cancelRound(
          20,
          { sub: 1, role: 'admin', branchId: 1 },
          { reason: 'กดเปิดรอบตรวจผิดวัน ต้องนัดหมายใหม่' },
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('throws BadRequestException when round is APPROVED (must unapprove first)', async () => {
      const round = baseScheduledRound();
      round.status = 'APPROVED';
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 20 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);

      await expect(
        service.cancelRound(
          20,
          { sub: 1, role: 'admin', branchId: 1 },
          { reason: 'กดเปิดรอบตรวจผิดวัน ต้องนัดหมายใหม่' },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws ForbiddenException when branch admin tries to cancel a round from another branch', async () => {
      const round = baseScheduledRound();
      round.job.branchId = 2;
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 20 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);

      await expect(
        service.cancelRound(
          20,
          { sub: 1, role: 'admin', branchId: 1 },
          { reason: 'กดเปิดรอบตรวจผิดวัน ต้องนัดหมายใหม่' },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('throws BadRequestException when a subsequent non-cancelled round exists', async () => {
      const round = baseScheduledRound();
      queryRunner.lockedQb.getOne.mockResolvedValue({ roundId: 20 });
      queryRunner.manager.findOneOrFail.mockResolvedValue(round);
      queryRunner.managerRoundRepo.findOne.mockResolvedValue({
        roundId: 21,
        roundNumber: 2,
        status: 'SCHEDULED',
      });

      await expect(
        service.cancelRound(
          20,
          { sub: 1, role: 'super_admin' },
          { reason: 'กดเปิดรอบตรวจผิดวัน ต้องนัดหมายใหม่' },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('getCancelPreview', () => {
    it('returns canCancel=true with warnings when round is SUBMITTED and has defects', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 20,
        roundNumber: 1,
        status: 'SUBMITTED',
        inspectedAt: new Date('2026-12-20T10:00:00Z'),
        scheduledDate: new Date('2026-12-25T09:00:00Z'),
        job: { jobId: 200, status: 'Pending', branchId: 1 },
      });
      roundsRepo.findOne.mockResolvedValue(null);
      defectsRepo.count.mockResolvedValue(3);

      const preview = await service.getCancelPreview(20, {
        sub: 1,
        role: 'admin',
        branchId: 1,
      });

      expect(preview.canCancel).toBe(true);
      expect(preview.blockReason).toBeNull();
      expect(preview.isSubmitted).toBe(true);
      expect(preview.hasInspectionData).toBe(true);
      expect(preview.defectCount).toBe(3);
    });

    it('returns canCancel=false with blockReason when round is APPROVED', async () => {
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 20,
        roundNumber: 1,
        status: 'APPROVED',
        inspectedAt: new Date(),
        scheduledDate: new Date(),
        job: { jobId: 200, status: 'Active', branchId: 1 },
      });
      defectsRepo.count.mockResolvedValue(0);

      const preview = await service.getCancelPreview(20, {
        sub: 1,
        role: 'admin',
        branchId: 1,
      });

      expect(preview.canCancel).toBe(false);
      expect(preview.blockReason).toContain('อนุมัติแล้ว');
    });
  });

  describe('cancelled round mutation guards', () => {
    it('rejects confirmInspection, confirmSummary, submit, and update on a CANCELLED round', async () => {
      roundsRepo.findOneByOrFail.mockResolvedValue({
        roundId: 20,
        status: 'CANCELLED',
        isBackdated: false,
      });
      roundsRepo.findOneOrFail.mockResolvedValue({
        roundId: 20,
        status: 'CANCELLED',
        job: { jobId: 200, inspectionType: 'DEFECT_INSPECTION' },
      });

      await expect(service.confirmInspection(20)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(service.confirmSummary(20)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(service.submit(20)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(
        service.update(20, { status: 'SCHEDULED' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
