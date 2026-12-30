import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, FindOneOptions } from 'typeorm';
import { InspectionRound } from 'src/inspection-rounds/entities/inspection-round.entity';
import { ConstructionDailyReport } from './entities/construction-daily-report.entity';
import { DailyWorkItem } from './entities/daily-work-item.entity';
import { DailyPersonnel } from './entities/daily-personnel.entity';
import { DailyIssue } from './entities/daily-issue.entity';
import { AccidentReport } from './entities/accident-report.entity';
import { DailyMachine } from './entities/daily-machine.entity';
import { CreateConstructionDailyReportDto } from './dto/create-construction-daily-report.dto';

import { DailyReportImage } from './entities/daily-report-image.entity';
import { User } from 'src/users/entities/user.entity';
import { StorageService } from 'src/storage/storage.service';

// One query per relation. A single join multiplies the rows of the six lists with each other.
const FULL_REPORT = {
  relations: [
    'round',
    'round.job',
    'workItems',
    'personnels',
    'issues',
    'accidents',
    'machines',
    'images',
    'createdBy',
  ],
  relationLoadStrategy: 'query',
} satisfies FindOneOptions<ConstructionDailyReport>;

const parsePayload = (payload: string): CreateConstructionDailyReportDto => {
  try {
    return JSON.parse(payload) as CreateConstructionDailyReportDto;
  } catch {
    throw new BadRequestException('payload ต้องเป็น JSON ที่ถูกต้อง');
  }
};

@Injectable()
export class ConstructionDailyReportsService {
  private readonly logger = new Logger(ConstructionDailyReportsService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly storageService: StorageService,
  ) {}

  async create(
    payloadStr: string,
    photoWorkDetailNames: string | string[],
    files: {
      panoramaFile?: Express.Multer.File[];
      photos?: Express.Multer.File[];
    },
    userId?: number,
  ): Promise<ConstructionDailyReport> {
    const dto = parsePayload(payloadStr);
    const roundExists = await this.dataSource
      .getRepository(InspectionRound)
      .existsBy({ roundId: dto.roundId });
    if (!roundExists) {
      throw new NotFoundException(`ไม่พบรอบการตรวจ ID ${dto.roundId}`);
    }

    // Uploads take seconds, so they finish before the transaction takes a pool connection.
    const { panoramaUrl, photoUrls } = await this.uploadPhotos(files);
    let dailyReportId: number;
    try {
      dailyReportId = await this.saveReport(
        dto,
        photoWorkDetailNames,
        panoramaUrl,
        photoUrls,
        userId,
      );
    } catch (error) {
      await this.discardUploads([panoramaUrl, ...photoUrls]);
      throw error;
    }

    return this.dataSource
      .getRepository(ConstructionDailyReport)
      .findOneOrFail({ where: { dailyReportId }, ...FULL_REPORT });
  }

  private async uploadPhotos(files: {
    panoramaFile?: Express.Multer.File[];
    photos?: Express.Multer.File[];
  }): Promise<{ panoramaUrl: string | null; photoUrls: string[] }> {
    const panorama = files?.panoramaFile?.[0];
    const uploads = await Promise.allSettled(
      [...(panorama ? [panorama] : []), ...(files?.photos ?? [])].map((file) =>
        this.storageService.uploadImage(
          file.buffer,
          'construction_daily_reports',
        ),
      ),
    );
    const urls = uploads.flatMap((upload) =>
      upload.status === 'fulfilled' ? [upload.value] : [],
    );
    const failed = uploads.find((upload) => upload.status === 'rejected');
    if (failed) {
      await this.discardUploads(urls);
      throw failed.reason;
    }
    return panorama
      ? { panoramaUrl: urls[0], photoUrls: urls.slice(1) }
      : { panoramaUrl: null, photoUrls: urls };
  }

  private async discardUploads(urls: (string | null)[]): Promise<void> {
    const results = await Promise.allSettled(
      urls.map((url) => this.storageService.deleteFile(url)),
    );
    const failed = results.filter(({ status }) => status === 'rejected').length;
    if (failed) {
      this.logger.warn(`ลบรูปที่ไม่ได้ใช้ไม่สำเร็จ ${failed} ไฟล์`);
    }
  }

