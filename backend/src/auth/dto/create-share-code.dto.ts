import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class CreateShareCodeDto {
  @ApiPropertyOptional({
    description: 'สร้างรหัสลิงก์ใหม่แทนรหัสเดิม (ยกเลิกลิงก์เก่า)',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  rotate?: boolean;
}
