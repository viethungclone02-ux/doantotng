import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from 'react';
import { userService, FoodRestrictionItem } from '../services/userService';
import { budgetService } from '../services/budgetService';
import { pantryService } from '../services/pantryService';
import { BudgetStatus } from '../types';
import type { OnboardingData } from '../components/onboarding/OnboardingWizard';
import { buildRestrictionsFromProfile } from '../components/common/AllergyAndPreferenceSelector';
import { authService, UserAccount, LoginParams, RegisterParams } from '../services/authService';

export interface UserMacros {
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  proteinPerKg: number;
}

export interface LunarVegetarianConfig {
  enabled: boolean;
  rule: 'nhi_trai' | 'tu_trai' | 'thap_trai' | 'weekly';
  ruleLabel: string;
  proteinSource: 'vegan' | 'ovo_lacto';
}

export interface UserProfileState {
  name: string;
  gender: 'Nam' | 'Nữ';
  age: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activityLevel: number;
  activityLabel: string;
  nutritionGoal: 'cutting' | 'maintenance' | 'bulking';
  nutritionGoalLabel: string;
  bmr: number;
  tdee: number;
  targetCalories: number;
  macros: UserMacros;
  allergies: string[];
  dislikes: string[];
  foodRestrictions?: FoodRestrictionItem[];
  lunarVegetarian: LunarVegetarianConfig;
}

export interface AppBudgetState {
  weeklyBudget: number;
  dailyCap: number;
  remainingWeek: number;
  spentToday: number;
  spentWeek: number;
  spentMonth: number;
  totalBudgetMonth: number;
}

export interface PantryItemSummary {
  name: string;
  amount: string;
  isNearExpiry: boolean;
}

export interface PantrySummaryState {
  nearExpireCount: number;
  nearExpireItems: string[];
  items: PantryItemSummary[];
}

export interface TodayNutritionState {
  consumedCalories: number;
  consumedProtein: number;
  consumedCarbs: number;
  consumedFat: number;
  cookedMealIds: string[];
}

interface AppContextValue {
  userProfile: UserProfileState;
  budget: AppBudgetState;
  pantrySummary: PantrySummaryState;
  todayNutrition: TodayNutritionState;
  hasCompletedOnboarding: boolean;
  completeOnboarding: (data: OnboardingData) => Promise<void>;
  resetOnboarding: () => void;
  clearAllDataToDefaults: () => void;
  updateNutritionSettings: (newSettings: Partial<UserProfileState> & { weeklyBudget?: number; dailyCap?: number }) => Promise<void>;
  updateFoodRestrictions: (restrictions: FoodRestrictionItem[]) => Promise<void>;
  markMealCooked: (meal: { id: string; name: string; calories: number; protein: number; carbs: number; fat: number; cost: number }) => void;
  unmarkMealCooked: (meal: { id: string; name: string; calories: number; protein: number; carbs: number; fat: number; cost: number }) => void;
  recordReceiptExpense: (amount: number) => void;
  formatVND: (amount: number) => string;
  isSaving: boolean;
  currentUser: UserAccount | null;
  isAuthenticated: boolean;
  loginUser: (params: LoginParams) => Promise<UserAccount>;
  registerUser: (params: RegisterParams) => Promise<UserAccount>;
  logoutUser: () => void;
  setAuthUser: (user: UserAccount | null) => void;
  updatePantrySummary: (summary: Partial<PantrySummaryState>) => void;
}

// Hàm tạo khóa cache tách biệt 100% theo từng UserID (Không dùng key chung)
export const getUserStorageKey = (userId: number | null | undefined, suffix: string): string => {
  if (!userId) return `smartmeal_guest_${suffix}`;
  return `smartmeal_user_${userId}_${suffix}`;
};

// Hồ sơ dinh dưỡng mặc định chuẩn khởi tạo an toàn cho người dùng mới
export const createEmptyUserProfile = (name: string = ''): UserProfileState => {
  const defaultW = 62;
  const defaultH = 168;
  const defaultA = 24;
  const defaultG: 'Nam' | 'Nữ' = 'Nam';
  const defaultGoal: 'cutting' | 'maintenance' | 'bulking' = 'maintenance';
  const calc = calculateNutritionMetrics(defaultG, defaultW, defaultH, defaultA, 1.375, defaultGoal, 30, 45, 25);

  return {
    name: name || 'Người dùng',
    gender: defaultG,
    age: defaultA,
    heightCm: defaultH,
    currentWeightKg: defaultW,
    targetWeightKg: defaultW,
    activityLevel: 1.375,
    activityLabel: 'Vận động vừa (Gym 3-4 buổi/tuần)',
    nutritionGoal: defaultGoal,
    nutritionGoalLabel: 'Duy Trì Vóc Dáng',
    bmr: calc.bmr,
    tdee: calc.tdee,
    targetCalories: calc.targetCalories,
    macros: calc.macros,
    allergies: [],
    dislikes: [],
    foodRestrictions: [],
    lunarVegetarian: {
      enabled: false,
      rule: 'nhi_trai',
      ruleLabel: 'Nhị trai (Mùng 1 & Rằm 15 ÂL)',
      proteinSource: 'ovo_lacto',
    },
  };
};

export const createEmptyBudget = (): AppBudgetState => ({
  weeklyBudget: 700000,
  dailyCap: 100000,
  remainingWeek: 700000,
  spentToday: 0,
  spentWeek: 0,
  spentMonth: 0,
  totalBudgetMonth: 3000000,
});

export const createEmptyPantrySummary = (): PantrySummaryState => ({
  nearExpireCount: 0,
  nearExpireItems: [],
  items: [],
});

export const createEmptyTodayNutrition = (): TodayNutritionState => ({
  consumedCalories: 0,
  consumedProtein: 0,
  consumedCarbs: 0,
  consumedFat: 0,
  cookedMealIds: [],
});

