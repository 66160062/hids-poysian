import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import {
  RECOVERY_RECHECK_MS,
  ReportsService,
  SWEEP_INTERVAL_MS,
} from './reports.service';
import { InspectionRound } from 'src/inspection-rounds/entities/inspection-round.entity';
import { Defect } from 'src/defects/entities/defect.entity';
import { InspectionSummaryItem } from 'src/inspection-summary-items/entities/inspection-summary-item.entity';
import { StorageService } from 'src/storage/storage.service';
import { ActivityLogsService } from 'src/activity-logs/activity-logs.service';
import { AiSummaryService } from 'src/ai-summary/ai-summary.service';
import { DefectNoteTranslator } from 'src/defects/defect-note-translator.service';
import { SummaryNoteTranslator } from 'src/inspection-summary-items/summary-note-translator.service';
import puppeteer from 'puppeteer';
import { createHash } from 'crypto';

// สูตรเดียวกับ computeDataHash ตอนไม่มีทั้ง defect และแบบสรุปการตรวจ
const EMPTY_DATA_HASH = createHash('sha256')
  .update('##[]##null##null')
  .digest('hex');

// อ้างตัว mock ไว้ครั้งเดียว แทนการแตะ puppeteer.launch ตรงๆ ทุกจุด (ติด unbound-method)
// puppeteer ถูก mock ทั้งโมดูล (Backend/__mocks__/puppeteer.js) launch จึงเป็น jest.fn ธรรมดา
// ไม่ใช่ method ที่ผูกกับ this — กฎ unbound-method จับผิดเคสนี้
// eslint-disable-next-line @typescript-eslint/unbound-method
const launchMock = puppeteer.launch as jest.Mock;

function createMockPage() {
  return {
    setDefaultTimeout: jest.fn(),
    setDefaultNavigationTimeout: jest.fn(),
    evaluateOnNewDocument: jest.fn(),
    goto: jest.fn(),
    waitForSelector: jest.fn(),
    waitForFunction: jest.fn(),
    // ดีฟอลต์ = หน้า print ไม่ได้รายงาน error กลับมา (ดู data-report-error)
    $eval: jest.fn().mockResolvedValue(null),
    on: jest.fn(),
    pdf: jest.fn().mockResolvedValue(Buffer.from('pdf-bytes')),
    close: jest.fn().mockResolvedValue(undefined),
  };
}

function createMockBrowser(page: ReturnType<typeof createMockPage>) {
  return {
    connected: true,
    newPage: jest.fn().mockResolvedValue(page),
    close: jest.fn().mockResolvedValue(undefined),
  };
}

