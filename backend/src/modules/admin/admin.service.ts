import { Injectable, NotFoundException, InternalServerErrorException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as crypto from 'crypto';
import { signJwt } from '../../common/auth/jwt.util';

@Injectable()
export class AdminService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Băm mật khẩu chuẩn PBKDF2 (SHA-256)
   */
  private hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha256').toString('hex');
    return `pbkdf2$10000$${salt}$${hash}`;
  }

  private normalizeAuditDate(value?: string, endOfDay = false): string | null {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      Number.isNaN(date.getTime()) ||
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) return null;
    // Bộ lọc nhập theo ngày Việt Nam; Audit_Logs lưu UTC nên quy đổi UTC+7.
    date.setUTCHours(date.getUTCHours() - 7);
    if (endOfDay) date.setUTCDate(date.getUTCDate() + 1);
    return date.toISOString();
  }

  /**
   * Ghi nhật ký kiểm toán thực tế vào bảng Audit_Logs kèm địa chỉ IP thật
   */
  private async writeAuditLog(
    userId: number,
    action: string,
    entityName: string,
    entityId: string,
    newValues: string,
    clientIp: string = '127.0.0.1',
    oldValues: string | null = null
  ) {
    try {
      await this.dataSource.query(
        `INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, OldValues, NewValues, IpAddress, LoggedAt)
         VALUES (@0, @1, @2, @3, @4, @5, @6, SYSUTCDATETIME())`,
        [userId, action, entityName, String(entityId), oldValues, newValues, clientIp || '127.0.0.1']
      );
    } catch (e) {
      console.warn('Không thể ghi Audit_Logs:', (e as any)?.message);
    }
  }

  /**
   * Đồng bộ địa chỉ IP thật vào bản ghi Audit_Logs mới nhất do Stored Procedure tạo ra
   */
  private async patchLatestAuditIp(userId: number, clientIp?: string) {
    if (!clientIp) return;
    try {
      await this.dataSource.query(
        `UPDATE TOP (1) Audit_Logs
         SET IpAddress = @0
         WHERE LogId = (
           SELECT TOP 1 LogId FROM Audit_Logs WHERE UserId = @1 ORDER BY LoggedAt DESC, LogId DESC
         )`,
        [clientIp, userId]
      );
    } catch {
      // Bỏ qua nếu bảng chưa sẵn sàng
    }
  }

  private async ensureAvatarColumn(): Promise<void> {
    try {
      await this.dataSource.query(
        `IF COL_LENGTH('dbo.Users', 'AvatarUrl') IS NULL
         EXEC('ALTER TABLE dbo.Users ADD AvatarUrl NVARCHAR(MAX) NULL')`
      );
    } catch {}
  }

  /**
   * Lấy thông tin chi tiết của Quản trị viên từ SQL Server
   */
  async getProfile(userId: number) {
    try {
      await this.ensureAvatarColumn();
      const users = await this.dataSource.query(
        `SELECT UserId, Email, FullName, PhoneNumber, AvatarUrl, Role, Status, CreatedAt, UpdatedAt
         FROM Users 
         WHERE UserId = @0 AND IsDeleted = 0`,
        [userId]
      );

      if (!users || users.length === 0) {
        throw new NotFoundException('Không tìm thấy tài khoản quản trị viên.');
      }

      const admin = users[0];
      return {
        success: true,
        data: {
          userId: admin.UserId,
          email: admin.Email,
          fullName: admin.FullName,
          phoneNumber: admin.PhoneNumber || '',
          avatarUrl: admin.AvatarUrl || '',
          role: admin.Role,
          status: admin.Status,
          createdAt: admin.CreatedAt,
          updatedAt: admin.UpdatedAt,
          permissions: [
            'DASHBOARD_VIEW',
            'RECIPES_MANAGE',
            'INGREDIENTS_MANAGE',
            'PRICING_MANAGE',
            'USERS_MANAGE',
            'AUDIT_LOGS_VIEW',
          ],
        },
      };
    } catch (err: any) {
      if (err instanceof NotFoundException) throw err;
      throw new InternalServerErrorException(err.message || 'Lỗi khi lấy thông tin Quản trị viên.');
    }
  }

  /**
   * Cập nhật thông tin tài khoản của chính Quản trị viên đang đăng nhập
   */
  async updateProfile(
    userId: number,
    body: {
      fullName?: string;
      email?: string;
      phoneNumber?: string;
      avatarUrl?: string | null;
    },
    clientIp: string = '127.0.0.1'
  ) {
    await this.ensureAvatarColumn();
    const cleanName = (body.fullName || '').trim();
    const cleanEmail = (body.email || '').trim().toLowerCase();
    const cleanPhone = (body.phoneNumber || '').trim();

    if (cleanName.length < 2) {
      throw new BadRequestException('Họ và tên phải có tối thiểu 2 ký tự.');
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new BadRequestException('Vui lòng nhập địa chỉ Email hợp lệ.');
    }
    if (cleanPhone && !/^[0-9+\s.-]{8,15}$/.test(cleanPhone)) {
      throw new BadRequestException('Số điện thoại không hợp lệ (8 - 15 chữ số).');
    }

    const existingUsers = await this.dataSource.query(
      `SELECT UserId, Email, FullName, PhoneNumber, AvatarUrl, Role, Status
       FROM Users
       WHERE UserId = @0 AND IsDeleted = 0`,
      [userId]
    );
    if (!existingUsers || existingUsers.length === 0) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }
    const currentRecord = existingUsers[0];

    const duplicateEmail = await this.dataSource.query(
      `SELECT TOP 1 UserId FROM Users WHERE LOWER(Email) = LOWER(@0) AND UserId <> @1 AND IsDeleted = 0`,
      [cleanEmail, userId]
    );
    if (duplicateEmail && duplicateEmail.length > 0) {
      throw new BadRequestException('Địa chỉ Email này đã được sử dụng bởi một tài khoản khác.');
    }

    const resolvedAvatar =
      body.avatarUrl === undefined
        ? currentRecord.AvatarUrl || null
        : body.avatarUrl && body.avatarUrl.trim()
          ? body.avatarUrl.trim()
          : null;

    await this.dataSource.query(
      `UPDATE Users
       SET FullName = @1, Email = @2, PhoneNumber = @3, AvatarUrl = @4, UpdatedAt = SYSUTCDATETIME()
       WHERE UserId = @0`,
      [userId, cleanName, cleanEmail, cleanPhone || null, resolvedAvatar]
    );

    await this.writeAuditLog(
      userId,
      'UPDATE_OWN_PROFILE',
      'Users',
      String(userId),
      JSON.stringify({
        fullName: cleanName,
        email: cleanEmail,
        phoneNumber: cleanPhone || null,
        avatarUpdated: body.avatarUrl !== undefined,
      }),
      clientIp,
      JSON.stringify({
        fullName: currentRecord.FullName,
        email: currentRecord.Email,
        phoneNumber: currentRecord.PhoneNumber || null,
      })
    );

    const refreshed = await this.getProfile(userId);
    const accessToken = signJwt({
      userId,
      email: cleanEmail,
      role: currentRecord.Role,
    });

    return {
      success: true,
      message: 'Đã lưu thay đổi hồ sơ tài khoản thành công!',
      data: {
        ...refreshed.data,
        accessToken,
      },
    };
  }

  /**
   * Kiểm tra tình trạng hoạt động của Hệ thống (SQL Server & NestJS)
   */
  async getSystemStatus() {
    try {
      const versionResult = await this.dataSource.query(`SELECT @@VERSION as version, DB_NAME() as dbName`);
      const tableCount = await this.dataSource.query(`SELECT COUNT(*) as total FROM sys.tables`);
      const procCount = await this.dataSource.query(`SELECT COUNT(*) as total FROM sys.procedures`);

      const memoryUsage = process.memoryUsage();

      return {
        success: true,
        data: {
          database: {
            status: 'ONLINE',
            engine: 'Microsoft SQL Server 2019',
            databaseName: versionResult[0]?.dbName || 'SmartMealVN',
            tableCount: tableCount[0]?.total || 0,
            storedProcedureCount: procCount[0]?.total || 0,
            connected: true,
          },
          server: {
            status: 'ONLINE',
            framework: 'NestJS v10 (Express)',
            runtime: process.version,
            uptimeSeconds: Math.floor(process.uptime()),
            memoryRssMB: Math.round(memoryUsage.rss / 1024 / 1024),
            memoryHeapUsedMB: Math.round(memoryUsage.heapUsed / 1024 / 1024),
            timestamp: new Date().toISOString(),
          },
          security: {
            rbacEnabled: true,
            jwtAlgorithm: 'HS256',
            rateLimitEnabled: true,
          },
        },
      };
    } catch (err: any) {
      return {
        success: false,
        message: 'Lỗi kiểm tra hệ thống: ' + (err.message || 'Không thể kết nối SQL Server'),
        data: {
          database: { status: 'OFFLINE', connected: false },
          server: { status: 'DEGRADED', uptimeSeconds: Math.floor(process.uptime()) },
        },
      };
    }
  }

  /**
   * Thống kê KPI Tổng Quan cho Admin Dashboard (Giai đoạn 1)
   */
  async getOverview() {
    try {
      const userStats = await this.dataSource.query(`
        SELECT 
          COUNT(*) as totalUsers,
          SUM(CASE WHEN Status = 'Active' THEN 1 ELSE 0 END) as activeUsers,
          SUM(CASE WHEN Status != 'Active' THEN 1 ELSE 0 END) as lockedUsers,
          SUM(CASE WHEN Role = 'Admin' THEN 1 ELSE 0 END) as adminUsers
        FROM Users 
        WHERE IsDeleted = 0
      `);

      const recipeStats = await this.dataSource.query(`
        SELECT 
          COUNT(*) as totalRecipes,
          SUM(CASE WHEN TotalProteinG >= 25 THEN 1 ELSE 0 END) as gymRecipes,
          SUM(CASE WHEN IsVegetarian = 1 THEN 1 ELSE 0 END) as vegetarianRecipes,
          ISNULL(AVG(TotalCalories), 0) as avgCalories,
          ISNULL(AVG(TotalProteinG), 0) as avgProtein
        FROM Recipes 
        WHERE IsDeleted = 0
      `);

      const ingredientStats = await this.dataSource.query(`
        SELECT 
          COUNT(*) as totalIngredients,
          COUNT(DISTINCT Category) as totalCategories
        FROM Ingredients 
        WHERE IsDeleted = 0
      `);

      const storeStats = await this.dataSource.query(`
        SELECT 
          (SELECT COUNT(*) FROM Store_Locations WHERE IsActive = 1) as totalStores,
          (SELECT COUNT(*) FROM Store_Prices) as totalPrices,
          (SELECT COUNT(DISTINCT IngredientId) FROM Store_Prices) as pricedIngredients
      `);

      const budgetStats = await this.dataSource.query(`
        SELECT 
          COUNT(*) as totalTransactions,
          ISNULL(SUM(AmountVND), 0) as totalSpentVND,
          AVG(AmountVND) as avgTransactionVND
        FROM Budget_Transactions 
        WHERE IsDeleted = 0
      `);

      let recentLogs: any[] = [];
      try {
        recentLogs = await this.dataSource.query(`
          SELECT TOP 6 
            l.LogId, l.UserId, u.FullName, u.Email,
            l.Action, l.EntityName, l.EntityId,
            l.IpAddress, l.LoggedAt
          FROM Audit_Logs l
          LEFT JOIN Users u ON l.UserId = u.UserId
          ORDER BY l.LoggedAt DESC
        `);
      } catch {}

      return {
        success: true,
        data: {
          users: {
            total: userStats[0]?.totalUsers || 0,
            active: userStats[0]?.activeUsers || 0,
            locked: userStats[0]?.lockedUsers || 0,
            admins: userStats[0]?.adminUsers || 0,
          },
          recipes: {
            total: recipeStats[0]?.totalRecipes || 0,
            gym: recipeStats[0]?.gymRecipes || 0,
            vegetarian: recipeStats[0]?.vegetarianRecipes || 0,
            avgCalories: Math.round(recipeStats[0]?.avgCalories || 0),
            avgProtein: Math.round(recipeStats[0]?.avgProtein || 0),
          },
          ingredients: {
            total: ingredientStats[0]?.totalIngredients || 0,
            categories: ingredientStats[0]?.totalCategories || 0,
          },
          stores: {
            totalStores: storeStats[0]?.totalStores || 0,
            totalPrices: storeStats[0]?.totalPrices || 0,
            pricedIngredients: storeStats[0]?.pricedIngredients || 0,
          },
          finances: {
            totalTransactions: budgetStats[0]?.totalTransactions || 0,
            totalSpentVND: budgetStats[0]?.totalSpentVND || 0,
            avgTransactionVND: Math.round(budgetStats[0]?.avgTransactionVND || 0),
          },
          recentAuditLogs: recentLogs.map((log) => ({
            id: log.LogId,
            userId: log.UserId,
            userFullName: log.FullName || 'Hệ thống / Ẩn danh',
            email: log.Email || 'system',
            action: log.Action,
            entityName: log.EntityName,
            entityId: log.EntityId,
            ipAddress: log.IpAddress,
            loggedAt: log.LoggedAt,
          })),
        },
      };
    } catch (err: any) {
      throw new InternalServerErrorException(err.message || 'Lỗi khi tổng hợp số liệu thống kê Admin.');
    }
  }

  // =========================================================================
  // PHÂN HỆ 3: NGUYÊN LIỆU & DỊ ỨNG (INGREDIENTS & ALLERGENS)
  // =========================================================================

  /**
   * Danh mục nhóm Dị ứng (Allergens)
   */
  async getAllergens() {
    try {
      const rows = await this.dataSource.query(
        `SELECT AllergenId, AllergenCode, AllergenName, Description, IsActive 
         FROM Allergens 
         WHERE IsActive = 1 
         ORDER BY AllergenId ASC`
      );
      return { success: true, data: rows };
    } catch (err: any) {
      throw new InternalServerErrorException(err.message);
    }
  }

  /**
   * Danh sách nguyên liệu phân trang (sp_Admin_GetIngredients_Paged)
   */
  async getIngredientsPaged(params: {
    search?: string;
    category?: string;
    allergenId?: number;
    isVegetarian?: boolean;
    page?: number;
    pageSize?: number;
    sortBy?: string;
    sortDir?: string;
  }) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_GetIngredients_Paged 
          @Search = @0, 
          @Category = @1, 
          @AllergenId = @2, 
          @IsVegetarian = @3, 
          @Page = @4, 
          @PageSize = @5, 
          @SortBy = @6, 
          @SortDir = @7`,
        [
          params.search || null,
          params.category || null,
          params.allergenId || null,
          params.isVegetarian !== undefined ? params.isVegetarian : null,
          params.page || 1,
          params.pageSize || 10,
          params.sortBy || 'IngredientId',
          params.sortDir || 'DESC',
        ]
      );

      const totalCount = rows.length > 0 ? rows[0].TotalCount : 0;
      const totalPages = rows.length > 0 ? rows[0].TotalPages : 0;

      return {
        success: true,
        data: rows,
        pagination: {
          totalCount,
          currentPage: params.page || 1,
          pageSize: params.pageSize || 10,
          totalPages,
        },
      };
    } catch (err: any) {
      throw new InternalServerErrorException(err.message);
    }
  }

  /**
   * Thêm mới hoặc Cập nhật Nguyên Liệu
   */
  async upsertIngredient(body: any, adminUserId: number) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_UpsertIngredient
          @IngredientId = @0,
          @IngredientCode = @1,
          @IngredientName = @2,
          @Category = @3,
          @DefaultUnit = @4,
          @CaloriesPer100g = @5,
          @ProteinPer100g = @6,
          @CarbsPer100g = @7,
          @FatPer100g = @8,
          @AveragePriceVND = @9,
          @IsVegetarian = @10,
          @AllergenId = @11,
          @AdminUserId = @12`,
        [
          body.ingredientId || null,
          body.ingredientCode,
          body.ingredientName,
          body.category,
          body.defaultUnit || 'g',
          body.caloriesPer100g || 0,
          body.proteinPer100g || 0,
          body.carbsPer100g || 0,
          body.fatPer100g || 0,
          body.averagePriceVND || 0,
          body.isVegetarian ? 1 : 0,
          body.allergenId || null,
          adminUserId,
        ]
      );

      return {
        success: true,
        message: rows[0]?.Message || 'Lưu nguyên liệu thành công!',
        data: rows[0],
      };
    } catch (err: any) {
      throw new BadRequestException(err.message || 'Lỗi khi lưu nguyên liệu.');
    }
  }

  /**
   * Xóa mềm Nguyên Liệu
   */
  async deleteIngredient(ingredientId: number, adminUserId: number) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_DeleteIngredient @IngredientId = @0, @AdminUserId = @1`,
        [ingredientId, adminUserId]
      );
      return { success: true, message: rows[0]?.Message || 'Đã xóa nguyên liệu!' };
    } catch (err: any) {
      throw new BadRequestException(err.message || 'Lỗi khi xóa nguyên liệu.');
    }
  }

  // =========================================================================
  // PHÂN HỆ 4: BẢNG GIÁ SIÊU THỊ & DUYỆT GIÁ OCR (PRICING & STORES)
  // =========================================================================

  /**
   * Lấy ma trận so sánh đơn giá 3 siêu thị/chợ
   */
  async getStorePricesMatrix(search?: string, category?: string) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_GetStorePrices_Matrix @Search = @0, @Category = @1`,
        [search || null, category || null]
      );
      return { success: true, data: rows };
    } catch (err: any) {
      throw new InternalServerErrorException(err.message);
    }
  }

  /**
   * Cập nhật đơn giá một nguyên liệu tại siêu thị cụ thể (kèm ghi nhận IP thật)
   */
  async updateStorePrice(
    body: { ingredientId: number; storeCode: string; newPrice: number },
    adminUserId: number,
    clientIp: string = '127.0.0.1'
  ) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_UpdateStorePrice @IngredientId = @0, @StoreCode = @1, @NewPrice = @2, @AdminUserId = @3`,
        [body.ingredientId, body.storeCode, body.newPrice, adminUserId]
      );
      await this.writeAuditLog(
        adminUserId,
        'UPDATE_STORE_PRICE',
        'Store_Prices',
        `${body.ingredientId}-${body.storeCode}`,
        `Cập nhật giá ${body.storeCode}: ${Number(body.newPrice).toLocaleString('vi-VN')}đ`,
        clientIp
      );
      return { success: true, message: rows[0]?.Message || 'Cập nhật giá thành công!' };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  /**
   * Điều chỉnh hàng loạt giá thị trường theo % biến động (VD: +5% hoặc -3% theo siêu thị / danh mục)
   */
  async bulkAdjustStorePrices(
    body: { storeCode: string; category?: string; percentChange: number },
    adminUserId: number,
    clientIp: string = '127.0.0.1'
  ) {
    const pct = Number(body.percentChange);
    if (isNaN(pct) || pct === 0 || pct < -50 || pct > 100) {
      throw new BadRequestException('Tỷ lệ điều chỉnh giá phải nằm trong khoảng -50% đến +100% và khác 0.');
    }
    const multiplier = 1 + pct / 100;
    try {
      const storeFilter = body.storeCode && body.storeCode !== 'ALL' ? body.storeCode : null;
      const catFilter = body.category && body.category !== 'ALL' ? body.category : null;

      await this.dataSource.query(
        `UPDATE sp
         SET sp.PriceVND = ROUND((sp.PriceVND * @0) / 500.0, 0) * 500,
             sp.LastUpdated = SYSUTCDATETIME()
         FROM Store_Prices sp
         INNER JOIN Store_Locations s ON sp.StoreId = s.StoreId
         INNER JOIN Ingredients i ON sp.IngredientId = i.IngredientId
         WHERE (@1 IS NULL OR s.StoreCode = @1)
           AND (@2 IS NULL OR i.Category = @2)
           AND i.IsDeleted = 0`,
        [multiplier, storeFilter, catFilter]
      );

      await this.writeAuditLog(
        adminUserId,
        'BULK_ADJUST_PRICES',
        'Store_Prices',
        `${storeFilter || 'ALL'}-${catFilter || 'ALL'}`,
        `Điều chỉnh giá hàng loạt ${pct > 0 ? '+' : ''}${pct}% cho siêu thị ${storeFilter || 'Tất cả'} / nhóm ${catFilter || 'Tất cả'}`,
        clientIp
      );

      return {
        success: true,
        message: `Đã điều chỉnh giá thị trường ${pct > 0 ? '+' : ''}${pct}% thành công!`,
      };
    } catch (err: any) {
      throw new BadRequestException(err.message || 'Lỗi khi điều chỉnh giá hàng loạt');
    }
  }

  /**
   * Lấy hàng đợi hóa đơn OCR quét từ người dùng chờ Admin kiểm duyệt
   */
  async getReceiptApprovalQueue() {
    try {
      const rows = await this.dataSource.query(
        `SELECT TOP 30
          t.TransactionId,
          t.UserId,
          ISNULL(u.FullName, N'Người dùng SmartMeal') as UserFullName,
          ISNULL(u.Email, 'user@smartmeal.vn') as UserEmail,
          t.TransactionDate,
          t.AmountVND,
          t.ReceiptImageUrl,
          t.OcrDetectedDetails,
          t.Notes,
          ISNULL(t.ApprovalStatus, 'Pending') as ApprovalStatus,
          ISNULL(sl.StoreName, N'Bách Hóa Xanh') as StoreName,
          ISNULL(sl.StoreCode, 'BHX') as StoreCode
        FROM Budget_Transactions t
        LEFT JOIN Users u ON t.UserId = u.UserId
        LEFT JOIN Store_Locations sl ON t.StoreId = sl.StoreId
        WHERE t.IsDeleted = 0
        ORDER BY t.TransactionDate DESC`
      );

      return { success: true, data: rows };
    } catch (err: any) {
      throw new InternalServerErrorException(err.message);
    }
  }

  /**
   * Phê duyệt hoặc Từ chối hóa đơn OCR & Đồng bộ giá vào Store_Prices
   */
  async reviewReceiptQueue(
    transactionId: number,
    body: {
      decision: 'Approved' | 'Rejected';
      ingredientId?: number;
      storeCode?: string;
      newPrice?: number;
    },
    adminUserId: number
  ) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_ReviewReceiptQueue
          @TransactionId = @0,
          @Decision = @1,
          @IngredientId = @2,
          @StoreCode = @3,
          @NewPrice = @4,
          @AdminUserId = @5`,
        [
          transactionId,
          body.decision,
          body.ingredientId || null,
          body.storeCode || null,
          body.newPrice || null,
          adminUserId,
        ]
      );
      return {
        success: true,
        message: rows[0]?.Message || 'Đã xử lý duyệt hóa đơn OCR!',
      };
    } catch (err: any) {
      throw new BadRequestException(err.message || 'Lỗi khi duyệt hóa đơn OCR');
    }
  }

  /**
   * Lấy từ điển dịch từ viết tắt hóa đơn siêu thị (OCR_Dictionary)
   */
  async getOcrDictionary() {
    try {
      const rows = await this.dataSource.query(
        `SELECT * FROM OCR_Dictionary ORDER BY DictId DESC`
      );
      return { success: true, data: rows };
    } catch (err: any) {
      throw new InternalServerErrorException(err.message);
    }
  }

  /**
   * Thêm quy tắc mới vào từ điển OCR_Dictionary
   */
  async addOcrDictionary(
    body: {
      rawKeyword: string;
      cleanIngredientName: string;
      defaultCategory?: string;
      defaultStorageZone?: string;
      defaultUnit?: string;
      defaultExpiryDays?: number;
      storeChain?: string;
    },
    adminUserId: number
  ) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_UpsertOcrDictionary
          @RawKeyword = @0,
          @CleanIngredientName = @1,
          @DefaultCategory = @2,
          @DefaultStorageZone = @3,
          @DefaultUnit = @4,
          @DefaultExpiryDays = @5,
          @StoreChain = @6,
          @AdminUserId = @7`,
        [
          body.rawKeyword,
          body.cleanIngredientName,
          body.defaultCategory || 'Thịt cá',
          body.defaultStorageZone || 'CHILLER',
          body.defaultUnit || 'g',
          Number(body.defaultExpiryDays) || 3,
          body.storeChain || 'Tất cả siêu thị',
          adminUserId,
        ]
      );
      return {
        success: true,
        message: rows[0]?.Message || 'Đã thêm từ khóa vào Từ điển OCR!',
      };
    } catch (err: any) {
      throw new BadRequestException(err.message || 'Lỗi khi lưu từ điển OCR');
    }
  }

  /**
   * Xóa từ khóa khỏi OCR_Dictionary
   */
  async deleteOcrDictionary(dictId: number, adminUserId: number) {
    try {
      await this.dataSource.query(`DELETE FROM OCR_Dictionary WHERE DictId = @0`, [dictId]);
      await this.dataSource.query(
        `INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
         VALUES (@0, 'DELETE_OCR_DICT', 'OCR_Dictionary', @1, N'Xóa từ khóa viết tắt OCR', '127.0.0.1', SYSUTCDATETIME())`,
        [adminUserId, String(dictId)]
      );
      return { success: true, message: 'Đã xóa quy tắc từ điển OCR!' };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  // =========================================================================
  // PHÂN HỆ 5: QUẢN TRỊ NGƯỜI DÙNG & THỂ CHẤT (USERS & PROFILES)
  // =========================================================================

  /**
   * Danh sách người dùng phân trang kết hợp tìm kiếm, lọc và sắp xếp động
   * Tự động fallback sang truy vấn SQL trực tiếp nếu Stored Procedure gặp lỗi
   */
  async getUsersPaged(params: {
    search?: string;
    role?: string;
    status?: string;
    sortBy?: string;
    sortOrder?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, Number(params.page) || 1);
    const pageSize = params.pageSize !== undefined ? Number(params.pageSize) : 10;
    const effectiveSize = pageSize === 0 ? 1000 : Math.max(1, pageSize);
    const offset = (page - 1) * effectiveSize;
    const search = params.search?.trim() || null;
    const role = params.role && params.role !== 'ALL' ? params.role : null;
    const status = params.status && params.status !== 'ALL' ? params.status : null;

    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_GetUsers_Paged 
          @Search = @0, 
          @Role = @1, 
          @Status = @2, 
          @SortBy = @3,
          @SortOrder = @4,
          @Page = @5, 
          @PageSize = @6`,
        [
          search,
          role,
          status,
          params.sortBy || 'UserId',
          params.sortOrder || 'DESC',
          page,
          pageSize,
        ]
      );

      const totalCount = rows.length > 0 ? Number(rows[0].TotalCount || rows.length) : 0;
      const totalPages = rows.length > 0 ? Number(rows[0].TotalPages || Math.max(1, Math.ceil(totalCount / effectiveSize))) : 1;

      return {
        success: true,
        data: rows,
        pagination: { totalCount, currentPage: page, pageSize, totalPages },
      };
    } catch {
      // Fallback trực tiếp vào bảng Users & User_Health_Profiles (100% dữ liệu thật từ SQL Server)
      const countRes = await this.dataSource.query(
        `SELECT COUNT(*) AS TotalCount
         FROM Users u
         WHERE u.IsDeleted = 0
           AND (@0 IS NULL OR u.FullName LIKE N'%' + @0 + N'%' OR u.Email LIKE N'%' + @0 + N'%' OR u.PhoneNumber LIKE N'%' + @0 + N'%')
           AND (@1 IS NULL OR u.Role = @1)
           AND (@2 IS NULL OR u.Status = @2)`,
        [search, role, status]
      );
      const totalCount = Number(countRes[0]?.TotalCount || 0);
      const totalPages = Math.max(1, Math.ceil(totalCount / effectiveSize));

      const sortColMap: Record<string, string> = {
        UserId: 'u.UserId',
        FullName: 'u.FullName',
        Email: 'u.Email',
        Role: 'u.Role',
        Status: 'u.Status',
        CreatedAt: 'u.CreatedAt',
      };
      const orderBy = sortColMap[params.sortBy || 'UserId'] || 'u.UserId';
      const orderDir = params.sortOrder === 'ASC' ? 'ASC' : 'DESC';

      const rows = await this.dataSource.query(
        `SELECT
           u.UserId,
           u.Email,
           u.FullName,
           u.PhoneNumber,
           u.Role,
           u.Status,
           u.CreatedAt,
           p.Gender,
           p.Age,
           p.HeightCm,
           p.WeightKg,
           p.Goal,
           p.TargetCalories,
           p.TargetProteinG,
           p.WeeklyBudgetVND
         FROM Users u
         LEFT JOIN User_Health_Profiles p ON u.UserId = p.UserId
         WHERE u.IsDeleted = 0
           AND (@0 IS NULL OR u.FullName LIKE N'%' + @0 + N'%' OR u.Email LIKE N'%' + @0 + N'%' OR u.PhoneNumber LIKE N'%' + @0 + N'%')
           AND (@1 IS NULL OR u.Role = @1)
           AND (@2 IS NULL OR u.Status = @2)
         ORDER BY ${orderBy} ${orderDir}
         OFFSET @3 ROWS FETCH NEXT @4 ROWS ONLY`,
        [search, role, status, offset, effectiveSize]
      );

      return {
        success: true,
        data: rows,
        pagination: { totalCount, currentPage: page, pageSize, totalPages },
      };
    }
  }

  /**
   * Tạo tài khoản người dùng hoặc quản trị viên mới
   */
  async createUser(
    payload: {
      fullName: string;
      email: string;
      phoneNumber?: string;
      password?: string;
      role?: 'Admin' | 'User';
    },
    adminUserId: number,
    clientIp: string = '127.0.0.1'
  ) {
    try {
      if (!payload.email || !payload.email.trim()) {
        throw new BadRequestException('Email không được để trống!');
      }
      if (!payload.fullName || !payload.fullName.trim()) {
        throw new BadRequestException('Họ và tên không được để trống!');
      }
      const rawPassword = payload.password && payload.password.trim() ? payload.password.trim() : 'SmartMeal@2026';
      const passwordHash = this.hashPassword(rawPassword);
      const role = payload.role === 'Admin' ? 'Admin' : 'User';

      const rows = await this.dataSource.query(
        `EXEC sp_Admin_CreateUser 
          @FullName = @0, 
          @Email = @1, 
          @PhoneNumber = @2, 
          @PasswordHash = @3, 
          @Role = @4, 
          @AdminUserId = @5`,
        [
          payload.fullName.trim(),
          payload.email.trim(),
          payload.phoneNumber?.trim() || null,
          passwordHash,
          role,
          adminUserId
        ]
      );
      await this.patchLatestAuditIp(adminUserId, clientIp);

      return {
        success: true,
        message: rows[0]?.Message || 'Tạo tài khoản người dùng mới thành công!',
        data: {
          userId: rows[0]?.NewUserId,
          email: payload.email.trim(),
          fullName: payload.fullName.trim(),
          role,
        }
      };
    } catch (err: any) {
      throw new BadRequestException(err.message || 'Lỗi khi tạo tài khoản người dùng');
    }
  }

  /**
   * Cập nhật trạng thái tài khoản (Active, Locked, Suspended)
   * Chống tự khóa tài khoản Admin đang đăng nhập
   */
  async updateUserStatus(targetUserId: number, newStatus: string, adminUserId: number, reason?: string, clientIp: string = '127.0.0.1') {
    try {
      if (targetUserId === adminUserId && newStatus === 'Locked') {
        throw new BadRequestException('Bảo mật hệ thống: Bạn không thể tự khóa tài khoản quản trị của chính mình.');
      }

      const rows = await this.dataSource.query(
        `EXEC sp_Admin_ToggleUserStatus @TargetUserId = @0, @NewStatus = @1, @AdminUserId = @2, @Reason = @3`,
        [targetUserId, newStatus, adminUserId, reason || null]
      );
      await this.patchLatestAuditIp(adminUserId, clientIp);
      return { success: true, message: rows[0]?.Message || 'Cập nhật trạng thái thành công!' };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  /**
   * Cập nhật vai trò / Phân quyền tài khoản (User, Admin)
   * Chống tự hạ quyền tài khoản Admin đang đăng nhập
   */
  async updateUserRole(targetUserId: number, newRole: string, adminUserId: number, reason?: string, clientIp: string = '127.0.0.1') {
    try {
      if (newRole !== 'User' && newRole !== 'Admin') {
        throw new BadRequestException('Vai trò không hợp lệ. Chỉ chấp nhận User hoặc Admin.');
      }

      if (targetUserId === adminUserId && newRole === 'User') {
        throw new BadRequestException('Bảo mật hệ thống: Bạn không thể tự hạ quyền quản trị của chính mình.');
      }

      const rows = await this.dataSource.query(
        `EXEC sp_Admin_UpdateUserRole @TargetUserId = @0, @NewRole = @1, @AdminUserId = @2, @Reason = @3`,
        [targetUserId, newRole, adminUserId, reason || null]
      );
      await this.patchLatestAuditIp(adminUserId, clientIp);

      return {
        success: true,
        message: rows[0]?.Message || `Đã phân quyền tài khoản thành ${newRole === 'Admin' ? 'Quản Trị Viên (Admin)' : 'Người Dùng (User)'} thành công!`
      };
    } catch (err: any) {
      throw new BadRequestException(err.message || 'Lỗi khi cập nhật vai trò');
    }
  }

  /**
   * Đặt lại mật khẩu tài khoản (có hỗ trợ mật khẩu do admin chỉ định hoặc mặc định)
   * Tuyệt đối không ghi mật khẩu plain-text vào Audit Log
   */
  async resetUserPassword(targetUserId: number, adminUserId: number, newPassword?: string, reason?: string, clientIp: string = '127.0.0.1') {
    try {
      const rawPassword = newPassword && newPassword.trim() ? newPassword.trim() : '123456';
      const newHash = this.hashPassword(rawPassword);

      const rows = await this.dataSource.query(
        `EXEC sp_Admin_ResetPassword @TargetUserId = @0, @NewPasswordHash = @1, @AdminUserId = @2, @Reason = @3`,
        [targetUserId, newHash, adminUserId, reason || null]
      );
      await this.patchLatestAuditIp(adminUserId, clientIp);

      return { 
        success: true, 
        message: rows[0]?.Message || 'Đã đặt lại mật khẩu thành công!',
        tempPassword: rawPassword
      };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  // =========================================================================
  // PHÂN HỆ 6: NHẬT KÝ KIỂM TOÁN (AUDIT LOGS)
  // =========================================================================

  /**
   * Lấy nhật ký kiểm toán phân trang (100% dữ liệu thật từ Audit_Logs, tự động fallback SQL nếu SP thiếu)
   */
  async getAuditLogsPaged(params: {
    search?: string;
    entityName?: string;
    action?: string;
    fromDate?: string;
    toDate?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = Math.max(1, Number(params.page) || 1);
    const pageSize = Math.max(1, Math.min(100, Number(params.pageSize) || 15));
    const offset = (page - 1) * pageSize;
    const search = params.search?.trim() || null;
    const entityName = params.entityName && params.entityName !== 'ALL' ? params.entityName.trim() : null;
    const action = params.action && params.action !== 'ALL' ? params.action.trim() : null;
    const fromDate = this.normalizeAuditDate(params.fromDate, false);
    const toDate = this.normalizeAuditDate(params.toDate, true);

    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_GetAuditLogs_Paged
          @Search = @0,
          @EntityName = @1,
          @Action = @2,
          @FromDate = @3,
          @ToDate = @4,
          @Page = @5,
          @PageSize = @6`,
        [search, entityName, action, fromDate, toDate, page, pageSize]
      );

      const totalCount = rows.length > 0 ? Number(rows[0].TotalCount || rows.length) : 0;
      const totalPages = rows.length > 0 ? Number(rows[0].TotalPages || Math.max(1, Math.ceil(totalCount / pageSize))) : Math.max(1, Math.ceil(totalCount / pageSize));

      return {
        success: true,
        data: rows,
        pagination: { totalCount, currentPage: page, pageSize, totalPages },
      };
    } catch {
      const dateFilter = `
           AND (@3 IS NULL OR l.LoggedAt >= @3)
           AND (@4 IS NULL OR l.LoggedAt < @4)`;
      const countRes = await this.dataSource.query(
        `SELECT COUNT(*) AS TotalCount
         FROM Audit_Logs l
         LEFT JOIN Users u ON l.UserId = u.UserId
         WHERE (@0 IS NULL OR u.FullName LIKE N'%' + @0 + N'%' OR u.Email LIKE N'%' + @0 + N'%' OR l.NewValues LIKE N'%' + @0 + N'%' OR l.OldValues LIKE N'%' + @0 + N'%' OR l.Action LIKE N'%' + @0 + N'%' OR l.EntityName LIKE N'%' + @0 + N'%' OR l.IpAddress LIKE '%' + @0 + '%')
           AND (@1 IS NULL OR l.EntityName = @1)
           AND (@2 IS NULL OR l.Action LIKE N'%' + @2 + N'%')${dateFilter}`,
        [search, entityName, action, fromDate, toDate]
      );
      const totalCount = Number(countRes[0]?.TotalCount || 0);
      const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      const rows = await this.dataSource.query(
        `SELECT l.LogId, l.UserId,
           ISNULL(u.FullName, N'Hệ thống / Ẩn danh') AS UserFullName,
           ISNULL(u.Email, 'system') AS UserEmail,
           ISNULL(u.Role, 'System') AS ActorRole,
           l.Action, l.EntityName, l.EntityId, l.OldValues, l.NewValues,
           NULLIF(l.IpAddress, '') AS IpAddress, l.LoggedAt
         FROM Audit_Logs l
         LEFT JOIN Users u ON l.UserId = u.UserId
         WHERE (@0 IS NULL OR u.FullName LIKE N'%' + @0 + N'%' OR u.Email LIKE N'%' + @0 + N'%' OR l.NewValues LIKE N'%' + @0 + N'%' OR l.OldValues LIKE N'%' + @0 + N'%' OR l.Action LIKE N'%' + @0 + N'%' OR l.EntityName LIKE N'%' + @0 + N'%' OR l.IpAddress LIKE '%' + @0 + '%')
           AND (@1 IS NULL OR l.EntityName = @1)
           AND (@2 IS NULL OR l.Action LIKE N'%' + @2 + N'%')${dateFilter}
         ORDER BY l.LoggedAt DESC, l.LogId DESC
         OFFSET @5 ROWS FETCH NEXT @6 ROWS ONLY`,
        [search, entityName, action, fromDate, toDate, offset, pageSize]
      );
      return { success: true, data: rows, pagination: { totalCount, currentPage: page, pageSize, totalPages } };
    }
  }

  // =========================================================================
  // PHÂN HỆ QUẢN LÝ KHO MÓN ĂN & CÔNG THỨC (RECIPES - FULL CRUD + AI SOẠN MÓN)
  // =========================================================================

  /**
   * Tạo món ăn mới kèm công thức và cách nấu vào MS SQL Server 2019
   * Đồng bộ tự động hiển thị sang cả Admin & User (CreatedByUserId = NULL => món chuẩn kho chung)
   */
  async createRecipe(
    payload: {
      recipeName: string;
      recipeCode?: string;
      cuisine?: string;
      mealType?: string;
      totalCalories?: number;
      totalProteinG?: number;
      totalCarbsG?: number;
      totalFatG?: number;
      estimatedCostVND?: number;
      cookingTimeMinutes?: number;
      difficulty?: string;
      isVegetarian?: boolean;
      cookingInstructions?: string;
      ingredients?: Array<{ name: string; amount: number; unit: string; notes?: string }>;
    },
    adminUserId: number,
    clientIp: string = '127.0.0.1'
  ) {
    try {
      if (!payload.recipeName || !payload.recipeName.trim()) {
        throw new BadRequestException('Tên món ăn không được để trống!');
      }

      const ingredientsJson = payload.ingredients && payload.ingredients.length > 0
        ? JSON.stringify(payload.ingredients)
        : null;

      let createdData: any = null;
      try {
        const result = await this.dataSource.query(
          `EXEC sp_Admin_CreateRecipe
            @RecipeName = @0,
            @RecipeCode = @1,
            @Cuisine = @2,
            @MealType = @3,
            @TotalCalories = @4,
            @TotalProteinG = @5,
            @TotalCarbsG = @6,
            @TotalFatG = @7,
            @EstimatedCostVND = @8,
            @CookingTimeMinutes = @9,
            @Difficulty = @10,
            @IsVegetarian = @11,
            @CookingInstructions = @12,
            @IngredientsJson = @13,
            @AdminUserId = @14`,
          [
            payload.recipeName.trim(),
            payload.recipeCode || null,
            payload.cuisine || 'Vietnam',
            payload.mealType || 'Lunch',
            Number(payload.totalCalories) || 0,
            Number(payload.totalProteinG) || 0,
            Number(payload.totalCarbsG) || 0,
            Number(payload.totalFatG) || 0,
            Number(payload.estimatedCostVND) || 0,
            Number(payload.cookingTimeMinutes) || 15,
            payload.difficulty || 'Easy',
            payload.isVegetarian ? 1 : 0,
            payload.cookingInstructions || 'Chế biến lửa vừa 15-20 phút đến khi chín tới.',
            ingredientsJson,
            adminUserId,
          ]
        );
        createdData = result && result.length > 0 ? result[0] : null;
        await this.patchLatestAuditIp(adminUserId, clientIp);
      } catch {
        // Fallback chèn trực tiếp vào bảng Recipes + Recipe_Ingredients
        const code = payload.recipeCode?.trim() || `REC_${Date.now().toString().slice(-6)}`;
        const inserted = await this.dataSource.query(
          `INSERT INTO Recipes (
             RecipeCode, RecipeName, Cuisine, MealType,
             TotalCalories, TotalProteinG, TotalCarbsG, TotalFatG,
             EstimatedCostVND, CookingTimeMinutes, Difficulty,
             IsVegetarian, CookingInstructions, IsDeleted, CreatedAt
           )
           OUTPUT INSERTED.RecipeId, INSERTED.RecipeCode, INSERTED.RecipeName
           VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8, @9, @10, @11, @12, 0, SYSUTCDATETIME())`,
          [
            code,
            payload.recipeName.trim(),
            payload.cuisine || 'Vietnam',
            payload.mealType || 'Lunch',
            Number(payload.totalCalories) || 0,
            Number(payload.totalProteinG) || 0,
            Number(payload.totalCarbsG) || 0,
            Number(payload.totalFatG) || 0,
            Number(payload.estimatedCostVND) || 0,
            Number(payload.cookingTimeMinutes) || 15,
            payload.difficulty || 'Easy',
            payload.isVegetarian ? 1 : 0,
            payload.cookingInstructions || 'Chế biến lửa vừa 15-20 phút đến khi chín tới.',
          ]
        );
        createdData = inserted[0];
        if (createdData?.RecipeId && payload.ingredients && payload.ingredients.length > 0) {
          await this.syncRecipeIngredients(createdData.RecipeId, payload.ingredients);
        }
        await this.writeAuditLog(
          adminUserId,
          'CREATE_RECIPE',
          'Recipes',
          String(createdData?.RecipeId || 0),
          `Thêm món mới vào kho chung: ${payload.recipeName.trim()} (${Number(payload.estimatedCostVND) || 0}đ)`,
          clientIp
        );
      }

      return {
        success: true,
        message: 'Thêm món ăn mới và công thức vào kho SQL thành công!',
        data: createdData,
      };
    } catch (err: any) {
      throw new BadRequestException(err.message || 'Lỗi khi tạo món ăn mới');
    }
  }

  /**
   * Đồng bộ danh sách nguyên liệu của món ăn vào bảng Recipe_Ingredients (tự tìm hoặc tạo nguyên liệu)
   */
  private async syncRecipeIngredients(
    recipeId: number,
    ingredients: Array<{ name: string; amount: number; unit: string; notes?: string }>
  ) {
    await this.dataSource.query(`DELETE FROM Recipe_Ingredients WHERE RecipeId = @0`, [recipeId]);
    for (const ing of ingredients) {
      const cleanName = String(ing.name || '').trim();
      if (!cleanName) continue;
      let ingRows = await this.dataSource.query(
        `SELECT TOP 1 IngredientId FROM Ingredients WHERE LOWER(IngredientName) = LOWER(@0) AND IsDeleted = 0`,
        [cleanName]
      );
      let ingredientId = ingRows[0]?.IngredientId;
      if (!ingredientId) {
        const createdIng = await this.dataSource.query(
          `INSERT INTO Ingredients (IngredientCode, IngredientName, Category, BaseUnit, CaloriesPer100g, ProteinPer100g, CarbsPer100g, FatPer100g, IsVegetarian, IsDeleted)
           OUTPUT INSERTED.IngredientId
           VALUES (@0, @1, N'Nguyên liệu món ăn', @2, 100, 5, 10, 2, 0, 0)`,
          [`ING_${Date.now().toString().slice(-5)}_${Math.floor(Math.random() * 99)}`, cleanName, ing.unit || 'g']
        );
        ingredientId = createdIng[0]?.IngredientId;
      }
      if (ingredientId) {
        await this.dataSource.query(
          `INSERT INTO Recipe_Ingredients (RecipeId, IngredientId, QuantityAmount, Unit, Notes)
           VALUES (@0, @1, @2, @3, @4)`,
          [recipeId, ingredientId, Number(ing.amount) || 100, ing.unit || 'g', ing.notes || null]
        );
      }
    }
  }

  /**
   * Cập nhật món ăn và công thức trong kho chung (đồng bộ ngay lập tức sang giao diện User)
   */
  async updateRecipe(
    recipeId: number,
    payload: {
      recipeName?: string;
      cuisine?: string;
      mealType?: string;
      totalCalories?: number;
      totalProteinG?: number;
      totalCarbsG?: number;
      totalFatG?: number;
      estimatedCostVND?: number;
      cookingTimeMinutes?: number;
      difficulty?: string;
      isVegetarian?: boolean;
      cookingInstructions?: string;
      ingredients?: Array<{ name: string; amount: number; unit: string; notes?: string }>;
    },
    adminUserId: number,
    clientIp: string = '127.0.0.1'
  ) {
    try {
      const existing = await this.dataSource.query(
        `SELECT RecipeId, RecipeName, EstimatedCostVND, TotalCalories FROM Recipes WHERE RecipeId = @0 AND IsDeleted = 0`,
        [recipeId]
      );
      if (!existing || existing.length === 0) {
        throw new NotFoundException(`Không tìm thấy món ăn #${recipeId}`);
      }

      const oldInfo = `${existing[0].RecipeName} (${existing[0].EstimatedCostVND}đ, ${existing[0].TotalCalories} kcal)`;

      await this.dataSource.query(
        `UPDATE Recipes
         SET RecipeName = COALESCE(@1, RecipeName),
             Cuisine = COALESCE(@2, Cuisine),
             MealType = COALESCE(@3, MealType),
             TotalCalories = COALESCE(@4, TotalCalories),
             TotalProteinG = COALESCE(@5, TotalProteinG),
             TotalCarbsG = COALESCE(@6, TotalCarbsG),
             TotalFatG = COALESCE(@7, TotalFatG),
             EstimatedCostVND = COALESCE(@8, EstimatedCostVND),
             CookingTimeMinutes = COALESCE(@9, CookingTimeMinutes),
             Difficulty = COALESCE(@10, Difficulty),
             IsVegetarian = COALESCE(@11, IsVegetarian),
             CookingInstructions = COALESCE(@12, CookingInstructions)
         WHERE RecipeId = @0`,
        [
          recipeId,
          payload.recipeName?.trim() || null,
          payload.cuisine || null,
          payload.mealType || null,
          payload.totalCalories !== undefined ? Number(payload.totalCalories) : null,
          payload.totalProteinG !== undefined ? Number(payload.totalProteinG) : null,
          payload.totalCarbsG !== undefined ? Number(payload.totalCarbsG) : null,
          payload.totalFatG !== undefined ? Number(payload.totalFatG) : null,
          payload.estimatedCostVND !== undefined ? Number(payload.estimatedCostVND) : null,
          payload.cookingTimeMinutes !== undefined ? Number(payload.cookingTimeMinutes) : null,
          payload.difficulty || null,
          payload.isVegetarian !== undefined ? (payload.isVegetarian ? 1 : 0) : null,
          payload.cookingInstructions || null,
        ]
      );

      if (Array.isArray(payload.ingredients) && payload.ingredients.length > 0) {
        await this.syncRecipeIngredients(recipeId, payload.ingredients);
      }

      await this.writeAuditLog(
        adminUserId,
        'UPDATE_RECIPE',
        'Recipes',
        String(recipeId),
        `Cập nhật món: ${payload.recipeName || existing[0].RecipeName} (${payload.estimatedCostVND ?? existing[0].EstimatedCostVND}đ, ${payload.totalCalories ?? existing[0].TotalCalories} kcal)`,
        clientIp,
        oldInfo
      );

      return {
        success: true,
        message: 'Đã cập nhật món ăn & công thức thành công (đồng bộ cả Admin và User)!',
      };
    } catch (err: any) {
      if (err instanceof NotFoundException) throw err;
      throw new BadRequestException(err.message || 'Lỗi khi cập nhật món ăn');
    }
  }

  /**
   * Xóa mềm món ăn khỏi kho chung (đồng bộ ẩn khỏi cả Admin & User)
   */
  async deleteRecipe(recipeId: number, adminUserId: number, clientIp: string = '127.0.0.1') {
    try {
      const existing = await this.dataSource.query(
        `SELECT RecipeId, RecipeName FROM Recipes WHERE RecipeId = @0 AND IsDeleted = 0`,
        [recipeId]
      );
      if (!existing || existing.length === 0) {
        throw new NotFoundException(`Không tìm thấy món ăn #${recipeId}`);
      }

      await this.dataSource.query(
        `UPDATE Recipes SET IsDeleted = 1 WHERE RecipeId = @0`,
        [recipeId]
      );

      await this.writeAuditLog(
        adminUserId,
        'DELETE_RECIPE',
        'Recipes',
        String(recipeId),
        `Xóa mềm món ăn khỏi kho chung: ${existing[0].RecipeName}`,
        clientIp
      );

      return {
        success: true,
        message: `Đã xóa món "${existing[0].RecipeName}" khỏi kho dữ liệu!`,
      };
    } catch (err: any) {
      if (err instanceof NotFoundException) throw err;
      throw new BadRequestException(err.message || 'Lỗi khi xóa món ăn');
    }
  }

  /**
   * AI Trợ lý Soạn Công Thức THẬT cho Admin (dùng Gemini AI + danh sách món & bảng giá thật từ SQL)
   * - Nếu Admin để trống tên món: AI tự chọn 1 món ăn có thật, ngon, nấu được, KHÔNG trùng với các món đã có trong SQL
   * - Nếu Admin nhập tên món: AI soạn công thức chi tiết, Macro thật, nguyên liệu định lượng & giá chợ cho đúng món đó
   */
  async aiGenerateRecipe(body: {
    dishName?: string;
    mealType?: string;
    isVegetarian?: boolean;
    cuisine?: string;
    excludeNames?: string[];
  }) {
    const dishName = (body.dishName || '').trim();
    const apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_KEY || '';
    if (!apiKey) {
      throw new BadRequestException('Chưa cấu hình GEMINI_API_KEY trong backend/.env để gọi AI thật!');
    }

    // 1. Lấy danh sách món đã có trong SQL + các món vừa gợi ý để AI KHÔNG tạo trùng
    let existingDishNames: string[] = Array.isArray(body.excludeNames)
      ? body.excludeNames.map((n) => String(n || '').trim()).filter(Boolean)
      : [];
    try {
      const existing = await this.dataSource.query(
        `SELECT RecipeName FROM Recipes WHERE IsDeleted = 0`
      );
      existingDishNames = Array.from(
        new Set([
          ...existingDishNames,
          ...existing.map((r: any) => String(r.RecipeName || '').trim()).filter(Boolean),
        ])
      );
    } catch {}

    // 2. Lấy mẫu giá thị trường thật từ SQL để AI ước tính chi phí sát thực tế nhất
    let priceRefText = '';
    try {
      const prices = await this.dataSource.query(`
        SELECT TOP 25 i.IngredientName, AVG(p.PriceVND) AS AvgPrice, i.BaseUnit
        FROM Store_Prices p
        JOIN Ingredients i ON p.IngredientId = i.IngredientId
        WHERE i.IsDeleted = 0
        GROUP BY i.IngredientName, i.BaseUnit
      `);
      if (prices.length > 0) {
        priceRefText = prices
          .map((r: any) => `${r.IngredientName}: ~${Math.round(Number(r.AvgPrice)).toLocaleString('vi-VN')}đ/${r.BaseUnit || 'kg'}`)
          .join('; ');
      }
    } catch {}

    const mealLabel =
      body.mealType === 'Breakfast' ? 'Bữa Sáng (Breakfast)'
      : body.mealType === 'Dinner' ? 'Bữa Tối (Dinner)'
      : body.mealType === 'Snack' ? 'Bữa Phụ (Snack)'
      : 'Bữa Trưa (Lunch)';

    // Chọn ngẫu nhiên phong cách ẩm thực đời thường / đặc sản Việt Nam (KHÔNG ép kiểu gym/eat-clean)
    const meatThemes = [
      'Món nước đặc sản 3 miền Việt Nam (phở bò, bún bò Huế, mì Quảng, hủ tiếu Nam Vang, bún riêu cua, bánh canh cua, bún mắm, bún thái)',
      'Món cơm gia đình Việt Nam đậm đà (thịt kho tàu, cá kho tộ, sườn xào chua ngọt, gà kho gừng, thịt rang cháy cạnh, trứng đúc thịt)',
      'Món cá sông / cá biển dân dã (canh chua cá lóc, cá diêu hồng chiên xù sốt cà, cá nục kho mía, cá thu sốt cà chua, cá bống kho tiêu)',
      'Món bò / bê truyền thống (bò kho bánh mì, bò lúc lắc, bò xào hành cần, phở cuốn bò, bún bò Nam Bộ)',
      'Món ăn sáng / ăn trưa đường phố Việt Nam (cơm tấm sườn bì chả, bánh mì thịt chả, bánh cuốn nóng, xôi xéo gà xé, bún chả Hà Nội, bánh ướt thịt nướng)',
      'Món hải sản đời thường (mực xào chua ngọt, tôm rim mặn ngọt, nghêu hấp sả ớt, cháo hàu sữa, miến xào cua)',
      'Món canh & rau ăn kèm cơm nhà (canh cua rau đay mồng tơi, canh bí đỏ xương hầm, canh khổ qua nhồi thịt, rau muống xào tỏi thịt bò)',
      'Món gỏi / cuốn / bánh mặn dân dã (gỏi cuốn tôm thịt, bánh xèo miền Tây, gỏi ngó sen tôm thịt, nem nướng cuốn bánh tráng)',
      'Món cơm chiên / mì xào / cháo phổ thông (cơm chiên Dương Châu, mì xào giòn hải sản, cháo sườn sụn, cháo lòng, hủ tiếu xào)',
      'Món Á quen thuộc ở Việt Nam (cơm trộn bibimbap, mì Ý sốt bò bằm, cơm cà ri Nhật, pad Thái tôm, gà sốt teriyaki)',
    ];
    const vegThemes = [
      'Món nước chay Việt Nam (bún riêu chay, hủ tiếu chay, bún Huế chay, bánh canh nấm chay, phở chay)',
      'Món cơm nhà chay đậm đà (đậu hũ sốt cà chua, nấm đùi gà kho tiêu, cà tím kho tộ chay, mít non kho nước dừa)',
      'Món xào / canh chay dân dã (canh chua chay, rau củ kho quẹt chay, bông cải xào nấm đông cô, mướp xào giá đậu hũ)',
      'Món cuốn / bánh chay (gỏi cuốn chay, bánh xèo chay, bì cuốn chay, gỏi ngó sen chay)',
      'Món cơm chiên / cháo / xôi chay (cơm chiên thập cẩm chay, cháo nấm hạt sen, xôi đậu xanh hành phi, mì xào giòn chay)',
    ];
    const themePool = body.isVegetarian ? vegThemes : meatThemes;
    const randomTheme = themePool[Math.floor(Math.random() * themePool.length)];
    const randomSeed = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    const dishTaskInstruction = dishName
      ? `Hãy soạn công thức chi tiết, chuẩn xác cho món ăn CÓ THẬT sau: "${dishName}".`
      : `Hãy TỰ CHỌN NGẪU NHIÊN 1 món ăn CÓ THẬT đời thường / truyền thống phổ biến ở Việt Nam, ăn ngon, phù hợp cho ${mealLabel}${body.isVegetarian ? ' (100% MÓN CHAY)' : ''}.
- TUYỆT ĐỐI KHÔNG ép theo kiểu ăn kiêng/gym/eat-clean (không mặc định ức gà hay gạo lứt trừ khi món đó vốn dùng vậy). Hãy chọn món ăn tự nhiên, gần gũi như bữa ăn thật hằng ngày của người Việt.
- BẮT BUỘC theo chủ đề lần này để đảm bảo đa dạng: **${randomTheme}**.
- TUYỆT ĐỐI KHÔNG TRÙNG tên hoặc quá giống với bất kỳ món nào trong danh sách đã có sau: [${existingDishNames.slice(0, 80).join(', ')}].
- Mã ngẫu nhiên phiên tạo: ${randomSeed}.`;

    const prompt = `Bạn là Chuyên gia Dinh dưỡng Y khoa & Bếp trưởng Việt Nam cho hệ thống SmartMealVN.
${dishTaskInstruction}

Yêu cầu BẮT BUỘC:
1. Món ăn PHẢI CÓ THẬT 100% NGOÀI ĐỜI, phổ biến, ăn ngon, nấu được tại nhà. TUYỆT ĐỐI KHÔNG tự chế món ảo, không ghép nguyên liệu kỳ quặc không hợp khẩu vị. Nguyên liệu phải cụ thể (KHÔNG viết chung chung kiểu "Thịt nạc / Ức gà / Cá tươi" hay "Rau củ theo mùa" — phải ghi rõ tên cụ thể như "Thịt ba chỉ", "Cải thìa", "Cà chua", "Nấm hương tươi"...).
2. Định lượng nguyên liệu thực tế cho 1 khẩu phần người trưởng thành (đơn vị g, ml, quả, củ, thìa...).
3. Tính toán chỉ số dinh dưỡng (totalCalories, totalProteinG, totalCarbsG, totalFatG) CHÍNH XÁC theo bảng thành phần thực phẩm Việt Nam cho tổng nguyên liệu đã liệt kê (totalCalories xấp xỉ totalProteinG*4 + totalCarbsG*4 + totalFatG*9).
4. Tính chi phí 1 khẩu phần (estimatedCostVND) hợp lý sát giá chợ Việt Nam 2026 (làm tròn hàng nghìn, tham chiếu giá SQL: ${priceRefText || 'Ức gà 90k/kg, Trứng 3.5k/quả, Thịt heo 135k/kg, Rau xanh 20k/kg'}).
5. Hướng dẫn chế biến (cookingInstructions) chi tiết từng bước (Bước 1, Bước 2, Bước 3, Bước 4) rõ thời gian, nhiệt độ, cách nêm nếm để người dùng nấu theo là ăn được ngay.
6. Loại bữa: ${body.mealType || 'Lunch'} (1 trong: Breakfast, Lunch, Dinner, Snack). Ăn chay: ${body.isVegetarian ? 'true' : 'false'}.

CHỈ TRẢ VỀ ĐÚNG 1 OBJECT JSON HỢP LỆ (không markdown, không giải thích thêm):
{
  "recipeName": "Tên món ăn cụ thể có thật",
  "cuisine": "${body.cuisine || 'Vietnam'}",
  "mealType": "${body.mealType || 'Lunch'}",
  "totalCalories": 480,
  "totalProteinG": 34,
  "totalCarbsG": 52,
  "totalFatG": 14,
  "estimatedCostVND": 32000,
  "cookingTimeMinutes": 20,
  "difficulty": "Easy",
  "isVegetarian": ${body.isVegetarian ? 'true' : 'false'},
  "cookingInstructions": "Bước 1: ...\\nBước 2: ...\\nBước 3: ...\\nBước 4: ...",
  "ingredients": [
    { "name": "Tên nguyên liệu cụ thể", "amount": 150, "unit": "g", "notes": "Cách sơ chế" }
  ]
}`;

    const candidateModels = Array.from(
      new Set([
        process.env.GEMINI_MODEL || 'gemini-flash-lite-latest',
        'gemini-2.5-flash',
        'gemini-2.0-flash',
      ])
    );

    let lastError = '';
    for (const modelName of candidateModels) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: dishName ? 0.45 : 0.9,
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (!res.ok) {
          lastError = `HTTP ${res.status} (${modelName})`;
          continue;
        }

        const json: any = await res.json();
        const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const cleaned = rawText.replace(/```json\s*|```/g, '').trim();
        const parsed = JSON.parse(cleaned);

        if (!parsed?.recipeName || !Array.isArray(parsed?.ingredients) || parsed.ingredients.length === 0) {
          lastError = `JSON thiếu dữ liệu (${modelName})`;
          continue;
        }

        return {
          success: true,
          source: `GEMINI_AI (${modelName})`,
          data: {
            recipeName: String(parsed.recipeName).trim(),
            cuisine: parsed.cuisine || body.cuisine || 'Vietnam',
            mealType: parsed.mealType || body.mealType || 'Lunch',
            totalCalories: Math.max(50, Math.round(Number(parsed.totalCalories) || 450)),
            totalProteinG: Math.max(1, Math.round(Number(parsed.totalProteinG) || 25)),
            totalCarbsG: Math.max(0, Math.round(Number(parsed.totalCarbsG) || 45)),
            totalFatG: Math.max(0, Math.round(Number(parsed.totalFatG) || 12)),
            estimatedCostVND: Math.max(5000, Math.round((Number(parsed.estimatedCostVND) || 30000) / 1000) * 1000),
            cookingTimeMinutes: Math.max(5, Math.round(Number(parsed.cookingTimeMinutes) || 20)),
            difficulty: parsed.difficulty || 'Easy',
            isVegetarian: Boolean(parsed.isVegetarian ?? body.isVegetarian),
            cookingInstructions: String(parsed.cookingInstructions || '').trim(),
            ingredients: parsed.ingredients.map((i: any) => ({
              name: String(i.name || '').trim(),
              amount: Number(i.amount) || 100,
              unit: String(i.unit || 'g').trim(),
              notes: String(i.notes || '').trim(),
            })).filter((i: any) => i.name.length > 0),
          },
        };
      } catch (e: any) {
        lastError = e?.message || `Lỗi gọi ${modelName}`;
      }
    }

    throw new BadRequestException(`Không thể gọi Gemini AI thật (${lastError}). Vui lòng kiểm tra GEMINI_API_KEY hoặc thử lại sau vài giây.`);
  }

  /**
   * Đồng bộ hàng loạt danh mục món ăn chuẩn (UNIFIED_RECIPES) vào bảng Recipes trong MS SQL Server
   * Idempotent: chỉ chèn những món chưa tồn tại theo RecipeCode hoặc RecipeName (không trùng lặp)
   */
  async syncRecipeCatalog(recipes: any[], adminUserId: number, clientIp: string = '127.0.0.1') {
    if (!Array.isArray(recipes) || recipes.length === 0) {
      return { success: true, inserted: 0, message: 'Không có món ăn nào cần đồng bộ.' };
    }

    let insertedCount = 0;
    for (const item of recipes) {
      const name = String(item.name || item.recipeName || '').trim();
      const code = String(item.code || item.recipeCode || '').trim();
      if (!name) continue;

      const exists = await this.dataSource.query(
        `SELECT TOP 1 RecipeId FROM Recipes WHERE (RecipeCode = @0 AND @0 <> '') OR LOWER(RecipeName) = LOWER(@1)`,
        [code, name]
      );
      if (exists && exists.length > 0) continue;

      const inserted = await this.dataSource.query(
        `INSERT INTO Recipes (
           RecipeCode, RecipeName, Cuisine, MealType,
           TotalCalories, TotalProteinG, TotalCarbsG, TotalFatG,
           EstimatedCostVND, CookingTimeMinutes, Difficulty,
           IsVegetarian, CookingInstructions, IsDeleted, CreatedAt
         )
         OUTPUT INSERTED.RecipeId
         VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8, @9, @10, @11, @12, 0, SYSUTCDATETIME())`,
        [
          code || `REC_${Date.now().toString().slice(-6)}_${insertedCount}`,
          name,
          item.cuisine || 'Vietnam',
          item.mealType || 'Lunch',
          Number(item.calories ?? item.totalCalories ?? 400),
          Number(item.protein ?? item.totalProteinG ?? 25),
          Number(item.carbs ?? item.totalCarbsG ?? 45),
          Number(item.fat ?? item.totalFatG ?? 10),
          Number(item.cost ?? item.estimatedCostVND ?? 30000),
          Number(item.cookingTimeMinutes ?? 20),
          item.difficulty === 'Dễ nấu' ? 'Easy' : item.difficulty === 'Trung bình' ? 'Medium' : item.difficulty || 'Easy',
          item.isVegetarian ? 1 : 0,
          item.instructions || item.cookingInstructions || 'Chế biến lửa vừa 15-20 phút đến khi chín tới.',
        ]
      );

      const newId = inserted[0]?.RecipeId;
      if (newId && Array.isArray(item.ingredients) && item.ingredients.length > 0) {
        await this.syncRecipeIngredients(newId, item.ingredients);
      }
      insertedCount++;
    }

    if (insertedCount > 0) {
      await this.writeAuditLog(
        adminUserId,
        'SYNC_RECIPE_CATALOG',
        'Recipes',
        'BULK',
        `Đồng bộ ${insertedCount} món ăn chuẩn vào kho SQL Server (đồng bộ 100% Admin & User)`,
        clientIp
      );
    }

    return {
      success: true,
      inserted: insertedCount,
      message: insertedCount > 0
        ? `Đã đồng bộ ${insertedCount} món ăn chuẩn vào MS SQL Server!`
        : 'Kho món ăn SQL đã đầy đủ, không có món nào cần bổ sung.',
    };
  }

  // =========================================================================
  // PHÂN HỆ 7: QUẢN LÝ NHÃN DỊ ỨNG TÙY CHỈNH & QUY TẮC ĐỔI NGUYÊN LIỆU THAY THẾ
  // =========================================================================

  /**
   * Thêm mới, sửa hoặc chuẩn hóa nhãn dị ứng (bao gồm các mã CUSTOM_* do User tự nhập)
   */
  async upsertAllergen(
    body: {
      allergenId?: number;
      allergenCode: string;
      allergenName: string;
      description?: string;
    },
    adminUserId: number
  ) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_UpsertAllergen
          @AllergenId = @0,
          @AllergenCode = @1,
          @AllergenName = @2,
          @Description = @3,
          @AdminUserId = @4`,
        [
          body.allergenId || null,
          body.allergenCode,
          body.allergenName,
          body.description || null,
          adminUserId,
        ]
      );
      return {
        success: true,
        message: rows[0]?.Message || 'Lưu nhãn dị ứng thành công!',
        data: rows[0],
      };
    } catch (err: any) {
      throw new BadRequestException(err.message || 'Lỗi khi lưu nhãn dị ứng');
    }
  }

  /**
   * Xóa mềm nhãn dị ứng
   */
  async deleteAllergen(allergenId: number, adminUserId: number) {
    try {
      await this.dataSource.query(
        `UPDATE Allergens SET IsActive = 0 WHERE AllergenId = @0`,
        [allergenId]
      );
      await this.dataSource.query(
        `INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
         VALUES (@0, 'DELETE_ALLERGEN', 'Allergens', @1, N'Vô hiệu hóa nhãn dị ứng', '127.0.0.1', SYSUTCDATETIME())`,
        [adminUserId, String(allergenId)]
      );
      return { success: true, message: 'Đã xóa nhãn dị ứng!' };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  /**
   * Lấy danh sách Quy tắc đổi nguyên liệu thay thế an toàn (Smart Allergen Swap Rules)
   */
  async getAllergenSubstitutions() {
    try {
      const rows = await this.dataSource.query(
        `SELECT 
          s.SubstitutionId,
          s.AllergenId,
          a.AllergenCode,
          a.AllergenName,
          s.OriginalIngredientName,
          s.SubstituteIngredientName,
          s.NutritionComparison,
          s.IsActive,
          s.CreatedAt
         FROM Allergen_Substitutions s
         JOIN Allergens a ON s.AllergenId = a.AllergenId
         WHERE s.IsActive = 1
         ORDER BY s.SubstitutionId DESC`
      );
      return { success: true, data: rows };
    } catch (err: any) {
      throw new InternalServerErrorException(err.message);
    }
  }

  /**
   * Thêm / Cập nhật Quy tắc đổi nguyên liệu thay thế khi dị ứng
   */
  async upsertAllergenSubstitution(
    body: {
      substitutionId?: number;
      allergenId: number;
      originalIngredientName: string;
      substituteIngredientName: string;
      nutritionComparison?: string;
    },
    adminUserId: number
  ) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_UpsertAllergenSubstitution
          @SubstitutionId = @0,
          @AllergenId = @1,
          @OriginalIngredientName = @2,
          @SubstituteIngredientName = @3,
          @NutritionComparison = @4,
          @AdminUserId = @5`,
        [
          body.substitutionId || null,
          body.allergenId,
          body.originalIngredientName,
          body.substituteIngredientName,
          body.nutritionComparison || null,
          adminUserId,
        ]
      );
      return {
        success: true,
        message: rows[0]?.Message || 'Đã lưu quy tắc đổi nguyên liệu thay thế!',
      };
    } catch (err: any) {
      throw new BadRequestException(err.message || 'Lỗi khi lưu quy tắc thay thế');
    }
  }

  /**
   * Xóa Quy tắc đổi nguyên liệu thay thế
   */
  async deleteAllergenSubstitution(substitutionId: number, adminUserId: number) {
    try {
      await this.dataSource.query(
        `DELETE FROM Allergen_Substitutions WHERE SubstitutionId = @0`,
        [substitutionId]
      );
      await this.dataSource.query(
        `INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
         VALUES (@0, 'DELETE_SUBSTITUTION', 'Allergen_Substitutions', @1, N'Xóa quy tắc đổi nguyên liệu thay thế', '127.0.0.1', SYSUTCDATETIME())`,
        [adminUserId, String(substitutionId)]
      );
      return { success: true, message: 'Đã xóa quy tắc thay thế!' };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  // =========================================================================
  // PHÂN HỆ 8: GIÁM SÁT & CẤU HÌNH TRỢ LÝ AI (AI GOVERNANCE CENTER)
  // =========================================================================

  /**
   * Lấy toàn bộ cấu hình AI, thống kê KPI và lịch sử gọi AI
   */
  async getAiGovernanceData() {
    try {
      const configs = await this.dataSource.query(
        `SELECT * FROM AI_Configs ORDER BY ConfigId ASC`
      );
      const logs = await this.dataSource.query(
        `SELECT TOP 30
          l.AiLogId,
          l.UserId,
          ISNULL(u.FullName, N'Khách / Người dùng') as UserFullName,
          ISNULL(u.Email, 'user@smartmeal.vn') as UserEmail,
          l.FeatureCode,
          l.PromptSummary,
          l.TokensUsed,
          l.ResponseTimeMs,
          l.SafetyBlocked,
          l.Status,
          l.CreatedAt
         FROM AI_Usage_Logs l
         LEFT JOIN Users u ON l.UserId = u.UserId
         ORDER BY l.CreatedAt DESC`
      );

      const totalCalls = logs.length;
      const totalTokens = logs.reduce((s: number, r: any) => s + Number(r.TokensUsed || 0), 0);
      const avgResponseMs = totalCalls > 0
        ? Math.round(logs.reduce((s: number, r: any) => s + Number(r.ResponseTimeMs || 800), 0) / totalCalls)
        : 820;
      const safetySwaps = logs.filter((r: any) => r.SafetyBlocked || r.Status === 'SAFETY_SWAP').length;

      return {
        success: true,
        data: {
          configs,
          logs,
          stats: {
            totalCalls,
            totalTokens,
            avgResponseMs,
            safetySwaps,
          },
        },
      };
    } catch (err: any) {
      throw new InternalServerErrorException(err.message);
    }
  }

  /**
   * Cập nhật cấu hình Model, Quota & System Prompt AI
   */
  async updateAiConfig(
    body: {
      featureCode: string;
      modelName: string;
      temperature: number;
      dailyQuotaPerUser: number;
      strictAllergenGuard: boolean;
      systemPromptTemplate: string;
      isEnabled: boolean;
    },
    adminUserId: number
  ) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_UpdateAiConfig
          @FeatureCode = @0,
          @ModelName = @1,
          @Temperature = @2,
          @DailyQuotaPerUser = @3,
          @StrictAllergenGuard = @4,
          @SystemPromptTemplate = @5,
          @IsEnabled = @6,
          @AdminUserId = @7`,
        [
          body.featureCode,
          body.modelName || 'gemini-2.5-flash',
          Number(body.temperature) || 0.4,
          Number(body.dailyQuotaPerUser) || 30,
          body.strictAllergenGuard ? 1 : 0,
          body.systemPromptTemplate,
          body.isEnabled ? 1 : 0,
          adminUserId,
        ]
      );
      return {
        success: true,
        message: rows[0]?.Message || 'Đã lưu cấu hình AI thành công!',
      };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  // =========================================================================
  // PHÂN HỆ 9: TRUNG TÂM THÔNG BÁO & CẤU HÌNH THAM SỐ HỆ THỐNG
  // =========================================================================

  /**
   * Lấy danh sách thông báo phát sóng & tham số cấu hình nghiệp vụ
   */
  async getNotificationsAndConfigs() {
    try {
      const notifications = await this.dataSource.query(
        `SELECT * FROM System_Notifications ORDER BY CreatedAt DESC`
      );
      const configs = await this.dataSource.query(
        `SELECT * FROM System_Configs ORDER BY ConfigGroup ASC, ConfigKey ASC`
      );
      return {
        success: true,
        data: {
          notifications,
          configs,
        },
      };
    } catch (err: any) {
      throw new InternalServerErrorException(err.message);
    }
  }

  /**
   * Phát sóng thông báo mới tới Chuông thông báo của User (kèm IP thật)
   */
  async createNotification(
    body: {
      title: string;
      content: string;
      notificationType?: string;
      targetAudience?: string;
      priorityLevel?: string;
    },
    adminUserId: number,
    clientIp: string = '127.0.0.1'
  ) {
    try {
      if (!body.title?.trim() || !body.content?.trim()) {
        throw new BadRequestException('Tiêu đề và nội dung thông báo không được để trống!');
      }
      try {
        const rows = await this.dataSource.query(
          `EXEC sp_Admin_CreateNotification
            @Title = @0,
            @Content = @1,
            @NotificationType = @2,
            @TargetAudience = @3,
            @PriorityLevel = @4,
            @AdminUserId = @5`,
          [
            body.title.trim(),
            body.content.trim(),
            body.notificationType || 'SYSTEM',
            body.targetAudience || 'ALL',
            body.priorityLevel || 'NORMAL',
            adminUserId,
          ]
        );
        await this.patchLatestAuditIp(adminUserId, clientIp);
        return {
          success: true,
          message: rows[0]?.Message || 'Đã phát sóng thông báo tới người dùng!',
        };
      } catch {
        const ins = await this.dataSource.query(
          `INSERT INTO System_Notifications (Title, Content, NotificationType, TargetAudience, PriorityLevel, IsActive, CreatedBy, CreatedAt)
           OUTPUT INSERTED.NotificationId
           VALUES (@0, @1, @2, @3, @4, 1, @5, SYSUTCDATETIME())`,
          [
            body.title.trim(),
            body.content.trim(),
            body.notificationType || 'SYSTEM',
            body.targetAudience || 'ALL',
            body.priorityLevel || 'NORMAL',
            adminUserId,
          ]
        );
        await this.writeAuditLog(
          adminUserId,
          'CREATE_NOTIFICATION',
          'System_Notifications',
          String(ins[0]?.NotificationId || 0),
          `Phát sóng thông báo: ${body.title.trim()} (${body.targetAudience || 'ALL'})`,
          clientIp
        );
        return { success: true, message: 'Đã phát sóng thông báo tới người dùng!' };
      }
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  /**
   * Bật / Tắt hiển thị thông báo
   */
  async toggleNotification(notificationId: number, isActive: boolean, adminUserId: number, clientIp: string = '127.0.0.1') {
    try {
      await this.dataSource.query(
        `UPDATE System_Notifications SET IsActive = @0 WHERE NotificationId = @1`,
        [isActive ? 1 : 0, notificationId]
      );
      await this.writeAuditLog(
        adminUserId,
        'TOGGLE_NOTIFICATION',
        'System_Notifications',
        String(notificationId),
        isActive ? 'Bật hiển thị thông báo' : 'Tắt hiển thị thông báo',
        clientIp
      );
      return {
        success: true,
        message: isActive ? 'Đã bật hiển thị thông báo!' : 'Đã ẩn thông báo!',
      };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  /**
   * Xóa thông báo
   */
  async deleteNotification(notificationId: number, adminUserId: number, clientIp: string = '127.0.0.1') {
    try {
      await this.dataSource.query(
        `DELETE FROM System_Notifications WHERE NotificationId = @0`,
        [notificationId]
      );
      await this.writeAuditLog(
        adminUserId,
        'DELETE_NOTIFICATION',
        'System_Notifications',
        String(notificationId),
        'Xóa thông báo hệ thống',
        clientIp
      );
      return { success: true, message: 'Đã xóa thông báo!' };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  /**
   * Cập nhật tham số nghiệp vụ hệ thống (Cận date, Ngăn đông, Protein Gym, Lịch Âm...)
   */
  async updateSystemConfig(
    body: { configKey: string; configValue: string },
    adminUserId: number,
    clientIp: string = '127.0.0.1'
  ) {
    try {
      if (!body.configKey?.trim()) {
        throw new BadRequestException('Thiếu khóa cấu hình (configKey)!');
      }
      const oldRows = await this.dataSource.query(
        `SELECT ConfigValue FROM System_Configs WHERE ConfigKey = @0`,
        [body.configKey.trim()]
      );
      const oldVal = oldRows[0]?.ConfigValue ?? null;

      try {
        const rows = await this.dataSource.query(
          `EXEC sp_Admin_UpdateSystemConfig
            @ConfigKey = @0,
            @ConfigValue = @1,
            @AdminUserId = @2`,
          [body.configKey.trim(), String(body.configValue), adminUserId]
        );
        await this.patchLatestAuditIp(adminUserId, clientIp);
        return {
          success: true,
          message: rows[0]?.Message || 'Đã lưu tham số cấu hình hệ thống!',
        };
      } catch {
        if (oldRows.length > 0) {
          await this.dataSource.query(
            `UPDATE System_Configs SET ConfigValue = @0, UpdatedAt = SYSUTCDATETIME() WHERE ConfigKey = @1`,
            [String(body.configValue), body.configKey.trim()]
          );
        } else {
          await this.dataSource.query(
            `INSERT INTO System_Configs (ConfigKey, ConfigValue, ConfigGroup, Description, UpdatedAt)
             VALUES (@0, @1, 'GENERAL', @2, SYSUTCDATETIME())`,
            [body.configKey.trim(), String(body.configValue), `Tham số ${body.configKey.trim()}`]
          );
        }
        await this.writeAuditLog(
          adminUserId,
          'UPDATE_SYSTEM_CONFIG',
          'System_Configs',
          body.configKey.trim(),
          `Đổi ${body.configKey.trim()} thành ${String(body.configValue)}`,
          clientIp,
          oldVal !== null ? `${body.configKey.trim()} = ${oldVal}` : null
        );
        return { success: true, message: 'Đã lưu tham số cấu hình hệ thống!' };
      }
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }
}
