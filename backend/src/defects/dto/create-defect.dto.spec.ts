import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateDefectDto } from './create-defect.dto';
import { DefectStatus } from '../entities/defect.entity';

describe('CreateDefectDto status validation', () => {
  const basePayload = {
    roundId: '1',
    roomId: '2',
    floorId: '3',
    subCategoryIds: '4,5',
    severity: 'Minor',
  };

  it('accepts omitted status so POST /defects can default to pending_repair', async () => {
    const dto = plainToInstance(CreateDefectDto, basePayload);

    expect(dto.status).toBeUndefined();
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it.each([
    DefectStatus.PENDING_REPAIR,
    DefectStatus.VERIFIED,
    DefectStatus.REJECTED,
    DefectStatus.REPAIRED,
  ])('accepts valid DefectStatus value "%s"', async (status) => {
    const dto = plainToInstance(CreateDefectDto, {
      ...basePayload,
      status,
    });

    expect(dto.status).toBe(status);
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it.each(['passed', 'failed', '', 'invalid_status'])(
    'rejects invalid status value "%s"',
    async (invalidStatus) => {
      const dto = plainToInstance(CreateDefectDto, {
        ...basePayload,
        status: invalidStatus,
      });

      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'status')).toBe(true);
    },
  );
});
