import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { InspectionJob } from 'src/inspection-jobs/entities/inspection-job.entity';
import { InspectionRound } from 'src/inspection-rounds/entities/inspection-round.entity';
import { Assignment } from 'src/assignments/entities/assignment.entity';
import { InspectionTeamMember } from 'src/inspection-team-members/entities/inspection-team-member.entity';
import { User } from 'src/users/entities/user.entity';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';

export const STAFF_TOKEN_SECONDS = 8 * 60 * 60;
// ต่ออายุได้เรื่อยๆ ระหว่างใช้งาน แต่ต้องใส่รหัสผ่านใหม่เมื่อครบกำหนดนี้ — กัน token ที่หลุดไปถูกต่ออายุได้ตลอดกาล
export const STAFF_SESSION_MAX_SECONDS = 30 * 24 * 60 * 60;

export interface StaffTokenPayload {
  sub: number;
  email: string;
  role: string;
  branchId: number | null;
  // เวลาที่ใส่รหัสผ่านครั้งล่าสุด (วินาที) — token ที่ออกก่อนมีระบบต่ออายุไม่มีค่านี้ ใช้ iat แทน
  authAt?: number;
  iat: number;
  exp: number;
}

const CUSTOMER_LINK_EXPIRES_IN_SECONDS = 365 * 24 * 60 * 60;
export const CONTRACTOR_REQUIRED_FOR_LINK_MESSAGE =
  'ต้องระบุข้อมูลผู้รับเหมาของงานนี้ก่อน จึงจะสร้างหรือส่งลิงก์ผู้รับเหมาได้';

const SHARE_CODE_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const SHARE_CODE_LENGTH = 10;
const SHARE_CODE_PATTERN = /^[A-Za-z0-9]{10}$/;
const SHARE_CODE_MAX_ATTEMPTS = 5;
const SHARE_CODE_NOT_FOUND_MESSAGE = 'ลิงก์ไม่ถูกต้องหรือถูกยกเลิกแล้ว';

