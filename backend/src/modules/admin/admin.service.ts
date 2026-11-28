import { Injectable, NotFoundException, InternalServerErrorException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as crypto from 'crypto';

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

  /**
   * Lấy thông tin chi tiết của Quản trị viên
   */
  async getProfile(userId: number) {
    try {
      const users = await this.dataSource.query(
        `SELECT UserId, Email, FullName, PhoneNumber, Role, Status, CreatedAt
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
          phoneNumber: admin.PhoneNumber,
          role: admin.Role,
          status: admin.Status,
          createdAt: admin.CreatedAt,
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
   * Cập nhật đơn giá một nguyên liệu tại siêu thị cụ thể
   */
  async updateStorePrice(body: { ingredientId: number; storeCode: string; newPrice: number }, adminUserId: number) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_UpdateStorePrice @IngredientId = @0, @StoreCode = @1, @NewPrice = @2, @AdminUserId = @3`,
        [body.ingredientId, body.storeCode, body.newPrice, adminUserId]
      );
      return { success: true, message: rows[0]?.Message || 'Cập nhật giá thành công!' };
    } catch (err: any) {
      throw new BadRequestException(err.message);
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
          params.search || null,
          params.role || null,
          params.status || null,
          params.sortBy || 'UserId',
          params.sortOrder || 'DESC',
          params.page || 1,
          params.pageSize !== undefined ? params.pageSize : 10,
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
          pageSize: params.pageSize !== undefined ? params.pageSize : 10,
          totalPages,
        },
      };
    } catch (err: any) {
      throw new InternalServerErrorException(err.message);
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
    adminUserId: number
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
  async updateUserStatus(targetUserId: number, newStatus: string, adminUserId: number, reason?: string) {
    try {
      if (targetUserId === adminUserId && newStatus === 'Locked') {
        throw new BadRequestException('Bảo mật hệ thống: Bạn không thể tự khóa tài khoản quản trị của chính mình.');
      }

      const rows = await this.dataSource.query(
        `EXEC sp_Admin_ToggleUserStatus @TargetUserId = @0, @NewStatus = @1, @AdminUserId = @2, @Reason = @3`,
        [targetUserId, newStatus, adminUserId, reason || null]
      );
      return { success: true, message: rows[0]?.Message || 'Cập nhật trạng thái thành công!' };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  /**
   * Cập nhật vai trò / Phân quyền tài khoản (User, Admin)
   * Chống tự hạ quyền tài khoản Admin đang đăng nhập
   */
  async updateUserRole(targetUserId: number, newRole: string, adminUserId: number, reason?: string) {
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
  async resetUserPassword(targetUserId: number, adminUserId: number, newPassword?: string, reason?: string) {
    try {
      const rawPassword = newPassword && newPassword.trim() ? newPassword.trim() : '123456';
      const newHash = this.hashPassword(rawPassword);

      const rows = await this.dataSource.query(
        `EXEC sp_Admin_ResetPassword @TargetUserId = @0, @NewPasswordHash = @1, @AdminUserId = @2, @Reason = @3`,
        [targetUserId, newHash, adminUserId, reason || null]
      );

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
   * Lấy nhật ký kiểm toán phân trang
   */
  async getAuditLogsPaged(params: {
    search?: string;
    entityName?: string;
    action?: string;
    page?: number;
    pageSize?: number;
  }) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_GetAuditLogs_Paged
          @Search = @0,
          @EntityName = @1,
          @Action = @2,
          @Page = @3,
          @PageSize = @4`,
        [
          params.search || null,
          params.entityName || null,
          params.action || null,
          params.page || 1,
          params.pageSize || 15,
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
          pageSize: params.pageSize || 15,
          totalPages,
        },
      };
    } catch (err: any) {
      throw new InternalServerErrorException(err.message);
    }
  }

  // =========================================================================
  // PHÂN HỆ QUẢN LÝ KHO MÓN ĂN & CÔNG THỨC (RECIPES)
  // =========================================================================

  /**
   * Tạo món ăn mới kèm công thức và cách nấu vào MS SQL Server 2019
   * Gọi Stored Procedure: sp_Admin_CreateRecipe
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
    adminUserId: number
  ) {
    try {
      if (!payload.recipeName || !payload.recipeName.trim()) {
        throw new BadRequestException('Tên món ăn không được để trống!');
      }

      const ingredientsJson = payload.ingredients && payload.ingredients.length > 0
        ? JSON.stringify(payload.ingredients)
        : null;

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

      return {
        success: true,
        message: 'Thêm món ăn mới và công thức thành công!',
        data: result && result.length > 0 ? result[0] : null,
      };
    } catch (err: any) {
      throw new BadRequestException(err.message || 'Lỗi khi tạo món ăn mới');
    }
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
   * Phát sóng thông báo mới tới Chuông thông báo của User
   */
  async createNotification(
    body: {
      title: string;
      content: string;
      notificationType?: string;
      targetAudience?: string;
      priorityLevel?: string;
    },
    adminUserId: number
  ) {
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
          body.title,
          body.content,
          body.notificationType || 'SYSTEM',
          body.targetAudience || 'ALL',
          body.priorityLevel || 'NORMAL',
          adminUserId,
        ]
      );
      return {
        success: true,
        message: rows[0]?.Message || 'Đã phát sóng thông báo tới người dùng!',
      };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  /**
   * Bật / Tắt hiển thị thông báo
   */
  async toggleNotification(notificationId: number, isActive: boolean, adminUserId: number) {
    try {
      await this.dataSource.query(
        `UPDATE System_Notifications SET IsActive = @0 WHERE NotificationId = @1`,
        [isActive ? 1 : 0, notificationId]
      );
      await this.dataSource.query(
        `INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
         VALUES (@0, 'TOGGLE_NOTIFICATION', 'System_Notifications', @1, @2, '127.0.0.1', SYSUTCDATETIME())`,
        [adminUserId, String(notificationId), isActive ? 'Bật hiển thị thông báo' : 'Tắt hiển thị thông báo']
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
  async deleteNotification(notificationId: number, adminUserId: number) {
    try {
      await this.dataSource.query(
        `DELETE FROM System_Notifications WHERE NotificationId = @0`,
        [notificationId]
      );
      await this.dataSource.query(
        `INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
         VALUES (@0, 'DELETE_NOTIFICATION', 'System_Notifications', @1, N'Xóa thông báo hệ thống', '127.0.0.1', SYSUTCDATETIME())`,
        [adminUserId, String(notificationId)]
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
    adminUserId: number
  ) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_Admin_UpdateSystemConfig
          @ConfigKey = @0,
          @ConfigValue = @1,
          @AdminUserId = @2`,
        [body.configKey, String(body.configValue), adminUserId]
      );
      return {
        success: true,
        message: rows[0]?.Message || 'Đã lưu tham số cấu hình hệ thống!',
      };
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }
}
