import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InspectionRound } from 'src/inspection-rounds/entities/inspection-round.entity';
import { Defect } from 'src/defects/entities/defect.entity';
import { InspectionSummaryItem } from 'src/inspection-summary-items/entities/inspection-summary-item.entity';
import { ProviderRegistryService } from './providers/provider-registry.service';
import { LlmFallbackService } from './llm-fallback.service';
import {
  buildRoundStats,
  buildSummaryPrompt,
  RoundStats,
  SummaryLocale,
} from './round-stats.util';

@Injectable()
export class AiSummaryService {
  private readonly logger = new Logger(AiSummaryService.name);
  // กัน background task สำหรับภาษาสำรองซ้อนกันใน (roundId, locale, hash) เดียวกัน
  private readonly backgroundLocaleTasks = new Map<string, Promise<void>>();

  constructor(
    @InjectRepository(InspectionRound)
    private readonly roundRepo: Repository<InspectionRound>,
    @InjectRepository(Defect)
    private readonly defectRepo: Repository<Defect>,
    @InjectRepository(InspectionSummaryItem)
    private readonly summaryItemRepo: Repository<InspectionSummaryItem>,
    private readonly providerRegistry: ProviderRegistryService,
    private readonly llm: LlmFallbackService,
  ) {}

  async computeStats(roundId: number): Promise<RoundStats> {
    const [defects, summaryItems, round] = await Promise.all([
      this.defectRepo.find({
        where: { round: { roundId } },
        relations: ['subCategories', 'subCategories.category', 'floor'],
      }),
      this.summaryItemRepo.find({
        where: { round: { roundId } },
        relations: ['template', 'option'],
      }),
      this.roundRepo.findOne({
        where: { roundId },
        relations: ['job', 'job.address'],
      }),
    ]);

    // address.floor เก็บเป็น varchar และ nullable — parse ไม่ได้ก็ปล่อยให้ computeScope ใช้ค่า default
    const floorCount = Number.parseInt(round?.job?.address?.floor ?? '', 10);

    return buildRoundStats({
      defects: defects.map((d) => ({
        severity: d.severity,
        status: d.status,
        categoryName: d.subCategories?.[0]?.category?.name ?? 'ไม่ระบุประเภท',
        categoryNameEn: d.subCategories?.[0]?.category?.nameEn,
        // ใช้ทุกหมวดที่ defect จุดนี้ผูกอยู่มาคิดความสำคัญ ไม่ใช่แค่หมวดแรก
        categoryNames:
          d.subCategories?.map((s) => s.category?.name ?? '') ?? [],
        floorName: d.floor?.label ?? 'ไม่ระบุชั้น',
        floorNameEn: d.floor?.labelEn,
      })),
      summaryItems: summaryItems.map((item) => ({
        category: item.template?.category ?? '',
        label: item.template?.label ?? '',
        optionValue: item.customValue?.trim() || item.option?.value || '',
        categoryEn: item.template?.categoryEn,
        labelEn: item.template?.labelEn,
        optionValueEn: item.customValueEn ?? item.option?.valueEn,
      })),
      usableArea: round?.job?.usableArea,
      floorCount: Number.isNaN(floorCount) ? null : floorCount,
    });
  }

  // เรียกจาก ReportsService ทุกครั้งที่จะ render PDF ใหม่ — ใช้ hash เดียวกับที่ PDF ใช้เช็คว่าข้อมูล defect เปลี่ยนจริงไหม
  // เพื่อไม่ต้องยิง LLM API ซ้ำเวลาข้อมูลไม่เปลี่ยน (ประหยัด cost และ rate limit)
  // เมื่อระบุ targetLocale จะ await เฉพาะภาษาที่กำลัง render บน critical path แล้วค่อยสร้างภาษาสำรองแบบ fire-and-forget
  // เพื่อให้ PDF ไทยไม่ต้องรอ LLM อังกฤษ (และกลับกัน) — ถ้าไม่ระบุ targetLocale จะยังคงสร้างทั้งสองภาษาตามเดิม
  async generateIfChanged(
    roundId: number,
    dataHash: string,
    targetLocale?: SummaryLocale,
  ): Promise<void> {
    const round = await this.roundRepo.findOneBy({ roundId });
    if (!round) return;

    const thaiFresh = round.aiSummaryDataHash === dataHash;
    const englishFresh = round.aiSummaryEnDataHash === dataHash;
    if (thaiFresh && englishFresh) {
      this.logger.log(
        `รอบตรวจ ${roundId}: ข้อมูล defect ไม่เปลี่ยน ข้าม AI summary`,
      );
      return;
    }

    if (!this.llm.hasProviders()) {
      this.logger.warn(
        `รอบตรวจ ${roundId}: ไม่มี AI provider ที่ configure ไว้ (ตั้ง ANTHROPIC_API_KEY/GEMINI_API_KEY/GROQ_API_KEY/OLLAMA_MODEL) ข้าม AI summary`,
      );
      return;
    }

    if (targetLocale) {
      const targetFresh = targetLocale === 'en-US' ? englishFresh : thaiFresh;
      const altLocale: SummaryLocale =
        targetLocale === 'en-US' ? 'th-TH' : 'en-US';
      const altFresh = altLocale === 'en-US' ? englishFresh : thaiFresh;

      let stats: RoundStats | null = null;
      if (!targetFresh) {
        stats = await this.computeStats(roundId);
        applyScore(round, stats);
        await this.generateAndApplyLocale(round, stats, targetLocale, dataHash);
        await this.roundRepo.save(round);
      }

      if (!altFresh) {
        this.scheduleBackgroundLocale(roundId, dataHash, altLocale, stats);
      }
      return;
    }

    const stats = await this.computeStats(roundId);
    // ยังบันทึกคะแนนความสมบูรณ์ไว้ได้แม้ AI text จะล้มเหลวทุกตัว เพราะคำนวณจากสูตร ไม่ต้องพึ่ง LLM
    applyScore(round, stats);

    if (!thaiFresh) {
      await this.generateAndApplyLocale(round, stats, 'th-TH', dataHash);
    }

    if (!englishFresh) {
      await this.generateAndApplyLocale(round, stats, 'en-US', dataHash);
    }

    await this.roundRepo.save(round);
  }

