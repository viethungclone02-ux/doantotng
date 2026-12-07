import { Injectable, BadRequestException, InternalServerErrorException, Logger, OnModuleInit } from '@nestjs/common';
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
export class PantryService implements OnModuleInit {
  private readonly logger = new Logger(PantryService.name);
  private spEnsured = false;

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit() {
    await this.ensurePantryProcedures();
  }

  private async ensurePantryProcedures(): Promise<void> {
    if (this.spEnsured) return;
    try {
      await this.dataSource.query(`
        CREATE OR ALTER PROCEDURE dbo.sp_Upsert_Pantry_Item
            @UserId INT,
            @IngredientId INT,
            @Compartment NVARCHAR(20) = 'CoolChiller',
            @Quantity DECIMAL(8,2),
            @Unit NVARCHAR(20) = 'g',
            @ExpiryDays INT = 5
        AS
        BEGIN
            SET NOCOUNT ON;

            DECLARE @SafeCompartment NVARCHAR(20) = CASE
                WHEN @Compartment IN ('CoolChiller', 'Freezer', 'DryPantry') THEN @Compartment
                ELSE 'CoolChiller'
            END;
            DECLARE @SafeQty DECIMAL(8,2) = CASE WHEN @Quantity IS NULL OR @Quantity <= 0 THEN 1 ELSE @Quantity END;
            DECLARE @SafeDays INT = CASE WHEN @ExpiryDays IS NULL OR @ExpiryDays <= 0 THEN 5 ELSE @ExpiryDays END;
            DECLARE @Today DATE = CAST(SYSUTCDATETIME() AS DATE);
            DECLARE @TargetExpiry DATE = DATEADD(DAY, @SafeDays, @Today);

            DECLARE @ExistingId INT = NULL;
            SELECT TOP 1 @ExistingId = PantryItemId
            FROM dbo.Virtual_Pantry_Items
            WHERE UserId = @UserId
              AND IngredientId = @IngredientId
              AND Compartment = @SafeCompartment
              AND IsFinished = 0
            ORDER BY ExpiryDate DESC, PantryItemId DESC;

            IF @ExistingId IS NOT NULL
            BEGIN
                UPDATE dbo.Virtual_Pantry_Items
                SET CurrentQuantity = CASE WHEN CurrentQuantity + @SafeQty > 999999 THEN 999999 ELSE CurrentQuantity + @SafeQty END,
                    InitialQuantity = CASE
                        WHEN InitialQuantity < CurrentQuantity + @SafeQty THEN
                            CASE WHEN CurrentQuantity + @SafeQty > 999999 THEN 999999 ELSE CurrentQuantity + @SafeQty END
                        ELSE InitialQuantity
                    END,
                    Unit = COALESCE(NULLIF(@Unit, ''), Unit),
                    PurchaseDate = @Today,
                    ExpiryDate = CASE WHEN @TargetExpiry > ExpiryDate THEN @TargetExpiry ELSE ExpiryDate END
                WHERE PantryItemId = @ExistingId;

                SELECT * FROM dbo.Virtual_Pantry_Items WHERE PantryItemId = @ExistingId;
            END
            ELSE
            BEGIN
                INSERT INTO dbo.Virtual_Pantry_Items (
                    UserId, IngredientId, Compartment, CurrentQuantity, InitialQuantity, Unit, PurchaseDate, ExpiryDate, IsFinished
                )
                VALUES (
                    @UserId, @IngredientId, @SafeCompartment, @SafeQty, @SafeQty, ISNULL(NULLIF(@Unit, ''), 'g'), @Today, @TargetExpiry, 0
                );

                DECLARE @NewId INT = SCOPE_IDENTITY();
                SELECT * FROM dbo.Virtual_Pantry_Items WHERE PantryItemId = @NewId;
            END
        END
      `);
      this.spEnsured = true;
    } catch (err: any) {
      this.logger.warn(`Không thể khởi tạo tự động sp_Upsert_Pantry_Item: ${err?.message || err}`);
    }
  }

