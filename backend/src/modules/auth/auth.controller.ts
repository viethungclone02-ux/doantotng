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

  /**
   * API Yêu cầu gửi mã OTP Quên mật khẩu qua Gmail
   * POST /auth/forgot-password
   */
  @Post('forgot-password')
  async forgotPassword(@Body('email') email: string) {
    return this.authService.forgotPassword(email);
  }

  /**
   * API Xác thực mã OTP 6 số
   * POST /auth/verify-otp
   */
  @Post('verify-otp')
  async verifyOtp(@Body() body: { email: string; otp: string }) {
    return this.authService.verifyOtp(body.email, body.otp);
  }

  /**
   * API Đặt lại mật khẩu mới bằng OTP
   * POST /auth/reset-password
   */
  @Post('reset-password')
  async resetPassword(@Body() body: { email: string; otp: string; newPassword: string }) {
    return this.authService.resetPasswordWithOtp(body.email, body.otp, body.newPassword);
  }
}
