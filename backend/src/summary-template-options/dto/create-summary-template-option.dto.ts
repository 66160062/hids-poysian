import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateSummaryTemplateOptionDto {
  @ApiProperty({ example: 1 })
  @IsNumber()
  templateId!: number;

  @ApiProperty({ example: 'ผนังก่ออิฐฉาบปูน' })
  @IsString()
  @IsNotEmpty()
  value!: string;

  @ApiProperty({ example: 'รูปแบบโครงสร้าง', required: false })
  @IsOptional()
  @IsString()
  group?: string;

  @ApiProperty({ example: 'checkbox', required: false })
  @IsOptional()
  @IsIn(['radio', 'checkbox'])
  type?: 'radio' | 'checkbox';

  @ApiProperty({ example: 'Brick wall with plaster', required: false })
  @IsOptional()
  @IsString()
  valueEn?: string;

  @ApiProperty({ example: 'Structure Type', required: false })
  @IsOptional()
  @IsString()
  groupEn?: string;

  @ApiProperty({ example: true, required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ example: 1, required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
