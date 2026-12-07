import { fetchApi } from './apiClient';

export interface RecipeItem {
  id?: string;
  RecipeId?: number;
  code?: string;
  RecipeCode?: string;
  name?: string;
  RecipeName?: string;
  mealType?: string;
  MealType?: string;
  mealTypeLabel?: string;
  calories?: number;
  TotalCalories?: number;
  protein?: number;
  TotalProteinG?: number;
  cost?: number;
  EstimatedCostVND?: number;
  bestStore?: string;
  isVegetarian?: boolean;
  IsVegetarian?: boolean;
  allergenWarning?: string;
  createdAt?: string;
  CreatedAt?: string;
  TotalRecords?: number;
}

export interface GetRecipesParams {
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

export interface RecipesApiResponse {
  success: boolean;
  data: any[];
  pagination: {
    totalRecords: number;
    totalPages: number;
    currentPage: number;
    pageSize: string;
  };
}

export const recipeService = {
  async getRecipes(params: GetRecipesParams): Promise<RecipesApiResponse> {
    const query = new URLSearchParams();
    if (params.searchKeyword) query.append('searchKeyword', params.searchKeyword);
    if (params.mealType && params.mealType !== 'All') query.append('mealType', params.mealType);
    if (params.isVegetarian !== undefined) query.append('isVegetarian', String(params.isVegetarian));
    if (params.maxCostVND) query.append('maxCostVND', String(params.maxCostVND));
    if (params.excludeAllergenUserId) query.append('excludeAllergenUserId', String(params.excludeAllergenUserId));
    if (params.cuisine && params.cuisine !== 'all') query.append('cuisine', params.cuisine);
    if (params.sortBy) query.append('sortBy', params.sortBy);
    if (params.sortOrder) query.append('sortOrder', params.sortOrder);
    if (params.pageSize) query.append('pageSize', params.pageSize);
    if (params.pageIndex) query.append('pageIndex', String(params.pageIndex));

    return fetchApi<RecipesApiResponse>(`/recipes?${query.toString()}`);
  },

  async saveUserAiRecipe(payload: {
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
  }): Promise<{
    success: boolean;
    existed?: boolean;
    data?: { recipeId: number; recipeCode: string; recipeName: string };
  }> {
    return fetchApi('/recipes/user-ai', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
