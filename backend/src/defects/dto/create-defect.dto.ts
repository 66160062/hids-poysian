import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsNumber,
  IsEnum,
  IsArray,
  MaxLength,
} from 'class-validator';
import { DefectStatus } from '../entities/defect.entity';
import { Transform, Type } from 'class-transformer';

// Multipart FormData ส่งค่าว่าง '' (หรือ 'null') มาตอนผู้ใช้ล้างช่องที่เคยเลือกไว้ (เช่น subRoomId / planId)
// แปลงเป็น null เพื่อให้ ValidationPipe (@IsOptional) ผ่าน และ service ล้างค่าใน DB เป็น NULL ได้จริง
// ส่วน field ที่ไม่ได้ส่งมาเลย (undefined) ยังคงเป็น undefined เพื่อไม่แตะค่าเดิมตอน PATCH
const toNullableNumber = ({ value }: { value: unknown }) => {
  if (value === undefined) return undefined;
  if (value === null || value === '' || value === 'null') return null;
  return Number(value);
};

const toNullableString = ({ value }: { value: unknown }) => {
  if (value === undefined) return undefined;
  if (value === null || value === '' || value === 'null') return null;
  return value;
};

export class CreateDefectDto {
  @ApiProperty({ description: 'รหัสรอบตรวจ', example: 1 })
  @Type(() => Number)
  @IsNumber()
  roundId!: number;

  @ApiProperty({ description: 'รหัสห้องใหญ่', example: 1 })
  @Type(() => Number)
  @IsNumber()
  roomId!: number;

  @ApiProperty({ description: 'รหัสห้องย่อย', example: 1, required: false })
  @Transform(toNullableNumber)
  @IsOptional()
  @IsNumber()
  subRoomId?: number | null;

  @ApiProperty({ description: 'รหัสชั้น', example: 1 })
  @Type(() => Number)
  @IsNumber()
  floorId!: number;

  // ใช้เมื่อเลือก "ชั้นอื่นๆ" แล้วพิมพ์ชื่อชั้นเอง backend จะหาชั้นที่ชื่อตรงกัน (ไม่สนตัวพิมพ์/ช่องว่าง)
  // หรือสร้างแถวใหม่ในตาราง floor แล้วใช้ floorId นั้นแทน floorId ที่ส่งมา
  @ApiProperty({
    description: 'ชื่อชั้นที่ผู้ตรวจพิมพ์เอง (เมื่อเลือกชั้นอื่นๆ)',
    example: 'ชั้นดาดฟ้า',
    required: false,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  @IsString()
  @MaxLength(50)
  customFloorLabel?: string;

  @Transform(({ value }: { value: string | string[] }) => {
    if (Array.isArray(value)) return value.map((v) => Number(v));
    if (typeof value === 'string')
      return value.split(',').map((v) => Number(v.trim()));
    return value;
  })
  @IsArray()
  @IsNumber({}, { each: true })
  subCategoryIds!: number[];

  @ApiProperty({ description: 'รหัสผู้ตรวจ', example: 1, required: false })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  inspectorId?: number;

  @ApiProperty({
    description: 'รายละเอียด',
    example: 'ผนังแตกร้าว',
    required: false,
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'ความรุนแรง', example: 'Minor' })
  @IsString()
  severity!: string;

  @ApiProperty({
    enum: DefectStatus,
    example: DefectStatus.PENDING_REPAIR,
    required: false,
  })
  @IsOptional()
  @IsEnum(DefectStatus)
  status?: DefectStatus;

  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'รูปภาพ defect',
    required: false,
  })
  @IsOptional()
  file?: Express.Multer.File;

  @ApiProperty({ description: 'รหัสแปลนบ้าน', example: 1, required: false })
  @Transform(toNullableNumber)
  @IsOptional()
  @IsNumber()
  planId?: number | null;

  @ApiProperty({
    description: 'พิกัดเปอร์เซ็นต์แกน X (0 - 100)',
    example: 45.5,
    required: false,
  })
  @Transform(toNullableNumber)
  @IsOptional()
  @IsNumber()
  planX?: number | null;

  @ApiProperty({
    description: 'พิกัดเปอร์เซ็นต์แกน Y (0 - 100)',
    example: 60.25,
    required: false,
  })
  @Transform(toNullableNumber)
  @IsOptional()
  @IsNumber()
  planY?: number | null;

  @ApiProperty({
    description: 'โซนห้อง/ตำแหน่งระบุ (เช่น ผนังฝั่งระเบียง)',
    example: 'ผนังฝั่งระเบียง',
    required: false,
  })
  @Transform(toNullableString)
  @IsOptional()
  @IsString()
  locationZone?: string | null;
}
