import { Injectable, InternalServerErrorException, BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { signJwt } from '../../common/auth/jwt.util';

export interface FoodRestrictionItem {
  restrictionId?: number;
  userId?: number;
  allergenGroupId?: number | null;
  allergenGroupName?: string | null;
  allergenCode?: string | null;
  ingredientId?: number | null;
  ingredientName?: string | null;
  customKeyword?: string | null;
  restrictionType: 'ALLERGY' | 'DISLIKE';
  severityLevel?: string;
  displayName?: string;
}

@Injectable()
export class UserService {
  constructor(private readonly dataSource: DataSource) { }

  private async ensureAvatarColumn(): Promise<void> {
    try {
      await this.dataSource.query(
        `IF COL_LENGTH('dbo.Users', 'AvatarUrl') IS NULL
         EXEC('ALTER TABLE dbo.Users ADD AvatarUrl NVARCHAR(MAX) NULL')`
      );
    } catch {}
  }

  async getAccountInfo(userId: number) {
    await this.ensureAvatarColumn();
    const rows = await this.dataSource.query(
      `SELECT UserId, Email, FullName, PhoneNumber, AvatarUrl, Role, Status, CreatedAt
       FROM Users
       WHERE UserId = @0 AND IsDeleted = 0`,
      [userId]
    );
    if (!rows || rows.length === 0) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }
    const u = rows[0];
    return {
      success: true,
      data: {
        userId: u.UserId,
        email: u.Email,
        fullName: u.FullName,
        phoneNumber: u.PhoneNumber || '',
        avatarUrl: u.AvatarUrl || '',
        role: u.Role,
        status: u.Status,
        createdAt: u.CreatedAt,
      },
    };
  }

  async updateAccountInfo(
    userId: number,
    body: {
      fullName?: string;
      email?: string;
      phoneNumber?: string;
      avatarUrl?: string | null;
    }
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

    const existing = await this.dataSource.query(
      `SELECT UserId, Role, AvatarUrl FROM Users WHERE UserId = @0 AND IsDeleted = 0`,
      [userId]
    );
    if (!existing || existing.length === 0) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }

    const duplicate = await this.dataSource.query(
      `SELECT TOP 1 UserId FROM Users WHERE LOWER(Email) = LOWER(@0) AND UserId <> @1 AND IsDeleted = 0`,
      [cleanEmail, userId]
    );
    if (duplicate && duplicate.length > 0) {
      throw new BadRequestException('Địa chỉ Email này đã được sử dụng bởi một tài khoản khác.');
    }

    const resolvedAvatar =
      body.avatarUrl === undefined
        ? existing[0].AvatarUrl || null
        : body.avatarUrl && body.avatarUrl.trim()
          ? body.avatarUrl.trim()
          : null;

    await this.dataSource.query(
      `UPDATE Users
       SET FullName = @1, Email = @2, PhoneNumber = @3, AvatarUrl = @4, UpdatedAt = SYSUTCDATETIME()
       WHERE UserId = @0`,
      [userId, cleanName, cleanEmail, cleanPhone || null, resolvedAvatar]
    );

    const refreshed = await this.getAccountInfo(userId);
    const accessToken = signJwt({
      userId,
      email: cleanEmail,
      role: existing[0].Role,
    });

    return {
      success: true,
      message: 'Đã lưu thay đổi hồ sơ thành công!',
      data: {
        ...refreshed.data,
        accessToken,
      },
    };
  }

  /**
   * Lấy danh sách Dị ứng & Khẩu vị chi tiết của User qua Stored Procedure sp_GetUserFoodRestrictions
   */
  async getUserRestrictions(userId: number = 1) {
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_GetUserFoodRestrictions @UserId = @0`,
        [userId]
      );

      const allergies = rows
        .filter((r: any) => r.RestrictionType === 'ALLERGY')
        .map((r: any) => r.DisplayName);

      const dislikes = rows
        .filter((r: any) => r.RestrictionType === 'DISLIKE')
        .map((r: any) => r.DisplayName);

      return {
        success: true,
        data: {
          rawList: rows,
          allergies,
          dislikes,
        },
      };
    } catch (error) {
      throw new InternalServerErrorException(
        `Lỗi khi lấy danh sách dị ứng & khẩu vị: ${error.message}`
      );
    }
  }

  /**
   * Lưu toàn bộ Dị ứng & Khẩu vị của User qua Stored Procedure sp_SaveUserFoodRestrictions
   */
  async saveUserRestrictions(userId: number = 1, restrictions: FoodRestrictionItem[]) {
    try {
      const jsonPayload = JSON.stringify(
        restrictions.map((item) => ({
          allergenGroupId: item.allergenGroupId ?? null,
          ingredientId: item.ingredientId ?? null,
          customKeyword: item.customKeyword ? item.customKeyword.trim() : null,
          restrictionType: item.restrictionType || 'ALLERGY',
          severityLevel: item.severityLevel || (item.restrictionType === 'ALLERGY' ? 'Critical' : 'Medium'),
        }))
      );

      const result = await this.dataSource.query(
        `EXEC sp_SaveUserFoodRestrictions @UserId = @0, @RestrictionsJson = @1`,
        [userId, jsonPayload]
      );

      return {
        success: true,
        message: 'Đã lưu danh sách Dị ứng & Khẩu vị an toàn thành công!',
        data: result,
      };
    } catch (error) {
      throw new InternalServerErrorException(
        `Lỗi khi lưu danh sách dị ứng & khẩu vị: ${error.message}`
      );
    }
  }

  /**
   * Tìm kiếm nguyên liệu có sẵn trong DB phục vụ Autocomplete
   */
  async searchIngredients(keyword: string = '') {
    try {
      const q = (keyword || '').trim();
      if (!q) {
        const defaultList = await this.dataSource.query(
          `SELECT TOP 15 
            i.IngredientId, 
            i.IngredientName, 
            i.Category, 
            i.AllergenId,
            a.AllergenName
          FROM Ingredients i
          LEFT JOIN Allergens a ON i.AllergenId = a.AllergenId
          WHERE i.IsDeleted = 0
          ORDER BY i.IngredientId ASC`
        );
        return { success: true, data: defaultList };
      }

      const rows = await this.dataSource.query(
        `SELECT TOP 20 
          i.IngredientId, 
          i.IngredientName, 
          i.Category, 
          i.AllergenId,
          a.AllergenName
        FROM Ingredients i
        LEFT JOIN Allergens a ON i.AllergenId = a.AllergenId
        WHERE i.IsDeleted = 0 
          AND (i.IngredientName LIKE N'%' + @0 + '%' OR i.Category LIKE N'%' + @0 + '%')
        ORDER BY 
          CASE WHEN i.IngredientName LIKE N'' + @0 + '%' THEN 0 ELSE 1 END,
          i.IngredientName ASC`,
        [q]
      );

      return { success: true, data: rows };
    } catch (error) {
      throw new InternalServerErrorException(`Lỗi khi tìm kiếm nguyên liệu: ${error.message}`);
    }
  }

  /**
   * Lấy danh sách Preset Allergens có sẵn trong hệ thống
   */
  async getAllergenGroups() {
    try {
      const rows = await this.dataSource.query(
        `SELECT AllergenId, AllergenCode, AllergenName, Description FROM Allergens WHERE IsActive = 1 ORDER BY AllergenId ASC`
      );
      return { success: true, data: rows };
    } catch (error) {
      throw new InternalServerErrorException(`Lỗi khi lấy danh mục dị ứng: ${error.message}`);
    }
  }

  /**
   * Lấy danh sách thông báo phát sóng từ Admin & cấu hình hệ thống cho User Portal
   */
  async getSystemNotificationsAndConfigs() {
    try {
      const notifications = await this.dataSource.query(
        `SELECT TOP 15 NotificationId, Title, Content, NotificationType, TargetAudience, PriorityLevel, CreatedAt
         FROM System_Notifications
         WHERE IsActive = 1
         ORDER BY CreatedAt DESC`
      );
      const configs = await this.dataSource.query(
        `SELECT ConfigKey, ConfigName, ConfigValue, ConfigGroup, UnitLabel FROM System_Configs`
      );
      return {
        success: true,
        data: {
          notifications,
          configs,
        },
      };
    } catch (error) {
      return {
        success: true,
        data: {
          notifications: [],
          configs: [],
        },
      };
    }
  }

  /**
   * Lấy hồ sơ người dùng, chỉ số dinh dưỡng Gym và cảnh báo dị ứng từ Database
   */
  async getProfile(userId: number = 1) {
    try {
      // 1. Thông tin tài khoản & Hồ sơ sức khỏe
      const userRes = await this.dataSource.query(
        `SELECT 
          u.UserId,
          u.FullName,
          u.Email,
          u.PhoneNumber,
          p.Gender,
          p.Age,
          p.HeightCm,
          p.WeightKg,
          p.ActivityLevel,
          p.Goal,
          p.TargetCalories,
          p.TargetProteinG,
          p.TargetCarbsG,
          p.TargetFatG,
          p.WeeklyBudgetVND
        FROM Users u
        LEFT JOIN User_Health_Profiles p ON u.UserId = p.UserId
        WHERE u.UserId = @0`,
        [userId]
      );

      if (userRes.length === 0) {
        return { success: false, message: 'Không tìm thấy người dùng' };
      }

      const user = userRes[0];

      // 2. Danh sách Dị ứng & Khẩu vị qua sp_GetUserFoodRestrictions
      let allergies: string[] = [];
      let dislikes: string[] = [];
      let foodRestrictions: any[] = [];

      try {
        const restrRes = await this.dataSource.query(
          `EXEC sp_GetUserFoodRestrictions @UserId = @0`,
          [userId]
        );
        foodRestrictions = restrRes;
        allergies = restrRes
          .filter((r: any) => r.RestrictionType === 'ALLERGY')
          .map((r: any) => r.DisplayName);
        dislikes = restrRes
          .filter((r: any) => r.RestrictionType === 'DISLIKE')
          .map((r: any) => r.DisplayName);
      } catch (err) {
        console.warn('sp_GetUserFoodRestrictions fallback:', err.message);
      }

      // Fallback nếu chưa có trong User_Food_Restrictions thì đọc từ User_Allergies
      if (allergies.length === 0) {
        const allergyRes = await this.dataSource.query(
          `SELECT a.AllergenName, a.AllergenCode, ua.SeverityLevel
          FROM User_Allergies ua
          INNER JOIN Allergens a ON ua.AllergenId = a.AllergenId
          WHERE ua.UserId = @0`,
          [userId]
        );
        allergies = allergyRes.map((a: any) => a.AllergenName);
      }

      const gender = user.Gender || 'Nam';
      const age = user.Age ? Number(user.Age) : 24;
      const heightCm = user.HeightCm ? Number(user.HeightCm) : 168;
      const weightKg = user.WeightKg ? Number(user.WeightKg) : 62;
      const activityLevel = user.ActivityLevel || 'Moderate';
      const goal = user.Goal || 'Maintenance';
      const goalLabel = goal === 'Bulking' ? 'Tăng Cơ' : goal === 'Cutting' ? 'Giảm Mỡ' : 'Duy Trì Vóc Dáng';
      const targetCalories = user.TargetCalories ? Number(user.TargetCalories) : 2000;
      const weeklyBudget = user.WeeklyBudgetVND ? Number(user.WeeklyBudgetVND) : 700000;

      return {
        success: true,
        data: {
          userId: user.UserId,
          name: user.FullName,
          email: user.Email,
          gender,
          age,
          heightCm,
          weightKg,
          activityLevel,
          goal,
          goalLabel,
          targetCalories,
          currentCalories: 1510,
          protein: { current: 114, target: user.TargetProteinG ? Number(user.TargetProteinG) : 150 },
          carbs: { current: 165, target: user.TargetCarbsG ? Number(user.TargetCarbsG) : 225 },
          fat: { current: 42, target: user.TargetFatG ? Number(user.TargetFatG) : 55 },
          weeklyBudget,
          allergies: allergies,
          dislikes: dislikes,
          foodRestrictions: foodRestrictions,
        },
      };
    } catch (error) {
      throw new InternalServerErrorException(`Lỗi khi lấy hồ sơ người dùng: ${error.message}`);
    }
  }

  /**
   * Cập nhật chỉ số sức khỏe, calo mục tiêu, macro và dị ứng vào Database
   */
  async updateProfile(userId: number = 1, data: any) {
    try {
      const {
        fullName,
        name,
        gender,
        age,
        heightCm,
        weightKg,
        activityLevel,
        goal,
        targetCalories,
        targetProteinG,
        targetCarbsG,
        targetFatG,
        weeklyBudgetVND,
        allergies,
        dislikes,
        restrictions,
      } = data;

      // 1. Cập nhật họ tên người dùng nếu có truyền lên
      const userName = fullName || name;
      if (userName && userName.trim()) {
        await this.dataSource.query(
          `UPDATE Users SET FullName = @1 WHERE UserId = @0`,
          [userId, userName.trim()]
        );
      }

      // 2. Cập nhật User_Health_Profiles
      const existing = await this.dataSource.query(
        `SELECT ProfileId FROM User_Health_Profiles WHERE UserId = @0`,
        [userId]
      );

      const resolvedBudget = Number(weeklyBudgetVND || data.weeklyBudget) || undefined;
      const resolvedHeight = Number(heightCm) || undefined;
      const resolvedWeight = Number(weightKg) || undefined;
      const resolvedAge = Number(age) || undefined;
      const resolvedCalories = Number(targetCalories) || undefined;
      const resolvedProtein = Number(targetProteinG) || undefined;
      const resolvedCarbs = Number(targetCarbsG) || undefined;
      const resolvedFat = Number(targetFatG) || undefined;

      if (existing && existing.length > 0) {
        await this.dataSource.query(
          `UPDATE User_Health_Profiles
           SET 
             Gender = COALESCE(@1, Gender),
             Age = COALESCE(@2, Age),
             HeightCm = COALESCE(@3, HeightCm),
             WeightKg = COALESCE(@4, WeightKg),
             ActivityLevel = COALESCE(@5, ActivityLevel),
             Goal = COALESCE(@6, Goal),
             TargetCalories = COALESCE(@7, TargetCalories),
             TargetProteinG = COALESCE(@8, TargetProteinG),
             TargetCarbsG = COALESCE(@9, TargetCarbsG),
             TargetFatG = COALESCE(@10, TargetFatG),
             WeeklyBudgetVND = COALESCE(@11, WeeklyBudgetVND)
           WHERE UserId = @0`,
          [
            userId,
            gender || null,
            resolvedAge || null,
            resolvedHeight || null,
            resolvedWeight || null,
            activityLevel || null,
            goal || null,
            resolvedCalories || null,
            resolvedProtein || null,
            resolvedCarbs || null,
            resolvedFat || null,
            resolvedBudget || null,
          ]
        );
      } else {
        await this.dataSource.query(
          `INSERT INTO User_Health_Profiles (
             UserId, Gender, Age, HeightCm, WeightKg, ActivityLevel, Goal, TargetCalories, TargetProteinG, TargetCarbsG, TargetFatG, WeeklyBudgetVND
           ) VALUES (@0, @1, @2, @3, @4, @5, @6, @7, @8, @9, @10, @11)`,
          [
            userId,
            gender || 'Nam',
            resolvedAge || 24,
            resolvedHeight || 168,
            resolvedWeight || 62,
            activityLevel || 'Moderate',
            goal || 'Maintenance',
            resolvedCalories || 2000,
            resolvedProtein || 150,
            resolvedCarbs || 225,
            resolvedFat || 55,
            resolvedBudget || 700000,
          ]
        );
      }

      // 3. Cập nhật User_Food_Restrictions đồng bộ
      if (Array.isArray(restrictions) && restrictions.length > 0) {
        await this.saveUserRestrictions(userId, restrictions);
      } else if (Array.isArray(allergies) || Array.isArray(dislikes)) {
        // Tự động map từ allergies & dislikes chuỗi sang FoodRestrictionItem
        const restrList: FoodRestrictionItem[] = [];

        // Lấy danh sách preset Allergen Groups để map đúng ID
        const allergenGroups = await this.dataSource.query(
          `SELECT AllergenId, AllergenName, AllergenCode FROM Allergens`
        );

        if (Array.isArray(allergies)) {
          for (const alg of allergies) {
            const trimmed = String(alg).trim();
            if (!trimmed) continue;
            // Tìm trong Allergens
            const matchedGroup = allergenGroups.find((g: any) =>
              g.AllergenName.toLowerCase().includes(trimmed.toLowerCase()) ||
              trimmed.toLowerCase().includes(g.AllergenName.toLowerCase()) ||
              trimmed.toLowerCase().includes(g.AllergenCode.toLowerCase())
            );

            if (matchedGroup) {
              restrList.push({
                allergenGroupId: matchedGroup.AllergenId,
                customKeyword: null,
                restrictionType: 'ALLERGY',
                severityLevel: 'Critical',
              });
            } else {
              // Là CustomKeyword do người dùng tự gõ
              restrList.push({
                allergenGroupId: null,
                customKeyword: trimmed,
                restrictionType: 'ALLERGY',
                severityLevel: 'Critical',
              });
            }
          }
        }

        if (Array.isArray(dislikes)) {
          for (const d of dislikes) {
            const trimmed = String(d).trim();
            if (!trimmed) continue;
            restrList.push({
              allergenGroupId: null,
              customKeyword: trimmed,
              restrictionType: 'DISLIKE',
              severityLevel: 'Medium',
            });
          }
        }

        if (restrList.length > 0) {
          await this.saveUserRestrictions(userId, restrList);
        }
      }

      // 4. Cập nhật User_Dietary_Rules (Ăn chay Âm Lịch, Lịch Ăn Chay)
      const autoLunar = data.autoLunarVegetarian !== undefined ? (data.autoLunarVegetarian ? 1 : 0) : null;
      const vegSchedule = data.vegetarianSchedule || null;
      if (autoLunar !== null || vegSchedule !== null) {
        const rulesExist = await this.dataSource.query(
          `SELECT RuleId FROM User_Dietary_Rules WHERE UserId = @0`,
          [userId]
        );
        if (rulesExist && rulesExist.length > 0) {
          await this.dataSource.query(
            `UPDATE User_Dietary_Rules
             SET AutoLunarVegetarian = COALESCE(@1, AutoLunarVegetarian),
                 VegetarianSchedule = COALESCE(@2, VegetarianSchedule),
                 UpdatedAt = SYSUTCDATETIME()
             WHERE UserId = @0`,
            [userId, autoLunar, vegSchedule]
          );
        } else {
          await this.dataSource.query(
            `INSERT INTO User_Dietary_Rules (UserId, AutoLunarVegetarian, VegetarianSchedule, GymVegetarianType, UpdatedAt)
             VALUES (@0, ISNULL(@1, 0), ISNULL(@2, 'None'), 'OvoLacto', SYSUTCDATETIME())`,
            [userId, autoLunar, vegSchedule]
          );
        }
      }

      return {
        success: true,
        message: 'Cập nhật hồ sơ dinh dưỡng & an toàn thực phẩm thành công!',
      };
    } catch (error) {
      throw new InternalServerErrorException(`Lỗi khi cập nhật hồ sơ: ${error.message}`);
    }
  }
}
