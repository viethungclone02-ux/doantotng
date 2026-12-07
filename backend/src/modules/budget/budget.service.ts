import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class BudgetService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Lấy tổng quan ngân sách thực tế từ Database
   */
  async getBudgetSummary(userId: number = 1) {
    try {
      // 1. Lấy ngân sách tuần từ Hồ sơ sức khỏe của User
      const profile = await this.dataSource.query(
        `SELECT WeeklyBudgetVND FROM User_Health_Profiles WHERE UserId = @0`,
        [userId]
      );
      const weeklyBudget = (profile.length > 0 && Number(profile[0].WeeklyBudgetVND) > 0)
        ? Number(profile[0].WeeklyBudgetVND)
        : 700000;
      const totalBudgetMonth = weeklyBudget * 4 + 100000;

      // 2. Tính tổng chi tiêu thực tế từ bảng Budget_Transactions
      const spentResult = await this.dataSource.query(
        `SELECT ISNULL(SUM(AmountVND), 0) AS TotalSpent FROM Budget_Transactions WHERE UserId = @0 AND IsDeleted = 0`,
        [userId]
      );
      const totalSpent = spentResult.length > 0 ? Number(spentResult[0].TotalSpent) : 0;
      
      const spentMonth = totalSpent;
      const weeklySpent = Math.min(totalSpent, weeklyBudget);
      const remainingBudget = Math.max(0, weeklyBudget - weeklySpent);

      return {
        success: true,
        data: {
          totalBudgetMonth,
          spentMonth,
          remainingBudget,
          weeklyBudget,
          weeklySpent,
          dailyCap: Math.round(weeklyBudget / 7),
          status: remainingBudget > 0 ? 'safe' : 'warning',
          percentage: totalBudgetMonth > 0 ? Math.min(100, Math.round((spentMonth / totalBudgetMonth) * 100)) : 0,
        },
      };
    } catch (error) {
      throw new InternalServerErrorException(`Lỗi khi lấy tổng quan ngân sách: ${error.message}`);
    }
  }

  /**
   * Cập nhật hạn mức ngân sách tuần trực tiếp vào User_Health_Profiles
   */
  async updateBudgetCap(userId: number = 1, weeklyBudgetVND: number = 700000) {
    try {
      const budgetVal = Number(weeklyBudgetVND) || 700000;
      const existing = await this.dataSource.query(
        `SELECT ProfileId FROM User_Health_Profiles WHERE UserId = @0`,
        [userId]
      );
      if (existing.length > 0) {
        await this.dataSource.query(
          `UPDATE User_Health_Profiles SET WeeklyBudgetVND = @1 WHERE UserId = @0`,
          [userId, budgetVal]
        );
      } else {
        await this.dataSource.query(
          `INSERT INTO User_Health_Profiles (UserId, WeeklyBudgetVND) VALUES (@0, @1)`,
          [userId, budgetVal]
        );
      }
      return this.getBudgetSummary(userId);
    } catch (error) {
      throw new InternalServerErrorException(`Lỗi khi cập nhật trần ngân sách: ${error.message}`);
    }
  }

  /**
   * Lấy lịch sử chi tiêu từ bảng Budget_Transactions
   */
  async getTransactions(userId: number = 1) {
    try {
      const items = await this.dataSource.query(
        `SELECT 
          b.TransactionId,
          b.TransactionDate,
          b.CreatedAt,
          b.AmountVND,
          b.Category,
          ISNULL(s.StoreName, N'Chợ Dân Sinh') AS StoreName,
          ISNULL(s.StoreCode, 'CHO') AS StoreCode,
          b.Notes,
          b.OcrDetectedDetails
        FROM Budget_Transactions b
        LEFT JOIN Store_Locations s ON b.StoreId = s.StoreId
        WHERE b.UserId = @0 AND b.IsDeleted = 0
        ORDER BY b.TransactionDate DESC, b.TransactionId DESC`,
        [userId]
      );

      // Bổ sung danh sách mặt hàng thực tế cho các giao dịch cũ chưa lưu mảng foodItems trong OcrDetectedDetails
      for (const tx of items) {
        let parsed: any = {};
        if (tx.OcrDetectedDetails) {
          try {
            parsed = JSON.parse(tx.OcrDetectedDetails);
          } catch {}
        }

        const hasSavedItems =
          (Array.isArray(parsed.foodItems) && parsed.foodItems.length > 0) ||
          (Array.isArray(parsed.householdItems) && parsed.householdItems.length > 0);

        if (!hasSavedItems && tx.CreatedAt) {
          try {
            if (typeof tx.Notes === 'string' && tx.Notes.startsWith('Hoàn tất lịch đi chợ:')) {
              const schedItems = await this.dataSource.query(
                `SELECT si.IngredientName AS cleanName, si.CustomQuantityG AS quantity, si.Unit AS unit, si.EstimatedCostVND AS price
                 FROM Shopping_Schedule_Items si
                 INNER JOIN Shopping_Schedules ss ON si.ScheduleId = ss.ScheduleId
                 WHERE ss.UserId = @0
                   AND si.IsChecked = 1
                   AND ABS(DATEDIFF(SECOND, ISNULL(ss.CompletedAt, ss.CreatedAt), @1)) <= 180`,
                [userId, tx.CreatedAt]
              );
              if (Array.isArray(schedItems) && schedItems.length > 0) {
                parsed.foodItems = schedItems.map((it: any) => ({
                  cleanName: it.cleanName,
                  quantity: Number(it.quantity) || 1,
                  unit: it.unit || 'g',
                  price: Number(it.price) || 0,
                  compartment: 'CoolChiller',
                }));
                tx.OcrDetectedDetails = JSON.stringify(parsed);
                continue;
              }
            }

            const pantryMatch = await this.dataSource.query(
              `SELECT i.IngredientName AS cleanName, v.InitialQuantity AS quantity, v.Unit AS unit, v.Compartment AS compartment
               FROM Virtual_Pantry_Items v
               INNER JOIN Ingredients i ON v.IngredientId = i.IngredientId
               WHERE v.UserId = @0
                 AND ABS(DATEDIFF(SECOND, v.CreatedAt, @1)) <= 180
               ORDER BY v.PantryItemId ASC`,
              [userId, tx.CreatedAt]
            );
            if (Array.isArray(pantryMatch) && pantryMatch.length > 0) {
              parsed.foodItems = pantryMatch.map((it: any) => ({
                cleanName: it.cleanName,
                quantity: Number(it.quantity) || 1,
                unit: it.unit || 'g',
                price: 0,
                compartment: it.compartment || 'CoolChiller',
              }));
              tx.OcrDetectedDetails = JSON.stringify(parsed);
            }
          } catch {}
        }
      }

      return {
        success: true,
        data: items,
      };
    } catch (error) {
      throw new InternalServerErrorException(`Lỗi khi lấy lịch sử giao dịch: ${error.message}`);
    }
  }

  /**
   * Thêm giao dịch chi tiêu nhập tay thủ công (dành cho đi chợ dân sinh, quán ăn không có hóa đơn)
   */
  async createTransaction(userId: number = 1, dto: any) {
    try {
      const cleanStore = (dto.storeName || 'Chợ Dân Sinh').trim();
      let storeBrandCode = 'CHO';
      let storeType = 'LocalMarket';

      if (/bách hóa xanh|bhx/i.test(cleanStore)) {
        storeBrandCode = 'BHX';
        storeType = 'Supermarket';
      } else if (/winmart|vinmart|wm/i.test(cleanStore)) {
        storeBrandCode = 'WIN';
        storeType = 'ConvenienceStore';
      } else if (/co\.?op|coop/i.test(cleanStore)) {
        storeBrandCode = 'COOP';
        storeType = 'Supermarket';
      }

      // 1. Tìm hoặc tạo Store_Locations theo đúng tên người dùng nhập (cleanStore)
      let storeId: number = 2; // Mặc định Chợ Dân Sinh
      const storeRows = await this.dataSource.query(
        `SELECT TOP 1 StoreId FROM Store_Locations WHERE StoreName = @0`,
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
          [uniqueStoreCode, cleanStore, storeType, cleanStore]
        );
        storeId = newStore[0]?.StoreId || 2;
      }

      // 2. Chèn giao dịch vào Budget_Transactions (Tên món sạch sẽ, không dính chữ nhập tay)
      const transDate = dto.transactionDate ? new Date(dto.transactionDate) : new Date();
      const amount = Number(dto.amountVND) || 0;
      const category = (dto.category || 'Đi chợ').replace(/\s*\(Nhập tay\)/gi, '').trim();
      const notes = (dto.notes || 'Đi chợ mua thực phẩm').replace(/\s*•\s*.*$/, '').replace(/\s*\(Nhập tay\)/gi, '').trim();

      const manualDetailsJson = JSON.stringify({
        source: 'MANUAL',
        storeName: cleanStore,
        totalBillAmount: amount,
        foodCount: Array.isArray(dto.foodItems) ? dto.foodItems.length : 0,
        foodItems: Array.isArray(dto.foodItems)
          ? dto.foodItems
              .filter((f: any) => (f.cleanName || f.name || '').trim().length > 0)
              .map((f: any) => ({
                cleanName: (f.cleanName || f.name).trim(),
                quantity: Number(f.quantity) || 1,
                unit: f.unit || 'phần',
                price: Number(f.price) || 0,
                compartment: f.compartment || 'CoolChiller',
              }))
          : [],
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
        [userId, transDate, amount, category, storeId, notes, manualDetailsJson]
      );

      const transactionId = txInsert[0]?.TransactionId;

      // 3. Nếu người dùng nhập kèm thực phẩm để cất vào Tủ Lạnh Ảo Thông Minh
      let pantrySaved = 0;
      if (Array.isArray(dto.foodItems) && dto.foodItems.length > 0) {
        for (const item of dto.foodItems) {
          const cleanName = (item.cleanName || item.name || '').trim();
          if (!cleanName) continue;

          // Phân loại nguyên liệu chuẩn CHECK constraint: N'Thịt cá', N'Trứng sữa', N'Rau củ', N'Đồ khô & Tinh bột', N'Gia vị', N'Đồ chay'
          let validCategory = 'Rau củ';
          const lower = cleanName.toLowerCase();
          if (item.isVegetarian || lower.includes('chay') || lower.includes('đậu hũ') || lower.includes('nấm')) {
            validCategory = 'Đồ chay';
          } else if (lower.includes('thịt') || lower.includes('gà') || lower.includes('bò') || lower.includes('heo') || lower.includes('cá') || lower.includes('tôm') || lower.includes('mực')) {
            validCategory = 'Thịt cá';
          } else if (lower.includes('trứng') || lower.includes('sữa') || lower.includes('phô mai') || lower.includes('bơ')) {
            validCategory = 'Trứng sữa';
          } else if (lower.includes('gạo') || lower.includes('yến mạch') || lower.includes('bún') || lower.includes('miến') || lower.includes('mì')) {
            validCategory = 'Đồ khô & Tinh bột';
          } else if (lower.includes('mắm') || lower.includes('muối') || lower.includes('tiêu') || lower.includes('dầu') || lower.includes('tương') || lower.includes('đường')) {
            validCategory = 'Gia vị';
          }

          // Tìm xem nguyên liệu đã có trong bảng Ingredients chưa
          let ingRows = await this.dataSource.query(
            `SELECT TOP 1 IngredientId FROM Ingredients WHERE IngredientName = @0 AND IsDeleted = 0`,
            [cleanName]
          );

          let ingredientId: number;
          if (ingRows && ingRows.length > 0) {
            ingredientId = ingRows[0].IngredientId;
          } else {
            const newIng = await this.dataSource.query(
              `INSERT INTO Ingredients (IngredientCode, IngredientName, DefaultUnit, Category, IsVegetarian, AveragePriceVND, IsDeleted)
               OUTPUT INSERTED.IngredientId
               VALUES (@0, @1, @2, @3, @4, @5, 0)`,
              [
                `MAN_${Date.now().toString().slice(-6)}`,
                cleanName,
                item.unit || 'g',
                validCategory,
                validCategory === 'Đồ chay' ? 1 : 0,
                Number(item.price) || 20000,
              ]
            );
            ingredientId = newIng[0]?.IngredientId;
          }

          if (ingredientId) {
            let comp = 'CoolChiller';
            if (item.compartment === 'Freezer' || item.compartment === 'ngan_dong') comp = 'Freezer';
            else if (item.compartment === 'DryPantry' || item.compartment === 'do_kho') comp = 'DryPantry';
            else comp = 'CoolChiller';

            const qty = Number(item.quantity) || 1;
            const unit = item.unit || 'g';
            const expDays = Number(item.estimatedExpiryDays) || (comp === 'Freezer' ? 30 : comp === 'DryPantry' ? 90 : 3);

            // Kiểm tra xem đã có món này trong ngăn tương ứng của tủ lạnh chưa
            const existingPantry = await this.dataSource.query(
              `SELECT TOP 1 PantryItemId, CurrentQuantity FROM Virtual_Pantry_Items 
               WHERE UserId = @0 AND IngredientId = @1 AND Compartment = @2 AND IsFinished = 0`,
              [userId, ingredientId, comp]
            );

            if (existingPantry && existingPantry.length > 0) {
              const newQty = Number(existingPantry[0].CurrentQuantity) + qty;
              await this.dataSource.query(
                `UPDATE Virtual_Pantry_Items 
                 SET CurrentQuantity = @0, ExpiryDate = CAST(DATEADD(DAY, @1, SYSUTCDATETIME()) AS DATE)
                 WHERE PantryItemId = @2`,
                [newQty, expDays, existingPantry[0].PantryItemId]
              );
            } else {
              await this.dataSource.query(
                `INSERT INTO Virtual_Pantry_Items (
                  UserId, 
                  IngredientId, 
                  Compartment, 
                  CurrentQuantity, 
                  InitialQuantity, 
                  Unit, 
                  PurchaseDate, 
                  ExpiryDate, 
                  IsFinished
                ) VALUES (@0, @1, @2, @3, @4, @5, CAST(SYSUTCDATETIME() AS DATE), CAST(DATEADD(DAY, @6, SYSUTCDATETIME()) AS DATE), 0)`,
                [userId, ingredientId, comp, qty, qty, unit, expDays]
              );
            }
            pantrySaved++;
          }
        }
      }

      return {
        success: true,
        message: `Đã lưu thành công khoản chi ${amount.toLocaleString('vi-VN')}đ${pantrySaved > 0 ? ` và cất ${pantrySaved} món vào Tủ Lạnh Ảo` : ''}!`,
        data: {
          transactionId,
          pantrySaved,
        },
      };
    } catch (error) {
      throw new InternalServerErrorException(`Lỗi khi tạo giao dịch chi tiêu: ${error.message}`);
    }
  }
}
