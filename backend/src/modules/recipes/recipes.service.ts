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
  async getRecipesPaged(filters: GetRecipesFilterDto) {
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
          @PageIndex = @9`,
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
}
