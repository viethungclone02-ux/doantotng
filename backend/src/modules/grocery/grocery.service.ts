import { Injectable, BadRequestException, InternalServerErrorException, Logger, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';

export interface PreviewRecipeSelectionDto {
  recipeId?: number;
  servings: number;
  dishName?: string;
  scheduledDate?: string;
  ingredients?: Array<{
    name: string;
    amount: number;
    unit: string;
  }>;
}

export interface PreviewShoppingScheduleDto {
  recipes: PreviewRecipeSelectionDto[];
}

export interface SaveScheduleItemDto {
  ingredientId?: number | null;
  ingredientName: string;
  category: string;
  unit: string;
  neededQuantityG: number;
  inPantryQuantityG: number;
  customQuantityG: number;
  unitPriceVND: number;
  estimatedCostVND: number;
  cheapestStoreCode?: string;
  isChecked: boolean;
}

export interface SaveShoppingScheduleDto {
  scheduleTitle: string;
  startDate: string;
  endDate: string;
  selectedRecipes: any[];
  totalEstimatedCost: number;
  items: SaveScheduleItemDto[];
}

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
export class GroceryService implements OnModuleInit {
  private readonly logger = new Logger(GroceryService.name);
  private schemaEnsured = false;

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit() {
    await this.ensureScheduleSchema(true);
  }

  /**
   * Đảm bảo bảng Shopping_Schedules, Shopping_Schedule_Items và 4 Stored Procedure đã được khởi tạo/cập nhật trên SQL Server
   */
  private async ensureScheduleSchema(forceRefresh = false): Promise<void> {
    if (this.schemaEnsured && !forceRefresh) return;
    try {
      const candidates = [
        path.resolve(process.cwd(), '../database/migrations/20261205_Shopping_Schedules.sql'),
        path.resolve(process.cwd(), 'database/migrations/20261205_Shopping_Schedules.sql'),
      ];
      const sqlFile = candidates.find((p) => fs.existsSync(p));
      if (sqlFile) {
        const rawSql = fs.readFileSync(sqlFile, 'utf8');
        const batches = rawSql
          .split(/^\s*GO\s*$/gim)
          .map((b) =>
            b
              .split(/\r?\n/)
              .filter((line) => !line.trim().startsWith('--'))
              .join('\n')
              .trim()
          )
          .filter(Boolean);
        for (const batch of batches) {
          await this.dataSource.query(batch);
        }
        this.schemaEnsured = true;
      }
    } catch (err: any) {
      this.logger.warn(`Tự động khởi tạo SP Shopping_Schedules: ${err?.message || err}`);
    }
  }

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

  /**
   * 1. POST /grocery/schedules/preview -> sp_Generate_Shopping_List_From_Recipes
   */
  async previewShoppingSchedule(userId: number, dto: PreviewShoppingScheduleDto) {
    if (!dto?.recipes || !Array.isArray(dto.recipes) || dto.recipes.length === 0) {
      throw new BadRequestException('Vui lòng chọn ít nhất 1 món ăn để tổng hợp nguyên liệu.');
    }

    await this.ensureScheduleSchema();

    try {
      const recipesJson = JSON.stringify(dto.recipes);
      const rows = await this.dataSource.query(
        `EXEC sp_Generate_Shopping_List_From_Recipes @UserID = @0, @RecipesJson = @1`,
        [userId, recipesJson]
      );

      const items = (rows || []).map((r: any) => {
        const unit = String(r.Unit || 'g');
        const buyQty = Number(r.SuggestedBuyQuantityG || 0);
        const unitPrice = Number(r.UnitPriceVND || 0);
        const isWeightOrVol = ['g', 'ml', 'gram'].includes(unit.toLowerCase());
        const estimatedCostVND =
          buyQty <= 0
            ? 0
            : Math.round(isWeightOrVol ? (buyQty / 1000) * unitPrice : buyQty * unitPrice);

        return {
          ingredientId: r.IngredientId ?? null,
          ingredientName: r.IngredientName,
          category: r.Category || 'Rau củ',
          unit,
          neededQuantityG: Number(r.NeededQuantityG || 0),
          inPantryQuantityG: Number(r.InPantryQuantityG || 0),
          customQuantityG: buyQty,
          unitPriceVND: unitPrice,
          estimatedCostVND,
          cheapestStoreCode: r.CheapestStoreCode || 'BHX',
          isChecked: buyQty > 0,
        };
      });

      return {
        success: true,
        data: {
          items,
          totalEstimatedCost: items
            .filter((i: any) => i.isChecked)
            .reduce((sum: number, i: any) => sum + Number(i.estimatedCostVND || 0), 0),
        },
      };
    } catch (error: any) {
      throw new InternalServerErrorException(
        `Lỗi khi tổng hợp nguyên liệu đi chợ: ${error?.message || error}`
      );
    }
  }

  /**
   * 2. POST /grocery/schedules -> sp_Save_Shopping_Schedule
   */
  async saveShoppingSchedule(userId: number, dto: SaveShoppingScheduleDto) {
    if (!dto?.items || dto.items.length === 0) {
      throw new BadRequestException('Danh sách nguyên liệu lưu lịch đi chợ không được rỗng.');
    }

    await this.ensureScheduleSchema();

    try {
      const selectedRecipesJson = JSON.stringify(dto.selectedRecipes || []);
      const itemsJson = JSON.stringify(dto.items);

      const rows = await this.dataSource.query(
        `EXEC sp_Save_Shopping_Schedule
          @UserID = @0,
          @ScheduleTitle = @1,
          @StartDate = @2,
          @EndDate = @3,
          @SelectedRecipesJson = @4,
          @TotalEstimatedCost = @5,
          @ItemsJson = @6`,
        [
          userId,
          dto.scheduleTitle || 'Lịch đi chợ SmartMeal',
          dto.startDate,
          dto.endDate || dto.startDate,
          selectedRecipesJson,
          Number(dto.totalEstimatedCost || 0),
          itemsJson,
        ]
      );

      return {
        success: true,
        message: rows?.[0]?.Message || 'Đã lưu lịch đi chợ thành công!',
        data: {
          scheduleId: rows?.[0]?.ScheduleId,
        },
      };
    } catch (error: any) {
      throw new InternalServerErrorException(
        `Lỗi khi lưu lịch đi chợ: ${error?.message || error}`
      );
    }
  }

  /**
   * 3. GET /grocery/schedules -> sp_Get_Shopping_Schedules
   */
  async getShoppingSchedules(
    userId: number,
    params: {
      search?: string;
      status?: string;
      sortBy?: string;
      sortOrder?: 'ASC' | 'DESC';
      page?: number;
      pageSize?: number;
    }
  ) {
    await this.ensureScheduleSchema();

    try {
      const page = Math.max(1, params.page || 1);
      const pageSize = params.pageSize ?? 10;

      const rows = await this.dataSource.query(
        `EXEC sp_Get_Shopping_Schedules
          @UserID = @0,
          @Search = @1,
          @Status = @2,
          @SortBy = @3,
          @SortOrder = @4,
          @Page = @5,
          @PageSize = @6`,
        [
          userId,
          params.search || null,
          params.status || null,
          params.sortBy || 'CreatedAt',
          params.sortOrder || 'DESC',
          page,
          pageSize,
        ]
      );

      const totalRecords = rows?.length > 0 ? Number(rows[0].TotalRecords || rows.length) : 0;
      const effectivePageSize = pageSize <= 0 ? Math.max(1, totalRecords) : pageSize;
      const totalPages = Math.max(1, Math.ceil(totalRecords / effectivePageSize));

      const data = (rows || []).map((r: any) => {
        let selectedRecipes: any[] = [];
        let items: any[] = [];
        try {
          if (r.SelectedRecipesJson) selectedRecipes = JSON.parse(r.SelectedRecipesJson);
        } catch {}
        try {
          if (r.ItemsJson) items = JSON.parse(r.ItemsJson);
        } catch {}

        return {
          scheduleId: r.ScheduleId,
          scheduleTitle: r.ScheduleTitle,
          startDate: r.StartDate,
          endDate: r.EndDate,
          totalEstimatedCost: Number(r.TotalEstimatedCost || 0),
          status: r.Status,
          completedAt: r.CompletedAt,
          createdAt: r.CreatedAt,
          checkedItemsCount: Number(r.CheckedItemsCount || 0),
          selectedRecipes,
          items,
        };
      });

      return {
        success: true,
        data,
        pagination: {
          totalRecords,
          totalPages,
          currentPage: page,
          pageSize: pageSize <= 0 ? 'All' : String(pageSize),
        },
      };
    } catch (error: any) {
      throw new InternalServerErrorException(
        `Lỗi khi tải danh sách lịch đi chợ: ${error?.message || error}`
      );
    }
  }

  /**
   * 4. POST /grocery/schedules/:id/complete -> sp_Complete_Shopping_Schedule
   */
  async completeShoppingSchedule(userId: number, scheduleId: number) {
    await this.ensureScheduleSchema();

    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Complete_Shopping_Schedule @UserID = @0, @ScheduleId = @1`,
        [userId, scheduleId]
      );

      return {
        success: true,
        message:
          rows?.[0]?.Message ||
          'Đã chốt mua xong, tự động nạp Tủ Lạnh Ảo và trừ Ví chợ thành công!',
        data: rows?.[0],
      };
    } catch (error: any) {
      throw new BadRequestException(
        error?.message || 'Không thể hoàn tất lịch đi chợ.'
      );
    }
  }
}
