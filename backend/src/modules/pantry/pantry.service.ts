import { Injectable, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { DataSource } from 'typeorm';

export interface UpsertPantryItemDto {
  ingredientId: number;
  compartment: 'CoolChiller' | 'Freezer' | 'DryPantry';
  quantity: number;
  unit: string;
  expiryDays?: number;
}

export interface ScannedFoodItemDto {
  cleanName: string;
  rawName?: string;
  category: 'FOOD';
  subCategory?: string;
  compartment?: 'CoolChiller' | 'Freezer' | 'DryPantry';
  quantity: number;
  unit: string;
  price: number;
  estimatedExpiryDays: number;
}

export interface ScannedHouseholdItemDto {
  cleanName: string;
  rawName?: string;
  category: 'HOUSEHOLD';
  subCategory?: string;
  quantity?: number;
  unit?: string;
  price: number;
}

export interface SyncReceiptDto {
  userId?: number;
  storeName: string;
  receiptCode?: string;
  transactionTitle?: string;
  transactionDate?: string;
  totalBillAmount: number;
  foodTotalAmount: number;
  householdTotalAmount: number;
  foodItems: ScannedFoodItemDto[];
  householdItems: ScannedHouseholdItemDto[];
}

@Injectable()
export class PantryService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Truy vấn danh sách nguyên liệu trong Tủ Lạnh Ảo
   * Gọi Stored Procedure: sp_Get_Pantry_Items
   */
  async getPantryItems(userId: number, compartment?: string) {
    try {
      const result = await this.dataSource.query(
        `EXEC sp_Get_Pantry_Items @UserId = @0, @Compartment = @1`,
        [userId, compartment || null]
      );

      // Phân loại thành 3 ngăn cho giao diện VirtualPantry
      const chiller = result.filter((item: any) => item.Compartment === 'CoolChiller');
      const freezer = result.filter((item: any) => item.Compartment === 'Freezer');
      const dryPantry = result.filter((item: any) => item.Compartment === 'DryPantry');

      // Thống kê thực phẩm sắp hết hạn trong 48h (Urgent)
      const expiringSoon = result.filter((item: any) => item.DaysRemaining <= 2);

      return {
        success: true,
        data: {
          all: result,
          compartments: {
            chiller,
            freezer,
            dryPantry,
          },
          summary: {
            totalItems: result.length,
            expiringSoonCount: expiringSoon.length,
            expiringSoonItems: expiringSoon,
          },
        },
      };
    } catch (error) {
      throw new InternalServerErrorException(
        `Lỗi khi lấy danh sách tủ lạnh ảo: ${error.message}`
      );
    }
  }

  /**
   * Thêm mới hoặc bổ sung số lượng thực phẩm vào tủ lạnh
   * Gọi Stored Procedure: sp_Upsert_Pantry_Item
   */
  async upsertPantryItem(userId: number, dto: UpsertPantryItemDto) {
    try {
      const result = await this.dataSource.query(
        `EXEC sp_Upsert_Pantry_Item 
          @UserId = @0, 
          @IngredientId = @1, 
          @Compartment = @2, 
          @Quantity = @3, 
          @Unit = @4, 
          @ExpiryDays = @5`,
        [
          userId,
          dto.ingredientId,
          dto.compartment,
          dto.quantity,
          dto.unit,
          dto.expiryDays || 3,
        ]
      );

      return {
        success: true,
        data: result[0],
      };
    } catch (error) {
      throw new BadRequestException(
        `Không thể thêm thực phẩm vào tủ lạnh: ${error.message}`
      );
    }
  }

  /**
   * Chuyển ngăn lưu trữ và gia hạn số ngày bảo quản (VD: Ngăn Mát -> Ngăn Đông)
   * Gọi Stored Procedure: sp_Transfer_Pantry_Compartment
   */
  async transferCompartment(
    userId: number,
    pantryItemId: number,
    targetCompartment: 'CoolChiller' | 'Freezer' | 'DryPantry' = 'Freezer',
    extendDays: number = 14
  ) {
    try {
      const result = await this.dataSource.query(
        `EXEC sp_Transfer_Pantry_Compartment 
          @UserId = @0, 
          @PantryItemId = @1, 
          @TargetCompartment = @2, 
          @ExtendDays = @3`,
        [userId, pantryItemId, targetCompartment, extendDays]
      );

      return {
        success: true,
        message: result[0]?.Message || 'Đã chuyển ngăn tủ lạnh thành công.',
        data: result[0],
      };
    } catch (error) {
      throw new BadRequestException(
        `Không thể chuyển ngăn thực phẩm: ${error.message}`
      );
    }
  }

  /**
   * Khấu trừ nguyên liệu tủ lạnh ảo khi người dùng bấm "Đã nấu"
   * Gọi Stored Procedure có Transaction & Try...Catch: sp_Deduct_Pantry_Cooked_Meal
   * Đảm bảo tính Idempotent chống trừ kho lặp lại khi bấm đúp
   */
  async deductPantryForCookedMeal(userId: number, planItemId: number) {
    try {
      const result = await this.dataSource.query(
        `EXEC sp_Deduct_Pantry_Cooked_Meal @UserId = @0, @PlanItemId = @1`,
        [userId, planItemId]
      );

      return {
        success: true,
        message: result[0]?.Message || 'Đã trừ nguyên liệu trong tủ lạnh thành công.',
      };
    } catch (error) {
      throw new BadRequestException(
        `Không thể khấu trừ nguyên liệu tủ lạnh: ${error.message}`
      );
    }
  }

  /**
   * Đồng bộ hóa đơn quét OCR:
   * 1. Phân loại và nạp các mặt hàng FOOD vào Tủ Lạnh Ảo (Virtual_Pantry_Items) theo ngăn tùy chọn
   * 2. Tự động cập nhật Bản Đồ Giá Thực Tế (Store_Prices) theo siêu thị & giá hôm nay
   * 3. Ghi vào Sổ Lịch Sử Chi Tiêu Đi Chợ Tháng Đó (Budget_Transactions)
   */
  async syncReceipt(userId: number, dto: SyncReceiptDto) {
    try {
      const cleanStore = (dto.storeName || '').trim();
      let storeBrandCode = 'CHO';
      let storeType = 'Supermarket';

      if (/bách hóa xanh|bhx/i.test(cleanStore)) {
        storeBrandCode = 'BHX';
        storeType = 'Supermarket';
      } else if (/winmart|vinmart|wm/i.test(cleanStore)) {
        storeBrandCode = 'WIN';
        storeType = 'ConvenienceStore';
      } else if (/co\.?op|coop/i.test(cleanStore)) {
        storeBrandCode = 'COOP';
        storeType = 'Supermarket';
      } else if (/big\s*c|go!?/i.test(cleanStore)) {
        storeBrandCode = 'GO';
        storeType = 'Supermarket';
      } else if (/chợ/i.test(cleanStore)) {
        storeBrandCode = 'CHO';
        storeType = 'LocalMarket';
      }

      // 1. Tìm hoặc tạo Store_Locations theo đúng tên siêu thị / nơi mua sắm (cleanStore)
      let storeId: number = 1;
      const storeRows = await this.dataSource.query(
        `SELECT TOP 1 StoreId, StoreCode, StoreName FROM Store_Locations 
         WHERE StoreName = @0`,
        [cleanStore]
      );

      if (storeRows && storeRows.length > 0) {
        storeId = storeRows[0].StoreId;
      } else {
        const uniqueStoreCode = `STORE_${Date.now().toString(36)}_${Math.floor(100 + Math.random() * 900)}`;
        const newStore = await this.dataSource.query(
          `INSERT INTO Store_Locations (StoreCode, StoreName, StoreType, Address, IsActive)
           OUTPUT INSERTED.StoreId
           VALUES (@0, @1, @2, @3, 1)`,
          [uniqueStoreCode, cleanStore || 'Siêu thị đối tác', storeType, cleanStore]
        );
        storeId = newStore[0]?.StoreId || 1;
      }

      let pantryItemsSaved = 0;
      let storePricesUpdated = 0;

      // 2. Lưu từng món FOOD vào Tủ Lạnh Ảo & Cập nhật Bản Đồ Giá Store_Prices
      if (dto.foodItems && dto.foodItems.length > 0) {
        for (const food of dto.foodItems) {
          const cleanName = (food.cleanName || '').trim();
          if (!cleanName) continue;

          // Tìm xem nguyên liệu đã có trong bảng Ingredients chưa
          let ingRows = await this.dataSource.query(
            `SELECT TOP 1 IngredientId, IngredientName, Category, AveragePriceVND 
             FROM Ingredients 
             WHERE IngredientName = @0 AND IsDeleted = 0`,
            [cleanName]
          );

          let ingredientId: number | null = null;
          if (!ingRows || ingRows.length === 0) {
            const firstWords = cleanName.split(' ').slice(0, 3).join(' ');
            ingRows = await this.dataSource.query(
              `SELECT TOP 1 IngredientId, IngredientName, Category, AveragePriceVND 
               FROM Ingredients 
               WHERE (IngredientName LIKE @0 OR @1 LIKE '%' + IngredientName + '%') AND IsDeleted = 0`,
              [`%${firstWords}%`, cleanName]
            );
          }

          if (ingRows && ingRows.length > 0) {
            ingredientId = ingRows[0].IngredientId;
          } else {
            // Xác định danh mục chuẩn
            const sub = (food.subCategory || '').toLowerCase();
            let category = 'Thịt cá';
            let isVeg = 0;
            if (sub.includes('rau') || sub.includes('củ') || cleanName.toLowerCase().includes('rau')) {
              category = 'Rau củ';
              isVeg = 1;
            } else if (sub.includes('trứng') || sub.includes('sữa')) {
              category = 'Trứng sữa';
            } else if (sub.includes('chay') || cleanName.toLowerCase().includes('chay') || cleanName.toLowerCase().includes('đậu hũ')) {
              category = 'Đồ chay';
              isVeg = 1;
            } else if (sub.includes('gia vị') || sub.includes('xốt') || sub.includes('nước')) {
              category = 'Gia vị';
              isVeg = 1;
            } else if (sub.includes('khô') || sub.includes('gạo') || sub.includes('mì')) {
              category = 'Đồ khô & Tinh bột';
              isVeg = 1;
            }

            const ingCode = `ING_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
            const newIng = await this.dataSource.query(
              `INSERT INTO Ingredients (IngredientCode, IngredientName, Category, DefaultUnit, AveragePriceVND, IsVegetarian)
               OUTPUT INSERTED.IngredientId
               VALUES (@0, @1, @2, @3, @4, @5)`,
              [ingCode, cleanName, category, food.unit || 'g', food.price || 0, isVeg]
            );
            ingredientId = newIng[0]?.IngredientId;
          }

          if (!ingredientId) continue;

          // 2a. Lưu vào Tủ Lạnh Ảo (Virtual_Pantry_Items) bằng sp_Upsert_Pantry_Item
          const compartment = food.compartment || 'CoolChiller';
          const qty = Number(food.quantity) || 1;
          const unit = food.unit || 'g';
          const expiryDays = Number(food.estimatedExpiryDays) || 5;

          await this.dataSource.query(
            `EXEC sp_Upsert_Pantry_Item 
              @UserId = @0, 
              @IngredientId = @1, 
              @Compartment = @2, 
              @Quantity = @3, 
              @Unit = @4, 
              @ExpiryDays = @5`,
            [userId, ingredientId, compartment, qty, unit, expiryDays]
          );
          pantryItemsSaved++;

          // 2b. Cập nhật "Bản Đồ Giá Thực Tế" vào bảng Store_Prices
          if (food.price > 0 && storeId) {
            const priceRows = await this.dataSource.query(
              `SELECT PriceId FROM Store_Prices WHERE StoreId = @0 AND IngredientId = @1`,
              [storeId, ingredientId]
            );

            if (priceRows && priceRows.length > 0) {
              await this.dataSource.query(
                `UPDATE Store_Prices 
                 SET PriceVND = @0, Unit = @1, LastUpdated = SYSUTCDATETIME() 
                 WHERE StoreId = @2 AND IngredientId = @3`,
                [food.price, unit, storeId, ingredientId]
              );
            } else {
              await this.dataSource.query(
                `INSERT INTO Store_Prices (StoreId, IngredientId, PriceVND, Unit, LastUpdated)
                 VALUES (@0, @1, @2, @3, SYSUTCDATETIME())`,
                [storeId, ingredientId, food.price, unit]
              );
            }

            // Đồng thời cập nhật giá trung bình thị trường
            await this.dataSource.query(
              `UPDATE Ingredients SET AveragePriceVND = @0 WHERE IngredientId = @1`,
              [food.price, ingredientId]
            );
            storePricesUpdated++;
          }
        }
      }

      // 3. Ghi vào Sổ Lịch Sử Chi Tiêu Đi Chợ Tháng Đó (Budget_Transactions)
      const transDate = dto.transactionDate ? new Date(dto.transactionDate) : new Date();
      const foodCount = dto.foodItems?.length || 0;
      const householdCount = dto.householdItems?.length || 0;
      const foodAmountFormatted = (dto.foodTotalAmount || 0).toLocaleString('vi-VN');
      const householdAmountFormatted = (dto.householdTotalAmount || 0).toLocaleString('vi-VN');

      const defaultNotes = `Quét tự động từ ${cleanStore}: ${foodCount} món thực phẩm (${foodAmountFormatted}đ) + ${householdCount} đồ tiêu dùng (${householdAmountFormatted}đ)`;
      const notes = dto.transactionTitle ? `${dto.transactionTitle} • ${cleanStore}` : defaultNotes;

      const ocrDetails = JSON.stringify({
        storeName: cleanStore,
        receiptCode: dto.receiptCode,
        transactionDate: dto.transactionDate,
        totalBillAmount: dto.totalBillAmount,
        foodTotalAmount: dto.foodTotalAmount,
        householdTotalAmount: dto.householdTotalAmount,
        foodCount,
        householdCount,
      });

      const txInsert = await this.dataSource.query(
        `INSERT INTO Budget_Transactions (
          UserId, 
          TransactionDate, 
          AmountVND, 
          Category, 
          StoreId, 
          Notes, 
          OcrDetectedDetails, 
          IsDeleted
        ) 
        OUTPUT INSERTED.TransactionId
        VALUES (@0, @1, @2, @3, @4, @5, @6, 0)`,
        [
          userId,
          transDate,
          dto.totalBillAmount,
          'Đi chợ siêu thị (Quét Hóa Đơn AI)',
          storeId,
          notes,
          ocrDetails,
        ]
      );

      const transactionId = txInsert[0]?.TransactionId;

      return {
        success: true,
        message: `Đã lưu ${pantryItemsSaved} thực phẩm vào Tủ Lạnh Ảo, cập nhật ${storePricesUpdated} đơn giá thực tế cho ${cleanStore} và ghi nhận vào sổ chi tiêu tháng!`,
        data: {
          pantryItemsSaved,
          storePricesUpdated,
          transactionId,
          storeName: cleanStore,
          totalBillAmount: dto.totalBillAmount,
        },
      };
    } catch (error) {
      throw new BadRequestException(`Không thể đồng bộ hóa đơn: ${error.message}`);
    }
  }
}
