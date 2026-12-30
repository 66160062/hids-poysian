import {
  Body,
  Controller,
  Delete,
  FileTypeValidator,
  Get,
  MaxFileSizeValidator,
  Param,
  ParseFilePipe,
  ParseIntPipe,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IMAGE_UPLOAD_OPTIONS } from 'src/common/uploads/image-upload.options';
import { AuthGuard } from 'src/auth/auth.guard';
import { SuperAdminGuard } from 'src/auth/super-admin.guard';
import { BranchesService } from './branches.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';

const logoFilePipe = new ParseFilePipe({
  fileIsRequired: false,
  validators: [
    new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }), // 5MB
    new FileTypeValidator({ fileType: /(jpg|jpeg|png|webp)$/ }),
  ],
});

@Controller('branches')
@UseGuards(AuthGuard)
export class BranchesController {
  constructor(private readonly branches: BranchesService) {}

  @Get()
  findAll() {
    return this.branches.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.branches.findOne(id);
  }

  @Post()
  @UseGuards(SuperAdminGuard)
  @UseInterceptors(FileInterceptor('logo', IMAGE_UPLOAD_OPTIONS))
  create(
    @Body() dto: CreateBranchDto,
    @UploadedFile(logoFilePipe) logo?: Express.Multer.File,
  ) {
    return this.branches.create(dto, logo);
  }

  @Patch(':id')
  @UseGuards(SuperAdminGuard)
  @UseInterceptors(FileInterceptor('logo', IMAGE_UPLOAD_OPTIONS))
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBranchDto,
    @UploadedFile(logoFilePipe) logo?: Express.Multer.File,
  ) {
    return this.branches.update(id, dto, logo);
  }

  @Delete(':id')
  @UseGuards(SuperAdminGuard)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.branches.remove(id);
  }
}
