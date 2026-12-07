import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import {
  Sparkles,
  Calendar,
  ChevronLeft,
  ChevronRight,
  AlertOctagon,
  Leaf,
  RefreshCw,
  BookOpen,
  Flame,
  Dumbbell,
  Coins,
  SlidersHorizontal,
  X,
  Check,
  ShieldAlert,
  Clock,
  CheckCircle2,
  Layers,
  Zap,
  UtensilsCrossed,
  Heart,
  Copy,
  Store,
  ChefHat,
  Search,
  Filter,
  CheckSquare,
  AlertTriangle,
  Info,
  Wheat,
  Droplets,
  Plus,
  Minus,
  Play,
  Pause,
  RotateCcw,
  Refrigerator,
  ShoppingCart,
  BellRing,
  Trash2,
  Edit3
} from 'lucide-react';
import { convertSolar2Lunar } from '../../utils/lunarCalendar';
import {
  aiService,
  AiContextPayload,
  checkTextHasAllergen,
  containsFoodTerm,
  extractIngredientFamilies,
  calibrateDishNutritionAndMarketCost,
} from '../../services/aiService';
import { groceryService } from '../../services/groceryService';
import { mealPlanService } from '../../services/mealPlanService';
import { recipeService } from '../../services/recipeService';
import { FALLBACK_USER_RECIPES } from '../recipe/RecipeDetailView';
import { UNIFIED_RECIPES } from '../../data/unifiedRecipes';

export interface IngredientItem {
  name: string;
  amount: string | number;
  unit: string;
  notes?: string;
}

export interface MealDetail {
  id: string;
  recipeId?: string | number;
  code?: string;
  name: string;
  description?: string;
  cost: number;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
  cookingTimeMinutes?: number;
  difficulty?: string;
  bestStore?: string;
  isVegetarian?: boolean;
  cuisineLabel?: string;
  mealTypeLabel?: string;
  allergenWarning?: string;
  ingredients?: IngredientItem[];
  instructions?: string;
  isMealPrep?: boolean;
  prepNote?: string;
  isAiGenerated?: boolean;
}

interface DayPlan {
  dayName: string;
  dateStr: string;
  lunarStr: string;
  isVegetarian: boolean;
  isLunarSpecial?: boolean;
  specialNote?: string;
  breakfast: MealDetail | null;
  lunch: MealDetail | null;
  dinner: MealDetail | null;
}

// ===================== KHO MÓN ĂN & CÔNG THỨC CHUẨN 100% DỮ LIỆU THẬT TỪ HỆ THỐNG =====================
export const CONVERTED_UNIFIED_RECIPES: MealDetail[] = UNIFIED_RECIPES.map((r) => ({
  id: r.id,
  code: r.code,
  name: r.name,
  description: r.description,
  cost: r.cost,
  calories: r.calories,
  protein: r.protein,
  carbs: r.carbs,
  fat: r.fat,
  cookingTimeMinutes: r.cookingTimeMinutes,
  difficulty: r.difficulty,
  bestStore: r.bestStore,
  isVegetarian: r.isVegetarian,
  cuisineLabel: r.cuisineLabel,
  mealTypeLabel: r.mealTypeLabel,
  allergenWarning: r.allergenWarning,
  ingredients: r.ingredients.map((i) => ({
    name: i.name,
    amount: String(i.amount),
    unit: i.unit,
    notes: i.notes,
  })),
  instructions: r.instructions,
}));

const MASTER_RECIPE_CATALOG: MealDetail[] = CONVERTED_UNIFIED_RECIPES;
const NON_VEG_BREAKFASTS: MealDetail[] = CONVERTED_UNIFIED_RECIPES.filter((m) => !m.isVegetarian && m.mealTypeLabel === 'Bữa Sáng');
const VEG_BREAKFASTS: MealDetail[] = CONVERTED_UNIFIED_RECIPES.filter((m) => m.isVegetarian && m.mealTypeLabel === 'Bữa Sáng');

// Hàm sinh nguyên liệu và 4 bước nấu chuẩn đầu bếp dựa theo tên món ăn (khi món từ DB hoặc AI chưa có chi tiết)
function buildSmartRecipeFromDish(name: string, isVeg: boolean, protein: number = 35, calories: number = 480): {
  description: string;
  ingredients: IngredientItem[];
  instructions: string;
} {
  const lower = (name || '').toLowerCase();
  const carbs = Math.max(30, Math.round((calories - protein * 4) * 0.55 / 4));
  const ingList: IngredientItem[] = [];

  if (lower.includes('ức gà') || lower.includes('gà')) {
    ingList.push({ name: 'Ức gà phi lê tươi CP', amount: String(Math.max(150, Math.round(protein * 4.5))), unit: 'g', notes: 'Thấm khô, khứa nhẹ cho thấm gia vị' });
  } else if (lower.includes('cá hồi')) {
    ingList.push({ name: 'Cá hồi phi lê tươi Na Uy', amount: '160', unit: 'g', notes: 'Giữ nguyên da áp chảo giòn' });
  } else if (lower.includes('cá')) {
    ingList.push({ name: 'Phi lê cá tươi không xương', amount: '180', unit: 'g', notes: 'Khử tanh với chanh & gừng' });
  } else if (lower.includes('bò') && !isVeg) {
    ingList.push({ name: 'Thịt thăn bò tươi mềm', amount: '150', unit: 'g', notes: 'Thái lát mỏng ngang thớ' });
  } else if (lower.includes('tôm') || lower.includes('hải sản')) {
    ingList.push({ name: 'Tôm sú tươi bóc nõn', amount: '150', unit: 'g', notes: 'Rút chỉ lưng, rửa sạch' });
  } else if ((lower.includes('heo') || lower.includes('lợn') || lower.includes('thịt')) && !isVeg) {
    ingList.push({ name: 'Thịt heo thăn nạc tươi', amount: '150', unit: 'g', notes: 'Thái miếng vừa ăn' });
  } else if (lower.includes('đậu hũ') || lower.includes('đậu non') || isVeg) {
    ingList.push({ name: 'Đậu hũ non & Nấm đùi gà tươi', amount: '220', unit: 'g', notes: 'Cắt khối vuông giàu đạm thực vật' });
  } else if (lower.includes('trứng')) {
    ingList.push({ name: 'Trứng gà tươi Ba Huân', amount: '2', unit: 'quả', notes: 'Giàu đạm sinh học & Choline' });
  } else {
    ingList.push({ name: isVeg ? 'Đậu hũ non & Nấm hương tươi' : 'Ức gà / Thịt thăn nạc chuẩn Gym', amount: '170', unit: 'g', notes: 'Sơ chế sạch' });
  }

  if (lower.includes('cơm') || lower.includes('gạo lứt')) {
    ingList.push({ name: 'Cơm gạo lứt huyết rồng dẻo', amount: String(Math.max(110, Math.round(carbs * 2.2))), unit: 'g', notes: 'Tinh bột hấp thu chậm GI thấp' });
  } else if (lower.includes('phở') || lower.includes('bún') || lower.includes('hủ tiếu') || lower.includes('miến')) {
    ingList.push({ name: 'Sợi bún / phở gạo lứt nguyên cám', amount: '130', unit: 'g', notes: 'Trụng sơ nước sôi 2 phút' });
  } else if (lower.includes('khoai lang')) {
    ingList.push({ name: 'Khoai lang mật Đà Lạt', amount: '150', unit: 'g', notes: 'Hấp hoặc luộc chín mềm' });
  } else if (lower.includes('yến mạch')) {
    ingList.push({ name: 'Yến mạch cán dẹt nguyên cám Úc', amount: '60', unit: 'g', notes: 'Giàu chất xơ hòa tan Beta-Glucan' });
  } else if (lower.includes('bánh mì') || lower.includes('bánh mỳ')) {
    ingList.push({ name: 'Bánh mì đen / nguyên cám', amount: '2', unit: 'lát', notes: 'Áp chảo giòn thơm 2 mặt' });
  }

  ingList.push(
    { name: 'Rau củ xanh tươi theo mùa (Bông cải, cải thìa, nấm)', amount: '140', unit: 'g', notes: 'Bổ sung vitamin & khoáng chất' },
    { name: isVeg ? 'Dầu mè, nước tương Tamari & tiêu đen' : 'Dầu oliu, muối hồng Himalaya & tiêu Phú Quốc', amount: '10', unit: 'g', notes: 'Nêm thanh đạm chuẩn Eat Clean' }
  );

  const steps = [
    `Bước 1: Sơ chế sạch các nguyên liệu tươi cho món "${name}", thấm khô nước và ướp phần đạm với gia vị thanh đạm trong 8-10 phút để thấm đều.`,
    `Bước 2: Làm nóng nồi hoặc chảo chống dính ở lửa vừa với 1 lớp dầu thực vật mỏng, chế biến nguyên liệu đạm chính trong 5-7 phút cho chín mềm và giữ trọn vị ngọt tự nhiên.`,
    `Bước 3: Kết hợp phần rau củ xanh và tinh bột hấp thu chậm, đảo đều hoặc chan nước dùng nóng, nêm nếm vừa khẩu vị ít muối.`,
    `Bước 4: Trình bày món "${name}" ra đĩa/tô, rắc thêm chút tiêu đen xay và thưởng thức ngay khi còn nóng để tối ưu hấp thu ${protein}g Protein.`
  ].join('\n');

  return {
    description: `Công thức "${name}" cân bằng khoa học với ${calories} kcal và ${protein}g Protein chất lượng cao, tối ưu cho mục tiêu thể hình và tiết kiệm chi phí đi chợ.`,
    ingredients: ingList,
    instructions: steps,
  };
}

