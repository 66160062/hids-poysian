import {
  Controller,
  Post,
  Body,
  Get,
  Query,
  ParseIntPipe,
  UseGuards,
  Req,
  Param,
} from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from './auth.service';
import type { StaffTokenPayload } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { CreateShareCodeDto } from './dto/create-share-code.dto';
import { LinkTokenGuard } from './link-token.guard';
import { AuthGuard } from './auth.guard';
import { StaffGuard } from './staff.guard';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('login')
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto.email, loginDto.password);
  }

  // StaffGuard กัน link token ของลูกค้า/ผู้รับเหมาที่เซ็นด้วย secret เดียวกัน
  @Post('renew')
  @UseGuards(AuthGuard, StaffGuard)
  renew(@Req() request: Request & { user: StaffTokenPayload }) {
    return this.authService.renewStaffSession(request.user);
  }

  @Get('generate-link')
  @UseGuards(AuthGuard)
  generateLink(
    @Query('project_id', ParseIntPipe) projectId: number,
    @Query('role') role: string,
  ) {
    return this.authService.generateLinkToken(projectId, role);
  }

  @Post('share-code/:jobId')
  @UseGuards(AuthGuard, StaffGuard)
  async createShareCode(
    @Param('jobId', ParseIntPipe) jobId: number,
    @Body() dto: CreateShareCodeDto,
  ) {
    const code = dto?.rotate
      ? await this.authService.rotateCustomerShareCode(jobId)
      : await this.authService.getOrCreateCustomerShareCode(jobId);
    return { code };
  }

  // public โดยเจตนา: ลิงก์สั้นเทียบเท่าลิงก์ลูกค้าแบบยาวเดิม
  @Get('share/:code')
  resolveShare(@Param('code') code: string) {
    return this.authService.resolveCustomerShareCode(code);
  }

  @Get('verify-link')
  @UseGuards(LinkTokenGuard)
  verifyLink(
    @Req()
    request: Request & {
      user: { project_id: number; role: string; generation?: number };
    },
  ) {
    return {
      valid: true,
      payload: request.user,
    };
  }
}
