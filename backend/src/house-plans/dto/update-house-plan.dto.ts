import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateHousePlanDto {
  @ApiProperty({
    description: 'ชื่อแปลน (ไม่ใช้เมื่อระบุ floorId)',
    example: 'แปลนชั้น 1',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiProperty({
    description: 'ชื่อแปลนภาษาอังกฤษ (optional)',
    example: 'Floor 1 Plan',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  nameEn?: string | null;

  @ApiProperty({
    description: 'ย้ายแปลนไปชั้นนี้ (ชื่อแปลนจะถูกตั้งตามชั้น)',
    example: 2,
    required: false,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  floorId?: number;

  @ApiProperty({
    description: 'ชนิดแปลน (MAIN | EXTENSION) — เปลี่ยนแล้วชื่อแปลนถูกตั้งใหม่',
    enum: ['MAIN', 'EXTENSION'],
    required: false,
  })
  @IsOptional()
  @IsIn(['MAIN', 'EXTENSION'])
  section?: 'MAIN' | 'EXTENSION';

  @ApiProperty({
    description: 'ชื่อส่วนต่อเติม (จำเป็นเมื่อ section = EXTENSION)',
    example: 'ส่วนต่อเติมหลังบ้าน',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  sectionLabel?: string | null;
}
