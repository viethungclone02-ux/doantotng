import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { MealPlansService } from './meal-plans.service';
import { JwtAuthGuard, AuthenticatedRequest } from '../../common/auth/jwt-auth.guard';

@Controller('meal-plans')
@UseGuards(JwtAuthGuard)
export class MealPlansController {
  constructor(private readonly mealPlansService: MealPlansService) { }

  /**
   * API: GET /api/meal-plans/weekly
   * Lấy lịch thực đơn 7 ngày của đúng User đang đăng nhập
   */
  @Get('weekly')
  async getWeeklyPlan(
    @Req() req: AuthenticatedRequest,
    @Query('weekStartDate') weekStartDate?: string
  ) {
    return this.mealPlansService.getWeeklyPlan(req.user.userId, weekStartDate);
  }
}