  private saveReport(
    dto: CreateConstructionDailyReportDto,
    photoWorkDetailNames: string | string[],
    panoramaUrl: string | null,
    photoUrls: string[],
    userId?: number,
  ): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      // 1. ตรวจสอบว่า round มีอยู่จริง
      const round = await manager
        .getRepository(InspectionRound)
        .findOneBy({ roundId: dto.roundId });

      if (!round) {
        throw new NotFoundException(`ไม่พบรอบการตรวจ ID ${dto.roundId}`);
      }

      if (!round.inspectedAt) {
        round.inspectedAt = new Date();
        await manager.getRepository(InspectionRound).save(round);
      }

      // 2. สร้าง daily_report (ตารางหลัก)
      const report: ConstructionDailyReport = manager
        .getRepository(ConstructionDailyReport)
        .create({
          round,
          reportDate: dto.reportDate,
          weather: dto.weather,
          workingPeriod: dto.workingPeriod,
          contractorName: dto.contractorName,
          reporterName: dto.reporterName,
          position: dto.position,
          createdBy: userId ? { id: userId } : undefined,
        });
      const savedReport: ConstructionDailyReport = await manager
        .getRepository(ConstructionDailyReport)
        .save(report);

      // 3. สร้าง daily_work_item[] (ตารางย่อย)
      if (dto.workItems && dto.workItems.length > 0) {
        const workItems = dto.workItems.map((item, index) =>
          manager.getRepository(DailyWorkItem).create({
            dailyReport: savedReport,
            sequence: item.sequence ?? index + 1,
            location: item.location,
            description: item.description,
            unit: item.unit,
            plannedPercent: item.plannedPercent,
            actualPercent: item.actualPercent,
            remainingPercent: item.remainingPercent,
            note: item.note,
          }),
        );
        await manager.getRepository(DailyWorkItem).save(workItems);
      }

      // 4. สร้าง daily_personnel[] (ตารางย่อย)
      if (dto.personnels && dto.personnels.length > 0) {
        const personnels = dto.personnels.map((p) =>
          manager.getRepository(DailyPersonnel).create({
            dailyReport: savedReport,
            name: p.name,
            type: p.type,
            count: p.count,
            hours: p.hours,
          }),
        );
        await manager.getRepository(DailyPersonnel).save(personnels);
      }

      // 5. สร้าง daily_issue[] (ตารางย่อย)
      if (dto.issues && dto.issues.length > 0) {
        const issues = dto.issues.map((i) =>
          manager.getRepository(DailyIssue).create({
            dailyReport: savedReport,
            description: i.description,
            note: i.note,
          }),
        );
        await manager.getRepository(DailyIssue).save(issues);
      }

      // 6. สร้าง accident_report[] (ตารางย่อย)
      if (dto.accidents && dto.accidents.length > 0) {
        const accidents = dto.accidents.map((a) =>
          manager.getRepository(AccidentReport).create({
            dailyReport: savedReport,
            accidentCount: a.accidentCount,
            description: a.description,
          }),
        );
        await manager.getRepository(AccidentReport).save(accidents);
      }

      // 7. สร้าง daily_machine[] (ตารางย่อย)
      if (dto.machines && dto.machines.length > 0) {
        const machines = dto.machines.map((m) =>
          manager.getRepository(DailyMachine).create({
            dailyReport: savedReport,
            machineSize: m.machineSize,
            quantity: m.quantity ?? 1,
            workingHours: m.workingHours,
          }),
        );
        await manager.getRepository(DailyMachine).save(machines);
      }

      // 7.5 บันทึกรูปภาพ (daily_report_image)
      const images: DailyReportImage[] = [];
      let sequenceCount = 1;

      if (panoramaUrl) {
        images.push(
          manager.getRepository(DailyReportImage).create({
            dailyReport: savedReport,
            sequence: sequenceCount++,
            imageType: 'PANORAMA',
            imageUrl: panoramaUrl,
            caption: 'Panorama View',
          }),
        );
      }

