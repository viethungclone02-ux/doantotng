import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { RecipesService, GetRecipesFilterDto } from './recipes.service';
import { OptionalJwtAuthGuard, AuthenticatedRequest } from '../../common/auth/jwt-auth.guard';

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
   * API: GET /api/recipes
   * Truy vấn danh sách món ăn phân trang, lọc, sắp xếp qua Stored Procedure sp_Get_Recipes_Paged
   */
  @Get()
  async getRecipes(@Query() query: GetRecipesFilterDto) {
    return this.recipesService.getRecipesPaged(query);
  }
}
