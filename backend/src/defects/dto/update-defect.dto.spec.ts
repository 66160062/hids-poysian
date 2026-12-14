import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateDefectDto } from './update-defect.dto';

describe('UpdateDefectDto nullable FormData transforms', () => {
  it('transforms empty strings and "null" strings to null and passes validation', async () => {
    const dto = plainToInstance(UpdateDefectDto, {
      subRoomId: '',
      planId: 'null',
      planX: '',
      planY: 'null',
      locationZone: '',
    });

    expect(dto.subRoomId).toBeNull();
    expect(dto.planId).toBeNull();
    expect(dto.planX).toBeNull();
    expect(dto.planY).toBeNull();
    expect(dto.locationZone).toBeNull();

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('keeps omitted fields undefined so PATCH leaves existing DB values intact', async () => {
    const dto = plainToInstance(UpdateDefectDto, {
      severity: 'Major',
    });

    expect(dto.subRoomId).toBeUndefined();
    expect(dto.planId).toBeUndefined();
    expect(dto.planX).toBeUndefined();
    expect(dto.planY).toBeUndefined();
    expect(dto.locationZone).toBeUndefined();

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('parses numeric strings cleanly and rejects non-numeric strings', async () => {
    const validDto = plainToInstance(UpdateDefectDto, {
      subRoomId: '5',
      planId: '12',
      planX: '45.5',
      planY: '60.25',
      locationZone: 'ผนังฝั่งระเบียง',
    });

    expect(validDto.subRoomId).toBe(5);
    expect(validDto.planId).toBe(12);
    expect(validDto.planX).toBe(45.5);
    expect(validDto.planY).toBe(60.25);
    expect(validDto.locationZone).toBe('ผนังฝั่งระเบียง');
    expect(await validate(validDto)).toHaveLength(0);

    const invalidDto = plainToInstance(UpdateDefectDto, {
      subRoomId: 'not-a-number',
    });
    const errors = await validate(invalidDto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