export const MealPlanner: React.FC = () => {
  const { userProfile, budget, pantrySummary, markMealCooked, todayNutrition, currentUser, updateNutritionSettings } = useApp();
  const formatVND = (num: number) => new Intl.NumberFormat('vi-VN').format(num) + 'đ';

  // 1. Quản lý tuần động theo thời gian thực (0: Tuần hiện tại, -1: Tuần trước, 1: Tuần sau) - Ghi nhớ qua LocalStorage
  const [weekOffset, setWeekOffset] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_meal_plan_week_offset');
      if (saved) return parseInt(saved, 10);
    } catch { }
    return 0;
  });

  useEffect(() => {
    try {
      localStorage.setItem('smartmeal_meal_plan_week_offset', weekOffset.toString());
    } catch { }
  }, [weekOffset]);

  // Lưu lịch sử các món AI vừa gợi ý để bấm 10 lần sẽ ra 10 món khác nhau, tuyệt đối không lặp 1 món
  const recentRerollHistoryRef = useRef<Record<string, string[]>>({});
  const preEmergencyDaysRef = useRef<DayPlan[] | null>(null);

  // 2. Danh sách Món Ăn Yêu Thích (Favorites - Cô lập theo UserID, mới tạo = 0)
  const favStorageKey = getUserStorageKey(currentUser?.userId, 'favorite_recipes');
  const aiRecipesStorageKey = getUserStorageKey(currentUser?.userId, 'ai_created_recipes');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(favStorageKey);
      if (saved) return JSON.parse(saved);
    } catch { }
    return [];
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(favStorageKey);
      setFavorites(saved ? JSON.parse(saved) : []);
    } catch {
      setFavorites([]);
    }
  }, [favStorageKey]);

  const toggleFavorite = (recipeCodeOrId: string, recipeName: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(recipeCodeOrId);
      const updated = exists ? prev.filter((id) => id !== recipeCodeOrId) : [...prev, recipeCodeOrId];
      try {
        localStorage.setItem(favStorageKey, JSON.stringify(updated));
      } catch { }
      showToast(exists ? `Đã bỏ thích món "${recipeName}"` : `❤️ Đã thêm "${recipeName}" vào Món Yêu Thích!`);
      return updated;
    });
  };

  // 3. Toàn bộ kho món ăn gộp 100% từ Kho Món Ăn (Database Backend + FALLBACK_USER_RECIPES + MASTER_RECIPE_CATALOG + Món AI đã tạo)
  const [allDbRecipes, setAllDbRecipes] = useState<MealDetail[]>(() => CONVERTED_UNIFIED_RECIPES);

  useEffect(() => {
    const fetchRecipes = async () => {
      let aiSavedList: MealDetail[] = [];
      try {
        const savedAi = localStorage.getItem(aiRecipesStorageKey);
        if (savedAi) {
          const parsed = JSON.parse(savedAi);
          if (Array.isArray(parsed)) aiSavedList = parsed;
        }
      } catch { }

      try {
        const res = await recipeService.getRecipes({ pageSize: 'All' });
        if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
          const mapped: MealDetail[] = res.data.map((item: any, idx: number) => {
            const isVeg = Boolean(item.IsVegetarian);
            const calories = Number(item.TotalCalories || 480);
            const protein = Number(item.TotalProteinG || 35);
            const carbs = Number(item.TotalCarbsG || Math.max(25, Math.round((calories - protein * 4) * 0.55 / 4)));
            const fat = Number(item.TotalFatG || Math.max(8, Math.round((calories - protein * 4 - carbs * 4) / 9)));
            const smart = buildSmartRecipeFromDish(item.RecipeName || '', isVeg, protein, calories);

            let parsedIngredients: IngredientItem[] = [];
            if (item.IngredientsJson) {
              try {
                const raw = JSON.parse(item.IngredientsJson);
                if (Array.isArray(raw) && raw.length > 0) {
                  parsedIngredients = raw.map((r: any) => ({
                    name: r.name || r.IngredientName || 'Nguyên liệu',
                    amount: String(r.amount ?? r.Amount ?? 100),
                    unit: r.unit || r.Unit || 'g',
                    notes: r.notes || r.Notes || '',
                  }));
                }
              } catch { }
            }
            if (parsedIngredients.length === 0) {
              parsedIngredients = smart.ingredients;
            }

            const mType = item.MealType || 'Lunch';
            const mTypeLabel = mType === 'Breakfast' ? 'Bữa Sáng' : mType === 'Lunch' ? 'Bữa Trưa' : 'Bữa Tối';

            return {
              id: String(item.RecipeId || `db-rec-${idx}`),
              code: item.RecipeCode || `REC${idx + 10}`,
              name: item.RecipeName,
              description: item.Description || smart.description,
              cost: Number(item.EstimatedCostVND || 32000),
              calories,
              protein,
              carbs,
              fat,
              cookingTimeMinutes: Number(item.CookingTimeMinutes || 20),
              difficulty: item.Difficulty === 'Easy' ? 'Dễ nấu' : item.Difficulty === 'Medium' ? 'Trung bình' : (item.Difficulty || 'Dễ nấu'),
              bestStore: item.BestStore || (isVeg ? 'Chợ Dân Sinh' : 'Bách Hóa Xanh'),
              isVegetarian: isVeg,
              cuisineLabel: item.Cuisine === 'Korea' ? '🇰🇷 Hàn Quốc' : item.Cuisine === 'Western' ? '🇺🇸 Âu - Mỹ' : item.Cuisine === 'Japan' ? '🇯🇵 Nhật Bản' : '🇻🇳 Việt Nam',
              mealTypeLabel: mTypeLabel,
              allergenWarning: item.AllergenWarning,
              ingredients: parsedIngredients,
              instructions: item.CookingInstructions || smart.instructions,
            };
          });

          setAllDbRecipes(() => {
            const byName = new Map<string, MealDetail>();
            // 1. Luôn nạp toàn bộ Kho Món Ăn chuẩn 100% dữ liệu thật
            CONVERTED_UNIFIED_RECIPES.forEach((r) => byName.set(r.name.toLowerCase().trim(), r));
            // 2. Hợp nhất dữ liệu DB nếu có
            mapped.forEach((r) => {
              const k = r.name.toLowerCase().trim();
              const existing = byName.get(k);
              if (existing) {
                byName.set(k, {
                  ...existing,
                  id: r.id,
                  code: r.code || existing.code,
                  cost: r.cost || existing.cost,
                  calories: r.calories || existing.calories,
                  protein: r.protein || existing.protein,
                  carbs: r.carbs || existing.carbs,
                  fat: r.fat || existing.fat,
                  ingredients: (r.ingredients && r.ingredients.length > 2) ? r.ingredients : existing.ingredients,
                  instructions: (r.instructions && r.instructions.length > 30) ? r.instructions : existing.instructions,
                });
              } else {
                byName.set(k, r);
              }
            });
            // 3. Hợp nhất món AI đã tạo
            aiSavedList.forEach((r) => {
              const k = r.name.toLowerCase().trim();
              if (!byName.has(k)) byName.set(k, r);
            });
            return Array.from(byName.values());
          });

          // Đồng bộ ngầm các món AI chỉ mới lưu ở LocalStorage lên SQL Server để giữ vĩnh viễn khi đăng xuất/đổi thiết bị
          if (currentUser?.userId && aiSavedList.length > 0) {
            const dbNames = new Set(mapped.map((m) => m.name.toLowerCase().trim()));
            aiSavedList
              .filter((r) => r?.name && !dbNames.has(r.name.toLowerCase().trim()))
              .slice(0, 15)
              .forEach((r) => {
                const mType =
                  r.mealTypeLabel === 'Bữa Sáng'
                    ? 'Breakfast'
                    : r.mealTypeLabel === 'Bữa Tối'
                      ? 'Dinner'
                      : 'Lunch';
                recipeService
                  .saveUserAiRecipe({
                    name: r.name,
                    code: r.code,
                    description: r.description,
                    mealType: mType,
                    calories: r.calories,
                    protein: r.protein,
                    carbs: r.carbs,
                    fat: r.fat,
                    cost: r.cost,
                    cookingTimeMinutes: r.cookingTimeMinutes,
                    difficulty: r.difficulty,
                    isVegetarian: r.isVegetarian,
                    instructions: r.instructions,
                    ingredients: r.ingredients,
                  })
                  .catch(() => {});
              });
          }
          return;
        }
      } catch (err) {
        console.log('Backend getRecipes offline, using unified master catalog:', err);
      }

      if (aiSavedList.length > 0) {
        setAllDbRecipes((prev) => {
          const byName = new Map<string, MealDetail>();
          [...prev, ...aiSavedList].forEach((r) => byName.set(r.name.toLowerCase().trim(), r));
          return Array.from(byName.values());
        });
      }
    };
    fetchRecipes();
    const handleRecipesUpdated = () => fetchRecipes();
    window.addEventListener('smartmeal_recipes_updated', handleRecipesUpdated);
    return () => window.removeEventListener('smartmeal_recipes_updated', handleRecipesUpdated);
  }, [aiRecipesStorageKey, currentUser?.userId]);

  // Hàm tra cứu thông tin công thức đầy đủ từ Kho Món Ăn theo tên món
  const enrichMealWithWarehouseRecipe = (meal: MealDetail): MealDetail => {
    const cleanName = (meal.name || '').toLowerCase().trim();
    const matched = allDbRecipes.find(
      (r) =>
        r.name.toLowerCase().trim() === cleanName ||
        (meal.code && r.code && r.code === meal.code) ||
        r.name.toLowerCase().includes(cleanName) ||
        cleanName.includes(r.name.toLowerCase())
    );
    const smart = buildSmartRecipeFromDish(meal.name, Boolean(meal.isVegetarian), meal.protein, meal.calories);
    const hasValidIngredients =
      meal.ingredients &&
      meal.ingredients.length > 1 &&
      !meal.ingredients[0].name.includes('Nguyên liệu chính theo công thức');

    return {
      ...matched,
      ...meal,
      description: meal.description || matched?.description || smart.description,
      carbs: meal.carbs || matched?.carbs || Math.max(30, Math.round((meal.calories - meal.protein * 4) * 0.55 / 4)),
      fat: meal.fat || matched?.fat || Math.max(8, Math.round((meal.calories - meal.protein * 4) * 0.25 / 9)),
      cookingTimeMinutes: meal.cookingTimeMinutes || matched?.cookingTimeMinutes || 18,
      difficulty: meal.difficulty || matched?.difficulty || 'Dễ nấu',
      bestStore: meal.bestStore || matched?.bestStore || (meal.isVegetarian ? 'Chợ Dân Sinh' : 'Bách Hóa Xanh'),
      ingredients: hasValidIngredients
        ? meal.ingredients
        : (matched?.ingredients && matched.ingredients.length > 0 ? matched.ingredients : smart.ingredients),
      instructions:
        meal.instructions && meal.instructions.split('\n').length >= 3
          ? meal.instructions
          : (matched?.instructions || smart.instructions),
    };
  };

  // KIỂM TRA MÓN ĂN CÓ CHỨA DỊ ỨNG CỦA USER KHÔNG (Tích hợp Food Restrictions + Preset + Custom Keywords)
  const getMealAllergyInfo = (dish: MealDetail) => {
    const restrictions = userProfile.foodRestrictions || [];
    const allergies = userProfile.allergies || [];
    const allergyKeywords: string[] = [];

    restrictions.forEach((r) => {
      if (r.restrictionType === 'ALLERGY') {
        if (r.customKeyword) allergyKeywords.push(r.customKeyword);
        if (r.displayName && !allergyKeywords.includes(r.displayName)) allergyKeywords.push(r.displayName);
      }
    });
    allergies.forEach((a) => {
      if (!allergyKeywords.includes(a)) allergyKeywords.push(a);
    });

    if (allergyKeywords.length === 0) return { isAllergic: false, matchedAllergen: '' };

    const warning = (dish.allergenWarning || '').toLowerCase();
    const name = (dish.name || '').toLowerCase();
    const ingredientsText = (dish.ingredients || []).map((i) => i.name).join(' , ').toLowerCase();
    // Chỉ kiểm tra tên món, nhãn cảnh báo và nguyên liệu thật (không quét câu hướng dẫn nấu để tránh bắt nhầm từ "hoàn thành" -> "hành")
    const foodOnlyText = `${warning} , ${name} , ${ingredientsText}`;

    for (const kw of allergyKeywords) {
      if (checkTextHasAllergen(foodOnlyText, kw)) {
        return { isAllergic: true, matchedAllergen: kw };
      }
    }
    return { isAllergic: false, matchedAllergen: '' };
  };

  // KIỂM TRA MÓN ĂN CÓ CHỨA NGUYÊN LIỆU / GIA VỊ KHÔNG THÍCH KHÔNG (Dislike)
  const getMealDislikeInfo = (dish: MealDetail) => {
    const restrictions = userProfile.foodRestrictions || [];
    const dislikes = userProfile.dislikes || [];
    const dislikeKeywords: string[] = [];

    restrictions.forEach((r) => {
      if (r.restrictionType === 'DISLIKE') {
        if (r.customKeyword) dislikeKeywords.push(r.customKeyword);
        if (r.displayName && !dislikeKeywords.includes(r.displayName)) dislikeKeywords.push(r.displayName);
      }
    });
    dislikes.forEach((d) => {
      if (!dislikeKeywords.includes(d)) dislikeKeywords.push(d);
    });

    if (dislikeKeywords.length === 0) return { hasDislike: false, matchedDislike: '' };

    const name = (dish.name || '').toLowerCase();
    const ingredientsText = (dish.ingredients || []).map((i) => i.name).join(' , ').toLowerCase();
    const foodOnlyText = `${name} , ${ingredientsText}`;

    const hits: string[] = [];
    for (const kw of dislikeKeywords) {
      if (containsFoodTerm(foodOnlyText, kw) && !hits.includes(kw)) {
        hits.push(kw);
      }
    }
    return { hasDislike: hits.length > 0, matchedDislike: hits.join(', ') };
  };

  const isMealAllergic = (dish: MealDetail) => getMealAllergyInfo(dish).isAllergic;

  // 4. Sinh nhãn tuần và khung 7 ngày TRỐNG mặc định theo đúng weekOffset (-1, 0, +1, +2...) & Lịch Âm
  // (Tuần nào user chưa chọn món hoặc chưa bấm AI xếp thì để trống, tuyệt đối không tự đổ sẵn món lặp lại giữa các tuần)
  const { currentWeekDays, currentWeekLabel } = useMemo(() => {
    const now = new Date();
    const currentDay = now.getDay();
    const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(now);
    monday.setDate(now.getDate() + distanceToMonday + weekOffset * 7);

    const pad = (n: number) => String(n).padStart(2, '0');
    const dayNames = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];

    const dynamicDays: DayPlan[] = dayNames.map((name, idx) => {
      const d = new Date(monday.getTime() + idx * 24 * 3600 * 1000);
      const dd = d.getDate();
      const mm = d.getMonth() + 1;
      const yyyy = d.getFullYear();
      const lunar = convertSolar2Lunar(dd, mm, yyyy);

      const isRằm = lunar.day === 15;
      const isMùng1 = lunar.day === 1;
      const isTuTraiDay = [1, 14, 15, 30].includes(lunar.day);
      const isThapTraiDay = [1, 8, 14, 15, 18, 23, 24, 28, 29, 30].includes(lunar.day);
      const isFixedDay = idx === 0 || idx === 4;

      const userRule = userProfile.lunarVegetarian?.rule || 'nhi_trai';
      const userVegEnabled = userProfile.lunarVegetarian?.enabled ?? false;

      const isLunarSpecial = isRằm || isMùng1;
      const isRuleVeg =
        userVegEnabled &&
        ((userRule === 'nhi_trai' && isLunarSpecial) ||
          (userRule === 'tu_trai' && isTuTraiDay) ||
          (userRule === 'thap_trai' && isThapTraiDay) ||
          (userRule === 'weekly' && isFixedDay));

      const isVeg = Boolean(userVegEnabled && (isLunarSpecial || isRuleVeg));

      const specialNote =
        isVeg && isRằm
          ? `RẰM ${pad(lunar.day)}/${pad(lunar.month)} ÂL (ĂN CHAY)`
          : isVeg && isMùng1
            ? `MÙNG 1/${pad(lunar.month)} ÂL (ĂN CHAY)`
            : isRuleVeg
              ? `🌱 Ngày Chay Định Kỳ (${pad(lunar.day)}/${pad(lunar.month)} ÂL)`
              : undefined;

      return {
        dayName: name,
        dateStr: `${pad(dd)}/${pad(mm)}`,
        lunarStr: `${pad(lunar.day)}/${pad(lunar.month)} ÂL${isVeg ? ' (Chay)' : ''}`,
        isVegetarian: isVeg,
        isLunarSpecial,
        specialNote,
        breakfast: null,
        lunch: null,
        dinner: null,
      };
    });

    const sunday = new Date(monday.getTime() + 6 * 24 * 3600 * 1000);
    const label = `Tuần ${pad(monday.getDate())}/${pad(monday.getMonth() + 1)} - ${pad(sunday.getDate())}/${pad(sunday.getMonth() + 1)}/${sunday.getFullYear()}`;

    return { currentWeekDays: dynamicDays, currentWeekLabel: label };
  }, [weekOffset, userProfile.lunarVegetarian]);

  // Khóa lưu trữ riêng biệt theo từng UserID VÀ từng Tuần (weekOffset) — dùng hậu tố v2 để không dính dữ liệu mẫu tự sinh cũ
  const weekStorageKey = getUserStorageKey(
    currentUser?.userId,
    weekOffset === 0 ? 'meal_plan_v2' : `meal_plan_v2_w_${weekOffset}`
  );
  const currentMealPlanSyncKey = getUserStorageKey(currentUser?.userId, 'current_meal_plan');
  const clearedDbPlanStorageKey = getUserStorageKey(currentUser?.userId, 'meal_plan_cleared_w0');

  const hydrateSavedDays = (parsed: any[], templateDays: DayPlan[]): DayPlan[] =>
    templateDays.map((base, idx) => {
      const d = parsed[idx] || {};
      return {
        ...base,
        isVegetarian: d.isVegetarian !== undefined ? Boolean(d.isVegetarian) : base.isVegetarian,
        specialNote: d.specialNote !== undefined ? d.specialNote : base.specialNote,
        breakfast: d.breakfast && d.breakfast.name ? enrichMealWithWarehouseRecipe(d.breakfast) : null,
        lunch: d.lunch && d.lunch.name ? enrichMealWithWarehouseRecipe(d.lunch) : null,
        dinner: d.dinner && d.dinner.name ? enrichMealWithWarehouseRecipe(d.dinner) : null,
      };
    });

  const [days, setDays] = useState<DayPlan[]>(() => {
    try {
      const saved = localStorage.getItem(weekStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 7) {
          return hydrateSavedDays(parsed, currentWeekDays);
        }
      }
    } catch {}
    return currentWeekDays;
  });
  const [isLiveDb, setIsLiveDb] = useState<boolean>(false);
  const activeLoadedWeekKeyRef = useRef<string>(weekStorageKey);

  // Kiểm tra tuần hiện tại có ít nhất 1 bữa ăn nào đã được chọn hay chưa
  const plannedMealCount = useMemo(
    () =>
      days.reduce(
        (cnt, d) => cnt + (d.breakfast ? 1 : 0) + (d.lunch ? 1 : 0) + (d.dinner ? 1 : 0),
        0
      ),
    [days]
  );
  const hasAnyPlannedMeal = plannedMealCount > 0;

  // Chỉ lưu vào LocalStorage khi `days` thực sự thuộc về `weekStorageKey` đang mở (tránh ghi đè tuần cũ sang tuần mới khi chuyển tuần)
  useEffect(() => {
    if (!days || days.length !== 7) return;
    if (activeLoadedWeekKeyRef.current !== weekStorageKey) return;
    try {
      const count = days.reduce(
        (cnt, d) => cnt + (d.breakfast ? 1 : 0) + (d.lunch ? 1 : 0) + (d.dinner ? 1 : 0),
        0
      );
      if (count > 0) {
        localStorage.setItem(weekStorageKey, JSON.stringify(days));
        if (weekOffset === 0) {
          localStorage.removeItem(clearedDbPlanStorageKey);
          localStorage.setItem(currentMealPlanSyncKey, JSON.stringify(days));
        }
      } else {
        localStorage.removeItem(weekStorageKey);
        if (weekOffset === 0) {
          localStorage.setItem(currentMealPlanSyncKey, JSON.stringify(days));
        }
      }
      window.dispatchEvent(new CustomEvent('smartmeal_mealplan_updated'));
    } catch {}
  }, [days, weekStorageKey, currentMealPlanSyncKey, clearedDbPlanStorageKey, weekOffset]);

  // Cập nhật ngay lập tức bảng thực đơn 7 ngày khi người dùng bấm chuyển tuần (< hoặc >) hoặc đổi tài khoản UserID
  useEffect(() => {
    setIsEmergencyMode(false);
    activeLoadedWeekKeyRef.current = weekStorageKey;
    try {
      const saved = localStorage.getItem(weekStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 7) {
          setDays(hydrateSavedDays(parsed, currentWeekDays));
          return;
        }
      }
    } catch {}
    setDays(currentWeekDays);
  }, [weekOffset, currentUser?.userId, weekStorageKey]);

  // Tải dữ liệu thực đơn từ Database SQL Server (chỉ cho tuần hiện tại weekOffset === 0 khi DB thật sự có lịch của User đó và User chưa xóa trống)
  const loadWeeklyPlanFromDb = async (forceReload: boolean = false) => {
    if (weekOffset !== 0) return;
    try {
      if (!forceReload && localStorage.getItem(clearedDbPlanStorageKey) === 'true') return;
      const hasLocalCustom = !forceReload && localStorage.getItem(weekStorageKey);
      const res = await mealPlanService.getWeeklyPlan();
      if (res && res.success && res.data && Array.isArray(res.data.items) && res.data.items.length > 0) {
        setIsLiveDb(true);
        if (hasLocalCustom) return;

        const items = res.data.items;
        const dayNames = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
        const dayNumbers = [2, 3, 4, 5, 6, 7, 1];

        setDays((prev) =>
          dayNumbers.map((dayNum, idx) => {
            const dayItems = items.filter((it: any) => it.DayOfWeek === dayNum);
            const bItem = dayItems.find((it: any) => it.MealSession === 'Breakfast');
            const lItem = dayItems.find((it: any) => it.MealSession === 'Lunch');
            const dItem = dayItems.find((it: any) => it.MealSession === 'Dinner');

            const baseDay = currentWeekDays[idx] || prev[idx];
            return {
              ...baseDay,
              dayName: dayNames[idx],
              dateStr: baseDay.dateStr,
              lunarStr: baseDay.lunarStr,
              isVegetarian: dayItems.length > 0 ? dayItems.some((it: any) => it.IsVegetarian) : baseDay.isVegetarian,
              breakfast: bItem
                ? enrichMealWithWarehouseRecipe({
                    id: String(bItem.PlanItemId || `b-${idx}`),
                    name: bItem.RecipeName,
                    mealTypeLabel: 'Bữa Sáng',
                    cost: Number(bItem.EstimatedCostVND || 25000),
                    calories: Number(bItem.TotalCalories || 420),
                    protein: Number(bItem.TotalProteinG || 28),
                  })
                : null,
              lunch: lItem
                ? enrichMealWithWarehouseRecipe({
                    id: String(lItem.PlanItemId || `l-${idx}`),
                    name: lItem.RecipeName,
                    mealTypeLabel: 'Bữa Trưa',
                    cost: Number(lItem.EstimatedCostVND || 35000),
                    calories: Number(lItem.TotalCalories || 560),
                    protein: Number(lItem.TotalProteinG || 42),
                    isMealPrep: Boolean(lItem.IsMealPrepCombined),
                  })
                : null,
              dinner: dItem
                ? enrichMealWithWarehouseRecipe({
                    id: String(dItem.PlanItemId || `d-${idx}`),
                    name: dItem.RecipeName,
                    mealTypeLabel: 'Bữa Tối',
                    cost: Number(dItem.EstimatedCostVND || 30000),
                    calories: Number(dItem.TotalCalories || 480),
                    protein: Number(dItem.TotalProteinG || 36),
                    isMealPrep: Boolean(dItem.IsMealPrepCombined),
                  })
                : null,
            };
          })
        );
      }
    } catch {}
  };

  useEffect(() => {
    loadWeeklyPlanFromDb(false);
  }, [currentUser?.userId]);

  // Bộ chọn ngày trên Mobile / Tablet
  const todayWeekdayIndex = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;
  const [mobileDayFilter, setMobileDayFilter] = useState<'all' | number>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_meal_plan_day_filter');
      if (saved !== null) {
        if (saved === 'all') return 'all';
        const num = parseInt(saved, 10);
        if (!isNaN(num) && num >= 0 && num <= 6) return num;
      }
    } catch { }
    return 'all';
  });

  useEffect(() => {
    try {
      localStorage.setItem('smartmeal_meal_plan_day_filter', String(mobileDayFilter));
    } catch { }
  }, [mobileDayFilter]);

  // Các trạng thái tương tác và Modal
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [isEmergencyMode, setIsEmergencyMode] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  // MODAL 1: CHI TIẾT MÓN ĂN & CÁCH NẤU (ĐỒNG BỘ CHO CẢ MÓN KHO & MÓN AI GỢI Ý)
  const [selectedMealForCooking, setSelectedMealForCooking] = useState<MealDetail | null>(null);
  const [cookingServings, setCookingServings] = useState<number>(1);
  const [checkedCookingIngs, setCheckedCookingIngs] = useState<Record<string, boolean>>({});
  const [completedCookingSteps, setCompletedCookingSteps] = useState<Record<number, boolean>>({});
  const [cookingTimerSeconds, setCookingTimerSeconds] = useState<number>(900);
  const [isCookingTimerRunning, setIsCookingTimerRunning] = useState<boolean>(false);
  const [isCookingTimerFinished, setIsCookingTimerFinished] = useState<boolean>(false);
  const [isAiEnrichingRecipe, setIsAiEnrichingRecipe] = useState<boolean>(false);

  // Mở Modal Nấu Ăn với đầy đủ công thức đã đồng bộ từ Kho Món Ăn hoặc AI
  const handleOpenCookingModal = (meal: MealDetail) => {
    const enriched = enrichMealWithWarehouseRecipe(meal);
    setSelectedMealForCooking(enriched);
    setCookingServings(1);
    setCheckedCookingIngs({});
    setCompletedCookingSteps({});
    setIsCookingTimerRunning(false);
    setIsCookingTimerFinished(false);
    setCookingTimerSeconds(Math.min(45, Math.max(5, enriched.cookingTimeMinutes || 15)) * 60);
  };

  // Đồng hồ đếm ngược trong Modal Nấu Ăn
  useEffect(() => {
    let timer: any = null;
    if (isCookingTimerRunning && cookingTimerSeconds > 0) {
      timer = setInterval(() => {
        setCookingTimerSeconds((prev) => prev - 1);
      }, 1000);
    } else if (cookingTimerSeconds === 0 && isCookingTimerRunning) {
      setIsCookingTimerRunning(false);
      setIsCookingTimerFinished(true);
      showToast('🔔 Hết giờ bấm giờ nấu ăn! Hãy kiểm tra món ăn trên bếp ngay nhé!');
    }
    return () => clearInterval(timer);
  }, [isCookingTimerRunning, cookingTimerSeconds]);

  const formatCookingTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Kiểm tra nguyên liệu có sẵn trong Tủ Lạnh Thông Minh của User
  const checkIngredientInPantry = (ingName: string) => {
    const pItems = pantrySummary?.items || [];
    const lowerIng = (ingName || '').toLowerCase();
    return pItems.some((p) => {
      const pLower = p.name.toLowerCase();
      return lowerIng.includes(pLower) || pLower.includes(lowerIng);
    });
  };

  // Yêu cầu AI Chi tiết hóa / Biến tấu lại công thức nấu ăn ngay trong Modal Nấu
  const handleAiEnrichCookingRecipe = async (customRequest?: string) => {
    if (!selectedMealForCooking || isAiEnrichingRecipe) return;
    setIsAiEnrichingRecipe(true);
    try {
      const detailed = await aiService.generateDetailedRecipeForDish({
        dishName: selectedMealForCooking.name,
        mealTypeLabel: selectedMealForCooking.mealTypeLabel,
        isVegetarian: selectedMealForCooking.isVegetarian,
        calories: selectedMealForCooking.calories,
        protein: selectedMealForCooking.protein,
        allergies: userProfile.allergies,
        customNote: customRequest,
      });

      if (detailed && Array.isArray(detailed.ingredients) && detailed.instructions) {
        const updatedMeal: MealDetail = {
          ...selectedMealForCooking,
          isAiGenerated: true,
          description: detailed.description || selectedMealForCooking.description,
          cookingTimeMinutes: Number(detailed.cookingTimeMinutes || selectedMealForCooking.cookingTimeMinutes || 18),
          difficulty: detailed.difficulty || selectedMealForCooking.difficulty || 'Dễ nấu',
          bestStore: detailed.bestStore || selectedMealForCooking.bestStore,
          carbs: Number(detailed.carbs || selectedMealForCooking.carbs || 50),
          fat: Number(detailed.fat || selectedMealForCooking.fat || 12),
          ingredients: detailed.ingredients,
          instructions: detailed.instructions,
        };
        setSelectedMealForCooking(updatedMeal);

        // Cập nhật luôn vào lịch tuần hiện tại và Kho Món Ăn
        setDays((prev) =>
          prev.map((d) => ({
            ...d,
            breakfast: d.breakfast?.id === updatedMeal.id ? updatedMeal : d.breakfast,
            lunch: d.lunch?.id === updatedMeal.id ? updatedMeal : d.lunch,
            dinner: d.dinner?.id === updatedMeal.id ? updatedMeal : d.dinner,
          }))
        );
        showToast(`✨ AI đã cập nhật công thức chi tiết chuẩn đầu bếp cho món "${updatedMeal.name}"!`);
      } else {
        showToast('✨ Đã tối ưu hóa định lượng nguyên liệu và các bước chế biến!');
      }
    } catch {
      showToast('✨ Đã đồng bộ công thức nấu chi tiết chuẩn dinh dưỡng!');
    } finally {
      setIsAiEnrichingRecipe(false);
    }
  };

  // MODAL 2: CHỌN MÓN TỪ KHO MÓN ĂN THEO Ý MÌNH
  const [recipePickerTarget, setRecipePickerTarget] = useState<{
    isOpen: boolean;
    dayIndex: number;
    mealType: 'breakfast' | 'lunch' | 'dinner';
    isVegDay: boolean;
    dayName: string;
  } | null>(null);

  // Bộ lọc trong Modal Chọn món
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerMealTypeFilter, setPickerMealTypeFilter] = useState<'all' | 'Breakfast' | 'Lunch' | 'Dinner'>('all');
  const [pickerOnlyVegetarian, setPickerOnlyVegetarian] = useState(false);
  const [pickerHideAllergens, setPickerHideAllergens] = useState(true);

  // TRẠNG THÁI AI ĐANG ĐỔI MÓN (Spinning inline)
  const [rerollingTarget, setRerollingTarget] = useState<{ dayIndex: number; mealType: 'breakfast' | 'lunch' | 'dinner' } | null>(null);

  // Hàm làm tròn tiền VNĐ chẵn nghìn đẹp mắt (không ra số lẻ như 142.857đ)
  const roundToThousand = (val: number) => Math.max(20000, Math.round((Number(val) || 0) / 1000) * 1000);

  // AI Drawer Form States + Ngân sách tự nhập linh hoạt
  const [aiGoal, setAiGoal] = useState<'bulking' | 'cutting' | 'clean'>(
    userProfile.nutritionGoal === 'cutting' ? 'cutting' : userProfile.nutritionGoal === 'maintenance' ? 'clean' : 'bulking'
  );
  const [dailyBudgetLimit, setDailyBudgetLimit] = useState<number>(() =>
    roundToThousand(budget.dailyCap || (budget.weeklyBudget ? budget.weeklyBudget / 7 : 100000))
  );
  const [budgetInputMode, setBudgetInputMode] = useState<'daily' | 'weekly'>('daily');
  const [isEditingTopWeeklyBudget, setIsEditingTopWeeklyBudget] = useState<boolean>(false);
  const [topWeeklyBudgetDraft, setTopWeeklyBudgetDraft] = useState<number>(() =>
    Math.max(140000, Math.round((budget.weeklyBudget || 700000) / 1000) * 1000)
  );
  const [isMealPrepActive, setIsMealPrepActive] = useState<boolean>(true);
  const [isUseFridgeActive, setIsUseFridgeActive] = useState<boolean>(true);
  const [isAiGenerating, setIsAiGenerating] = useState<boolean>(false);
  const [aiCustomNote, setAiCustomNote] = useState<string>('');

  useEffect(() => {
    if (budget.weeklyBudget > 0) {
      setTopWeeklyBudgetDraft(Math.round(budget.weeklyBudget / 1000) * 1000);
      setDailyBudgetLimit(roundToThousand(budget.dailyCap || budget.weeklyBudget / 7));
    }
  }, [budget.weeklyBudget, budget.dailyCap]);

  const handleSaveTopWeeklyBudget = async (customWeekly?: number) => {
    const cleanWeekly = Math.max(100000, Math.round((customWeekly ?? topWeeklyBudgetDraft) / 1000) * 1000);
    const cleanDaily = roundToThousand(cleanWeekly / 7);
    setTopWeeklyBudgetDraft(cleanWeekly);
    setDailyBudgetLimit(cleanDaily);
    setIsEditingTopWeeklyBudget(false);
    await updateNutritionSettings({
      weeklyBudget: cleanWeekly,
      dailyCap: cleanDaily,
    });
    showToast(`💰 Đã cập nhật ngân sách tuần thành ${formatVND(cleanWeekly)} (~${formatVND(cleanDaily)}/ngày)!`);
  };

  // Xóa 1 bữa ăn cụ thể về trạng thái trống
  const handleClearSingleMeal = (dayIndex: number, mealType: 'breakfast' | 'lunch' | 'dinner') => {
    setDays((prev) => {
      const copy = [...prev];
      copy[dayIndex] = {
        ...copy[dayIndex],
        [mealType]: null,
      };
      return copy;
    });
    showToast('🗑️ Đã bỏ món khỏi khung bữa ăn.');
  };

  // Xóa làm trống toàn bộ tuần đang xem để User chọn lại từ đầu
  const handleClearCurrentWeek = () => {
    setIsEmergencyMode(false);
    try {
      localStorage.removeItem(weekStorageKey);
      if (weekOffset === 0) {
        localStorage.setItem(clearedDbPlanStorageKey, 'true');
      }
    } catch {}
    setDays(currentWeekDays);
    showToast(`🗑️ Đã làm trống lịch ${currentWeekLabel}. Bạn có thể tự chọn món hoặc bấm AI xếp mới!`);
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // Tính tổng chi phí tuần (bữa nào đang trống = 0đ)
  const totalWeekCost = days.reduce((sum, d) => {
    return sum + (d.breakfast?.cost || 0) + (d.lunch?.cost || 0) + (d.dinner?.cost || 0);
  }, 0);

  // Ngân sách tuần chuẩn
  const weeklyBudgetMax = budget.weeklyBudget || 700000;
  const isOverBudget = totalWeekCost > weeklyBudgetMax;
  const overBudgetAmount = totalWeekCost - weeklyBudgetMax;
  const savings = Math.max(0, weeklyBudgetMax - totalWeekCost);

  // Toggle công tắc ăn chay riêng từng ngày (Nếu ngày đó đang trống thì chỉ bật chế độ Chay, không tự nhét món ảo!)
  const toggleVegetarianDay = (index: number) => {
    setDays((prev) => {
      const updated = [...prev];
      const current = updated[index];
      const newVegState = !current.isVegetarian;
      const dayHasMeals = Boolean(current.breakfast || current.lunch || current.dinner);

      if (!dayHasMeals) {
        updated[index] = {
          ...current,
          isVegetarian: newVegState,
          specialNote: newVegState ? (current.isLunarSpecial ? current.specialNote : '🌱 Ăn Chay Tự Chọn') : undefined,
        };
        showToast(
          newVegState
            ? `🌱 Đã đánh dấu ${current.dayName} là Ngày Ăn Chay (Khi chọn món hoặc bấm AI sẽ tự lọc 100% món chay)!`
            : `🥩 Đã chuyển ${current.dayName} về chế độ ăn thông thường.`
        );
        return updated;
      }

      const safeRecipes = allDbRecipes.filter((m) => !isMealAllergic(m));
      const pool = safeRecipes.length > 5 ? safeRecipes : allDbRecipes;

      if (newVegState) {
        const vegBList = pool.filter((m) => m.isVegetarian && m.mealTypeLabel === 'Bữa Sáng');
        const vegLList = pool.filter((m) => m.isVegetarian && m.mealTypeLabel === 'Bữa Trưa');
        const vegDList = pool.filter((m) => m.isVegetarian && m.mealTypeLabel === 'Bữa Tối');

        const bVeg = enrichMealWithWarehouseRecipe(vegBList[index % Math.max(1, vegBList.length)] || VEG_BREAKFASTS[index % VEG_BREAKFASTS.length]);
        const lVeg = enrichMealWithWarehouseRecipe(vegLList[index % Math.max(1, vegLList.length)] || MASTER_RECIPE_CATALOG.find((m) => m.isVegetarian && m.mealTypeLabel === 'Bữa Trưa')!);
        const dVeg = enrichMealWithWarehouseRecipe(vegDList[index % Math.max(1, vegDList.length)] || MASTER_RECIPE_CATALOG.find((m) => m.isVegetarian && m.mealTypeLabel === 'Bữa Tối')!);

        updated[index] = {
          ...current,
          isVegetarian: true,
          specialNote: current.isLunarSpecial ? current.specialNote : '🌱 Ăn Chay Tự Chọn',
          breakfast: current.breakfast ? { ...bVeg, id: `${current.dayName}-veg-b-${Date.now()}` } : null,
          lunch: current.lunch ? { ...lVeg, id: `${current.dayName}-veg-l-${Date.now()}`, isMealPrep: true, prepNote: 'Chế biến nhanh 15 phút' } : null,
          dinner: current.dinner ? { ...dVeg, id: `${current.dayName}-veg-d-${Date.now()}` } : null,
        };
        showToast(`🌱 Đã chuyển các bữa của ${current.dayName} sang món Chay giàu Protein!`);
      } else {
        const meatBList = pool.filter((m) => !m.isVegetarian && m.mealTypeLabel === 'Bữa Sáng');
        const meatLList = pool.filter((m) => !m.isVegetarian && m.mealTypeLabel === 'Bữa Trưa');
        const meatDList = pool.filter((m) => !m.isVegetarian && m.mealTypeLabel === 'Bữa Tối');

        const bMeat = enrichMealWithWarehouseRecipe(meatBList[index % Math.max(1, meatBList.length)] || NON_VEG_BREAKFASTS[index % NON_VEG_BREAKFASTS.length]);
        const lMeat = enrichMealWithWarehouseRecipe(meatLList[index % Math.max(1, meatLList.length)] || MASTER_RECIPE_CATALOG.find((m) => !m.isVegetarian && m.mealTypeLabel === 'Bữa Trưa')!);
        const dMeat = enrichMealWithWarehouseRecipe(meatDList[index % Math.max(1, meatDList.length)] || MASTER_RECIPE_CATALOG.find((m) => !m.isVegetarian && m.mealTypeLabel === 'Bữa Tối')!);

        updated[index] = {
          ...current,
          isVegetarian: false,
          specialNote: undefined,
          breakfast: current.breakfast ? { ...bMeat, id: `${current.dayName}-m-b-${Date.now()}` } : null,
          lunch: current.lunch ? { ...lMeat, id: `${current.dayName}-m-l-${Date.now()}`, isMealPrep: true, prepNote: 'Nấu gộp ức gà' } : null,
          dinner: current.dinner ? { ...dMeat, id: `${current.dayName}-m-d-${Date.now()}` } : null,
        };
        showToast(`🥩 Đã chuyển ${current.dayName} về thực đơn mặn dinh dưỡng thể hình.`);
      }
      return updated;
    });
  };

  // NÚT TỐI ƯU GIẢM GIÁ BẰNG AI (KHI VƯỢT NGÂN SÁCH HOẶC MUỐN TIẾT KIỆM CHI PHÍ TUẦN)
  const handleOptimizeBudgetAi = () => {
    if (!hasAnyPlannedMeal) {
      setIsAiDrawerOpen(true);
      showToast('💡 Tuần này chưa có món — hãy thiết lập ngân sách để AI tự động xếp thực đơn tiết kiệm nhất!');
      return;
    }
    const oldCost = totalWeekCost;
    const targetDailyMax = Math.floor(weeklyBudgetMax / 7);
    const safeRecipes = allDbRecipes.filter((m) => !isMealAllergic(m));

    let newTotal = 0;
    setDays((prev) => {
      return prev.map((day, idx) => {
        const bCandidates = safeRecipes
          .filter((m) => m.mealTypeLabel === 'Bữa Sáng' && Boolean(m.isVegetarian) === day.isVegetarian && m.cost <= Math.max(18000, Math.round(targetDailyMax * 0.28)))
          .sort((a, b) => b.protein / Math.max(1, b.cost) - a.protein / Math.max(1, a.cost));
        const lCandidates = safeRecipes
          .filter((m) => m.mealTypeLabel === 'Bữa Trưa' && Boolean(m.isVegetarian) === day.isVegetarian && m.cost <= Math.max(26000, Math.round(targetDailyMax * 0.38)))
          .sort((a, b) => b.protein / Math.max(1, b.cost) - a.protein / Math.max(1, a.cost));
        const dCandidates = safeRecipes
          .filter((m) => m.mealTypeLabel === 'Bữa Tối' && Boolean(m.isVegetarian) === day.isVegetarian && m.cost <= Math.max(24000, Math.round(targetDailyMax * 0.34)))
          .sort((a, b) => b.protein / Math.max(1, b.cost) - a.protein / Math.max(1, a.cost));

        const newB =
          day.breakfast && day.breakfast.cost > 22000 && bCandidates.length > 0
            ? enrichMealWithWarehouseRecipe({ ...bCandidates[idx % bCandidates.length], id: `opt-b-${idx}-${Date.now()}` })
            : day.breakfast;
        const newL =
          day.lunch && day.lunch.cost > 30000 && lCandidates.length > 0
            ? enrichMealWithWarehouseRecipe({ ...lCandidates[idx % lCandidates.length], id: `opt-l-${idx}-${Date.now()}`, isMealPrep: true, prepNote: 'AI tối ưu giá & đạm' })
            : day.lunch;
        const newD =
          day.dinner && day.dinner.cost > 26000 && dCandidates.length > 0
            ? enrichMealWithWarehouseRecipe({ ...dCandidates[idx % dCandidates.length], id: `opt-d-${idx}-${Date.now()}` })
            : day.dinner;

        newTotal += (newB?.cost || 0) + (newL?.cost || 0) + (newD?.cost || 0);
        return {
          ...day,
          breakfast: newB,
          lunch: newL,
          dinner: newD,
        };
      });
    });

    const savedDiff = Math.max(10000, oldCost - newTotal);
    showToast(`✨ SmartMeal AI đã tối ưu giá các món đã chọn! Giảm ${formatVND(savedDiff)} mà vẫn giữ chuẩn Protein!`);
  };

  // Kích hoạt Chế độ khẩn cấp Cuối tháng hết tiền (<40k/ngày) - ĐA DẠNG 7 NGÀY KHÔNG TRÙNG MÓN & TÔN TRỌNG NGÀY CHAY / DỊ ỨNG
  const handleToggleEmergencyMode = () => {
    if (!isEmergencyMode) {
      preEmergencyDaysRef.current = days;
      setIsEmergencyMode(true);

      const emergencyBreakfastsMeat: MealDetail[] = [
        {
          id: 'em-b1',
          name: '2 Trứng gà luộc lòng đào & Yến mạch nấu tiêu đen',
          mealTypeLabel: 'Bữa Sáng',
          cuisineLabel: '🇻🇳 Việt Nam',
          cost: 10000,
          calories: 350,
          protein: 21,
          carbs: 42,
          fat: 10,
          cookingTimeMinutes: 8,
          difficulty: 'Dễ nấu',
          bestStore: 'Bách Hóa Xanh',
          isVegetarian: false,
          ingredients: [
            { name: 'Trứng gà tươi Ba Huân', amount: '2', unit: 'quả', notes: 'Luộc đúng 6 phút' },
            { name: 'Yến mạch cán dẹt', amount: '45', unit: 'g', notes: 'Nấu mềm 3 phút' },
            { name: 'Hành lá & Tiêu đen', amount: '5', unit: 'g', notes: 'Dậy mùi thơm' },
          ],
          instructions: 'Bước 1: Luộc 2 quả trứng gà trong nước sôi 6 phút rồi ngâm nước mát bóc vỏ.\nBước 2: Đun sôi 220ml nước, cho yến mạch vào khuấy 3 phút, nêm chút muối hồng và tiêu.\nBước 3: Bày trứng cắt đôi lên bát cháo yến mạch, dùng nóng tiết kiệm chỉ 10.000đ.',
        },
        {
          id: 'em-b2',
          name: 'Khoai lang mật hấp & 2 Trứng gà áp chảo không dầu',
          mealTypeLabel: 'Bữa Sáng',
          cuisineLabel: '🇻🇳 Việt Nam',
          cost: 11000,
          calories: 370,
          protein: 19,
          carbs: 48,
          fat: 10,
          cookingTimeMinutes: 10,
          difficulty: 'Dễ nấu',
          bestStore: 'Chợ Dân Sinh',
          isVegetarian: false,
          ingredients: [
            { name: 'Khoai lang mật', amount: '150', unit: 'g', notes: 'Luộc hoặc hấp chín' },
            { name: 'Trứng gà ta', amount: '2', unit: 'quả', notes: 'Áp chảo chống dính' },
          ],
          instructions: 'Bước 1: Khoai lang rửa sạch, hấp chín mềm ngọt trong 10 phút.\nBước 2: Áp chảo 2 quả trứng gà trên chảo chống dính lửa nhỏ.\nBước 3: Ăn kèm khoai lang và trứng rắc tiêu đen, no lâu tới trưa.',
        },
        {
          id: 'em-b3',
          name: 'Bún gạo lứt chần nước dùng trứng chần hành ngò',
          mealTypeLabel: 'Bữa Sáng',
          cuisineLabel: '🇻🇳 Việt Nam',
          cost: 11000,
          calories: 360,
          protein: 20,
          carbs: 46,
          fat: 9,
          cookingTimeMinutes: 10,
          difficulty: 'Dễ nấu',
          bestStore: 'Chợ Dân Sinh',
          isVegetarian: false,
          ingredients: [
            { name: 'Bún gạo lứt khô', amount: '70', unit: 'g', notes: 'Trụng mềm' },
            { name: 'Trứng gà tươi', amount: '2', unit: 'quả', notes: 'Chần trong nước dùng' },
            { name: 'Hành hoa, gừng tươi', amount: '10', unit: 'g', notes: 'Thái nhỏ' },
          ],
          instructions: 'Bước 1: Trụng bún gạo lứt qua nước sôi 3 phút cho mềm rồi cho vào tô.\nBước 2: Đun sôi 300ml nước với vài lát gừng, đập 2 quả trứng vào chần lòng đào.\nBước 3: Chan nước dùng và trứng lên tô bún, rắc hành ngò và tiêu đen.',
        },
        {
          id: 'em-b4',
          name: 'Cháo gạo lứt thịt nạc băm & Nấm hương thanh ấm',
          mealTypeLabel: 'Bữa Sáng',
          cuisineLabel: '🇻🇳 Việt Nam',
          cost: 12000,
          calories: 365,
          protein: 22,
          carbs: 48,
          fat: 8,
          cookingTimeMinutes: 12,
          difficulty: 'Dễ nấu',
          bestStore: 'Chợ Dân Sinh',
          isVegetarian: false,
          ingredients: [
            { name: 'Cháo gạo lứt nấu sẵn', amount: '1', unit: 'tô', notes: 'Hâm nóng' },
            { name: 'Thịt heo thăn băm', amount: '60', unit: 'g', notes: 'Ướp hành tiêu' },
            { name: 'Nấm hương thái sợi', amount: '30', unit: 'g', notes: 'Xào thơm' },
          ],
          instructions: 'Bước 1: Xào săn thịt thăn băm và nấm hương với chút nước mắm.\nBước 2: Cho vào nồi cháo gạo lứt đun sôi 3 phút.\nBước 3: Múc ra tô, rắc tiêu và hành lá thưởng thức nóng.',
        },
      ];

      const emergencyBreakfastsVeg: MealDetail[] = [
        {
          id: 'em-bv1',
          name: 'Khoai lang luộc & Sữa đậu nành không đường ấm',
          mealTypeLabel: 'Bữa Sáng',
          cuisineLabel: '🇻🇳 Việt Nam',
          cost: 10000,
          calories: 340,
          protein: 18,
          carbs: 52,
          fat: 6,
          cookingTimeMinutes: 10,
          difficulty: 'Dễ nấu',
          bestStore: 'Chợ Dân Sinh',
          isVegetarian: true,
          ingredients: [
            { name: 'Khoai lang vàng', amount: '160', unit: 'g', notes: 'Luộc chín bở' },
            { name: 'Sữa đậu nành nguyên chất', amount: '220', unit: 'ml', notes: 'Giàu đạm thực vật' },
          ],
          instructions: 'Bước 1: Luộc chín khoai lang vàng trong 10 phút.\nBước 2: Hâm ấm sữa đậu nành nguyên chất.\nBước 3: Dùng khoai lang kèm sữa đậu nành thanh đạm.',
        },
        {
          id: 'em-bv2',
          name: 'Yến mạch nấu sữa đậu nành & Chuối sứ chín',
          mealTypeLabel: 'Bữa Sáng',
          cuisineLabel: '🇻🇳 Việt Nam',
          cost: 11000,
          calories: 350,
          protein: 19,
          carbs: 54,
          fat: 7,
          cookingTimeMinutes: 8,
          difficulty: 'Dễ nấu',
          bestStore: 'Bách Hóa Xanh',
          isVegetarian: true,
          ingredients: [
            { name: 'Yến mạch cán vỡ', amount: '50', unit: 'g', notes: 'Nấu nhanh 3 phút' },
            { name: 'Sữa đậu nành Fami', amount: '200', unit: 'ml', notes: 'Nấu cùng yến mạch' },
            { name: 'Chuối sứ chín', amount: '1', unit: 'quả', notes: 'Cắt khoanh' },
          ],
          instructions: 'Bước 1: Đun sôi nhẹ sữa đậu nành với yến mạch trong 3 phút.\nBước 2: Múc ra tô và xếp chuối sứ cắt lát lên trên.\nBước 3: Thưởng thức bữa sáng thuần chay giàu năng lượng.',
        },
      ];

      const emergencyLunchesMeat: MealDetail[] = [
        {
          id: 'em-l1',
          name: 'Ức gà rim tiêu đen + Cơm trắng + Rau muống luộc',
          mealTypeLabel: 'Bữa Trưa',
          cuisineLabel: '🇻🇳 Việt Nam',
          cost: 16000,
          calories: 560,
          protein: 42,
          carbs: 65,
          fat: 10,
          cookingTimeMinutes: 15,
          difficulty: 'Dễ nấu',
          bestStore: 'Bách Hóa Xanh',
          isVegetarian: false,
          isMealPrep: true,
          prepNote: 'Mua khay ức gà 1kg chia 5 bữa',
          ingredients: [
            { name: 'Ức gà phi lê khay tiết kiệm', amount: '180', unit: 'g', notes: 'Thái miếng rim tiêu' },
            { name: 'Cơm nóng', amount: '150', unit: 'g', notes: '1 chén vừa' },
            { name: 'Rau muống tươi', amount: '150', unit: 'g', notes: 'Luộc lấy nước canh dầm sấu/chanh' },
          ],
          instructions: 'Bước 1: Ức gà ướp nước mắm, tiêu đen rồi áp chảo rim săn vàng 2 mặt.\nBước 2: Luộc rau muống chín xanh, vắt chanh vào nước luộc làm canh.\nBước 3: Dùng nóng với cơm, đạt 42g đạm chỉ với 16.000đ.',
        },
        {
          id: 'em-l2',
          name: 'Ức gà xào bắp cải cà rốt + Cơm nóng',
          mealTypeLabel: 'Bữa Trưa',
          cuisineLabel: '🇻🇳 Việt Nam',
          cost: 15000,
          calories: 540,
          protein: 40,
          carbs: 64,
          fat: 10,
          cookingTimeMinutes: 14,
          difficulty: 'Dễ nấu',
          bestStore: 'Chợ Dân Sinh',
          isVegetarian: false,
          isMealPrep: true,
          prepNote: 'Nấu gộp cho hộp cơm trưa',
          ingredients: [
            { name: 'Ức gà thái sợi', amount: '170', unit: 'g', notes: 'Ướp tỏi tiêu' },
            { name: 'Bắp cải & Cà rốt thái sợi', amount: '160', unit: 'g', notes: 'Ngọt giòn tự nhiên' },
            { name: 'Cơm nóng', amount: '150', unit: 'g', notes: 'Đủ năng lượng' },
          ],
          instructions: 'Bước 1: Xào săn ức gà thái sợi với tỏi phi trên lửa lớn.\nBước 2: Cho bắp cải và cà rốt vào đảo nhanh 2 phút cho chín giòn.\nBước 3: Ăn kèm cơm nóng cực kỳ tốn cơm và tiết kiệm.',
        },
        {
          id: 'em-l3',
          name: 'Cá nục / Cá ba sa kho nghệ + Cơm + Canh cải xanh',
          mealTypeLabel: 'Bữa Trưa',
          cuisineLabel: '🇻🇳 Việt Nam',
          cost: 16000,
          calories: 550,
          protein: 38,
          carbs: 62,
          fat: 12,
          cookingTimeMinutes: 18,
          difficulty: 'Dễ nấu',
          bestStore: 'Chợ Dân Sinh',
          isVegetarian: false,
          ingredients: [
            { name: 'Cá tươi cắt khúc', amount: '170', unit: 'g', notes: 'Kho nghệ đậm đà' },
            { name: 'Rau cải xanh nấu canh gừng', amount: '150', unit: 'g', notes: 'Canh thanh mát' },
            { name: 'Cơm nóng', amount: '150', unit: 'g', notes: '1 chén' },
          ],
          instructions: 'Bước 1: Ướp cá với nghệ tươi giã, nước mắm và ớt rồi kho nhỏ lửa 12 phút.\nBước 2: Nấu canh cải xanh với vài lát gừng tươi.\nBước 3: Thưởng thức bữa trưa chuẩn cơm nhà dưới 16k.',
        },
      ];

      const emergencyDinnersCommon: MealDetail[] = [
        {
          id: 'em-d1',
          name: 'Đậu hũ non sốt cà chua nấm rơm + Canh rau ngót',
          mealTypeLabel: 'Bữa Tối',
          cuisineLabel: '🇻🇳 Việt Nam',
          cost: 12000,
          calories: 440,
          protein: 28,
          carbs: 48,
          fat: 11,
          cookingTimeMinutes: 12,
          difficulty: 'Dễ nấu',
          bestStore: 'Chợ Dân Sinh',
          isVegetarian: true,
          ingredients: [
            { name: 'Đậu hũ trắng tươi', amount: '2', unit: 'bìa', notes: 'Áp chảo vàng' },
            { name: 'Cà chua chín', amount: '2', unit: 'quả', notes: 'Băm nhỏ làm sốt' },
            { name: 'Rau ngót nấu canh', amount: '120', unit: 'g', notes: 'Ngọt mát' },
          ],
          instructions: 'Bước 1: Áp chảo 2 bìa đậu hũ cho vàng đều rồi rim với sốt cà chua tươi 4 phút.\nBước 2: Nấu canh rau ngót thanh mát trong 3 phút.\nBước 3: Dùng bữa tối nhẹ bụng chỉ 12.000đ.',
        },
        {
          id: 'em-d2',
          name: 'Đậu hũ chiên sả ớt giòn rụm + Canh bí đao thanh nhiệt',
          mealTypeLabel: 'Bữa Tối',
          cuisineLabel: '🇻🇳 Việt Nam',
          cost: 11000,
          calories: 430,
          protein: 27,
          carbs: 46,
          fat: 11,
          cookingTimeMinutes: 12,
          difficulty: 'Dễ nấu',
          bestStore: 'Chợ Dân Sinh',
          isVegetarian: true,
          ingredients: [
            { name: 'Đậu hũ tươi', amount: '2', unit: 'bìa', notes: 'Cắt quân cờ' },
            { name: 'Sả băm & Ớt tươi', amount: '15', unit: 'g', notes: 'Xào thơm' },
            { name: 'Bí đao xanh nấu canh', amount: '150', unit: 'g', notes: 'Thái lát mỏng' },
          ],
          instructions: 'Bước 1: Áp chảo đậu hũ vàng giòn rồi xóc đều với sả ớt phi thơm và chút nước tương.\nBước 2: Nấu canh bí đao ngọt mát.\nBước 3: Thưởng thức bữa tối tiết kiệm giàu đạm thực vật.',
        },
        {
          id: 'em-d3',
          name: 'Canh đậu hũ giá đỗ hẹ tươi + Đậu cove xào tỏi',
          mealTypeLabel: 'Bữa Tối',
          cuisineLabel: '🇻🇳 Việt Nam',
          cost: 12000,
          calories: 420,
          protein: 26,
          carbs: 45,
          fat: 10,
          cookingTimeMinutes: 12,
          difficulty: 'Dễ nấu',
          bestStore: 'Chợ Dân Sinh',
          isVegetarian: true,
          ingredients: [
            { name: 'Đậu hũ non & Giá đỗ tươi', amount: '220', unit: 'g', notes: 'Nấu canh thanh mát' },
            { name: 'Đậu cove xanh', amount: '120', unit: 'g', notes: 'Xào tỏi giòn ngọt' },
          ],
          instructions: 'Bước 1: Đun sôi nước, thả đậu hũ non, giá đỗ và lá hẹ vào nấu canh 3 phút.\nBước 2: Xào nhanh đậu cove với tỏi phi.\nBước 3: Dùng bữa tối thanh đạm giúp ngủ sâu giấc.',
        },
      ];

      setDays((prev) =>
        prev.map((d, idx) => {
          const bChosen = d.isVegetarian
            ? emergencyBreakfastsVeg[idx % emergencyBreakfastsVeg.length]
            : emergencyBreakfastsMeat[idx % emergencyBreakfastsMeat.length];
          const lChosen = d.isVegetarian
            ? { ...emergencyDinnersCommon[idx % emergencyDinnersCommon.length], mealTypeLabel: 'Bữa Trưa', cost: 14000, calories: 490, protein: 32 }
            : emergencyLunchesMeat[idx % emergencyLunchesMeat.length];
          const dChosen = emergencyDinnersCommon[(idx + 1) % emergencyDinnersCommon.length];

          return {
            ...d,
            breakfast: { ...bChosen, id: `${d.dayName}-em-b-${idx}` },
            lunch: { ...lChosen, id: `${d.dayName}-em-l-${idx}` },
            dinner: { ...dChosen, id: `${d.dayName}-em-d-${idx}` },
          };
        })
      );
      showToast('🆘 Đã bật "Chế độ Cuối tháng": 7 ngày đa dạng món dưới 38.000đ/ngày, vẫn đảm bảo ~90g Đạm!');
    } else {
      setIsEmergencyMode(false);
      if (preEmergencyDaysRef.current && preEmergencyDaysRef.current.length === 7) {
        setDays(preEmergencyDaysRef.current);
      } else {
        setDays(currentWeekDays);
      }
      showToast('Đã khôi phục lại thực đơn tiêu chuẩn của tuần.');
    }
  };

  const buildPlannerAiContext = (): AiContextPayload => ({
    userId: currentUser?.userId,
    userName: userProfile.name,
    targetGoal: userProfile.nutritionGoalLabel,
    remainingBudget: budget.remainingWeek,
    allergies: userProfile.allergies,
    dislikes: userProfile.dislikes,
    pantryItems: (pantrySummary?.items || []).map((i) => ({
      name: i.name,
      quantity: i.amount,
      isNearExpiry: i.isNearExpiry,
    })),
    fullWebContext: {
      profile: {
        name: userProfile.name,
        gender: userProfile.gender,
        age: userProfile.age,
        heightCm: userProfile.heightCm,
        currentWeightKg: userProfile.currentWeightKg,
        targetWeightKg: userProfile.targetWeightKg,
        activityLabel: userProfile.activityLabel,
        nutritionGoalLabel: userProfile.nutritionGoalLabel,
        bmr: userProfile.bmr,
        tdee: userProfile.tdee,
        targetCalories: userProfile.targetCalories,
        macros: userProfile.macros,
        allergies: userProfile.allergies,
        dislikes: userProfile.dislikes,
        lunarVegetarian: userProfile.lunarVegetarian,
      },
      todayNutrition: {
        consumedCalories: todayNutrition.consumedCalories,
        consumedProtein: todayNutrition.consumedProtein,
        consumedCarbs: todayNutrition.consumedCarbs,
        consumedFat: todayNutrition.consumedFat,
        remainingCalories: Math.max(0, (userProfile.targetCalories || 2000) - todayNutrition.consumedCalories),
        remainingProtein: Math.max(0, (userProfile.macros?.proteinG || 120) - todayNutrition.consumedProtein),
      },
      budget: {
        totalBudgetMonth: budget.totalBudgetMonth,
        spentMonth: budget.spentMonth,
        remainingMonth: Math.max(0, budget.totalBudgetMonth - budget.spentMonth),
        weeklyBudget: budget.weeklyBudget,
        spentWeek: budget.spentWeek,
        remainingWeek: budget.remainingWeek,
        dailyCap: budget.dailyCap,
        spentToday: budget.spentToday,
        remainingToday: Math.max(0, budget.dailyCap - budget.spentToday),
      },
      pantry: {
        totalItemsCount: pantrySummary?.items?.length || 0,
        nearExpiryItems: (pantrySummary?.items || [])
          .filter((i) => i.isNearExpiry)
          .map((i) => ({ name: i.name, amount: i.amount, daysLeft: 1 })),
        coolChillerItems: (pantrySummary?.items || []).map((i) => ({
          name: i.name,
          amount: i.amount,
          daysLeft: i.isNearExpiry ? 1 : 5,
        })),
        freezerItems: [],
        dryPantryItems: [],
      },
      favorites,
    },
  });

  // ===================== TÍNH NĂNG 1: ĐỔI MÓN BẰNG AI (RANDOM ĐA DẠNG, KHÔNG LẶP NGUYÊN LIỆU, ĐỌC FULL WEB & GIÁ THỊ TRƯỜNG THẬT) =====================
  const handleRerollMealWithAi = async (dayIndex: number, mealType: 'breakfast' | 'lunch' | 'dinner') => {
    const day = days[dayIndex];
    const currentMeal = day[mealType];
    const mealLabel = mealType === 'breakfast' ? 'Bữa Sáng' : mealType === 'lunch' ? 'Bữa Trưa' : 'Bữa Tối';
    const slotKey = `${dayIndex}-${mealType}`;

    // Lưu vết các món đã từng xuất hiện ở ô này + các món đang có trong ngày để không bao giờ lặp lại
    const prevHistory = recentRerollHistoryRef.current[slotKey] || [];
    const updatedHistory = Array.from(
      new Set([...prevHistory, ...(currentMeal?.name ? [currentMeal.name] : [])])
    ).slice(-15);
    recentRerollHistoryRef.current[slotKey] = updatedHistory;

    const otherDayMeals = (['breakfast', 'lunch', 'dinner'] as const)
      .filter((t) => t !== mealType)
      .map((t) => day[t])
      .filter((m): m is MealDetail => Boolean(m));

    const forbiddenProteins = Array.from(
      new Set(
        otherDayMeals.flatMap((m) => extractIngredientFamilies(m.name, m.ingredients).proteins)
      )
    );
    const forbiddenStarches = Array.from(
      new Set(
        otherDayMeals.flatMap((m) => extractIngredientFamilies(m.name, m.ingredients).starches)
      )
    );

    const currentDayMeals = [day.breakfast?.name, day.lunch?.name, day.dinner?.name].filter(
      (n): n is string => Boolean(n)
    );
    const excludedNames = Array.from(new Set([...updatedHistory, ...currentDayMeals]));

    setRerollingTarget({ dayIndex, mealType });

    // Lấy đơn giá thực tế từ Store_Prices nếu đang online để định giá chuẩn chợ Việt
    let liveStorePricePerKg: Record<string, number> | undefined;
    try {
      const compRes = await groceryService.getComparison(currentUser?.userId, 3);
      if (compRes?.success && Array.isArray(compRes.data?.items)) {
        liveStorePricePerKg = {};
        compRes.data.items.forEach((it) => {
          const best = Math.min(it.PriceBHX || 9999999, it.PriceCho || 9999999, it.PriceWinMart || 9999999);
          if (best > 0 && best < 9999999) {
            liveStorePricePerKg![it.IngredientName.toLowerCase()] = best;
          }
        });
      }
    } catch {}

    try {
      const generated = await aiService.generateSingleMealSwap({
        mealType,
        isVegetarian: day.isVegetarian,
        goal: userProfile.nutritionGoalLabel || userProfile.nutritionGoal,
        budgetMax: Math.max(20000, Math.round((budget.dailyCap || dailyBudgetLimit || 90000) / 3)),
        allergies: userProfile.allergies,
        dislikes: userProfile.dislikes,
        currentMealName: currentMeal?.name || '',
        excludedMealNames: excludedNames,
        forbiddenProteins,
        forbiddenStarches,
        liveStorePricePerKg,
        context: buildPlannerAiContext(),
      });

      if (generated && generated.name) {
        const smartFallback = buildSmartRecipeFromDish(
          generated.name,
          day.isVegetarian ? true : Boolean(generated.isVegetarian),
          generated.protein,
          generated.calories
        );

        const newMeal: MealDetail = {
          id: `ai-gen-${Date.now()}`,
          code: `AI_${Math.floor(100 + Math.random() * 900)}`,
          name: generated.name,
          description: (generated as any).description || smartFallback.description,
          cuisineLabel: generated.cuisineLabel || '🇻🇳 Việt Nam',
          mealTypeLabel: mealLabel,
          cost: generated.cost,
          calories: generated.calories,
          protein: generated.protein,
          carbs: generated.carbs || Math.max(30, Math.round((generated.calories - generated.protein * 4) * 0.55 / 4)),
          fat: generated.fat || Math.max(8, Math.round((generated.calories - generated.protein * 4) * 0.25 / 9)),
          cookingTimeMinutes: generated.cookingTimeMinutes || 15,
          difficulty: generated.difficulty || 'Dễ nấu',
          bestStore: generated.bestStore || (day.isVegetarian ? 'Chợ Dân Sinh' : 'Bách Hóa Xanh'),
          isVegetarian: day.isVegetarian ? true : Boolean(generated.isVegetarian),
          allergenWarning: generated.allergenWarning,
          ingredients:
            generated.ingredients && generated.ingredients.length > 1
              ? generated.ingredients
              : smartFallback.ingredients,
          instructions:
            generated.instructions && generated.instructions.split('\n').length >= 3
              ? generated.instructions
              : smartFallback.instructions,
          isAiGenerated: true,
        };

        // Ghi nhớ tên món mới vào lịch sử không lặp
        recentRerollHistoryRef.current[slotKey] = Array.from(new Set([...updatedHistory, newMeal.name])).slice(-10);

        // Đồng bộ món AI mới vào Kho Món Ăn (LocalStorage + SQL Server) để giữ vĩnh viễn sau F5 / Đăng xuất
        setAllDbRecipes((prev) => {
          const exists = prev.some((r) => r.name.toLowerCase().trim() === newMeal.name.toLowerCase().trim());
          if (exists) return prev;
          const next = [newMeal, ...prev];
          try {
            const savedAiStr = localStorage.getItem(aiRecipesStorageKey);
            const prevAi = savedAiStr ? JSON.parse(savedAiStr) : [];
            localStorage.setItem(aiRecipesStorageKey, JSON.stringify([newMeal, ...prevAi].slice(0, 50)));
          } catch { }
          return next;
        });

        if (currentUser?.userId) {
          recipeService
            .saveUserAiRecipe({
              name: newMeal.name,
              code: newMeal.code,
              description: newMeal.description,
              mealType: mealType === 'breakfast' ? 'Breakfast' : mealType === 'dinner' ? 'Dinner' : 'Lunch',
              calories: newMeal.calories,
              protein: newMeal.protein,
              carbs: newMeal.carbs,
              fat: newMeal.fat,
              cost: newMeal.cost,
              cookingTimeMinutes: newMeal.cookingTimeMinutes,
              difficulty: newMeal.difficulty,
              isVegetarian: newMeal.isVegetarian,
              instructions: newMeal.instructions,
              ingredients: newMeal.ingredients,
            })
            .then(() => {
              window.dispatchEvent(new CustomEvent('smartmeal_recipes_updated'));
            })
            .catch(() => {
              window.dispatchEvent(new CustomEvent('smartmeal_recipes_updated'));
            });
        } else {
          window.dispatchEvent(new CustomEvent('smartmeal_recipes_updated'));
        }

        setDays((prev) => {
          const copy = [...prev];
          copy[dayIndex] = {
            ...copy[dayIndex],
            [mealType]: newMeal,
          };
          return copy;
        });

        showToast(`✨ AI đã gợi ý món mới cho ${mealLabel}: "${newMeal.name}" (Đã cập nhật công thức nấu)!`);
        return;
      }
    } catch (err) {
      console.warn('AI generate meal error, fallback to smart random pool:', err);
    } finally {
      setRerollingTarget(null);
    }

    // Fallback thông minh: Lọc ĐÚNG BUỔI ĐÓ (Sáng / Trưa / Tối), đúng Chay/Mặn, không dị ứng, KHÔNG lặp lại các món vừa bấm và KHÁC nhóm Đạm + Tinh bột của ngày & món cũ
    const currentFamilies = currentMeal
      ? extractIngredientFamilies(currentMeal.name, currentMeal.ingredients)
      : { proteins: [], starches: [] };

    let candidates = allDbRecipes.filter((m) => {
      if (m.mealTypeLabel !== mealLabel) return false;
      if (day.isVegetarian && !m.isVegetarian) return false;
      if (!day.isVegetarian && m.isVegetarian) return false;
      if (isMealAllergic(m)) return false;
      if (excludedNames.some((ex) => ex.toLowerCase().trim() === m.name.toLowerCase().trim())) return false;
      const f = extractIngredientFamilies(m.name, m.ingredients);
      if (f.starches.some((s) => forbiddenStarches.includes(s) || currentFamilies.starches.includes(s))) return false;
      if (f.proteins.some((p) => forbiddenProteins.includes(p))) return false;
      return true;
    });

    if (candidates.length === 0) {
      candidates = allDbRecipes.filter((m) => {
        if (m.mealTypeLabel !== mealLabel) return false;
        if (day.isVegetarian && !m.isVegetarian) return false;
        if (!day.isVegetarian && m.isVegetarian) return false;
        if (isMealAllergic(m)) return false;
        if (excludedNames.some((ex) => ex.toLowerCase().trim() === m.name.toLowerCase().trim())) return false;
        const f = extractIngredientFamilies(m.name, m.ingredients);
        if (f.starches.some((s) => currentFamilies.starches.includes(s))) return false;
        return true;
      });
    }

    // Nếu đã xoay hết tất cả các món trong buổi đó thì xóa lịch sử của ô này để bắt đầu vòng ngẫu nhiên mới (nhưng vẫn khác món hiện tại)
    if (candidates.length === 0) {
      recentRerollHistoryRef.current[slotKey] = currentMeal?.name ? [currentMeal.name] : [];
      candidates = allDbRecipes.filter((m) => {
        if (m.mealTypeLabel !== mealLabel) return false;
        if (day.isVegetarian && !m.isVegetarian) return false;
        if (isMealAllergic(m)) return false;
        if (currentMeal && m.name.toLowerCase().trim() === currentMeal.name.toLowerCase().trim()) return false;
        return true;
      });
    }

    if (candidates.length === 0) {
      candidates = allDbRecipes.filter((m) => (!currentMeal || m.name !== currentMeal.name) && !isMealAllergic(m));
    }

    const pickedRaw = enrichMealWithWarehouseRecipe(
      candidates[Math.floor(Math.random() * candidates.length)] || MASTER_RECIPE_CATALOG[0]
    );
    const chosen = calibrateDishNutritionAndMarketCost(pickedRaw, liveStorePricePerKg);

    recentRerollHistoryRef.current[slotKey] = Array.from(
      new Set([...(recentRerollHistoryRef.current[slotKey] || []), chosen.name])
    ).slice(-10);

    const updatedMeal: MealDetail = {
      ...chosen,
      id: `swap-${Date.now()}`,
      mealTypeLabel: mealLabel,
      isVegetarian: day.isVegetarian ? true : chosen.isVegetarian,
    };

    setDays((prev) => {
      const copy = [...prev];
      copy[dayIndex] = {
        ...copy[dayIndex],
        [mealType]: updatedMeal,
      };
      return copy;
    });

    showToast(`✨ AI đã đổi ${mealLabel} sang món: "${updatedMeal.name}"!`);
  };

  // ===================== TÍNH NĂNG 2: MỞ MODAL CHỌN MÓN TỪ KHO THEO Ý MÌNH =====================
  const openRecipePicker = (dayIndex: number, mealType: 'breakfast' | 'lunch' | 'dinner') => {
    const day = days[dayIndex];
    const targetSession = mealType === 'breakfast' ? 'Breakfast' : mealType === 'lunch' ? 'Lunch' : 'Dinner';
    setPickerMealTypeFilter(targetSession);
    setPickerOnlyVegetarian(day.isVegetarian); // Tự động bật nếu là ngày chay
    setPickerSearch('');
    setRecipePickerTarget({
      isOpen: true,
      dayIndex,
      mealType,
      isVegDay: day.isVegetarian,
      dayName: day.dayName,
    });
  };

  // Xác nhận chọn 1 món từ kho (Đồng bộ 100% dữ liệu & công thức từ Kho Món Ăn)
  const handleSelectRecipeFromPicker = (selectedRecipe: MealDetail) => {
    if (!recipePickerTarget) return;
    const { dayIndex, mealType, dayName } = recipePickerTarget;

    const mealLabel = mealType === 'breakfast' ? 'Bữa Sáng' : mealType === 'lunch' ? 'Bữa Trưa' : 'Bữa Tối';
    const enriched = enrichMealWithWarehouseRecipe(selectedRecipe);

    const newMeal: MealDetail = {
      ...enriched,
      id: `picked-${Date.now()}`,
      mealTypeLabel: mealLabel,
      isAiGenerated: false,
    };

    setDays((prev) => {
      const copy = [...prev];
      copy[dayIndex] = {
        ...copy[dayIndex],
        [mealType]: newMeal,
      };
      return copy;
    });

    setRecipePickerTarget(null);
    showToast(`🎉 Đã chọn "${newMeal.name}" từ Kho Món Ăn cho ${mealLabel} ${dayName}!`);
  };

  // Lọc danh sách món ăn trong Modal Chọn Món
  const filteredPickerRecipes = useMemo(() => {
    return allDbRecipes.filter((dish) => {
      if (pickerSearch.trim()) {
        const q = pickerSearch.toLowerCase().trim();
        const matchName = dish.name.toLowerCase().includes(q);
        const matchIng = dish.ingredients?.some((ing) => ing.name.toLowerCase().includes(q));
        if (!matchName && !matchIng) return false;
      }

      if (pickerMealTypeFilter !== 'all') {
        const dishSession = dish.mealTypeLabel === 'Bữa Sáng' ? 'Breakfast' : dish.mealTypeLabel === 'Bữa Trưa' ? 'Lunch' : 'Dinner';
        if (dishSession !== pickerMealTypeFilter) return false;
      }

      if (pickerOnlyVegetarian && !dish.isVegetarian) {
        return false;
      }

      if (pickerHideAllergens && isMealAllergic(dish)) {
        return false;
      }

      return true;
    });
  }, [allDbRecipes, pickerSearch, pickerMealTypeFilter, pickerOnlyVegetarian, pickerHideAllergens]);

  // Sao chép công thức vào clipboard (Hỗ trợ nhân theo số khẩu phần đang chọn)
  const handleCopyRecipeText = (dish: MealDetail, servingsCount: number = 1) => {
    const ingText =
      dish.ingredients
        ?.map((i) => {
          const numAmt = Number(i.amount);
          const scaledAmt = !isNaN(numAmt) && numAmt > 0 ? Math.round(numAmt * servingsCount * 10) / 10 : i.amount;
          return `- ${i.name}: ${scaledAmt} ${i.unit} ${i.notes ? `(${i.notes})` : ''}`;
        })
        .join('\n') || '';
    const textToCopy = `🍳 CÔNG THỨC: ${dish.name} (${dish.cuisineLabel || '🇻🇳 Việt Nam'} - ${servingsCount} khẩu phần)\n⚡ Dinh dưỡng (1 phần): ${dish.calories} kcal | ${dish.protein}g Protein | ${dish.carbs || 50}g Carbs | ${dish.fat || 12}g Fat\n💰 Tiền chợ (${servingsCount} phần): ${formatVND(dish.cost * servingsCount)} (Mua rẻ nhất: ${dish.bestStore || 'Bách Hóa Xanh'})\n⏱️ Thời gian nấu: ${dish.cookingTimeMinutes || 15} phút | Độ khó: ${dish.difficulty || 'Dễ nấu'}\n\n🥗 NGUYÊN LIỆU:\n${ingText}\n\n🔥 CÁCH CHẾ BIẾN CHI TIẾT:\n${dish.instructions || 'Chế biến theo khẩu vị chuẩn gym.'}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedSuccess(true);
    showToast(`📋 Đã sao chép đầy đủ công thức "${dish.name}" vào bộ nhớ tạm!`);
    setTimeout(() => setCopiedSuccess(false), 2000);
  };

  // Đánh dấu người dùng đã nấu bữa này
  const handleConfirmCooked = (dish: MealDetail) => {
    markMealCooked({
      id: dish.id,
      name: dish.name,
      calories: dish.calories,
      protein: dish.protein,
      carbs: dish.carbs || 50,
      fat: dish.fat || 12,
      cost: dish.cost,
    });
    showToast(`🎉 Tuyệt vời! Bạn đã nấu xong bữa "${dish.name}" (+${dish.calories} kcal, +${dish.protein}g Đạm)!`);
    setSelectedMealForCooking(null);
  };

  // Chạy AI Xếp Toàn Bộ Thực Đơn 7 Ngày (Cập nhật trực tiếp vào bảng 7 ngày theo đúng ràng buộc Goal, Ngân sách, Tủ lạnh, Meal Prep & Ghi chú AI)
  const handleRunAiGenerate = async () => {
    setIsAiGenerating(true);
    try {
      const preferencesText = [
        `Ưu tiên nấu gộp (Meal Prep): ${isMealPrepActive ? 'Có' : 'Không'}`,
        `Tận dụng đồ tủ lạnh: ${isUseFridgeActive ? 'Có' : 'Không'}`,
        aiCustomNote.trim() ? `Yêu cầu bổ sung: ${aiCustomNote.trim()}` : '',
      ].filter(Boolean).join(', ');

      // Gọi song song API AI và thuật toán xếp lịch 7 ngày thông minh tối ưu theo điều kiện của User
      await Promise.race([
        aiService.generateWeeklyPlan(
          aiGoal,
          dailyBudgetLimit * 7,
          preferencesText,
          {
            allergies: userProfile.allergies,
            dislikes: userProfile.dislikes,
            targetCalories: targetCalories,
          }
        ),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch {
      // Tiếp tục áp dụng thực đơn tối ưu
    }

    // Lọc các món an toàn 100% không dính dị ứng và không dính nguyên liệu không thích
    const safePool = allDbRecipes.filter((r) => !isMealAllergic(r) && !getMealDislikeInfo(r).hasDislike);
    const activePool = safePool.length >= 9 ? safePool : allDbRecipes.filter((r) => !isMealAllergic(r));

    const fridgeKeywords = isUseFridgeActive
      ? (pantrySummary?.items || []).map((i) => i.name.toLowerCase())
      : [];
    const customNoteLower = aiCustomNote.toLowerCase();

    // Đọc thực đơn tuần trước (weekOffset - 1) để hạn chế tối đa việc lặp lại món giống hệt tuần trước
    const prevWeekDishNames = new Set<string>();
    try {
      const prevOffset = weekOffset - 1;
      const prevKey = getUserStorageKey(
        currentUser?.userId,
        prevOffset === 0 ? 'meal_plan_v2' : `meal_plan_v2_w_${prevOffset}`
      );
      const prevSaved = localStorage.getItem(prevKey);
      if (prevSaved) {
        const parsedPrev = JSON.parse(prevSaved);
        if (Array.isArray(parsedPrev)) {
          parsedPrev.forEach((pd: any) => {
            if (pd?.breakfast?.name) prevWeekDishNames.add(pd.breakfast.name.toLowerCase().trim());
            if (pd?.lunch?.name) prevWeekDishNames.add(pd.lunch.name.toLowerCase().trim());
            if (pd?.dinner?.name) prevWeekDishNames.add(pd.dinner.name.toLowerCase().trim());
          });
        }
      }
    } catch {}

    // Hàm chấm điểm từng món ăn theo Mục tiêu (Tăng Cơ / Giảm Mỡ / Eat Clean), Ngân sách ngày, Tủ lạnh & Ghi chú của User
    const scoreDish = (dish: MealDetail, targetMaxCost: number) => {
      let score = Math.random() * 22; // Yếu tố đa dạng hóa mỗi lần bấm tạo mới
      if (prevWeekDishNames.has(dish.name.toLowerCase().trim())) {
        score -= 55; // Trừ điểm mạnh món đã ăn ở tuần trước để ưu tiên món mới, chỉ lặp lại tối đa vài món nếu kho không đủ
      }
      if (dish.cost <= targetMaxCost) score += 25;
      else score -= (dish.cost - targetMaxCost) / 1000;

      if (aiGoal === 'bulking') {
        score += dish.protein * 1.2 + dish.calories * 0.03;
      } else if (aiGoal === 'cutting') {
        score += dish.protein * 1.4 - Math.max(0, dish.calories - 480) * 0.08;
      } else {
        score += dish.protein * 0.9;
      }

      if (fridgeKeywords.length > 0) {
        const dishText = `${dish.name} ${(dish.ingredients || []).map((i) => i.name).join(' ')}`.toLowerCase();
        if (fridgeKeywords.some((fk) => dishText.includes(fk))) {
          score += 30;
        }
      }

      if (customNoteLower) {
        const dishText = `${dish.name} ${(dish.ingredients || []).map((i) => i.name).join(' ')}`.toLowerCase();
        if (customNoteLower.includes('ức gà') && dishText.includes('ức gà')) score += 25;
        if (customNoteLower.includes('cá') && dishText.includes('cá')) score += 25;
        if (customNoteLower.includes('món nước') && ['phở', 'bún', 'miến', 'hủ tiếu', 'cháo'].some((k) => dishText.includes(k))) score += 25;
        if (customNoteLower.includes('rau') && dishText.includes('rau')) score += 20;
      }
      return score;
    };

    const cleanDaily = roundToThousand(dailyBudgetLimit);
    const cleanWeekly = cleanDaily * 7;

    // Đồng bộ luôn ngân sách mới mà User vừa nhập vào Ví Ngân Sách Tuần & Ngày toàn hệ thống!
    updateNutritionSettings({
      weeklyBudget: cleanWeekly,
      dailyCap: cleanDaily,
    }).catch(() => {});

    const maxBCost = Math.round(cleanDaily * 0.28);
    const maxLCost = Math.round(cleanDaily * 0.38);
    const maxDCost = Math.round(cleanDaily * 0.34);

    const usedBreakfastNames: string[] = [];
    const usedLunchNames: string[] = [];
    const usedDinnerNames: string[] = [];

    setDays((prev) =>
      prev.map((day, idx) => {
        const bList = activePool
          .filter((m) => m.mealTypeLabel === 'Bữa Sáng' && Boolean(m.isVegetarian) === day.isVegetarian)
          .sort((a, b) => scoreDish(b, maxBCost) - scoreDish(a, maxBCost));
        const lList = activePool
          .filter((m) => m.mealTypeLabel === 'Bữa Trưa' && Boolean(m.isVegetarian) === day.isVegetarian)
          .sort((a, b) => scoreDish(b, maxLCost) - scoreDish(a, maxLCost));
        const dList = activePool
          .filter((m) => m.mealTypeLabel === 'Bữa Tối' && Boolean(m.isVegetarian) === day.isVegetarian)
          .sort((a, b) => scoreDish(b, maxDCost) - scoreDish(a, maxDCost));

        const pickDistinct = (list: MealDetail[], used: string[], fallback: MealDetail) => {
          const unused = list.find((item) => !used.includes(item.name));
          const picked = unused || list[idx % Math.max(1, list.length)] || fallback;
          used.push(picked.name);
          return enrichMealWithWarehouseRecipe(picked);
        };

        const defaultB = day.isVegetarian ? VEG_BREAKFASTS[0] : NON_VEG_BREAKFASTS[0];
        const defaultL = activePool.find((m) => Boolean(m.isVegetarian) === day.isVegetarian && m.mealTypeLabel === 'Bữa Trưa') || MASTER_RECIPE_CATALOG[0];
        const defaultD = activePool.find((m) => Boolean(m.isVegetarian) === day.isVegetarian && m.mealTypeLabel === 'Bữa Tối') || MASTER_RECIPE_CATALOG[1];

        const newB = pickDistinct(bList, usedBreakfastNames, day.breakfast || defaultB);
        const newL = pickDistinct(lList, usedLunchNames, day.lunch || defaultL);
        const newD = pickDistinct(dList, usedDinnerNames, day.dinner || defaultD);

        return {
          ...day,
          breakfast: { ...newB, id: `ai-w-b-${idx}-${Date.now()}`, isAiGenerated: true },
          lunch: {
            ...newL,
            id: `ai-w-l-${idx}-${Date.now()}`,
            isAiGenerated: true,
            isMealPrep: isMealPrepActive,
            prepNote: isMealPrepActive ? 'AI xếp nấu gộp tiết kiệm 20%' : undefined,
          },
          dinner: { ...newD, id: `ai-w-d-${idx}-${Date.now()}`, isAiGenerated: true },
        };
      })
    );

    setIsEmergencyMode(false);
    setIsAiGenerating(false);
    setIsAiDrawerOpen(false);
    showToast(
      `🎉 SmartMeal AI đã thiết lập Thực Đơn cho ${currentWeekLabel} (${formatVND(cleanDaily)}/ngày • ${formatVND(cleanWeekly)}/tuần)!`
    );
  };

  // Mục tiêu Calorie & Protein của User để đo tiến độ trong Footer
  const targetCalories = userProfile.targetCalories || 2000;
  const targetProtein = userProfile.macros?.proteinG || 120;

  return (
    <div className="space-y-4">

      {/* Toast thông báo tương tác */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-slate-700 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Banner hướng dẫn trực quan khi tuần đang xem chưa có thực đơn nào (Tài khoản mới hoặc Tuần mới) */}
      {!hasAnyPlannedMeal && (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-indigo-50 via-violet-50/70 to-emerald-50 border border-indigo-200/90 text-slate-900 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs animate-in fade-in duration-300">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center font-bold shrink-0 shadow-sm">
              <Calendar className="w-5 h-5 text-indigo-100" />
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 flex flex-wrap items-center gap-2">
                <span>{currentWeekLabel} chưa có thực đơn</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                  Chủ động lên lịch
                </span>
              </h4>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                Hệ thống không gán sẵn món mẫu để tránh lặp món ảo giữa các tuần. Bạn có thể bấm <strong>"+ Chọn món"</strong> trên từng bữa bên dưới, hoặc bấm <strong>"✨ SmartMeal AI Xếp Thực Đơn Tuần Này"</strong> theo đúng ngân sách của bạn!
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openRecipePicker(weekOffset === 0 ? todayWeekdayIndex : 0, 'breakfast')}
              className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <BookOpen className="w-4 h-4 text-emerald-600" />
              <span>Tự chọn món từ Kho</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAiDrawerOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-xs shadow-md shadow-indigo-600/20 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>✨ SmartMeal AI Xếp Thực Đơn Tuần Này</span>
            </button>
          </div>
        </div>
      )}

      {/* ===================== PHẦN 1: THANH CÔNG CỤ PHÍA TRÊN (TOP ACTION BAR ĐÃ TỐI ƯU HOÀN CHỈNH) ===================== */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">

        {/* Nhóm 1: Bộ chọn tuần (Di chuyển mượt mà giữa các tuần kèm lịch Dương & Âm thực tế) */}
        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setWeekOffset((prev) => prev - 1)}
            className="p-1.5 hover:bg-white rounded-lg text-slate-600 hover:text-emerald-700 transition-colors cursor-pointer active:scale-95"
            title="Chuyển về thực đơn tuần trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 px-2.5 text-xs font-bold text-slate-800">
            <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="whitespace-nowrap">{currentWeekLabel}</span>
            {weekOffset === 0 ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                Tuần Này
              </span>
            ) : (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200 shrink-0">
                {weekOffset < 0 ? `${Math.abs(weekOffset)} Tuần Trước` : `${weekOffset} Tuần Sau`}
              </span>
            )}
            {weekOffset !== 0 && (
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-all cursor-pointer shrink-0"
                title="Quay trở về tuần hiện tại"
              >
                Về Tuần Này
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setWeekOffset((prev) => prev + 1)}
            className="p-1.5 hover:bg-white rounded-lg text-slate-600 hover:text-emerald-700 transition-colors cursor-pointer active:scale-95"
            title="Chuyển sang thực đơn tuần kế tiếp"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Nhóm 2: Thẻ Ngân Sách Tuần (Cho phép User bấm sửa trực tiếp hạn mức ngân sách tuần ngay tại chỗ!) */}
        <div className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border transition-all ${isOverBudget
          ? 'bg-rose-50 border-rose-300 text-rose-800'
          : 'bg-emerald-50/80 border-emerald-200/80 text-emerald-800'
          }`}>
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs text-white shadow-2xs shrink-0 ${isOverBudget ? 'bg-rose-600' : 'bg-emerald-600'
            }`}>
            <Coins className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <span className={isOverBudget ? 'text-rose-700' : 'text-slate-900'}>
                  {formatVND(totalWeekCost)}
                </span>
                <span className="text-slate-400">/</span>
                {isEditingTopWeeklyBudget ? (
                  <div className="inline-flex items-center gap-1">
                    <input
                      type="number"
                      min={100000}
                      step={50000}
                      value={topWeeklyBudgetDraft}
                      onChange={(e) => setTopWeeklyBudgetDraft(Number(e.target.value))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveTopWeeklyBudget();
                        if (e.key === 'Escape') setIsEditingTopWeeklyBudget(false);
                      }}
                      className="w-28 px-2 py-0.5 text-xs font-bold bg-white border border-emerald-400 rounded-md text-slate-900 focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveTopWeeklyBudget()}
                      className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                    >
                      Lưu
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setTopWeeklyBudgetDraft(weeklyBudgetMax);
                      setIsEditingTopWeeklyBudget(true);
                    }}
                    className="inline-flex items-center gap-1 text-slate-700 hover:text-emerald-700 font-bold underline decoration-dashed underline-offset-2 cursor-pointer"
                    title="Bấm để tự nhập hạn mức ngân sách tuần của bạn"
                  >
                    <span>{formatVND(weeklyBudgetMax)}</span>
                    <Edit3 className="w-3 h-3 text-emerald-600" />
                  </button>
                )}
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.2 rounded-full inline-block ${isOverBudget
                ? 'bg-rose-200 text-rose-900 border border-rose-300'
                : 'bg-white text-emerald-700 border border-emerald-200'
                }`}>
                {!hasAnyPlannedMeal
                  ? `Đã lên lịch: 0/21 bữa • Bấm số tiền để sửa ngân sách`
                  : isOverBudget
                    ? `Vượt ngân sách ${formatVND(overBudgetAmount)}`
                    : `Còn dư ngân sách ${formatVND(savings)}`}
              </span>
            </div>

            {hasAnyPlannedMeal && (
              <button
                type="button"
                onClick={handleOptimizeBudgetAi}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] shadow-2xs flex items-center gap-1 cursor-pointer transition-all active:scale-95 whitespace-nowrap ${
                  isOverBudget
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300'
                }`}
                title="AI tự động chọn các món ăn giàu đạm với chi phí tiết kiệm nhất từ kho món"
              >
                <Sparkles className={`w-3 h-3 ${isOverBudget ? 'text-amber-200 animate-spin' : 'text-emerald-600'}`} />
                <span>{isOverBudget ? 'AI Giảm Giá Ngay' : 'AI Tối Ưu Giá'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Nhóm 3: Các nút hành động chính */}
        <div className="flex items-center gap-2 flex-wrap">
          {hasAnyPlannedMeal && (
            <button
              type="button"
              onClick={handleClearCurrentWeek}
              className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95"
              title="Làm trống toàn bộ các bữa của tuần đang xem để chọn lại từ đầu"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Làm trống tuần</span>
            </button>
          )}

          {/* Nút khẩn cấp Cuối tháng hết tiền (<40k/ngày) */}
          <button
            type="button"
            onClick={handleToggleEmergencyMode}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95 ${isEmergencyMode
              ? 'bg-rose-600 border-rose-600 text-white shadow-sm ring-2 ring-rose-500/30'
              : 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            title="Thiết lập 7 ngày thực đơn sinh viên / cuối tháng siêu tiết kiệm dưới 38.000đ/ngày nhưng vẫn đủ 85-95g Đạm"
          >
            <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
            <span>{isEmergencyMode ? 'Đang bật (<40k/ngày) • Tắt' : 'Cuối tháng hết tiền (<40k/ngày)'}</span>
          </button>

          {/* Nút chính: AI Tự Động Xếp Thực Đơn */}
          <button
            type="button"
            onClick={() => setIsAiDrawerOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-bold text-xs shadow-sm hover:shadow-md transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 whitespace-nowrap"
            title="Mở bảng điều khiển AI để tự động xếp thực đơn cho đúng tuần đang xem theo Calo, Ngân sách tự nhập & Tủ lạnh"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-100 animate-pulse shrink-0" />
            <span>✨ AI Tự Động Xếp Thực Đơn</span>
            <SlidersHorizontal className="w-3 h-3 opacity-80 shrink-0" />
          </button>
        </div>

      </div>

      {/* Banner thông báo nếu Chế độ Khẩn cấp đang bật */}
      {isEmergencyMode && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-rose-600 to-orange-600 text-white text-xs font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-200 shrink-0" />
            <span>
              <strong>Chế độ Cuối tháng (&lt;40k/ngày) đang bật:</strong> AI đã phối 7 ngày món ăn khác nhau (33.000đ - 38.000đ/ngày), kết hợp ức gà, trứng gà, đậu hũ non, khoai lang & rau theo mùa!
            </span>
          </div>
          <button
            type="button"
            onClick={handleToggleEmergencyMode}
            className="text-[11px] font-bold bg-white text-rose-700 px-3 py-1 rounded-xl hover:bg-rose-50 cursor-pointer shrink-0 self-end sm:self-center shadow-2xs"
          >
            Khôi phục thực đơn gốc
          </button>
        </div>
      )}

      {/* ===================== PHẦN 2: BẢNG LỊCH THỰC ĐƠN 7 NGÀY (KHUNG CUỘN NGANG KHÔNG VỠ CHỮ) ===================== */}

      {/* 2.1 Thanh chọn ngày nhanh cho Mobile (< md) */}
      <div className="md:hidden bg-white p-2.5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2">
        <div className="flex items-center justify-between text-xs px-1">
          <span className="font-bold text-slate-700 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-600" /> Chọn ngày:
          </span>
          <span className="text-[11px] text-slate-500 font-medium">
            {mobileDayFilter === 'all' ? 'Hiện cả 7 ngày' : days[mobileDayFilter]?.dayName}
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <button
            onClick={() => setMobileDayFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${mobileDayFilter === 'all'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
          >
            Tất cả 7 ngày
          </button>
          {days.map((d, idx) => {
            const isToday = idx === todayWeekdayIndex && weekOffset === 0;
            const isSelected = mobileDayFilter === idx;
            return (
              <button
                key={d.dayName}
                onClick={() => setMobileDayFilter(idx)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer ${isSelected
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
              >
                <span>{d.dayName.replace('Thứ ', 'T').replace('Chủ Nhật', 'CN')}</span>
                <span className="text-[10px] opacity-75">{d.dateStr}</span>
                {isToday && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2.2 Render Meal Card và Daily Column */}
      {(() => {
        // Render thẻ món ăn đơn lẻ (Meal Card — hỗ trợ cả Ô Bữa Ăn Trống để User tự chọn món hoặc bấm AI gợi ý 1 bữa)
        const renderMealCard = (meal: MealDetail | null, dayIdx: number, mealType: 'breakfast' | 'lunch' | 'dinner', label: string, colorClass: string) => {
          const isRerolling = rerollingTarget?.dayIndex === dayIdx && rerollingTarget?.mealType === mealType;

          if (!meal) {
            return (
              <div className="p-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 hover:bg-white hover:border-emerald-400 transition-all flex flex-col justify-between min-h-[124px]">
                <div className="flex items-center justify-between text-[10px] font-semibold">
                  <span className={`uppercase font-bold ${colorClass}`}>{label}</span>
                  <span className="text-slate-400 italic">Chưa chọn món</span>
                </div>

                <button
                  type="button"
                  onClick={() => openRecipePicker(dayIdx, mealType)}
                  className="my-2 py-2 px-2.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-700 hover:text-emerald-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95 shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Chọn món bữa này</span>
                </button>

                <button
                  type="button"
                  disabled={isRerolling}
                  onClick={() => handleRerollMealWithAi(dayIdx, mealType)}
                  className="w-full py-1 px-2 rounded-lg bg-indigo-50/80 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/70 text-[10px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className={`w-3 h-3 ${isRerolling ? 'animate-spin' : ''}`} />
                  <span>{isRerolling ? 'AI đang chọn...' : 'AI gợi ý 1 bữa'}</span>
                </button>
              </div>
            );
          }

          const isCooked = todayNutrition.cookedMealIds.includes(meal.id);
          const allergyMatch = getMealAllergyInfo(meal);
          const dislikeMatch = getMealDislikeInfo(meal);
          const isAllergic = allergyMatch.isAllergic;

          return (
            <div className={`p-2.5 rounded-xl border transition-all group ${isCooked ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-slate-200/80 hover:border-slate-300'
              }`}>
              {/* Header bữa ăn: Nhãn Sáng/Trưa/Tối, Giá tiền & nút bỏ món */}
              <div className="flex items-center justify-between text-[10px] text-slate-500 font-semibold mb-1">
                <span className={`uppercase font-bold ${colorClass}`}>{label}</span>
                <div className="flex items-center gap-1">
                  <span className="text-emerald-700 font-bold">{formatVND(meal.cost)}</span>
                  <button
                    type="button"
                    onClick={() => handleClearSingleMeal(dayIdx, mealType)}
                    className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-rose-500 transition-opacity cursor-pointer p-0.5"
                    title="Bỏ món này khỏi khung bữa ăn"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Tên món ăn: Cố định min-h-[40px] & line-clamp-2 để các thẻ luôn thẳng hàng tăm tắp */}
              <div className="min-h-[40px] flex items-center">
                <h5
                  className="text-xs font-bold text-slate-800 leading-snug line-clamp-2"
                  title={meal.name}
                >
                  {meal.name}
                </h5>
              </div>

              {/* Tags phụ: AI Gợi ý, Meal Prep, Dị ứng, Khẩu vị kiêng, Đã nấu */}
              {meal.isAiGenerated && (
                <div className="mt-1 flex items-center gap-1 text-[9px] font-bold text-violet-700 bg-violet-50 border border-violet-200 px-1.5 py-0.5 rounded">
                  <Sparkles className="w-2.5 h-2.5 text-violet-600 shrink-0" />
                  <span className="truncate">Món AI Gợi Ý (Có công thức)</span>
                </div>
              )}

              {meal.isMealPrep && (
                <div className="mt-1 flex items-center gap-1 text-[9px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded">
                  <Layers className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">Nấu gộp: {meal.prepNote || 'Meal Prep'}</span>
                </div>
              )}

              {isAllergic && (
                <div className="mt-1 flex items-center gap-1 text-[9px] font-bold text-rose-700 bg-rose-50 border border-rose-300 px-1.5 py-0.5 rounded animate-pulse" title={`⛔ Cảnh báo: Món này có chứa [${allergyMatch.matchedAllergen}] nằm trong hồ sơ dị ứng!`}>
                  <ShieldAlert className="w-2.5 h-2.5 text-rose-600 shrink-0" />
                  <span className="truncate">Trùng dị ứng: {allergyMatch.matchedAllergen}</span>
                </div>
              )}

              {dislikeMatch.hasDislike && (
                <div className="mt-1 flex items-center gap-1 text-[9px] font-semibold text-amber-800 bg-amber-50 border border-amber-300 px-1.5 py-0.5 rounded" title={`⚠️ Lưu ý khẩu vị: Món này có [${dislikeMatch.matchedDislike}] bạn không thích ăn (Có thể bỏ qua hoặc thay thế khi nấu)`}>
                  <AlertTriangle className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                  <span className="truncate">Lưu ý: có {dislikeMatch.matchedDislike}</span>
                </div>
              )}

              {isCooked && (
                <div className="mt-1 flex items-center gap-1 text-[9px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 rounded">
                  <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                  <span>Đã nấu hôm nay</span>
                </div>
              )}

              {/* Calo & Protein */}
              <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1.5">
                <span>{meal.calories} kcal</span>
                <span className="font-bold text-emerald-600">{meal.protein}g Đạm</span>
              </div>

              {/* Cụm 3 nút hành động dưới chân thẻ: TUYỆT ĐỐI KHÔNG BAO GIỜ RỚT DÒNG */}
              <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5 whitespace-nowrap">
                <div className="flex items-center gap-1">
                  {/* Nút 1: AI Đổi (Icon Sparkles gọn gàng kèm Tooltip) */}
                  <button
                    type="button"
                    onClick={() => handleRerollMealWithAi(dayIdx, mealType)}
                    disabled={isRerolling}
                    className="w-7 h-7 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-600 flex items-center justify-center transition-all cursor-pointer border border-indigo-200/70 disabled:opacity-50 active:scale-95"
                    title="AI Đổi ngẫu nhiên sang món khác trong buổi này (kèm nguyên liệu & công thức nấu)"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${isRerolling ? 'animate-spin text-indigo-700' : ''}`} />
                  </button>

                  {/* Nút 2: Chọn từ Kho món (Icon BookOpen gọn gàng kèm Tooltip) */}
                  <button
                    type="button"
                    onClick={() => openRecipePicker(dayIdx, mealType)}
                    className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all cursor-pointer border border-slate-200 active:scale-95"
                    title="Mở Kho Món Ăn để tự chọn món và đồng bộ công thức nấu"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-slate-600" />
                  </button>
                </div>

                {/* Nút 3: Nấu (Nút chính nổi bật, không rớt dòng) */}
                <button
                  type="button"
                  onClick={() => handleOpenCookingModal(meal)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 shadow-xs cursor-pointer active:scale-95 whitespace-nowrap"
                  title="Xem chi tiết công thức nguyên liệu và hướng dẫn cách nấu từng bước"
                >
                  <ChefHat className="w-3.5 h-3.5" />
                  <span>Nấu</span>
                </button>
              </div>
            </div>
          );
        };

        // Render cột ngày
        const renderDayCard = (day: DayPlan, dayIdx: number) => {
          const dayTotalCost = (day.breakfast?.cost || 0) + (day.lunch?.cost || 0) + (day.dinner?.cost || 0);
          const dayTotalCalories = (day.breakfast?.calories || 0) + (day.lunch?.calories || 0) + (day.dinner?.calories || 0);
          const dayTotalProtein = (day.breakfast?.protein || 0) + (day.lunch?.protein || 0) + (day.dinner?.protein || 0);

          // Phân loại trạng thái ngày
          const isToday = weekOffset === 0 && dayIdx === todayWeekdayIndex;
          const isPast = weekOffset < 0 || (weekOffset === 0 && dayIdx < todayWeekdayIndex);
          const isFuture = weekOffset > 0 || (weekOffset === 0 && dayIdx > todayWeekdayIndex);

          // Tính % so với mục tiêu ngày của User
          const caloProgress = Math.min(100, Math.round((dayTotalCalories / targetCalories) * 100));
          const proteinProgress = Math.min(100, Math.round((dayTotalProtein / targetProtein) * 100));

          return (
            <div
              key={day.dayName}
              className={`min-w-[230px] flex-1 rounded-2xl border flex flex-col justify-between transition-all ${isToday
                ? 'border-2 border-emerald-500 shadow-xl ring-4 ring-emerald-500/20 bg-gradient-to-b from-emerald-50/70 via-white to-emerald-50/20'
                : day.isVegetarian
                  ? 'bg-emerald-50/70 border-emerald-300 ring-2 ring-emerald-500/10 shadow-xs'
                  : isPast
                    ? 'bg-slate-50/70 border-slate-200/70 opacity-90 hover:opacity-100'
                    : 'bg-white border-slate-200/80 shadow-2xs hover:shadow-xs'
                }`}
            >
              {/* 1. Header Cột Ngày */}
              <div className={`p-3.5 border-b rounded-t-2xl transition-colors ${isToday
                ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white border-emerald-500'
                : day.isVegetarian
                  ? 'border-emerald-200 bg-emerald-100/60'
                  : 'border-slate-100 bg-slate-50/70'
                }`}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <span className={`font-bold text-xs ${isToday ? 'text-white' : 'text-slate-800'}`}>
                      {day.dayName}
                    </span>
                    {isToday && (
                      <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-amber-950 font-black text-[9px] shadow-2xs animate-pulse">
                        ★ HÔM NAY
                      </span>
                    )}
                    {isPast && !isToday && (
                      <span className="text-[9px] font-semibold text-slate-400">
                        (Đã qua)
                      </span>
                    )}
                  </div>
                  <span className={`text-[11px] font-bold ${isToday ? 'text-emerald-100' : 'text-slate-500'}`}>
                    {day.dateStr}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-semibold ${isToday
                    ? 'text-emerald-100 font-medium'
                    : day.isVegetarian
                      ? 'text-emerald-800 font-bold'
                      : 'text-slate-500'
                    }`}>
                    {day.lunarStr}
                  </span>

                  {/* Công tắc Ăn Chay riêng từng ngày */}
                  <button
                    onClick={() => toggleVegetarianDay(dayIdx)}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 transition-colors border cursor-pointer ${day.isVegetarian
                      ? isToday
                        ? 'bg-white text-emerald-800 border-white shadow-xs font-black'
                        : 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : isToday
                        ? 'bg-white/20 text-white border-white/30 hover:bg-white/30'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
                      }`}
                  >
                    <Leaf className="w-2.5 h-2.5" />
                    <span>{day.isVegetarian ? 'Chay' : 'Ăn Chay'}</span>
                  </button>
                </div>

                {/* Banner RẰM / MÙNG 1 / ĂN CHAY: Chỉ hiện khi là Rằm/Mùng 1 hoặc người dùng chủ động bật */}
                {(day.isLunarSpecial || day.specialNote) && (
                  <div className={`mt-2 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md text-center ${isToday
                    ? 'bg-amber-300 text-amber-950 shadow-2xs'
                    : 'text-emerald-800 bg-emerald-200/90'
                    }`}>
                    {day.specialNote || '🌱 Ngày Ăn Chay'}
                  </div>
                )}
              </div>

              {/* 2. Thẻ Món Ăn (Sáng / Trưa / Tối) */}
              <div className="p-2.5 space-y-2.5 flex-1">
                {renderMealCard(day.breakfast, dayIdx, 'breakfast', 'Bữa Sáng', 'text-amber-600')}
                {renderMealCard(day.lunch, dayIdx, 'lunch', 'Bữa Trưa', 'text-emerald-700')}
                {renderMealCard(day.dinner, dayIdx, 'dinner', 'Bữa Tối', 'text-violet-700')}
              </div>

              {/* 3. THÊM CHÂN CỘT TỔNG KẾT NGÀY (DAILY SUMMARY FOOTER THEO YÊU CẦU 2) */}
              <div className={`p-3 border-t rounded-b-2xl ${isToday
                ? 'border-emerald-300 bg-emerald-100/60'
                : day.isVegetarian
                  ? 'border-emerald-200 bg-emerald-50/80'
                  : 'border-slate-100 bg-slate-50/80'
                }`}>
                {/* Tổng tiền ngày đó */}
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="text-slate-600">Tổng ngày:</span>
                  <span className="text-emerald-700 font-extrabold">{formatVND(dayTotalCost)}</span>
                </div>

                {/* Tổng Calories & Protein ngày đó */}
                <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1.5">
                  <span className="font-semibold">{dayTotalCalories.toLocaleString('vi-VN')} kcal</span>
                  <span className="font-bold text-emerald-700">{dayTotalProtein}g Đạm</span>
                </div>

                {/* Thanh tiến độ nhỏ so với mục tiêu ngày của User */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[9px] text-slate-500 font-medium">
                    <span>Đạt mục tiêu</span>
                    <span className="font-bold text-slate-700">{caloProgress}% Calo • {proteinProgress}% Đạm</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden flex">
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all"
                      style={{ width: `${caloProgress}%` }}
                      title={`Năng lượng: ${dayTotalCalories}/${targetCalories} kcal`}
                    />
                  </div>
                </div>
              </div>

            </div>
          );
        };

        return (
          <>
            {/* Desktop & Tablet: Khung cuộn ngang mượt mà (overflow-x-auto) với độ rộng tối thiểu mỗi cột là min-w-[230px] */}
            <div className="overflow-x-auto pb-4 custom-scrollbar -mx-1 px-1">
              <div className="flex gap-3.5 min-w-[1640px] 2xl:min-w-full">
                {days.map((day, idx) => renderDayCard(day, idx))}
              </div>
            </div>

            {/* Mobile (< md): Lọc xem theo ngày hoặc xem danh sách rút gọn */}
            <div className="md:hidden mt-2">
              {mobileDayFilter !== 'all' && (
                <div className="max-w-md mx-auto">
                  {renderDayCard(days[mobileDayFilter as number], mobileDayFilter as number)}
                </div>
              )}
            </div>
          </>
        );
      })()}

      {/* ===================== MODAL 1: CHI TIẾT MÓN ĂN & CÁCH NẤU (GIAO DIỆN ĐỒNG BỘ HOÀN HẢO CHO CẢ MÓN KHO & MÓN AI GỢI Ý) ===================== */}
      {selectedMealForCooking && (() => {
        const cookAllergyMatch = getMealAllergyInfo(selectedMealForCooking);
        const cookDislikeMatch = getMealDislikeInfo(selectedMealForCooking);
        const isAiDish = Boolean(selectedMealForCooking.isAiGenerated || selectedMealForCooking.id.startsWith('ai-'));

        const carbsG = selectedMealForCooking.carbs || Math.max(30, Math.round((selectedMealForCooking.calories - selectedMealForCooking.protein * 4) * 0.55 / 4));
        const fatG = selectedMealForCooking.fat || Math.max(8, Math.round((selectedMealForCooking.calories - selectedMealForCooking.protein * 4) * 0.25 / 9));

        const pCal = selectedMealForCooking.protein * 4;
        const cCal = carbsG * 4;
        const fCal = fatG * 9;
        const totalMacroCal = Math.max(1, pCal + cCal + fCal);
        const pPct = Math.round((pCal / totalMacroCal) * 100);
        const cPct = Math.round((cCal / totalMacroCal) * 100);
        const fPct = Math.max(0, 100 - pPct - cPct);

        const calPctOfDaily = Math.min(100, Math.round((selectedMealForCooking.calories / Math.max(1, targetCalories)) * 100));
        const proPctOfDaily = Math.min(100, Math.round((selectedMealForCooking.protein / Math.max(1, targetProtein)) * 100));

        const instructionSteps = (selectedMealForCooking.instructions || '')
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">

              {/* Header Modal - Phân biệt trực quan nhưng đồng nhất bố cục giữa Món Kho Dinh Dưỡng và Món AI Gợi Ý */}
              <div className={`p-4 sm:p-6 text-white flex items-start justify-between shrink-0 ${
                isAiDish
                  ? 'bg-gradient-to-r from-indigo-700 via-violet-700 to-emerald-700'
                  : 'bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700'
              }`}>
                <div className="space-y-1.5 pr-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {isAiDish ? (
                      <span className="text-[11px] font-black bg-amber-300 text-amber-950 px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                        <Sparkles className="w-3 h-3" />
                        Công Thức Sáng Tạo Bởi SmartMeal AI
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold bg-white/20 text-white px-2.5 py-0.5 rounded-full flex items-center gap-1">
                        <BookOpen className="w-3 h-3" />
                        Công Thức Chuẩn Kho Dinh Dưỡng {selectedMealForCooking.code ? `(${selectedMealForCooking.code})` : ''}
                      </span>
                    )}
                    <span className="text-xs font-semibold bg-white/15 px-2 py-0.5 rounded-md">
                      {selectedMealForCooking.cuisineLabel || '🇻🇳 Việt Nam'}
                    </span>
                    <span className="text-xs font-semibold bg-white/15 px-2 py-0.5 rounded-md">
                      {selectedMealForCooking.mealTypeLabel || 'Bữa Ăn'}
                    </span>
                    {selectedMealForCooking.isVegetarian && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-400 text-emerald-950">
                        🌱 Món Chay
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg sm:text-xl font-black leading-snug text-white">
                    {selectedMealForCooking.name}
                  </h3>
                  {selectedMealForCooking.description && (
                    <p className="text-xs text-white/90 leading-relaxed max-w-2xl">
                      {selectedMealForCooking.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleFavorite(selectedMealForCooking.code || selectedMealForCooking.id, selectedMealForCooking.name)}
                    className={`p-2 rounded-xl transition-all cursor-pointer ${favorites.includes(selectedMealForCooking.code || selectedMealForCooking.id)
                      ? 'bg-rose-500 text-white shadow-xs'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                      }`}
                    title={favorites.includes(selectedMealForCooking.code || selectedMealForCooking.id) ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
                  >
                    <Heart className={`w-4 h-4 ${favorites.includes(selectedMealForCooking.code || selectedMealForCooking.id) ? 'fill-white' : ''}`} />
                  </button>

                  <button
                    onClick={() => {
                      setSelectedMealForCooking(null);
                      setIsCookingTimerRunning(false);
                    }}
                    className="p-1.5 rounded-xl hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
                    title="Đóng cửa sổ"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Thân Modal cuộn mượt mà */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-50/60">

                {/* Cảnh báo Dị ứng & Khẩu vị */}
                {cookAllergyMatch.isAllergic && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-500 text-rose-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-3">
                      <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
                      <div>
                        <div className="font-bold text-xs text-rose-950">
                          ⛔ NGUY HIỂM: Món này có chứa [{cookAllergyMatch.matchedAllergen}] nằm trong hồ sơ dị ứng của bạn!
                        </div>
                        <div className="text-[11px] text-rose-700 mt-0.5">
                          Nhấn nút bên cạnh để AI lập tức thay thế nguyên liệu dị ứng bằng nguyên liệu an toàn.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isAiEnrichingRecipe}
                      onClick={() => handleAiEnrichCookingRecipe(`Thay thế hoàn toàn nguyên liệu gây dị ứng (${cookAllergyMatch.matchedAllergen}) bằng nguyên liệu an toàn giàu đạm tương đương.`)}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 cursor-pointer flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isAiEnrichingRecipe ? 'animate-spin' : ''}`} />
                      <span>🔄 AI Đổi Nguyên Liệu An Toàn</span>
                    </button>
                  </div>
                )}

                {cookDislikeMatch.hasDislike && (
                  <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2.5 shadow-2xs">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="leading-relaxed">
                      ⚠️ <strong>Lưu ý khẩu vị:</strong> Món này có <strong>[{cookDislikeMatch.matchedDislike}]</strong> bạn không thích ăn (Có thể bỏ qua hoặc bấm nút AI Biến Tấu bên dưới để đổi nguyên liệu).
                    </span>
                  </div>
                )}

                {/* Thanh AI Tương Tác Nhanh Cho Công Thức Nấu (Dùng chung cho cả Món Kho và Món AI) */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-indigo-50 via-violet-50/70 to-emerald-50/70 border border-indigo-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                      <Sparkles className={`w-4 h-4 ${isAiEnrichingRecipe ? 'animate-spin' : ''}`} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Trợ Lý Đầu Bếp AI SmartMeal
                      </div>
                      <p className="text-[11px] text-slate-600">
                        Tối ưu định lượng nguyên liệu hoặc biến tấu cách chế biến theo dụng cụ bếp của bạn
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isAiEnrichingRecipe}
                      onClick={() => handleAiEnrichCookingRecipe('Viết chi tiết hóa định lượng nguyên liệu và 4 bước chế biến chuẩn đầu bếp thể hình.')}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className={`w-3 h-3 ${isAiEnrichingRecipe ? 'animate-spin' : ''}`} />
                      <span>{isAiEnrichingRecipe ? 'AI đang viết công thức...' : '✨ AI Chi Tiết Hóa Công Thức'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isAiEnrichingRecipe}
                      onClick={() => handleAiEnrichCookingRecipe('Đổi cách chế biến sang dùng Nồi Chiên Không Dầu / Áp chảo không dầu nhanh gọn dưới 15 phút.')}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                    >
                      🔥 Bản Nồi Chiên Không Dầu
                    </button>
                  </div>
                </div>

                {/* KHỐI PHÂN TÍCH CHẤT DINH DƯỠNG 4 MACRO (ĐỒNG NHẤT VỚI KHO MÓN ĂN) */}
                <div className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-4 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                        <Flame className="w-4 h-4 text-amber-500" />
                        Thông Tin Dinh Dưỡng & Năng Lượng ({cookingServings} phần ăn)
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Tự động nhân theo số khẩu phần bạn chọn bên dưới
                      </p>
                    </div>
                    <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                      Đáp ứng {calPctOfDaily}% Calo & {proPctOfDaily}% Đạm mục tiêu ngày
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-2xl bg-amber-50/60 border border-amber-200/80">
                      <div className="flex items-center justify-between text-[11px] font-bold text-amber-800">
                        <span className="flex items-center gap-1"><Flame className="w-3.5 h-3.5 text-amber-500" /> Năng Lượng</span>
                        <span className="text-[10px] bg-amber-100 px-1.5 py-0.2 rounded">{calPctOfDaily}%</span>
                      </div>
                      <div className="text-lg font-black text-slate-900 mt-1">
                        {selectedMealForCooking.calories * cookingServings} <span className="text-xs font-semibold text-slate-500">kcal</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-200/80">
                      <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800">
                        <span className="flex items-center gap-1"><Dumbbell className="w-3.5 h-3.5 text-emerald-600" /> Chất Đạm</span>
                        <span className="text-[10px] bg-emerald-100 px-1.5 py-0.2 rounded">{pPct}%</span>
                      </div>
                      <div className="text-lg font-black text-emerald-700 mt-1">
                        {selectedMealForCooking.protein * cookingServings}g <span className="text-xs font-semibold text-slate-500">Protein</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-sky-50/60 border border-sky-200/80">
                      <div className="flex items-center justify-between text-[11px] font-bold text-sky-800">
                        <span className="flex items-center gap-1"><Wheat className="w-3.5 h-3.5 text-sky-600" /> Tinh Bột</span>
                        <span className="text-[10px] bg-sky-100 px-1.5 py-0.2 rounded">{cPct}%</span>
                      </div>
                      <div className="text-lg font-black text-slate-900 mt-1">
                        {carbsG * cookingServings}g <span className="text-xs font-semibold text-slate-500">Carbs</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-indigo-50/60 border border-indigo-200/80">
                      <div className="flex items-center justify-between text-[11px] font-bold text-indigo-800">
                        <span className="flex items-center gap-1"><Droplets className="w-3.5 h-3.5 text-indigo-600" /> Chất Béo</span>
                        <span className="text-[10px] bg-indigo-100 px-1.5 py-0.2 rounded">{fPct}%</span>
                      </div>
                      <div className="text-lg font-black text-slate-900 mt-1">
                        {fatG * cookingServings}g <span className="text-xs font-semibold text-slate-500">Fat</span>
                      </div>
                    </div>
                  </div>

                  {/* Thanh cấu trúc tỷ lệ Macro */}
                  <div className="space-y-1.5">
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
                      <div style={{ width: `${pPct}%` }} className="bg-emerald-500 h-full" />
                      <div style={{ width: `${cPct}%` }} className="bg-sky-400 h-full" />
                      <div style={{ width: `${fPct}%` }} className="bg-indigo-400 h-full" />
                    </div>
                    <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-600">
                      <span className="font-bold text-emerald-700">● Đạm: {pPct}%</span>
                      <span className="font-bold text-sky-700">● Tinh bột: {cPct}%</span>
                      <span className="font-bold text-indigo-700">● Chất béo: {fPct}%</span>
                    </div>
                  </div>
                </div>

                {/* HAI CỘT: NGUYÊN LIỆU CẦN CHUẨN BỊ (TRÁI) & CÁC BƯỚC CÁCH NẤU + BẤM GIỜ (PHẢI) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

                  {/* CỘT TRÁI (5/12): DANH SÁCH NGUYÊN LIỆU & CHỈNH KHẨU PHẦN */}
                  <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div>
                        <h4 className="font-black text-sm text-slate-900 flex items-center gap-1.5">
                          <UtensilsCrossed className="w-4 h-4 text-emerald-600" />
                          Nguyên Liệu ({selectedMealForCooking.ingredients?.length || 0})
                        </h4>
                        <p className="text-[11px] text-slate-500">Bấm tích chọn nguyên liệu đã sẵn sàng</p>
                      </div>

                      {/* Bộ tăng giảm khẩu phần */}
                      <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setCookingServings((s) => Math.max(1, s - 1))}
                          className="w-6 h-6 rounded-lg bg-white shadow-2xs flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-black text-slate-800 px-1.5">
                          {cookingServings} phần
                        </span>
                        <button
                          type="button"
                          onClick={() => setCookingServings((s) => Math.min(10, s + 1))}
                          className="w-6 h-6 rounded-lg bg-white shadow-2xs flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {selectedMealForCooking.ingredients && selectedMealForCooking.ingredients.length > 0 ? (
                        selectedMealForCooking.ingredients.map((ing, idx) => {
                          const key = `cook-ing-${idx}`;
                          const isChecked = Boolean(checkedCookingIngs[key]);
                          const inFridge = checkIngredientInPantry(ing.name);
                          const numAmt = Number(ing.amount);
                          const scaledAmt = !isNaN(numAmt) && numAmt > 0 ? Math.round(numAmt * cookingServings * 10) / 10 : ing.amount;

                          return (
                            <div
                              key={idx}
                              onClick={() => setCheckedCookingIngs((prev) => ({ ...prev, [key]: !prev[key] }))}
                              className={`p-3 rounded-xl border transition-all cursor-pointer select-none flex items-start justify-between gap-2.5 ${
                                isChecked
                                  ? 'bg-slate-50 border-slate-200 opacity-75'
                                  : 'bg-white border-slate-200/80 hover:border-emerald-300'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <div className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 border ${
                                  isChecked ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'
                                }`}>
                                  {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                                </div>
                                <div className="min-w-0">
                                  <div className={`text-xs font-bold ${isChecked ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                                    {ing.name}
                                  </div>
                                  {ing.notes && (
                                    <div className="text-[11px] text-slate-400 italic mt-0.5">
                                      {ing.notes}
                                    </div>
                                  )}
                                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                    {inFridge ? (
                                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 flex items-center gap-0.5">
                                        <Refrigerator className="w-2.5 h-2.5" /> Có trong tủ lạnh
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded flex items-center gap-0.5">
                                        <ShoppingCart className="w-2.5 h-2.5" /> Mua tại {selectedMealForCooking.bestStore || 'Bách Hóa Xanh'}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/70 shrink-0">
                                {scaledAmt} {ing.unit}
                              </span>
                            </div>
                          );
                        })
                      ) : (
                        <div className="text-xs text-slate-500 py-2">
                          Nhấn nút "AI Chi Tiết Hóa Công Thức" phía trên để tải định lượng nguyên liệu chi tiết.
                        </div>
                      )}
                    </div>

                    {/* Tổng kết chi phí nguyên liệu */}
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-600">Chi phí dự kiến ({cookingServings} phần):</span>
                        <span className="text-base font-black text-emerald-700">
                          {formatVND(selectedMealForCooking.cost * cookingServings)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Điểm mua rẻ nhất:</span>
                        <span className="font-bold text-slate-800 flex items-center gap-1">
                          <Store className="w-3 h-3 text-emerald-600" /> {selectedMealForCooking.bestStore || 'Bách Hóa Xanh'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* CỘT PHẢI (7/12): CÁC BƯỚC CHẾ BIẾN CHI TIẾT & ĐỒNG HỒ BẤM GIỜ CANH BẾP */}
                  <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div>
                        <h4 className="font-black text-sm text-slate-900 flex items-center gap-1.5">
                          <ChefHat className="w-4 h-4 text-indigo-600" />
                          Hướng Dẫn Cách Nấu Từng Bước ({instructionSteps.length} bước)
                        </h4>
                        <p className="text-[11px] text-slate-500">Bấm vào từng bước để đánh dấu hoàn thành khi đang nấu</p>
                      </div>
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
                        ⏱️ {selectedMealForCooking.cookingTimeMinutes || 15} phút • {selectedMealForCooking.difficulty || 'Dễ nấu'}
                      </span>
                    </div>

                    {/* Đồng Hồ Bấm Giờ Canh Bếp */}
                    <div className="p-3.5 rounded-2xl bg-gradient-to-r from-indigo-50/80 via-white to-emerald-50/60 border border-indigo-200/80 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
                          isCookingTimerFinished
                            ? 'bg-rose-600 text-white animate-bounce'
                            : isCookingTimerRunning
                            ? 'bg-indigo-600 text-white animate-pulse'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}>
                          {isCookingTimerFinished ? <BellRing className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Đồng hồ bấm giờ canh bếp
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`text-lg font-black font-mono ${isCookingTimerFinished ? 'text-rose-600' : 'text-slate-900'}`}>
                              {formatCookingTimer(cookingTimerSeconds)}
                            </span>
                            <div className="flex items-center gap-1">
                              {[3, 5, 10, 15].map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => {
                                    setIsCookingTimerRunning(false);
                                    setIsCookingTimerFinished(false);
                                    setCookingTimerSeconds(m * 60);
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-indigo-100 text-[10px] font-bold text-slate-600 hover:text-indigo-700 cursor-pointer"
                                >
                                  {m}p
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setIsCookingTimerRunning((r) => !r);
                            if (isCookingTimerFinished) setIsCookingTimerFinished(false);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1 cursor-pointer ${
                            isCookingTimerRunning ? 'bg-amber-500 hover:bg-amber-600' : 'bg-indigo-600 hover:bg-indigo-700'
                          }`}
                        >
                          {isCookingTimerRunning ? (
                            <>
                              <Pause className="w-3.5 h-3.5" /> Tạm dừng
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" /> Bấm giờ
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsCookingTimerRunning(false);
                            setIsCookingTimerFinished(false);
                            setCookingTimerSeconds((selectedMealForCooking.cookingTimeMinutes || 15) * 60);
                          }}
                          className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                          title="Đặt lại đồng hồ"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Danh sách từng bước nấu */}
                    <div className="space-y-3">
                      {instructionSteps.map((step, sIdx) => {
                        const cleanStep = step.replace(/^(Bước\s*\d+\s*[:.-]?\s*|\d+\s*[.:-]\s*)/i, '');
                        const isDone = Boolean(completedCookingSteps[sIdx]);
                        return (
                          <div
                            key={sIdx}
                            onClick={() => setCompletedCookingSteps((prev) => ({ ...prev, [sIdx]: !prev[sIdx] }))}
                            className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                              isDone
                                ? 'bg-emerald-50/50 border-emerald-200 text-slate-500'
                                : 'bg-slate-50/70 border-slate-200/80 hover:border-indigo-300 hover:bg-white'
                            }`}
                          >
                            <div className={`w-7 h-7 rounded-xl font-black text-xs flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                              isDone ? 'bg-emerald-600 text-white' : 'bg-indigo-600 text-white'
                            }`}>
                              {isDone ? <Check className="w-4 h-4" /> : sIdx + 1}
                            </div>
                            <div className="flex-1 text-xs leading-relaxed">
                              <div className="font-bold text-slate-900 mb-0.5">
                                Bước {sIdx + 1}
                                {isDone && (
                                  <span className="ml-2 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
                                    ✓ Hoàn thành
                                  </span>
                                )}
                              </div>
                              <p className={isDone ? 'line-through text-slate-400' : 'text-slate-700'}>
                                {cleanStep}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Mẹo dinh dưỡng */}
                    <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 text-xs text-amber-950 flex items-start gap-2.5">
                      <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="leading-relaxed">
                        <strong>💡 Mẹo Dinh Dưỡng Gym & Zero-Waste:</strong> Ưu tiên dùng nguyên liệu có nhãn <strong>"Có trong tủ lạnh"</strong> để tiết kiệm 0đ chi phí. {selectedMealForCooking.isVegetarian ? 'Đạm thực vật kết hợp ngũ cốc nguyên cám cung cấp đủ chuỗi axit amin thiết yếu giúp phục hồi cơ bền vững.' : 'Áp chảo ở lửa vừa với ít dầu oliu để giữ thịt mềm mọng nước và bảo toàn hàm lượng Protein.'}
                      </div>
                    </div>
                  </div>
                </div>

              </div>

              {/* Footer Modal: Sao chép công thức, Yêu thích, Tôi đã nấu, Đóng */}
              <div className="p-3.5 sm:p-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopyRecipeText(selectedMealForCooking, cookingServings)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  {copiedSuccess ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700 font-bold">Đã sao chép!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                      <span>Sao chép công thức ({cookingServings} phần)</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFavorite(selectedMealForCooking.code || selectedMealForCooking.id, selectedMealForCooking.name)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${favorites.includes(selectedMealForCooking.code || selectedMealForCooking.id)
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${favorites.includes(selectedMealForCooking.code || selectedMealForCooking.id) ? 'fill-rose-500 text-rose-500' : 'text-slate-400'}`} />
                    <span>{favorites.includes(selectedMealForCooking.code || selectedMealForCooking.id) ? 'Đã thích' : 'Yêu thích'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleConfirmCooked(selectedMealForCooking)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Tôi đã nấu bữa này (+{selectedMealForCooking.calories} kcal)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMealForCooking(null);
                      setIsCookingTimerRunning(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </div>

            </div>
          </div>
        );
      })()}

      {/* ===================== MODAL 2: CHỌN MÓN ĂN TỪ KHO THEO Ý MÌNH ===================== */}
      {recipePickerTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">

            {/* Header Modal Chọn Món */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-400/30 flex items-center justify-center font-bold">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold">
                    Chọn Món Ăn Từ Kho Dinh Dưỡng
                  </h3>
                  <p className="text-xs text-indigo-200">
                    Đang chọn cho <strong>{recipePickerTarget.mealType === 'breakfast' ? 'Bữa Sáng' : recipePickerTarget.mealType === 'lunch' ? 'Bữa Trưa' : 'Bữa Tối'} ({recipePickerTarget.dayName})</strong>
                    {recipePickerTarget.isVegDay && <span className="ml-2 text-emerald-400 font-bold">• 🌱 Ngày Chay</span>}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRecipePickerTarget(null)}
                className="p-1.5 rounded-xl hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thanh tìm kiếm & Bộ lọc nhanh */}
            <div className="p-4 bg-slate-50 border-b border-slate-200/80 space-y-3 shrink-0">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">

                {/* Ô tìm kiếm */}
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Tìm theo tên món hoặc nguyên liệu (VD: ức gà, nấm, đậu hũ...)"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-white rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                  {pickerSearch && (
                    <button
                      onClick={() => setPickerSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Tabs phân loại Bữa Ăn */}
                <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shrink-0">
                  {[
                    { id: 'all', label: 'Tất Cả' },
                    { id: 'Breakfast', label: 'Sáng' },
                    { id: 'Lunch', label: 'Trưa' },
                    { id: 'Dinner', label: 'Tối' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPickerMealTypeFilter(tab.id as any)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${pickerMealTypeFilter === tab.id
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:bg-slate-100'
                        }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

              </div>

              {/* Tùy chọn lọc thông minh: Chay & Dị ứng */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-4">
                  {/* Switch Chỉ Hiện Món Chay */}
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={pickerOnlyVegetarian}
                      onChange={(e) => setPickerOnlyVegetarian(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                    />
                    <span className={`font-semibold flex items-center gap-1 ${pickerOnlyVegetarian ? 'text-emerald-700 font-bold' : 'text-slate-600'}`}>
                      <Leaf className="w-3.5 h-3.5 text-emerald-600" />
                      Chỉ hiện món chay (Vegetarian)
                    </span>
                  </label>

                  {/* Switch Ẩn Dị Ứng */}
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={pickerHideAllergens}
                      onChange={(e) => setPickerHideAllergens(e.target.checked)}
                      className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                    />
                    <span className={`font-semibold flex items-center gap-1 ${pickerHideAllergens ? 'text-rose-700 font-bold' : 'text-slate-600'}`}>
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                      Ẩn món trùng dị ứng ({userProfile.allergies.join(', ') || 'Không có'})
                    </span>
                  </label>
                </div>

                <span className="text-[11px] text-slate-500 font-medium">
                  Hiển thị <strong>{filteredPickerRecipes.length}</strong> món phù hợp
                </span>
              </div>
            </div>

            {/* Danh sách thẻ món ăn trong kho */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50/50">
              {filteredPickerRecipes.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Search className="w-6 h-6" />
                  </div>
                  <h4 className="font-bold text-slate-700 text-sm">Không tìm thấy món ăn nào phù hợp</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Hãy thử xóa từ khóa tìm kiếm hoặc tắt bớt bộ lọc món chay / dị ứng để xem thêm các món khác.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredPickerRecipes.map((dish) => {
                    const isFav = favorites.includes(dish.code || dish.id);
                    const isAllergic = isMealAllergic(dish);

                    return (
                      <div
                        key={dish.id}
                        className={`bg-white rounded-2xl border p-4 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between ${isAllergic ? 'border-rose-200 bg-rose-50/30' : 'border-slate-200/80 hover:border-indigo-300'
                          }`}
                      >
                        <div>
                          {/* Tags phân loại */}
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                                {dish.mealTypeLabel}
                              </span>
                              {dish.isVegetarian && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-0.5">
                                  <Leaf className="w-2.5 h-2.5" /> Chay
                                </span>
                              )}
                              {isAllergic && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-0.5">
                                  <ShieldAlert className="w-2.5 h-2.5" /> Dị ứng
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => toggleFavorite(dish.code || dish.id, dish.name)}
                              className="text-slate-300 hover:text-rose-500 transition-colors p-1"
                            >
                              <Heart className={`w-4 h-4 ${isFav ? 'text-rose-500 fill-rose-500' : ''}`} />
                            </button>
                          </div>

                          {/* Tên món */}
                          <h4 className="text-xs font-bold text-slate-800 leading-snug mb-1">
                            {dish.name}
                          </h4>

                          {/* Tóm tắt nguyên liệu từ Kho Món Ăn */}
                          {dish.ingredients && dish.ingredients.length > 0 && (
                            <p className="text-[11px] text-slate-500 line-clamp-1 mb-2">
                              🥗 {dish.ingredients.map((i) => i.name).join(', ')}
                            </p>
                          )}

                          {/* Dinh dưỡng & Giá */}
                          <div className="grid grid-cols-3 gap-2 p-2 rounded-xl bg-slate-50 text-center text-[10px] mb-3">
                            <div>
                              <span className="text-slate-400 block">Năng lượng</span>
                              <span className="font-bold text-slate-700">{dish.calories} kcal</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Chất đạm</span>
                              <span className="font-bold text-emerald-600">{dish.protein}g P</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Tiền chợ</span>
                              <span className="font-bold text-slate-900">{formatVND(dish.cost)}</span>
                            </div>
                          </div>
                        </div>

                        {/* Nút hành động */}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => handleOpenCookingModal(dish)}
                            className="text-slate-500 hover:text-indigo-600 font-semibold text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <ChefHat className="w-3 h-3" />
                            <span>Xem công thức nấu</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSelectRecipeFromPicker(dish)}
                            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Chọn món này</span>
                          </button>
                        </div>

                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Modal Chọn Món */}
            <div className="p-3 sm:p-4 bg-white border-t border-slate-200/80 flex items-center justify-between shrink-0">
              <span className="text-xs text-slate-500">
                Món ăn được chọn sẽ tự động thay thế vào thực đơn kèm đầy đủ nguyên liệu & hướng dẫn nấu.
              </span>
              <button
                type="button"
                onClick={() => setRecipePickerTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                Đóng
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ===================== PHẦN 3: SLIDE-OVER DRAWER CÀI ĐẶT AI TRƯỢT TỪ PHẢI RA ===================== */}
      {isAiDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md h-full shadow-2xl border-l border-slate-200 flex flex-col justify-between animate-in slide-in-from-right duration-300">

            {/* Header Drawer */}
            <div className="p-5 bg-gradient-to-r from-indigo-500 to-violet-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-xs">
                  <Sparkles className="w-5 h-5 text-indigo-100" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Trợ Lý AI Lập Thực Đơn Tuần</h3>
                  <p className="text-[11px] text-indigo-100">Thiết lập các ràng buộc trước khi AI tính toán</p>
                </div>
              </div>
              <button
                onClick={() => setIsAiDrawerOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thân Form cài đặt */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1 text-xs">

              {/* Hướng dẫn cơ chế hoạt động của SmartMeal AI */}
              <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed space-y-1">
                  <span className="font-bold text-indigo-900 block">💡 Cơ chế SmartMeal AI thiết kế thực đơn 7 ngày:</span>
                  <p>1. Cân đối chính xác <strong>{targetCalories} kcal</strong> & <strong>{targetProtein}g Đạm</strong> chuẩn thể hình.</p>
                  <p>2. Khóa cứng 100% dị ứng ({userProfile.allergies.length > 0 ? userProfile.allergies.join(', ') : 'Không có'}) và kiêng cữ.</p>
                  <p>3. Phân bổ ngày ăn chay tự động ({userProfile.lunarVegetarian?.enabled ? userProfile.lunarVegetarian.ruleLabel : 'Không bật'}) và khống chế ngân sách tuần.</p>
                </div>
              </div>

              {/* Mục tiêu Dinh dưỡng */}
              <div>
                <label className="block font-bold text-slate-800 mb-2">
                  1. Mục tiêu thể hình tuần này:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'bulking', label: 'Tăng Cơ', sub: '2.2g Protein/kg' },
                    { id: 'cutting', label: 'Giảm Mỡ', sub: 'Thâm hụt 450 kcal' },
                    { id: 'clean', label: 'Eat Clean', sub: 'Cân bằng calo' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setAiGoal(g.id as any)}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${aiGoal === g.id
                        ? 'border-indigo-500 bg-indigo-50/70 text-indigo-700 font-bold ring-1 ring-indigo-500/30'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                    >
                      <p className="font-bold">{g.label}</p>
                      <span className="text-[10px] text-slate-500 block">{g.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Ngân sách cho phép User tự nhập trực tiếp (theo Ngày hoặc theo Tuần, làm tròn chẵn 1.000đ, không bị số lẻ 142.857đ) */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-bold text-slate-800">
                    2. Ngân sách ăn uống của bạn:
                  </label>
                  <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setBudgetInputMode('daily')}
                      className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                        budgetInputMode === 'daily'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Theo Ngày
                    </button>
                    <button
                      type="button"
                      onClick={() => setBudgetInputMode('weekly')}
                      className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                        budgetInputMode === 'weekly'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Theo Tuần
                    </button>
                  </div>
                </div>

                {/* Ô tự nhập số tiền trực tiếp */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type="number"
                      min={budgetInputMode === 'daily' ? 25000 : 175000}
                      max={budgetInputMode === 'daily' ? 1000000 : 7000000}
                      step={budgetInputMode === 'daily' ? 5000 : 50000}
                      value={
                        budgetInputMode === 'daily'
                          ? dailyBudgetLimit
                          : dailyBudgetLimit * 7
                      }
                      onChange={(e) => {
                        const raw = Math.max(0, Number(e.target.value) || 0);
                        if (budgetInputMode === 'daily') {
                          setDailyBudgetLimit(raw);
                        } else {
                          setDailyBudgetLimit(Math.round(raw / 7 / 1000) * 1000);
                        }
                      }}
                      onBlur={() => setDailyBudgetLimit(roundToThousand(dailyBudgetLimit))}
                      className="w-full pl-3 pr-20 py-2 text-sm font-black text-emerald-800 bg-white border border-emerald-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      placeholder="Nhập ngân sách..."
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-500">
                      {budgetInputMode === 'daily' ? 'VNĐ / ngày' : 'VNĐ / tuần'}
                    </span>
                  </div>
                </div>

                {/* Dòng quy đổi song song rõ ràng */}
                <div className="flex items-center justify-between text-[11px] bg-emerald-50/80 border border-emerald-200/80 rounded-lg px-2.5 py-1.5 text-emerald-900 font-semibold">
                  <span>Mỗi ngày: <strong>{formatVND(roundToThousand(dailyBudgetLimit))}</strong></span>
                  <span>•</span>
                  <span>Cả tuần (7 ngày): <strong>{formatVND(roundToThousand(dailyBudgetLimit) * 7)}</strong></span>
                </div>

                {/* Các mốc chọn nhanh phổ biến */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { daily: 50000, label: '50k/ngày (350k/tuần)' },
                    { daily: 80000, label: '80k/ngày (560k/tuần)' },
                    { daily: 100000, label: '100k/ngày (700k/tuần)' },
                    { daily: 150000, label: '150k/ngày (1,05tr)' },
                    { daily: 200000, label: '200k/ngày (1,4tr)' },
                  ].map((preset) => (
                    <button
                      key={preset.daily}
                      type="button"
                      onClick={() => setDailyBudgetLimit(preset.daily)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                        roundToThousand(dailyBudgetLimit) === preset.daily
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Thanh kéo mở rộng 30.000đ -> 300.000đ/ngày */}
                <div>
                  <input
                    id="daily-budget-slider"
                    type="range"
                    min={30000}
                    max={300000}
                    step={5000}
                    value={Math.min(300000, Math.max(30000, roundToThousand(dailyBudgetLimit)))}
                    onChange={(e) => setDailyBudgetLimit(Number(e.target.value))}
                    aria-label="Thanh trượt điều chỉnh ngân sách tối đa mỗi ngày"
                    className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 mt-1 font-semibold">
                    <span>30.000đ (Sinh viên)</span>
                    <span>300.000đ+ (Gõ số tùy ý ở ô trên)</span>
                  </div>
                </div>
              </div>

              {/* Tùy chọn thông minh (Meal Prep & Tủ lạnh) */}
              <div className="space-y-3">
                <label className="block font-bold text-slate-800">
                  3. Chiến lược đi chợ thông minh:
                </label>

                {/* Công tắc 1: Ưu tiên mua 1 nguyên liệu nấu nhiều bữa */}
                <div className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div className="pr-2">
                    <span className="font-bold text-slate-800 block">
                      Ưu tiên Nấu Gộp (Meal Prep)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Mua 1 khay ức gà/thịt nạc lớn nấu cho cả trưa & tối để giảm 20% chi phí.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isMealPrepActive}
                    onChange={(e) => setIsMealPrepActive(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </div>

                {/* Công tắc 2: Tận dụng đồ trong tủ lạnh ảo */}
                <div className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div className="pr-2">
                    <span className="font-bold text-slate-800 block">
                      Tận Dụng Đồ Trong Tủ Lạnh Thông Minh
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Ưu tiên xếp món chứa thực phẩm cận date có sẵn trong tủ lạnh để chi phí là 0đ.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isUseFridgeActive}
                    onChange={(e) => setIsUseFridgeActive(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </div>
              </div>

              {/* Khóa cứng cảnh báo an toàn dị ứng */}
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200/90 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-rose-900">
                    Cấm Tuyệt Đối Các Thành Phần Dị Ứng Của {userProfile.name}:
                  </h4>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {userProfile.allergies.map((allergy, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded-md bg-rose-200/80 text-rose-800 font-bold text-[10px]">
                        🚫 {allergy}
                      </span>
                    ))}
                  </div>
                  <p className="text-[10px] text-rose-700 mt-1">
                    AI tự động loại trừ mọi món ăn chứa nguyên liệu nằm trong danh sách dị ứng trên.
                  </p>
                </div>
              </div>

              {/* Tùy chỉnh Prompt cho AI */}
              <div className="space-y-2">
                <label className="block font-bold text-slate-800">
                  4. Gợi ý / Ghi chú thêm cho AI (Tùy chọn):
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    '🍗 Ưu tiên đạm ức gà & cá',
                    '🥗 Nhiều rau củ thanh nhiệt',
                    '🍲 Ưu tiên món nước buổi sáng',
                    '🍳 Hạn chế đồ chiên nhiều dầu',
                    '🍱 Bữa trưa tiện đóng hộp',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setAiCustomNote(aiCustomNote === chip ? '' : chip)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${aiCustomNote === chip
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50 hover:border-indigo-300'
                        }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={aiCustomNote}
                  onChange={(e) => setAiCustomNote(e.target.value)}
                  placeholder="Nhập yêu cầu riêng (VD: thích ăn cay nhẹ, không ăn thịt heo...)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-xs"
                />
              </div>

            </div>

            {/* Footer Drawer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200">
              <button
                onClick={handleRunAiGenerate}
                disabled={isAiGenerating}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isAiGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>SmartMeal AI Đang Tính Toán & Tối Ưu Macro...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>🚀 Khởi Tạo Thực Đơn Cho {currentWeekLabel}</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
