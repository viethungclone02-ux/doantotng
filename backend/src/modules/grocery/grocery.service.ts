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
  customStoreName?: string;
  compartment?: 'CoolChiller' | 'Freezer' | 'DryPantry';
  expiryDays?: number;
}

export interface CheckoutGroceryDto {
  totalAmount: number;
  storeCode?: string;
  customStoreName?: string;
  notes?: string;
  items: CheckoutItemDto[];
}

export interface UpsertMarketPriceDto {
  ingredientId?: number;
  ingredientName?: string;
  category?: string;
  unit?: string;
  quantity?: number;
  paidPriceVND: number;
  storeCodeOrName: string;
}

@Injectable()
export class GroceryService implements OnModuleInit {
  private readonly logger = new Logger(GroceryService.name);
  private schemaEnsured = false;
  private marketSeedEnsured = false;

  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit() {
    await this.ensureScheduleSchema(true);
    await this.ensureMarketSeedPrices();
  }

  private normalizeUnitMarketPrice(
    rawPrice: number,
    rawQuantity: number,
    rawUnit: string,
    defaultUnit: string
  ): { normalizedPrice: number; marketUnit: string } {
    const qty = Math.max(0.01, Number(rawQuantity) || 1);
    const uLower = (rawUnit || defaultUnit || 'g').toLowerCase().trim();
    const dLower = (defaultUnit || 'g').toLowerCase().trim();

    if (dLower === 'g') {
      const pricePerKg =
        uLower === 'kg' ? Math.round(rawPrice / qty) : Math.round((rawPrice / qty) * 1000);
      return { normalizedPrice: Math.max(500, pricePerKg), marketUnit: 'kg' };
    }
    if (dLower === 'ml') {
      const pricePerLiter =
        uLower === 'l' || uLower === 'lít' || uLower === 'lit'
          ? Math.round(rawPrice / qty)
          : Math.round((rawPrice / qty) * 1000);
      return { normalizedPrice: Math.max(500, pricePerLiter), marketUnit: 'lít' };
    }
    return {
      normalizedPrice: Math.max(500, Math.round(rawPrice / qty)),
      marketUnit: defaultUnit || rawUnit || 'đơn vị',
    };
  }

  private async resolveOrCreateStore(storeCodeOrName: string): Promise<{
    storeId: number;
    storeCode: string;
    storeName: string;
    canonicalStoreId: number | null;
  }> {
    const cleaned = (storeCodeOrName || '').trim() || 'Bách Hóa Xanh';
    const upper = cleaned.toUpperCase();

    if (upper === 'BHX' || upper === 'CHO' || upper === 'WIN') {
      const rows = await this.dataSource.query(
        `SELECT TOP 1 StoreId, StoreCode, StoreName FROM Store_Locations WHERE StoreCode = @0`,
        [upper]
      );
      if (rows?.length > 0) {
        return {
          storeId: rows[0].StoreId,
          storeCode: rows[0].StoreCode,
          storeName: rows[0].StoreName,
          canonicalStoreId: rows[0].StoreId,
        };
      }
    }

    // Tìm theo StoreCode hoặc StoreName đã tồn tại
    const existing = await this.dataSource.query(
      `SELECT TOP 1 StoreId, StoreCode, StoreName FROM Store_Locations WHERE StoreCode = @0 OR StoreName = @0`,
      [cleaned]
    );

    let canonicalCode: 'BHX' | 'CHO' | 'WIN' | null = null;
    let storeType = 'Supermarket';
    if (/^bách hóa xanh$|^bhx$/i.test(cleaned)) {
      canonicalCode = 'BHX';
    } else if (/^chợ$|^chợ dân sinh$/i.test(cleaned)) {
      canonicalCode = 'CHO';
      storeType = 'LocalMarket';
    } else if (/^winmart\+?$/i.test(cleaned)) {
      canonicalCode = 'WIN';
      storeType = 'ConvenienceStore';
    } else if (/chợ/i.test(cleaned)) {
      storeType = 'LocalMarket';
    }

    let canonicalStoreId: number | null = null;
    if (canonicalCode) {
      const cRows = await this.dataSource.query(
        `SELECT TOP 1 StoreId FROM Store_Locations WHERE StoreCode = @0`,
        [canonicalCode]
      );
      if (cRows?.length > 0) canonicalStoreId = cRows[0].StoreId;
    }

    if (existing?.length > 0) {
      return {
        storeId: existing[0].StoreId,
        storeCode: existing[0].StoreCode,
        storeName: existing[0].StoreName,
        canonicalStoreId,
      };
    }

    const newCode = `STORE_${Date.now().toString(36)}_${Math.floor(100 + Math.random() * 900)}`;
    const inserted = await this.dataSource.query(
      `INSERT INTO Store_Locations (StoreCode, StoreName, StoreType, Address, IsActive)
       OUTPUT INSERTED.StoreId, INSERTED.StoreCode, INSERTED.StoreName
       VALUES (@0, @1, @2, @3, 1)`,
      [newCode, cleaned.slice(0, 145), storeType, cleaned.slice(0, 250)]
    );

    return {
      storeId: inserted[0]?.StoreId || canonicalStoreId || 1,
      storeCode: inserted[0]?.StoreCode || newCode,
      storeName: inserted[0]?.StoreName || cleaned,
      canonicalStoreId,
    };
  }

