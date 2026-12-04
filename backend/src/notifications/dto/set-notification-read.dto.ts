import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class SetNotificationReadDto {
  @ApiProperty({
    description: 'สถานะการอ่านของการแจ้งเตือน',
    example: true,
  })
  @IsBoolean()
  isRead!: boolean;
}