const defaultRestrictions: FoodRestrictionItem[] = [
  { allergenGroupId: 1, allergenGroupName: 'Hải sản có vỏ (Tôm, Cua, Sò)', displayName: 'Hải sản có vỏ (Tôm, Cua, Sò)', restrictionType: 'ALLERGY', severityLevel: 'Critical' },
  { allergenGroupId: 2, allergenGroupName: 'Đậu phộng (Lạc)', displayName: 'Đậu phộng (Lạc)', restrictionType: 'ALLERGY', severityLevel: 'High' },
  { customKeyword: 'Nhộng tằm', displayName: 'Nhộng tằm', restrictionType: 'ALLERGY', severityLevel: 'Critical' },
  { customKeyword: 'Hành lá', displayName: 'Hành lá', restrictionType: 'DISLIKE', severityLevel: 'Medium' },
  { customKeyword: 'Khổ qua', displayName: 'Khổ qua', restrictionType: 'DISLIKE', severityLevel: 'Medium' },
  { customKeyword: 'Mắm tôm', displayName: 'Mắm tôm', restrictionType: 'DISLIKE', severityLevel: 'Medium' },
];

// Giá trị khởi tạo mặc định chuẩn cho người dùng
const defaultUserProfile: UserProfileState = {
  name: 'Người dùng',
  gender: 'Nam',
  age: 22,
  heightCm: 172,
  currentWeightKg: 68,
  targetWeightKg: 65,
  activityLevel: 1.55,
  activityLabel: 'Tập Gym vừa phải (3-5 buổi/tuần)',
  nutritionGoal: 'bulking',
  nutritionGoalLabel: 'Tăng Cơ',
  bmr: 1640,
  tdee: 2542,
  targetCalories: 2200,
  macros: {
    proteinPct: 35,
    carbsPct: 45,
    fatPct: 20,
    proteinG: 193,
    carbsG: 248,
    fatG: 49,
    proteinPerKg: 2.8,
  },
  allergies: ['Hải sản có vỏ (Tôm, Cua, Sò)', 'Đậu phộng (Lạc)', 'Nhộng tằm'],
  dislikes: ['Hành lá', 'Khổ qua', 'Mắm tôm'],
  foodRestrictions: defaultRestrictions,
  lunarVegetarian: {
    enabled: true,
    rule: 'nhi_trai',
    ruleLabel: 'Nhị trai (Mùng 1 & Rằm 15 ÂL)',
    proteinSource: 'ovo_lacto',
  },
};

const defaultBudget: AppBudgetState = {
  weeklyBudget: 0,
  dailyCap: 0,
  remainingWeek: 0,
  spentToday: 0,
  spentWeek: 0,
  spentMonth: 0,
  totalBudgetMonth: 0,
};

const defaultPantrySummary: PantrySummaryState = {
  nearExpireCount: 2,
  nearExpireItems: ['Ức gà phi lê (200g - cận date)', 'Đậu hũ non (150g - cận date)'],
  items: [
    { name: 'Ức gà phi lê', amount: '200g', isNearExpiry: true },
    { name: 'Đậu hũ non', amount: '150g', isNearExpiry: true },
    { name: 'Sữa tươi tiệt trùng', amount: '20ml', isNearExpiry: false },
    { name: 'Rau cải ngọt', amount: '150g', isNearExpiry: false },
    { name: 'Trứng gà ta Ba Huân', amount: '4 quả', isNearExpiry: false },
  ],
};

const defaultTodayNutrition: TodayNutritionState = {
  consumedCalories: 1510,
  consumedProtein: 114,
  consumedCarbs: 165,
  consumedFat: 42,
  cookedMealIds: ['m1'],
};

