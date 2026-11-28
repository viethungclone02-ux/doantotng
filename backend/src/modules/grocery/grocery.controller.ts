import { Controller, Get, Post, Body, Query, Req, UseGuards } from '@nestjs/common';
import { GroceryService, CheckoutGroceryDto } from './grocery.service';
import { JwtAuthGuard, AuthenticatedRequest } from '../../common/auth/jwt-auth.guard';

@Controller('grocery')
@UseGuards(JwtAuthGuard)
export class GroceryController {
  constructor(private readonly groceryService: GroceryService) {}

  /**
   * API: GET /api/grocery/compare hoặc /api/grocery/smart-list
   * Lấy danh sách nguyên liệu đi chợ thông minh, trừ tủ lạnh và so sánh giá 3 nơi của đúng User
   */
  @Get('compare')
  async getComparison(
    @Req() req: AuthenticatedRequest,
    @Query('daysAhead') daysAhead: string = '3'
  ) {
    return this.groceryService.getSmartGroceryList(
      req.user.userId,
      parseInt(daysAhead, 10) || 3
    );
  }

  @Get('smart-list')
  async getSmartList(
    @Req() req: AuthenticatedRequest,
    @Query('daysRange') daysRange: string = '3'
  ) {
    return this.groceryService.getSmartGroceryList(
      req.user.userId,
      parseInt(daysRange, 10) || 3
    );
  }

  /**
   * API: POST /api/grocery/checkout
   * Chốt đơn đi chợ 1-Click: Ghi chi tiêu, cập nhật tủ lạnh ảo & lưu đơn giá thực tế
   */
  @Post('checkout')
  async checkout(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CheckoutGroceryDto
  ) {
    return this.groceryService.checkoutGroceryList(req.user.userId, dto);
  }
}
