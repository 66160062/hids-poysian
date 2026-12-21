import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { getRepositoryToken } from '@nestjs/typeorm';
import { InspectionRoundsController } from './inspection-rounds.controller';
import { InspectionRoundsService } from './inspection-rounds.service';
import { ReportsService } from 'src/reports/reports.service';
import { AuthService } from 'src/auth/auth.service';
import { InspectionRound } from 'src/inspection-rounds/entities/inspection-round.entity';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AuthGuard } from 'src/auth/auth.guard';
import { AdminGuard } from 'src/auth/admin.guard';
import { RoundAccessGuard } from 'src/auth/round-access.guard';
import { AiSummaryService } from 'src/ai-summary/ai-summary.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UnapproveInspectionRoundDto } from './dto/unapprove-inspection-round.dto';
import { CancelInspectionRoundDto } from './dto/cancel-inspection-round.dto';

describe('InspectionRoundsController', () => {
  let controller: InspectionRoundsController;
  let service: jest.Mocked<
    Pick<
      InspectionRoundsService,
      | 'findByWeek'
      | 'findByMonth'
      | 'submit'
      | 'approveReport'
      | 'getUnapprovePreview'
      | 'unapproveReport'
      | 'getCancelPreview'
      | 'cancelRound'
      | 'getApprovalLogs'
      | 'confirmInspection'
      | 'confirmSummary'
      | 'updateJobInfo'
    >
  >;
  let reports: jest.Mocked<
    Pick<
      ReportsService,
      'getCachedReportUrl' | 'scheduleRegeneration' | 'triggerRegenerationNow'
    >
  >;

  beforeEach(async () => {
    const serviceMock = {
      findByWeek: jest.fn(),
      findByMonth: jest.fn(),
      submit: jest.fn(),
      approveReport: jest.fn(),
      getUnapprovePreview: jest.fn(),
      unapproveReport: jest.fn(),
      getCancelPreview: jest.fn(),
      cancelRound: jest.fn(),
      getApprovalLogs: jest.fn(),
      confirmInspection: jest.fn(),
      confirmSummary: jest.fn(),
      updateJobInfo: jest.fn(),
    };
    const reportsMock = {
      getCachedReportUrl: jest.fn(),
      scheduleRegeneration: jest.fn(),
      triggerRegenerationNow: jest.fn(),
    };
    const aiSummaryMock = { generateWithProvider: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [InspectionRoundsController],
      providers: [
        { provide: InspectionRoundsService, useValue: serviceMock },
        { provide: ReportsService, useValue: reportsMock },
        { provide: AiSummaryService, useValue: aiSummaryMock },
        { provide: JwtService, useValue: { verify: jest.fn() } },
        { provide: AuthService, useValue: { verifyJobAccess: jest.fn() } },
        { provide: getRepositoryToken(InspectionRound), useValue: {} },
      ],
    }).compile();

    controller = module.get<InspectionRoundsController>(
      InspectionRoundsController,
    );
    service = module.get(InspectionRoundsService);
    reports = module.get(ReportsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('converts the inspector id route param to a number when listing by week', () => {
    controller.findByWeek('9', '2026-08-01');

    expect(service.findByWeek).toHaveBeenCalledWith(9, '2026-08-01');
  });

  it('converts the inspector id route param to a number when listing by month', async () => {
    await controller.getRoundsByMonth('9', '2026-08-01');

    expect(service.findByMonth).toHaveBeenCalledWith(9, '2026-08-01');
  });

  it('forwards the cached report url and its generatedAt timestamp from the service', async () => {
    const generatedAt = new Date('2026-01-01T00:00:00Z');
    reports.getCachedReportUrl.mockResolvedValue({
      url: 'https://example.com/r.pdf',
      generatedAt,
      isStale: false,
    });

    await expect(controller.getReport('4')).resolves.toEqual({
      url: 'https://example.com/r.pdf',
      generatedAt,
      isStale: false,
    });
    expect(reports.getCachedReportUrl).toHaveBeenCalledWith(4, 'th-TH');
  });

  // ลูกค้าที่เข้าผ่านลิงก์ (?token=) ไม่มี Bearer — ถ้าใช้ AuthGuard จะโดน 401 แล้วโดน logout
  it('guards the report endpoint with RoundAccessGuard so link-token customers can call it', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      InspectionRoundsController.prototype.getReport,
    ) as unknown[];

    expect(guards).toContain(RoundAccessGuard);
    expect(guards).not.toContain(AuthGuard);
  });

  it('forwards lang=en-US as the en-US locale when requesting the cached report url', async () => {
    reports.getCachedReportUrl.mockResolvedValue({
      url: 'https://example.com/r-en.pdf',
      generatedAt: null,
      isStale: false,
    });

    await controller.getReport('4', 'en-US');

    expect(reports.getCachedReportUrl).toHaveBeenCalledWith(4, 'en-US');
  });

  it('converts the route param to a number and forwards the dto and files when updating job info', async () => {
    const dto = { contractorFullName: 'สมชาย' };
    const files = { projectImageUrl: [{ buffer: Buffer.from('a') }] };
    service.updateJobInfo.mockResolvedValue({ jobId: 4 } as never);

    await controller.updateJobInfo('1', files as never, dto);

    expect(service.updateJobInfo).toHaveBeenCalledWith(1, dto, files);
  });

  it('converts the route param to a number when submitting a round', () => {
    controller.submit('4');

    expect(service.submit).toHaveBeenCalledWith(4);
  });

  it('confirms the inspection and triggers immediate PDF/AI summary regeneration for that round', async () => {
    const confirmedRound = { roundId: 4, inspectedAt: new Date() };
    service.confirmInspection.mockResolvedValue(confirmedRound as never);

    await expect(controller.confirmInspection('4')).resolves.toEqual(
      confirmedRound,
    );

    expect(service.confirmInspection).toHaveBeenCalledWith(4);
    expect(reports.triggerRegenerationNow).toHaveBeenCalledWith(4);
  });

  it('confirms the summary and triggers immediate PDF/AI summary regeneration for that round', async () => {
    const confirmedRound = { roundId: 4, summaryCompletedAt: new Date() };
    service.confirmSummary.mockResolvedValue(confirmedRound as never);

    await expect(controller.confirmSummary('4')).resolves.toEqual(
      confirmedRound,
    );

    expect(service.confirmSummary).toHaveBeenCalledWith(4);
    expect(reports.triggerRegenerationNow).toHaveBeenCalledWith(4);
  });

  it('guards unapprove, unapprove-preview, and approval-logs with AuthGuard + AdminGuard (never RoundAccessGuard)', () => {
    for (const methodName of [
      'unapprove',
      'getUnapprovePreview',
      'getApprovalLogs',
    ] as const) {
      const descriptor = Object.getOwnPropertyDescriptor(
        InspectionRoundsController.prototype,
        methodName,
      );
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        descriptor?.value as object,
      ) as unknown[];
      expect(guards).toContain(AuthGuard);
      expect(guards).toContain(AdminGuard);
      expect(guards).not.toContain(RoundAccessGuard);
    }
  });

  it('forwards actor and dto to service.unapproveReport', async () => {
    const actor = { sub: 1, role: 'admin', branchId: 2 };
    const dto = { reason: 'พบข้อผิดพลาดในรายงาน' };
    service.unapproveReport.mockResolvedValue({ roundId: 4 } as never);

    await controller.unapprove('4', dto, { user: actor });

    expect(service.unapproveReport).toHaveBeenCalledWith(4, actor, dto);
  });

  it('validates UnapproveInspectionRoundDto reason (trims whitespace, enforces 10-500 chars)', async () => {
    const blankDto = plainToInstance(UnapproveInspectionRoundDto, {
      reason: '           ',
    });
    expect(await validate(blankDto)).not.toHaveLength(0);

    const shortDto = plainToInstance(UnapproveInspectionRoundDto, {
      reason: '  ผิดพลาด  ',
    });
    expect(await validate(shortDto)).not.toHaveLength(0);

    const validDto = plainToInstance(UnapproveInspectionRoundDto, {
      reason: '  พบรายการ defect ตกหล่นในห้องน้ำ  ',
    });
    expect(await validate(validDto)).toHaveLength(0);
    expect(validDto.reason).toBe('พบรายการ defect ตกหล่นในห้องน้ำ');
  });

  it('guards cancel and cancel-preview with AuthGuard + AdminGuard (never RoundAccessGuard)', () => {
    for (const methodName of ['cancel', 'getCancelPreview'] as const) {
      const descriptor = Object.getOwnPropertyDescriptor(
        InspectionRoundsController.prototype,
        methodName,
      );
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        descriptor?.value as object,
      ) as unknown[];
      expect(guards).toContain(AuthGuard);
      expect(guards).toContain(AdminGuard);
      expect(guards).not.toContain(RoundAccessGuard);
    }
  });

  it('forwards actor and dto to service.cancelRound and getCancelPreview', async () => {
    const actor = { sub: 1, role: 'admin', branchId: 2 };
    const dto = { reason: 'กดเปิดรอบตรวจผิดวัน ต้องนัดหมายใหม่' };
    service.cancelRound.mockResolvedValue({
      roundId: 4,
      status: 'CANCELLED',
    } as never);
    service.getCancelPreview.mockResolvedValue({ canCancel: true } as never);

    await controller.getCancelPreview('4', { user: actor });
    expect(service.getCancelPreview).toHaveBeenCalledWith(4, actor);

    await controller.cancel('4', dto, { user: actor });
    expect(service.cancelRound).toHaveBeenCalledWith(4, actor, dto);
  });

  it('validates CancelInspectionRoundDto reason (trims whitespace, enforces 10-500 chars)', async () => {
    const blankDto = plainToInstance(CancelInspectionRoundDto, {
      reason: '           ',
    });
    expect(await validate(blankDto)).not.toHaveLength(0);

    const shortDto = plainToInstance(CancelInspectionRoundDto, {
      reason: '  ผิดวัน  ',
    });
    expect(await validate(shortDto)).not.toHaveLength(0);

    const validDto = plainToInstance(CancelInspectionRoundDto, {
      reason: '  กดเปิดรอบตรวจผิดวัน ต้องเลื่อนไปวันเสาร์  ',
    });
    expect(await validate(validDto)).toHaveLength(0);
    expect(validDto.reason).toBe('กดเปิดรอบตรวจผิดวัน ต้องเลื่อนไปวันเสาร์');
  });
});
