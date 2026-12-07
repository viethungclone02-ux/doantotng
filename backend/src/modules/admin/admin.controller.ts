import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseIntPipe
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { JwtAuthGuard, AuthenticatedRequest } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';

/**
 * Controller Quản trị viên (Admin Portal)
 * Được bảo vệ chặt chẽ bởi 2 tầng bảo mật:
 * 1. JwtAuthGuard: Xác thực Bearer JWT token
 * 2. RolesGuard + @Roles('Admin'): Chặn 100% tài khoản người dùng bình thường
 */
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  /**
   * Trích xuất địa chỉ IP thực tế của Client (hỗ trợ Reverse Proxy / Vercel / Nginx / Localhost)
   */
  private extractClientIp(req: AuthenticatedRequest): string {
    const xForwardedFor = req.headers?.['x-forwarded-for'];
    let rawIp = '';
    if (typeof xForwardedFor === 'string' && xForwardedFor.trim()) {
      rawIp = xForwardedFor.split(',')[0].trim();
    } else if (Array.isArray(xForwardedFor) && xForwardedFor.length > 0) {
      rawIp = xForwardedFor[0].trim();
    } else if (typeof req.headers?.['x-real-ip'] === 'string') {
      rawIp = req.headers['x-real-ip'].trim();
    } else {
      rawIp = req.ip || req.socket?.remoteAddress || '127.0.0.1';
    }
    if (rawIp.startsWith('::ffff:')) rawIp = rawIp.slice(7);
    if (rawIp === '::1') rawIp = '127.0.0.1';
    return rawIp || '127.0.0.1';
  }

  // 1. TỔNG QUAN HỆ THỐNG & HỒ SƠ QUẢN TRỊ VIÊN
  @Get('profile')
  async getProfile(@Req() req: AuthenticatedRequest) {
    return this.adminService.getProfile(req.user.userId);
  }

  @Put('profile')
  async updateProfile(@Body() body: any, @Req() req: AuthenticatedRequest) {
    return this.adminService.updateProfile(req.user.userId, body, this.extractClientIp(req));
  }

  @Get('system-status')
  async getSystemStatus() {
    return this.adminService.getSystemStatus();
  }

  @Get('overview')
  async getOverview() {
    return this.adminService.getOverview();
  }

  // 2. NGUYÊN LIỆU & DỊ ỨNG
  @Get('allergens')
  async getAllergens() {
    return this.adminService.getAllergens();
  }

  @Get('ingredients')
  async getIngredients(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('allergenId') allergenId?: string,
    @Query('isVegetarian') isVegetarian?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortDir') sortDir?: string
  ) {
    return this.adminService.getIngredientsPaged({
      search,
      category,
      allergenId: allergenId ? parseInt(allergenId, 10) : undefined,
      isVegetarian: isVegetarian !== undefined && isVegetarian !== '' ? isVegetarian === 'true' : undefined,
      page: page ? parseInt(page, 10) : 1,
      pageSize: pageSize ? parseInt(pageSize, 10) : 10,
      sortBy,
      sortDir,
    });
  }

  @Post('ingredients')
  async createIngredient(@Body() body: any, @Req() req: AuthenticatedRequest) {
    return this.adminService.upsertIngredient(body, req.user.userId);
  }

  @Put('ingredients/:id')
  async updateIngredient(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.upsertIngredient({ ...body, ingredientId: id }, req.user.userId);
  }

  @Delete('ingredients/:id')
  async deleteIngredient(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.deleteIngredient(id, req.user.userId);
  }

  // 3. BẢNG GIÁ SIÊU THỊ & DUYỆT GIÁ OCR
  @Get('pricing/matrix')
  async getStorePricesMatrix(
    @Query('search') search?: string,
    @Query('category') category?: string
  ) {
    return this.adminService.getStorePricesMatrix(search, category);
  }

  @Put('pricing')
  async updateStorePrice(
    @Body() body: { ingredientId: number; storeCode: string; newPrice: number },
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.updateStorePrice(body, req.user.userId, this.extractClientIp(req));
  }

  @Post('pricing/bulk-adjust')
  async bulkAdjustStorePrices(
    @Body() body: { storeCode: string; category?: string; percentChange: number },
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.bulkAdjustStorePrices(body, req.user.userId, this.extractClientIp(req));
  }

  @Get('pricing/receipt-queue')
  async getReceiptApprovalQueue() {
    return this.adminService.getReceiptApprovalQueue();
  }

  // 4. QUẢN TRỊ NGƯỜI DÙNG & PHÂN QUYỀN RBAC
  @Get('users')
  async getUsers(
    @Query('search') search?: string,
    @Query('role') role?: string,
    @Query('status') status?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string
  ) {
    return this.adminService.getUsersPaged({
      search,
      role,
      status,
      sortBy,
      sortOrder,
      page: page ? parseInt(page, 10) : 1,
      pageSize: pageSize !== undefined && pageSize !== '' ? parseInt(pageSize, 10) : 10,
    });
  }

  @Post('users/create')
  async createUser(
    @Body() body: {
      fullName: string;
      email: string;
      phoneNumber?: string;
      password?: string;
      role?: 'Admin' | 'User';
    },
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.createUser(body, req.user.userId, this.extractClientIp(req));
  }

  @Patch('users/:id/status')
  async updateUserStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body('status') newStatus: string,
    @Body('reason') reason: string,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.updateUserStatus(id, newStatus, req.user.userId, reason, this.extractClientIp(req));
  }

  @Patch('users/:id/role')
  async updateUserRole(
    @Param('id', ParseIntPipe) id: number,
    @Body('role') newRole: string,
    @Body('reason') reason: string,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.updateUserRole(id, newRole, req.user.userId, reason, this.extractClientIp(req));
  }

  @Post('users/:id/reset-password')
  async resetUserPassword(
    @Param('id', ParseIntPipe) id: number,
    @Body('newPassword') newPassword: string,
    @Body('reason') reason: string,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.resetUserPassword(id, req.user.userId, newPassword, reason, this.extractClientIp(req));
  }

  // 5. NHẬT KÝ KIỂM TOÁN (AUDIT LOGS)
  @Get('audit-logs')
  async getAuditLogs(
    @Query('search') search?: string,
    @Query('entityName') entityName?: string,
    @Query('action') action?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string
  ) {
    return this.adminService.getAuditLogsPaged({
      search,
      entityName,
      action,
      fromDate,
      toDate,
      page: page ? parseInt(page, 10) : 1,
      pageSize: pageSize ? parseInt(pageSize, 10) : 15,
    });
  }

  // 6. QUẢN LÝ KHO MÓN ĂN & CÔNG THỨC (FULL CRUD + AI SOẠN MÓN)
  @Post('recipes')
  async createRecipe(
    @Body() body: any,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.createRecipe(body, req.user.userId, this.extractClientIp(req));
  }

  @Put('recipes/:id')
  async updateRecipe(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.updateRecipe(id, body, req.user.userId, this.extractClientIp(req));
  }

  @Delete('recipes/:id')
  async deleteRecipe(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.deleteRecipe(id, req.user.userId, this.extractClientIp(req));
  }

  @Post('recipes/ai-generate')
  async aiGenerateRecipe(
    @Body() body: { dishName?: string; mealType?: string; isVegetarian?: boolean; cuisine?: string; excludeNames?: string[] }
  ) {
    return this.adminService.aiGenerateRecipe(body);
  }

  @Post('recipes/sync-catalog')
  async syncRecipeCatalog(
    @Body() body: { recipes: any[] },
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.syncRecipeCatalog(body?.recipes || [], req.user.userId, this.extractClientIp(req));
  }

  // 7. QUẢN LÝ NHÃN DỊ ỨNG & QUY TẮC ĐỔI NGUYÊN LIỆU THAY THẾ
  @Post('allergens')
  async upsertAllergen(
    @Body() body: any,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.upsertAllergen(body, req.user.userId);
  }

  @Delete('allergens/:id')
  async deleteAllergen(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.deleteAllergen(id, req.user.userId);
  }

  @Get('allergen-substitutions')
  async getAllergenSubstitutions() {
    return this.adminService.getAllergenSubstitutions();
  }

  @Post('allergen-substitutions')
  async upsertAllergenSubstitution(
    @Body() body: any,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.upsertAllergenSubstitution(body, req.user.userId);
  }

  @Delete('allergen-substitutions/:id')
  async deleteAllergenSubstitution(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.deleteAllergenSubstitution(id, req.user.userId);
  }

  // 8. DUYỆT HÓA ĐƠN OCR & TỪ ĐIỂN VIẾT TẮT SIÊU THỊ
  @Post('pricing/receipt-queue/:id/review')
  async reviewReceiptQueue(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { decision: 'Approved' | 'Rejected'; ingredientId?: number; storeCode?: string; newPrice?: number },
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.reviewReceiptQueue(id, body, req.user.userId);
  }

  @Get('pricing/ocr-dictionary')
  async getOcrDictionary() {
    return this.adminService.getOcrDictionary();
  }

  @Post('pricing/ocr-dictionary')
  async addOcrDictionary(
    @Body() body: any,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.addOcrDictionary(body, req.user.userId);
  }

  @Delete('pricing/ocr-dictionary/:id')
  async deleteOcrDictionary(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.deleteOcrDictionary(id, req.user.userId);
  }

  // 9. GIÁM SÁT & CẤU HÌNH TRỢ LÝ AI
  @Get('ai-governance')
  async getAiGovernanceData() {
    return this.adminService.getAiGovernanceData();
  }

  @Put('ai-governance/config')
  async updateAiConfig(
    @Body() body: any,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.updateAiConfig(body, req.user.userId);
  }

  // 10. TRUNG TÂM THÔNG BÁO & CẤU HÌNH HỆ THỐNG
  @Get('notifications-configs')
  async getNotificationsAndConfigs() {
    return this.adminService.getNotificationsAndConfigs();
  }

  @Post('notifications')
  async createNotification(
    @Body() body: any,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.createNotification(body, req.user.userId, this.extractClientIp(req));
  }

  @Patch('notifications/:id/toggle')
  async toggleNotification(
    @Param('id', ParseIntPipe) id: number,
    @Body('isActive') isActive: boolean,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.toggleNotification(id, isActive, req.user.userId, this.extractClientIp(req));
  }

  @Delete('notifications/:id')
  async deleteNotification(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.deleteNotification(id, req.user.userId, this.extractClientIp(req));
  }

  @Put('system-configs')
  async updateSystemConfig(
    @Body() body: { configKey: string; configValue: string },
    @Req() req: AuthenticatedRequest
  ) {
    return this.adminService.updateSystemConfig(body, req.user.userId, this.extractClientIp(req));
  }
}
