import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';
import { StaffGuard } from './staff.guard';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: {
    login: jest.Mock;
    generateLinkToken: jest.Mock;
    getOrCreateCustomerShareCode: jest.Mock;
    rotateCustomerShareCode: jest.Mock;
    resolveCustomerShareCode: jest.Mock;
  };

  beforeEach(async () => {
    authService = {
      login: jest.fn(),
      generateLinkToken: jest.fn().mockResolvedValue({ token: 'token' }),
      getOrCreateCustomerShareCode: jest.fn().mockResolvedValue('Ab3dE9xQ2k'),
      rotateCustomerShareCode: jest.fn().mockResolvedValue('Zz9yX8wV7u'),
      resolveCustomerShareCode: jest
        .fn()
        .mockResolvedValue({ project_id: 3, token: 't' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: JwtService, useValue: { verify: jest.fn() } },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('passes generate-link query params to the auth service', () => {
    void controller.generateLink(7, 'contractor');

    expect(authService.generateLinkToken).toHaveBeenCalledWith(7, 'contractor');
  });

  it('returns verified link payload from request user', () => {
    expect(
      controller.verifyLink({
        user: { project_id: 7, role: 'contractor' },
      } as Request & { user: { project_id: number; role: string } }),
    ).toEqual({
      valid: true,
      payload: { project_id: 7, role: 'contractor' },
    });
  });

  it('share/:code is public (no guards)', () => {
    expect(
      Reflect.getMetadata('__guards__', AuthController.prototype.resolveShare),
    ).toBeUndefined();
    expect(Reflect.getMetadata('__guards__', AuthController)).toBeUndefined();
  });

  it('share-code/:jobId requires AuthGuard and StaffGuard', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      AuthController.prototype.createShareCode,
    ) as unknown[];
    expect(guards).toEqual([AuthGuard, StaffGuard]);
  });

  it('createShareCode returns existing code, or a rotated one', async () => {
    await expect(controller.createShareCode(3, {})).resolves.toEqual({
      code: 'Ab3dE9xQ2k',
    });
    await expect(
      controller.createShareCode(3, { rotate: true }),
    ).resolves.toEqual({ code: 'Zz9yX8wV7u' });
    expect(authService.rotateCustomerShareCode).toHaveBeenCalledWith(3);
  });

  it('resolveShare delegates to the service', async () => {
    await expect(controller.resolveShare('Ab3dE9xQ2k')).resolves.toEqual({
      project_id: 3,
      token: 't',
    });
  });
});
