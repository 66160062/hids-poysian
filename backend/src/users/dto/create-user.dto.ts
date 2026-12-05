import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  Allow,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty({
    description: 'ชื่อ-นามสกุล',
    example: 'Triphop Tropphai',
  })
  @IsNotEmpty()
  fullName!: string;

  @ApiProperty({
    description: 'ไอดีทีม',
    example: '101',
  })
  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  teamId?: number;

  @ApiProperty({
    description: 'ไอดีสาขา',
    example: 1,
    required: false,
  })
  @Type(() => Number)
  @IsOptional()
  @IsNumber()
  branchId?: number;

  @ApiProperty({
    description: 'เบอร์โทร',
    example: '0987654321',
  })
  @Allow()
  phoneNumber!: string;

  @ApiProperty({
    description: 'อีเมล',
    example: 'triphop@gmail.com',
  })
  @Allow()
  // เก็บเป็นตัวเล็กไม่มีช่องว่าง ให้ตรงกับการค้นหาตอน login (AuthService.validateUser)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email!: string;

  @ApiProperty({
    description: 'ไลน์ไอดี',
    example: 'Triphop007X',
  })
  @IsString()
  @IsOptional()
  lineId?: string;

  @ApiProperty({
    description: 'รหัสผ่าน',
    example: '123456789',
  })
  @MaxLength(100)
  password!: string;

  @ApiProperty({
    description: 'ตำแหน่ง',
    example: 'inspector',
  })
  @Allow()
  role!: string;

  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'ลิงก์รูปภาพผู้ใช้',
    required: false,
  })
  @IsString()
  @IsOptional()
  imageUrl?: string;
}
