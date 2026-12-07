import { fetchApi } from './apiClient';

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
  displayName: string;
}

export interface UserProfileResponse {
  success: boolean;
  data: {
    userId: number;
    name: string;
    email: string;
    gender?: string;
    age?: number;
    heightCm?: number;
    weightKg?: number;
    activityLevel?: string;
    goal: string;
    goalLabel: string;
    targetCalories: number;
    currentCalories: number;
    protein: { current: number; target: number };
    carbs: { current: number; target: number };
    fat: { current: number; target: number };
    weeklyBudget: number;
    allergies: string[];
    dislikes: string[];
    foodRestrictions?: FoodRestrictionItem[];
  };
}

export interface IngredientSearchResult {
  IngredientId: number;
  IngredientName: string;
  Category: string;
  AllergenId?: number | null;
  AllergenName?: string | null;
}

export interface AccountInfoData {
  userId: number;
  email: string;
  fullName: string;
  phoneNumber?: string;
  avatarUrl?: string;
  role: 'User' | 'Admin';
  status: string;
  createdAt?: string;
  accessToken?: string;
}

export const userService = {
  async getAccount(): Promise<AccountInfoData | null> {
    try {
      const res = await fetchApi<{ success: boolean; data: AccountInfoData }>('/user/account');
      return res.data;
    } catch {
      return null;
    }
  },

  async updateAccount(payload: {
    fullName: string;
    email: string;
    phoneNumber?: string;
    avatarUrl?: string | null;
  }): Promise<{ success: boolean; message: string; data: AccountInfoData }> {
    return fetchApi('/user/account', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // Lấy thông tin hồ sơ người dùng thực tế từ Database SQL Server theo JWT Token
  async getProfile(userId?: number): Promise<UserProfileResponse> {
    return fetchApi<UserProfileResponse>('/user/profile');
  },

  // Cập nhật hồ sơ chỉ số dinh dưỡng, mục tiêu và dị ứng vào Database
  async updateProfile(data: any, userId?: number): Promise<{ success: boolean; message: string }> {
    return fetchApi<{ success: boolean; message: string }>('/user/profile', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Lấy danh sách Dị ứng & Khẩu vị chi tiết từ bảng User_Food_Restrictions
  async getUserRestrictions(userId?: number): Promise<{ success: boolean; data: { rawList: FoodRestrictionItem[]; allergies: string[]; dislikes: string[] } }> {
    return fetchApi<{ success: boolean; data: { rawList: FoodRestrictionItem[]; allergies: string[]; dislikes: string[] } }>('/user/restrictions');
  },

  // Lưu danh sách Dị ứng & Khẩu vị (gồm cả Preset và CustomKeyword người dùng tự gõ)
  async saveUserRestrictions(restrictions: FoodRestrictionItem[], userId?: number): Promise<{ success: boolean; message: string }> {
    return fetchApi<{ success: boolean; message: string }>('/user/restrictions', {
      method: 'POST',
      body: JSON.stringify({ restrictions }),
    });
  },

  // Tìm kiếm nguyên liệu phục vụ Autocomplete
  async searchIngredients(keyword: string): Promise<{ success: boolean; data: IngredientSearchResult[] }> {
    return fetchApi<{ success: boolean; data: IngredientSearchResult[] }>(`/user/ingredients-search?q=${encodeURIComponent(keyword)}`);
  },

  // Lấy danh mục nhóm dị ứng có sẵn trong DB
  async getAllergens(): Promise<{ success: boolean; data: any[] }> {
    return fetchApi<{ success: boolean; data: any[] }>(`/user/allergens`);
  },

  // Lấy danh sách món ăn an toàn (đã loại bỏ dị ứng kép và gắn cờ không thích)
  async getSafeRecipes(params: { userId?: number; searchKeyword?: string; mealType?: string; isVegetarian?: boolean; maxCostVND?: number; pageIndex?: number; pageSize?: number } = {}): Promise<any> {
    const q = new URLSearchParams();
    if (params.userId) q.set('userId', String(params.userId));
    if (params.searchKeyword) q.set('searchKeyword', params.searchKeyword);
    if (params.mealType) q.set('mealType', params.mealType);
    if (params.isVegetarian !== undefined) q.set('isVegetarian', params.isVegetarian ? 'true' : 'false');
    if (params.maxCostVND) q.set('maxCostVND', String(params.maxCostVND));
    if (params.pageIndex) q.set('pageIndex', String(params.pageIndex));
    if (params.pageSize) q.set('pageSize', String(params.pageSize));
    return fetchApi(`/recipes/safe?${q.toString()}`);
  },
};
