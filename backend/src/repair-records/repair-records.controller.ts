import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseInterceptors,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from 'src/auth/auth.guard';
import { AdminGuard } from 'src/auth/admin.guard';
import { RepairRecordsService } from './repair-records.service';
import { CreateRepairRecordDto } from './dto/create-repair-record.dto';
import { UpdateRepairRecordDto } from './dto/update-repair-record.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { IMAGE_UPLOAD_OPTIONS } from 'src/common/uploads/image-upload.options';
import {
  ApiConsumes,
  ApiOperation,
  ApiTags,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { StorageService } from 'src/storage/storage.service';

@ApiTags('Repair Records') // จัดกลุ่มใน Swagger
@ApiBearerAuth()
@UseGuards(AuthGuard, AdminGuard)
@Controller('repair-records')
export class RepairRecordsController {
  constructor(
    private readonly repairRecordsService: RepairRecordsService,
    private readonly storageService: StorageService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'บันทึกการซ่อมใหม่' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image', IMAGE_UPLOAD_OPTIONS))
  async create(
    @UploadedFile() file: Express.Multer.File,
    @Body() createRepairRecordDto: CreateRepairRecordDto,
  ) {
    // ส่งข้อมูลเข้า Service พร้อมจัดการ Path รูปภาพและขนาดไฟล์
    return this.repairRecordsService.create({
      ...createRepairRecordDto,
      imageUrl: file
        ? await this.storageService.uploadImage(file.buffer, 'repair_records')
        : '/uploads/repair_records/default.jpg',
      fileSize: file ? file.size : 0,
    });
  }

  @Get()
  @ApiOperation({ summary: 'ดูรายการบันทึกการซ่อมทั้งหมด' })
  findAll() {
    return this.repairRecordsService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'ดูรายละเอียดการซ่อมรายรายการ' })
  findOne(@Param('id') id: string) {
    return this.repairRecordsService.findOne(+id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'อัปเดตบันทึกการซ่อม' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('image', IMAGE_UPLOAD_OPTIONS))
  async update(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() updateRepairRecordDto: UpdateRepairRecordDto,
  ) {
    return this.repairRecordsService.update(+id, {
      ...updateRepairRecordDto,
      imageUrl: file
        ? await this.storageService.uploadImage(file.buffer, 'repair_records')
        : undefined,
      fileSize: file ? file.size : undefined,
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'ลบบันทึกการซ่อม (Soft Delete)' })
  remove(@Param('id') id: string) {
    return this.repairRecordsService.remove(+id);
  }
}
