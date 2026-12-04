import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ParseIntPipe } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { JwtService } from '@nestjs/jwt';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { SetNotificationReadDto } from './dto/set-notification-read.dto';

interface RouteArgMetadataEntry {
  index: number;
  data?: string;
  pipes: unknown[];
}

function getParamPipes(
  target: object,
  methodName: string,
  paramName: string,
): unknown[] {
  const metadata = Reflect.getMetadata(
    ROUTE_ARGS_METADATA,
    target,
    methodName,
  ) as Record<string, RouteArgMetadataEntry> | undefined;
  if (!metadata) return [];
  const entry = Object.values(metadata).find((item) => item.data === paramName);
  return entry?.pipes ?? [];
}

describe('NotificationsController', () => {
  let controller: NotificationsController;
  let service: {
    findForRole: jest.Mock;
    findForUser: jest.Mock;
    setRead: jest.Mock;
    markAllReadForRole: jest.Mock;
    markAllReadForUser: jest.Mock;
    remove: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      findForRole: jest.fn().mockResolvedValue([]),
      findForUser: jest.fn().mockResolvedValue([]),
      setRead: jest.fn().mockResolvedValue({ notificationId: 5, isRead: true }),
      markAllReadForRole: jest.fn().mockResolvedValue(undefined),
      markAllReadForUser: jest.fn().mockResolvedValue(undefined),
      remove: jest.fn().mockResolvedValue({ notificationId: 5 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [
        { provide: NotificationsService, useValue: service },
        { provide: JwtService, useValue: { verify: jest.fn() } },
      ],
    }).compile();

    controller = module.get<NotificationsController>(NotificationsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('routes findMine by user role', async () => {
    await controller.findMine({ user: { sub: 1, role: 'admin' } });
    expect(service.findForRole).toHaveBeenCalledWith('admin');

    await controller.findMine({ user: { sub: 9, role: 'inspector' } });
    expect(service.findForUser).toHaveBeenCalledWith(9);
  });

  it('delegates setRead with validated DTO boolean value', async () => {
    await controller.setRead(5, { isRead: false });

    expect(service.setRead).toHaveBeenCalledWith(5, false);
  });

  it('delegates remove with numeric id', async () => {
    await controller.remove(5);

    expect(service.remove).toHaveBeenCalledWith(5);
  });

  it.each(['setRead', 'remove'] as const)(
    'applies ParseIntPipe to :id param on %s',
    async (methodName) => {
      const pipes = getParamPipes(NotificationsController, methodName, 'id');
      expect(pipes).toContain(ParseIntPipe);

      const pipe = new ParseIntPipe();
      await expect(
        pipe.transform('not-an-id', { type: 'param', data: 'id' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  describe('SetNotificationReadDto validation & typing', () => {
    it('binds SetNotificationReadDto as the body parameter type on setRead', () => {
      const paramTypes = Reflect.getMetadata(
        'design:paramtypes',
        NotificationsController.prototype,
        'setRead',
      ) as unknown[];
      expect(paramTypes[1]).toBe(SetNotificationReadDto);
    });

    it('accepts boolean true and false', async () => {
      await expect(
        validate(plainToInstance(SetNotificationReadDto, { isRead: true })),
      ).resolves.toHaveLength(0);
      await expect(
        validate(plainToInstance(SetNotificationReadDto, { isRead: false })),
      ).resolves.toHaveLength(0);
    });

    it('rejects missing or non-boolean isRead', async () => {
      const missingErrors = await validate(
        plainToInstance(SetNotificationReadDto, {}),
      );
      expect(missingErrors).toHaveLength(1);
      expect(missingErrors[0]?.property).toBe('isRead');

      const wrongTypeErrors = await validate(
        plainToInstance(SetNotificationReadDto, { isRead: 'yes' }),
      );
      expect(wrongTypeErrors).toHaveLength(1);
      expect(wrongTypeErrors[0]?.property).toBe('isRead');
      expect(wrongTypeErrors[0]?.constraints).toHaveProperty('isBoolean');
    });
  });
});
