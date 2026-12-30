import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';
import { StaffGuard } from './staff.guard';
import { CreateShareCodeDto } from './dto/create-share-code.dto';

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
    const handler = Object.getOwnPropertyDescriptor(
      AuthController.prototype,
      'resolveShare',
    )?.value as object;
    expect(Reflect.getMetadata('__guards__', handler)).toBeUndefined();
    expect(Reflect.getMetadata('__guards__', AuthController)).toBeUndefined();
  });

  it('share-code/:jobId requires AuthGuard and StaffGuard', () => {
    const handler = Object.getOwnPropertyDescriptor(
      AuthController.prototype,
      'createShareCode',
    )?.value as object;
    const guards = Reflect.getMetadata('__guards__', handler) as unknown[];
    expect(guards).toEqual([AuthGuard, StaffGuard]);
  });

  it('renew requires AuthGuard and StaffGuard', () => {
    const handler = Object.getOwnPropertyDescriptor(
      AuthController.prototype,
      'renew',
    )?.value as object;
    expect(Reflect.getMetadata('__guards__', handler)).toEqual([
      AuthGuard,
      StaffGuard,
    ]);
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

  describe('CreateShareCodeDto validation & typing', () => {
    it('binds CreateShareCodeDto as the body parameter type on createShareCode', () => {
      const paramTypes = Reflect.getMetadata(
        'design:paramtypes',
        AuthController.prototype,
        'createShareCode',
      ) as unknown[];
      expect(paramTypes[1]).toBe(CreateShareCodeDto);
    });

    it('accepts an empty payload and valid boolean rotate values', async () => {
      const emptyDto = plainToInstance(CreateShareCodeDto, {});
      const trueDto = plainToInstance(CreateShareCodeDto, { rotate: true });
      const falseDto = plainToInstance(CreateShareCodeDto, { rotate: false });

      await expect(validate(emptyDto)).resolves.toHaveLength(0);
      await expect(validate(trueDto)).resolves.toHaveLength(0);
      await expect(validate(falseDto)).resolves.toHaveLength(0);
    });

    it('rejects non-boolean rotate values', async () => {
      const invalidDto = plainToInstance(CreateShareCodeDto, {
        rotate: 'yes',
      });
      const errors = await validate(invalidDto);

      expect(errors).toHaveLength(1);
      expect(errors[0]?.property).toBe('rotate');
      expect(errors[0]?.constraints).toHaveProperty('isBoolean');
    });
  });
});