// Hàm tính toán BMR, TDEE, Calo và Macros chuẩn Y khoa
export function calculateNutritionMetrics(
  gender: 'Nam' | 'Nữ',
  weightKg: number,
  heightCm: number,
  age: number,
  activityLevel: number,
  goal: 'cutting' | 'maintenance' | 'bulking',
  proteinPct: number,
  carbsPct: number,
  fatPct: number
) {
  // Mifflin-St Jeor Formula
  const bmr = Math.round(
    gender === 'Nam'
      ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * age - 161
  );

  const tdee = Math.round(bmr * activityLevel);

  let targetCalories = tdee;
  if (goal === 'cutting') {
    targetCalories = Math.max(1200, tdee - 400);
  } else if (goal === 'bulking') {
    targetCalories = tdee + 300;
  }

  const pPct = proteinPct || 35;
  const cPct = carbsPct || 45;
  const fPct = fatPct || 20;

  const proteinG = Math.round((targetCalories * (pPct / 100)) / 4);
  const carbsG = Math.round((targetCalories * (cPct / 100)) / 4);
  const fatG = Math.round((targetCalories * (fPct / 100)) / 9);
  const proteinPerKg = Number((proteinG / (weightKg || 1)).toFixed(1));

  const goalLabels: Record<string, string> = {
    cutting: 'Giảm Mỡ',
    maintenance: 'Duy Trì',
    bulking: 'Tăng Cơ',
  };

  return {
    bmr,
    tdee,
    targetCalories,
    nutritionGoalLabel: goalLabels[goal] || 'Tăng Cơ',
    macros: {
      proteinPct: pPct,
      carbsPct: cPct,
      fatPct: fPct,
      proteinG,
      carbsG,
      fatG,
      proteinPerKg,
    },
  };
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_auth_user');
      if (saved) return JSON.parse(saved);
    } catch { }
    return null;
  });

  const isAuthenticated = Boolean(currentUser);

  const [userProfile, setUserProfile] = useState<UserProfileState>(() => {
    if (!currentUser) return createEmptyUserProfile();
    try {
      const key = getUserStorageKey(currentUser.userId, 'user');
      const saved = localStorage.getItem(key);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed;
      }
    } catch { }
    return currentUser.userId === 1 ? defaultUserProfile : createEmptyUserProfile(currentUser.fullName);
  });

  const [budget, setBudget] = useState<AppBudgetState>(() => {
    if (!currentUser) return createEmptyBudget();
    try {
      const key = getUserStorageKey(currentUser.userId, 'budget');
      const saved = localStorage.getItem(key);
      if (saved) return JSON.parse(saved);
    } catch { }
    return currentUser.userId === 1 ? defaultBudget : createEmptyBudget();
  });

  const [pantrySummary, setPantrySummary] = useState<PantrySummaryState>(() => {
    if (!currentUser) return createEmptyPantrySummary();
    try {
      const key = getUserStorageKey(currentUser.userId, 'pantry');
      const saved = localStorage.getItem(key);
      if (saved) return JSON.parse(saved);
    } catch { }
    return currentUser.userId === 1 ? defaultPantrySummary : createEmptyPantrySummary();
  });

  const [todayNutrition, setTodayNutrition] = useState<TodayNutritionState>(() => {
    if (!currentUser) return createEmptyTodayNutrition();
    try {
      const key = getUserStorageKey(currentUser.userId, 'nutrition');
      const saved = localStorage.getItem(key);
      if (saved) return JSON.parse(saved);
    } catch { }
    return currentUser.userId === 1 ? defaultTodayNutrition : createEmptyTodayNutrition();
  });

  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState<boolean>(() => {
    if (!currentUser) return false;
    try {
      const key = getUserStorageKey(currentUser.userId, 'onboarding_completed');
      const saved = localStorage.getItem(key);
      if (saved !== null) return saved === 'true';
    } catch { }
    return currentUser.userId === 1 ? true : Boolean(currentUser.hasCompletedOnboarding);
  });

  // Tải & Đồng bộ dữ liệu tươi từ Backend theo UserID của token
  const loadUserDataForUser = async (user: UserAccount | null) => {
    if (!user) {
      setUserProfile(createEmptyUserProfile());
      setBudget(createEmptyBudget());
      setPantrySummary(createEmptyPantrySummary());
      setTodayNutrition(createEmptyTodayNutrition());
      setHasCompletedOnboarding(false);
      return;
    }

    // 1. Kiểm tra cache riêng của User
    const userKey = getUserStorageKey(user.userId, 'user');
    const budgetKey = getUserStorageKey(user.userId, 'budget');
    const pantryKey = getUserStorageKey(user.userId, 'pantry');
    const nutritionKey = getUserStorageKey(user.userId, 'nutrition');
    const obKey = getUserStorageKey(user.userId, 'onboarding_completed');

    let cachedUser: UserProfileState | null = null;
    let cachedBudget: AppBudgetState | null = null;
    let cachedPantry: PantrySummaryState | null = null;
    let cachedNutrition: TodayNutritionState | null = null;
    let cachedOb: boolean | null = null;

    try {
      const uStr = localStorage.getItem(userKey);
      if (uStr) cachedUser = JSON.parse(uStr);
      const bStr = localStorage.getItem(budgetKey);
      if (bStr) cachedBudget = JSON.parse(bStr);
      const pStr = localStorage.getItem(pantryKey);
      if (pStr) cachedPantry = JSON.parse(pStr);
      const nStr = localStorage.getItem(nutritionKey);
      if (nStr) cachedNutrition = JSON.parse(nStr);
      const oStr = localStorage.getItem(obKey);
      if (oStr !== null) cachedOb = oStr === 'true';
    } catch { }

    if (user.userId === 1) {
      setUserProfile(cachedUser || defaultUserProfile);
      setBudget(cachedBudget || defaultBudget);
      setPantrySummary(cachedPantry || defaultPantrySummary);
      setTodayNutrition(cachedNutrition || defaultTodayNutrition);
      setHasCompletedOnboarding(cachedOb !== null ? cachedOb : true);
    } else {
      // User B hoặc tài khoản mới -> 100% CÔ LẬP & KHỞI TẠO TRỐNG
      setUserProfile(cachedUser || createEmptyUserProfile(user.fullName));
      setBudget(cachedBudget || createEmptyBudget());
      setPantrySummary(cachedPantry || createEmptyPantrySummary());
      setTodayNutrition(cachedNutrition || createEmptyTodayNutrition());
      setHasCompletedOnboarding(cachedOb !== null ? cachedOb : Boolean(user.hasCompletedOnboarding));
    }

    // 2. Gọi API lấy dữ liệu tươi từ Backend theo JWT Token
    try {
      const [profileRes, budgetRes, pantryRes, restrRes] = await Promise.allSettled([
        userService.getProfile(),
        budgetService.getSummary(),
        pantryService.getPantry(),
        userService.getUserRestrictions(),
      ]);

      if (profileRes.status === 'fulfilled' && profileRes.value?.success && profileRes.value.data) {
        const p = profileRes.value.data;
        setUserProfile((prev) => {
          const actNum = typeof p.activityLevel === 'number'
            ? p.activityLevel
            : p.activityLevel === 'low' ? 1.2 : p.activityLevel === 'moderate' ? 1.375 : p.activityLevel === 'active' ? 1.55 : (prev.activityLevel || 1.375);
          const genderNormalized: 'Nam' | 'Nữ' = p.gender === 'Nữ' || p.gender === 'nu' ? 'Nữ' : p.gender === 'Nam' ? 'Nam' : (prev.gender || 'Nam');
          const goalNormalized: 'cutting' | 'maintenance' | 'bulking' =
            p.goal === 'cutting' ? 'cutting' : p.goal === 'bulking' ? 'bulking' : p.goal === 'maintenance' ? 'maintenance' : (prev.nutritionGoal || 'maintenance');

          const finalH = (p.heightCm && p.heightCm > 0) ? p.heightCm : (prev.heightCm > 0 ? prev.heightCm : 168);
          const finalW = (p.weightKg && p.weightKg > 0) ? p.weightKg : (prev.currentWeightKg > 0 ? prev.currentWeightKg : 62);
          const finalA = (p.age && p.age > 0) ? p.age : (prev.age > 0 ? prev.age : 24);

          const calc = calculateNutritionMetrics(
            genderNormalized,
            finalW,
            finalH,
            finalA,
            actNum,
            goalNormalized,
            prev.macros?.proteinPct || 30,
            prev.macros?.carbsPct || 45,
            prev.macros?.fatPct || 25
          );

          const updated: UserProfileState = {
            ...prev,
            name: p.name || prev.name || user.fullName,
            gender: genderNormalized,
            age: finalA,
            heightCm: finalH,
            currentWeightKg: finalW,
            targetWeightKg: (p.weightKg && p.weightKg > 0) ? p.weightKg : (prev.targetWeightKg > 0 ? prev.targetWeightKg : finalW),
            activityLevel: actNum,
            nutritionGoal: goalNormalized,
            nutritionGoalLabel: calc.nutritionGoalLabel,
            bmr: calc.bmr,
            tdee: calc.tdee,
            targetCalories: (p.targetCalories && p.targetCalories > 500) ? p.targetCalories : calc.targetCalories,
            macros: calc.macros,
            allergies: (p.allergies && p.allergies.length > 0) ? p.allergies : prev.allergies,
            dislikes: (p.dislikes && p.dislikes.length > 0) ? p.dislikes : prev.dislikes,
            foodRestrictions: (p.foodRestrictions && p.foodRestrictions.length > 0) ? p.foodRestrictions : prev.foodRestrictions,
            lunarVegetarian: prev.lunarVegetarian,
          };
          try {
            localStorage.setItem(userKey, JSON.stringify(updated));
          } catch { }
          return updated;
        });
      }

      if (budgetRes.status === 'fulfilled' && budgetRes.value?.success && budgetRes.value.data) {
        const b = budgetRes.value.data as any;
        setBudget((prev) => {
          const weeklyB = (b.weeklyBudget && Number(b.weeklyBudget) > 0)
            ? Number(b.weeklyBudget)
            : (prev.weeklyBudget > 0 ? prev.weeklyBudget : 700000);
          const spentW = typeof b.weeklySpent === 'number' ? b.weeklySpent : (prev.spentWeek || 0);
          const spentM = typeof b.spentMonth === 'number' ? b.spentMonth : (prev.spentMonth || 0);
          const remW = typeof b.remainingBudget === 'number' ? b.remainingBudget : Math.max(0, weeklyB - spentW);
          const totalM = (b.totalBudgetMonth && Number(b.totalBudgetMonth) > 0)
            ? Number(b.totalBudgetMonth)
            : (weeklyB * 4 + 100000);

          const updated: AppBudgetState = {
            ...prev,
            weeklyBudget: weeklyB,
            dailyCap: Math.round(weeklyB / 7),
            remainingWeek: remW,
            spentWeek: spentW,
            spentMonth: spentM,
            totalBudgetMonth: totalM,
          };
          try {
            localStorage.setItem(budgetKey, JSON.stringify(updated));
          } catch { }
          return updated;
        });
      }

      if (pantryRes.status === 'fulfilled' && pantryRes.value?.success) {
        const pData = pantryRes.value.data as any;
        const raw = Array.isArray(pData) ? pData : (pData?.all || []);
        const items = raw.map((it: any) => ({
          name: it.IngredientName || it.ingredientName || it.name,
          amount: `${it.CurrentQuantity || it.currentQuantity || 0}${it.Unit || it.unit || 'g'}`,
          isNearExpiry: it.DaysRemaining !== undefined ? Number(it.DaysRemaining) <= 2 : false,
        }));
        const nearExp = items.filter((i: any) => i.isNearExpiry);
        const updatedPantry: PantrySummaryState = {
          nearExpireCount: pData?.summary?.expiringSoonCount !== undefined ? Number(pData.summary.expiringSoonCount) : nearExp.length,
          nearExpireItems: nearExp.map((i: any) => `${i.name} (${i.amount} - cận date)`),
          items,
        };
        setPantrySummary(updatedPantry);
        try {
          localStorage.setItem(pantryKey, JSON.stringify(updatedPantry));
          const compMap: Record<string, 'ngan_mat' | 'ngan_dong' | 'do_kho'> = {
            CoolChiller: 'ngan_mat',
            Freezer: 'ngan_dong',
            DryPantry: 'do_kho',
          };
          const mappedFullPantry = raw.map((it: any) => {
            const days = it.DaysRemaining !== undefined ? Number(it.DaysRemaining) : 5;
            return {
              id: String(it.PantryItemId),
              name: it.IngredientName || it.ingredientName || it.name,
              compartment: compMap[it.Compartment] || 'ngan_mat',
              currentAmount: Number(it.CurrentQuantity ?? 1),
              initialAmount: Number(it.InitialQuantity ?? it.CurrentQuantity ?? 1),
              unit: it.Unit || 'g',
              purchaseDate: it.PurchaseDate ? new Date(it.PurchaseDate).toLocaleDateString('vi-VN') : 'Hôm nay',
              daysLeft: days,
              status: days <= 1 ? 'danger' : days <= 3 ? 'warning' : 'safe',
              warningNote: days <= 1 ? 'Cận date: Còn 1 ngày' : days <= 3 ? `Cận date: Còn ${days} ngày` : undefined,
            };
          });
          localStorage.setItem(
            getUserStorageKey(user.userId, 'virtual_pantry_items'),
            JSON.stringify(mappedFullPantry)
          );
        } catch { }
      }

      if (restrRes.status === 'fulfilled' && restrRes.value?.success && restrRes.value.data?.rawList) {
        const rawList = restrRes.value.data.rawList;
        setUserProfile((prev) => {
          const updated: UserProfileState = {
            ...prev,
            foodRestrictions: rawList,
            allergies: restrRes.value.data.allergies || prev.allergies,
            dislikes: restrRes.value.data.dislikes || prev.dislikes,
          };
          try {
            localStorage.setItem(userKey, JSON.stringify(updated));
          } catch { }
          return updated;
        });
      }
    } catch (err) {
      console.warn('[AppContext] Không thể đồng bộ từ Backend:', err);
    }
  };

  // Tự động đồng bộ mỗi khi User đăng nhập, tải lại trang hoặc vừa quét hóa đơn OCR thành công
  useEffect(() => {
    if (currentUser) {
      loadUserDataForUser(currentUser);
    }
    const handleReceiptSynced = () => {
      if (currentUser) {
        loadUserDataForUser(currentUser);
      }
    };
    window.addEventListener('smartmeal_receipt_synced', handleReceiptSynced);
    return () => window.removeEventListener('smartmeal_receipt_synced', handleReceiptSynced);
  }, [currentUser?.userId]);

  // Đăng nhập hệ thống kết nối Stored Procedure SQL Server
  const loginUser = async (params: LoginParams): Promise<UserAccount> => {
    const res = await authService.login(params);
    if (res.success && res.data) {
      setCurrentUser(res.data);
      try {
        localStorage.setItem('smartmeal_auth_user', JSON.stringify(res.data));
        if (res.data.accessToken) {
          localStorage.setItem('smartmeal_auth_token', res.data.accessToken);
        }
      } catch { }
      await loadUserDataForUser(res.data);
      return res.data;
    }
    throw new Error(res.message || 'Đăng nhập thất bại.');
  };

  // Đăng ký tài khoản mới kết nối Stored Procedure sp_RegisterUser
  const registerUser = async (params: RegisterParams): Promise<UserAccount> => {
    const res = await authService.register(params);
    if (res.success && res.data) {
      setCurrentUser(res.data);
      try {
        localStorage.setItem('smartmeal_auth_user', JSON.stringify(res.data));
        if (res.data.accessToken) {
          localStorage.setItem('smartmeal_auth_token', res.data.accessToken);
        }
      } catch { }
      await loadUserDataForUser(res.data);
      return res.data;
    }
    throw new Error(res.message || 'Đăng ký thất bại.');
  };

  // Đăng xuất: Chỉ xóa phiên đăng nhập & state trên RAM, GIỮ NGUYÊN dữ liệu đã lưu theo từng UserID (smartmeal_user_<id>_*)
  const logoutUser = () => {
    // 1. Reset sạch toàn bộ React state về trạng thái khách
    setCurrentUser(null);
    setUserProfile(createEmptyUserProfile());
    setBudget(createEmptyBudget());
    setPantrySummary(createEmptyPantrySummary());
    setTodayNutrition(createEmptyTodayNutrition());
    setHasCompletedOnboarding(false);

    // 2. Chỉ xóa token/phiên đăng nhập và cache khách tạm; tuyệt đối không xóa smartmeal_user_<id>_*
    try {
      localStorage.removeItem('smartmeal_auth_user');
      localStorage.removeItem('smartmeal_auth_token');
      localStorage.removeItem('smartmeal_onboarding_step');
      const guestKeysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('smartmeal_guest_')) {
          guestKeysToRemove.push(k);
        }
      }
      guestKeysToRemove.forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();
    } catch { }
  };

  // Cập nhật session tài khoản
  const setAuthUser = (user: UserAccount | null) => {
    setCurrentUser(user);
    try {
      if (user) {
        localStorage.setItem('smartmeal_auth_user', JSON.stringify(user));
        if (user.accessToken) {
          localStorage.setItem('smartmeal_auth_token', user.accessToken);
        }
      } else {
        localStorage.removeItem('smartmeal_auth_user');
        localStorage.removeItem('smartmeal_auth_token');
      }
    } catch { }
    loadUserDataForUser(user);
  };

  const [isSaving, setIsSaving] = useState(false);

  // Format tiền VNĐ
  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
  };

  // Thiết lập lại onboarding cho mục đích demo/kiểm thử (BẢO LƯU TOÀN BỘ DỮ LIỆU ĐÃ NHẬP CỦA USER)
  const resetOnboarding = () => {
    try {
      localStorage.setItem('smartmeal_onboarding_completed', 'false');
    } catch { }
    setHasCompletedOnboarding(false);
  };

  // Khôi phục hoàn toàn về mặc định ban đầu theo UserID
  const clearAllDataToDefaults = () => {
    try {
      const uId = currentUser?.userId;
      localStorage.removeItem(getUserStorageKey(uId, 'onboarding_completed'));
      localStorage.removeItem(getUserStorageKey(uId, 'onboarding_form_data'));
      localStorage.removeItem(getUserStorageKey(uId, 'user'));
      localStorage.removeItem(getUserStorageKey(uId, 'budget'));
      localStorage.removeItem(getUserStorageKey(uId, 'nutrition'));
      localStorage.removeItem(getUserStorageKey(uId, 'pantry'));
      localStorage.removeItem('smartmeal_onboarding_step');
    } catch { }
    if (currentUser?.userId === 1) {
      setUserProfile(defaultUserProfile);
      setBudget(defaultBudget);
      setTodayNutrition(defaultTodayNutrition);
      setHasCompletedOnboarding(true);
    } else {
      setUserProfile(createEmptyUserProfile(currentUser?.fullName || ''));
      setBudget(createEmptyBudget());
      setTodayNutrition(createEmptyTodayNutrition());
      setPantrySummary(createEmptyPantrySummary());
      setHasCompletedOnboarding(false);
    }
  };

  // Hoàn tất Onboarding Wizard: tính toán lại toàn bộ chỉ số, lưu LocalStorage & đồng bộ Database SQL Server
  const completeOnboarding = async (data: OnboardingData) => {
    setIsSaving(true);
    try {
      // 1. Lưu lại nguyên trạng OnboardingData vào localStorage để khi mở lại Onboarding luôn giữ trọn vẹn dữ liệu
      try {
        localStorage.setItem('smartmeal_onboarding_form_data', JSON.stringify(data));
        localStorage.removeItem('smartmeal_onboarding_step');
      } catch { }

      const resolvedRestrictions = (data.foodRestrictions && data.foodRestrictions.length > 0)
        ? data.foodRestrictions
        : buildRestrictionsFromProfile(data.allergies, data.dislikedIngredients, userProfile.foodRestrictions);

      const mappedAllergies = resolvedRestrictions
        .filter((r) => r.restrictionType === 'ALLERGY')
        .map((r) => r.displayName);

      const mappedDislikes = resolvedRestrictions
        .filter((r) => r.restrictionType === 'DISLIKE')
        .map((r) => r.displayName);

      const goalMap = {
        cutting: 'cutting' as const,
        bulking: 'bulking' as const,
        eat_clean: 'maintenance' as const,
      };

      const activityMap = {
        low: 1.2,
        moderate: 1.375,
        active: 1.55,
        athlete: 1.725,
      };

      const activityLabelMap = {
        low: 'Ít vận động (Văn phòng)',
        moderate: 'Vận động vừa (Gym 3-4 buổi/tuần)',
        active: 'Năng động (Gym 5-6 buổi/tuần)',
        athlete: 'Cường độ rất cao (Vận động viên)',
      };

      const genderVal = data.gender === 'nu' ? ('Nữ' as const) : ('Nam' as const);
      const goalVal = goalMap[data.goal] || 'bulking';
      const activityLevelVal = activityMap[data.activityLevel] || 1.375;
      const activityLabelVal = activityLabelMap[data.activityLevel] || 'Vận động vừa';

      // 2. Tính toán lại BMR, TDEE, Calo, Macros chuẩn y khoa Mifflin-St Jeor
      const calc = calculateNutritionMetrics(
        genderVal,
        data.weight,
        data.height,
        data.age,
        activityLevelVal,
        goalVal,
        goalVal === 'bulking' ? 35 : goalVal === 'cutting' ? 40 : 30,
        goalVal === 'bulking' ? 45 : goalVal === 'cutting' ? 35 : 50,
        goalVal === 'bulking' ? 20 : goalVal === 'cutting' ? 25 : 20
      );

      const vegRuleLabelMap: Record<string, string> = {
        nhi_trai: 'Nhị trai (Mùng 1 & Rằm 15 ÂL)',
        tu_trai: 'Tứ trai (1, 14, 15, 30 ÂL)',
        monday: 'Thứ Hai Xanh (Green Monday)',
        none: 'Không ăn chay',
      };

      const vegRuleVal: 'nhi_trai' | 'tu_trai' | 'thap_trai' | 'weekly' =
        data.vegSchedule === 'tu_trai'
          ? 'tu_trai'
          : data.vegSchedule === 'monday'
            ? 'weekly'
            : 'nhi_trai';

      const finalName = data.fullName?.trim() || (userProfile.name !== 'Người dùng' ? userProfile.name : '') || currentUser?.fullName || 'Người dùng';

      const finalProfile: UserProfileState = {
        name: finalName,
        gender: genderVal,
        age: data.age,
        heightCm: data.height,
        currentWeightKg: data.weight,
        targetWeightKg: goalVal === 'cutting' ? data.weight - 3 : goalVal === 'bulking' ? data.weight + 3 : data.weight,
        activityLevel: activityLevelVal,
        activityLabel: activityLabelVal,
        nutritionGoal: goalVal,
        nutritionGoalLabel: calc.nutritionGoalLabel,
        bmr: calc.bmr,
        tdee: calc.tdee,
        targetCalories: calc.targetCalories,
        macros: calc.macros,
        allergies: mappedAllergies,
        dislikes: mappedDislikes,
        foodRestrictions: resolvedRestrictions,
        lunarVegetarian: {
          enabled: Boolean(data.autoLunarVeg && data.vegSchedule !== 'none'),
          rule: vegRuleVal,
          ruleLabel: vegRuleLabelMap[data.vegSchedule] || 'Nhị trai',
          proteinSource: data.gymVegType || 'ovo_lacto',
        },
      };

      // Cập nhật State & Lưu LocalStorage theo UserID
      setUserProfile(finalProfile);
      try {
        localStorage.setItem(getUserStorageKey(currentUser?.userId, 'user'), JSON.stringify(finalProfile));
      } catch { }
      window.dispatchEvent(new CustomEvent('smartmeal_user_data_updated', { detail: finalProfile }));
      window.dispatchEvent(new CustomEvent('smartmeal_user_data_updated', { detail: finalProfile }));

      // 3. Cập nhật Ngân sách
      const dailyCap = Math.round(data.weeklyBudget / 7);
      setBudget((prev) => {
        const updatedBudget: AppBudgetState = {
          ...prev,
          weeklyBudget: data.weeklyBudget,
          dailyCap: dailyCap,
          remainingWeek: Math.max(0, data.weeklyBudget - prev.spentWeek),
        };
        try {
          localStorage.setItem(getUserStorageKey(currentUser?.userId, 'budget'), JSON.stringify(updatedBudget));
        } catch { }
        return updatedBudget;
      });

      // 4. Đánh dấu đã hoàn thành onboarding
      try {
        localStorage.setItem(getUserStorageKey(currentUser?.userId, 'onboarding_completed'), 'true');
      } catch { }
      setHasCompletedOnboarding(true);

      // 5. Đồng bộ lên SQL Server Database (JWT tự động trích xuất đúng UserId)
      await userService.updateProfile({
        fullName: finalProfile.name,
        name: finalProfile.name,
        gender: finalProfile.gender,
        age: finalProfile.age,
        heightCm: finalProfile.heightCm,
        weightKg: finalProfile.currentWeightKg,
        activityLevel: finalProfile.activityLevel > 1.5 ? 'Active' : 'Moderate',
        goal: finalProfile.nutritionGoal === 'bulking' ? 'Bulking' : finalProfile.nutritionGoal === 'cutting' ? 'Cutting' : 'Maintenance',
        targetCalories: finalProfile.targetCalories,
        targetProteinG: finalProfile.macros.proteinG,
        targetCarbsG: finalProfile.macros.carbsG,
        targetFatG: finalProfile.macros.fatG,
        weeklyBudgetVND: data.weeklyBudget,
        allergies: finalProfile.allergies,
      });

      // 6. Lưu danh sách Dị ứng & Khẩu vị chi tiết vào bảng User_Food_Restrictions
      try {
        await userService.saveUserRestrictions(resolvedRestrictions);
      } catch (err) {
        console.warn('Lỗi lưu restrictions lên backend SQL Server:', err);
      }

    } catch (error) {
      console.warn('Lỗi khi lưu Onboarding lên Server:', error);
    } finally {
      setIsSaving(false);
    }
  };

  // Hàm cập nhật cấu hình dinh dưỡng (Được gọi từ NutritionDietarySettings)
  const updateNutritionSettings = async (
    newSettings: Partial<UserProfileState> & { weeklyBudget?: number; dailyCap?: number }
  ) => {
    setIsSaving(true);
    try {
      // 1. Tính toán lại toàn bộ chỉ số dinh dưỡng liên quan
      const mergedProfile = { ...userProfile, ...newSettings };
      const calculated = calculateNutritionMetrics(
        mergedProfile.gender,
        mergedProfile.currentWeightKg,
        mergedProfile.heightCm,
        mergedProfile.age,
        mergedProfile.activityLevel,
        mergedProfile.nutritionGoal,
        newSettings.macros?.proteinPct ?? mergedProfile.macros.proteinPct,
        newSettings.macros?.carbsPct ?? mergedProfile.macros.carbsPct,
        newSettings.macros?.fatPct ?? mergedProfile.macros.fatPct
      );

      const allergies = newSettings.allergies ?? userProfile.allergies;
      const dislikes = newSettings.dislikes ?? userProfile.dislikes;
      const foodRestrictions = newSettings.foodRestrictions ?? userProfile.foodRestrictions ?? buildRestrictionsFromProfile(allergies, dislikes);

      const finalProfile: UserProfileState = {
        ...mergedProfile,
        ...calculated,
        allergies,
        dislikes,
        foodRestrictions,
        lunarVegetarian: newSettings.lunarVegetarian ?? userProfile.lunarVegetarian,
      };

      setUserProfile(finalProfile);
      try {
        localStorage.setItem(getUserStorageKey(currentUser?.userId, 'user'), JSON.stringify(finalProfile));
      } catch { }
      window.dispatchEvent(new CustomEvent('smartmeal_user_data_updated', { detail: finalProfile }));

      // 2. Cập nhật Ngân sách
      if (newSettings.weeklyBudget !== undefined || newSettings.dailyCap !== undefined) {
        setBudget((prev) => {
          const updatedBudget: AppBudgetState = {
            ...prev,
            weeklyBudget: newSettings.weeklyBudget ?? prev.weeklyBudget,
            dailyCap: newSettings.dailyCap ?? prev.dailyCap,
            remainingWeek: newSettings.weeklyBudget
              ? Math.max(0, newSettings.weeklyBudget - prev.spentWeek)
              : prev.remainingWeek,
          };
          try {
            localStorage.setItem(getUserStorageKey(currentUser?.userId, 'budget'), JSON.stringify(updatedBudget));
          } catch { }
          window.dispatchEvent(new CustomEvent('smartmeal_budget_updated', { detail: updatedBudget }));
          return updatedBudget;
        });
      }

      // 3. Đồng bộ vào form draft Onboarding theo UserID
      try {
        const formKey = getUserStorageKey(currentUser?.userId, 'onboarding_form_data');
        const savedFormStr = localStorage.getItem(formKey);
        const prevForm = savedFormStr ? JSON.parse(savedFormStr) : {};
        const syncedForm = {
          ...prevForm,
          fullName: finalProfile.name,
          gender: finalProfile.gender === 'Nữ' ? 'nu' : 'nam',
          age: finalProfile.age,
          height: finalProfile.heightCm,
          weight: finalProfile.currentWeightKg,
          goal: finalProfile.nutritionGoal === 'cutting' ? 'cutting' : finalProfile.nutritionGoal === 'maintenance' ? 'eat_clean' : 'bulking',
          weeklyBudget: newSettings.weeklyBudget ?? budget.weeklyBudget,
          dislikedIngredients: finalProfile.dislikes,
          allergies: finalProfile.allergies,
          foodRestrictions: finalProfile.foodRestrictions,
          autoLunarVeg: finalProfile.lunarVegetarian?.enabled,
          vegSchedule: finalProfile.lunarVegetarian?.rule === 'tu_trai' ? 'tu_trai' : finalProfile.lunarVegetarian?.rule === 'weekly' ? 'monday' : 'nhi_trai',
          gymVegType: finalProfile.lunarVegetarian?.proteinSource || 'ovo_lacto',
        };
        localStorage.setItem(formKey, JSON.stringify(syncedForm));
      } catch { }

      // 4. Gửi cập nhật đến backend SQL Server
      await userService.updateProfile({
        fullName: finalProfile.name,
        name: finalProfile.name,
        gender: finalProfile.gender,
        age: finalProfile.age,
        heightCm: finalProfile.heightCm,
        weightKg: finalProfile.currentWeightKg,
        activityLevel: finalProfile.activityLevel > 1.5 ? 'Active' : 'Moderate',
        goal: finalProfile.nutritionGoal === 'bulking' ? 'Bulking' : finalProfile.nutritionGoal === 'cutting' ? 'Cutting' : 'Maintenance',
        targetCalories: finalProfile.targetCalories,
        targetProteinG: finalProfile.macros.proteinG,
        targetCarbsG: finalProfile.macros.carbsG,
        targetFatG: finalProfile.macros.fatG,
        weeklyBudgetVND: newSettings.weeklyBudget ?? budget.weeklyBudget,
        allergies: finalProfile.allergies,
      });

    } catch (error) {
      console.warn('Lỗi khi lưu cấu hình lên Server:', error);
    } finally {
      setIsSaving(false);
    }
  };

  // Cập nhật Danh sách Dị ứng & Khẩu vị (Single Source of Truth đồng bộ Stored Procedure SQL Server)
  const updateFoodRestrictions = async (restrictions: FoodRestrictionItem[]) => {
    setIsSaving(true);
    const allergies = restrictions
      .filter((r) => r.restrictionType === 'ALLERGY')
      .map((r) => r.displayName);
    const dislikes = restrictions
      .filter((r) => r.restrictionType === 'DISLIKE')
      .map((r) => r.displayName);

    setUserProfile((prev) => {
      const updated: UserProfileState = {
        ...prev,
        allergies,
        dislikes,
        foodRestrictions: restrictions,
      };
      try {
        localStorage.setItem(getUserStorageKey(currentUser?.userId, 'user'), JSON.stringify(updated));
      } catch { }
      return updated;
    });

    // Đồng bộ vào Onboarding draft theo UserID
    try {
      const formKey = getUserStorageKey(currentUser?.userId, 'onboarding_form_data');
      const savedFormStr = localStorage.getItem(formKey);
      if (savedFormStr) {
        const prevForm = JSON.parse(savedFormStr);
        prevForm.allergies = allergies;
        prevForm.dislikedIngredients = dislikes;
        prevForm.foodRestrictions = restrictions;
        localStorage.setItem(formKey, JSON.stringify(prevForm));
      }
    } catch { }

    try {
      await userService.saveUserRestrictions(restrictions);
    } catch (err) {
      console.warn('Lỗi lưu restrictions lên backend SQL Server:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // Đánh dấu bữa ăn đã nấu
  const markMealCooked = (meal: { id: string; name: string; calories: number; protein: number; carbs: number; fat: number; cost: number }) => {
    setTodayNutrition((prev) => {
      if (prev.cookedMealIds.includes(meal.id)) return prev;
      const updated: TodayNutritionState = {
        consumedCalories: prev.consumedCalories + meal.calories,
        consumedProtein: prev.consumedProtein + meal.protein,
        consumedCarbs: prev.consumedCarbs + meal.carbs,
        consumedFat: prev.consumedFat + meal.fat,
        cookedMealIds: [...prev.cookedMealIds, meal.id],
      };
      try {
        localStorage.setItem(getUserStorageKey(currentUser?.userId, 'nutrition'), JSON.stringify(updated));
      } catch { }
      return updated;
    });

    setBudget((prev) => {
      const updated: AppBudgetState = {
        ...prev,
        spentToday: prev.spentToday + meal.cost,
        spentWeek: prev.spentWeek + meal.cost,
        remainingWeek: Math.max(0, prev.remainingWeek - meal.cost),
      };
      try {
        localStorage.setItem(getUserStorageKey(currentUser?.userId, 'budget'), JSON.stringify(updated));
      } catch { }
      return updated;
    });
  };

  // Hủy đánh dấu bữa ăn đã nấu
  const unmarkMealCooked = (meal: { id: string; name: string; calories: number; protein: number; carbs: number; fat: number; cost: number }) => {
    setTodayNutrition((prev) => {
      if (!prev.cookedMealIds.includes(meal.id)) return prev;
      const updated: TodayNutritionState = {
        consumedCalories: Math.max(0, prev.consumedCalories - meal.calories),
        consumedProtein: Math.max(0, prev.consumedProtein - meal.protein),
        consumedCarbs: Math.max(0, prev.consumedCarbs - meal.carbs),
        consumedFat: Math.max(0, prev.consumedFat - meal.fat),
        cookedMealIds: prev.cookedMealIds.filter((id) => id !== meal.id),
      };
      try {
        localStorage.setItem(getUserStorageKey(currentUser?.userId, 'nutrition'), JSON.stringify(updated));
      } catch { }
      return updated;
    });

    setBudget((prev) => {
      const updated: AppBudgetState = {
        ...prev,
        spentToday: Math.max(0, prev.spentToday - meal.cost),
        spentWeek: Math.max(0, prev.spentWeek - meal.cost),
        remainingWeek: prev.remainingWeek + meal.cost,
      };
      try {
        localStorage.setItem(getUserStorageKey(currentUser?.userId, 'budget'), JSON.stringify(updated));
      } catch { }
      return updated;
    });
  };

  // Ghi nhận chi tiêu từ hóa đơn quét OCR siêu thị
  const recordReceiptExpense = (amount: number) => {
    setBudget((prev) => {
      const updated: AppBudgetState = {
        ...prev,
        spentToday: prev.spentToday + amount,
        spentWeek: prev.spentWeek + amount,
        spentMonth: prev.spentMonth + amount,
        remainingWeek: Math.max(0, prev.remainingWeek - amount),
      };
      try {
        localStorage.setItem(getUserStorageKey(currentUser?.userId, 'budget'), JSON.stringify(updated));
      } catch { }
      return updated;
    });
  };

  const updatePantrySummary = useCallback((summary: Partial<PantrySummaryState>) => {
    setPantrySummary((prev) => {
      const updated: PantrySummaryState = {
        ...prev,
        ...summary,
      };
      try {
        localStorage.setItem(getUserStorageKey(currentUser?.userId, 'pantry'), JSON.stringify(updated));
      } catch { }
      return updated;
    });
  }, [currentUser?.userId]);

  return (
    <AppContext.Provider
      value={{
        userProfile,
        budget,
        pantrySummary,
        todayNutrition,
        hasCompletedOnboarding,
        completeOnboarding,
        resetOnboarding,
        clearAllDataToDefaults,
        updateNutritionSettings,
        updateFoodRestrictions,
        markMealCooked,
        unmarkMealCooked,
        recordReceiptExpense,
        formatVND,
        isSaving,
        currentUser,
        isAuthenticated,
        loginUser,
        registerUser,
        logoutUser,
        setAuthUser,
        updatePantrySummary,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
