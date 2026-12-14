import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { DefectsController } from './defects.controller';
import { DefectsService } from './defects.service';
import { StorageService } from 'src/storage/storage.service';
import { ReportsService } from 'src/reports/reports.service';
import { AuthService } from 'src/auth/auth.service';
import { InspectionRound } from 'src/inspection-rounds/entities/inspection-round.entity';
import { Defect } from './entities/defect.entity';

describe('DefectsController', () => {
  let controller: DefectsController;
  let defectsService: jest.Mocked<
    Pick<
      DefectsService,
      | 'create'
      | 'update'
      | 'remove'
      | 'isImageUrlUnused'
      | 'findListItem'
      | 'contractorUpdate'
    >
  >;
  let storageService: jest.Mocked<
    Pick<StorageService, 'uploadImage' | 'pregenerateThumbnail' | 'deleteFile'>
  >;
  let reportsService: jest.Mocked<Pick<ReportsService, 'scheduleRegeneration'>>;

  beforeEach(async () => {
    const serviceMock = {
      create: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
      isImageUrlUnused: jest.fn(),
      findListItem: jest.fn(),
      contractorUpdate: jest.fn(),
    };
    const storageMock = {
      uploadImage: jest.fn(),
      pregenerateThumbnail: jest.fn(),
      deleteFile: jest.fn(),
    };
    const reportsMock = { scheduleRegeneration: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [DefectsController],
      providers: [
        { provide: DefectsService, useValue: serviceMock },
        { provide: StorageService, useValue: storageMock },
        { provide: ReportsService, useValue: reportsMock },
        {
          provide: AuthService,
          useValue: {
            verifyLinkToken: jest.fn(),
            verifyJobAccess: jest.fn(),
            verifyRoundAccess: jest.fn(),
          },
        },
        { provide: getRepositoryToken(InspectionRound), useValue: {} },
        { provide: getRepositoryToken(Defect), useValue: {} },
        { provide: JwtService, useValue: { verify: jest.fn() } },
      ],
    }).compile();

    controller = module.get<DefectsController>(DefectsController);
    defectsService = module.get(DefectsService);
    storageService = module.get(StorageService);
    reportsService = module.get(ReportsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('uploads the contractor image and forwards its url and size with the link payload', async () => {
    storageService.uploadImage.mockResolvedValue(
      'https://example.com/defects/fixed.jpg',
    );
    defectsService.contractorUpdate.mockResolvedValue({
      round: { roundId: 9 },
    } as never);
    const file = {
      buffer: Buffer.from('img'),
      size: 1234,
    } as Express.Multer.File;

    await controller.contractorUpdate(
      file,
      { defectId: 7, contractorId: 3, note: 'Fixed' },
      { user: { project_id: 12, role: 'contractor' } } as never,
    );

    expect(storageService.uploadImage).toHaveBeenCalledWith(
      file.buffer,
      'defects',
    );
    expect(defectsService.contractorUpdate).toHaveBeenCalledWith({
      defectId: 7,
      contractorId: 3,
      note: 'Fixed',
      linkPayload: { project_id: 12, role: 'contractor' },
      contractorImageUrl: 'https://example.com/defects/fixed.jpg',
      contractorImageFileSize: 1234,
    });
  });

  it('schedules PDF regeneration for the round the updated defect belongs to, once it has been inspected', async () => {
    defectsService.contractorUpdate.mockResolvedValue({
      round: { roundId: 9, inspectedAt: new Date('2026-01-01T00:00:00Z') },
    } as never);

    await controller.contractorUpdate(
      undefined as unknown as Express.Multer.File,
      { defectId: 7, contractorId: 3, note: 'Fixed' },
      { user: { project_id: 12, role: 'contractor' } } as never,
    );

    expect(reportsService.scheduleRegeneration).toHaveBeenCalledWith(9);
  });

  it('does not schedule PDF regeneration when the round has not been confirmed inspected yet', async () => {
    defectsService.contractorUpdate.mockResolvedValue({
      round: { roundId: 9, inspectedAt: null },
    } as never);

    await controller.contractorUpdate(
      undefined as unknown as Express.Multer.File,
      { defectId: 7, contractorId: 3, note: 'Fixed' },
      { user: { project_id: 12, role: 'contractor' } } as never,
    );

    expect(reportsService.scheduleRegeneration).not.toHaveBeenCalled();
  });

  it('does not attach image fields to the update payload when no file is uploaded', async () => {
    defectsService.contractorUpdate.mockResolvedValue({
      round: { roundId: 9 },
    } as never);

    await controller.contractorUpdate(
      undefined as unknown as Express.Multer.File,
      { defectId: 7, contractorId: 3, note: 'Fixed' },
      { user: { project_id: 12, role: 'contractor' } } as never,
    );

    expect(storageService.uploadImage).not.toHaveBeenCalled();
    expect(defectsService.contractorUpdate).toHaveBeenCalledWith({
      defectId: 7,
      contractorId: 3,
      note: 'Fixed',
      linkPayload: { project_id: 12, role: 'contractor' },
    });
  });

  it('uses authenticated request.user.sub as inspectorId on create', async () => {
    defectsService.create.mockResolvedValue({
      defectId: 42,
      round: { roundId: 9, inspectedAt: null },
    } as never);
    defectsService.findListItem.mockResolvedValue({
      defectId: 42,
      roundDefectNumber: 1,
    } as never);

    const res = await controller.create(
      undefined as unknown as Express.Multer.File,
      {
        roundId: 9,
        roomId: 1,
        floorId: 2,
        subCategoryIds: [3],
        severity: 'Minor',
      },
      { user: { sub: 17, role: 'inspector' } } as never,
    );

    expect(defectsService.create).toHaveBeenCalledWith(
      expect.objectContaining({ inspectorId: 17 }),
      'inspector',
      undefined,
    );
    expect(defectsService.findListItem).toHaveBeenCalledWith(42);
    expect(res).toEqual({ defectId: 42, roundDefectNumber: 1 });
  });

  it('returns the full populated list item on PATCH /defects/:id', async () => {
    const fullItem = {
      defectId: 15,
      roundDefectNumber: 4,
      room: { roomId: 1, roomName: 'ห้องนอน 1' },
      subRoom: null,
      floor: { floorId: 2, label: 'ชั้น 2' },
    };
    defectsService.update.mockResolvedValue({
      defectId: 15,
      round: { roundId: 9, inspectedAt: new Date('2026-01-01T00:00:00Z') },
    } as never);
    defectsService.findListItem.mockResolvedValue(fullItem as never);

    const res = await controller.update(
      15,
      undefined as unknown as Express.Multer.File,
      { subRoomId: null, planId: null },
      { user: { sub: 5, role: 'admin' } } as never,
    );

    expect(defectsService.update).toHaveBeenCalledWith(
      15,
      { subRoomId: null, planId: null },
      'admin',
      undefined,
    );
    expect(reportsService.scheduleRegeneration).toHaveBeenCalledWith(9);
    expect(defectsService.findListItem).toHaveBeenCalledWith(15);
    expect(res).toBe(fullItem);
  });

  it('pre-generates a 720px thumbnail fire-and-forget after uploading a defect photo', async () => {
    const file = {
      buffer: Buffer.from('img-bytes'),
      size: 999,
    } as Express.Multer.File;
    storageService.uploadImage.mockResolvedValue(
      'https://project.supabase.co/storage/v1/object/public/hids-uploads/defects/new.webp',
    );
    defectsService.create.mockImplementation(
      async (_dto, _role, uploadImage) => {
        if (uploadImage) await uploadImage();
        return {
          defectId: 50,
          round: { roundId: 9, inspectedAt: null },
        } as never;
      },
    );
    defectsService.findListItem.mockResolvedValue({ defectId: 50 } as never);

    await controller.create(
      file,
      {
        roundId: 9,
        roomId: 1,
        floorId: 2,
        subCategoryIds: [3],
        severity: 'Minor',
      },
      { user: { sub: 17, role: 'inspector' } } as never,
    );

    expect(storageService.pregenerateThumbnail).toHaveBeenCalledWith(
      'https://project.supabase.co/storage/v1/object/public/hids-uploads/defects/new.webp',
      720,
      file.buffer,
    );
  });

  it('deletes the image and thumbnails when removing a defect whose imageUrl is no longer referenced', async () => {
    const imgUrl =
      'https://project.supabase.co/storage/v1/object/public/hids-uploads/defects/orphan.webp';
    defectsService.remove.mockResolvedValue({
      defectId: 88,
      imageUrl: imgUrl,
      round: { roundId: 9, inspectedAt: null },
    } as never);
    defectsService.isImageUrlUnused.mockResolvedValue(true);

    await controller.remove('88', { user: { role: 'inspector' } } as never);

    expect(defectsService.isImageUrlUnused).toHaveBeenCalledWith(imgUrl);
    expect(storageService.deleteFile).toHaveBeenCalledWith(imgUrl);
  });
});
