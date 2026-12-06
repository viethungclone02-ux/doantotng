import React, { useState } from 'react';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import { 
  Wallet, 
  Flame, 
  Dumbbell, 
  Leaf, 
  AlertTriangle, 
  Sparkles, 
  CheckCircle2, 
  Circle, 
  BookOpen, 
  Clock, 
  Coins, 
  ChevronRight, 
  Check, 
  X, 
  Utensils, 
  ShieldAlert, 
  ArrowUpRight, 
  Info, 
  CalendarDays,
  TrendingDown
} from 'lucide-react';
import { 
  ComposedChart, 
  Bar, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  CartesianGrid, 
  Legend,
  ReferenceLine
} from 'recharts';
import { useRealtimeClock } from '../../hooks/useRealtimeClock';
import { aiService } from '../../services/aiService';
import { mealPlanService } from '../../services/mealPlanService';
import { budgetService } from '../../services/budgetService';
import { userService } from '../../services/userService';

interface MealItem {
  id: string;
  type: 'sang' | 'trua' | 'toi';
  typeLabel: string;
  name: string;
  cost: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  cookTime: string;
  isCooked: boolean;
  ingredients: { name: string; amount: string; price: number }[];
  steps: string[];
}

export const BentoDashboard: React.FC = () => {
  const { userProfile, budget, pantrySummary, todayNutrition, markMealCooked, unmarkMealCooked, formatVND, currentUser } = useApp();

  // Lấy ngày giờ thực tế
  const { solarDateStr, lunar, rawDate } = useRealtimeClock();

  const [meals, setMeals] = useState<MealItem[]>([]);

  // Modal states
  const [selectedRecipe, setSelectedRecipe] = useState<MealItem | null>(null);
  const [isOpenFridgeAiModal, setIsOpenFridgeAiModal] = useState<boolean>(false);
  const [isBentoGenerating, setIsBentoGenerating] = useState<boolean>(false);
  const [aiBentoRecipe, setAiBentoRecipe] = useState<string | null>(null);
  const [customWastePrompt, setCustomWastePrompt] = useState<string>('');
  const [customIngredients, setCustomIngredients] = useState<string[]>([]);
  const [newIngredientInput, setNewIngredientInput] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isLiveDb, setIsLiveDb] = useState<boolean>(false);

  // Tải dữ liệu thực tế: Ưu tiên đồng bộ 100% với Thực Đơn Dinh Dưỡng tuần hiện tại (current_meal_plan)
  React.useEffect(() => {
    const loadBentoFromDb = async () => {
      try {
        // 1. Kiểm tra thực đơn tuần hiện tại đã được đồng bộ từ Thực Đơn Dinh Dưỡng (MealPlanner)
        const mealPlanStorageKey = getUserStorageKey(currentUser?.userId, 'current_meal_plan');
        const savedPlanStr = localStorage.getItem(mealPlanStorageKey);
        if (savedPlanStr) {
          const savedPlan = JSON.parse(savedPlanStr);
          if (Array.isArray(savedPlan) && savedPlan.length === 7) {
            const dayIdx = rawDate.getDay() === 0 ? 6 : rawDate.getDay() - 1;
            const todayPlan = savedPlan[dayIdx];
            if (todayPlan && todayPlan.breakfast && todayPlan.lunch && todayPlan.dinner) {
              const mapSlot = (
                slot: any,
                type: 'sang' | 'trua' | 'toi',
                typeLabel: string,
                defaultTime: string
              ): MealItem => {
                const mealId = String(slot.id || `${type}-today`);
                const isCooked =
                  Boolean(slot.isCooked) ||
                  todayNutrition.cookedMealIds.includes(mealId);
                const rawSteps: string[] = Array.isArray(slot.steps) && slot.steps.length > 0
                  ? slot.steps
                  : typeof slot.instructions === 'string' && slot.instructions.trim()
                    ? slot.instructions.split('\n').map((s: string) => s.trim()).filter(Boolean)
                    : ['Sơ chế và chế biến theo công thức dinh dưỡng chuẩn của SmartMeal VN.'];
                const rawIngredients = Array.isArray(slot.ingredients) && slot.ingredients.length > 0
                  ? slot.ingredients.map((ing: any) => ({
                      name: ing.name || ing.IngredientName || 'Nguyên liệu',
                      amount: ing.amount ? `${ing.amount} ${ing.unit || ''}`.trim() : '1 phần',
                      price: Number(ing.price || 0),
                    }))
                  : [{ name: 'Nguyên liệu chuẩn bị theo thực đơn', amount: '1 phần', price: Number(slot.cost || 0) }];

                return {
                  id: mealId,
                  type,
                  typeLabel,
                  name: slot.name,
                  cost: Number(slot.cost || 0),
                  calories: Number(slot.calories || 0),
                  protein: Number(slot.protein || 0),
                  carbs: Number(slot.carbs || 45),
                  fat: Number(slot.fat || 12),
                  cookTime: slot.cookingTimeMinutes ? `${slot.cookingTimeMinutes} phút` : defaultTime,
                  isCooked,
                  ingredients: rawIngredients,
                  steps: rawSteps,
                };
              };

              setMeals([
                mapSlot(todayPlan.breakfast, 'sang', 'Bữa Sáng', '10-15 phút'),
                mapSlot(todayPlan.lunch, 'trua', 'Bữa Trưa', '20-25 phút'),
                mapSlot(todayPlan.dinner, 'toi', 'Bữa Tối', '15-20 phút'),
              ]);
              setIsLiveDb(true);
              return;
            }
          }
        }
      } catch {}

      try {
        const [planRes, budgetRes] = await Promise.allSettled([
          mealPlanService.getWeeklyPlan(),
          budgetService.getSummary(),
        ]);

        if (planRes.status === 'fulfilled' && planRes.value?.success && planRes.value?.data?.items?.length > 0) {
          const items = planRes.value.data.items;
          const currentDayOfWeek = rawDate.getDay() === 0 ? 1 : rawDate.getDay() + 1; // 1: CN, 2: T2, ..., 7: T7
          let todayItems = items.filter((it: any) => it.DayOfWeek === currentDayOfWeek);
          if (todayItems.length === 0) {
            todayItems = items.slice(0, 3); // Lấy 3 bữa mẫu từ SQL Server
          }

          if (todayItems.length > 0) {
            const mappedMeals: MealItem[] = todayItems.map((it: any) => {
              const sessionMap: Record<string, { type: 'sang' | 'trua' | 'toi'; label: string }> = {
                Breakfast: { type: 'sang', label: 'Bữa Sáng' },
                Lunch: { type: 'trua', label: 'Bữa Trưa' },
                Dinner: { type: 'toi', label: 'Bữa Tối' },
              };
              const sInfo = sessionMap[it.MealSession] || { type: 'trua', label: 'Bữa Trưa' };
              const mealId = `db-meal-${it.PlanItemId}`;
              const isCooked = Boolean(it.IsCookedAndEaten) || 
                               todayNutrition.cookedMealIds.includes(mealId) || 
                               todayNutrition.cookedMealIds.includes(String(it.PlanItemId));
              return {
                id: mealId,
                type: sInfo.type,
                typeLabel: sInfo.label,
                name: it.RecipeName,
                cost: Number(it.EstimatedCostVND || 32000),
                calories: Number(it.TotalCalories || 500),
                protein: Number(it.TotalProteinG || 40),
                carbs: 60,
                fat: 12,
                cookTime: '15-20 phút',
                isCooked,
                ingredients: [
                  { name: 'Nguyên liệu chuẩn bị theo công thức', amount: 'Đủ 1 phần', price: Number(it.EstimatedCostVND || 32000) },
                ],
                steps: [
                  'Sơ chế nguyên liệu sạch sẽ.',
                  'Chế biến theo công thức dinh dưỡng chuẩn Gym của SmartMeal.',
                  'Dùng nóng ngay sau khi hoàn thành.',
                ],
              };
            });
            setMeals(mappedMeals);
            setIsLiveDb(true);
            return;
          }
        }

        // Kế hoạch thực đơn dự phòng đọc từ localStorage hoặc sinh tự động theo Lịch Âm & Thể chất User
        const isVegToday = Boolean(lunar.isVegetarianDay || (userProfile.lunarVegetarian?.enabled && (lunar.day === 1 || lunar.day === 15)));
        let fallbackMeals: MealItem[] = [];

        try {
          const mealPlanStorageKey = getUserStorageKey(currentUser?.userId, 'current_meal_plan');
          const savedPlanStr = localStorage.getItem(mealPlanStorageKey);
          if (savedPlanStr) {
            const savedPlan = JSON.parse(savedPlanStr);
            if (Array.isArray(savedPlan) && savedPlan.length === 7) {
              const dayIdx = rawDate.getDay() === 0 ? 6 : rawDate.getDay() - 1;
              const todayPlan = savedPlan[dayIdx];
              if (todayPlan) {
                fallbackMeals = [
                  {
                    id: todayPlan.breakfast.id || 'b-today',
                    type: 'sang',
                    typeLabel: 'Bữa Sáng',
                    name: todayPlan.breakfast.name,
                    cost: todayPlan.breakfast.cost,
                    calories: todayPlan.breakfast.calories,
                    protein: todayPlan.breakfast.protein,
                    carbs: 45,
                    fat: 10,
                    cookTime: '10-15 phút',
                    isCooked: todayNutrition.cookedMealIds.includes(todayPlan.breakfast.id),
                    ingredients: [{ name: 'Nguyên liệu chuẩn bị theo thực đơn', amount: '1 phần', price: todayPlan.breakfast.cost }],
                    steps: ['Sơ chế và chế biến theo công thức dinh dưỡng chuẩn Gym.'],
                  },
                  {
                    id: todayPlan.lunch.id || 'l-today',
                    type: 'trua',
                    typeLabel: 'Bữa Trưa',
                    name: todayPlan.lunch.name,
                    cost: todayPlan.lunch.cost,
                    calories: todayPlan.lunch.calories,
                    protein: todayPlan.lunch.protein,
                    carbs: 65,
                    fat: 14,
                    cookTime: '20-25 phút',
                    isCooked: todayNutrition.cookedMealIds.includes(todayPlan.lunch.id),
                    ingredients: [{ name: 'Nguyên liệu chuẩn bị theo thực đơn', amount: '1 phần', price: todayPlan.lunch.cost }],
                    steps: ['Chế biến thơm ngon, kiểm soát gia vị và dầu mỡ.'],
                  },
                  {
                    id: todayPlan.dinner.id || 'd-today',
                    type: 'toi',
                    typeLabel: 'Bữa Tối',
                    name: todayPlan.dinner.name,
                    cost: todayPlan.dinner.cost,
                    calories: todayPlan.dinner.calories,
                    protein: todayPlan.dinner.protein,
                    carbs: 50,
                    fat: 12,
                    cookTime: '15-20 phút',
                    isCooked: todayNutrition.cookedMealIds.includes(todayPlan.dinner.id),
                    ingredients: [{ name: 'Nguyên liệu chuẩn bị theo thực đơn', amount: '1 phần', price: todayPlan.dinner.cost }],
                    steps: ['Nấu nhanh nhẹ bụng, dễ tiêu hóa cho buổi tối.'],
                  },
                ];
              }
            }
          }
        } catch {}

        if (fallbackMeals.length === 0) {
          fallbackMeals = isVegToday ? [
            {
              id: 'm-veg-breakfast',
              type: 'sang',
              typeLabel: 'Bữa Sáng (Ăn Chay)',
              name: 'Phở chay nấm đùi gà & Tàu hũ ky giòn rụm',
              cost: 22000,
              calories: 410,
              protein: 26,
              carbs: 55,
              fat: 9,
              cookTime: '15 phút',
              isCooked: todayNutrition.cookedMealIds.includes('m-veg-breakfast'),
              ingredients: [{ name: 'Bánh phở gạo lứt & Nấm đùi gà', amount: '1 phần', price: 22000 }],
              steps: ['Nấu nước dùng rau củ quả ngọt thanh.', 'Trụng phở, xếp nấm đùi gà xào thơm và tàu hũ ky chiên giòn.'],
            },
            {
              id: 'm-veg-lunch',
              type: 'trua',
              typeLabel: 'Bữa Trưa (Ăn Chay)',
              name: 'Cơm gạo lứt Đậu hũ non sốt nấm đông cô & Canh rong biển hạt sen',
              cost: 28000,
              calories: 520,
              protein: 36,
              carbs: 68,
              fat: 12,
              cookTime: '20 phút',
              isCooked: todayNutrition.cookedMealIds.includes('m-veg-lunch'),
              ingredients: [{ name: 'Đậu hũ non hữu cơ & Nấm đông cô', amount: '1 phần', price: 28000 }],
              steps: ['Sốt nấm đông cô với dầu hào chay và tương đen.', 'Dùng nóng với cơm gạo lứt và canh rong biển thanh mát.'],
            },
            {
              id: 'm-veg-dinner',
              type: 'toi',
              typeLabel: 'Bữa Tối (Ăn Chay)',
              name: 'Đậu hũ áp chảo sả ớt & Canh chua chay nấm rơm bắp ngọt',
              cost: 25000,
              calories: 450,
              protein: 30,
              carbs: 52,
              fat: 11,
              cookTime: '15 phút',
              isCooked: todayNutrition.cookedMealIds.includes('m-veg-dinner'),
              ingredients: [{ name: 'Đậu hũ trắng, nấm rơm, bắp ngọt, cà chua', amount: '1 phần', price: 25000 }],
              steps: ['Áp chảo đậu hũ vàng đều 2 mặt với sả băm ớt tươi.', 'Nấu canh chua nấm thanh nhiệt giải độc cơ thể.'],
            },
          ] : [
            {
              id: 'm-norm-breakfast',
              type: 'sang',
              typeLabel: 'Bữa Sáng',
              name: 'Bánh mì nguyên cám ức gà xé & Trứng ốp la lòng đào',
              cost: 24000,
              calories: 420,
              protein: 34,
              carbs: 42,
              fat: 12,
              cookTime: '12 phút',
              isCooked: todayNutrition.cookedMealIds.includes('m-norm-breakfast'),
              ingredients: [{ name: 'Bánh mì nguyên cám, ức gà CP, trứng gà Ba Huân', amount: '1 phần', price: 24000 }],
              steps: ['Áp chảo bánh mì giòn 2 mặt.', 'Kẹp ức gà xé, dưa leo và trứng ốp la lòng đào giàu đạm.'],
            },
            {
              id: 'm-norm-lunch',
              type: 'trua',
              typeLabel: 'Bữa Trưa',
              name: 'Cơm gạo lứt ức gà áp chảo sốt tiêu đen & Bông cải xanh luộc',
              cost: 32000,
              calories: 560,
              protein: 48,
              carbs: 65,
              fat: 11,
              cookTime: '20 phút',
              isCooked: todayNutrition.cookedMealIds.includes('m-norm-lunch'),
              ingredients: [{ name: '150g ức gà tươi, bông cải xanh, gạo lứt tím', amount: '1 phần', price: 32000 }],
              steps: ['Ướp ức gà với tiêu đen Phú Quốc và áp chảo không dầu.', 'Luộc bông cải xanh giòn ngọt, ăn cùng cơm gạo lứt dẻo thơm.'],
            },
            {
              id: 'm-norm-dinner',
              type: 'toi',
              typeLabel: 'Bữa Tối',
              name: 'Thịt bò nạc xào cần tây & Canh bí đỏ băm nhuyễn thịt nạc',
              cost: 35000,
              calories: 490,
              protein: 42,
              carbs: 48,
              fat: 12,
              cookTime: '18 phút',
              isCooked: todayNutrition.cookedMealIds.includes('m-norm-dinner'),
              ingredients: [{ name: 'Thăn bò mềm, cần tây, bí đỏ, thịt nạc heo', amount: '1 phần', price: 35000 }],
              steps: ['Xào nhanh thịt bò với cần tây trên lửa lớn giữ độ mềm ngọt.', 'Nấu canh bí đỏ thanh ngọt nhẹ bụng trước giờ ngủ.'],
            },
          ];
        }

        setMeals(fallbackMeals);
      } catch (err) {
        console.warn('Lỗi đồng bộ Dashboard từ Database:', err);
      }
    };

    loadBentoFromDb();
  }, [rawDate, currentUser?.userId, lunar, userProfile, todayNutrition.cookedMealIds]);

  // Lấy danh sách nguyên liệu thực tế để vét tủ lạnh
  const getActivePantryIngredients = () => {
    if (pantrySummary.nearExpireItems && pantrySummary.nearExpireItems.length > 0) {
      return pantrySummary.nearExpireItems;
    }
    if (pantrySummary.items && pantrySummary.items.length > 0) {
      return pantrySummary.items.map((i) => `${i.name} (${i.amount})`);
    }
    if (customIngredients.length > 0) {
      return customIngredients;
    }
    return ['300g Ức gà phi lê (còn 1 ngày)', '2 hộp Sữa tươi tiệt trùng', '1 bó Rau cải ngọt'];
  };

  const handleCallGeminiRescueBento = async () => {
    setIsBentoGenerating(true);
    try {
      const items = getActivePantryIngredients();
      const res = await aiService.rescueWaste(
        items,
        budget.remainingWeek,
        {
          customPrompt: customWastePrompt.trim() || undefined,
          allergies: userProfile.allergies,
          dislikes: userProfile.dislikes,
          goal: userProfile.nutritionGoalLabel || 'Tăng Cơ Chuẩn Gym',
        }
      );
      setAiBentoRecipe(res?.recipe || (res as any)?.data?.recipe || null);
      triggerToast('✨ Google Gemini AI đã phân tích và sáng tạo công thức thành công!');
    } catch (err) {
      triggerToast('Đã dùng công thức tối ưu dinh dưỡng đề xuất!');
    } finally {
      setIsBentoGenerating(false);
    }
  };

  // Áp dụng món ăn vét tủ lạnh vào thực đơn hôm nay
  const handleApplyAiMealToToday = () => {
    let dishName = 'Ức gà áp chảo sốt kem sữa & Canh cải ngọt thịt gà xé';
    let calo = 590;
    let protein = 62;

    if (aiBentoRecipe) {
      const lines = aiBentoRecipe.split('\n').map((l) => l.trim()).filter(Boolean);
      const nameLine = lines.find(
        (l) => l.includes('TÊN MÓN') || l.includes('Tên món') || l.startsWith('**1.') || l.startsWith('###') || l.startsWith('#')
      );
      if (nameLine) {
        dishName = nameLine
          .replace(/[*#1234567890.:-]/g, '')
          .replace(/TÊN MÓN ĂN|Tên món ăn|Tên món/gi, '')
          .trim() || dishName;
      }
      const caloMatch = aiBentoRecipe.match(/(\d{3,4})\s*(kcal|calo)/i);
      if (caloMatch) calo = parseInt(caloMatch[1], 10);
      const proMatch = aiBentoRecipe.match(/(\d{2,3})\s*g\s*(đạm|protein)/i);
      if (proMatch) protein = parseInt(proMatch[1], 10);
    }

    const items = getActivePantryIngredients();
    const newMeal: MealItem = {
      id: `ai-waste-${Date.now()}`,
      type: 'trua',
      typeLabel: 'Bữa Trưa (AI Vét Tủ)',
      name: dishName,
      cost: 0,
      calories: calo,
      protein: protein,
      carbs: 45,
      fat: 12,
      cookTime: '15-20 phút',
      isCooked: false,
      ingredients: items.slice(0, 4).map((it) => ({
        name: it.replace(/\(.*?\)/g, '').trim(),
        amount: 'Vừa đủ',
        price: 0,
      })),
      steps: [
        'Sơ chế sạch các nguyên liệu sẵn có trong tủ lạnh.',
        'Nấu theo công thức thông minh của Google Gemini AI.',
        'Thưởng thức ngay nóng hổi, tối ưu Macro & tiết kiệm 0đ.',
      ],
    };

    setMeals((prev) => [newMeal, ...prev]);
    setIsOpenFridgeAiModal(false);
    triggerToast(`✅ Đã thêm món "${dishName}" vào Thực Đơn Hôm Nay!`);
  };

  // Hiển thị toast tự động ẩn sau 3 giây
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Toggle trạng thái Đã nấu / Chưa nấu
  const handleToggleCooked = (id: string) => {
    setMeals((prev) =>
      prev.map((m) => {
        if (m.id === id) {
          const newState = !m.isCooked;
          if (newState) {
            markMealCooked({
              id: m.id,
              name: m.name,
              calories: m.calories,
              protein: m.protein,
              carbs: m.carbs,
              fat: m.fat,
              cost: m.cost,
            });
            triggerToast(`✅ Đã ghi nhận ${m.name}! Nạp +${m.calories} kcal, +${m.protein}g đạm. Số dư ví chợ đã cập nhật.`);
          } else {
            unmarkMealCooked({
              id: m.id,
              name: m.name,
              calories: m.calories,
              protein: m.protein,
              carbs: m.carbs,
              fat: m.fat,
              cost: m.cost,
            });
            triggerToast(`↩️ Đã hủy ghi nhận ${m.name}.`);
          }
          return { ...m, isCooked: newState };
        }
        return m;
      })
    );
  };

  // 2. Chế độ xem biểu đồ: Toàn diện / Chỉ tiền chợ / Chỉ Calo
  const [chartViewMode, setChartViewMode] = useState<'both' | 'spend' | 'calories'>('both');

  // Dữ liệu biểu đồ kết hợp Cột & Đường (7 ngày trong tuần - 100% dữ liệu thật từ Thực Đơn & Ví Chợ)
  const currentDayIndex = rawDate.getDay(); // 0: CN, 1: T2, ..., 6: T7
  const weekDayDefs = [
    { label: 'Thứ 2', shortLabel: 'T2', dayNum: 1, planIdx: 0 },
    { label: 'Thứ 3', shortLabel: 'T3', dayNum: 2, planIdx: 1 },
    { label: 'Thứ 4', shortLabel: 'T4', dayNum: 3, planIdx: 2 },
    { label: 'Thứ 5', shortLabel: 'T5', dayNum: 4, planIdx: 3 },
    { label: 'Thứ 6', shortLabel: 'T6', dayNum: 5, planIdx: 4 },
    { label: 'Thứ 7', shortLabel: 'T7', dayNum: 6, planIdx: 5 },
    { label: 'Chủ Nhật', shortLabel: 'CN', dayNum: 0, planIdx: 6 },
  ];

  let savedWeekPlan: any[] | null = null;
  try {
    const mealPlanStorageKey = getUserStorageKey(currentUser?.userId, 'current_meal_plan');
    const savedStr = localStorage.getItem(mealPlanStorageKey);
    if (savedStr) {
      const parsed = JSON.parse(savedStr);
      if (Array.isArray(parsed) && parsed.length === 7) {
        savedWeekPlan = parsed;
      }
    }
  } catch {}

  const chartData = weekDayDefs.map((item) => {
    const isToday = item.dayNum === currentDayIndex;
    const isPastOrToday = currentDayIndex === 0 ? true : (item.dayNum <= currentDayIndex && item.dayNum !== 0);
    const dayPlan = savedWeekPlan ? savedWeekPlan[item.planIdx] : null;
    const planSpend = dayPlan
      ? Number(dayPlan.breakfast?.cost || 0) + Number(dayPlan.lunch?.cost || 0) + Number(dayPlan.dinner?.cost || 0)
      : 0;
    const planCal = dayPlan
      ? Number(dayPlan.breakfast?.calories || 0) + Number(dayPlan.lunch?.calories || 0) + Number(dayPlan.dinner?.calories || 0)
      : 0;
    const planProtein = dayPlan
      ? Number(dayPlan.breakfast?.protein || 0) + Number(dayPlan.lunch?.protein || 0) + Number(dayPlan.dinner?.protein || 0)
      : 0;

    return {
      day: isToday ? `${item.label} (Nay)` : item.label,
      shortDay: isToday ? `${item.shortLabel}*` : item.shortLabel,
      fullDay: item.label,
      isToday,
      spend: isToday ? (budget.spentToday > 0 ? budget.spentToday : planSpend) : isPastOrToday ? planSpend : 0,
      calories: isToday ? (todayNutrition.consumedCalories > 0 ? todayNutrition.consumedCalories : planCal) : isPastOrToday ? planCal : 0,
      protein: isToday ? (todayNutrition.consumedProtein > 0 ? todayNutrition.consumedProtein : planProtein) : isPastOrToday ? planProtein : 0,
    };
  });

  const activeChartDays = chartData.filter((d) => d.spend > 0 || d.calories > 0);
  const avgDailySpend = activeChartDays.length > 0
    ? Math.round(activeChartDays.reduce((s, d) => s + d.spend, 0) / activeChartDays.length)
    : 0;
  const avgDailyCalories = activeChartDays.length > 0
    ? Math.round(activeChartDays.reduce((s, d) => s + d.calories, 0) / activeChartDays.length)
    : 0;

  // Custom Tooltip Glassmorphism hiển thị đẹp mắt cho Recharts
  const CustomBentoTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const targetDailySpend = budget.dailyCap;
      const targetDailyCal = userProfile.targetCalories;
      const diffSpend = targetDailySpend - data.spend;

      return (
        <div className="bg-slate-900/95 backdrop-blur-md text-white p-3.5 rounded-2xl border border-slate-700/80 shadow-2xl text-xs space-y-2 min-w-[210px] animate-in fade-in duration-150">
          <div className="flex items-center justify-between border-b border-slate-700/80 pb-1.5">
            <span className="font-bold text-slate-100">{data.day}</span>
            {data.isToday && (
              <span className="text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 rounded">
                Hôm nay
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            {(chartViewMode === 'both' || chartViewMode === 'spend') && (
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-emerald-400 flex items-center gap-1 font-medium">
                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span> Tiền chợ:
                  </span>
                  <span className="font-bold font-mono text-emerald-300">{formatVND(data.spend)}</span>
                </div>
                <div className="text-[10px] text-slate-400 pl-3">
                  {diffSpend >= 0 ? (
                    <span className="text-emerald-400">✓ Tiết kiệm {formatVND(diffSpend)} so với định mức ngày</span>
                  ) : (
                    <span className="text-rose-400">⚠️ Vượt {formatVND(Math.abs(diffSpend))} ngân sách</span>
                  )}
                </div>
              </div>
            )}

            {(chartViewMode === 'both' || chartViewMode === 'calories') && (
              <div className="pt-1 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-indigo-400 flex items-center gap-1 font-medium">
                    <span className="w-2 h-2 rounded-full bg-indigo-400"></span> Calories:
                  </span>
                  <span className="font-bold font-mono text-indigo-300">{data.calories} kcal</span>
                </div>
                <div className="text-[10px] text-slate-400 pl-3 flex items-center justify-between">
                  <span>Mục tiêu {userProfile.nutritionGoalLabel} {userProfile.targetCalories.toLocaleString('vi-VN')} kcal</span>
                  <span className="font-semibold text-slate-300">Đạm: {data.protein}g</span>
                </div>
              </div>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Toast thông báo tương tác tủ lạnh ảo */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/90 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-slate-700 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-white ml-2">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ===================== HÀNG 1: 4 THẺ THỐNG KÊ NHANH (KPI BENTO CARDS) ===================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Thẻ 1: Ngân sách tuần */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Ngân Sách Tuần
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
                <Wallet className="w-4 h-4" />
              </div>
            </div>

            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-slate-800 tracking-tight">{formatVND(budget.spentWeek)}</span>
              <span className="text-xs font-bold text-slate-400">/ {formatVND(budget.weeklyBudget)}</span>
            </div>

            {/* Thanh tiến độ */}
            <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden mt-3">
              <div 
                className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.round((budget.spentWeek / (budget.weeklyBudget || 1)) * 100))}%` }}
              ></div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
              Đạt {Math.min(100, Math.round((budget.spentWeek / (budget.weeklyBudget || 1)) * 100))}%
            </span>
            <span className="font-medium text-slate-600">
              Còn dư <strong className="text-slate-800 font-bold">{formatVND(budget.remainingWeek)}</strong> cho các ngày tới
            </span>
          </div>
        </div>

        {/* Thẻ 2: Dinh dưỡng hôm nay */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Dinh Dưỡng Hôm Nay
              </span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
                <Flame className="w-4 h-4" />
              </div>
            </div>

            {/* Vòng tròn tiến độ SVG Circular + Số Calo */}
            <div className="flex items-center gap-3.5 my-1">
              <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  {/* Vòng nền */}
                  <path
                    className="text-slate-100"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  {/* Vòng tiến độ Calo */}
                  <path
                    className="text-emerald-500 transition-all duration-700 ease-out"
                    strokeDasharray={`${Math.min(100, Math.round((todayNutrition.consumedCalories / (userProfile.targetCalories || 1)) * 100))}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute text-[11px] font-black text-slate-700">
                  {Math.min(100, Math.round((todayNutrition.consumedCalories / (userProfile.targetCalories || 1)) * 100))}%
                </div>
              </div>

              <div>
                <div className="text-lg font-black text-slate-800 leading-none">
                  {todayNutrition.consumedCalories.toLocaleString('vi-VN')} <span className="text-xs font-semibold text-slate-500">/ {userProfile.targetCalories.toLocaleString('vi-VN')} kcal</span>
                </div>
                <p className="text-[11px] text-emerald-600 font-semibold mt-1">
                  Mục tiêu {userProfile.nutritionGoalLabel}
                </p>
              </div>
            </div>
          </div>

          {/* 3 thanh tiến độ nhỏ Protein, Carb, Fat */}
          <div className="space-y-1.5 pt-2 border-t border-slate-100 text-[10px]">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-600">Đạm (Protein):</span>
              <span className="font-bold text-emerald-700">{todayNutrition.consumedProtein}g / {userProfile.macros.proteinG}g</span>
            </div>
            <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
              <div 
                className="bg-emerald-500 h-full rounded-full transition-all duration-300" 
                style={{ width: `${Math.min(100, Math.round((todayNutrition.consumedProtein / (userProfile.macros.proteinG || 1)) * 100))}%` }}
              ></div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <span className="font-medium text-slate-500">Carb: {todayNutrition.consumedCarbs}/{userProfile.macros.carbsG}g</span>
              <span className="font-medium text-slate-500">Fat: {todayNutrition.consumedFat}/{userProfile.macros.fatG}g</span>
            </div>
          </div>
        </div>

        {/* Thẻ 3: Nhắc lịch Ăn Chay Âm Lịch */}
        <div className="bg-gradient-to-br from-emerald-50/90 to-teal-50/50 rounded-2xl border border-emerald-200/90 shadow-xs p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider bg-emerald-100/80 px-2 py-0.5 rounded-full border border-emerald-200">
                Lịch Âm • {userProfile.lunarVegetarian.ruleLabel}
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-xs">
                <Leaf className="w-4 h-4" />
              </div>
            </div>

            <h4 className="text-sm font-bold text-slate-800 mt-2 leading-snug">
              Chế độ ăn chay Âm lịch {userProfile.lunarVegetarian.enabled ? 'Đang bật' : 'Tạm tắt'}
            </h4>

            <p className="text-xs text-emerald-900/80 mt-1 leading-relaxed">
              AI sẽ tự động kích hoạt thực đơn <strong className="font-bold text-emerald-800">Chay Đủ Đạm</strong> ({userProfile.lunarVegetarian.proteinSource === 'vegan' ? 'Thuần Thực Vật' : 'Chay Ovo-Lacto'}) nạp đủ {userProfile.macros.proteinG}g Protein với đậu hũ non, nấm đùi gà & trứng gà.
            </p>
          </div>

          <div className="mt-3 pt-2.5 border-t border-emerald-200/60 flex items-center justify-between text-xs font-semibold text-emerald-700">
            <span>Dự kiến chi phí chay:</span>
            <span className="font-bold">~42.000đ/ngày</span>
          </div>
        </div>

        {/* Thẻ 4: Cảnh báo Tủ lạnh ảo (Amber Border & Alert) */}
        <div className="bg-amber-50/70 rounded-2xl border-2 border-amber-300/90 shadow-xs p-5 flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Tủ Lạnh Ảo Cận Date
              </span>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping"></span>
            </div>

            <p className="text-xs font-bold text-amber-950 mt-1">
              Có {pantrySummary.nearExpireCount} nguyên liệu sắp hết hạn:
            </p>

            <ul className="text-xs text-amber-900/90 mt-1.5 space-y-1 font-medium list-disc list-inside">
              {pantrySummary.nearExpireItems.map((item, idx) => (
                <li key={idx}><strong className="text-rose-700 font-bold">{item}</strong></li>
              ))}
            </ul>
          </div>

          <button
            onClick={() => setIsOpenFridgeAiModal(true)}
            className="mt-3 w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold text-xs shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-1.5 active:scale-98"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Gợi Ý Món Vét Tủ Lạnh</span>
          </button>
        </div>

      </div>

      {/* ===================== HÀNG 2: BENTO GRID CHÍNH (65% BIỂU ĐỒ - 35% CHECKLIST) ===================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* CỘT TRÁI (65% ~ 8 cột / 12): BIỂU ĐỒ KÉP CHI TIÊU VS. CALORIES */}
        <div className="lg:col-span-7 xl:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 sm:mb-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-800">
                  Biểu Đồ Kép: Chi Tiêu Đi Chợ vs. Năng Lượng Gym
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  7 Ngày Gần Nhất
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 hidden sm:block">
                Theo dõi mối tương quan giữa ngân sách đi chợ mỗi ngày và hiệu suất dinh dưỡng Gym
              </p>
            </div>

            {/* Thanh chuyển chế độ xem biểu đồ (View Mode Switcher) */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold self-start sm:self-auto">
              <button
                onClick={() => setChartViewMode('both')}
                className={`px-2.5 py-1 rounded-lg transition-all text-[11px] cursor-pointer ${
                  chartViewMode === 'both'
                    ? 'bg-white text-slate-900 shadow-2xs font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Toàn diện
              </button>
              <button
                onClick={() => setChartViewMode('spend')}
                className={`px-2.5 py-1 rounded-lg transition-all text-[11px] cursor-pointer flex items-center gap-1 ${
                  chartViewMode === 'spend'
                    ? 'bg-emerald-600 text-white shadow-2xs font-bold'
                    : 'text-slate-500 hover:text-emerald-700'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>Tiền chợ</span>
              </button>
              <button
                onClick={() => setChartViewMode('calories')}
                className={`px-2.5 py-1 rounded-lg transition-all text-[11px] cursor-pointer flex items-center gap-1 ${
                  chartViewMode === 'calories'
                    ? 'bg-indigo-600 text-white shadow-2xs font-bold'
                    : 'text-slate-500 hover:text-indigo-700'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                <span>Calories</span>
              </button>
            </div>
          </div>

          {/* Chú thích màu trực quan */}
          <div className="flex items-center justify-between mb-3 text-xs font-semibold px-1">
            <div className="flex items-center gap-4">
              {(chartViewMode === 'both' || chartViewMode === 'spend') && (
                <div className="flex items-center gap-1.5 text-emerald-700">
                  <span className="w-3 h-3 rounded-xs bg-emerald-500"></span>
                  <span>Cột: Tiền Chợ (VNĐ)</span>
                </div>
              )}
              {(chartViewMode === 'both' || chartViewMode === 'calories') && (
                <div className="flex items-center gap-1.5 text-indigo-600">
                  <span className="w-3 h-1 rounded-full bg-indigo-500"></span>
                  <span>Đường: Calories (kcal)</span>
                </div>
              )}
            </div>

            <span className="text-[10px] text-slate-400 hidden md:inline">
              *Đường nét đứt thể hiện trần định mức chuẩn ngày
            </span>
          </div>

          {/* Biểu đồ Recharts ComposedChart thích ứng đa thiết bị */}
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 15, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis 
                  dataKey="day" 
                  tick={{ fontSize: 10, fill: '#64748B' }} 
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                  tickFormatter={(val: string) => {
                    // Thu gọn trên màn hình hẹp: 'Thứ 2' -> 'T2', 'Chủ Nhật' -> 'CN'
                    return val.replace('Thứ ', 'T').replace('Chủ Nhật', 'CN');
                  }}
                />

                {/* Trục Y bên trái: Chi tiêu VNĐ */}
                {(chartViewMode === 'both' || chartViewMode === 'spend') && (
                  <YAxis 
                    yAxisId="spend" 
                    orientation="left"
                    domain={[0, 100000]}
                    tick={{ fontSize: 10, fill: '#10B981' }}
                    tickFormatter={(val) => `${val / 1000}k`}
                    axisLine={false}
                    tickLine={false}
                  />
                )}

                {/* Trục Y bên phải: Calories kcal */}
                {(chartViewMode === 'both' || chartViewMode === 'calories') && (
                  <YAxis 
                    yAxisId="calories" 
                    orientation="right"
                    domain={[1000, 2600]}
                    tick={{ fontSize: 10, fill: '#6366F1' }}
                    tickFormatter={(val) => `${val}`}
                    axisLine={false}
                    tickLine={false}
                  />
                )}

                {/* Custom Glassmorphism Tooltip */}
                <Tooltip content={<CustomBentoTooltip />} />

                {/* Đường ReferenceLine định mức ngân sách ngày (85.000đ) */}
                {(chartViewMode === 'both' || chartViewMode === 'spend') && (
                  <ReferenceLine 
                    yAxisId="spend" 
                    y={85000} 
                    stroke="#10B981" 
                    strokeDasharray="4 4" 
                    strokeWidth={1.5}
                    label={{ value: 'Định mức 85k', fill: '#059669', fontSize: 9, position: 'insideTopLeft' }} 
                  />
                )}

                {/* Đường ReferenceLine mục tiêu Calo Gym (2.200 kcal) */}
                {(chartViewMode === 'both' || chartViewMode === 'calories') && (
                  <ReferenceLine 
                    yAxisId="calories" 
                    y={2200} 
                    stroke="#6366F1" 
                    strokeDasharray="4 4" 
                    strokeWidth={1.5}
                    label={{ value: 'Chuẩn 2.200 kcal', fill: '#4F46E5', fontSize: 9, position: 'insideTopRight' }} 
                  />
                )}

                {/* Cột biểu thị tiền chợ (Emerald) */}
                {(chartViewMode === 'both' || chartViewMode === 'spend') && (
                  <Bar 
                    yAxisId="spend" 
                    dataKey="spend" 
                    fill="#10B981" 
                    radius={[6, 6, 0, 0]} 
                    maxBarSize={32}
                    name="spend"
                    animationDuration={800}
                  />
                )}

                {/* Đường biểu thị Calories (Indigo/Violet) */}
                {(chartViewMode === 'both' || chartViewMode === 'calories') && (
                  <Line 
                    yAxisId="calories" 
                    type="monotone" 
                    dataKey="calories" 
                    stroke="#6366F1" 
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#6366F1', strokeWidth: 2, stroke: '#FFFFFF' }}
                    activeDot={{ r: 6, fill: '#4F46E5', stroke: '#FFFFFF', strokeWidth: 2 }}
                    name="calories"
                    animationDuration={800}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Dòng tóm tắt phân tích AI dưới biểu đồ */}
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span>Trung bình tuần: <strong className="text-slate-800">{formatVND(avgDailySpend)}/ngày</strong></span>
              <span className="text-slate-300">•</span>
              <span>Calo trung bình: <strong className="text-slate-800">{avgDailyCalories.toLocaleString('vi-VN')} kcal/ngày</strong></span>
            </div>
            <div className="text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-1 rounded-lg">
              🎯 Tối ưu: Tiết kiệm hơn 18% so với ăn quán ngoài
            </div>
          </div>
        </div>

        {/* CỘT PHẢI (35% ~ 4 cột / 12): THỰC ĐƠN HÔM NAY (TODAY'S CHECKLIST) */}
        <div className="lg:col-span-5 xl:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <Utensils className="w-4 h-4 text-emerald-600" />
                Thực Đơn Hôm Nay
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                {solarDateStr} • Tức {lunar.lunarDateStr}
              </p>
            </div>
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              {meals.filter((m) => m.isCooked).length}/3 Hoàn tất
            </span>
          </div>

          {/* Danh sách 3 thẻ dọc */}
          {meals.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Utensils className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-800">Chưa có thực đơn hôm nay</h4>
                <p className="text-[11px] text-slate-500 mt-1">
                  Hãy vào mục <strong>Thực Đơn</strong> để AI tự động thiết lập lịch ăn khoa học phù hợp với bạn!
                </p>
              </div>
            </div>
          ) : (
          <div className="space-y-3">
            {meals.map((meal) => (
              <div
                key={meal.id}
                className={`p-4 rounded-xl border transition-all ${
                  meal.isCooked
                    ? 'bg-emerald-50/40 border-emerald-200/80 shadow-2xs'
                    : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
                }`}
              >
                {/* Header Thẻ Món */}
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                      meal.isCooked 
                        ? 'bg-emerald-200 text-emerald-800' 
                        : 'bg-slate-100 text-slate-600'
                    }`}>
                      {meal.typeLabel}
                    </span>
                    <span className="text-xs font-black text-emerald-700">
                      {formatVND(meal.cost)}
                    </span>
                  </div>

                  <span className="text-xs font-bold text-amber-600 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5" /> {meal.calories} kcal
                  </span>
                </div>

                {/* Tên Món Ăn */}
                <h4 className={`text-sm font-bold leading-snug ${
                  meal.isCooked ? 'line-through text-slate-400' : 'text-slate-800'
                }`}>
                  {meal.name}
                </h4>

                {/* Macro nhỏ */}
                <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1">
                  <span>Protein: <strong className="text-emerald-600 font-semibold">{meal.protein}g</strong></span>
                  <span>•</span>
                  <span>Nấu: {meal.cookTime}</span>
                </div>

                {/* 2 Nút thao tác: "Đã nấu & Đã ăn" + "Xem công thức" */}
                <div className="mt-3 pt-2.5 border-t border-slate-100/80 flex items-center justify-between">
                  {/* Nút tích chọn Đã nấu & Đã ăn */}
                  <button
                    onClick={() => handleToggleCooked(meal.id)}
                    className={`flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 rounded-lg transition-all ${
                      meal.isCooked
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {meal.isCooked ? (
                      <>
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>Đã Ăn (Đã Trừ Tủ)</span>
                      </>
                    ) : (
                      <>
                        <Circle className="w-3.5 h-3.5 text-slate-400" />
                        <span>Chưa Nấu</span>
                      </>
                    )}
                  </button>

                  {/* Nút Xem công thức */}
                  <button
                    onClick={() => setSelectedRecipe(meal)}
                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 hover:underline flex items-center gap-1"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Xem công thức</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
          )}

          {/* Lời khuyên dinh dưỡng cho bữa tối */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-600 flex items-start gap-2">
            <Info className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed">
              Sau khi tích chọn <strong>"Đã nấu & Đã ăn"</strong>, kho nguyên liệu trong <em>Tủ Lạnh Ảo</em> sẽ tự động khấu trừ định lượng thực tế tương ứng.
            </p>
          </div>
        </div>

      </div>

      {/* ===================== MODAL 1: XEM CÔNG THỨC CHI TIẾT ===================== */}
      {selectedRecipe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header Modal */}
            <div className="p-5 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider bg-white/20 px-2 py-0.5 rounded-full">
                  Công Thức Chuẩn Gym • {selectedRecipe.typeLabel}
                </span>
                <h3 className="text-base font-bold mt-1 text-white">
                  {selectedRecipe.name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedRecipe(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Nội dung công thức */}
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {/* Thống kê Macro & Chi phí */}
              <div className="grid grid-cols-4 gap-2 text-center p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <div>
                  <span className="text-[10px] text-slate-500 block">Ước tính giá</span>
                  <strong className="text-xs font-bold text-emerald-700">{formatVND(selectedRecipe.cost)}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Năng lượng</span>
                  <strong className="text-xs font-bold text-amber-600">{selectedRecipe.calories} kcal</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Đạm (Protein)</span>
                  <strong className="text-xs font-bold text-emerald-600">{selectedRecipe.protein}g</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Thời gian nấu</span>
                  <strong className="text-xs font-bold text-slate-700">{selectedRecipe.cookTime}</strong>
                </div>
              </div>

              {/* Nguyên liệu cần mua */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-emerald-600" />
                  Định Lượng Nguyên Liệu & Giá Chợ
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 text-xs">
                  {selectedRecipe.ingredients.map((ing, idx) => (
                    <div key={idx} className="p-2.5 flex items-center justify-between hover:bg-slate-50">
                      <div>
                        <span className="font-semibold text-slate-800">{ing.name}</span>
                        <span className="text-slate-500 ml-1.5 font-normal">({ing.amount})</span>
                      </div>
                      <span className="font-bold text-emerald-700">{formatVND(ing.price)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Các bước chế biến */}
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-emerald-600" />
                  Các Bước Chế Biến Nhanh (Clean Eating)
                </h4>
                <div className="space-y-2 text-xs text-slate-700">
                  {selectedRecipe.steps.map((step, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 p-2 rounded-lg bg-slate-50">
                      <span className="w-5 h-5 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">
                        {idx + 1}
                      </span>
                      <p className="leading-relaxed mt-0.5">{step}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer Modal */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSelectedRecipe(null)}
                className="px-5 py-2 text-xs font-bold bg-slate-800 text-white rounded-xl hover:bg-slate-700 transition-colors"
              >
                Đóng Công Thức
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL 2: AI GỢI Ý MÓN VÉT TỦ LẠNH ===================== */}
      {isOpenFridgeAiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-xl max-h-[90vh] rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
            {/* Header Modal AI */}
            <div className="p-5 bg-gradient-to-r from-amber-500 via-indigo-600 to-violet-600 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-xs">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold">SmartMeal AI: Công Thức Vét Tủ Lạnh</h3>
                  <p className="text-xs text-white/90">
                    Giải cứu {pantrySummary.nearExpireCount > 0 ? pantrySummary.nearExpireCount : pantrySummary.items.length > 0 ? pantrySummary.items.length : customIngredients.length > 0 ? customIngredients.length : 3} nguyên liệu cận date không bị lãng phí
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsOpenFridgeAiModal(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thân gợi ý AI */}
            <div className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
              {/* 1. Hướng dẫn cơ chế hoạt động của SmartMeal AI */}
              <div className="p-3 rounded-xl bg-indigo-50/80 border border-indigo-200 text-indigo-900 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed">
                  <span className="font-bold">Cách SmartMeal AI hoạt động:</span> AI tự động đọc các nguyên liệu cận date trong tủ lạnh của bạn + áp dụng mục tiêu thể hình (<strong>{userProfile.nutritionGoalLabel}</strong>) và khóa cứng 100% chất dị ứng (<strong>{userProfile.allergies.length > 0 ? userProfile.allergies.join(', ') : 'Không dị ứng'}</strong>) để tạo công thức nấu ăn ngon với chi phí chợ là <strong>0đ</strong>.
                </div>
              </div>

              {/* 2. Nguyên liệu sẵn có trong tủ lạnh */}
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold block">📦 Nguyên liệu sẵn có trong tủ lạnh:</span>
                  <span className="text-[10px] bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-md font-bold">
                    {pantrySummary.nearExpireCount > 0 ? `${pantrySummary.nearExpireCount} món cận date` : 'Nguyên liệu thực tế'}
                  </span>
                </div>
                
                {pantrySummary.nearExpireItems && pantrySummary.nearExpireItems.length > 0 ? (
                  <p className="font-medium text-amber-950 leading-relaxed">
                    {pantrySummary.nearExpireItems.join(' + ')}
                  </p>
                ) : pantrySummary.items && pantrySummary.items.length > 0 ? (
                  <p className="font-medium text-amber-950 leading-relaxed">
                    {pantrySummary.items.slice(0, 4).map((i) => `${i.name} (${i.amount})`).join(' + ')}
                  </p>
                ) : (
                  <div className="space-y-2 pt-1">
                    <p className="text-amber-800">
                      Tủ lạnh hiện trống. Hãy chọn nhanh hoặc gõ nguyên liệu bạn đang có để AI sáng tạo món:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {['Ức gà phi lê (300g)', 'Trứng gà (3 quả)', 'Đậu hũ non (1 bìa)', 'Rau cải ngọt (1 bó)', 'Cà chua (2 quả)', 'Sữa tươi (200ml)'].map((preset) => {
                        const isSelected = customIngredients.includes(preset);
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              if (isSelected) {
                                setCustomIngredients(customIngredients.filter((i) => i !== preset));
                              } else {
                                setCustomIngredients([...customIngredients, preset]);
                              }
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-amber-600 text-white border-amber-600'
                                : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
                            }`}
                          >
                            {isSelected ? '✓ ' : '+ '} {preset}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Lựa chọn Quick Prompt cho AI */}
              <div className="space-y-2">
                <span className="font-bold text-slate-700 block text-[11px]">
                  💡 Chọn nhanh yêu cầu cho AI (Quick Prompt):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    '⚡ Nấu nhanh dưới 15 phút',
                    '🍲 Món canh / súp thanh mát',
                    '🥗 Eat Clean ít dầu mỡ',
                    '🏋️ Tối đa Protein Gym',
                    '🍳 Nấu bằng nồi chiên không dầu',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setCustomWastePrompt(customWastePrompt === chip ? '' : chip)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                        customWastePrompt === chip
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50 hover:border-indigo-300'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <div className="pt-1">
                  <input
                    type="text"
                    value={customWastePrompt}
                    onChange={(e) => setCustomWastePrompt(e.target.value)}
                    placeholder="Gợi ý thêm cho AI (VD: ít cay, có nước xốt đậm đà, ăn kèm cơm lứt...)"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-xs"
                  />
                </div>
              </div>

              {/* 4. Thanh kích hoạt Gemini AI */}
              <div className="flex items-center justify-between pt-1">
                <span className="font-bold text-slate-600">
                  {aiBentoRecipe ? '✨ Công thức trực tiếp từ Google Gemini AI:' : 'Gợi ý từ hệ thống SmartMeal:'}
                </span>
                <button
                  type="button"
                  onClick={handleCallGeminiRescueBento}
                  disabled={isBentoGenerating}
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] flex items-center gap-1.5 transition-colors border border-indigo-200 cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  <Sparkles className={`w-3.5 h-3.5 text-indigo-600 ${isBentoGenerating ? 'animate-spin' : ''}`} />
                  <span>{isBentoGenerating ? 'Gemini đang tính toán...' : '✨ Hỏi Gemini sáng tạo món mới'}</span>
                </button>
              </div>

              {/* 5. Kết quả gợi ý công thức */}
              {aiBentoRecipe ? (
                <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/60 space-y-2 text-xs leading-relaxed whitespace-pre-line text-slate-800 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between border-b border-indigo-200/80 pb-2 mb-2">
                    <span className="font-bold text-indigo-800 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                      Công thức độc quyền từ Gemini Flash Lite
                    </span>
                    <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
                      🛡️ Khóa Dị Ứng An Toàn
                    </span>
                  </div>
                  {aiBentoRecipe}
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-indigo-700 uppercase bg-indigo-100 px-2 py-0.5 rounded-md">
                      Món Đề Xuất Tối Ưu Nhất
                    </span>
                    <span className="text-emerald-700 font-bold bg-emerald-100 px-2 py-0.5 rounded-md">
                      Tiết kiệm: 45.000đ
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">
                    Ức gà áp chảo sốt kem sữa tươi tỏi tiêu & Canh cải ngọt thịt gà xé
                  </h4>
                  <p className="text-slate-600 leading-relaxed">
                    • 200g Ức gà ướp sữa tươi cho mềm thịt rồi áp chảo với tiêu đen và bơ thực vật.<br />
                    • 100g Ức gà còn lại băm nhỏ nấu cùng nước dùng và rau cải ngọt thành tô canh thanh mát.
                  </p>
                  <div className="flex items-center gap-3 pt-2 text-slate-700 font-semibold">
                    <span>Tổng Calo: <strong className="text-amber-600">590 kcal</strong></span>
                    <span>•</span>
                    <span>Protein: <strong className="text-emerald-600">62g Đạm</strong></span>
                    <span>•</span>
                    <span>Chi phí phụ thêm: <strong className="text-emerald-600">0đ</strong></span>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Nút hành động */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
              <span className="text-[11px] text-slate-500">Giảm thiểu tối đa thực phẩm bỏ phí</span>
              <button
                onClick={handleApplyAiMealToToday}
                className="px-4 py-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                Áp Dụng Vào Thực Đơn Hôm Nay
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
