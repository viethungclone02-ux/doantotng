import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class MealPlansService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Lấy lịch thực đơn tuần kèm thông tin dinh dưỡng, ngày rằm ăn chay, và trạng thái đã nấu
   * Gọi Stored Procedure: sp_Get_Weekly_Meal_Plan
   */
  async getWeeklyPlan(userId: number, weekStartDate?: string) {
    try {
      const items = await this.dataSource.query(
        `EXEC sp_Get_Weekly_Meal_Plan @UserId = @0, @WeekStartDate = @1`,
        [userId, weekStartDate || null]
      );

      // Thống kê tổng hợp dinh dưỡng và ngân sách
      const totalCalories = items.reduce((sum: number, item: any) => sum + (item.TotalCalories || 0), 0);
      const totalProtein = items.reduce((sum: number, item: any) => sum + Number(item.TotalProteinG || 0), 0);
      const totalCost = items.reduce((sum: number, item: any) => sum + Number(item.EstimatedCostVND || 0), 0);
      const cookedCount = items.filter((item: any) => item.IsCookedAndEaten).length;

      return {
        success: true,
        data: {
          items,
          summary: {
            totalMeals: items.length,
            cookedMeals: cookedCount,
            totalCalories,
            totalProteinG: Math.round(totalProtein),
            totalCostVND: totalCost,
          },
        },
      };
    } catch (error) {
      throw new InternalServerErrorException(
        `Lỗi khi lấy thực đơn tuần: ${error.message}`
      );
    }
  }
}
