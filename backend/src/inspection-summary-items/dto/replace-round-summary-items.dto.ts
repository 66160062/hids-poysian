import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class RoundSummaryItemDto {
  @ApiProperty({ example: 1 })
  @IsNumber()
  templateId!: number;

  @ApiProperty({ example: 1, required: false })
  @IsOptional()
  @IsNumber()
  optionId?: number;

  @ApiProperty({ example: 'ขนาดเมนเบรคเกอร์', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  customGroup?: string;

  @ApiProperty({ example: '63 แอมป์', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  customValue?: string;

  @ApiProperty({ example: 'หมายเหตุเพิ่มเติม', required: false })
  @IsOptional()
  @IsString()
  detailValue?: string;
}

export class ReplaceRoundSummaryItemsDto {
  @ApiProperty({ type: [RoundSummaryItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RoundSummaryItemDto)
  items!: RoundSummaryItemDto[];
}
