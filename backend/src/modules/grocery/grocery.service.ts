import { Injectable, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { DataSource } from 'typeorm';

export interface CheckoutItemDto {
  ingredientId: number;
  ingredientName?: string;
  quantity: number;
  unit: string;
  actualPrice?: number;
  storeCode?: string;
  compartment?: 'CoolChiller' | 'Freezer' | 'DryPantry';
  expiryDays?: number;
}

export interface CheckoutGroceryDto {
  totalAmount: number;
  storeCode?: string;
  notes?: string;
  items: CheckoutItemDto[];
}

@Injectable()
export class GroceryService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * API: Lấy danh sách nguyên liệu đi chợ thông minh, tự động khấu trừ tủ lạnh & so sánh giá 3 nơi
   * Gọi Stored Procedure: sp_Get_Smart_Grocery_List
   */
  async getSmartGroceryList(userId: number, daysRange: number = 3) {
    try {
      const items = await this.dataSource.query(
        `EXEC sp_Get_Smart_Grocery_List @UserId = @0, @DaysRange = @1`,
        [userId, daysRange]
      );

      // Thống kê khấu trừ thực tế từ dữ liệu SQL Server
      const totalRequiredItems = items.length;
      const deductedFromPantryCount = items.filter((item: any) => Number(item.InPantry) > 0).length;
      const needToBuyCount = items.filter((item: any) => Number(item.ToBuyAmount) > 0).length;

      // Tính tổng chi phí cho 3 phương án mua sắm động 100%
      const needToBuyItems = items.filter((item: any) => Number(item.ToBuyAmount) > 0);

      const totalCostPA1 = needToBuyItems.reduce(
        (sum: number, it: any) => sum + Number(it.CheapestCost || 0),
        0
      );
      const totalCostBHX = needToBuyItems.reduce(
        (sum: number, it: any) => sum + Number(it.CostBHX || 0),
        0
      );
      const totalCostWinMart = needToBuyItems.reduce(
        (sum: number, it: any) => sum + Number(it.CostWinMart || 0),
        0
      );
      const totalCostCho = needToBuyItems.reduce(
        (sum: number, it: any) => sum + Number(it.CostCho || 0),
        0
      );

      // Phân nhóm theo nơi bán rẻ nhất cho PA 1
      const bhxItems = needToBuyItems.filter((i: any) => i.CheapestStoreCode === 'BHX');
      const choItems = needToBuyItems.filter((i: any) => i.CheapestStoreCode === 'CHO');
      const winMartItems = needToBuyItems.filter((i: any) => i.CheapestStoreCode === 'WIN');

      return {
        success: true,
        data: {
          items,
          summary: {
            totalRequiredItems,
            deductedFromPantryCount,
            needToBuyCount,
            daysRange,
            totalCostPA1,
            totalCostBHX,
            totalCostWinMart,
            totalCostCho,
            savingsComparedToSingleStore: Math.max(0, Math.min(totalCostBHX, totalCostWinMart) - totalCostPA1),
          },
          groupedByCheapestStore: {
            bachHoaXanh: {
              storeCode: 'BHX',
              storeName: 'Bách Hóa Xanh (Thịt cá tươi & Trứng giá rẻ nhất)',
              items: bhxItems,
              groupTotalCost: bhxItems.reduce((s: number, i: any) => s + Number(i.CostBHX || 0), 0),
            },
            choDanSinh: {
              storeCode: 'CHO',
              storeName: 'Chợ Dân Sinh (Rau củ tươi & Đồ chay rẻ hơn 30%)',
              items: choItems,
              groupTotalCost: choItems.reduce((s: number, i: any) => s + Number(i.CostCho || 0), 0),
            },
            winMart: {
              storeCode: 'WIN',
              storeName: 'WinMart+ (Đồ khô, Ngũ cốc & Gia vị tiện lợi)',
              items: winMartItems,
              groupTotalCost: winMartItems.reduce((s: number, i: any) => s + Number(i.CostWinMart || 0), 0),
            },
          },
        },
      };
    } catch (error) {
      throw new InternalServerErrorException(
        `Lỗi khi lấy danh sách đi chợ thông minh: ${error.message}`
      );
    }
  }

  /**
   * API: Chốt đơn đi chợ 1-Click (Transaction đồng bộ 3 tầng)
   * Gọi Stored Procedure: sp_Checkout_Grocery_List
   */
  async checkoutGroceryList(userId: number, dto: CheckoutGroceryDto) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Danh sách món cần chốt không được để trống!');
    }

    try {
      const itemsJson = JSON.stringify(dto.items);

      const result = await this.dataSource.query(
        `EXEC sp_Checkout_Grocery_List 
          @UserId = @0, 
          @TotalAmount = @1, 
          @StoreCode = @2, 
          @Notes = @3, 
          @PurchasedItemsJson = @4`,
        [
          userId,
          dto.totalAmount || 0,
          dto.storeCode || null,
          dto.notes || 'Chốt đơn đi chợ thông minh SmartMeal',
          itemsJson,
        ]
      );

      return {
        success: true,
        message: result[0]?.Message || 'Đã chốt đơn và đối soát ngân sách thành công!',
        data: result[0],
      };
    } catch (error) {
      throw new InternalServerErrorException(
        `Lỗi khi chốt đơn đi chợ: ${error.message}`
      );
    }
  }
}