  private async generateAndApplyLocale(
    round: InspectionRound,
    stats: RoundStats,
    locale: SummaryLocale,
    dataHash: string,
  ): Promise<void> {
    const result = await this.llm.generate(
      buildSummaryPrompt(stats, locale),
      `รอบตรวจ ${round.roundId} (${locale})`,
    );
    if (!result) {
      this.logger.error(
        locale === 'en-US'
          ? `รอบตรวจ ${round.roundId}: AI provider ทุกตัวใน fallback chain ล้มเหลว (ฉบับอังกฤษ) ใช้ฉบับไทยแทนไปก่อน`
          : `รอบตรวจ ${round.roundId}: AI provider ทุกตัวใน fallback chain ล้มเหลว (ฉบับไทย) บันทึกแค่ % ความสมบูรณ์`,
      );
      return;
    }

    if (locale === 'en-US') {
      round.aiSummaryTextEn = result.text;
      round.aiSummaryEnDataHash = dataHash;
    } else {
      round.aiSummaryText = result.text;
      round.aiSummaryProvider = result.providerId;
      round.aiSummaryDataHash = dataHash;
      round.aiSummaryGeneratedAt = new Date();
    }
  }

  // สร้างสรุปภาษาสำรองเบื้องหลังแบบไม่บล็อกการ render PDF หลัก — อ่าน round สดก่อน save เสมอเพื่อไม่ทับ lastPdfUrl
  private scheduleBackgroundLocale(
    roundId: number,
    dataHash: string,
    locale: SummaryLocale,
    precomputedStats: RoundStats | null,
  ): void {
    const key = `${roundId}:${locale}:${dataHash}`;
    if (this.backgroundLocaleTasks.has(key)) return;

    const task = (async () => {
      try {
        const stats = precomputedStats ?? (await this.computeStats(roundId));
        const result = await this.llm.generate(
          buildSummaryPrompt(stats, locale),
          `รอบตรวจ ${roundId} (${locale} background)`,
        );
        if (!result) return;

        const freshRound = await this.roundRepo.findOneBy({ roundId });
        if (!freshRound) return;

        if (locale === 'en-US') {
          if (freshRound.aiSummaryEnDataHash === dataHash) return;
          freshRound.aiSummaryTextEn = result.text;
          freshRound.aiSummaryEnDataHash = dataHash;
        } else {
          if (freshRound.aiSummaryDataHash === dataHash) return;
          freshRound.aiSummaryText = result.text;
          freshRound.aiSummaryProvider = result.providerId;
          freshRound.aiSummaryDataHash = dataHash;
          freshRound.aiSummaryGeneratedAt = new Date();
        }
        await this.roundRepo.save(freshRound);
      } catch (error) {
        this.logger.warn(
          `รอบตรวจ ${roundId} (${locale} background): สร้างสรุป AI เบื้องหลังไม่สำเร็จ — ${error instanceof Error ? error.message : String(error)}`,
        );
      } finally {
        this.backgroundLocaleTasks.delete(key);
      }
    })();

    this.backgroundLocaleTasks.set(key, task);
  }

  // ให้ผู้ใช้เลือก provider เองแบบ manual (เช่นปุ่ม "สร้างสรุปใหม่" ในหน้า admin) ไม่ผ่านการเช็ค hash
  async generateWithProvider(
    roundId: number,
    providerId: string,
    locale: SummaryLocale = 'th-TH',
  ): Promise<{ stats: RoundStats; text: string; provider: string }> {
    const provider = this.providerRegistry.getById(providerId);
    if (!provider?.isConfigured()) {
      throw new Error(`Provider ${providerId} ไม่ได้ configure ไว้`);
    }

    const stats = await this.computeStats(roundId);
    const result = await provider.generate(buildSummaryPrompt(stats, locale));

    const round = await this.roundRepo.findOneByOrFail({ roundId });
    applyScore(round, stats);
    if (locale === 'en-US') {
      round.aiSummaryTextEn = result.text.trim();
    } else {
      round.aiSummaryText = result.text.trim();
      round.aiSummaryProvider = provider.id;
      round.aiSummaryGeneratedAt = new Date();
    }
    await this.roundRepo.save(round);

    return { stats, text: result.text.trim(), provider: provider.id };
  }
}

// เขียนคะแนนทั้งสามช่องพร้อมกันเสมอ กันกรณีอัปเดตคะแนนรวมแล้วลืมอัปเดตคะแนนย่อยจนไม่ตรงกัน
function applyScore(round: InspectionRound, stats: RoundStats): void {
  round.completionPercent = stats.completionPercent;
  round.completionDefectScore = stats.defectScore;
  round.completionSystemScore = stats.systemScore;
}