  private parseSafeReceiptDate(dateStr?: string): Date {
    if (!dateStr || typeof dateStr !== 'string') return new Date();
    const trimmed = dateStr.trim();
    const dmyMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmyMatch) {
      const day = parseInt(dmyMatch[1], 10);
      const month = parseInt(dmyMatch[2], 10) - 1;
      const year = parseInt(dmyMatch[3], 10);
      const parsedDmy = new Date(year, month, day, 12, 0, 0);
      if (!isNaN(parsedDmy.getTime())) return parsedDmy;
    }
    const parsed = new Date(trimmed);
    return isNaN(parsed.getTime()) ? new Date() : parsed;
  }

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

      // Thống kê thực phẩm sắp hết hạn trong 3 ngày tới (<= 3 ngày)
      const expiringSoon = result.filter((item: any) => Number(item.DaysRemaining) <= 3);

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
      await this.ensurePantryProcedures();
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
      await this.ensurePantryProcedures();

      const cleanStore = (dto.storeName || '').trim() || 'Siêu thị đối tác';
      let canonicalStoreCode: string = 'OTHER';
      let storeType = 'Supermarket';

      if (/^bách hóa xanh$|^bhx$/i.test(cleanStore)) {
        canonicalStoreCode = 'BHX';
        storeType = 'Supermarket';
      } else if (/^chợ$|^chợ dân sinh$/i.test(cleanStore)) {
        canonicalStoreCode = 'CHO';
        storeType = 'LocalMarket';
      } else if (/^winmart\+?$/i.test(cleanStore)) {
        canonicalStoreCode = 'WIN';
        storeType = 'ConvenienceStore';
      } else if (/chợ/i.test(cleanStore)) {
        canonicalStoreCode = 'OTHER';
        storeType = 'LocalMarket';
      } else {
        canonicalStoreCode = 'OTHER';
        storeType = 'Supermarket';
      }

      // 1a. StoreId chuẩn ('BHX' | 'CHO' | 'WIN') nếu khớp hệ thống 3 chuỗi chính
      let canonicalStoreId: number | null = null;
      if (canonicalStoreCode === 'BHX' || canonicalStoreCode === 'CHO' || canonicalStoreCode === 'WIN') {
        const canonicalRows = await this.dataSource.query(
          `SELECT TOP 1 StoreId FROM Store_Locations WHERE StoreCode = @0`,
          [canonicalStoreCode]
        );
        if (canonicalRows && canonicalRows.length > 0) {
          canonicalStoreId = canonicalRows[0].StoreId;
        }
      }

      // 1b. StoreId chi nhánh cụ thể / cửa hàng ngoài (VD: Big C Đồng Nai, Co.opmart, Lotte...)
      let txStoreId: number = canonicalStoreId || 1;
      const branchRows = await this.dataSource.query(
        `SELECT TOP 1 StoreId, StoreCode FROM Store_Locations WHERE StoreName = @0`,
        [cleanStore]
      );
      if (branchRows && branchRows.length > 0) {
        txStoreId = branchRows[0].StoreId;
        if (canonicalStoreCode === 'OTHER') {
          canonicalStoreCode = branchRows[0].StoreCode;
        }
      } else {
        const uniqueStoreCode = `STORE_${Date.now().toString(36)}_${Math.floor(100 + Math.random() * 900)}`;
        const newStore = await this.dataSource.query(
          `INSERT INTO Store_Locations (StoreCode, StoreName, StoreType, Address, IsActive)
           OUTPUT INSERTED.StoreId
           VALUES (@0, @1, @2, @3, 1)`,
          [uniqueStoreCode, cleanStore.slice(0, 145), storeType, cleanStore.slice(0, 250)]
        );
        txStoreId = newStore[0]?.StoreId || canonicalStoreId || 1;
        if (canonicalStoreCode === 'OTHER') {
          canonicalStoreCode = uniqueStoreCode;
        }
      }

      // Nếu là BHX/CHO/WIN thì cập nhật cả chuỗi gốc lẫn chi nhánh; nếu là nơi khác (Big C, Co.opmart...) chỉ cập nhật đúng nơi mua đó (không ghi đè WinMart+)
      const targetPriceStoreIds = Array.from(
        new Set([canonicalStoreId, txStoreId].filter((id): id is number => Boolean(id)))
      );

      let pantryItemsSaved = 0;
      let storePricesUpdated = 0;

      // 2. Lưu từng món FOOD vào Tủ Lạnh Ảo & Cập nhật Bản Đồ Giá Store_Prices
      if (dto.foodItems && dto.foodItems.length > 0) {
        for (const food of dto.foodItems) {
          const cleanName = (food.cleanName || '').trim();
          if (!cleanName) continue;

          // Tìm xem nguyên liệu đã có trong bảng Ingredients chưa
          let ingRows = await this.dataSource.query(
            `SELECT TOP 1 IngredientId, IngredientName, Category, DefaultUnit, AveragePriceVND 
             FROM Ingredients 
             WHERE IngredientName = @0 AND IsDeleted = 0`,
            [cleanName]
          );

          let ingredientId: number | null = null;
          let defaultUnit: string = (food.unit || 'g').trim();

          if (!ingRows || ingRows.length === 0) {
            const firstWords = cleanName.split(' ').slice(0, 3).join(' ');
            ingRows = await this.dataSource.query(
              `SELECT TOP 1 IngredientId, IngredientName, Category, DefaultUnit, AveragePriceVND 
               FROM Ingredients 
               WHERE (IngredientName LIKE @0 OR @1 LIKE '%' + IngredientName + '%') AND IsDeleted = 0`,
              [`%${firstWords}%`, cleanName]
            );
          }

          if (ingRows && ingRows.length > 0) {
            ingredientId = ingRows[0].IngredientId;
            defaultUnit = ingRows[0].DefaultUnit || defaultUnit;
          } else {
            const sub = `${food.subCategory || ''} ${cleanName}`.toLowerCase();
            let category = 'Thịt cá';
            let isVeg = 0;
            if (sub.includes('rau') || sub.includes('củ') || sub.includes('nấm') || sub.includes('cải') || sub.includes('bông cải')) {
              category = 'Rau củ';
              isVeg = 1;
            } else if (sub.includes('trứng') || sub.includes('sữa')) {
              category = 'Trứng sữa';
            } else if (sub.includes('chay') || sub.includes('đậu hũ')) {
              category = 'Đồ chay';
              isVeg = 1;
            } else if (sub.includes('gia vị') || sub.includes('xốt') || sub.includes('sốt') || sub.includes('mắm') || sub.includes('dầu')) {
              category = 'Gia vị';
              isVeg = 1;
            } else if (sub.includes('khô') || sub.includes('gạo') || sub.includes('mì') || sub.includes('yến mạch') || sub.includes('bún')) {
              category = 'Đồ khô & Tinh bột';
              isVeg = 1;
            }

            const rawUnit = (food.unit || 'g').toLowerCase().trim();
            defaultUnit = rawUnit === 'kg' ? 'g' : rawUnit === 'l' || rawUnit === 'lít' ? 'ml' : (food.unit || 'g').slice(0, 20);
            const qtyNum = Math.max(1, Number(food.quantity) || 1);
            const rawPrice = Math.max(0, Number(food.price) || 0);
            const initNormalizedPrice =
              defaultUnit === 'g'
                ? rawUnit === 'kg'
                  ? Math.round(rawPrice / qtyNum)
                  : Math.round((rawPrice / qtyNum) * 1000)
                : defaultUnit === 'ml'
                  ? rawUnit === 'l' || rawUnit === 'lít'
                    ? Math.round(rawPrice / qtyNum)
                    : Math.round((rawPrice / qtyNum) * 1000)
                  : Math.round(rawPrice / qtyNum);

            const ingCode = `ING_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
            const newIng = await this.dataSource.query(
              `INSERT INTO Ingredients (IngredientCode, IngredientName, Category, DefaultUnit, AveragePriceVND, IsVegetarian)
               OUTPUT INSERTED.IngredientId
               VALUES (@0, @1, @2, @3, @4, @5)`,
              [ingCode, cleanName.slice(0, 145), category, defaultUnit, initNormalizedPrice, isVeg]
            );
            ingredientId = newIng[0]?.IngredientId;
          }

          if (!ingredientId) continue;

          // 2a. Lưu vào Tủ Lạnh Ảo (Virtual_Pantry_Items) bằng sp_Upsert_Pantry_Item
          const compartment = food.compartment || 'CoolChiller';
          const rawUnit = (food.unit || defaultUnit || 'g').trim();
          let pantryQty = Math.max(1, Number(food.quantity) || 1);
          let pantryUnit = rawUnit.slice(0, 20);
          // Đồng bộ đơn vị với DefaultUnit để đối chiếu giỏ đi chợ chính xác
          if (defaultUnit === 'g' && rawUnit.toLowerCase() === 'kg') {
            pantryQty = pantryQty * 1000;
            pantryUnit = 'g';
          } else if (defaultUnit === 'ml' && (rawUnit.toLowerCase() === 'l' || rawUnit.toLowerCase() === 'lít')) {
            pantryQty = pantryQty * 1000;
            pantryUnit = 'ml';
          }

          const expiryDays = Math.max(1, Number(food.estimatedExpiryDays) || 5);

          await this.dataSource.query(
            `EXEC dbo.sp_Upsert_Pantry_Item 
              @UserId = @0, 
              @IngredientId = @1, 
              @Compartment = @2, 
              @Quantity = @3, 
              @Unit = @4, 
              @ExpiryDays = @5`,
            [userId, ingredientId, compartment, pantryQty, pantryUnit, expiryDays]
          );
          pantryItemsSaved++;

          // 2b. Quy đổi đơn giá chuẩn (1kg / 1 lít / 1 đơn vị) và cập nhật vào Store_Prices của đúng nơi mua
          const rawPrice = Number(food.price) || 0;
          if (rawPrice > 0 && targetPriceStoreIds.length > 0) {
            const qtyForPrice = Math.max(1, Number(food.quantity) || 1);
            const uLower = rawUnit.toLowerCase();
            let normalizedMarketPrice = rawPrice;
            let marketPriceUnit = defaultUnit;

            if (defaultUnit === 'g') {
              normalizedMarketPrice = uLower === 'kg' ? Math.round(rawPrice / qtyForPrice) : Math.round((rawPrice / qtyForPrice) * 1000);
              marketPriceUnit = 'kg';
            } else if (defaultUnit === 'ml') {
              normalizedMarketPrice = uLower === 'l' || uLower === 'lít' ? Math.round(rawPrice / qtyForPrice) : Math.round((rawPrice / qtyForPrice) * 1000);
              marketPriceUnit = 'lít';
            } else {
              normalizedMarketPrice = Math.round(rawPrice / qtyForPrice);
              marketPriceUnit = defaultUnit;
            }

            for (const sId of targetPriceStoreIds) {
              const priceRows = await this.dataSource.query(
                `SELECT PriceId FROM Store_Prices WHERE StoreId = @0 AND IngredientId = @1`,
                [sId, ingredientId]
              );

              if (priceRows && priceRows.length > 0) {
                await this.dataSource.query(
                  `UPDATE Store_Prices 
                   SET PriceVND = @0, Unit = @1, LastUpdated = SYSUTCDATETIME() 
                   WHERE StoreId = @2 AND IngredientId = @3`,
                  [normalizedMarketPrice, marketPriceUnit, sId, ingredientId]
                );
              } else {
                await this.dataSource.query(
                  `INSERT INTO Store_Prices (StoreId, IngredientId, PriceVND, Unit, LastUpdated)
                   VALUES (@0, @1, @2, @3, SYSUTCDATETIME())`,
                  [sId, ingredientId, normalizedMarketPrice, marketPriceUnit]
                );
              }
            }

            // Cập nhật giá trung bình thị trường từ trung bình cộng các nơi bán hiện có
            await this.dataSource.query(
              `UPDATE Ingredients
               SET AveragePriceVND = ISNULL((SELECT ROUND(AVG(PriceVND), 0) FROM Store_Prices WHERE IngredientId = @0), @1)
               WHERE IngredientId = @0`,
              [ingredientId, normalizedMarketPrice]
            );
            storePricesUpdated++;
          }
        }
      }

      // 3. Ghi vào Sổ Lịch Sử Chi Tiêu Đi Chợ Tháng Đó (Budget_Transactions)
      const transDate = this.parseSafeReceiptDate(dto.transactionDate);
      const foodCount = dto.foodItems?.length || 0;
      const householdCount = dto.householdItems?.length || 0;
      const computedBill =
        Number(dto.totalBillAmount) ||
        Number(dto.foodTotalAmount || 0) + Number(dto.householdTotalAmount || 0);
      const safeTotalBill = Math.max(1000, Math.round(computedBill));

      const foodAmountFormatted = Number(dto.foodTotalAmount || 0).toLocaleString('vi-VN');
      const householdAmountFormatted = Number(dto.householdTotalAmount || 0).toLocaleString('vi-VN');

      const defaultNotes = `Quét tự động từ ${cleanStore}: ${foodCount} món thực phẩm (${foodAmountFormatted}đ) + ${householdCount} đồ tiêu dùng (${householdAmountFormatted}đ)`;
      const rawNotes = dto.transactionTitle ? `${dto.transactionTitle} • ${cleanStore}` : defaultNotes;
      const notes = rawNotes.slice(0, 250);

      const ocrDetails = JSON.stringify({
        storeName: cleanStore,
        storeCode: canonicalStoreCode,
        receiptCode: dto.receiptCode,
        transactionDate: dto.transactionDate,
        totalBillAmount: safeTotalBill,
        foodTotalAmount: dto.foodTotalAmount,
        householdTotalAmount: dto.householdTotalAmount,
        foodCount,
        householdCount,
        foodItems: (dto.foodItems || []).map((f) => ({
          cleanName: f.cleanName,
          rawName: f.rawName,
          subCategory: f.subCategory,
          compartment: f.compartment || 'CoolChiller',
          quantity: Number(f.quantity) || 1,
          unit: f.unit || 'g',
          price: Number(f.price) || 0,
        })),
        householdItems: (dto.householdItems || []).map((h) => ({
          cleanName: h.cleanName,
          rawName: h.rawName,
          subCategory: h.subCategory,
          quantity: Number(h.quantity) || 1,
          unit: h.unit || 'cái',
          price: Number(h.price) || 0,
        })),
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
          safeTotalBill,
          'Đi chợ siêu thị (Quét Hóa Đơn AI)',
          txStoreId,
          notes,
          ocrDetails,
        ]
      );

      const transactionId = txInsert[0]?.TransactionId;

      return {
        success: true,
        message: `Đã lưu ${pantryItemsSaved} thực phẩm vào Tủ Lạnh Ảo, cập nhật ${storePricesUpdated} đơn giá thực tế (${canonicalStoreCode}) và ghi nhận -${safeTotalBill.toLocaleString('vi-VN')}đ vào sổ chi tiêu!`,
        data: {
          pantryItemsSaved,
          storePricesUpdated,
          storeCode: canonicalStoreCode,
          transactionId,
          storeName: cleanStore,
          totalBillAmount: safeTotalBill,
        },
      };
    } catch (error) {
      throw new BadRequestException(`Không thể đồng bộ hóa đơn: ${error.message}`);
    }
  }
}
