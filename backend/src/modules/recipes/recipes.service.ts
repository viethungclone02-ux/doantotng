import { Injectable, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { DataSource } from 'typeorm';

export interface GetRecipesFilterDto {
  userId?: number;
  searchKeyword?: string;
  mealType?: string;
  isVegetarian?: boolean;
  maxCostVND?: number;
  excludeAllergenUserId?: number;
  cuisine?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  pageSize?: '10' | '20' | '50' | 'All';
  pageIndex?: number;
}

@Injectable()
export class RecipesService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Truy vấn danh sách Món ăn chuẩn Clean Architecture & Quy tắc Stored Procedure
   * 100% sử dụng Parameterized Query gọi Stored Procedure: sp_Get_Recipes_Paged
   */
  async getRecipesPaged(filters: GetRecipesFilterDto, viewerUserId?: number | null) {
    try {
      const validPageSizes = ['10', '20', '50', 'All'];
      const pageSize = validPageSizes.includes(filters.pageSize || '') ? filters.pageSize : '20';

      const parameters = [
        filters.searchKeyword ?? null,
        filters.mealType ?? null,
        filters.isVegetarian !== undefined ? (filters.isVegetarian ? 1 : 0) : null,
        filters.maxCostVND ?? null,
        filters.excludeAllergenUserId ?? null,
        filters.cuisine ?? null,
        filters.sortBy ?? 'CreatedAt',
        filters.sortOrder ?? 'DESC',
        pageSize,
        filters.pageIndex ?? 1,
        viewerUserId ?? null,
      ];

      const rawResult = await this.dataSource.query(
        `EXEC sp_Get_Recipes_Paged 
          @SearchKeyword = @0,
          @MealType = @1,
          @IsVegetarian = @2,
          @MaxCostVND = @3,
          @ExcludeAllergenUserId = @4,
          @Cuisine = @5,
          @SortBy = @6,
          @SortOrder = @7,
          @PageSize = @8,
          @PageIndex = @9,
          @ViewerUserId = @10`,
        parameters
      );

      const totalRecords = rawResult.length > 0 ? Number(rawResult[0].TotalRecords) : 0;
      const totalPages = rawResult.length > 0 ? Number(rawResult[0].TotalPages) : 0;
      const currentPage = filters.pageIndex || 1;

      return {
        success: true,
        data: rawResult,
        pagination: {
          totalRecords,
          totalPages,
          currentPage,
          pageSize,
        },
      };
    } catch (error) {
      throw new InternalServerErrorException(
        `Lỗi khi truy vấn danh sách món ăn từ Stored Procedure: ${error.message}`
      );
    }
  }

  /**
   * Truy vấn danh sách Món Ăn AN TOÀN cho User qua Stored Procedure: sp_GetSafeDishesForUser
   * Cơ chế quét an toàn kép: Loại bỏ 100% món chứa ALLERGY (kể cả tự nhập) & Gắn cờ cảnh báo DISLIKE
   */
  async getSafeRecipesForUser(userId: number = 1, filters: GetRecipesFilterDto) {
    try {
      const pageSize = filters.pageSize === 'All' ? 100 : Number(filters.pageSize || 20);
      const pageIndex = Number(filters.pageIndex || 1);

      const parameters = [
        userId,
        filters.searchKeyword ?? null,
        filters.mealType ?? null,
        filters.isVegetarian !== undefined ? (filters.isVegetarian ? 1 : 0) : null,
        filters.maxCostVND ?? null,
        pageIndex,
        pageSize,
      ];

      const rawResult = await this.dataSource.query(
        `EXEC sp_GetSafeDishesForUser
          @UserId = @0,
          @SearchKeyword = @1,
          @MealType = @2,
          @IsVegetarian = @3,
          @MaxCostVND = @4,
          @PageIndex = @5,
          @PageSize = @6`,
        parameters
      );

      const totalRecords = rawResult.length > 0 ? Number(rawResult[0].TotalRecords) : 0;
      const totalPages = rawResult.length > 0 ? Number(rawResult[0].TotalPages) : 0;

      return {
        success: true,
        data: rawResult,
        pagination: {
          totalRecords,
          totalPages,
          currentPage: pageIndex,
          pageSize: String(pageSize),
        },
      };
    } catch (error) {
      throw new InternalServerErrorException(
        `Lỗi khi truy vấn món ăn an toàn cho người dùng: ${error.message}`
      );
    }
  }

  /**
   * Lưu vĩnh viễn món ăn do SmartMeal AI gợi ý vào bảng Recipes của User (SQL Server)
   * Đảm bảo F5, Đăng xuất -> Đăng nhập lại, hoặc đổi trình duyệt vẫn giữ nguyên món trong Kho Món Ăn & Lên Lịch Đi Chợ
   */
  async saveUserAiRecipe(
    userId: number,
    dto: {
      name: string;
      code?: string;
      description?: string;
      mealType?: string;
      cuisine?: string;
      calories?: number;
      protein?: number;
      carbs?: number;
      fat?: number;
      cost?: number;
      cookingTimeMinutes?: number;
      difficulty?: string;
      isVegetarian?: boolean;
      isGymFriendly?: boolean;
      instructions?: string;
      ingredients?: Array<{ name: string; amount: number | string; unit: string; notes?: string }>;
    }
  ) {
    const cleanName = String(dto?.name || '').trim();
    if (!cleanName) {
      throw new BadRequestException('Tên món ăn AI không được để trống.');
    }

    try {
      await this.dataSource.query(`
        IF COL_LENGTH('dbo.Recipes', 'CreatedByUserId') IS NULL
          ALTER TABLE dbo.Recipes ADD CreatedByUserId INT NULL;
      `);

      const existing = await this.dataSource.query(
        `SELECT TOP 1 RecipeId, RecipeCode, RecipeName
         FROM Recipes
         WHERE IsDeleted = 0
           AND LOWER(LTRIM(RTRIM(RecipeName))) = LOWER(@0)
           AND (CreatedByUserId IS NULL OR CreatedByUserId = @1)`,
        [cleanName, userId]
      );

      if (existing && existing.length > 0) {
        return {
          success: true,
          existed: true,
          data: {
            recipeId: Number(existing[0].RecipeId),
            recipeCode: existing[0].RecipeCode,
            recipeName: existing[0].RecipeName,
          },
        };
      }

      const validMealTypes = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
      const mealType = validMealTypes.includes(dto.mealType || '') ? dto.mealType! : 'Lunch';
      const validDiffs = ['Easy', 'Medium', 'Hard'];
      const rawDiff =
        dto.difficulty === 'Trung bình' ? 'Medium' : dto.difficulty === 'Cầu kỳ' ? 'Hard' : dto.difficulty || 'Easy';
      const difficulty = validDiffs.includes(rawDiff) ? rawDiff : 'Easy';
      const recipeCode = `AI_U${userId}_${Date.now().toString().slice(-6)}_${Math.floor(10 + Math.random() * 89)}`;

      const inserted = await this.dataSource.query(
        `INSERT INTO Recipes (
           RecipeCode, RecipeName, Description, MealType, Cuisine,
           TotalCalories, TotalProteinG, TotalCarbsG, TotalFatG,
           EstimatedCostVND, CookingTimeMinutes, Difficulty,
           IsVegetarian, IsGymFriendly, CookingInstructions,
           CreatedByUserId, IsActive, IsDeleted, CreatedAt
         )
         OUTPUT INSERTED.RecipeId, INSERTED.RecipeCode, INSERTED.RecipeName
         VALUES (
           @0, @1, @2, @3, @4,
           @5, @6, @7, @8,
           @9, @10, @11,
           @12, @13, @14,
           @15, 1, 0, SYSUTCDATETIME()
         )`,
        [
          recipeCode,
          cleanName,
          dto.description || `Công thức do SmartMeal AI sáng tạo riêng cho bạn.`,
          mealType,
          dto.cuisine || 'Vietnam',
          Math.max(0, Math.round(Number(dto.calories) || 450)),
          Math.max(0, Number(dto.protein) || 30),
          Math.max(0, Number(dto.carbs) || 45),
          Math.max(0, Number(dto.fat) || 12),
          Math.max(0, Math.round(Number(dto.cost) || 30000)),
          Math.max(5, Math.round(Number(dto.cookingTimeMinutes) || 15)),
          difficulty,
          dto.isVegetarian ? 1 : 0,
          dto.isGymFriendly ? 1 : 0,
          dto.instructions || 'Bước 1: Sơ chế sạch nguyên liệu.\nBước 2: Chế biến chín tới.\nBước 3: Thưởng thức nóng.',
          userId,
        ]
      );

      const recipeId = Number(inserted?.[0]?.RecipeId || 0);

      if (recipeId > 0 && Array.isArray(dto.ingredients) && dto.ingredients.length > 0) {
        const inferCategory = (ingName: string): string => {
          const lower = ingName.toLowerCase();
          if (/(gà|bò|heo|sườn|cá|tôm|mực|thịt|hải sản|cua|chả)/.test(lower)) return 'Thịt cá';
          if (/(trứng|sữa|phô mai|bơ)/.test(lower)) return 'Trứng sữa';
          if (/(đậu hũ|tàu hũ|chay|đậu nành)/.test(lower)) return 'Đồ chay';
          if (/(gạo|cơm|bún|phở|miến|mì|bánh mì|yến mạch|khoai|ngũ cốc|hạt)/.test(lower)) return 'Đồ khô & Tinh bột';
          if (/(muối|tiêu|mắm|dầu|tương|đường|giấm|tỏi|hành|sả|ớt|gừng|gia vị)/.test(lower)) return 'Gia vị';
          return 'Rau củ';
        };

        for (const ing of dto.ingredients) {
          const ingName = String(ing?.name || '').trim();
          if (!ingName) continue;
          const amount = Math.max(1, Number(ing.amount) || 100);
          const unit = String(ing.unit || 'g').trim().slice(0, 20) || 'g';

          const found = await this.dataSource.query(
            `SELECT TOP 1 IngredientId FROM Ingredients WHERE IsDeleted = 0 AND LOWER(LTRIM(RTRIM(IngredientName))) = LOWER(@0)`,
            [ingName]
          );
          let ingredientId = found?.[0]?.IngredientId ? Number(found[0].IngredientId) : 0;

          if (!ingredientId) {
            const ingCode = `ING_AI_${Date.now().toString().slice(-5)}_${Math.floor(100 + Math.random() * 899)}`;
            const cat = inferCategory(ingName);
            const isVegIng = cat === 'Thịt cá' ? 0 : 1;
            const createdIng = await this.dataSource.query(
              `INSERT INTO Ingredients (IngredientCode, IngredientName, Category, DefaultUnit, AveragePriceVND, IsVegetarian, IsDeleted)
               OUTPUT INSERTED.IngredientId
               VALUES (@0, @1, @2, @3, 35000, @4, 0)`,
              [ingCode, ingName.slice(0, 150), cat, unit, isVegIng]
            );
            ingredientId = Number(createdIng?.[0]?.IngredientId || 0);
          }

          if (ingredientId > 0) {
            await this.dataSource.query(
              `INSERT INTO Recipe_Ingredients (RecipeId, IngredientId, Amount, Unit, Notes)
               VALUES (@0, @1, @2, @3, @4)`,
              [recipeId, ingredientId, amount, unit, ing.notes ? String(ing.notes).slice(0, 200) : null]
            );
          }
        }
      }

      return {
        success: true,
        existed: false,
        data: {
          recipeId,
          recipeCode: inserted?.[0]?.RecipeCode || recipeCode,
          recipeName: cleanName,
        },
      };
    } catch (error: any) {
      throw new InternalServerErrorException(`Lỗi khi lưu món ăn AI vào SQL: ${error?.message || error}`);
    }
  }
}
