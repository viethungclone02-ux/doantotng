import { Controller, Post, Body, Req, Ip, Get, Query } from '@nestjs/common';
import { AuthService, RegisterDto, LoginDto } from './auth.service';
import { Request } from 'express';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * API Đăng Ký Tài Khoản Mới
   * POST /auth/register
   */
  @Post('register')
  async register(@Body() body: RegisterDto, @Ip() ip: string, @Req() req: Request) {
    const clientIp = (req.headers['x-forwarded-for'] as string) || ip || '127.0.0.1';
    return this.authService.register(body, clientIp);
  }

  /**
   * API Đăng Nhập Hệ Thống
   * POST /auth/login
   */
  @Post('login')
  async login(@Body() body: LoginDto, @Ip() ip: string, @Req() req: Request) {
    const clientIp = (req.headers['x-forwarded-for'] as string) || ip || '127.0.0.1';
    return this.authService.login(body, clientIp);
  }
}
