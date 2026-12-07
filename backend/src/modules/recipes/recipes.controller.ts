import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { RecipesService, GetRecipesFilterDto } from './recipes.service';
import { JwtAuthGuard, OptionalJwtAuthGuard, AuthenticatedRequest } from '../../common/auth/jwt-auth.guard';

@Controller('recipes')
export class RecipesController {
  constructor(private readonly recipesService: RecipesService) {}

  /**
   * API: GET /api/recipes/safe
   * Lấy danh sách món ăn đã được Stored Procedure loại bỏ 100% món dị ứng của đúng User
   */
  @Get('safe')
  @UseGuards(OptionalJwtAuthGuard)
  async getSafeRecipes(
    @Req() req: AuthenticatedRequest,
    @Query() query?: GetRecipesFilterDto
  ) {
    const userId = req.user?.userId || (query?.userId ? parseInt(query.userId as any, 10) : 1);
    return this.recipesService.getSafeRecipesForUser(userId, query || {});
  }

  /**
   * API: POST /api/recipes/user-ai
   * Lưu vĩnh viễn món ăn do SmartMeal AI gợi ý vào Kho Món Ăn của User trên SQL Server
   */
  @Post('user-ai')
  @UseGuards(JwtAuthGuard)
  async saveUserAiRecipe(
    @Req() req: AuthenticatedRequest,
    @Body() body: any
  ) {
    const userId = req.user!.userId;
    return this.recipesService.saveUserAiRecipe(userId, body);
  }

  /**
   * API: GET /api/recipes
   * Truy vấn danh sách món ăn phân trang, lọc, sắp xếp qua Stored Procedure sp_Get_Recipes_Paged
   * Tự động kèm các món AI do chính User đang đăng nhập tạo
   */
  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  async getRecipes(
    @Req() req: AuthenticatedRequest,
    @Query() query: GetRecipesFilterDto
  ) {
    return this.recipesService.getRecipesPaged(query, req.user?.userId ?? null);
  }
}
