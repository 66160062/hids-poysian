import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ParseIntPipe } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { JwtService } from '@nestjs/jwt';
import { HouseTypesController } from './house-types.controller';
import { HouseTypesService } from './house-types.service';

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

describe('HouseTypesController', () => {
  let controller: HouseTypesController;
  let service: jest.Mocked<
    Pick<HouseTypesService, 'findOne' | 'update' | 'remove'>
  >;

  beforeEach(async () => {
    const serviceMock = {
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HouseTypesController],
      providers: [
        { provide: HouseTypesService, useValue: serviceMock },
        { provide: JwtService, useValue: { verify: jest.fn() } },
      ],
    }).compile();

    controller = module.get<HouseTypesController>(HouseTypesController);
    service = module.get(HouseTypesService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('passes numeric id directly to service on findOne, update, and remove', () => {
    void controller.findOne(3);
    void controller.update(3, { name: 'บ้านเดี่ยว' });
    void controller.remove(3);

    expect(service.findOne).toHaveBeenCalledWith(3);
    expect(service.update).toHaveBeenCalledWith(3, { name: 'บ้านเดี่ยว' });
    expect(service.remove).toHaveBeenCalledWith(3);
  });

  it.each(['findOne', 'update', 'remove'] as const)(
    'applies ParseIntPipe to :id param on %s and rejects non-numeric input',
    async (methodName) => {
      const pipes = getParamPipes(HouseTypesController, methodName, 'id');
      expect(pipes).toContain(ParseIntPipe);

      const pipe = new ParseIntPipe();
      await expect(
        pipe.transform('3', { type: 'param', data: 'id' }),
      ).resolves.toBe(3);
      await expect(
        pipe.transform('not-a-number', { type: 'param', data: 'id' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );
});
