import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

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
}
