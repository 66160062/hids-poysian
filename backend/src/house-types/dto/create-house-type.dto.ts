import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';

export class CreateHouseTypeDto {
  @ApiProperty({ description: 'ประเภทบ้าน', example: 'บ้านเดี่ยว' })
  @IsString()
  name!: string;

  @ApiProperty({
    description: 'ประเภทบ้านภาษาอังกฤษ',
    example: 'Detached House',
    required: false,
  })
  @IsOptional()
  @IsString()
  nameEn?: string;

  @ApiProperty({
    description: 'รูปแบบแปลน (FLOORS = ต่อชั้น, UNIT = ห้องชุด)',
    enum: ['FLOORS', 'UNIT'],
    required: false,
  })
  @IsOptional()
  @IsIn(['FLOORS', 'UNIT'])
  planLayout?: 'FLOORS' | 'UNIT';
}