  /**
   * Chuẩn hóa bộ dữ liệu giá tham khảo thị trường ban đầu (~35 nguyên liệu phổ biến Việt Nam)
   * Không ghi đè lên các dòng Store_Prices mà User đã tự cập nhật / quét hóa đơn!
   */
  private async ensureMarketSeedPrices(): Promise<void> {
    if (this.marketSeedEnsured) return;
    try {
      // 1. Sửa lại Category & AveragePriceVND chuẩn cho những dòng dữ liệu cũ từng bị gán nhầm 'Gia vị' 20.000đ
      const categoryFixes: Array<{ pattern: string; cat: string; unit: string; bhx: number; cho: number; win: number }> = [
        { pattern: 'Ức gà phi lê%', cat: 'Thịt cá', unit: 'g', bhx: 84000, cho: 80000, win: 92000 },
        { pattern: 'Trứng gà ta%', cat: 'Trứng sữa', unit: 'quả', bhx: 3300, cho: 3000, win: 3600 },
        { pattern: 'Đậu hũ non%', cat: 'Đồ chay', unit: 'bìa', bhx: 4500, cho: 3000, win: 5500 },
        { pattern: 'Nấm đùi gà%', cat: 'Đồ chay', unit: 'g', bhx: 65000, cho: 55000, win: 72000 },
        { pattern: 'Gạo lứt tím%', cat: 'Đồ khô & Tinh bột', unit: 'g', bhx: 35000, cho: 32000, win: 39000 },
        { pattern: 'Yến mạch%', cat: 'Đồ khô & Tinh bột', unit: 'g', bhx: 55000, cho: 58000, win: 52000 },
        { pattern: 'Tôm sú%', cat: 'Thịt cá', unit: 'g', bhx: 185000, cho: 160000, win: 199000 },
        { pattern: 'Đậu phộng%', cat: 'Đồ khô & Tinh bột', unit: 'g', bhx: 52000, cho: 45000, win: 58000 },
        { pattern: 'Gạo lứt huyết rồng%', cat: 'Đồ khô & Tinh bột', unit: 'g', bhx: 34000, cho: 30000, win: 38000 },
        { pattern: 'Bông cải xanh%', cat: 'Rau củ', unit: 'g', bhx: 48000, cho: 38000, win: 55000 },
        { pattern: 'Dầu oliu%', cat: 'Gia vị', unit: 'ml', bhx: 195000, cho: 210000, win: 189000 },
        { pattern: 'Mực ống%', cat: 'Thịt cá', unit: 'g', bhx: 195000, cho: 170000, win: 215000 },
        { pattern: 'Gừng tươi%', cat: 'Gia vị', unit: 'g', bhx: 42000, cho: 30000, win: 48000 },
        { pattern: 'Hành lá%', cat: 'Rau củ', unit: 'g', bhx: 38000, cho: 25000, win: 45000 },
        { pattern: 'Ớt sừng%', cat: 'Gia vị', unit: 'g', bhx: 55000, cho: 40000, win: 62000 },
        { pattern: 'Thịt cá lóc%', cat: 'Thịt cá', unit: 'g', bhx: 115000, cho: 95000, win: 128000 },
        { pattern: 'Cà chua%', cat: 'Rau củ', unit: 'g', bhx: 28000, cho: 20000, win: 33000 },
        { pattern: 'Dứa (thơm)%', cat: 'Rau củ', unit: 'g', bhx: 24000, cho: 18000, win: 28000 },
        { pattern: 'Dầu ăn thực vật%', cat: 'Gia vị', unit: 'ml', bhx: 49000, cho: 47000, win: 52000 },
        { pattern: 'Thịt ba chỉ heo%', cat: 'Thịt cá', unit: 'g', bhx: 145000, cho: 130000, win: 168000 },
      ];

      // Ẩn các dòng placeholder chung chung từng sinh tự động trước đây
      await this.dataSource.query(`
        UPDATE Ingredients
        SET IsDeleted = 1
        WHERE IngredientName IN (N'Thịt nạc / Ức gà / Cá tươi', N'Rau xanh theo mùa', N'Cơm gạo lứt / Bún phở', N'Cơm trắng gạo tẻ')
      `);

      for (const fix of categoryFixes) {
        const avg = Math.round((fix.bhx + fix.cho + fix.win) / 3);
        await this.dataSource.query(
          `UPDATE Ingredients
           SET Category = @0,
               AveragePriceVND = CASE WHEN AveragePriceVND <= 20000 THEN @1 ELSE AveragePriceVND END
           WHERE IngredientName LIKE @2 AND IsDeleted = 0`,
          [fix.cat, avg, fix.pattern]
        );
      }

      // 2. Bổ sung thêm các nguyên liệu thiết yếu hàng ngày nếu chưa có
      const essentialStaples: Array<{
        code: string;
        name: string;
        cat: string;
        unit: string;
        bhx: number;
        cho: number;
        win: number;
        coop?: number;
      }> = [
        { code: 'ING_THIT_THAN_HEO', name: 'Thịt nạc thăn heo tươi', cat: 'Thịt cá', unit: 'g', bhx: 128000, cho: 115000, win: 142000, coop: 125000 },
        { code: 'ING_THIT_BO_THAN', name: 'Thăn bò tươi mềm', cat: 'Thịt cá', unit: 'g', bhx: 265000, cho: 245000, win: 289000, coop: 259000 },
        { code: 'ING_CA_DIEU_HONG', name: 'Cá diêu hồng làm sạch', cat: 'Thịt cá', unit: 'g', bhx: 79000, cho: 68000, win: 88000 },
        { code: 'ING_CA_HOI_PHILE', name: 'Cá hồi phi lê tươi', cat: 'Thịt cá', unit: 'g', bhx: 490000, cho: 470000, win: 525000, coop: 485000 },
        { code: 'ING_KHOAI_LANG_MAT', name: 'Khoai lang mật Đà Lạt', cat: 'Đồ khô & Tinh bột', unit: 'g', bhx: 34000, cho: 26000, win: 39000 },
        { code: 'ING_BUN_TUOI', name: 'Bún tươi sợi nhỏ', cat: 'Đồ khô & Tinh bột', unit: 'g', bhx: 18000, cho: 14000, win: 22000 },
        { code: 'ING_GAO_ST25', name: 'Gạo thơm ST25 túi chuẩn', cat: 'Đồ khô & Tinh bột', unit: 'g', bhx: 34000, cho: 31000, win: 37000, coop: 33000 },
        { code: 'ING_CAI_THIA', name: 'Cải thìa tươi sạch', cat: 'Rau củ', unit: 'g', bhx: 26000, cho: 18000, win: 32000 },
        { code: 'ING_CA_ROT_DALAT', name: 'Cà rốt Đà Lạt', cat: 'Rau củ', unit: 'g', bhx: 25000, cho: 19000, win: 29000 },
        { code: 'ING_BI_DO_NON', name: 'Bí đỏ hồ lô', cat: 'Rau củ', unit: 'g', bhx: 22000, cho: 16000, win: 26000 },
        { code: 'ING_CHUOI_GIA', name: 'Chuối già Nam Mỹ', cat: 'Rau củ', unit: 'g', bhx: 27000, cho: 20000, win: 32000 },
        { code: 'ING_SUA_CHUA_KHONG_DUONG', name: 'Sữa chua Vinamilk không đường (hộp)', cat: 'Trứng sữa', unit: 'hộp', bhx: 6500, cho: 6500, win: 7000, coop: 6300 },
        { code: 'ING_NUOC_MAM_NAM_NGU', name: 'Nước mắm Nam Ngư 750ml', cat: 'Gia vị', unit: 'chai', bhx: 44000, cho: 43000, win: 47000, coop: 43500 },
      ];

      // Đảm bảo có sẵn Co.opmart & Big C (GO!) trong Store_Locations để User có thể chọn ngay trong PA
      const coopStore = await this.resolveOrCreateStore('Siêu thị Co.opmart Biên Hòa');
      await this.resolveOrCreateStore('Big C Đồng Nai');

      for (const item of essentialStaples) {
        const exists = await this.dataSource.query(
          `SELECT TOP 1 IngredientId FROM Ingredients WHERE IngredientName = @0 AND IsDeleted = 0`,
          [item.name]
        );
        let ingId: number | null = exists?.[0]?.IngredientId || null;
        if (!ingId) {
          const avg = Math.round((item.bhx + item.cho + item.win) / 3);
          const isVeg = item.cat === 'Thịt cá' ? 0 : 1;
          const inserted = await this.dataSource.query(
            `INSERT INTO Ingredients (IngredientCode, IngredientName, Category, DefaultUnit, AveragePriceVND, IsVegetarian, IsDeleted)
             OUTPUT INSERTED.IngredientId
             VALUES (@0, @1, @2, @3, @4, @5, 0)`,
            [item.code, item.name, item.cat, item.unit, avg, isVeg]
          );
          ingId = inserted?.[0]?.IngredientId || null;
        }
        if (ingId) {
          const pUnit = item.unit === 'g' ? 'kg' : item.unit === 'ml' ? 'lít' : item.unit;
          const seedPairs: Array<[number, number]> = [
            [1, item.bhx],
            [2, item.cho],
            [3, item.win],
          ];
          if (item.coop && coopStore.storeId) {
            seedPairs.push([coopStore.storeId, item.coop]);
          }
          for (const [sId, price] of seedPairs) {
            await this.dataSource.query(
              `IF NOT EXISTS (SELECT 1 FROM Store_Prices WHERE StoreId = @0 AND IngredientId = @1)
               INSERT INTO Store_Prices (StoreId, IngredientId, PriceVND, Unit, LastUpdated)
               VALUES (@0, @1, @2, @3, DATEADD(HOUR, -12, SYSUTCDATETIME()))`,
              [sId, ingId, price, pUnit]
            );
          }
        }
      }

      // 3. Với mọi nguyên liệu hiện có chưa đủ giá tham khảo 3 nơi chuẩn, điền mức tham khảo hợp lý mà KHÔNG đụng vào giá User đã quét
      await this.dataSource.query(`
        INSERT INTO Store_Prices (StoreId, IngredientId, PriceVND, Unit, LastUpdated)
        SELECT 1, i.IngredientId, ROUND(i.AveragePriceVND, 0),
               CASE WHEN i.DefaultUnit = 'g' THEN N'kg' WHEN i.DefaultUnit = 'ml' THEN N'lít' ELSE i.DefaultUnit END,
               DATEADD(DAY, -1, SYSUTCDATETIME())
        FROM Ingredients i
        WHERE i.IsDeleted = 0 AND i.AveragePriceVND > 0
          AND NOT EXISTS (SELECT 1 FROM Store_Prices sp WHERE sp.StoreId = 1 AND sp.IngredientId = i.IngredientId);

        INSERT INTO Store_Prices (StoreId, IngredientId, PriceVND, Unit, LastUpdated)
        SELECT 2, i.IngredientId,
               ROUND(CASE WHEN i.Category IN (N'Rau củ', N'Đồ chay') THEN i.AveragePriceVND * 0.85 ELSE i.AveragePriceVND * 0.94 END, -2),
               CASE WHEN i.DefaultUnit = 'g' THEN N'kg' WHEN i.DefaultUnit = 'ml' THEN N'lít' ELSE i.DefaultUnit END,
               DATEADD(DAY, -1, SYSUTCDATETIME())
        FROM Ingredients i
        WHERE i.IsDeleted = 0 AND i.AveragePriceVND > 0
          AND NOT EXISTS (SELECT 1 FROM Store_Prices sp WHERE sp.StoreId = 2 AND sp.IngredientId = i.IngredientId);

        INSERT INTO Store_Prices (StoreId, IngredientId, PriceVND, Unit, LastUpdated)
        SELECT 3, i.IngredientId, ROUND(i.AveragePriceVND * 1.07, -2),
               CASE WHEN i.DefaultUnit = 'g' THEN N'kg' WHEN i.DefaultUnit = 'ml' THEN N'lít' ELSE i.DefaultUnit END,
               DATEADD(DAY, -1, SYSUTCDATETIME())
        FROM Ingredients i
        WHERE i.IsDeleted = 0 AND i.AveragePriceVND > 0
          AND NOT EXISTS (SELECT 1 FROM Store_Prices sp WHERE sp.StoreId = 3 AND sp.IngredientId = i.IngredientId);
      `);

      this.marketSeedEnsured = true;
    } catch (err: any) {
      this.logger.warn(`Không thể khởi tạo dữ liệu giá tham khảo: ${err?.message || err}`);
    }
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
   * API: Bảng Giá Tham Khảo Thị Trường (3 nơi chính + các siêu thị/cửa hàng khác mà User quét OCR hoặc tự cập nhật)
   */
  async getMarketPrices(search?: string, category?: string) {
    await this.ensureMarketSeedPrices();

    try {
      const cleanSearch = (search || '').trim();
      const cleanCat = category && category !== 'ALL' ? category.trim() : '';

      const ingredients = await this.dataSource.query(
        `SELECT i.IngredientId, i.IngredientCode, i.IngredientName, i.Category, i.DefaultUnit, i.AveragePriceVND
         FROM Ingredients i
         WHERE i.IsDeleted = 0
           AND (@0 = '' OR i.IngredientName LIKE '%' + @0 + '%' OR i.Category LIKE '%' + @0 + '%')
           AND (@1 = '' OR i.Category = @1)
         ORDER BY i.IngredientId DESC`,
        [cleanSearch, cleanCat]
      );

      const storePrices = await this.dataSource.query(
        `SELECT sp.IngredientId, sp.StoreId, sp.PriceVND, sp.Unit, sp.LastUpdated,
                s.StoreCode, s.StoreName, s.StoreType
         FROM Store_Prices sp
         INNER JOIN Store_Locations s ON sp.StoreId = s.StoreId
         WHERE s.IsActive = 1`
      );

      const customStoresRows = await this.dataSource.query(
        `SELECT StoreId, StoreCode, StoreName, StoreType
         FROM Store_Locations
         WHERE IsActive = 1 AND StoreCode NOT IN ('BHX', 'CHO', 'WIN')
         ORDER BY StoreId ASC`
      );

      const priceMap = new Map<number, any[]>();
      for (const row of storePrices) {
        const list = priceMap.get(row.IngredientId) || [];
        list.push(row);
        priceMap.set(row.IngredientId, list);
      }

      const items = ingredients.map((ing: any) => {
        const rows = priceMap.get(ing.IngredientId) || [];
        const avg = Math.round(Number(ing.AveragePriceVND || 30000));
        const dUnit = String(ing.DefaultUnit || 'g');
        const displayUnit =
          dUnit === 'g' ? '1 kg' : dUnit === 'ml' ? '1 lít' : `1 ${dUnit}`;

        const bhxRow = rows.find((r) => r.StoreCode === 'BHX');
        const choRow = rows.find((r) => r.StoreCode === 'CHO');
        const winRow = rows.find((r) => r.StoreCode === 'WIN');

        const priceBHX = Math.round(Number(bhxRow?.PriceVND || avg));
        const priceCho = Math.round(Number(choRow?.PriceVND || avg * 0.9));
        const priceWinMart = Math.round(Number(winRow?.PriceVND || avg * 1.07));

        const otherStores = rows
          .filter((r) => !['BHX', 'CHO', 'WIN'].includes(r.StoreCode))
          .map((r) => ({
            storeId: r.StoreId,
            storeCode: r.StoreCode,
            storeName: r.StoreName,
            priceVND: Math.round(Number(r.PriceVND || 0)),
            unit: r.Unit || displayUnit.replace(/^1\s+/, ''),
            lastUpdated: r.LastUpdated,
          }))
          .sort((a, b) => new Date(b.lastUpdated || 0).getTime() - new Date(a.lastUpdated || 0).getTime());

        const verifiedCandidates: Array<{ code: string; name: string; price: number }> = [];
        if (bhxRow?.PriceVND > 0) verifiedCandidates.push({ code: 'BHX', name: 'Bách Hóa Xanh', price: priceBHX });
        if (choRow?.PriceVND > 0) verifiedCandidates.push({ code: 'CHO', name: 'Chợ Dân Sinh', price: priceCho });
        if (winRow?.PriceVND > 0) verifiedCandidates.push({ code: 'WIN', name: 'WinMart+', price: priceWinMart });
        for (const o of otherStores) {
          if (o.priceVND > 0) {
            verifiedCandidates.push({ code: o.storeCode, name: o.storeName, price: o.priceVND });
          }
        }

        const fallbackCandidates: Array<{ code: string; name: string; price: number }> = [
          { code: 'BHX', name: 'Bách Hóa Xanh', price: priceBHX },
          { code: 'CHO', name: 'Chợ Dân Sinh', price: priceCho },
          { code: 'WIN', name: 'WinMart+', price: priceWinMart },
        ];

        const pool = verifiedCandidates.length > 0 ? verifiedCandidates : fallbackCandidates;
        pool.sort((a, b) => a.price - b.price);
        const cheapest = pool[0];

        const allDates = rows
          .map((r) => (r.LastUpdated ? new Date(r.LastUpdated).getTime() : 0))
          .filter((t) => t > 0);
        const latestUpdatedAt =
          allDates.length > 0 ? new Date(Math.max(...allDates)).toISOString() : null;

        return {
          ingredientId: ing.IngredientId,
          ingredientCode: ing.IngredientCode,
          ingredientName: ing.IngredientName,
          category: ing.Category || 'Rau củ',
          defaultUnit: dUnit,
          displayUnit,
          averagePriceVND: avg,
          priceBHX,
          updatedBHX: bhxRow?.LastUpdated || null,
          priceCho,
          updatedCho: choRow?.LastUpdated || null,
          priceWinMart,
          updatedWinMart: winRow?.LastUpdated || null,
          otherStores,
          cheapestStoreCode: cheapest.code,
          cheapestStoreName: cheapest.name,
          cheapestPriceVND: cheapest.price,
          latestUpdatedAt,
        };
      });

      // Sắp xếp ưu tiên nguyên liệu vừa được quét OCR / người dùng mới cập nhật lên đầu
      items.sort((a: any, b: any) => {
        const tA = a.latestUpdatedAt ? new Date(a.latestUpdatedAt).getTime() : 0;
        const tB = b.latestUpdatedAt ? new Date(b.latestUpdatedAt).getTime() : 0;
        if (tB !== tA) return tB - tA;
        return b.ingredientId - a.ingredientId;
      });

      return {
        success: true,
        data: {
          items,
          customStores: (customStoresRows || []).map((s: any) => ({
            storeId: s.StoreId,
            storeCode: s.StoreCode,
            storeName: s.StoreName,
            storeType: s.StoreType,
          })),
        },
      };
    } catch (error: any) {
      throw new InternalServerErrorException(
        `Lỗi khi tải bảng giá tham khảo thị trường: ${error?.message || error}`
      );
    }
  }

  /**
   * API: Cho phép User cập nhật giá mua thực tế tại bất kỳ siêu thị / chợ / cửa hàng nào
   */
  async upsertMarketPrice(dto: UpsertMarketPriceDto) {
    const paid = Number(dto.paidPriceVND || 0);
    if (paid <= 0) {
      throw new BadRequestException('Giá mua thực tế phải lớn hơn 0đ.');
    }
    const storeInput = (dto.storeCodeOrName || '').trim();
    if (!storeInput) {
      throw new BadRequestException('Vui lòng chọn hoặc nhập tên nơi mua sắm.');
    }

    try {
      const resolvedStore = await this.resolveOrCreateStore(storeInput);

      let ingredientId = dto.ingredientId ? Number(dto.ingredientId) : null;
      let defaultUnit = (dto.unit || 'g').trim();
      let ingredientName = (dto.ingredientName || '').trim();

      if (ingredientId) {
        const rows = await this.dataSource.query(
          `SELECT TOP 1 IngredientId, IngredientName, DefaultUnit FROM Ingredients WHERE IngredientId = @0`,
          [ingredientId]
        );
        if (rows?.length > 0) {
          defaultUnit = rows[0].DefaultUnit || defaultUnit;
          ingredientName = rows[0].IngredientName;
        } else {
          ingredientId = null;
        }
      }

      if (!ingredientId && ingredientName) {
        const found = await this.dataSource.query(
          `SELECT TOP 1 IngredientId, IngredientName, DefaultUnit FROM Ingredients WHERE IngredientName = @0 AND IsDeleted = 0`,
          [ingredientName]
        );
        if (found?.length > 0) {
          ingredientId = found[0].IngredientId;
          defaultUnit = found[0].DefaultUnit || defaultUnit;
        } else {
          const rawU = (dto.unit || 'kg').toLowerCase().trim();
          defaultUnit = rawU === 'kg' ? 'g' : rawU === 'l' || rawU === 'lít' ? 'ml' : rawU.slice(0, 20);
          const { normalizedPrice } = this.normalizeUnitMarketPrice(
            paid,
            Number(dto.quantity || 1),
            dto.unit || defaultUnit,
            defaultUnit
          );
          const cat = (dto.category || 'Rau củ').trim();
          const isVeg = cat === 'Thịt cá' ? 0 : 1;
          const code = `ING_USER_${Date.now().toString(36).toUpperCase()}`;
          const created = await this.dataSource.query(
            `INSERT INTO Ingredients (IngredientCode, IngredientName, Category, DefaultUnit, AveragePriceVND, IsVegetarian, IsDeleted)
             OUTPUT INSERTED.IngredientId
             VALUES (@0, @1, @2, @3, @4, @5, 0)`,
            [code, ingredientName.slice(0, 145), cat, defaultUnit, normalizedPrice, isVeg]
          );
          ingredientId = created?.[0]?.IngredientId || null;
        }
      }

      if (!ingredientId) {
        throw new BadRequestException('Không xác định được nguyên liệu cần cập nhật giá.');
      }

      const rawUnitInput = (dto.unit || (defaultUnit === 'g' ? 'kg' : defaultUnit === 'ml' ? 'lít' : defaultUnit)).trim();
      const { normalizedPrice, marketUnit } = this.normalizeUnitMarketPrice(
        paid,
        Number(dto.quantity || 1),
        rawUnitInput,
        defaultUnit
      );

      const targetStoreIds = Array.from(
        new Set(
          [resolvedStore.storeId, resolvedStore.canonicalStoreId].filter(
            (id): id is number => Boolean(id)
          )
        )
      );

      for (const sId of targetStoreIds) {
        const exists = await this.dataSource.query(
          `SELECT PriceId FROM Store_Prices WHERE StoreId = @0 AND IngredientId = @1`,
          [sId, ingredientId]
        );
        if (exists?.length > 0) {
          await this.dataSource.query(
            `UPDATE Store_Prices
             SET PriceVND = @0, Unit = @1, LastUpdated = SYSUTCDATETIME()
             WHERE StoreId = @2 AND IngredientId = @3`,
            [normalizedPrice, marketUnit, sId, ingredientId]
          );
        } else {
          await this.dataSource.query(
            `INSERT INTO Store_Prices (StoreId, IngredientId, PriceVND, Unit, LastUpdated)
             VALUES (@0, @1, @2, @3, SYSUTCDATETIME())`,
            [sId, ingredientId, normalizedPrice, marketUnit]
          );
        }
      }

      await this.dataSource.query(
        `UPDATE Ingredients
         SET AveragePriceVND = ISNULL((SELECT ROUND(AVG(PriceVND), 0) FROM Store_Prices WHERE IngredientId = @0), @1)
         WHERE IngredientId = @0`,
        [ingredientId, normalizedPrice]
      );

      return {
        success: true,
        message: `Đã cập nhật giá thực tế cho "${ingredientName}" tại ${resolvedStore.storeName}: ${normalizedPrice.toLocaleString('vi-VN')}đ/${marketUnit}!`,
        data: {
          ingredientId,
          ingredientName,
          storeId: resolvedStore.storeId,
          storeCode: resolvedStore.storeCode,
          storeName: resolvedStore.storeName,
          normalizedPriceVND: normalizedPrice,
          unit: marketUnit,
        },
      };
    } catch (error: any) {
      if (error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException(
        `Không thể cập nhật giá thị trường: ${error?.message || error}`
      );
    }
  }

  /**
   * API: Chốt đơn đi chợ 1-Click (Transaction đồng bộ 3 tầng + chuẩn hóa đơn giá 1kg/1lít & hỗ trợ cửa hàng tùy chọn)
   * Gọi Stored Procedure: sp_Checkout_Grocery_List
   */
  async checkoutGroceryList(userId: number, dto: CheckoutGroceryDto) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Danh sách món cần chốt không được để trống!');
    }

    try {
      // Nếu User chốt tại cửa hàng tùy chọn ngoài 3 nơi mặc định (VD: Co.opmart, Big C, Chợ tự nhập), tạo/lấy StoreCode thực tế
      let effectiveHeaderStoreCode = dto.storeCode || null;
      if (dto.customStoreName && dto.customStoreName.trim()) {
        const customResolved = await this.resolveOrCreateStore(dto.customStoreName.trim());
        effectiveHeaderStoreCode = customResolved.storeCode;
      }

      // Đảm bảo món mua lẻ chưa có IngredientId được tạo trong Ingredients & quy đổi đơn giá chuẩn trước khi lưu Store_Prices
      const preparedItems: any[] = [];
      for (const item of dto.items) {
        let ingId = Number(item.ingredientId || 0);
        let defaultUnit = (item.unit || 'g').trim();

        if (ingId > 0) {
          const r = await this.dataSource.query(
            `SELECT TOP 1 DefaultUnit FROM Ingredients WHERE IngredientId = @0`,
            [ingId]
          );
          if (r?.length > 0 && r[0].DefaultUnit) defaultUnit = r[0].DefaultUnit;
        } else if (item.ingredientName?.trim()) {
          const cleanName = item.ingredientName.trim();
          const found = await this.dataSource.query(
            `SELECT TOP 1 IngredientId, DefaultUnit FROM Ingredients WHERE IngredientName = @0 AND IsDeleted = 0`,
            [cleanName]
          );
          if (found?.length > 0) {
            ingId = found[0].IngredientId;
            defaultUnit = found[0].DefaultUnit || defaultUnit;
          } else {
            const rawU = defaultUnit.toLowerCase();
            defaultUnit = rawU === 'kg' ? 'g' : rawU === 'l' || rawU === 'lít' ? 'ml' : defaultUnit.slice(0, 20);
            const { normalizedPrice } = this.normalizeUnitMarketPrice(
              Number(item.actualPrice || 10000),
              Number(item.quantity || 1),
              item.unit || defaultUnit,
              defaultUnit
            );
            const created = await this.dataSource.query(
              `INSERT INTO Ingredients (IngredientCode, IngredientName, Category, DefaultUnit, AveragePriceVND, IsVegetarian, IsDeleted)
               OUTPUT INSERTED.IngredientId
               VALUES (@0, @1, N'Đồ khô & Tinh bột', @2, @3, 1, 0)`,
              [`ING_CART_${Date.now().toString(36).toUpperCase()}_${Math.floor(Math.random() * 99)}`, cleanName.slice(0, 145), defaultUnit, normalizedPrice]
            );
            ingId = created?.[0]?.IngredientId || 1;
          }
        }

        let itemStoreCode = item.storeCode || effectiveHeaderStoreCode || 'BHX';
        if (item.customStoreName && item.customStoreName.trim()) {
          const st = await this.resolveOrCreateStore(item.customStoreName.trim());
          itemStoreCode = st.storeCode;
        }

        // Quy đổi thành tiền món mua (VD: 300g giá 25.000đ) -> đơn giá chuẩn 1kg (83.300đ/kg) cho Store_Prices
        const paidTotal = Number(item.actualPrice || 0);
        const { normalizedPrice } =
          paidTotal > 0
            ? this.normalizeUnitMarketPrice(paidTotal, Number(item.quantity || 1), item.unit || defaultUnit, defaultUnit)
            : { normalizedPrice: 0 };

        let qtyForPantry = Math.max(0.1, Number(item.quantity || 1));
        let unitForPantry = (item.unit || defaultUnit).trim();
        if (defaultUnit === 'g' && unitForPantry.toLowerCase() === 'kg') {
          qtyForPantry = qtyForPantry * 1000;
          unitForPantry = 'g';
        } else if (defaultUnit === 'ml' && ['l', 'lít', 'lit'].includes(unitForPantry.toLowerCase())) {
          qtyForPantry = qtyForPantry * 1000;
          unitForPantry = 'ml';
        }

        preparedItems.push({
          ingredientId: ingId,
          ingredientName: item.ingredientName,
          quantity: qtyForPantry,
          unit: unitForPantry,
          actualPrice: normalizedPrice > 0 ? normalizedPrice : undefined,
          paidLineTotal: paidTotal,
          storeCode: itemStoreCode,
          compartment: item.compartment,
          expiryDays: item.expiryDays,
        });
      }

      const itemsJson = JSON.stringify(preparedItems);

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
          effectiveHeaderStoreCode,
          dto.notes || 'Chốt đơn đi chợ thông minh SmartMeal',
          itemsJson,
        ]
      );

      const txId = result?.[0]?.TransactionId;
      if (txId) {
        const ocrSnapshot = JSON.stringify({
          source: 'SMART_CART_CHECKOUT',
          storeName: dto.customStoreName || effectiveHeaderStoreCode || 'Mua kết hợp tối ưu',
          totalBillAmount: dto.totalAmount || 0,
          foodItems: dto.items.map((it) => ({
            cleanName: it.ingredientName || 'Thực phẩm đi chợ',
            compartment: it.compartment || 'CoolChiller',
            quantity: Number(it.quantity) || 1,
            unit: it.unit || 'g',
            price: Number(it.actualPrice) || 0,
          })),
          householdItems: [],
        });
        await this.dataSource.query(
          `UPDATE Budget_Transactions SET OcrDetectedDetails = @0 WHERE TransactionId = @1`,
          [ocrSnapshot, txId]
        );
      }

      return {
        success: true,
        message: result[0]?.Message || 'Đã chốt đơn, cập nhật giá thực tế và đối soát ngân sách thành công!',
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
