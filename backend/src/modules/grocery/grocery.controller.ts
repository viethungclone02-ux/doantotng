import { Controller, Get, Post, Body, Query, Param, ParseIntPipe, Req, UseGuards } from '@nestjs/common';
import {
  GroceryService,
  CheckoutGroceryDto,
  PreviewShoppingScheduleDto,
  SaveShoppingScheduleDto,
  UpsertMarketPriceDto,
} from './grocery.service';
import { JwtAuthGuard, AuthenticatedRequest } from '../../common/auth/jwt-auth.guard';

@Controller('grocery')
@UseGuards(JwtAuthGuard)
export class GroceryController {
  constructor(private readonly groceryService: GroceryService) {}

  /**
   * API: GET /api/grocery/market-prices
   * Bảng Giá Tham Khảo Thị Trường (3 nơi chính + các siêu thị/cửa hàng khác mà User quét OCR / tự cập nhật)
   */
  @Get('market-prices')
  async getMarketPrices(
    @Query('search') search?: string,
    @Query('category') category?: string
  ) {
    return this.groceryService.getMarketPrices(search, category);
  }

  /**
   * API: POST /api/grocery/market-prices
   * Cho phép User cập nhật giá thực tế vừa mua tại bất kỳ siêu thị / chợ / cửa hàng nào
   */
  @Post('market-prices')
  async upsertMarketPrice(@Body() dto: UpsertMarketPriceDto) {
    return this.groceryService.upsertMarketPrice(dto);
  }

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

  /**
   * API 1: POST /api/grocery/schedules/preview
   * Tổng hợp nguyên liệu từ danh sách món + khẩu phần và đối chiếu Tủ Lạnh Ảo của đúng User
   */
  @Post('schedules/preview')
  async previewShoppingSchedule(
    @Req() req: AuthenticatedRequest,
    @Body() dto: PreviewShoppingScheduleDto
  ) {
    return this.groceryService.previewShoppingSchedule(req.user.userId, dto);
  }

  /**
   * API 2: POST /api/grocery/schedules
   * Lưu lịch đi chợ mới kèm danh sách nguyên liệu đã tùy chỉnh
   */
  @Post('schedules')
  async saveShoppingSchedule(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SaveShoppingScheduleDto
  ) {
    return this.groceryService.saveShoppingSchedule(req.user.userId, dto);
  }

  /**
   * API 3: GET /api/grocery/schedules
   * Lấy lịch sử lịch đi chợ của đúng User (Tìm kiếm, Lọc, Sắp xếp, Phân trang)
   */
  @Get('schedules')
  async getShoppingSchedules(
    @Req() req: AuthenticatedRequest,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: 'ASC' | 'DESC',
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string
  ) {
    const parsedPageSize =
      pageSize === 'All' || pageSize === '0' ? 0 : parseInt(pageSize || '10', 10) || 10;
    return this.groceryService.getShoppingSchedules(req.user.userId, {
      search,
      status,
      sortBy,
      sortOrder,
      page: parseInt(page || '1', 10) || 1,
      pageSize: parsedPageSize,
    });
  }

  /**
   * API 4: POST /api/grocery/schedules/:id/complete
   * Chốt "Đã mua xong": Đổi trạng thái COMPLETED, nạp vào Tủ Lạnh Ảo & trừ Ví chợ
   */
  @Post('schedules/:id/complete')
  async completeShoppingSchedule(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) scheduleId: number
  ) {
    return this.groceryService.completeShoppingSchedule(req.user.userId, scheduleId);
  }
}
