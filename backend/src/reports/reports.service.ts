import {
  BeforeApplicationShutdown,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { createHash } from 'crypto';
import { JwtService } from '@nestjs/jwt';
import puppeteer from 'puppeteer';
import type { Browser } from 'puppeteer';
import { InspectionRound } from 'src/inspection-rounds/entities/inspection-round.entity';
import { Defect } from 'src/defects/entities/defect.entity';
import { InspectionSummaryItem } from 'src/inspection-summary-items/entities/inspection-summary-item.entity';
import {
  REPORT_THUMB_WIDTH,
  StorageService,
} from 'src/storage/storage.service';
import { waitAtMost } from 'src/common/wait-at-most';
import { ActivityLogsService } from 'src/activity-logs/activity-logs.service';
import { ActivityLogType } from 'src/activity-logs/entities/activity-log.entity';
import { AiSummaryService } from 'src/ai-summary/ai-summary.service';
import { DefectNoteTranslator } from 'src/defects/defect-note-translator.service';
import { SummaryNoteTranslator } from 'src/inspection-summary-items/summary-note-translator.service';

const DEBOUNCE_MS = 30_000;
// เพดานเวลารอนับจากครั้งแรกที่ schedule — กันเคสที่มีคนแก้ถี่กว่า DEBOUNCE_MS ต่อเนื่อง
// แล้ว timer ถูกรีเซ็ตไม่รู้จบจน PDF ไม่ถูก render สักที
const MAX_DEBOUNCE_WAIT_MS = 120_000;
// ช่วงพักก่อนลอง render ใหม่จากฝั่งอ่าน (GET /:id/report) หลังเคย trigger ไปแล้วและอาจล้มเหลวชั่วคราว
const READ_RETRY_COOLDOWN_MS = 5_000;
// debounce timer อยู่ใน memory ล้วน หายได้หลายทาง (server restart กลางคัน, render รอบนั้นพัง) — sweep
// เก็บตกรอบที่ข้อมูลเปลี่ยนแล้วแต่ PDF ยังไม่ตาม ให้กลับมา consistent เองโดยไม่ต้องรอให้มีคนแก้ defect ซ้ำ
// รันทุก 60 นาที (ลด DB egress จากการสแกนซ้ำตอนว่าง — งานปกติ trigger ผ่าน debounce/read path อยู่แล้ว)
export const SWEEP_INTERVAL_MS = 60 * 60_000;
// จำกัดจำนวนต่อรอบ sweep กัน Puppeteer ถล่มรวดเดียวตอนมีรอบค้างเยอะ (เช่นหลัง deploy ที่สูตร hash
// เปลี่ยน ทำให้ทุกรอบกลายเป็น stale พร้อมกัน) — ที่เหลือถูกเก็บในรอบถัดๆ ไป
const SWEEP_MAX_PER_RUN = 3;
// รอบที่ sweep สร้างไม่สำเร็จ พักไว้ก่อนค่อยลองใหม่ — บางรอบพังถาวร (เช่นข้อมูลกำพร้า) ถ้าลองทุก 5 นาที
// จะเปลือง Puppeteer เปล่าๆ และแย่งคิวรอบอื่นที่ยังสร้างได้
const SWEEP_RETRY_AFTER_MS = 30 * 60_000;
const REPORT_ROOT_SELECTOR = '[data-report-ready]';

const THUMB_WARM_CONCURRENCY = 4;
// Render waits 30 s after SIGTERM. The approval emails get the first 15 s (InspectionRoundsService).
const SHUTDOWN_RENDER_WAIT_MS = 10_000;
// The print page calls this API, so the server must be listening before the first render.
const RECOVERY_DELAY_MS = 5_000;
// Render stops the old process 60 s after the new one takes the traffic, so one look at boot is too early.
// Two looks per boot, not a poll: the database bills for egress, and the hourly sweep covers the rest.
export const RECOVERY_RECHECK_MS = 5 * 60_000;

export type ReportLocale = 'th-TH' | 'en-US';

@Injectable()
export class ReportsService
  implements
    OnModuleInit,
    OnApplicationBootstrap,
    OnModuleDestroy,
    BeforeApplicationShutdown
{
  private readonly logger = new Logger(ReportsService.name);
  private readonly debounceTimers = new Map<string, NodeJS.Timeout>();
  private readonly debounceStartedAt = new Map<string, number>();
  // กัน render ซ้อนสำหรับ round+locale เดียวกัน (debounce ยิงชนอีเมลอนุมัติ, admin เปิดรายงานพร้อมกันสองคน ฯลฯ)
  // ถ้าไม่กัน ทั้งสองฝั่งจะอ่าน previousUrl ค่าเดียวกันแล้วต่างคนต่าง upload — ไฟล์ของฝั่งที่เซฟทีหลัง
  // กลายเป็นขยะค้างใน storage ที่ไม่มีใครลบ และ entity ที่ save ทับกันก็เสี่ยงล้างค่าของอีกฝั่ง
  private readonly inFlight = new Map<string, Promise<string | null>>();
  // ถ้ามีการแก้ข้อมูลหรือสั่ง render เข้ามาระหว่างที่รอบเดียวกันกำลัง render ค้างอยู่ — จดไว้รันตามอีก 1 รอบหลังจบ
  // เพื่อไม่ให้เหลือ PDF ล้าหลังข้อมูลล่าสุด
  private readonly pendingAfterInFlight = new Map<
    string,
    { roundId: number; locale: ReportLocale; allowApproved?: boolean }
  >();
  // เวลาที่ฝั่งอ่านสั่ง render ครั้งล่าสุด ใช้หน่วงการลองใหม่เวลา render พังซ้ำๆ (ดู ensureRegenerationQueued)
  private readonly lastReadTriggerAt = new Map<string, number>();
  // roundId -> เวลาที่ sweep สร้างไม่สำเร็จครั้งล่าสุด (ดู sweepStaleRounds)
  private readonly sweepFailedAt = new Map<number, number>();
  private browserPromise: Promise<Browser> | null = null;
  private lastRender: Promise<unknown> = Promise.resolve();
  private browserClosedForGood = false;
  private sweepTimer: NodeJS.Timeout | null = null;
  private recoveryTimers: NodeJS.Timeout[] = [];

  constructor(
    @InjectRepository(InspectionRound)
    private readonly roundRepo: Repository<InspectionRound>,
    @InjectRepository(Defect)
    private readonly defectRepo: Repository<Defect>,
    @InjectRepository(InspectionSummaryItem)
    private readonly summaryItemRepo: Repository<InspectionSummaryItem>,
    private readonly storageService: StorageService,
    private readonly jwtService: JwtService,
    private readonly activityLogsService: ActivityLogsService,
    private readonly aiSummaryService: AiSummaryService,
    private readonly defectNoteTranslator: DefectNoteTranslator,
    private readonly summaryNoteTranslator: SummaryNoteTranslator,
  ) {}

  // Set on a process that must not touch reports nobody asked it for, such as a developer's backend on
  // a shared database: it would render them through its own localhost page and replace the real ones.
  private isBackgroundWorkDisabled(): boolean {
    return process.env.DISABLE_REPORT_SWEEP?.trim().toLowerCase() === 'true';
  }

  onModuleInit(): void {
    if (this.isBackgroundWorkDisabled()) return;
    this.sweepTimer = setInterval(() => {
      this.sweepStaleRounds().catch((error: unknown) => {
        this.logger.error(
          'sweep หารอบที่ PDF ยังไม่ตามข้อมูลไม่สำเร็จ',
          error instanceof Error ? error.stack : String(error),
        );
      });
    }, SWEEP_INTERVAL_MS);
    // ไม่ให้ timer ตัวนี้กั้น process ไม่ให้ปิด (สำคัญกับ test runner และ graceful shutdown)
    this.sweepTimer.unref();
  }

  onApplicationBootstrap(): void {
    if (this.isBackgroundWorkDisabled()) return;
    const recover = () => {
      this.renderInterruptedReports().catch((error: unknown) => {
        this.logger.error(
          'Could not look for reports that the last shutdown interrupted',
          error instanceof Error ? error.stack : String(error),
        );
      });
    };
    this.recoveryTimers = [RECOVERY_DELAY_MS, RECOVERY_RECHECK_MS].map(
      (delay) => setTimeout(recover, delay).unref(),
    );
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.isBackgroundWorkDisabled()) await this.markInterruptedReports();
    for (const timer of this.recoveryTimers) clearTimeout(timer);

    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
    for (const timer of this.debounceTimers.values()) clearTimeout(timer);
    this.debounceTimers.clear();
    this.debounceStartedAt.clear();
    this.pendingAfterInFlight.clear();
    this.lastReadTriggerAt.clear();
    this.sweepFailedAt.clear();
  }

  // Runs after every onModuleDestroy, because the approval emails there still need the browser.
  async beforeApplicationShutdown(): Promise<void> {
    await waitAtMost(SHUTDOWN_RENDER_WAIT_MS, this.inFlight.values());

    this.browserClosedForGood = true;
    const pendingBrowser = this.browserPromise;
    this.browserPromise = null;
    if (!pendingBrowser) return;
    try {
      await (await pendingBrowser).close();
    } catch {
      // ปิดไม่ได้ก็ปล่อยให้ตายไปพร้อม process ไม่มีอะไรให้กู้ต่อ
    }
  }

  // The render queue lives in memory. Clearing the hash is how the next process learns what was in it.
  // A render that still finishes during the shutdown writes the hash back.
  private async markInterruptedReports(): Promise<void> {
    const thaiSuffix = ':th-TH';
    const roundIds = [
      ...this.debounceTimers.keys(),
      ...this.inFlight.keys(),
      ...this.pendingAfterInFlight.keys(),
    ]
      .filter((key) => key.endsWith(thaiSuffix))
      .map((key) => Number(key.slice(0, -thaiSuffix.length)));
    if (roundIds.length === 0) return;
    try {
      await this.roundRepo.update(
        { roundId: In(roundIds), status: Not('APPROVED') },
        { lastPdfHash: null },
      );
    } catch (error) {
      this.logger.error(
        `Could not mark the interrupted reports of rounds ${roundIds.join(', ')}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  // Reads only marked rounds, so with nothing to recover this costs one small query.
  // The hourly sweep covers a process that was killed before it could mark its work.
  private async renderInterruptedReports(): Promise<void> {
    const rounds = await this.roundRepo.find({
      where: {
        inspectedAt: Not(IsNull()),
        status: Not('APPROVED'),
        lastPdfHash: IsNull(),
        lastPdfUrl: Not(IsNull()),
      },
      select: ['roundId'],
      take: SWEEP_MAX_PER_RUN,
    });
    for (const { roundId } of rounds) {
      const failedAt = this.sweepFailedAt.get(roundId);
      if (failedAt && Date.now() - failedAt < SWEEP_RETRY_AFTER_MS) continue;
      this.logger.log(`Round ${roundId}: resuming an interrupted report`);
      await this.regenerateIfChanged(roundId).catch((error: unknown) => {
        this.sweepFailedAt.set(roundId, Date.now());
        this.logger.error(
          `Round ${roundId}: could not resume the interrupted report`,
          error instanceof Error ? error.stack : String(error),
        );
      });
    }
  }

  private cacheKey(roundId: number, locale: ReportLocale): string {
    return `${roundId}:${locale}`;
  }

  // เรียกทุกครั้งที่ข้อมูลที่ขึ้นในรายงานเปลี่ยน — defect (ดู DefectsController) และแบบสรุปการตรวจ
  // (ดู InspectionSummaryItemsController) — fire-and-forget ไม่บล็อก request
  scheduleRegeneration(roundId: number, locale: ReportLocale = 'th-TH'): void {
    const key = this.cacheKey(roundId, locale);
    if (this.inFlight.has(key)) {
      this.pendingAfterInFlight.set(key, { roundId, locale });
      return;
    }

    const existing = this.debounceTimers.get(key);
    const startedAt = this.debounceStartedAt.get(key);

    if (existing) {
      // ชนเพดานแล้วปล่อยให้ timer เดิมยิงตามกำหนดเดิม ไม่เลื่อนออกไปอีก
      if (
        startedAt !== undefined &&
        Date.now() - startedAt >= MAX_DEBOUNCE_WAIT_MS
      ) {
        return;
      }
      clearTimeout(existing);
    } else {
      this.debounceStartedAt.set(key, Date.now());
    }

    const timer = setTimeout(() => {
      this.debounceTimers.delete(key);
      this.debounceStartedAt.delete(key);
      this.regenerateIfChanged(roundId, locale).catch((error: unknown) => {
        this.logger.error(
          `สร้างรายงาน PDF สำหรับรอบตรวจ ${roundId} (${locale}) ไม่สำเร็จ`,
          error instanceof Error ? error.stack : String(error),
        );
      });
    }, DEBOUNCE_MS);

    this.debounceTimers.set(key, timer);
  }

  // ใช้ตอนผู้ใช้กด "เสร็จสิ้น" อย่างชัดเจน (confirmInspection / confirmSummary) — ไม่มี burst ให้รอ debounce
  // ล้าง debounce เดิมแล้วเริ่ม render ทันทีแบบ fire-and-forget (ถ้ากำลัง render อยู่ให้ต่อคิวอีก 1 รอบหลังจบ)
  triggerRegenerationNow(
    roundId: number,
    locale: ReportLocale = 'th-TH',
  ): void {
    const key = this.cacheKey(roundId, locale);
    this.cancelPending(roundId, locale);
    if (this.inFlight.has(key)) {
      this.pendingAfterInFlight.set(key, { roundId, locale });
      return;
    }
    this.regenerateIfChanged(roundId, locale).catch((error: unknown) => {
      this.logger.error(
        `สร้างรายงาน PDF สำหรับรอบตรวจ ${roundId} (${locale}) ไม่สำเร็จ`,
        error instanceof Error ? error.stack : String(error),
      );
    });
  }

  // สำหรับ "ฝั่งอ่าน" โดยเฉพาะ — หน้ารายงาน poll endpoint นี้ขณะรอไฟล์
  // ถ้ามี debounce 30 วิค้างอยู่จากการแก้ข้อมูลก่อนหน้า ให้ flush ทันทีเพราะผู้ใช้เปิดรอรายงานอยู่แล้ว
  // ส่วนการกันงานซ้อนใช้ inFlight และพัก retry ช่วงสั้น (READ_RETRY_COOLDOWN_MS) กันยิงรัวเวลา render พัง
  private ensureRegenerationQueued(
    roundId: number,
    locale: ReportLocale,
    options?: { allowApproved?: boolean },
  ): void {
    const key = this.cacheKey(roundId, locale);
    if (this.inFlight.has(key)) return;

    const hadPendingDebounce = this.debounceTimers.has(key);
    if (hadPendingDebounce) {
      this.cancelPending(roundId, locale);
    } else {
      // กันยิงรัวเวลา render พังซ้ำๆ แต่ไม่ให้นานถึง 30 วิเพื่อให้ผู้ใช้ฟื้นตัวเร็วหลัง error ชั่วคราว
      const lastAttempt = this.lastReadTriggerAt.get(key);
      if (
        lastAttempt !== undefined &&
        Date.now() - lastAttempt < READ_RETRY_COOLDOWN_MS
      ) {
        return;
      }
    }
    this.lastReadTriggerAt.set(key, Date.now());

    const run = options
      ? this.regenerateIfChanged(roundId, locale, options)
      : this.regenerateIfChanged(roundId, locale);
    run.catch((error: unknown) => {
      this.logger.error(
        `สร้างรายงาน PDF สำหรับรอบตรวจ ${roundId} (${locale}) ไม่สำเร็จ`,
        error instanceof Error ? error.stack : String(error),
      );
    });
  }

  // ยกเลิก debounce timer ที่ค้างอยู่ของรอบตรวจนี้ทั้ง TH และ EN (เช่นตอนยกเลิกอนุมัติแล้วล้าง PDF cache)
  cancelPendingForRound(roundId: number): void {
    this.cancelPending(roundId, 'th-TH');
    this.cancelPending(roundId, 'en-US');
  }

  private cancelPending(roundId: number, locale: ReportLocale): void {
    const key = this.cacheKey(roundId, locale);
    const pending = this.debounceTimers.get(key);
    if (!pending) return;
    clearTimeout(pending);
    this.debounceTimers.delete(key);
    this.debounceStartedAt.delete(key);
  }

  // อ่าน URL ที่ cache ไว้ตรงๆ ไม่เคยบล็อก request รอ Puppeteer ไม่ว่าภาษาไหน — ถ้าข้อมูลเปลี่ยนแล้ว
  // (หรือยังไม่เคยมีไฟล์ของภาษานี้เลย) แค่สั่ง regenerate เบื้องหลังแล้วคืนของเท่าที่มีไปก่อน
  // ฝั่ง UI ที่ได้ url: null มี fallback ไป render ฝั่ง client ให้อยู่แล้ว (ดู exportPdf ใน DefectReport.vue)
  // ส่ง generatedAt กลับไปด้วยเพื่อให้ UI โชว์ได้ว่าไฟล์นี้ render จริงเมื่อไหร่
  // isStale เทียบ hash ข้อมูลสดกับ hash ที่เซฟไว้ ให้ UI รู้ว่าของที่โชว์อยู่เก่ากว่าข้อมูลจริงหรือยัง
  // (เทียบจากข้อมูลตรงๆ แทนการเก็บ state "กำลัง generate" ในหน่วยความจำ กัน state หลุดตอน server restart)
  // Supabase public URL รับ ?download=<ชื่อไฟล์> แล้วตอบ Content-Disposition: attachment — iOS Safari/PWA
  // จึงโหลดไฟล์ลงเครื่องได้แทนที่จะเปิด inline แล้วบันทึกไม่ได้ ต่อเฉพาะ URL ที่ส่งให้ client (ใน DB เก็บ URL เดิม)
  private withDownloadName(
    url: string | null | undefined,
    round: Pick<InspectionRound, 'jobId' | 'roundNumber'>,
    isEn: boolean,
  ): string | null {
    if (!url) return null;
    if (round.jobId == null || round.roundNumber == null) return url;
    const filename = `report-job${round.jobId}-round${round.roundNumber}${isEn ? '-en' : ''}.pdf`;
    return `${url}${url.includes('?') ? '&' : '?'}download=${filename}`;
  }

  async getCachedReportUrl(
    roundId: number,
    locale: ReportLocale = 'th-TH',
  ): Promise<{
    url: string | null;
    generatedAt: Date | null;
    isStale: boolean;
  }> {
    const round = await this.roundRepo.findOneBy({ roundId });
    if (!round) {
      return { url: null, generatedAt: null, isStale: false };
    }

    const isEn = locale === 'en-US';
    const cachedHash = isEn ? round.lastPdfHashEn : round.lastPdfHash;
    const storedUrl = isEn ? round.lastPdfUrlEn : round.lastPdfUrl;
    const cachedUrl = this.withDownloadName(storedUrl, round, isEn);
    const generatedAt = isEn
      ? round.lastPdfGeneratedAtEn
      : round.lastPdfGeneratedAt;

    const key = this.cacheKey(roundId, locale);
    const isInFlight = this.inFlight.has(key);

    // รายงานที่อนุมัติแล้วและมีไฟล์แคชอยู่แล้วถือว่าจบแล้ว — ไม่ render ทับและไม่ขึ้นธงว่า stale
    // แต่ถ้าเพิ่งอนุมัติแล้วไฟล์ยังไม่เสร็จ (cachedUrl ยังว่าง) ต้องให้ UI poll รอจนไฟล์สร้างเสร็จ
    if (round.status === 'APPROVED') {
      if (cachedUrl) {
        return {
          url: cachedUrl,
          generatedAt: generatedAt ?? null,
          isStale: false,
        };
      }
      if (!isInFlight) {
        this.ensureRegenerationQueued(roundId, locale, { allowApproved: true });
      }
      return {
        url: null,
        generatedAt: generatedAt ?? null,
        isStale: true,
      };
    }

    // กำลัง render อยู่แล้ว ข้ามการ query คำนวณ hash ซ้ำทุกครั้งที่ UI poll
    if (isInFlight) {
      return {
        url: cachedUrl ?? null,
        generatedAt: generatedAt ?? null,
        isStale: true,
      };
    }

    const currentHash = await this.computeDataHash(roundId, locale);
    const isStale = currentHash !== cachedHash;

    if (isStale) this.ensureRegenerationQueued(roundId, locale);

    return {
      url: cachedUrl ?? null,
      generatedAt: generatedAt ?? null,
      isStale,
    };
  }

  // ใช้ตอนแนบรายงานไปกับอีเมลอนุมัติ: ต้องได้ไฟล์ล่าสุดทันที ไม่รอ debounce และเป็นไฟล์เดียวกับที่เปิดดูในแอป
  // locale มาจาก customer.preferredLocale (ดู InspectionRoundsService) — ไม่มี "locale ปัจจุบัน" ให้อ้างอิงเพราะทำงานฝั่ง server ล้วน
  async getLatestReportPdf(
    roundId: number,
    locale: ReportLocale = 'th-TH',
  ): Promise<Buffer> {
    this.cancelPending(roundId, locale);

    // flow นี้ทำงานหลังรอบถูกตั้งเป็น APPROVED แล้ว (ดู sendApprovalEmailToCustomer) และเป็นตัวที่
    // สร้างไฟล์ฉบับที่ลูกค้าจะได้รับ จึงเป็นข้อยกเว้นเดียวที่ render รอบที่อนุมัติแล้วได้
    const url = await this.regenerateIfChanged(roundId, locale, {
      allowApproved: true,
    });
    if (!url) {
      throw new Error(`ไม่พบรายงาน PDF ของรอบตรวจ ${roundId}`);
    }

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(
        `ดาวน์โหลดรายงาน PDF ของรอบตรวจ ${roundId} ไม่สำเร็จ (HTTP ${response.status})`,
      );
    }
    return Buffer.from(await response.arrayBuffer());
  }

  // เปลือกกันงานซ้อน: ถ้า round+locale นี้มี render ค้างอยู่ ให้ผู้เรียกใหม่ไปรอผลของงานเดิมแทนที่จะเปิดอีกงาน
  // (งานที่ค้างอยู่ render จากข้อมูลชุดเดียวกันอยู่แล้ว ผลที่ได้จึงใช้แทนกันได้ ไม่ว่าผู้เรียกจะเป็นทางไหน)
  async regenerateIfChanged(
    roundId: number,
    locale: ReportLocale = 'th-TH',
    options: { allowApproved?: boolean } = {},
  ): Promise<string | null> {
    const key = this.cacheKey(roundId, locale);
    const running = this.inFlight.get(key);
    if (running) {
      this.logger.log(
        `รอบตรวจ ${roundId} (${locale}): มีงาน render ค้างอยู่แล้ว ใช้ผลร่วมกัน`,
      );
      return running;
    }

    const task = this.runRegeneration(roundId, locale, options).finally(() => {
      this.inFlight.delete(key);
      const queued = this.pendingAfterInFlight.get(key);
      if (queued) {
        this.pendingAfterInFlight.delete(key);
        void this.regenerateIfChanged(queued.roundId, queued.locale, {
          ...(queued.allowApproved ? { allowApproved: true } : {}),
        }).catch((error: unknown) => {
          this.logger.error(
            `สร้างรายงาน PDF รอบตามหลังสำหรับรอบตรวจ ${queued.roundId} (${queued.locale}) ไม่สำเร็จ`,
            error instanceof Error ? error.stack : String(error),
          );
        });
      }
    });
    this.inFlight.set(key, task);
    return task;
  }

  // จุดหลัก: เช็ค hash ก่อนเสมอ ข้าม Puppeteer ถ้าข้อมูลไม่ได้เปลี่ยนจริงตั้งแต่ครั้งก่อน
  // cache ไทย/อังกฤษแยกกันคนละคู่ column (lastPdfHash* / lastPdfUrl* / lastPdfGeneratedAt*)
  private async runRegeneration(
    roundId: number,
    locale: ReportLocale,
    options: { allowApproved?: boolean } = {},
  ): Promise<string | null> {
    const round = await this.roundRepo.findOneBy({ roundId });
    if (!round) return null;

    const isEn = locale === 'en-US';
    const cachedHash = isEn ? round.lastPdfHashEn : round.lastPdfHash;
    const cachedUrl = isEn ? round.lastPdfUrlEn : round.lastPdfUrl;

    // ไฟล์ของรอบที่อนุมัติแล้วคือฉบับที่ส่งถึงลูกค้าไปแล้ว ห้ามงานเบื้องหลัง render ทับ — ข้อยกเว้นเดียว
    // คือตอนแนบไปกับอีเมลอนุมัติ ซึ่งเป็นคนสร้างไฟล์ฉบับนั้นเอง (ดู getLatestReportPdf)
    // จำเป็นเพราะแบบสรุปการตรวจยังแก้ได้หลังอนุมัติ (InspectionSummaryItemsService ไม่ได้ล็อกตามสถานะ
    // เหมือน DefectsService) การแก้ตรงนั้นจึงไม่ควรลาม ไปเปลี่ยนรายงานที่ปิดจ็อบไปแล้ว
    if (round.status === 'APPROVED' && !options.allowApproved) {
      this.logger.log(
        `รอบตรวจ ${roundId} (${locale}): อนุมัติแล้ว ไม่ render ทับรายงานที่ส่งลูกค้าไปแล้ว`,
      );
      return cachedUrl;
    }

    // PDF อังกฤษแสดงคำแปลหมายเหตุ จึงเก็บตกคำแปลที่ยังขาด (defect เก่า/ตอนบันทึกที่ LLM ล่ม) ก่อนคิด hash
    // เพื่อให้ฉบับแรกที่ render มีคำแปลครบเท่าที่แปลได้ — พังก็ไม่กระทบ แค่แสดงข้อความไทยแทน
    if (locale === 'en-US') {
      try {
        await this.defectNoteTranslator.translateMissingForRound(roundId);
        await this.summaryNoteTranslator.translateMissingForRound(roundId);
      } catch (error) {
        this.logger.warn(
          `รอบตรวจ ${roundId}: แปลหมายเหตุที่ขาดไม่สำเร็จ (ไม่กระทบการสร้าง PDF) — ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    // baseHash ไม่รวมคำแปล ใช้เป็นตัวตัดสินว่าต้องสร้างสรุป AI ใหม่ไหม (คำแปลหมายเหตุไม่กระทบเนื้อสรุป)
    // ส่วน hash ของ PDF ฉบับอังกฤษรวมคำแปลด้วย เพื่อให้ไฟล์ถูกสร้างใหม่เมื่อคำแปลมาถึงทีหลัง
    const { base: baseHash, en: enHash } =
      await this.computeDataHashes(roundId);
    const hash = locale === 'en-US' ? enHash : baseHash;

    if (hash === cachedHash) {
      this.logger.log(
        `รอบตรวจ ${roundId} (${locale}): ข้อมูลไม่เปลี่ยน ข้าม Puppeteer render`,
      );
      return cachedUrl;
    }

    const previousUrl = cachedUrl;
    const startedAt = Date.now();
    this.logger.log(
      `รอบตรวจ ${roundId} (${locale}): ข้อมูลเปลี่ยน เริ่มสร้างรายงาน PDF ใหม่`,
    );

    // รันงานเตรียมความพร้อม 3 อย่างขนานกัน: สรุป AI (เฉพาะภาษาที่กำลัง render — อีกภาษาทำเบื้องหลัง),
    // ย่อรูปเตรียม thumbMap, และเปิด Chromium ล่วงหน้า เพื่อลดเวลารอก่อน Puppeteer เริ่มจับภาพ
    const [, thumbMap] = await Promise.all([
      this.aiSummaryService
        .generateIfChanged(roundId, baseHash, locale)
        .catch((error: unknown) => {
          this.logger.error(
            `รอบตรวจ ${roundId}: สร้าง AI summary ไม่สำเร็จ (ไม่กระทบการสร้าง PDF)`,
            error instanceof Error ? error.stack : String(error),
          );
        }),
      this.warmThumbnails(roundId),
      this.getBrowser().catch(() => undefined),
    ]);

    const render = async () => {
      const generatedAt = new Date();
      const pdfBuffer = await this.renderReportPdf(
        roundId,
        locale,
        generatedAt,
        thumbMap,
      );
      return { generatedAt, pdfBuffer };
    };
    // The approval email waits for its PDF, and a shutdown gives it only seconds, so it skips the queue.
    const { generatedAt, pdfBuffer } = options.allowApproved
      ? await render()
      : await this.afterOtherRenders(render);
    const url = await this.storageService.uploadPdf(pdfBuffer, 'reports');

    // เซฟ hash/url/generatedAt พร้อมกันทีเดียวหลัง render สำเร็จ — render พังเมื่อไหร่ DB ไม่ถูกแตะเลย
    // เขียนเฉพาะ column ของ PDF จึงไม่ทับค่า AI summary ที่ generateIfChanged เพิ่งเซฟแยกไว้
    //
    // เงื่อนไข URL เดิมทำให้มีผู้ชนะคนเดียวเมื่อสอง instance render รอบเดียวกันพร้อมกัน (inFlight กันได้แค่ใน
    // process เดียว) ฝ่ายแพ้ลบไฟล์ของตัวเองทิ้ง ไม่เหลือไฟล์ขยะ และไม่ไปลบไฟล์ที่อีกฝ่ายเพิ่งเซฟ
    const { affected } = await this.roundRepo.update(
      {
        roundId,
        [isEn ? 'lastPdfUrlEn' : 'lastPdfUrl']: previousUrl ?? IsNull(),
      },
      isEn
        ? {
            lastPdfHashEn: hash,
            lastPdfUrlEn: url,
            lastPdfGeneratedAtEn: generatedAt,
          }
        : {
            lastPdfHash: hash,
            lastPdfUrl: url,
            lastPdfGeneratedAt: generatedAt,
          },
    );
    if (!affected) {
      this.logger.warn(
        `รอบตรวจ ${roundId} (${locale}): instance อื่นเซฟรายงานไปก่อนแล้ว ใช้ไฟล์นั้นแทน`,
      );
      await this.storageService.deleteFile(url);
      const current = await this.roundRepo.findOneBy({ roundId });
      return (isEn ? current?.lastPdfUrlEn : current?.lastPdfUrl) ?? null;
    }

    // ลบไฟล์ PDF เก่า
    if (previousUrl && previousUrl !== url) {
      await this.storageService.deleteFile(previousUrl);
    }

    void this.activityLogsService.logForRound(roundId, {
      type: ActivityLogType.REPORT_PDF_UPDATED,
      color: 'orange',
      title: `อัปเดตรายงาน PDF รอบที่ ${round.roundNumber} แล้ว`,
      titleEn: `PDF report for round ${round.roundNumber} updated`,
    });

    // บอกเวลาที่ใช้ไปด้วย เพราะรายงานที่ defect เยอะ (หลักร้อย) ใช้เวลาระดับนาที — ถ้าไม่ log ไว้
    // เวลา banner "กำลังสร้างรายงานฉบับใหม่" ค้างนานจะแยกไม่ออกว่าช้าหรือพังเงียบ
    this.logger.log(
      `รอบตรวจ ${roundId} (${locale}): สร้างรายงาน PDF ใหม่เสร็จแล้ว (${Date.now() - startedAt} ms, ${pdfBuffer.length} bytes)`,
    );

    return url;
  }

  // สร้างรูปย่อให้ครบก่อนเปิดหน้า print และคืน map (originalUrl -> directSupabaseThumbUrl)
  // เพื่อฉีดเข้า Puppeteer ทาง window.__REPORT_THUMB_MAP__ ให้โหลดจาก CDN ตรงๆ โดยไม่ต้องผ่าน 302 ของ /images/thumb
  // best-effort: ใบไหนย่อไม่ได้ก็ปล่อยผ่าน หน้า print จะ fallback ไปขอผ่าน /images/thumb หรือต้นฉบับเอง
  private async warmThumbnails(
    roundId: number,
  ): Promise<Record<string, string>> {
    const [defects, summaryItems, round] = await Promise.all([
      this.defectRepo.find({
        where: { round: { roundId } },
        select: ['defectId', 'imageUrl'],
      }),
      this.summaryItemRepo.find({
        where: { round: { roundId } },
        select: ['itemId', 'photoUrl'],
      }),
      this.roundRepo.findOne({
        where: { roundId },
        relations: ['job', 'job.housePlans'],
        select: {
          roundId: true,
          job: {
            jobId: true,
            projectImageUrl: true,
            housePlans: {
              planId: true,
              imageUrl: true,
            },
          },
        },
      }),
    ]);

    const rawJobs: { url: string; width: number }[] = [
      ...defects
        .filter((d) => d.imageUrl)
        .map((d) => ({ url: d.imageUrl, width: REPORT_THUMB_WIDTH })),
      ...summaryItems
        .filter((i) => i.photoUrl)
        .map((i) => ({
          url: i.photoUrl as string,
          width: REPORT_THUMB_WIDTH,
        })),
    ];

    if (round?.job?.projectImageUrl) {
      rawJobs.push({
        url: round.job.projectImageUrl,
        width: REPORT_THUMB_WIDTH,
      });
    }
    for (const plan of round?.job?.housePlans ?? []) {
      if (plan.imageUrl) {
        rawJobs.push({ url: plan.imageUrl, width: REPORT_THUMB_WIDTH });
      }
    }

    // ตัด URL ซ้ำออก (เช่นรูปเดียวกันอ้างหลายจุด)
    const seen = new Set<string>();
    const queue: { url: string; width: number }[] = [];
    for (const job of rawJobs) {
      const dedupeKey = `${job.url}|${job.width}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      queue.push(job);
    }

    const thumbMap: Record<string, string> = {};
    if (!queue.length) return thumbMap;

    const startedAt = Date.now();
    let failed = 0;
    const worker = async (): Promise<void> => {
      for (let job = queue.pop(); job; job = queue.pop()) {
        try {
          const thumbUrl = await this.storageService.ensureThumbnail(
            job.url,
            job.width,
          );
          if (thumbUrl && thumbUrl !== job.url) thumbMap[job.url] = thumbUrl;
        } catch {
          failed += 1;
        }
      }
    };
    await Promise.all(
      Array.from({ length: THUMB_WARM_CONCURRENCY }, () => worker()),
    );

    this.logger.log(
      `รอบตรวจ ${roundId}: เตรียมรูปย่อเสร็จ (${Date.now() - startedAt} ms, ย่อไม่สำเร็จ ${failed} ใบ)`,
    );
    return thumbMap;
  }

  // เก็บตกเฉพาะ locale ไทย ซึ่งเป็นตัวที่ระบบ generate ไว้ล่วงหน้าให้เสมอ — อังกฤษ render ตอนมีคนขอ
  // เท่านั้นอยู่แล้ว (ดู getCachedReportUrl) ไม่ต้องไล่ทำให้ครบทุกรอบ
  async sweepStaleRounds(): Promise<void> {
    // เฉพาะรอบที่ตรวจเสร็จแล้วและยังไม่อนุมัติ — ก่อนตรวจเสร็จยังไม่ต้องมี PDF (ดู DefectsController)
    // ส่วนรอบที่อนุมัติแล้วห้ามแตะ ไม่งั้นจะ render ทับรายงานที่ส่งลูกค้าไปแล้ว (ดู confirmInspection)
    //
    // ต้องเคยมี PDF มาแล้ว (lastPdfUrl ไม่เป็น null) เพราะหน้าที่ของ sweep คือ "ตามให้ทัน" เวลา
    // debounce หลุด ไม่ใช่ไปไล่สร้างรายงานให้รอบที่ไม่เคยมี ซึ่งรวมรอบข้อมูลกำพร้าที่ไม่มี job ผูกอยู่
    // (หน้า print จะโดน 404 จาก RoundAccessGuard) แล้ววน render ใหม่ทุก 5 นาทีไม่มีวันจบ
    // รอบที่ยังไม่เคยมี PDF จะได้ตอนมีคนแก้ข้อมูลหรือเปิดดูรายงาน (ดู ensureRegenerationQueued)
    const rounds = await this.roundRepo.find({
      where: {
        inspectedAt: Not(IsNull()),
        status: Not('APPROVED'),
        lastPdfUrl: Not(IsNull()),
      },
      select: ['roundId', 'lastPdfHash'],
    });

    let handled = 0;
    for (const round of rounds) {
      if (handled >= SWEEP_MAX_PER_RUN) break;

      // รอบที่เพิ่งพังไป ให้พักก่อนค่อยลองใหม่ ไม่งั้นรอบที่พังถาวรจะกิน quota ของ sweep
      // ทุกครั้งจนรอบอื่นที่ยังพอไหวไม่ได้คิว
      const failedAt = this.sweepFailedAt.get(round.roundId);
      if (
        failedAt !== undefined &&
        Date.now() - failedAt < SWEEP_RETRY_AFTER_MS
      ) {
        continue;
      }

      const hash = await this.computeDataHash(round.roundId, 'th-TH');
      if (hash === round.lastPdfHash) {
        this.sweepFailedAt.delete(round.roundId);
        continue;
      }

      handled += 1;
      this.logger.log(
        `sweep: รอบตรวจ ${round.roundId} ข้อมูลเปลี่ยนแต่ PDF ยังไม่ตาม สั่ง render ใหม่`,
      );
      try {
        await this.regenerateIfChanged(round.roundId);
        this.sweepFailedAt.delete(round.roundId);
      } catch (error) {
        this.sweepFailedAt.set(round.roundId, Date.now());
        this.logger.error(
          `sweep: สร้างรายงาน PDF สำหรับรอบตรวจ ${round.roundId} ไม่สำเร็จ (พัก ${SWEEP_RETRY_AFTER_MS / 60_000} นาทีก่อนลองใหม่)`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  // hash จาก (defectId + updatedAt) ทั้งชุด ไม่ใช่แค่ MAX(updatedAt) เดี่ยวๆ เพื่อให้จับกรณีลบ defect ได้ด้วย
  //
  // แบบสรุปการตรวจต้องรวมด้วย เพราะมันขึ้นเป็นหน้าสรุปในเล่มรายงาน (ดู summaryPages ใน DefectReport.vue)
  // และช่างกรอกมัน "หลัง" กดยืนยันผลตรวจ ซึ่งเป็นจังหวะที่ PDF ถูก render ไปแล้ว — ถ้าไม่นับเข้า hash
  // ไฟล์ที่แนบไปกับอีเมลอนุมัติจะเป็นเล่มที่ไม่มีหน้าสรุป ทั้งที่ UI ขึ้นว่า "ล่าสุดแล้ว"
  // entity ตัวนี้ไม่มี updatedAt จึง hash จากเนื้อหาที่ถูก render จริงแทน (ครอบทั้งเพิ่ม/แก้/ลบ/เปลี่ยนรูป)
  //
  // คืน 2 ค่า: base (ฉบับไทย + ใช้กับสรุป AI) และ en (รวมคำแปลหมายเหตุที่ใช้ใน PDF อังกฤษ)
  // ฉบับไทยต้องไม่รวมคำแปล ไม่งั้นทุกครั้งที่แปลเสร็จ PDF ไทยและสรุป AI จะถูกสร้างใหม่โดยไม่จำเป็น
  private async computeDataHash(
    roundId: number,
    locale: ReportLocale,
  ): Promise<string> {
    const hashes = await this.computeDataHashes(roundId);
    return locale === 'en-US' ? hashes.en : hashes.base;
  }

  private async computeDataHashes(
    roundId: number,
  ): Promise<{ base: string; en: string }> {
    const [defects, summaryItems, round] = await Promise.all([
      this.defectRepo.find({
        where: { round: { roundId } },
        select: ['defectId', 'updatedAt', 'descriptionEn', 'contractorNoteEn'],
        order: { defectId: 'ASC' },
      }),
      this.summaryItemRepo.find({
        where: { round: { roundId } },
        relations: ['template', 'option'],
        select: {
          itemId: true,
          customGroup: true,
          customValue: true,
          detailValue: true,
          photoUrl: true,
          customGroupEn: true,
          customValueEn: true,
          detailValueEn: true,
          template: {
            templateId: true,
            category: true,
            label: true,
            categoryEn: true,
            labelEn: true,
          },
          option: {
            optionId: true,
            group: true,
            value: true,
            groupEn: true,
            valueEn: true,
          },
        },
        order: { itemId: 'ASC' },
      }),
      this.roundRepo.findOne({
        where: { roundId },
        relations: ['job', 'job.branch', 'job.contractor'],
        select: {
          roundId: true,
          job: {
            jobId: true,
            branchId: true,
            branch: {
              branchId: true,
              branchName: true,
              phoneNumber: true,
              mailAddress: true,
              facebook: true,
              line: true,
              logoUrl: true,
            },
            contractor: {
              contractorId: true,
              fullName: true,
              companyName: true,
              phoneNumber: true,
            },
          },
        },
      }),
    ]);

    const defectPart = defects
      .map((d) => `${d.defectId}:${d.updatedAt.getTime()}`)
      .join('|');

    // JSON.stringify กันเคส detailValue ที่เป็นข้อความอิสระมีตัวคั่นปนมาแล้วทำให้ได้ hash ซ้ำกับชุดอื่น
    const summaryPart = JSON.stringify(
      summaryItems.map((item) => [
        item.itemId,
        item.template?.templateId ?? null,
        item.template?.category ?? '',
        item.template?.label ?? '',
        item.option?.optionId ?? null,
        item.option?.group ?? item.customGroup ?? '',
        item.option?.value ?? item.customValue ?? '',
        item.detailValue ?? '',
        item.photoUrl ?? '',
      ]),
    );

    // ข้อมูลสาขาแสดงทั้งโลโก้และ footer — แก้ข้อมูลติดต่อแล้วต้องสร้าง PDF ใหม่ด้วย
    const branch = round?.job?.branch;
    const branchPart = JSON.stringify(
      round?.job
        ? [
            round.job.branchId ?? null,
            branch?.branchName ?? null,
            branch?.phoneNumber ?? null,
            branch?.mailAddress ?? null,
            branch?.facebook ?? null,
            branch?.line ?? null,
            branch?.logoUrl ?? null,
          ]
        : null,
    );

    // ผู้ประสานงานในรายงานคือผู้รับเหมาของงาน — แก้แล้วต้องสร้าง PDF ใหม่
    const contractor = round?.job?.contractor;
    const contractorPart = JSON.stringify(
      round?.job
        ? [
            contractor?.fullName ?? null,
            contractor?.companyName ?? null,
            contractor?.phoneNumber ?? null,
          ]
        : null,
    );

    const base = createHash('sha256')
      .update(`${defectPart}##${summaryPart}##${branchPart}##${contractorPart}`)
      .digest('hex');

    // คำแปลถูกเขียนโดยไม่เลื่อน updatedAt จึงต้องนับเข้า hash ของ PDF อังกฤษเอง
    const translationPart = JSON.stringify([
      defects.map((d) => [d.descriptionEn ?? '', d.contractorNoteEn ?? '']),
      summaryItems.map((item) => [
        item.template?.categoryEn ?? '',
        item.template?.labelEn ?? '',
        item.option?.groupEn ?? item.customGroupEn ?? '',
        item.option?.valueEn ?? item.customValueEn ?? '',
        item.detailValueEn ?? '',
      ]),
    ]);
    const en = createHash('sha256')
      .update(`${base}##${translationPart}`)
      .digest('hex');

    return { base, en };
  }

  // reuse browser ตัวเดิมข้าม render — launch ใหม่ทุกครั้งกินเวลาหลักวินาทีและ RAM อีกก้อนโดยไม่จำเป็น
  // ปิดเฉพาะ page ต่อ render ส่วน browser ปิดตอน beforeApplicationShutdown
  private async getBrowser(): Promise<Browser> {
    // A queued render would otherwise open a new Chrome that nothing closes.
    if (this.browserClosedForGood) {
      throw new Error('The server is shutting down');
    }
    const existing = this.browserPromise;
    if (existing) {
      try {
        const browser = await existing;
        if (browser.connected) return browser;
      } catch {
        // launch รอบก่อนพัง ตกไป launch ใหม่ข้างล่าง
      }
      this.browserPromise = null;
    }

    const launched = puppeteer.launch({
      headless: true,
      // Puppeteer kills Chrome on these signals by default, which breaks the renders we wait for.
      handleSIGTERM: false,
      handleSIGINT: false,
      handleSIGHUP: false,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        // /dev/shm ใน container ดีฟอลต์แค่ 64MB — Chrome crash ตอน render รายงานที่รูปเยอะ
        '--disable-dev-shm-usage',
      ],
    });
    this.browserPromise = launched;

    try {
      return await launched;
    } catch (error) {
      this.browserPromise = null;
      throw error;
    }
  }

  // One page at a time: each open report holds all its photos in Chrome's memory.
  private afterOtherRenders<T>(render: () => Promise<T>): Promise<T> {
    const result = this.lastRender.then(render);
    this.lastRender = result.catch(() => undefined);
    return result;
  }

  private async renderReportPdf(
    roundId: number,
    locale: ReportLocale,
    generatedAt: Date,
    thumbMap: Record<string, string> = {},
  ): Promise<Buffer> {
    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:9000';

    const systemToken = this.jwtService.sign(
      { sub: 0, role: 'system' },
      { expiresIn: '5m' },
    );

    const browser = await this.getBrowser();
    const page = await browser.newPage();

    try {
      // ตั้ง default timeout ของ page ทั้งหมดด้วย (ไม่ใช่แค่ override ต่อ call) เพราะ Puppeteer
      // มี internal timeout 30000ms ของตัวเองในบาง operation ที่ไม่ได้ผูกกับ option ที่ส่งเข้า goto/waitForSelector โดยตรง
      page.setDefaultTimeout(120_000);
      page.setDefaultNavigationTimeout(120_000);

      // เก็บ request ที่โหลดไม่ขึ้นไว้สรุปท้าย render — รูปที่หายไปจากเล่มจะได้ไล่ต้นเหตุได้
      // จำกัดจำนวนไว้ ไม่งั้นรายงานที่พังยกเล่มจะถล่ม log เป็นพันบรรทัด
      const failedRequests: string[] = [];
      page.on('requestfailed', (request) => {
        if (failedRequests.length >= 10) return;
        failedRequests.push(
          `${request.url()} (${request.failure()?.errorText ?? 'unknown'})`,
        );
      });
      // Quasar LocalStorage เข้ารหัสค่าด้วย prefix ของตัวเอง (ไม่ใช่ JSON.stringify เฉยๆ) —
      // ต้อง encode ให้ตรง format ถึงจะ decode กลับมาถูกตอน useAuthStore() อ่านค่า
      // (ดู Frontend/node_modules/quasar/src/plugins/storage/engine/web-storage.js)
      await page.evaluateOnNewDocument(
        (token: string, map: Record<string, string>) => {
          window.localStorage.setItem('token', '__q_strn|' + token);
          (
            window as unknown as {
              __REPORT_THUMB_MAP__?: Record<string, string>;
            }
          ).__REPORT_THUMB_MAP__ = map;
        },
        systemToken,
        thumbMap,
      );

      // Frontend ใช้ vueRouterMode: 'hash' (Frontend/quasar.config.ts) — ต้องมี # ก่อน path เสมอ
      // ใช้ domcontentloaded แทน networkidle0 เพราะ PrintDefectReportPage.vue รอ API + waitForImages() + document.fonts.ready
      // แล้วค่อยตั้ง data-report-ready="true" เอง — ลดเวลารอ idle 500ms+ ที่ซ้ำซ้อน
      const printUrl =
        `${frontendUrl}/#/print/report/${roundId}` +
        `?lang=${locale}&generatedAt=${encodeURIComponent(generatedAt.toISOString())}`;
      await page.goto(printUrl, {
        waitUntil: 'domcontentloaded',
        timeout: 120_000,
      });
      // รอให้หน้า print จบ ไม่ว่าจะสำเร็จหรือพัง แทนการรอเฉพาะสถานะสำเร็จ — ของเดิมพอหน้าโหลด
      // ข้อมูลไม่ได้จะไม่มีอะไรเกิดขึ้นเลย แล้วเราไปรอจนครบ timeout แล้วโยน "รอ selector ไม่เจอ"
      // ซึ่งไล่ต้นเหตุต่อไม่ได้ (ดู PrintDefectReportPage.vue)
      await page.waitForFunction(
        () => {
          const el = document.querySelector('[data-report-ready]');
          if (!el) return false;
          if (el.getAttribute('data-report-error')) return true;
          return el.getAttribute('data-report-ready') === 'true';
        },
        { timeout: 120_000 },
      );

      const pageError = await page.$eval(REPORT_ROOT_SELECTOR, (el) =>
        el.getAttribute('data-report-error'),
      );
      if (pageError) {
        throw new Error(`หน้า print โหลดข้อมูลไม่สำเร็จ: ${pageError}`);
      }

      if (failedRequests.length) {
        this.logger.warn(
          `รอบตรวจ ${roundId} (${locale}): มี request ที่โหลดไม่ขึ้นระหว่าง render — ${failedRequests.join(', ')}`,
        );
      }

      const pdfBytes = await page.pdf({
        format: 'A4',
        printBackground: true,
      });
      return Buffer.from(pdfBytes);
    } finally {
      // อย่าให้ error ตอนปิด page มากลบ error จริงที่เกิดระหว่าง render
      await page.close().catch(() => undefined);
    }
  }
}
