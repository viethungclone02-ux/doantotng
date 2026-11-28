// Định nghĩa các kiểu dữ liệu cốt lõi cho hệ thống SmartMealVN

export type NutritionGoal = 'tang_co' | 'giam_mo' | 'eat_clean' | 'tiet_kiem';

export interface UserNutritionProfile {
  name: string;
  avatar: string;
  goal: NutritionGoal;
  goalLabel: string;
  targetCalories: number;
  currentCalories: number;
  protein: { current: number; target: number }; // grams
  carbs: { current: number; target: number };   // grams
  fat: { current: number; target: number };     // grams
}

export interface BudgetStatus {
  totalBudgetMonth: number;   // VNĐ
  spentMonth: number;          // VNĐ
  remainingBudget: number;     // VNĐ
  weeklyBudget: number;        // VNĐ
  weeklySpent: number;         // VNĐ
  status: 'safe' | 'warning' | 'danger'; // safe: emerald, warning: amber, danger: rose
}

export interface PriceComparisonItem {
  id: string;
  name: string;
  category: 'thit_ca' | 'rau_cu' | 'trung_sua' | 'gia_vi' | 'gym_supplement';
  unit: string;
  avgPrice: number;
  prices: {
    supermarket: string;
    price: number;
    isBestDeal?: boolean;
  }[];
  trend: 'tang' | 'giam' | 'on_dinh';
  trendPercent: number;
}

export interface MealRecommendation {
  id: string;
  mealType: 'sang' | 'trua' | 'toi' | 'phu';
  name: string;
  description: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  estimatedCost: number; // VNĐ
  cookingTimeMinutes: number;
  isAiGenerated: boolean;
  tags: string[];
  warningAllergy?: string;
}

export interface FridgeItem {
  id: string;
  name: string;
  quantity: string;
  purchaseDate: string;
  expiryDate: string;
  daysRemaining: number;
  location: 'ngan_dong' | 'ngan_mat' | 'ngan_rau';
  status: 'fresh' | 'warning' | 'expired'; // fresh: emerald, warning: amber, expired: rose
}
