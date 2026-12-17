import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateSummaryTemplateDto {
  @ApiProperty({ example: 'งานโครงสร้าง' })
  @IsString()
  @IsNotEmpty()
  category!: string;

  @ApiProperty({ example: 'สภาพโดยรวม' })
  @IsString()
  @IsNotEmpty()
  label!: string;

  @ApiProperty({ example: 'Structural Work', required: false })
  @IsOptional()
  @IsString()
  categoryEn?: string;

  @ApiProperty({ example: 'Overall Condition', required: false })
  @IsOptional()
  @IsString()
  labelEn?: string;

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