const CONTRACTOR_LINK_EXPIRES_IN_SECONDS = 365 * 24 * 60 * 60;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    @InjectRepository(InspectionJob)
    private jobsRepo: Repository<InspectionJob>,
    @InjectRepository(Assignment)
    private assignmentsRepo: Repository<Assignment>,
    @InjectRepository(InspectionTeamMember)
    private teamMembersRepo: Repository<InspectionTeamMember>,
    @InjectRepository(User)
    private authUsersRepo: Repository<User>,
    private readonly configService: ConfigService,
  ) {}

  async validateUser(email: string, password: string) {
    // คีย์บอร์ดมือถือมักพิมพ์ตัวแรกเป็นตัวใหญ่หรือมีช่องว่างติดท้าย — อีเมลไม่สนตัวพิมพ์อยู่แล้ว จึงทำให้เป็นรูปเดียวกันก่อนค้นหา
    // ไม่ trim รหัสผ่าน (ช่องว่างอาจเป็นส่วนหนึ่งของรหัสจริง)
    const normalizedEmail = (email ?? '').trim().toLowerCase();
    const user =
      await this.usersService.findByEmailWithPassword(normalizedEmail);
    // ใช้ข้อความเดียวกันทั้งกรณีไม่พบผู้ใช้และรหัสผิด — ไม่บอกใบ้ว่าอีเมลไหนมีอยู่ในระบบ
    const invalid = () =>
      new UnauthorizedException('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
    if (!user || typeof password !== 'string') throw invalid();
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) throw invalid();
    return user;
  }

  async login(email: string, password: string) {
    const user = await this.validateUser(email, password);
    return this.issueStaffSession(user, Math.floor(Date.now() / 1000));
  }

  // อ่านผู้ใช้จากฐานข้อมูลใหม่ทุกครั้ง — บัญชีที่ถูกลบต่ออายุไม่ได้ และสิทธิ์/สาขาที่เปลี่ยนไปมีผลทันทีที่ต่ออายุ
  async renewStaffSession(session: StaffTokenPayload) {
    // กัน where: { id: undefined } ซึ่ง TypeORM จะคืนผู้ใช้คนแรกในตาราง
    if (!Number.isInteger(session.sub)) {
      throw new UnauthorizedException('Token invalid or expired');
    }
    const user = await this.authUsersRepo.findOne({
      where: { id: session.sub },
    });
    if (!user) {
      throw new UnauthorizedException('Token invalid or expired');
    }
    return this.issueStaffSession(user, session.authAt ?? session.iat);
  }

  private async issueStaffSession(user: User, authAt: number) {
    const now = Math.floor(Date.now() / 1000);
    const remaining = authAt + STAFF_SESSION_MAX_SECONDS - now;
    if (remaining <= 0) {
      throw new UnauthorizedException('Token invalid or expired');
    }
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      branchId: user.branchId ?? null,
      authAt,
    };
    return {
      access_token: await this.jwtService.signAsync(payload, {
        expiresIn: Math.min(STAFF_TOKEN_SECONDS, remaining),
      }),
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        lineId: user.lineId,
        imageUrl: user.imageUrl,
        teamId: user.teamId || null,
        branchId: user.branchId ?? null,
      },
    };
  }

  private buildShareUrl(projectId: number, role: string, token: string) {
    const baseUrl =
      this.configService.get<string>('LINK_BASE_URL') ??
      'http://localhost:9000';
    const pathByRole: Record<string, string> = {
      customer: `/view/prj-${projectId}`,
      contractor: `/fix/prj-${projectId}-con`,
    };
    const path = pathByRole[role] ?? pathByRole.customer;
    return `${baseUrl.replace(/\/$/, '')}/#${path}?token=${encodeURIComponent(token)}`;
  }

  async generateLinkToken(projectId: number, role: string) {
    if (!role) {
      throw new BadRequestException('role is required');
    }

    if (role === 'contractor') {
      return this.generateContractorLinkToken(projectId);
    }

    return this.generateCustomerLinkToken(projectId);
  }

  // base62 ยาว 10 ตัวจาก crypto.randomBytes — ทิ้ง byte >= 248 (62*4) เพื่อไม่ให้เกิด modulo bias
  private generateShareCode(): string {
    const limit = 256 - (256 % SHARE_CODE_ALPHABET.length);
    let code = '';
    while (code.length < SHARE_CODE_LENGTH) {
      for (const byte of randomBytes(SHARE_CODE_LENGTH * 2)) {
        if (byte >= limit) continue;
        code += SHARE_CODE_ALPHABET[byte % SHARE_CODE_ALPHABET.length];
        if (code.length === SHARE_CODE_LENGTH) break;
      }
    }
    return code;
  }

  private getPgErrorCode(error: unknown): string | undefined {
    if (typeof error === 'object' && error !== null && 'code' in error) {
      const { code } = error;
      return typeof code === 'string' ? code : undefined;
    }
    return undefined;
  }

  private async assignShareCode(jobId: number): Promise<string> {
    for (let attempt = 0; attempt < SHARE_CODE_MAX_ATTEMPTS; attempt++) {
      const candidate = this.generateShareCode();
      let affected: number | undefined;
      try {
        const result = await this.jobsRepo.update(
          { jobId, deletedAt: IsNull() },
          { customerShareCode: candidate },
        );
        affected = result.affected;
      } catch (error: unknown) {
        if (this.getPgErrorCode(error) !== '23505') {
          this.logger.error(
            `หมุนรหัสลิงก์ลูกค้าไม่สำเร็จสำหรับโครงการ ID ${jobId}`,
            error instanceof Error ? error.stack : String(error),
          );
          throw error;
        }
        continue;
      }
      if (!affected) {
        throw new NotFoundException(`ไม่พบโครงการ ID ${jobId}`);
      }
      return candidate;
    }
    throw new BadRequestException('สร้างรหัสลิงก์ไม่สำเร็จ กรุณาลองอีกครั้ง');
  }

  private async findJobForShare(jobId: number): Promise<InspectionJob> {
    const job = await this.jobsRepo.findOne({ where: { jobId } });
    if (!job) {
      throw new NotFoundException(`ไม่พบโครงการ ID ${jobId}`);
    }
    return job;
  }

  async getOrCreateCustomerShareCode(jobId: number): Promise<string> {
    const job = await this.findJobForShare(jobId);
    if (job.customerShareCode) return job.customerShareCode;
    // เขียนแบบมีเงื่อนไข (เฉพาะตอนยังเป็น NULL) กันสองคนเรียกพร้อมกันแล้วคนหลังทับรหัสของคนแรก
    // จากนั้นอ่านรหัสที่เก็บจริงกลับมา — ถ้าอีกคนชนะ จะได้รหัสของเขาไม่ใช่ของเรา
    for (let attempt = 0; attempt < SHARE_CODE_MAX_ATTEMPTS; attempt++) {
      try {
        await this.jobsRepo
          .createQueryBuilder()
          .update(InspectionJob)
          .set({ customerShareCode: this.generateShareCode() })
          .where('job_id = :jobId', { jobId })
          .andWhere('customer_share_code IS NULL')
          .execute();
      } catch (error: unknown) {
        if (this.getPgErrorCode(error) !== '23505') {
          this.logger.error(
            `สร้างรหัสลิงก์ลูกค้าไม่สำเร็จสำหรับโครงการ ID ${jobId}`,
            error instanceof Error ? error.stack : String(error),
          );
          throw error;
        }
        continue;
      }
      const stored = await this.findJobForShare(jobId);
      if (stored.customerShareCode) return stored.customerShareCode;
    }
    throw new BadRequestException('สร้างรหัสลิงก์ไม่สำเร็จ กรุณาลองอีกครั้ง');
  }

  async rotateCustomerShareCode(jobId: number): Promise<string> {
    const job = await this.findJobForShare(jobId);
    return this.assignShareCode(job.jobId);
  }

  // public โดยเจตนา (เทียบเท่าลิงก์ยาวเดิม) — ตรวจรูปแบบก่อน query และตอบข้อความเดียวกันทุกกรณีที่ไม่พบ
  async resolveCustomerShareCode(
    code: string,
  ): Promise<{ project_id: number; token: string }> {
    if (typeof code !== 'string' || !SHARE_CODE_PATTERN.test(code)) {
      throw new NotFoundException(SHARE_CODE_NOT_FOUND_MESSAGE);
    }
    const job = await this.jobsRepo.findOne({
      where: { customerShareCode: code },
    });
    if (!job) {
      throw new NotFoundException(SHARE_CODE_NOT_FOUND_MESSAGE);
    }
    const { token } = await this.generateCustomerLinkToken(job.jobId);
    return { project_id: job.jobId, token };
  }

  private async generateCustomerLinkToken(projectId: number) {
    const expiresAt =
      Math.floor(Date.now() / 1000) + CUSTOMER_LINK_EXPIRES_IN_SECONDS;
    const payload = {
      project_id: projectId,
      role: 'customer',
    };
    const token = await this.jwtService.signAsync(payload, {
      expiresIn: CUSTOMER_LINK_EXPIRES_IN_SECONDS,
    });

    return {
      token,
      url: this.buildShareUrl(projectId, 'customer', token),
      role: 'customer',
      expires_at: expiresAt,
      admin_controlled: false,
    };
  }

  private async generateContractorLinkToken(projectId: number) {
    const job = await this.jobsRepo.findOne({
      where: { jobId: projectId },
      relations: ['contractor'],
    });
    if (!job) {
      throw new NotFoundException(`ไม่พบโครงการ ID ${projectId}`);
    }

    // ลิงก์ผู้รับเหมาใช้แจ้งซ่อมในนามผู้รับเหมาของงาน — ถ้างานยังไม่ระบุผู้รับเหมา หน้าแจ้งซ่อมจะส่งไม่ได้
    // จึงต้องกรอกข้อมูลผู้รับเหมาก่อนถึงออกลิงก์ได้ (รวมกรณีมีลิงก์เดิมค้างอยู่ด้วย)
    if (!job.contractor) {
      throw new BadRequestException(CONTRACTOR_REQUIRED_FOR_LINK_MESSAGE);
    }

    if (job.contractorShareEnabled && job.contractorShareToken) {
      return {
        token: job.contractorShareToken,
        url: this.buildShareUrl(
          projectId,
          'contractor',
          job.contractorShareToken,
        ),
        role: 'contractor',
        expires_at: null,
        admin_controlled: true,
        contractor_share_enabled: true,
      };
    }

    const generation = job.contractorShareGeneration + 1;
    const payload = {
      project_id: projectId,
      role: 'contractor',
      generation,
    };
    const token = await this.jwtService.signAsync(payload, {
      expiresIn: CONTRACTOR_LINK_EXPIRES_IN_SECONDS,
    });

    job.contractorShareEnabled = true;
    job.contractorShareGeneration = generation;
    job.contractorShareToken = token;
    await this.jobsRepo.save(job);

    return {
      token,
      url: this.buildShareUrl(projectId, 'contractor', token),
      role: 'contractor',
      expires_at: null,
      admin_controlled: true,
      contractor_share_enabled: true,
    };
  }

  async getContractorShareStatus(projectId: number) {
    const job = await this.jobsRepo.findOne({
      where: { jobId: projectId },
      relations: ['contractor'],
    });
    if (!job) {
      throw new NotFoundException(`ไม่พบโครงการ ID ${projectId}`);
    }

    return {
      // ให้ UI ปิดปุ่มคัดลอกลิงก์ตั้งแต่ต้นเมื่อยังไม่มีผู้รับเหมา
      has_contractor: !!job.contractor,
      contractor_share_enabled: job.contractorShareEnabled,
      token: job.contractorShareEnabled ? job.contractorShareToken : null,
    };
  }

  async revokeContractorShare(projectId: number) {
    const job = await this.jobsRepo.findOneBy({ jobId: projectId });
    if (!job) {
      throw new NotFoundException(`ไม่พบโครงการ ID ${projectId}`);
    }

    job.contractorShareEnabled = false;
    job.contractorShareToken = null;
    await this.jobsRepo.save(job);

    return {
      contractor_share_enabled: false,
      message: 'ปิดลิงก์ผู้รับเหมาแล้ว',
    };
  }

  async verifyLinkToken(token: string) {
    if (!token) {
      throw new UnauthorizedException('Token not found');
    }

    // ลิงก์หมดอายุ/ถูกปลอมต้องตอบ 401 — เดิม error ของ jwt หลุดออกไปเป็น 500 ทาง JobAccessGuard/RoundAccessGuard
    // ทำให้หน้าลูกค้าแยกไม่ออกว่า "ลิงก์หมดอายุ" หรือ "เซิร์ฟเวอร์พัง"
    let payload: { project_id: number; role: string; generation?: number };
    try {
      payload = await this.jwtService.verifyAsync<{
        project_id: number;
        role: string;
        generation?: number;
      }>(token);
    } catch {
      throw new UnauthorizedException('ลิงก์หมดอายุหรือไม่ถูกต้อง');
    }

    if (payload.role === 'contractor') {
      const job = await this.jobsRepo.findOneBy({ jobId: payload.project_id });
      if (
        !job ||
        !job.contractorShareEnabled ||
        job.contractorShareToken !== token ||
        job.contractorShareGeneration !== payload.generation
      ) {
        throw new UnauthorizedException('ลิงก์ถูกปิดโดยผู้ดูแลระบบแล้ว');
      }
    }

    return payload;
  }

  // ใช้โดย JobAccessGuard/RoundAccessGuard: ลอง verify staff/system JWT (Bearer) ก่อน
  // ไม่ throw ถ้าไม่มีหรือไม่ผ่าน — เผื่อ caller อยากลอง fallback เป็น link token ต่อ
  tryVerifyBearerToken(authHeader?: string): Record<string, unknown> | null {
    if (!authHeader) return null;
    const token = authHeader.split(' ')[1];
    if (!token) return null;
    try {
      return this.jwtService.verify<Record<string, unknown>>(token);
    } catch {
      return null;
    }
  }

  // inspector อาจเข้าตาราง team_member ผ่าน "team" (team: entity, inspector: null) แทนที่จะผูก
  // ตัวเองตรงๆ เวลา admin เลือกทั้งทีมตอนสร้าง/เปิดรอบ — ต้อง resolve teamId ของ user ก่อน
  // เพื่อเช็คสิทธิ์แบบ team-based ด้วย ไม่ใช่แค่แถวที่ inspector ผูกตรงๆ
  private async getInspectorTeamId(
    inspectorId: number,
  ): Promise<number | null> {
    const inspector = await this.authUsersRepo.findOne({
      where: { id: inspectorId },
    });
    return inspector?.teamId ?? null;
  }

  // inspector ต้องถูก assign เข้า job นี้จริง ผ่านตาราง assignment แบบ "ทั้ง job"
  // (round เป็น null เท่านั้น — assignment ที่ผูกรอบเฉพาะเจาะจงไม่ควรปลดล็อกทั้ง job)
  // หรือผ่านทีมที่ตัวเองสังกัดถูก assign เข้ารอบใดรอบหนึ่งของ job นี้ (team-based) — admin/role
  // อื่นๆ ไม่ถูกจำกัดด้วยเงื่อนไขนี้ (คงพฤติกรรมเดิม)
  private async isInspectorAssignedToJob(
    inspectorId: number,
    jobId: number,
  ): Promise<boolean> {
    const assignment = await this.assignmentsRepo.findOne({
      where: {
        job: { jobId },
        inspector: { id: inspectorId },
        round: IsNull(),
      },
    });
    if (assignment) return true;

    const teamId = await this.getInspectorTeamId(inspectorId);
    if (!teamId) return false;

    const teamMember = await this.teamMembersRepo.findOne({
      where: { round: { job: { jobId } }, team: { team_Id: teamId } },
    });
    return !!teamMember;
  }

  // เช็คระดับรอบตรวจโดยตรงผ่าน inspection_team_member — ทั้งแถวที่ผูก inspector ตรงๆ
  // (assign เฉพาะบางรอบ ไม่ผูกทั้ง job) และแถวที่ผูกผ่าน "team" ที่ inspector สังกัดอยู่
  // รวมถึงแถว assignment ที่ผูกกับรอบนี้ตรงๆ (round ไม่เป็น null) — คนที่ถูกเพิ่มเข้ารอบนี้
  // เป็นรายบุคคลผ่านหน้า admin โดยไม่ได้อยู่ใน team_member
  private async isInspectorAssignedToRound(
    inspectorId: number,
    roundId: number,
  ): Promise<boolean> {
    const directMember = await this.teamMembersRepo.findOne({
      where: { round: { roundId }, inspector: { id: inspectorId } },
    });
    if (directMember) return true;

    const roundAssignment = await this.assignmentsRepo.findOne({
      where: { round: { roundId }, inspector: { id: inspectorId } },
    });
    if (roundAssignment) return true;

    const teamId = await this.getInspectorTeamId(inspectorId);
    if (!teamId) return false;

    const teamMember = await this.teamMembersRepo.findOne({
      where: { round: { roundId }, team: { team_Id: teamId } },
    });
    return !!teamMember;
  }

  private async assertInspectorPayloadCanAccessJob(
    payload: Record<string, unknown>,
    jobId: number,
  ): Promise<void> {
    if (payload.role !== 'inspector') return;
    const inspectorId = Number(payload.sub);
    const allowed = await this.isInspectorAssignedToJob(inspectorId, jobId);
    if (!allowed) {
      throw new ForbiddenException('คุณไม่มีสิทธิ์เข้าถึงงานนี้');
    }
  }

  // Guard ร่วมสำหรับ endpoint ที่ทั้ง staff (Bearer) และลูกค้า/ผู้รับเหมาที่ถือลิงก์ (?token=)
  // ต้องเข้าถึงได้ — staff ผ่านได้ถ้าเป็น admin เสมอ, ถ้าเป็น inspector ต้องถูก assign เข้า job นี้จริง,
  // ส่วนเจ้าของลิงก์ต้องมี project_id ตรงกับ jobId ของ resource ที่ขอมาเท่านั้น ป้องกันการสลับ jobId ใน URL เพื่อดูงานอื่น
  async verifyJobAccess(
    authHeader: string | undefined,
    linkToken: unknown,
    jobId: number,
  ): Promise<Record<string, unknown>> {
    const staffPayload = this.tryVerifyBearerToken(authHeader);
    if (staffPayload) {
      await this.assertInspectorPayloadCanAccessJob(staffPayload, jobId);
      return staffPayload;
    }

    if (typeof linkToken !== 'string' || !linkToken) {
      throw new UnauthorizedException('Token not found');
    }

    const payload = await this.verifyLinkToken(linkToken);
    if (payload.project_id !== jobId) {
      throw new ForbiddenException('ลิงก์นี้ไม่มีสิทธิ์เข้าถึงข้อมูลนี้');
    }
    return payload;
  }

  // เหมือน verifyJobAccess แต่ใช้กับ resource ที่ผูกกับ "รอบตรวจ" โดยตรง (round) — inspector
  // ผ่านได้ถ้าถูก assign เข้ารอบนี้ตรงๆ (inspection_team_member) หรือถูก assign เข้าทั้ง job (assignment)
  async verifyRoundAccess(
    authHeader: string | undefined,
    linkToken: unknown,
    round: InspectionRound,
  ): Promise<Record<string, unknown>> {
    const staffPayload = this.tryVerifyBearerToken(authHeader);
    if (staffPayload) {
      if (staffPayload.role === 'inspector') {
        const inspectorId = Number(staffPayload.sub);
        const [assignedToRound, assignedToJob] = await Promise.all([
          this.isInspectorAssignedToRound(inspectorId, round.roundId),
          this.isInspectorAssignedToJob(inspectorId, round.job.jobId),
        ]);
        if (!assignedToRound && !assignedToJob) {
          throw new ForbiddenException('คุณไม่มีสิทธิ์เข้าถึงรอบตรวจนี้');
        }
      }
      return staffPayload;
    }

    if (typeof linkToken !== 'string' || !linkToken) {
      throw new UnauthorizedException('Token not found');
    }

    const payload = await this.verifyLinkToken(linkToken);
    if (payload.project_id !== round.job.jobId) {
      throw new ForbiddenException('ลิงก์นี้ไม่มีสิทธิ์เข้าถึงข้อมูลนี้');
    }
    return payload;
  }
}
