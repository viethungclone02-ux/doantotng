import { Controller, Get, Post, Body, Query, Req, UseGuards, Param, ParseIntPipe } from '@nestjs/common';
import { PantryService, UpsertPantryItemDto, SyncReceiptDto } from './pantry.service';
import { JwtAuthGuard, AuthenticatedRequest } from '../../common/auth/jwt-auth.guard';

@Controller('pantry')
@UseGuards(JwtAuthGuard)
export class PantryController {
  constructor(private readonly pantryService: PantryService) { }

  /**
   * API: GET /api/pantry
   * Lấy danh sách thực phẩm trong Tủ Lạnh Ảo của đúng User đang đăng nhập
   */
  @Get()
  async getPantry(
    @Req() req: AuthenticatedRequest,
    @Query('compartment') compartment?: string
  ) {
    return this.pantryService.getPantryItems(req.user.userId, compartment);
  }

  /**
   * API: POST /api/pantry
   * Thêm hoặc bổ sung số lượng thực phẩm vào tủ lạnh của User
   */
  @Post()
  async upsertItem(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpsertPantryItemDto
  ) {
    return this.pantryService.upsertPantryItem(req.user.userId, dto);
  }

  /**
   * API: POST /api/pantry/:id/transfer
   * Chuyển ngăn lưu trữ (VD: từ Ngăn Mát lên Ngăn Đông Đá) và gia hạn ngày bảo quản
   */
  @Post(':id/transfer')
  async transferCompartment(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) pantryItemId: number,
    @Body() body: { targetCompartment?: 'CoolChiller' | 'Freezer' | 'DryPantry'; extendDays?: number }
  ) {
    return this.pantryService.transferCompartment(
      req.user.userId,
      pantryItemId,
      body.targetCompartment || 'Freezer',
      body.extendDays || 14
    );
  }

  /**
   * API: POST /api/pantry/cook-meal
   * Người dùng bấm "Tôi đã nấu bữa này" -> Khấu trừ tự động qua SP có Transaction
   */
  @Post('cook-meal')
  async cookMeal(
    @Req() req: AuthenticatedRequest,
    @Body('planItemId') planItemId: number
  ) {
    return this.pantryService.deductPantryForCookedMeal(req.user.userId, planItemId);
  }

  /**
   * API: POST /api/pantry/sync-receipt
   * Đồng bộ hóa đơn quét OCR AI vào tủ lạnh của User
   */
  @Post('sync-receipt')
  async syncReceipt(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SyncReceiptDto
  ) {
    return this.pantryService.syncReceipt(req.user.userId, dto);
  }
}