      if (photoUrls.length > 0) {
        const names = Array.isArray(photoWorkDetailNames)
          ? photoWorkDetailNames
          : [photoWorkDetailNames];
        photoUrls.forEach((url, index) => {
          images.push(
            manager.getRepository(DailyReportImage).create({
              dailyReport: savedReport,
              sequence: sequenceCount++,
              imageType: 'WORK_DETAIL',
              imageUrl: url,
              caption: names[index] || '',
            }),
          );
        });
      }

      if (images.length > 0) {
        await manager.getRepository(DailyReportImage).save(images);
      }

      return savedReport.dailyReportId;
    });
  }

  async findByRound(roundId: number): Promise<ConstructionDailyReport | null> {
    const report = await this.dataSource
      .getRepository(ConstructionDailyReport)
      .findOne({
        where: { round: { roundId } },
        ...FULL_REPORT,
        order: { createdAt: 'DESC' },
      });

    if (!report) {
      throw new NotFoundException(
        `ไม่พบรายงานก่อสร้างของรอบการตรวจ ID ${roundId}`,
      );
    }

    return report;
  }

  /**
   * ดึง workItems จากรอบก่อนหน้า (roundNumber - 1) ของ job เดียวกัน
   * กรองงานที่ actualPercent >= 100 ออก (ถือว่าเสร็จสมบูรณ์แล้ว)
   * ใช้สำหรับ carry forward งานที่ยังไม่เสร็จไปยังรอบถัดไป
   */
  async findPreviousRoundWorkItems(
    currentRoundId: number,
  ): Promise<DailyWorkItem[]> {
    const previousReport = await this.findPreviousRoundReport(currentRoundId, [
      'workItems',
    ]);

    if (!previousReport?.workItems) {
      return [];
    }

    // กรองงานที่ 100% ออก (เสร็จสมบูรณ์แล้ว ไม่ต้อง carry forward)
    return previousReport.workItems.filter(
      (item) => (item.actualPercent ?? 0) < 100,
    );
  }

  /**
   * ดึงช่วงเวลาทำงาน สภาพอากาศ บุคลากร/คนงาน และเครื่องจักรจากรายงานรอบก่อน
   * ใช้กับปุ่ม "ใช้ข้อมูลจากรอบก่อน" บนมือถือ (ทีมหน้างานมักเป็นชุดเดิม)
   * คืน null ถ้ายังไม่มีรายงานรอบก่อน
   */
  async findPreviousRoundCrew(currentRoundId: number): Promise<{
    workingPeriod: string | null;
    weather: string | null;
    personnels: DailyPersonnel[];
    machines: DailyMachine[];
  } | null> {
    const previousReport = await this.findPreviousRoundReport(currentRoundId, [
      'personnels',
      'machines',
    ]);

    if (!previousReport) {
      return null;
    }

    return {
      workingPeriod: previousReport.workingPeriod ?? null,
      weather: previousReport.weather ?? null,
      personnels: previousReport.personnels ?? [],
      machines: previousReport.machines ?? [],
    };
  }

  /**
   * หารายงานล่าสุดของรอบก่อนหน้า (roundNumber - 1) ใน job เดียวกัน
   * คืน null ถ้าเป็นรอบแรก ไม่พบรอบก่อน หรือรอบก่อนยังไม่มีรายงาน
   */
  private async findPreviousRoundReport(
    currentRoundId: number,
    relations: string[],
  ): Promise<ConstructionDailyReport | null> {
    // 1. ดึง round ปัจจุบัน พร้อม job
    const currentRound = await this.dataSource
      .getRepository(InspectionRound)
      .findOne({
        where: { roundId: currentRoundId },
        relations: ['job'],
      });

    if (!currentRound || currentRound.roundNumber <= 1) {
      return null;
    }

    // 2. หา round ก่อนหน้า (roundNumber - 1, same job)
    const previousRound = await this.dataSource
      .getRepository(InspectionRound)
      .findOne({
        where: {
          job: { jobId: currentRound.job.jobId },
          roundNumber: currentRound.roundNumber - 1,
        },
      });

    if (!previousRound) {
      return null;
    }

    // 3. หา daily report ของรอบก่อนหน้า (ล่าสุด)
    return this.dataSource.getRepository(ConstructionDailyReport).findOne({
      where: { round: { roundId: previousRound.roundId } },
      relations,
      order: { createdAt: 'DESC' },
    });
  }
}
