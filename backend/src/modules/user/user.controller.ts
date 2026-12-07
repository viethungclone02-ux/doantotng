import { Controller, Get, Post, Put, Body, Query, Req, UseGuards } from '@nestjs/common';
import { UserService } from './user.service';
import { JwtAuthGuard, AuthenticatedRequest } from '../../common/auth/jwt-auth.guard';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('account')
  @UseGuards(JwtAuthGuard)
  async getAccount(@Req() req: AuthenticatedRequest) {
    return this.userService.getAccountInfo(req.user.userId);
  }

  @Put('account')
  @UseGuards(JwtAuthGuard)
  async updateAccount(@Req() req: AuthenticatedRequest, @Body() body: any) {
    return this.userService.updateAccountInfo(req.user.userId, body);
  }

  @Get('profile')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Req() req: AuthenticatedRequest) {
    return this.userService.getProfile(req.user.userId);
  }

  @Post('profile')
  @UseGuards(JwtAuthGuard)
  async updateProfilePost(@Req() req: AuthenticatedRequest, @Body() body: any) {
    return this.userService.updateProfile(req.user.userId, body);
  }

  @Put('profile')
  @UseGuards(JwtAuthGuard)
  async updateProfilePut(@Req() req: AuthenticatedRequest, @Body() body: any) {
    return this.userService.updateProfile(req.user.userId, body);
  }

  /**
   * Lấy danh sách Dị ứng & Khẩu vị chi tiết từ bảng User_Food_Restrictions
   */
  @Get('restrictions')
  @UseGuards(JwtAuthGuard)
  async getUserRestrictions(@Req() req: AuthenticatedRequest) {
    return this.userService.getUserRestrictions(req.user.userId);
  }

  /**
   * Lưu danh sách Dị ứng & Khẩu vị (gồm cả Preset và CustomKeyword người dùng tự gõ)
   */
  @Post('restrictions')
  @UseGuards(JwtAuthGuard)
  async saveUserRestrictions(@Req() req: AuthenticatedRequest, @Body() body: any) {
    const restrictions = Array.isArray(body?.restrictions) ? body.restrictions : (Array.isArray(body) ? body : []);
    return this.userService.saveUserRestrictions(req.user.userId, restrictions);
  }

  /**
   * Master Data chung: Tìm kiếm nguyên liệu trong DB phục vụ Autocomplete
   */
  @Get('ingredients-search')
  async searchIngredients(@Query('q') query?: string) {
    return this.userService.searchIngredients(query || '');
  }

  /**
   * Master Data chung: Lấy danh mục nhóm dị ứng có sẵn trong DB
   */
  @Get('allergens')
  async getAllergenGroups() {
    return this.userService.getAllergenGroups();
  }

  /**
   * Lấy thông báo hệ thống từ Admin & Tham số cấu hình cho Chuông thông báo User
   */
  @Get('notifications')
  async getSystemNotifications() {
    return this.userService.getSystemNotificationsAndConfigs();
  }
}