describe('ReportsService', () => {
  let service: ReportsService;
  let roundRepo: {
    find: jest.Mock;
    findOne: jest.Mock;
    findOneBy: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
  };
  let defectRepo: { find: jest.Mock };
  let summaryItemRepo: { find: jest.Mock };
  let storageService: {
    uploadPdf: jest.Mock;
    deleteFile: jest.Mock;
    ensureThumbnail: jest.Mock;
  };
  let jwtService: { sign: jest.Mock };
  let activityLogsService: { logForRound: jest.Mock };
  let aiSummaryService: { generateIfChanged: jest.Mock };
  let noteTranslator: { translateMissingForRound: jest.Mock };
  let summaryNoteTranslator: { translateMissingForRound: jest.Mock };

  beforeEach(async () => {
    roundRepo = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      findOneBy: jest.fn(),
      save: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    defectRepo = { find: jest.fn().mockResolvedValue([]) };
    summaryItemRepo = { find: jest.fn().mockResolvedValue([]) };
    storageService = {
      uploadPdf: jest
        .fn()
        .mockResolvedValue('https://example.com/reports/new.pdf'),
      deleteFile: jest.fn(),
      ensureThumbnail: jest.fn((url: string) => Promise.resolve(url)),
    };
    jwtService = { sign: jest.fn().mockReturnValue('system-token') };
    activityLogsService = { logForRound: jest.fn() };
    aiSummaryService = {
      generateIfChanged: jest.fn().mockResolvedValue(undefined),
    };

    noteTranslator = {
      translateMissingForRound: jest.fn().mockResolvedValue(0),
    };

    summaryNoteTranslator = {
      translateMissingForRound: jest.fn().mockResolvedValue(0),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        { provide: getRepositoryToken(InspectionRound), useValue: roundRepo },
        { provide: getRepositoryToken(Defect), useValue: defectRepo },
        {
          provide: getRepositoryToken(InspectionSummaryItem),
          useValue: summaryItemRepo,
        },
        { provide: StorageService, useValue: storageService },
        { provide: JwtService, useValue: jwtService },
        { provide: ActivityLogsService, useValue: activityLogsService },
        { provide: AiSummaryService, useValue: aiSummaryService },
        { provide: DefectNoteTranslator, useValue: noteTranslator },
        { provide: SummaryNoteTranslator, useValue: summaryNoteTranslator },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  afterEach(async () => {
    // เก็บกวาด debounce timer / browser ที่ test อาจทิ้งค้าง ไม่ให้รั่วข้าม test
    await service.onModuleDestroy();
    await service.beforeApplicationShutdown();
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getCachedReportUrl', () => {
    // ฝั่งอ่านสั่ง render ตรงๆ ผ่าน regenerateIfChanged ไม่ผ่าน debounce ของฝั่งเขียน
    // (ดู ensureRegenerationQueued) จึง spy ที่ตัวนี้
    let regenerateSpy: jest.SpyInstance;

    beforeEach(() => {
      regenerateSpy = jest
        .spyOn(service, 'regenerateIfChanged')
        .mockResolvedValue(null);
    });

    it('returns null url/generatedAt and isStale=true when the round has no cached pdf yet', async () => {
      roundRepo.findOneBy.mockResolvedValue({
        lastPdfUrl: null,
        lastPdfGeneratedAt: null,
        lastPdfHash: null,
      });

      await expect(service.getCachedReportUrl(1)).resolves.toEqual({
        url: null,
        generatedAt: null,
        isStale: true,
      });
    });

    // iOS Safari เปิด PDF inline แล้วไม่มีทางบันทึก — Supabase รับ ?download=<ชื่อ> เพื่อตั้ง Content-Disposition: attachment
    it.each([
      ['th-TH', 'report-job7-round2.pdf', 'lastPdfUrl'],
      ['en-US', 'report-job7-round2-en.pdf', 'lastPdfUrlEn'],
    ] as const)(
      'appends ?download=<filename> to the returned %s url',
      async (locale, filename, urlColumn) => {
        roundRepo.findOneBy.mockResolvedValue({
          jobId: 7,
          roundNumber: 2,
          status: 'APPROVED',
          [urlColumn]: 'https://example.com/reports/cached.pdf',
        });

        const result = await service.getCachedReportUrl(1, locale);

        expect(result.url).toBe(
          `https://example.com/reports/cached.pdf?download=${filename}`,
        );
      },
    );

    it('appends the download param with & when the stored url already has a query string', async () => {
      roundRepo.findOneBy.mockResolvedValue({
        jobId: 7,
        roundNumber: 2,
        status: 'APPROVED',
        lastPdfUrl: 'https://example.com/reports/cached.pdf?v=1',
      });

      const result = await service.getCachedReportUrl(1);

      expect(result.url).toBe(
        'https://example.com/reports/cached.pdf?v=1&download=report-job7-round2.pdf',
      );
    });

    it('returns the cached pdf url and isStale=false when the data has not changed, without touching Puppeteer', async () => {
      const generatedAt = new Date('2026-01-01T00:00:00Z');
      roundRepo.findOneBy.mockResolvedValue({
        lastPdfUrl: 'https://example.com/reports/cached.pdf',
        lastPdfGeneratedAt: generatedAt,
        lastPdfHash: EMPTY_DATA_HASH,
      });

      await expect(service.getCachedReportUrl(1)).resolves.toEqual({
        url: 'https://example.com/reports/cached.pdf',
        generatedAt,
        isStale: false,
      });
      expect(launchMock).not.toHaveBeenCalled();
      expect(regenerateSpy).not.toHaveBeenCalled();
    });

    it('returns isStale=true and schedules a regeneration when a defect changed', async () => {
      const generatedAt = new Date('2026-01-01T00:00:00Z');
      roundRepo.findOneBy.mockResolvedValue({
        lastPdfUrl: 'https://example.com/reports/cached.pdf',
        lastPdfGeneratedAt: generatedAt,
        lastPdfHash: EMPTY_DATA_HASH,
      });
      defectRepo.find.mockResolvedValue([
        { defectId: 1, updatedAt: new Date('2026-01-02T00:00:00Z') },
      ]);

      await expect(service.getCachedReportUrl(1)).resolves.toEqual({
        url: 'https://example.com/reports/cached.pdf',
        generatedAt,
        isStale: true,
      });
      expect(regenerateSpy).toHaveBeenCalledWith(1, 'th-TH');
    });

    // เคสหลักที่เคยหลุด: ช่างกรอกแบบสรุปหลังกดยืนยันผลตรวจ (PDF ถูก render ไปแล้ว) แล้วไม่มีอะไร
    // บอกว่าเล่มเก่ากว่าข้อมูลจริง ทำให้ไฟล์ที่แนบไปกับอีเมลอนุมัติเป็นเล่มที่ไม่มีหน้าสรุป
    it('returns isStale=true and schedules a regeneration when only the summary checklist changed', async () => {
      const generatedAt = new Date('2026-01-01T00:00:00Z');
      roundRepo.findOneBy.mockResolvedValue({
        lastPdfUrl: 'https://example.com/reports/cached.pdf',
        lastPdfGeneratedAt: generatedAt,
        lastPdfHash: EMPTY_DATA_HASH,
      });
      summaryItemRepo.find.mockResolvedValue([
        {
          itemId: 5,
          template: { templateId: 2 },
          option: { optionId: 3 },
          detailValue: 'ผ่าน',
          photoUrl: null,
        },
      ]);

      await expect(service.getCachedReportUrl(1)).resolves.toEqual({
        url: 'https://example.com/reports/cached.pdf',
        generatedAt,
        isStale: true,
      });
      expect(regenerateSpy).toHaveBeenCalledWith(1, 'th-TH');
    });

    it.each([
      'branchName',
      'phoneNumber',
      'mailAddress',
      'facebook',
      'line',
      'logoUrl',
    ])('marks the PDF stale when branch %s changes', async (field) => {
      const branch = {
        branchId: 1,
        branchName: 'Poysian_Chonburi',
        phoneNumber: null,
        mailAddress: null,
        facebook: null,
        line: null,
        logoUrl: null,
      };
      roundRepo.findOne.mockResolvedValue({ job: { branchId: 1, branch } });
      const page = createMockPage();
      launchMock.mockResolvedValue(createMockBrowser(page));
      roundRepo.findOneBy.mockResolvedValue({ roundId: 1 });

      regenerateSpy.mockRestore();
      await service.regenerateIfChanged(1);
      regenerateSpy = jest
        .spyOn(service, 'regenerateIfChanged')
        .mockResolvedValue(null);
      const [[, saved]] = roundRepo.update.mock.calls as [
        [unknown, Partial<InspectionRound>],
      ];
      roundRepo.findOneBy.mockResolvedValue(saved);
      await expect(service.getCachedReportUrl(1)).resolves.toMatchObject({
        isStale: false,
      });

      roundRepo.findOne.mockResolvedValue({
        job: { branchId: 1, branch: { ...branch, [field]: 'updated-value' } },
      });
      await expect(service.getCachedReportUrl(1)).resolves.toMatchObject({
        isStale: true,
      });
      expect(regenerateSpy).toHaveBeenCalledWith(1, 'th-TH');
    });

    it.each(['fullName', 'companyName', 'phoneNumber'])(
      'changes data hash when contractor %s changes',
      async (field) => {
        const contractor = {
          fullName: 'สมชาย',
          companyName: 'บจ.ก่อสร้าง',
          phoneNumber: '0812345678',
        };
        roundRepo.findOne.mockResolvedValue({
          job: { branchId: 1, branch: null, contractor },
        });
        const page = createMockPage();
        launchMock.mockResolvedValue(createMockBrowser(page));
        roundRepo.findOneBy.mockResolvedValue({ roundId: 1 });

        regenerateSpy.mockRestore();
        await service.regenerateIfChanged(1);
        regenerateSpy = jest
          .spyOn(service, 'regenerateIfChanged')
          .mockResolvedValue(null);
        const [[, saved]] = roundRepo.update.mock.calls as [
          [unknown, Partial<InspectionRound>],
        ];
        roundRepo.findOneBy.mockResolvedValue(saved);
        await expect(service.getCachedReportUrl(1)).resolves.toMatchObject({
          isStale: false,
        });

        roundRepo.findOne.mockResolvedValue({
          job: {
            branchId: 1,
            branch: null,
            contractor: { ...contractor, [field]: 'updated-value' },
          },
        });
        await expect(service.getCachedReportUrl(1)).resolves.toMatchObject({
          isStale: true,
        });
        expect(regenerateSpy).toHaveBeenCalledWith(1, 'th-TH');
      },
    );

    it('reads the english cache columns and never blocks on a render', async () => {
      const generatedAtEn = new Date('2026-02-02T00:00:00Z');
      roundRepo.findOneBy.mockResolvedValue({
        lastPdfUrl: 'https://example.com/reports/th.pdf',
        lastPdfGeneratedAt: new Date('2026-01-01T00:00:00Z'),
        lastPdfHash: EMPTY_DATA_HASH,
        lastPdfUrlEn: 'https://example.com/reports/en.pdf',
        lastPdfGeneratedAtEn: generatedAtEn,
        lastPdfHashEn: 'stale-hash',
      });

      await expect(service.getCachedReportUrl(1, 'en-US')).resolves.toEqual({
        url: 'https://example.com/reports/en.pdf',
        generatedAt: generatedAtEn,
        isStale: true,
      });
      expect(launchMock).not.toHaveBeenCalled();
      expect(regenerateSpy).toHaveBeenCalledWith(1, 'en-US');
    });

    // คำแปลหมายเหตุถูกเขียนโดยไม่เลื่อน updatedAt จึงต้องนับเข้า hash ของ PDF อังกฤษ — แต่ห้ามไปเปลี่ยน hash ฉบับไทย
    it('marks only the English pdf stale when a note translation lands', async () => {
      const updatedAt = new Date('2026-01-01T00:00:00Z');
      const baseHash = createHash('sha256')
        .update(`1:${updatedAt.getTime()}##[]##null##null`)
        .digest('hex');
      defectRepo.find.mockResolvedValue([
        { defectId: 1, updatedAt, descriptionEn: 'Wall crack' },
      ]);
      roundRepo.findOneBy.mockResolvedValue({
        lastPdfUrl: 'https://example.com/reports/th.pdf',
        lastPdfHash: baseHash,
        lastPdfUrlEn: 'https://example.com/reports/en.pdf',
        lastPdfHashEn: baseHash,
      });

      await expect(service.getCachedReportUrl(1)).resolves.toMatchObject({
        isStale: false,
      });
      await expect(
        service.getCachedReportUrl(1, 'en-US'),
      ).resolves.toMatchObject({ isStale: true });
    });

    // ฝั่งอ่านไม่ควรต้องรอ debounce ของฝั่งเขียน ข้อมูลมัน stale ไปแล้ว ไม่มี burst ให้รวบ
    it('starts the render on the very first read instead of waiting out the debounce', async () => {
      roundRepo.findOneBy.mockResolvedValue({
        lastPdfUrl: 'https://example.com/reports/cached.pdf',
        lastPdfGeneratedAt: new Date('2026-01-01T00:00:00Z'),
        lastPdfHash: 'stale-hash',
      });

      await service.getCachedReportUrl(1);

      expect(regenerateSpy).toHaveBeenCalledTimes(1);
    });

    it('flushes a pending 30s write debounce immediately when a user reads the report', async () => {
      jest.useFakeTimers();
      roundRepo.findOneBy.mockResolvedValue({
        lastPdfUrl: null,
        lastPdfGeneratedAt: null,
        lastPdfHash: null,
      });

      service.scheduleRegeneration(1);
      expect(regenerateSpy).not.toHaveBeenCalled();

      await service.getCachedReportUrl(1);
      expect(regenerateSpy).toHaveBeenCalledTimes(1);

      // timer เดิมต้องถูกยกเลิกแล้ว ไม่ยิงซ้ำตอนครบ 30 วิ
      jest.advanceTimersByTime(30_000);
      expect(regenerateSpy).toHaveBeenCalledTimes(1);
      jest.useRealTimers();
    });

    // ขณะ render กำลังวิ่งอยู่ (inFlight) การ poll ถี่ๆ ต้องไม่ยิงซ้ำและไม่รัน query คำนวณ hash ซ้ำ
    it('does not restart or recompute hashes while a render is already in flight', async () => {
      regenerateSpy.mockRestore();
      let finishRender!: (v: Buffer) => void;
      const mockPage = createMockPage();
      mockPage.pdf.mockReturnValue(
        new Promise<Buffer>((resolve) => {
          finishRender = resolve;
        }),
      );
      launchMock.mockResolvedValue(createMockBrowser(mockPage));
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        lastPdfUrl: 'https://example.com/reports/cached.pdf',
        lastPdfGeneratedAt: new Date('2026-01-01T00:00:00Z'),
        lastPdfHash: 'stale-hash',
      });

      const firstRender = service.regenerateIfChanged(1);
      await new Promise((r) => setImmediate(r));
      defectRepo.find.mockClear();

      for (let i = 0; i < 4; i += 1) {
        const res = await service.getCachedReportUrl(1);
        expect(res.isStale).toBe(true);
      }

      // ระหว่าง inFlight ต้อง short-circuit ไม่ยิง defectRepo.find เพื่อคำนวณ hash ซ้ำ
      expect(defectRepo.find).not.toHaveBeenCalled();

      finishRender(Buffer.from('pdf-bytes'));
      await firstRender;
    });

    // รอบที่เพิ่งอนุมัติแต่ยังไม่มี cachedUrl (email approval กำลัง render อยู่) ต้องยังคืน isStale=true และสั่ง render
    it('keeps polling and queues regeneration when an approved round has no cached pdf yet', async () => {
      roundRepo.findOneBy.mockResolvedValue({
        status: 'APPROVED',
        lastPdfUrl: null,
        lastPdfGeneratedAt: null,
        lastPdfHash: null,
      });

      await expect(service.getCachedReportUrl(1)).resolves.toEqual({
        url: null,
        generatedAt: null,
        isStale: true,
      });
      expect(regenerateSpy).toHaveBeenCalledWith(1, 'th-TH', {
        allowApproved: true,
      });
    });

    // แบบสรุปการตรวจยังแก้ได้หลังอนุมัติ (ไม่มี guard ตามสถานะเหมือน defect) — ห้ามให้การแก้ตรงนั้น
    // ลามไป render ทับเล่มที่ส่งลูกค้าไปแล้ว และห้ามขึ้นธงว่าเล่มเก่ากว่าข้อมูล
    it('never marks an approved round stale nor schedules a regeneration for it', async () => {
      const generatedAt = new Date('2026-01-01T00:00:00Z');
      roundRepo.findOneBy.mockResolvedValue({
        status: 'APPROVED',
        lastPdfUrl: 'https://example.com/reports/approved.pdf',
        lastPdfGeneratedAt: generatedAt,
        lastPdfHash: 'hash-from-before-the-approval',
      });

      await expect(service.getCachedReportUrl(1)).resolves.toEqual({
        url: 'https://example.com/reports/approved.pdf',
        generatedAt,
        isStale: false,
      });
      expect(regenerateSpy).not.toHaveBeenCalled();
    });

    it('returns isStale=false when the round does not exist', async () => {
      roundRepo.findOneBy.mockResolvedValue(null);

      await expect(service.getCachedReportUrl(1)).resolves.toEqual({
        url: null,
        generatedAt: null,
        isStale: false,
      });
      expect(defectRepo.find).not.toHaveBeenCalled();
    });
  });

  describe('regenerateIfChanged', () => {
    it('returns null when the round does not exist', async () => {
      roundRepo.findOneBy.mockResolvedValue(null);

      await expect(service.regenerateIfChanged(1)).resolves.toBeNull();
    });

    it('skips Puppeteer entirely when the data hash has not changed', async () => {
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        lastPdfHash: EMPTY_DATA_HASH,
        lastPdfUrl: 'https://example.com/reports/cached.pdf',
      });

      const result = await service.regenerateIfChanged(1);

      expect(launchMock).not.toHaveBeenCalled();
      expect(result).toBe('https://example.com/reports/cached.pdf');
    });

    it('refuses to re-render an approved round from a background trigger', async () => {
      defectRepo.find.mockResolvedValue([
        { defectId: 1, updatedAt: new Date('2026-01-01T00:00:00Z') },
      ]);
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        status: 'APPROVED',
        lastPdfHash: 'hash-from-before-the-approval',
        lastPdfUrl: 'https://example.com/reports/approved.pdf',
      });

      const result = await service.regenerateIfChanged(1);

      expect(result).toBe('https://example.com/reports/approved.pdf');
      expect(launchMock).not.toHaveBeenCalled();
      expect(roundRepo.update).not.toHaveBeenCalled();
    });

    // ข้อยกเว้นเดียว: อีเมลอนุมัติ ซึ่งทำงานหลังรอบเป็น APPROVED แล้วและเป็นคนสร้างไฟล์ฉบับที่ลูกค้าได้รับ
    it('still renders an approved round when the approval email asks for it', async () => {
      defectRepo.find.mockResolvedValue([
        { defectId: 1, updatedAt: new Date('2026-01-01T00:00:00Z') },
      ]);
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        roundNumber: 1,
        status: 'APPROVED',
        lastPdfHash: 'hash-from-before-the-approval',
        lastPdfUrl: null,
      });
      launchMock.mockResolvedValue(createMockBrowser(createMockPage()));

      await expect(
        service.regenerateIfChanged(1, 'th-TH', { allowApproved: true }),
      ).resolves.toBe('https://example.com/reports/new.pdf');
    });

    it('deletes the previous pdf once the new one is saved, when the url actually changed', async () => {
      defectRepo.find.mockResolvedValue([
        { defectId: 1, updatedAt: new Date('2026-01-01T00:00:00Z') },
      ]);
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        roundNumber: 1,
        lastPdfHash: 'stale-hash',
        lastPdfUrl: 'https://example.com/reports/old.pdf',
      });

      const mockPage = createMockPage();
      const mockBrowser = createMockBrowser(mockPage);
      launchMock.mockResolvedValue(mockBrowser);

      const url = await service.regenerateIfChanged(1);

      expect(url).toBe('https://example.com/reports/new.pdf');
      expect(storageService.deleteFile).toHaveBeenCalledWith(
        'https://example.com/reports/old.pdf',
      );
      expect(mockPage.close).toHaveBeenCalled();
      expect(activityLogsService.logForRound).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ type: 'report_pdf_updated' }),
      );
      // เซฟครั้งเดียวหลัง render สำเร็จ และเขียนเฉพาะ column ของ PDF เท่านั้น
      // ไม่งั้นค่า AI summary ที่ AiSummaryService เพิ่งอัปเดตระหว่างทางจะถูกเขียนทับ
      expect(roundRepo.save).not.toHaveBeenCalled();
      expect(roundRepo.update).toHaveBeenCalledTimes(1);
      expect(roundRepo.update).toHaveBeenCalledWith(expect.anything(), {
        lastPdfUrl: 'https://example.com/reports/new.pdf',
        lastPdfHash: expect.any(String) as unknown,
        lastPdfGeneratedAt: expect.any(Date) as unknown,
      });
    });

    // inFlight กันงานซ้อนได้แค่ใน process เดียว สอง instance จึง render รอบเดียวกันพร้อมกันได้
    it('keeps the pdf of the instance that saved first and removes its own', async () => {
      defectRepo.find.mockResolvedValue([
        { defectId: 1, updatedAt: new Date('2026-01-01T00:00:00Z') },
      ]);
      roundRepo.findOneBy
        .mockResolvedValueOnce({
          roundId: 1,
          roundNumber: 1,
          lastPdfHash: 'stale-hash',
          lastPdfUrl: 'https://example.com/reports/old.pdf',
        })
        .mockResolvedValue({
          roundId: 1,
          lastPdfUrl: 'https://example.com/reports/other-instance.pdf',
        });
      roundRepo.update.mockResolvedValue({ affected: 0 });
      launchMock.mockResolvedValue(createMockBrowser(createMockPage()));

      const url = await service.regenerateIfChanged(1);

      expect(roundRepo.update).toHaveBeenCalledWith(
        { roundId: 1, lastPdfUrl: 'https://example.com/reports/old.pdf' },
        expect.anything(),
      );
      expect(url).toBe('https://example.com/reports/other-instance.pdf');
      expect(storageService.deleteFile.mock.calls).toEqual([
        ['https://example.com/reports/new.pdf'],
      ]);
    });

    it('stamps the pdf through the print url instead of writing to the db first', async () => {
      defectRepo.find.mockResolvedValue([
        { defectId: 1, updatedAt: new Date('2026-01-01T00:00:00Z') },
      ]);
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        roundNumber: 1,
        lastPdfHash: 'stale-hash',
        lastPdfUrl: null,
      });

      const mockPage = createMockPage();
      launchMock.mockResolvedValue(createMockBrowser(mockPage));

      await service.regenerateIfChanged(1, 'en-US');

      const [[visited, gotoOptions]] = mockPage.goto.mock.calls as [
        [string, { waitUntil: string }],
      ];
      expect(visited).toContain('lang=en-US');
      expect(visited).toContain('generatedAt=');
      expect(gotoOptions.waitUntil).toBe('domcontentloaded');
      expect(aiSummaryService.generateIfChanged).toHaveBeenCalledWith(
        1,
        expect.any(String),
        'en-US',
      );
    });

    it('warms every report photo at 1200px and injects __REPORT_THUMB_MAP__', async () => {
      const defectImg =
        'https://project.supabase.co/storage/v1/object/public/hids-uploads/defects/d1.webp';
      const summaryImg =
        'https://project.supabase.co/storage/v1/object/public/hids-uploads/summary/s1.webp';
      const coverImg =
        'https://project.supabase.co/storage/v1/object/public/hids-uploads/jobs/cover.webp';
      const planImg =
        'https://project.supabase.co/storage/v1/object/public/hids-uploads/plans/p1.webp';

      defectRepo.find.mockResolvedValue([
        {
          defectId: 1,
          updatedAt: new Date('2026-01-01T00:00:00Z'),
          imageUrl: defectImg,
        },
      ]);
      summaryItemRepo.find.mockResolvedValue([
        {
          itemId: 2,
          photoUrl: summaryImg,
          template: { templateId: 1 },
          option: null,
        },
      ]);
      roundRepo.findOne.mockResolvedValue({
        roundId: 1,
        job: {
          projectImageUrl: coverImg,
          housePlans: [{ imageUrl: planImg }],
        },
      });
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        roundNumber: 1,
        lastPdfHash: 'stale-hash',
        lastPdfUrl: null,
      });
      storageService.ensureThumbnail.mockImplementation(
        (url: string, width: number) =>
          Promise.resolve(`${url}?thumb=${width}`),
      );

      const mockPage = createMockPage();
      launchMock.mockResolvedValue(createMockBrowser(mockPage));

      await service.regenerateIfChanged(1, 'th-TH');

      expect(storageService.ensureThumbnail).toHaveBeenCalledWith(
        defectImg,
        1200,
      );
      expect(storageService.ensureThumbnail).toHaveBeenCalledWith(
        summaryImg,
        1200,
      );
      expect(storageService.ensureThumbnail).toHaveBeenCalledWith(
        coverImg,
        1200,
      );
      expect(storageService.ensureThumbnail).toHaveBeenCalledWith(
        planImg,
        1200,
      );
      expect(mockPage.evaluateOnNewDocument).toHaveBeenCalledWith(
        expect.any(Function),
        'system-token',
        {
          [defectImg]: `${defectImg}?thumb=1200`,
          [summaryImg]: `${summaryImg}?thumb=1200`,
          [coverImg]: `${coverImg}?thumb=1200`,
          [planImg]: `${planImg}?thumb=1200`,
        },
      );
    });

    it('omits legacy relative or unchanged urls from __REPORT_THUMB_MAP__', async () => {
      const legacyImg = '/uploads/defects/legacy.jpg';
      defectRepo.find.mockResolvedValue([
        {
          defectId: 1,
          updatedAt: new Date('2026-01-01T00:00:00Z'),
          imageUrl: legacyImg,
        },
      ]);
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        roundNumber: 1,
        lastPdfHash: 'stale-hash',
        lastPdfUrl: null,
      });
      storageService.ensureThumbnail.mockResolvedValue(legacyImg);

      const mockPage = createMockPage();
      launchMock.mockResolvedValue(createMockBrowser(mockPage));

      await service.regenerateIfChanged(1, 'th-TH');

      expect(mockPage.evaluateOnNewDocument).toHaveBeenCalledWith(
        expect.any(Function),
        'system-token',
        {},
      );
    });

    it('fills in missing note translations only before rendering the English pdf', async () => {
      defectRepo.find.mockResolvedValue([
        { defectId: 1, updatedAt: new Date('2026-01-01T00:00:00Z') },
      ]);
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        roundNumber: 1,
        lastPdfHash: 'stale-hash',
        lastPdfHashEn: 'stale-hash',
      });
      launchMock.mockResolvedValue(createMockBrowser(createMockPage()));

      await service.regenerateIfChanged(1, 'th-TH');
      expect(noteTranslator.translateMissingForRound).not.toHaveBeenCalled();

      await service.regenerateIfChanged(1, 'en-US');
      expect(noteTranslator.translateMissingForRound).toHaveBeenCalledWith(1);
      expect(
        summaryNoteTranslator.translateMissingForRound,
      ).toHaveBeenCalledWith(1);
    });

    it('still renders the English pdf when filling in translations fails', async () => {
      noteTranslator.translateMissingForRound.mockRejectedValue(
        new Error('llm down'),
      );
      defectRepo.find.mockResolvedValue([
        { defectId: 1, updatedAt: new Date('2026-01-01T00:00:00Z') },
      ]);
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        roundNumber: 1,
        lastPdfHashEn: 'stale-hash',
      });
      launchMock.mockResolvedValue(createMockBrowser(createMockPage()));

      await service.regenerateIfChanged(1, 'en-US');

      expect(roundRepo.update).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          lastPdfUrlEn: 'https://example.com/reports/new.pdf',
        }),
      );
    });

    // เดิมเซฟ lastPdfGeneratedAt ก่อน render แล้วไม่ rollback — ไฟล์เก่าเลยติดป้ายเวลาใหม่ตอน render พัง
    it('leaves the cached pdf columns untouched when rendering fails', async () => {
      defectRepo.find.mockResolvedValue([
        { defectId: 1, updatedAt: new Date('2026-01-01T00:00:00Z') },
      ]);
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        lastPdfHash: 'stale-hash',
        lastPdfUrl: 'https://example.com/reports/old.pdf',
      });

      const mockPage = createMockPage();
      mockPage.goto.mockRejectedValue(new Error('navigation timeout'));
      launchMock.mockResolvedValue(createMockBrowser(mockPage));

      await expect(service.regenerateIfChanged(1)).rejects.toThrow(
        'navigation timeout',
      );
      expect(roundRepo.update).not.toHaveBeenCalled();
      expect(storageService.deleteFile).not.toHaveBeenCalled();
      expect(mockPage.close).toHaveBeenCalled();
    });

    // หน้า print โหลดข้อมูลไม่ได้ต้องล้มทันทีพร้อมเหตุผล ไม่ใช่ปล่อยให้รอจนครบ timeout
    // แล้วได้แค่ "รอ selector ไม่เจอ" ซึ่งไล่ต้นเหตุต่อไม่ได้
    it('fails with the reason reported by the print page', async () => {
      defectRepo.find.mockResolvedValue([
        { defectId: 1, updatedAt: new Date('2026-01-01T00:00:00Z') },
      ]);
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        lastPdfHash: 'stale-hash',
        lastPdfUrl: 'https://example.com/reports/old.pdf',
      });

      const mockPage = createMockPage();
      mockPage.$eval.mockResolvedValue('Request failed with status code 500');
      launchMock.mockResolvedValue(createMockBrowser(mockPage));

      await expect(service.regenerateIfChanged(1)).rejects.toThrow(
        'Request failed with status code 500',
      );
      expect(mockPage.pdf).not.toHaveBeenCalled();
      expect(roundRepo.update).not.toHaveBeenCalled();
    });

    // ถ้าไม่กันซ้อน ทั้งสองฝั่งจะ upload คนละไฟล์แล้วเซฟทับกัน เหลือไฟล์ขยะค้างใน storage
    it('shares one render between concurrent calls for the same round and locale', async () => {
      defectRepo.find.mockResolvedValue([
        { defectId: 1, updatedAt: new Date('2026-01-01T00:00:00Z') },
      ]);
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        roundNumber: 1,
        lastPdfHash: 'stale-hash',
        lastPdfUrl: null,
      });

      const mockPage = createMockPage();
      const mockBrowser = createMockBrowser(mockPage);
      launchMock.mockResolvedValue(mockBrowser);

      const [first, second] = await Promise.all([
        service.regenerateIfChanged(1),
        service.regenerateIfChanged(1),
      ]);

      expect(first).toBe(second);
      expect(mockBrowser.newPage).toHaveBeenCalledTimes(1);
      expect(storageService.uploadPdf).toHaveBeenCalledTimes(1);
    });
  });

  describe('renders of different rounds', () => {
    it('run one at a time, and a failed one does not block the next', async () => {
      defectRepo.find.mockResolvedValue([]);
      roundRepo.findOneBy.mockImplementation(
        ({ roundId }: { roundId: number }) =>
          Promise.resolve({
            roundId,
            roundNumber: 1,
            lastPdfHash: 'stale-hash',
            lastPdfUrl: null,
          }),
      );
      let openPages = 0;
      let mostOpenPages = 0;
      const browser = {
        connected: true,
        close: jest.fn(),
        newPage: jest.fn().mockImplementation(() => {
          openPages += 1;
          mostOpenPages = Math.max(mostOpenPages, openPages);
          const page = createMockPage();
          page.close.mockImplementation(() => {
            openPages -= 1;
            return Promise.resolve();
          });
          if (browser.newPage.mock.calls.length === 1) {
            page.goto.mockRejectedValue(new Error('page crashed'));
          }
          return Promise.resolve(page);
        }),
      };
      launchMock.mockResolvedValue(browser);

      const results = await Promise.allSettled(
        [1, 2, 3].map((roundId) => service.regenerateIfChanged(roundId)),
      );

      expect(results.map(({ status }) => status)).toEqual([
        'rejected',
        'fulfilled',
        'fulfilled',
      ]);
      expect(mostOpenPages).toBe(1);
    });

    it('do not hold up the PDF of an approval email', async () => {
      defectRepo.find.mockResolvedValue([]);
      roundRepo.findOneBy.mockImplementation(
        ({ roundId }: { roundId: number }) =>
          Promise.resolve({ roundId, roundNumber: 1, lastPdfUrl: null }),
      );
      const stuckPage = createMockPage();
      let release!: () => void;
      stuckPage.goto.mockReturnValue(
        new Promise<void>((done) => (release = done)),
      );
      const browser = createMockBrowser(createMockPage());
      browser.newPage.mockResolvedValueOnce(stuckPage);
      launchMock.mockResolvedValue(browser);

      const queued = service.regenerateIfChanged(1);
      while (!stuckPage.goto.mock.calls.length) await Promise.resolve();

      await expect(
        service.regenerateIfChanged(2, 'th-TH', { allowApproved: true }),
      ).resolves.toBeTruthy();

      release();
      await queued;
    });

    it('do not open Chrome again after the shutdown closed it', async () => {
      defectRepo.find.mockResolvedValue([]);
      roundRepo.findOneBy.mockResolvedValue({ roundId: 1, roundNumber: 1 });
      await service.beforeApplicationShutdown();
      launchMock.mockClear();

      await expect(service.regenerateIfChanged(1)).rejects.toThrow(
        'shutting down',
      );
      expect(launchMock).not.toHaveBeenCalled();
    });
  });

  describe('sweepStaleRounds', () => {
    // เรียก sweep ผ่าน timer ที่ onModuleInit ตั้งไว้ จะได้ทดสอบของจริงโดยไม่ต้องแตะ private method
    const runSweep = async () => {
      service.onModuleInit();
      jest.advanceTimersByTime(SWEEP_INTERVAL_MS);
      // ปล่อยให้ promise chain ใน sweep เดินจนจบ
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    };

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    // sweep มีไว้ "ตามให้ทัน" เวลา debounce หลุด ไม่ใช่ไปไล่สร้างรายงานให้รอบที่ไม่เคยมี
    // ซึ่งรวมรอบข้อมูลกำพร้าที่หน้า print โดน 404 แล้ววน render ใหม่ไม่มีวันจบ
    it('only looks at rounds that already have a pdf', async () => {
      await runSweep();

      const [options] = roundRepo.find.mock.calls[0] as [
        { where: Record<string, unknown> },
      ];
      expect(Object.keys(options.where).sort()).toEqual([
        'inspectedAt',
        'lastPdfUrl',
        'status',
      ]);
    });
  });

  // The restart itself is covered end to end in test/shutdown.restart-spec.ts.
  describe('reports that another process left unfinished', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('are rendered even when the other process stops after this one started', async () => {
      const regenerate = jest
        .spyOn(service, 'regenerateIfChanged')
        .mockResolvedValue(null);
      service.onApplicationBootstrap();
      await jest.advanceTimersByTimeAsync(60_000);
      expect(regenerate).not.toHaveBeenCalled();

      roundRepo.find.mockResolvedValueOnce([{ roundId: 5 }]);
      await jest.advanceTimersByTimeAsync(RECOVERY_RECHECK_MS);

      expect(regenerate).toHaveBeenCalledTimes(1);
      expect(regenerate).toHaveBeenCalledWith(5);
    });

    // A developer's backend can share the live database, and it renders through a localhost page.
    it.each(['true', 'TRUE'])(
      'are left alone when DISABLE_REPORT_SWEEP is %s',
      async (flag) => {
        process.env.DISABLE_REPORT_SWEEP = flag;
        try {
          const regenerate = jest
            .spyOn(service, 'regenerateIfChanged')
            .mockResolvedValue(null);
          roundRepo.find.mockResolvedValue([{ roundId: 5 }]);

          service.onModuleInit();
          service.onApplicationBootstrap();
          await jest.advanceTimersByTimeAsync(
            SWEEP_INTERVAL_MS + RECOVERY_RECHECK_MS,
          );

          expect(roundRepo.find).not.toHaveBeenCalled();
          expect(regenerate).not.toHaveBeenCalled();
        } finally {
          delete process.env.DISABLE_REPORT_SWEEP;
        }
      },
    );

    it('are not marked at shutdown when DISABLE_REPORT_SWEEP is true', async () => {
      process.env.DISABLE_REPORT_SWEEP = 'true';
      try {
        service.scheduleRegeneration(5);

        await service.onModuleDestroy();

        expect(roundRepo.update).not.toHaveBeenCalled();
      } finally {
        delete process.env.DISABLE_REPORT_SWEEP;
      }
    });

    it('are looked for twice after boot and then left to the hourly sweep', async () => {
      service.onApplicationBootstrap();

      await jest.advanceTimersByTimeAsync(24 * 60 * 60_000);

      expect(roundRepo.find).toHaveBeenCalledTimes(2);
    });

    it('are not retried right away when they fail', async () => {
      const regenerate = jest
        .spyOn(service, 'regenerateIfChanged')
        .mockRejectedValue(new Error('print page is down'));
      roundRepo.find.mockResolvedValue([{ roundId: 5 }]);

      service.onApplicationBootstrap();
      await jest.advanceTimersByTimeAsync(RECOVERY_RECHECK_MS * 2);

      expect(regenerate).toHaveBeenCalledTimes(1);
    });
  });

  describe('getLatestReportPdf', () => {
    const fetchMock = jest.fn();
    const originalFetch = global.fetch;

    beforeEach(() => {
      global.fetch = fetchMock;
    });

    afterEach(() => {
      fetchMock.mockReset();
      global.fetch = originalFetch;
    });

    it('regenerates right away, cancels the pending debounce, and returns the pdf bytes', async () => {
      jest.useFakeTimers();
      const regenerate = jest
        .spyOn(service, 'regenerateIfChanged')
        .mockResolvedValue('https://example.com/reports/latest.pdf');
      fetchMock.mockResolvedValue({
        ok: true,
        arrayBuffer: () => Promise.resolve(Buffer.from('%PDF-1.7')),
      });

      service.scheduleRegeneration(1);
      const pdf = await service.getLatestReportPdf(1);
      jest.advanceTimersByTime(30_000);

      expect(regenerate).toHaveBeenCalledTimes(1);
      expect(regenerate).toHaveBeenCalledWith(1, 'th-TH', {
        allowApproved: true,
      });
      expect(fetchMock).toHaveBeenCalledWith(
        'https://example.com/reports/latest.pdf',
      );
      expect(pdf.toString()).toBe('%PDF-1.7');
      jest.useRealTimers();
    });

    it('throws when the round has no report to attach', async () => {
      jest.spyOn(service, 'regenerateIfChanged').mockResolvedValue(null);

      await expect(service.getLatestReportPdf(1)).rejects.toThrow();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('throws when downloading the stored pdf fails', async () => {
      jest
        .spyOn(service, 'regenerateIfChanged')
        .mockResolvedValue('https://example.com/reports/latest.pdf');
      fetchMock.mockResolvedValue({ ok: false, status: 404 });

      await expect(service.getLatestReportPdf(1)).rejects.toThrow('404');
    });
  });

  describe('scheduleRegeneration', () => {
    it('debounces repeated calls for the same round into a single regeneration', () => {
      jest.useFakeTimers();
      const spy = jest
        .spyOn(service, 'regenerateIfChanged')
        .mockResolvedValue(null);

      service.scheduleRegeneration(1);
      service.scheduleRegeneration(1);
      service.scheduleRegeneration(1);

      jest.advanceTimersByTime(30_000);

      expect(spy).toHaveBeenCalledTimes(1);
      jest.useRealTimers();
    });

    it('keeps thai and english debounce timers separate', () => {
      jest.useFakeTimers();
      const spy = jest
        .spyOn(service, 'regenerateIfChanged')
        .mockResolvedValue(null);

      service.scheduleRegeneration(1);
      service.scheduleRegeneration(1, 'en-US');

      jest.advanceTimersByTime(30_000);

      expect(spy).toHaveBeenCalledTimes(2);
      expect(spy).toHaveBeenCalledWith(1, 'th-TH');
      expect(spy).toHaveBeenCalledWith(1, 'en-US');
      jest.useRealTimers();
    });

    // แก้ถี่กว่า debounce ไปเรื่อยๆ เคยทำให้ timer ถูกเลื่อนไม่รู้จบจน PDF ไม่ถูกสร้างสักที
    it('stops pushing the timer back once the max wait is exceeded', () => {
      jest.useFakeTimers();
      const spy = jest
        .spyOn(service, 'regenerateIfChanged')
        .mockResolvedValue(null);

      service.scheduleRegeneration(1);
      for (let i = 0; i < 10; i += 1) {
        jest.advanceTimersByTime(25_000);
        service.scheduleRegeneration(1);
      }

      expect(spy).toHaveBeenCalled();
      jest.useRealTimers();
    });

    it('re-queues one follow-up regeneration when an edit arrives while a render is in flight', async () => {
      let finishFirstPdf!: (v: Buffer) => void;
      const mockPage = createMockPage();
      mockPage.pdf
        .mockReturnValueOnce(
          new Promise<Buffer>((resolve) => {
            finishFirstPdf = resolve;
          }),
        )
        .mockResolvedValueOnce(Buffer.from('pdf-bytes-2'));
      launchMock.mockResolvedValue(createMockBrowser(mockPage));
      roundRepo.findOneBy.mockResolvedValue({
        roundId: 1,
        roundNumber: 1,
        lastPdfHash: 'stale-hash',
        lastPdfUrl: null,
      });

      const firstRender = service.regenerateIfChanged(1);
      await new Promise((r) => setImmediate(r));

      // มีการแก้ไขเข้ามาระหว่าง render รอบแรกยังวิ่งอยู่
      service.scheduleRegeneration(1);

      finishFirstPdf(Buffer.from('pdf-bytes-1'));
      await firstRender;
      await new Promise((r) => setImmediate(r));
      await new Promise((r) => setImmediate(r));

      expect(storageService.uploadPdf).toHaveBeenCalledTimes(2);
    });
  });

  describe('triggerRegenerationNow', () => {
    it('cancels any pending debounce and starts regeneration immediately', () => {
      jest.useFakeTimers();
      const spy = jest
        .spyOn(service, 'regenerateIfChanged')
        .mockResolvedValue(null);

      service.scheduleRegeneration(1);
      expect(spy).not.toHaveBeenCalled();

      service.triggerRegenerationNow(1);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith(1, 'th-TH');

      jest.advanceTimersByTime(30_000);
      expect(spy).toHaveBeenCalledTimes(1);
      jest.useRealTimers();
    });
  });
});
