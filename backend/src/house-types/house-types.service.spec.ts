import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { HouseTypesService } from './house-types.service';
import { HouseType } from './entities/house-type.entity';

describe('HouseTypesService', () => {
  let service: HouseTypesService;
  let houseTypesRepo: {
    save: jest.Mock;
    find: jest.Mock;
    findOneBy: jest.Mock;
    update: jest.Mock;
    softDelete: jest.Mock;
  };

  beforeEach(async () => {
    houseTypesRepo = {
      save: jest.fn(),
      find: jest.fn(),
      findOneBy: jest.fn(),
      update: jest.fn(),
      softDelete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HouseTypesService,
        { provide: getRepositoryToken(HouseType), useValue: houseTypesRepo },
      ],
    }).compile();

    service = module.get<HouseTypesService>(HouseTypesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('looks up a house type using the snake_case column name', async () => {
    houseTypesRepo.findOneBy.mockResolvedValue({ house_type_id: 3 });

    await expect(service.findOne(3)).resolves.toMatchObject({
      house_type_id: 3,
    });
    expect(houseTypesRepo.findOneBy).toHaveBeenCalledWith({
      house_type_id: 3,
    });
  });

  it('throws NotFoundException when the house type does not exist', async () => {
    houseTypesRepo.findOneBy.mockResolvedValue(null);

    await expect(service.findOne(999)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('updates a house type by its raw id, not a where clause', async () => {
    await service.update(3, { name: 'บ้านเดี่ยว' });

    expect(houseTypesRepo.update).toHaveBeenCalledWith(3, {
      name: 'บ้านเดี่ยว',
    });
  });
});
