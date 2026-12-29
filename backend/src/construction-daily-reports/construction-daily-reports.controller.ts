import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseInterceptors,
  UploadedFiles,
  UseGuards,
  Req,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { ApiOperation, ApiTags, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { IMAGE_UPLOAD_OPTIONS } from 'src/common/uploads/image-upload.options';
import { Request } from 'express';
import { ConstructionDailyReportsService } from './construction-daily-reports.service';
import { AuthGuard } from 'src/auth/auth.guard';
import { RoundAccessGuard } from 'src/auth/round-access.guard';

@ApiTags('construction-daily-reports')
@Controller('construction-daily-reports')
export class ConstructionDailyReportsController {
  constructor(private readonly service: ConstructionDailyReportsService) {}

  @Post()
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary:
      'สร้างรายงานก่อสร้างประจำวัน (บันทึกทุกตารางใน Transaction พร้อมรูปภาพ)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        payload: {
          type: 'string',
          description: 'JSON string ของ CreateConstructionDailyReportDto',
        },
        panoramaFile: { type: 'string', format: 'binary' },
        photos: { type: 'array', items: { type: 'string', format: 'binary' } },
        photoWorkDetailNames: { type: 'array', items: { type: 'string' } },
      },
    },
  })
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'panoramaFile', maxCount: 1 },
        { name: 'photos', maxCount: 20 },
      ],
      IMAGE_UPLOAD_OPTIONS,
    ),
  )
  create(
    @Body('payload') payloadStr: string,
    @Body('photoWorkDetailNames') photoWorkDetailNames: string | string[],
    @UploadedFiles()
    files: {
      panoramaFile?: Express.Multer.File[];
      photos?: Express.Multer.File[];
    },
    @Req() req: Request & { user?: { sub: number } },
  ) {
    const userId = req.user?.sub;
    return this.service.create(payloadStr, photoWorkDetailNames, files, userId);
  }

  @Get('round/:roundId/previous-work-items')
  @ApiOperation({
    summary:
      'ดึงรายละเอียดงานจากรอบก่อนหน้าที่ยังไม่ถึง 100% (สำหรับ carry forward)',
  })
  findPreviousRoundWorkItems(@Param('roundId') roundId: string) {
    return this.service.findPreviousRoundWorkItems(+roundId);
  }

  @Get('round/:roundId/previous-crew')
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary:
      'ดึงช่วงเวลาทำงาน สภาพอากาศ บุคลากร/คนงาน และเครื่องจักรจากรายงานรอบก่อน (null ถ้าไม่มี)',
  })
  findPreviousRoundCrew(@Param('roundId') roundId: string) {
    return this.service.findPreviousRoundCrew(+roundId);
  }

  @Get('round/:roundId')
  @UseGuards(RoundAccessGuard)
  @ApiOperation({ summary: 'ดึงรายงานก่อสร้างล่าสุดตาม roundId' })
  findByRound(@Param('roundId') roundId: string) {
    return this.service.findByRound(+roundId);
  }
}
