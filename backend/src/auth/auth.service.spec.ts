import { Test, TestingModule } from '@nestjs/testing';
import {
  AuthService,
  STAFF_SESSION_MAX_SECONDS,
  STAFF_TOKEN_SECONDS,
} from './auth.service';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import {
  BadRequestException,
  ForbiddenException,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { IsNull } from 'typeorm';
import { InspectionJob } from 'src/inspection-jobs/entities/inspection-job.entity';
import { InspectionRound } from 'src/inspection-rounds/entities/inspection-round.entity';
import { Assignment } from 'src/assignments/entities/assignment.entity';
import { InspectionTeamMember } from 'src/inspection-team-members/entities/inspection-team-member.entity';
import { User } from 'src/users/entities/user.entity';
import * as bcrypt from 'bcrypt';

describe('AuthService', () => {
  let service: AuthService;
  let jwtService: {
    signAsync: jest.Mock;
    verifyAsync: jest.Mock;
    verify: jest.Mock;
  };
  let jobsRepo: {
    findOneBy: jest.Mock;
    findOne: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
    createQueryBuilder: jest.Mock;
  };
  let configService: { get: jest.Mock };
  let qb: {
    update: jest.Mock;
    set: jest.Mock;
    where: jest.Mock;
    andWhere: jest.Mock;
    execute: jest.Mock;
  };
  let assignmentsRepo: { findOne: jest.Mock };
  let teamMembersRepo: { findOne: jest.Mock };
  let authUsersRepo: { findOne: jest.Mock };

  beforeEach(async () => {
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-link-token'),
      verifyAsync: jest.fn(),
      verify: jest.fn(),
    };
    jobsRepo = {
      findOneBy: jest.fn(),
      findOne: jest.fn(),
      save: jest.fn(),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      createQueryBuilder: jest.fn(),
    };
    configService = {
      get: jest.fn().mockReturnValue(undefined),
    };
    qb = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    jobsRepo.createQueryBuilder.mockReturnValue(qb);
    assignmentsRepo = { findOne: jest.fn() };
    teamMembersRepo = { findOne: jest.fn() };
    authUsersRepo = { findOne: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: {} },
        { provide: JwtService, useValue: jwtService },
        {
          provide: getRepositoryToken(InspectionJob),
          useValue: jobsRepo,
        },
        {
          provide: getRepositoryToken(Assignment),
          useValue: assignmentsRepo,
        },
        {
          provide: getRepositoryToken(InspectionTeamMember),
          useValue: teamMembersRepo,
        },
        {
          provide: getRepositoryToken(User),
          useValue: authUsersRepo,
        },
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('generates a year-lived customer link token using ConfigService LINK_BASE_URL', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
    process.env.LINK_BASE_URL = 'https://ignored-env.example.com/';
    configService.get.mockImplementation((key: string) =>
      key === 'LINK_BASE_URL' ? 'https://hids.example.com/' : undefined,
    );

    try {
      await expect(service.generateLinkToken(12, 'customer')).resolves.toEqual({
        token: 'signed-link-token',
        url: 'https://hids.example.com/#/view/prj-12?token=signed-link-token',
        role: 'customer',
        expires_at: 31_537_000,
        admin_controlled: false,
      });

      expect(configService.get).toHaveBeenCalledWith('LINK_BASE_URL');
      expect(jwtService.signAsync).toHaveBeenCalledWith(
        {
          project_id: 12,
          role: 'customer',
        },
        { expiresIn: 31_536_000 },
      );
    } finally {
      delete process.env.LINK_BASE_URL;
    }
  });

  it('falls back to http://localhost:9000 when LINK_BASE_URL is unset in ConfigService', async () => {
    process.env.LINK_BASE_URL = 'https://ignored-env.example.com/';
    configService.get.mockReturnValue(undefined);

    try {
      const result = await service.generateLinkToken(12, 'customer');

      expect(configService.get).toHaveBeenCalledWith('LINK_BASE_URL');
      expect(result.url).toBe(
        'http://localhost:9000/#/view/prj-12?token=signed-link-token',
      );
    } finally {
      delete process.env.LINK_BASE_URL;
    }
  });

  it('generates an admin-controlled contractor link token', async () => {
    jobsRepo.findOne.mockResolvedValue({
      jobId: 12,
      contractor: { contractorId: 5 },
      contractorShareGeneration: 1,
      contractorShareEnabled: false,
      contractorShareToken: null,
    });
    jobsRepo.save.mockResolvedValue({});

    await expect(
      service.generateLinkToken(12, 'contractor'),
    ).resolves.toMatchObject({
      token: 'signed-link-token',
      role: 'contractor',
      admin_controlled: true,
      contractor_share_enabled: true,
      expires_at: null,
    });

    expect(jobsRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        contractorShareEnabled: true,
        contractorShareGeneration: 2,
        contractorShareToken: 'signed-link-token',
      }),
    );
  });

  it('reuses existing contractor link token when still enabled', async () => {
    jobsRepo.findOne.mockResolvedValue({
      jobId: 12,
      contractor: { contractorId: 5 },
      contractorShareGeneration: 2,
      contractorShareEnabled: true,
      contractorShareToken: 'existing-token',
    });

    await expect(
      service.generateLinkToken(12, 'contractor'),
    ).resolves.toMatchObject({
      token: 'existing-token',
      contractor_share_enabled: true,
    });

    expect(jobsRepo.save).not.toHaveBeenCalled();
  });

  it('refuses to create a contractor link while the job has no contractor', async () => {
    jobsRepo.findOne.mockResolvedValue({
      jobId: 12,
      contractor: null,
      contractorShareGeneration: 1,
      contractorShareEnabled: false,
      contractorShareToken: null,
    });

    await expect(service.generateLinkToken(12, 'contractor')).rejects.toThrow(
      BadRequestException,
    );
    expect(jwtService.signAsync).not.toHaveBeenCalled();
    expect(jobsRepo.save).not.toHaveBeenCalled();
  });

  it('also refuses to hand out an existing contractor link when the contractor is missing', async () => {
    jobsRepo.findOne.mockResolvedValue({
      jobId: 12,
      contractor: null,
      contractorShareGeneration: 2,
      contractorShareEnabled: true,
      contractorShareToken: 'existing-token',
    });

    await expect(service.generateLinkToken(12, 'contractor')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('does not require a contractor for the customer link', async () => {
    await expect(
      service.generateLinkToken(12, 'customer'),
    ).resolves.toMatchObject({ role: 'customer' });
    expect(jobsRepo.findOne).not.toHaveBeenCalled();
  });

  it('reports whether the job has a contractor in the share status', async () => {
    jobsRepo.findOne.mockResolvedValue({
      jobId: 12,
      contractor: null,
      contractorShareEnabled: false,
      contractorShareToken: null,
    });
    await expect(service.getContractorShareStatus(12)).resolves.toEqual({
      has_contractor: false,
      contractor_share_enabled: false,
      token: null,
    });

    jobsRepo.findOne.mockResolvedValue({
      jobId: 12,
      contractor: { contractorId: 5 },
      contractorShareEnabled: true,
      contractorShareToken: 'tok',
    });
    await expect(service.getContractorShareStatus(12)).resolves.toMatchObject({
      has_contractor: true,
      token: 'tok',
    });
  });

  it('logs in by loading the password hash explicitly, since the column is select: false', async () => {
    const hash = await bcrypt.hash('secret123', 4);
    const usersService = {
      findByEmailWithPassword: jest.fn().mockResolvedValue({
        id: 3,
        email: 'inspector@example.com',
        role: 'inspector',
        password: hash,
      }),
    };
    jwtService.signAsync.mockResolvedValue('signed');
    const loginService = new AuthService(
      usersService as unknown as UsersService,
      jwtService as never,
      jobsRepo as never,
      assignmentsRepo as never,
      teamMembersRepo as never,
      authUsersRepo as never,
      configService as unknown as ConfigService,
    );

    const result = await loginService.login(
      'inspector@example.com',
      'secret123',
    );

    expect(usersService.findByEmailWithPassword).toHaveBeenCalledWith(
      'inspector@example.com',
    );
    expect(result.access_token).toBe('signed');
    expect(result.user).not.toHaveProperty('password');
    await expect(
      loginService.login('inspector@example.com', 'wrong'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  describe('login input normalization and error messages', () => {
    const makeLoginService = (found: unknown) => {
      const usersService = {
        findByEmailWithPassword: jest.fn().mockResolvedValue(found),
      };
      const svc = new AuthService(
        usersService as unknown as UsersService,
        jwtService as never,
        jobsRepo as never,
        assignmentsRepo as never,
        teamMembersRepo as never,
        authUsersRepo as never,
        configService as unknown as ConfigService,
      );
      return { svc, usersService };
    };

    it('trims and lowercases the email before looking the user up (mobile keyboards capitalise / add spaces)', async () => {
      const hash = await bcrypt.hash('secret123', 4);
      const { svc, usersService } = makeLoginService({
        id: 3,
        email: 'inspector@example.com',
        role: 'inspector',
        password: hash,
      });
      jwtService.signAsync.mockResolvedValue('signed');

      await svc.login('  Inspector@Example.com ', 'secret123');

      expect(usersService.findByEmailWithPassword).toHaveBeenCalledWith(
        'inspector@example.com',
      );
    });

    it('uses the same message for an unknown email and a wrong password', async () => {
      const hash = await bcrypt.hash('secret123', 4);
      const missing = makeLoginService(null).svc;
      const wrongPw = makeLoginService({
        id: 3,
        email: 'inspector@example.com',
        role: 'inspector',
        password: hash,
      }).svc;

      const errMissing = await missing
        .login('nobody@example.com', 'x')
        .catch((e: unknown) => e);
      const errWrong = await wrongPw
        .login('inspector@example.com', 'wrong')
        .catch((e: unknown) => e);

      expect(errMissing).toBeInstanceOf(UnauthorizedException);
      expect(errWrong).toBeInstanceOf(UnauthorizedException);
      expect((errMissing as Error).message).toBe('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
      expect((errWrong as Error).message).toBe('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
    });
  });

  it('creates a real JWT that expires in 1 year for customer links', async () => {
    const realJwtService = new JwtService({
      secret: 'test-secret',
      signOptions: { expiresIn: '1h' },
    });
    const realService = new AuthService(
      {} as UsersService,
      realJwtService,
      jobsRepo as never,
      assignmentsRepo as never,
      teamMembersRepo as never,
      authUsersRepo as never,
      configService as unknown as ConfigService,
    );
    jest.spyOn(Date, 'now').mockReturnValue(1_000_000);

    const { token } = await realService.generateLinkToken(12, 'customer');
    const decoded = realJwtService.decode<{
      project_id: number;
      role: string;
      exp: number;
    }>(token);

    expect(decoded.project_id).toBe(12);
    expect(decoded.role).toBe('customer');
    expect(decoded.exp).toBe(31_537_000);
  });

  it('verifies customer link token and rejects revoked contractor links', async () => {
    jwtService.verifyAsync.mockResolvedValue({
      project_id: 12,
      role: 'contractor',
      generation: 2,
    });
    jobsRepo.findOneBy.mockResolvedValue({
      jobId: 12,
      contractorShareEnabled: false,
      contractorShareToken: 'signed-link-token',
      contractorShareGeneration: 2,
    });

    await expect(
      service.verifyLinkToken('signed-link-token'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.verifyLinkToken('')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('maps an expired or forged link JWT to 401, not a 500', async () => {
    jwtService.verifyAsync.mockRejectedValueOnce(
      Object.assign(new Error('jwt expired'), { name: 'TokenExpiredError' }),
    );
    await expect(service.verifyLinkToken('expired')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    jwtService.verifyAsync.mockRejectedValueOnce(
      Object.assign(new Error('invalid signature'), {
        name: 'JsonWebTokenError',
      }),
    );
    await expect(service.verifyLinkToken('forged')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('revokes contractor share link', async () => {
    jobsRepo.findOneBy.mockResolvedValue({
      jobId: 12,
      contractorShareEnabled: true,
      contractorShareToken: 'signed-link-token',
    });
    jobsRepo.save.mockResolvedValue({});

    await expect(service.revokeContractorShare(12)).resolves.toEqual({
      contractor_share_enabled: false,
      message: 'ปิดลิงก์ผู้รับเหมาแล้ว',
    });

    expect(jobsRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        contractorShareEnabled: false,
        contractorShareToken: null,
      }),
    );
  });

  describe('renewStaffSession', () => {
    const NOW = 1_800_000_000;
    const session = {
      sub: 3,
      email: 'old@example.com',
      role: 'admin',
      branchId: 1,
      authAt: NOW - 3600,
      iat: NOW - 1800,
      exp: NOW + 1800,
    };

    beforeEach(() => {
      jest.spyOn(Date, 'now').mockReturnValue(NOW * 1000);
      authUsersRepo.findOne.mockResolvedValue({
        id: 3,
        email: 'new@example.com',
        role: 'inspector',
        branchId: 2,
      });
    });

    afterEach(() => jest.restoreAllMocks());

    it('issues a full-length token with the current role and the original sign-in time', async () => {
      const result = await service.renewStaffSession(session);

      expect(jwtService.signAsync).toHaveBeenCalledWith(
        {
          sub: 3,
          email: 'new@example.com',
          role: 'inspector',
          branchId: 2,
          authAt: session.authAt,
        },
        { expiresIn: STAFF_TOKEN_SECONDS },
      );
      expect(result.user).toMatchObject({ id: 3, role: 'inspector' });
    });

    it('counts from iat for tokens issued before authAt existed', async () => {
      await service.renewStaffSession({ ...session, authAt: undefined });

      expect(jwtService.signAsync).toHaveBeenCalledWith(
        expect.objectContaining({ authAt: session.iat }),
        expect.anything(),
      );
    });

    it('never extends a session past the maximum age', async () => {
      const authAt = NOW - STAFF_SESSION_MAX_SECONDS + 600;
      await service.renewStaffSession({ ...session, authAt });
      expect(jwtService.signAsync).toHaveBeenCalledWith(expect.anything(), {
        expiresIn: 600,
      });

      await expect(
        service.renewStaffSession({ ...session, authAt: authAt - 600 }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('refuses a deleted account and a token without a user id', async () => {
      await expect(
        service.renewStaffSession({ ...session, sub: undefined as never }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      authUsersRepo.findOne.mockResolvedValue(null);
      await expect(service.renewStaffSession(session)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });
  });

  describe('tryVerifyBearerToken', () => {
    it('returns null when no header is present', () => {
      expect(service.tryVerifyBearerToken(undefined)).toBeNull();
    });

    it('returns null when the header has no token part', () => {
      expect(service.tryVerifyBearerToken('Bearer')).toBeNull();
    });

    it('returns null when the token fails verification', () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('invalid');
      });

      expect(service.tryVerifyBearerToken('Bearer bad-token')).toBeNull();
    });

    it('returns the decoded payload for a valid staff token', () => {
      jwtService.verify.mockReturnValue({ sub: 1, role: 'admin' });

      expect(service.tryVerifyBearerToken('Bearer good-token')).toEqual({
        sub: 1,
        role: 'admin',
      });
    });
  });

  describe('verifyJobAccess', () => {
    it('trusts a valid staff Bearer token regardless of jobId', async () => {
      jwtService.verify.mockReturnValue({ sub: 1, role: 'admin' });

      await expect(
        service.verifyJobAccess('Bearer good-token', undefined, 999),
      ).resolves.toEqual({ sub: 1, role: 'admin' });
    });

    it('rejects when there is no staff token and no link token', async () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('invalid');
      });

      await expect(
        service.verifyJobAccess(undefined, undefined, 12),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('allows a link token whose project_id matches the requested job', async () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('invalid');
      });
      jwtService.verifyAsync.mockResolvedValue({
        project_id: 12,
        role: 'customer',
      });

      await expect(
        service.verifyJobAccess(undefined, 'link-token', 12),
      ).resolves.toEqual({ project_id: 12, role: 'customer' });
    });

    it('rejects a link token whose project_id does not match the requested job', async () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('invalid');
      });
      jwtService.verifyAsync.mockResolvedValue({
        project_id: 12,
        role: 'customer',
      });

      await expect(
        service.verifyJobAccess(undefined, 'link-token', 99),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows an inspector who is assigned to the job', async () => {
      jwtService.verify.mockReturnValue({ sub: 7, role: 'inspector' });
      assignmentsRepo.findOne.mockResolvedValue({ id: 1 });

      await expect(
        service.verifyJobAccess('Bearer token', undefined, 12),
      ).resolves.toEqual({ sub: 7, role: 'inspector' });

      expect(assignmentsRepo.findOne).toHaveBeenCalledWith({
        where: { job: { jobId: 12 }, inspector: { id: 7 }, round: IsNull() },
      });
    });

    it('rejects an inspector who is not assigned to the job', async () => {
      jwtService.verify.mockReturnValue({ sub: 7, role: 'inspector' });
      assignmentsRepo.findOne.mockResolvedValue(null);
      authUsersRepo.findOne.mockResolvedValue(null);

      await expect(
        service.verifyJobAccess('Bearer token', undefined, 12),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows an inspector whose team (not the inspector directly) is assigned to a round of the job', async () => {
      jwtService.verify.mockReturnValue({ sub: 7, role: 'inspector' });
      assignmentsRepo.findOne.mockResolvedValue(null);
      authUsersRepo.findOne.mockResolvedValue({ id: 7, teamId: 3 });
      teamMembersRepo.findOne.mockResolvedValue({ id: 1 });

      await expect(
        service.verifyJobAccess('Bearer token', undefined, 12),
      ).resolves.toEqual({ sub: 7, role: 'inspector' });

      expect(teamMembersRepo.findOne).toHaveBeenCalledWith({
        where: { round: { job: { jobId: 12 } }, team: { team_Id: 3 } },
      });
    });
  });

  describe('verifyRoundAccess', () => {
    const round = { roundId: 5, job: { jobId: 12 } } as InspectionRound;

    it('trusts a valid staff Bearer token for a non-inspector role', async () => {
      jwtService.verify.mockReturnValue({ sub: 1, role: 'admin' });

      await expect(
        service.verifyRoundAccess('Bearer good-token', undefined, round),
      ).resolves.toEqual({ sub: 1, role: 'admin' });
      expect(teamMembersRepo.findOne).not.toHaveBeenCalled();
      expect(assignmentsRepo.findOne).not.toHaveBeenCalled();
    });

    it('allows an inspector assigned directly to the round', async () => {
      jwtService.verify.mockReturnValue({ sub: 7, role: 'inspector' });
      teamMembersRepo.findOne.mockResolvedValue({ id: 1 });
      assignmentsRepo.findOne.mockResolvedValue(null);

      await expect(
        service.verifyRoundAccess('Bearer token', undefined, round),
      ).resolves.toEqual({ sub: 7, role: 'inspector' });
    });

    it('allows an inspector assigned to the parent job even without a round-level entry', async () => {
      jwtService.verify.mockReturnValue({ sub: 7, role: 'inspector' });
      teamMembersRepo.findOne.mockResolvedValue(null);
      assignmentsRepo.findOne.mockResolvedValue({ id: 1 });

      await expect(
        service.verifyRoundAccess('Bearer token', undefined, round),
      ).resolves.toEqual({ sub: 7, role: 'inspector' });
    });

    it('allows an inspector individually assigned to just this round via assignment (not job-wide)', async () => {
      jwtService.verify.mockReturnValue({ sub: 7, role: 'inspector' });
      teamMembersRepo.findOne.mockResolvedValue(null);
      // assignment แถวนี้ผูก round ตรงๆ (round ไม่ใช่ null) — ต้องปลดล็อกแค่รอบนี้ ไม่ใช่ทั้ง job
      // แยกจาก query ของ isInspectorAssignedToJob ด้วยการเช็คว่า where มี job หรือไม่
      assignmentsRepo.findOne.mockImplementation(
        (query: { where: { job?: unknown; round?: unknown } }) =>
          Promise.resolve(
            !query.where.job && query.where.round ? { id: 1 } : null,
          ),
      );
      authUsersRepo.findOne.mockResolvedValue(null);

      await expect(
        service.verifyRoundAccess('Bearer token', undefined, round),
      ).resolves.toEqual({ sub: 7, role: 'inspector' });
    });

    it('rejects an inspector with no assignment to the round or its job', async () => {
      jwtService.verify.mockReturnValue({ sub: 7, role: 'inspector' });
      teamMembersRepo.findOne.mockResolvedValue(null);
      assignmentsRepo.findOne.mockResolvedValue(null);
      authUsersRepo.findOne.mockResolvedValue(null);

      await expect(
        service.verifyRoundAccess('Bearer token', undefined, round),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows an inspector whose team (not the inspector directly) was assigned to the round', async () => {
      jwtService.verify.mockReturnValue({ sub: 7, role: 'inspector' });
      // แถวใน inspection_team_member ผูกกับ team (ไม่มี inspector ตรงๆ) — เกิดจากตอน admin
      // เลือกทั้งทีมตอนสร้าง/เปิดรอบ (ดู daily-reports.service.ts resolveTeamMember). ใช้
      // mockImplementation ตาม query แทน mockResolvedValueOnce เพราะ isInspectorAssignedToRound
      // และ isInspectorAssignedToJob รันขนานกันผ่าน Promise.all ลำดับการเรียกจึงไม่แน่นอน
      teamMembersRepo.findOne.mockImplementation(
        (query: { where: { inspector?: unknown; team?: unknown } }) =>
          Promise.resolve(query.where.team ? { id: 1 } : null),
      );
      assignmentsRepo.findOne.mockResolvedValue(null);
      authUsersRepo.findOne.mockResolvedValue({ id: 7, teamId: 3 });

      await expect(
        service.verifyRoundAccess('Bearer token', undefined, round),
      ).resolves.toEqual({ sub: 7, role: 'inspector' });
    });

    it('allows a link token whose project_id matches the round job', async () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('invalid');
      });
      jwtService.verifyAsync.mockResolvedValue({
        project_id: 12,
        role: 'customer',
      });

      await expect(
        service.verifyRoundAccess(undefined, 'link-token', round),
      ).resolves.toEqual({ project_id: 12, role: 'customer' });
    });

    it('rejects a link token whose project_id does not match the round job', async () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('invalid');
      });
      jwtService.verifyAsync.mockResolvedValue({
        project_id: 99,
        role: 'customer',
      });

      await expect(
        service.verifyRoundAccess(undefined, 'link-token', round),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('customer share code', () => {
    const CODE_RE = /^[A-Za-z0-9]{10}$/;

    it('creates a 10-char base62 code once and reuses it', async () => {
      const job: { jobId: number; customerShareCode: string | null } = {
        jobId: 5,
        customerShareCode: null,
      };
      jobsRepo.findOne.mockImplementation(() => Promise.resolve(job));
      qb.set.mockImplementation((v: { customerShareCode: string }) => {
        job.customerShareCode = v.customerShareCode;
        return qb;
      });

      const first = await service.getOrCreateCustomerShareCode(5);
      const second = await service.getOrCreateCustomerShareCode(5);

      expect(first).toMatch(CODE_RE);
      expect(second).toBe(first);
      expect(qb.execute).toHaveBeenCalledTimes(1);
      expect(qb.andWhere).toHaveBeenCalledWith('customer_share_code IS NULL');
    });

    it('returns the stored code when a concurrent caller won the conditional update', async () => {
      const job = { jobId: 5, customerShareCode: null };
      jobsRepo.findOne
        .mockResolvedValueOnce({ ...job })
        .mockResolvedValueOnce({ ...job, customerShareCode: 'WinnerCode1' });
      qb.execute.mockResolvedValue({ affected: 0 });

      const code = await service.getOrCreateCustomerShareCode(5);

      expect(code).toBe('WinnerCode1');
      expect(qb.set).toHaveBeenCalledTimes(1);
      const candidate = (
        qb.set.mock.calls[0] as [{ customerShareCode: string }]
      )[0].customerShareCode;
      expect(code).not.toBe(candidate);
    });

    it('rotates to a different code using targeted jobsRepo.update instead of save', async () => {
      const job = { jobId: 5, customerShareCode: 'AAAAAAAAAA' };
      jobsRepo.findOne.mockImplementation(() => Promise.resolve(job));
      jobsRepo.update.mockResolvedValue({ affected: 1 });

      const code = await service.rotateCustomerShareCode(5);

      expect(code).toMatch(CODE_RE);
      expect(code).not.toBe('AAAAAAAAAA');
      expect(jobsRepo.update).toHaveBeenCalledWith(
        { jobId: 5, deletedAt: IsNull() },
        { customerShareCode: code },
      );
      expect(jobsRepo.save).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when rotation update affects 0 rows (concurrently deleted job)', async () => {
      const job = { jobId: 5, customerShareCode: 'AAAAAAAAAA' };
      const loggerErrorSpy = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      jobsRepo.findOne.mockResolvedValue(job);
      jobsRepo.update.mockResolvedValue({ affected: 0 });

      try {
        await expect(service.rotateCustomerShareCode(5)).rejects.toBeInstanceOf(
          NotFoundException,
        );
        expect(jobsRepo.update).toHaveBeenCalledTimes(1);
        expect(jobsRepo.update).toHaveBeenCalledWith(
          { jobId: 5, deletedAt: IsNull() },
          { customerShareCode: expect.stringMatching(CODE_RE) as string },
        );
        expect(loggerErrorSpy).not.toHaveBeenCalled();
      } finally {
        loggerErrorSpy.mockRestore();
      }
    });

    it('retries rotation on Postgres 23505 unique collision and succeeds on retry', async () => {
      const job = { jobId: 5, customerShareCode: 'AAAAAAAAAA' };
      jobsRepo.findOne.mockResolvedValue(job);
      jobsRepo.update
        .mockRejectedValueOnce({ code: '23505' })
        .mockResolvedValueOnce({ affected: 1 });

      const code = await service.rotateCustomerShareCode(5);

      expect(code).toMatch(CODE_RE);
      expect(jobsRepo.update).toHaveBeenCalledTimes(2);
      expect(jobsRepo.save).not.toHaveBeenCalled();
    });

    it('throws BadRequestException after 5 rotation collisions', async () => {
      const job = { jobId: 5, customerShareCode: 'AAAAAAAAAA' };
      jobsRepo.findOne.mockResolvedValue(job);
      jobsRepo.update.mockRejectedValue({ code: '23505' });

      await expect(service.rotateCustomerShareCode(5)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(jobsRepo.update).toHaveBeenCalledTimes(5);
    });

    it('logs unexpected DB errors via NestJS Logger and rethrows on rotation', async () => {
      const job = { jobId: 5, customerShareCode: 'AAAAAAAAAA' };
      const dbError = new Error('connection reset');
      const loggerErrorSpy = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      jobsRepo.findOne.mockResolvedValue(job);
      jobsRepo.update.mockRejectedValueOnce(dbError);

      try {
        await expect(service.rotateCustomerShareCode(5)).rejects.toThrow(
          dbError,
        );
        expect(loggerErrorSpy).toHaveBeenCalled();
      } finally {
        loggerErrorSpy.mockRestore();
      }
    });

    it('logs unexpected DB errors via NestJS Logger and rethrows on getOrCreate', async () => {
      const job = { jobId: 5, customerShareCode: null };
      const dbError = new Error('deadlock detected');
      const loggerErrorSpy = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      jobsRepo.findOne.mockResolvedValue(job);
      qb.execute.mockRejectedValueOnce(dbError);

      try {
        await expect(service.getOrCreateCustomerShareCode(5)).rejects.toThrow(
          dbError,
        );
        expect(loggerErrorSpy).toHaveBeenCalled();
      } finally {
        loggerErrorSpy.mockRestore();
      }
    });

    it('throws NotFound when the job does not exist', async () => {
      jobsRepo.findOne.mockResolvedValue(null);
      await expect(
        service.getOrCreateCustomerShareCode(9),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('retries on unique collision and gives up after 5 attempts', async () => {
      const job = { jobId: 5, customerShareCode: null };
      jobsRepo.findOne.mockResolvedValue(job);
      qb.execute.mockRejectedValue({ code: '23505' });

      await expect(
        service.getOrCreateCustomerShareCode(5),
      ).rejects.toBeDefined();
      expect(qb.execute).toHaveBeenCalledTimes(5);
    });

    it('rejects malformed codes without querying', async () => {
      await expect(
        service.resolveCustomerShareCode('nope'),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        service.resolveCustomerShareCode('abc!defghi'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(jobsRepo.findOne).not.toHaveBeenCalled();
    });

    it('throws NotFound for an unknown well-formed code', async () => {
      jobsRepo.findOne.mockResolvedValue(null);
      await expect(
        service.resolveCustomerShareCode('Ab3dE9xQ2k'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('resolves a code to project_id and a customer token', async () => {
      jobsRepo.findOne.mockResolvedValue({
        jobId: 12,
        customerShareCode: 'Ab3dE9xQ2k',
      });
      jwtService.signAsync.mockResolvedValue('customer-jwt');
      jwtService.verify.mockReturnValue({ project_id: 12, role: 'customer' });

      const result = await service.resolveCustomerShareCode('Ab3dE9xQ2k');

      expect(result).toEqual({ project_id: 12, token: 'customer-jwt' });
      expect(jwtService.signAsync).toHaveBeenCalledWith(
        { project_id: 12, role: 'customer' },
        expect.anything(),
      );
      const verified = jwtService.verify(result.token) as {
        project_id: number;
        role: string;
      };
      expect(verified.role).toBe('customer');
    });
  });
});
