import { fetchApi } from './apiClient';

export interface MealPlanItemData {
  PlanId: number;
  PlanItemId: number;
  MealDate: string;
  DayOfWeek: number;
  LunarDateStr: string;
  MealSession: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';
  RecipeId: number;
  RecipeCode: string;
  RecipeName: string;
  TotalCalories: number;
  TotalProteinG: number;
  TotalCarbsG: number;
  TotalFatG: number;
  EstimatedCostVND: number;
  CookingTimeMinutes: number;
  Difficulty: string;
  IsVegetarian: boolean;
  IsCookedAndEaten: boolean;
  CookedAt: string | null;
  IsMealPrepCombined: boolean;
}

export interface WeeklyMealPlanApiResponse {
  success: boolean;
  data: {
    items: MealPlanItemData[];
    summary: {
      totalMeals: number;
      cookedMeals: number;
      totalCalories: number;
      totalProteinG: number;
      totalCostVND: number;
    };
  };
}

export const mealPlanService = {
  async getWeeklyPlan(userId?: number, weekStartDate?: string): Promise<WeeklyMealPlanApiResponse> {
    const query = new URLSearchParams();
    if (weekStartDate) query.append('weekStartDate', weekStartDate);

    const qs = query.toString();
    return fetchApi<WeeklyMealPlanApiResponse>(`/meal-plans/weekly${qs ? `?${qs}` : ''}`);
  },
};
