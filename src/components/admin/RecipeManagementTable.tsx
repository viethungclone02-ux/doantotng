import React, { useState, useEffect, useMemo } from 'react';
import {
  UtensilsCrossed,
  Search,
  Plus,
  Edit3,
  Trash2,
  Eye,
  Sparkles,
  RefreshCw,
  Database,
  Dumbbell,
  Leaf,
  Coins,
  Clock,
  X,
  PlusCircle,
  Save,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ChefHat
} from 'lucide-react';
import { recipeService } from '../../services/recipeService';
import { adminService } from '../../services/adminService';
import { UNIFIED_RECIPES } from '../../data/unifiedRecipes';

export interface IngredientItem {
  name: string;
  amount: number | string;
  unit: string;
  notes?: string;
}

export interface RecipeRow {
  id: number;
  code: string;
  name: string;
  cuisine: string;
  mealType: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  cost: number;
  isVegetarian: boolean;
  isGymFriendly: boolean;
  cookingTimeMinutes: number;
  difficulty: string;
  instructions: string;
  ingredients: IngredientItem[];
}

interface RecipeFormState {
  recipeName: string;
  cuisine: string;
  mealType: string;
  totalCalories: number | string;
  totalProteinG: number | string;
  totalCarbsG: number | string;
  totalFatG: number | string;
  estimatedCostVND: number | string;
  cookingTimeMinutes: number | string;
  difficulty: string;
  isVegetarian: boolean;
  isGymFriendly: boolean;
  cookingInstructions: string;
  ingredients: IngredientItem[];
}

const EMPTY_FORM: RecipeFormState = {
  recipeName: '',
  cuisine: 'Vietnam',
  mealType: 'Lunch',
  totalCalories: 450,
  totalProteinG: 32,
  totalCarbsG: 48,
  totalFatG: 12,
  estimatedCostVND: 35000,
  cookingTimeMinutes: 20,
  difficulty: 'Easy',
  isVegetarian: false,
  isGymFriendly: false,
  cookingInstructions: '',
  ingredients: [{ name: '', amount: 150, unit: 'g', notes: '' }],
};

const MEAL_LABELS: Record<string, string> = {
  Breakfast: 'Bữa Sáng',
  Lunch: 'Bữa Trưa',
  Dinner: 'Bữa Tối',
  Snack: 'Bữa Phụ',
};

export const RecipeManagementTable: React.FC = () => {
  const [recipes, setRecipes] = useState<RecipeRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Bộ lọc quản trị
  const [search, setSearch] = useState('');
  const [mealFilter, setMealFilter] = useState<string>('ALL');
  const [dietFilter, setDietFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Modal Xem / Thêm / Sửa
  const [viewRecipe, setViewRecipe] = useState<RecipeRow | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<RecipeFormState>(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiSourceNote, setAiSourceNote] = useState<string | null>(null);
  const [aiGeneratedHistory, setAiGeneratedHistory] = useState<string[]>([]);
  const [aiTargetMode, setAiTargetMode] = useState<'AUTO_RANDOM' | 'NORMAL' | 'GYM' | 'VEG'>('AUTO_RANDOM');

  // Toast phản hồi
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);

  const showToast = (text: string, ok = true) => {
    setToast({ text, ok });
    setTimeout(() => setToast(null), 3500);
  };

  const formatVND = (num: number) => new Intl.NumberFormat('vi-VN').format(Math.round(num || 0)) + 'đ';

  const hasAutoSyncedRef = React.useRef(false);

  const mapRawRecipes = (rawList: any[]): RecipeRow[] =>
    rawList.map((r: any) => {
      let parsedIngs: IngredientItem[] = [];
      if (Array.isArray(r.ingredients) && r.ingredients.length > 0) {
        parsedIngs = r.ingredients.map((ing: any) => ({
          name: ing.IngredientName || ing.name || '',
          amount: ing.QuantityAmount ?? ing.amount ?? 100,
          unit: ing.Unit || ing.unit || 'g',
          notes: ing.Notes || ing.notes || '',
        }));
      } else if (typeof r.IngredientsJson === 'string' && r.IngredientsJson.trim()) {
        try {
          const arr = JSON.parse(r.IngredientsJson);
          if (Array.isArray(arr)) {
            parsedIngs = arr.map((ing: any) => ({
              name: ing.IngredientName || ing.name || '',
              amount: ing.QuantityAmount ?? ing.amount ?? 100,
              unit: ing.Unit || ing.unit || 'g',
              notes: ing.Notes || ing.notes || '',
            }));
          }
        } catch { }
      }

      return {
        id: Number(r.RecipeId || r.recipeId || r.id || 0),
        code: r.RecipeCode || r.recipeCode || r.code || `REC_${r.RecipeId || 0}`,
        name: r.RecipeName || r.recipeName || r.name || 'Chưa đặt tên',
        cuisine: r.Cuisine || r.cuisine || 'Vietnam',
        mealType: r.MealType || r.mealType || 'Lunch',
        calories: Number(r.TotalCalories ?? r.calories ?? 0),
        protein: Number(r.TotalProteinG ?? r.protein ?? 0),
        carbs: Number(r.TotalCarbsG ?? r.carbs ?? 0),
        fat: Number(r.TotalFatG ?? r.fat ?? 0),
        cost: Number(r.EstimatedCostVND ?? r.cost ?? 0),
        isVegetarian: Boolean(r.IsVegetarian ?? r.isVegetarian ?? false),
        isGymFriendly: Boolean(r.IsGymFriendly ?? r.isGymFriendly ?? false),
        cookingTimeMinutes: Number(r.CookingTimeMinutes ?? r.cookingTimeMinutes ?? 20),
        difficulty: r.Difficulty || r.difficulty || 'Easy',
        instructions: r.CookingInstructions || r.instructions || '',
        ingredients: parsedIngs,
      };
    });

  const loadRecipes = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      let res = await recipeService.getRecipes({ pageSize: 'All' });
      let rawList = Array.isArray(res?.data) ? res.data : [];

      // Nếu SQL mới có ít món hơn danh mục chuẩn (VD: mới có 4 món, thiếu 32 món bên User),
      // tự động đồng bộ 1 lần duy nhất vào bảng Recipes trong MS SQL Server để Admin & User khớp 100% (36 món)
      if (!hasAutoSyncedRef.current && rawList.length < UNIFIED_RECIPES.length) {
        hasAutoSyncedRef.current = true;
        try {
          const syncRes = await adminService.syncRecipeCatalog(UNIFIED_RECIPES);
          if (syncRes?.inserted > 0) {
            showToast(`✅ Đã đồng bộ ${syncRes.inserted} món ăn chuẩn vào SQL Server (khớp 100% Admin & User)!`, true);
            res = await recipeService.getRecipes({ pageSize: 'All' });
            rawList = Array.isArray(res?.data) ? res.data : [];
          }
        } catch (syncErr) {
          console.warn('Đồng bộ tự động danh mục món:', syncErr);
        }
      }

      setRecipes(mapRawRecipes(rawList));
    } catch (err: any) {
      setLoadError(err?.message || 'Không thể tải danh sách món ăn từ MS SQL Server.');
      setRecipes([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRecipes();
  }, []);

  // Lọc & Phân trang trên dữ liệu thật từ SQL
  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter((r) => {
      if (mealFilter !== 'ALL' && r.mealType !== mealFilter) return false;
      if (dietFilter === 'VEG' && !r.isVegetarian) return false;
      if (dietFilter === 'MEAT' && r.isVegetarian) return false;
      if (dietFilter === 'GYM' && !r.isGymFriendly) return false;
      if (dietFilter === 'NORMAL' && (r.isGymFriendly || r.isVegetarian)) return false;
      if (q) {
        const matchName = r.name.toLowerCase().includes(q);
        const matchCode = r.code.toLowerCase().includes(q);
        const matchIng = r.ingredients.some((i) => i.name.toLowerCase().includes(q));
        if (!matchName && !matchCode && !matchIng) return false;
      }
      return true;
    });
  }, [recipes, search, mealFilter, dietFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRecipes.length / pageSize));
  const pagedRecipes = useMemo(() => {
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    return filteredRecipes.slice(start, start + pageSize);
  }, [filteredRecipes, page, totalPages]);

  const stats = useMemo(() => {
    const total = recipes.length;
    const gym = recipes.filter((r) => r.isGymFriendly).length;
    const veg = recipes.filter((r) => r.isVegetarian).length;
    const avgCost = total > 0 ? Math.round(recipes.reduce((s, r) => s + r.cost, 0) / total) : 0;
    return { total, gym, veg, avgCost };
  }, [recipes]);

  // Mở form Thêm mới
  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setAiSourceNote(null);
    setIsFormOpen(true);
  };

  // Mở form Chỉnh sửa
  const openEditModal = (recipe: RecipeRow) => {
    setEditingId(recipe.id);
    setAiSourceNote(null);
    setForm({
      recipeName: recipe.name,
      cuisine: recipe.cuisine || 'Vietnam',
      mealType: recipe.mealType || 'Lunch',
      totalCalories: recipe.calories,
      totalProteinG: recipe.protein,
      totalCarbsG: recipe.carbs,
      totalFatG: recipe.fat,
      estimatedCostVND: recipe.cost,
      cookingTimeMinutes: recipe.cookingTimeMinutes || 20,
      difficulty: recipe.difficulty || 'Easy',
      isVegetarian: recipe.isVegetarian,
      isGymFriendly: recipe.isGymFriendly,
      cookingInstructions: recipe.instructions || '',
      ingredients:
        recipe.ingredients.length > 0
          ? recipe.ingredients
          : [{ name: '', amount: 100, unit: 'g', notes: '' }],
    });
    setIsFormOpen(true);
  };

  // Gọi SmartMeal AI THẬT Soạn Công Thức & Định Giá Thị Trường
  // Tự động phân loại Món Chay / Món Gym / Món Thường, tự điền đúng Bữa ăn, Macro (4P+4C+9F), Giá khẩu phần & Nguyên liệu
  const handleAiGenerate = async () => {
    const previousName = form.recipeName.trim();
    const excludeList = Array.from(
      new Set([...aiGeneratedHistory, ...(previousName ? [previousName] : [])])
    );

    // Xác định chế độ món ăn cần sinh: theo bộ chọn nhanh hoặc theo 2 ô tích Chay / Gym hiện tại
    let targetVeg = form.isVegetarian;
    let targetGym = form.isGymFriendly;
    if (aiTargetMode === 'AUTO_RANDOM') {
      // Nếu Admin đã tích sẵn ô Chay hoặc ô Gym trên form thì tôn trọng lựa chọn đó; nếu để trống cả hai thì random cân bằng giữa Thường / Gym / Chay
      if (!form.isVegetarian && !form.isGymFriendly) {
        const roll = Math.random();
        if (roll < 0.45) {
          targetVeg = false;
          targetGym = false; // Món bình thường
        } else if (roll < 0.78) {
          targetVeg = false;
          targetGym = true;  // Món dành cho Gym
        } else {
          targetVeg = true;
          targetGym = Math.random() < 0.4; // Món Chay (hoặc Chay Gym)
        }
      }
    } else if (aiTargetMode === 'NORMAL') {
      targetVeg = false;
      targetGym = false;
    } else if (aiTargetMode === 'GYM') {
      targetVeg = form.isVegetarian;
      targetGym = true;
    } else if (aiTargetMode === 'VEG') {
      targetVeg = true;
      targetGym = form.isGymFriendly;
    }

    setForm((prev) => ({
      ...prev,
      recipeName: '',
      cookingInstructions: '',
    }));
    setIsAiGenerating(true);
    setAiSourceNote(null);
    try {
      const res = await adminService.aiGenerateRecipe({
        dishName: '',
        mealType: form.mealType,
        isVegetarian: targetVeg,
        isGymFriendly: targetGym,
        autoMealType: true,
        cuisine: form.cuisine,
        excludeNames: excludeList,
      });
      if (res?.success && res.data) {
        const d = res.data;
        if (d.recipeName) {
          setAiGeneratedHistory((prev) => Array.from(new Set([...prev, d.recipeName])));
        }
        setForm((prev) => ({
          ...prev,
          recipeName: d.recipeName || prev.recipeName,
          cuisine: d.cuisine || prev.cuisine,
          mealType: d.mealType || prev.mealType,
          totalCalories: d.totalCalories ?? prev.totalCalories,
          totalProteinG: d.totalProteinG ?? prev.totalProteinG,
          totalCarbsG: d.totalCarbsG ?? prev.totalCarbsG,
          totalFatG: d.totalFatG ?? prev.totalFatG,
          estimatedCostVND: d.estimatedCostVND ?? prev.estimatedCostVND,
          cookingTimeMinutes: d.cookingTimeMinutes ?? prev.cookingTimeMinutes,
          difficulty: d.difficulty || prev.difficulty,
          isVegetarian: Boolean(d.isVegetarian),
          isGymFriendly: Boolean(d.isGymFriendly),
          cookingInstructions: d.cookingInstructions || prev.cookingInstructions,
          ingredients:
            Array.isArray(d.ingredients) && d.ingredients.length > 0
              ? d.ingredients.map((i: any) => ({
                name: i.name || '',
                amount: i.amount ?? 100,
                unit: i.unit || 'g',
                notes: i.notes || '',
              }))
              : prev.ingredients,
        }));
        const modeTag = d.isVegetarian && d.isGymFriendly
          ? 'Món Chay + Gym'
          : d.isVegetarian
            ? 'Món Chay'
            : d.isGymFriendly
              ? 'Món Dành Cho Gym'
              : 'Món Bình Thường';
        setAiSourceNote(
          `SmartMeal AI đã tự điền [${modeTag} • ${MEAL_LABELS[d.mealType] || d.mealType}] chuẩn Macro & bảng giá SQL. Hãy kiểm tra trước khi lưu!`
        );
        showToast(`✨ SmartMeal AI đã soạn xong ${modeTag}: "${d.recipeName}"!`, true);
      }
    } catch (err: any) {
      showToast(err?.message || 'Lỗi khi gọi AI soạn công thức', false);
    } finally {
      setIsAiGenerating(false);
    }
  };

  // Lưu (Thêm mới hoặc Cập nhật) vào MS SQL Server
  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.recipeName.trim()) {
      showToast('Tên món ăn không được để trống!', false);
      return;
    }
    const validIngredients = form.ingredients
      .filter((i) => String(i.name || '').trim().length > 0)
      .map((i) => ({
        name: String(i.name).trim(),
        amount: Number(i.amount) || 100,
        unit: i.unit || 'g',
        notes: i.notes || '',
      }));

    setIsSubmitting(true);
    try {
      const payload = {
        recipeName: form.recipeName.trim(),
        cuisine: form.cuisine,
        mealType: form.mealType,
        totalCalories: Number(form.totalCalories) || 0,
        totalProteinG: Number(form.totalProteinG) || 0,
        totalCarbsG: Number(form.totalCarbsG) || 0,
        totalFatG: Number(form.totalFatG) || 0,
        estimatedCostVND: Number(form.estimatedCostVND) || 0,
        cookingTimeMinutes: Number(form.cookingTimeMinutes) || 20,
        difficulty: form.difficulty,
        isVegetarian: form.isVegetarian,
        isGymFriendly: form.isGymFriendly,
        cookingInstructions: form.cookingInstructions.trim() || 'Chế biến lửa vừa đến khi chín đều.',
        ingredients: validIngredients,
      };

      if (editingId) {
        const res = await adminService.updateRecipe(editingId, payload);
        showToast(res.message || 'Đã cập nhật món ăn vào SQL!', true);
      } else {
        const res = await adminService.createRecipe(payload);
        showToast(res.message || 'Đã thêm món ăn mới vào kho SQL!', true);
      }

      setIsFormOpen(false);
      setEditingId(null);
      await loadRecipes();
    } catch (err: any) {
      showToast(err?.message || 'Lỗi khi lưu món ăn vào SQL', false);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Xóa mềm món ăn
  const handleDeleteRecipe = async (recipe: RecipeRow) => {
    if (!window.confirm(`Xác nhận xóa món "${recipe.name}" khỏi kho chung?\nMón này sẽ đồng thời ẩn khỏi giao diện Người Dùng.`)) {
      return;
    }
    try {
      const res = await adminService.deleteRecipe(recipe.id);
      showToast(res.message || 'Đã xóa món ăn!', true);
      await loadRecipes();
    } catch (err: any) {
      showToast(err?.message || 'Lỗi khi xóa món ăn', false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold flex items-center gap-2 border ${toast.ok
              ? 'bg-emerald-600 text-white border-emerald-400'
              : 'bg-rose-600 text-white border-rose-400'
            }`}
        >
          {toast.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header quản trị đồng bộ */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Kho Món Ăn &amp; Công Thức Chuẩn
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Quản lý danh mục món ăn dùng chung toàn hệ thống, định lượng dinh dưỡng Macro và hướng dẫn chế biến.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={loadRecipes}
            disabled={isLoading}
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
            Làm mới
          </button>
          <button
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            Thêm Món Mới (AI Hỗ Trợ)
          </button>
        </div>
      </div>

      {/* 4 Thẻ KPI Kho Món */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Tổng Số Món</p>
            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{stats.total}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Giàu Đạm (Gym)</p>
            <p className="text-2xl sm:text-3xl font-black text-teal-700 mt-1">{stats.gym}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center">
            <Dumbbell className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Món Chay</p>
            <p className="text-2xl sm:text-3xl font-black text-emerald-700 mt-1">{stats.veg}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center">
            <Leaf className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Chi Phí TB / Phần</p>
            <p className="text-2xl sm:text-3xl font-black text-amber-700 mt-1">{formatVND(stats.avgCost)}</p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center">
            <Coins className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Bộ lọc + Bảng dữ liệu quản trị */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm tên món, mã món hoặc nguyên liệu..."
              className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-slate-50/80 focus:bg-white border border-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={mealFilter}
              onChange={(e) => {
                setMealFilter(e.target.value);
                setPage(1);
              }}
              className="px-3.5 py-2.5 text-sm font-semibold rounded-xl border border-slate-200 bg-slate-50/80 text-slate-700 outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="ALL">Tất cả bữa ăn</option>
              <option value="Breakfast">Bữa Sáng</option>
              <option value="Lunch">Bữa Trưa</option>
              <option value="Dinner">Bữa Tối</option>
              <option value="Snack">Bữa Phụ</option>
            </select>

            <select
              value={dietFilter}
              onChange={(e) => {
                setDietFilter(e.target.value);
                setPage(1);
              }}
              className="px-3.5 py-2.5 text-sm font-semibold rounded-xl border border-slate-200 bg-slate-50/80 text-slate-700 outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="ALL">Tất cả chế độ</option>
              <option value="GYM">Món Dành Cho Gym</option>
              <option value="NORMAL">Món Bình Thường</option>
              <option value="VEG">Món Chay</option>
              <option value="MEAT">Món Mặn</option>
            </select>
          </div>
        </div>

        {loadError && (
          <div className="p-4 m-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold">
            {loadError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Món Ăn</th>
                <th className="py-3.5 px-3">Bữa Ăn</th>
                <th className="py-3.5 px-3">Dinh Dưỡng (Macro)</th>
                <th className="py-3.5 px-3">Chi Phí Dự Kiến</th>
                <th className="py-3.5 px-3">Chế Biến</th>
                <th className="py-3.5 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-slate-400 text-sm">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />
                    Đang tải danh sách món ăn...
                  </td>
                </tr>
              ) : pagedRecipes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-slate-400 text-sm">
                    Không tìm thấy món ăn nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                pagedRecipes.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 font-bold">
                          #{r.id}
                        </span>
                        <span className="font-bold text-slate-900">{r.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span className="text-xs text-slate-400 font-mono">{r.code}</span>
                        {r.isVegetarian && (
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                            Chay
                          </span>
                        )}
                        {r.isGymFriendly ? (
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-200 font-semibold">
                            Gym
                          </span>
                        ) : (
                          !r.isVegetarian && (
                            <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200 font-medium">
                              Món thường
                            </span>
                          )
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold text-xs">
                        {MEAL_LABELS[r.mealType] || r.mealType}
                      </span>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-slate-800">{r.calories} kcal</div>
                      <div className="text-xs text-slate-500 font-mono">
                        P:{r.protein}g • C:{r.carbs}g • F:{r.fat}g
                      </div>
                    </td>
                    <td className="py-3.5 px-3 font-extrabold text-emerald-700 whitespace-nowrap">
                      {formatVND(r.cost)}
                    </td>
                    <td className="py-3.5 px-3 text-slate-600">
                      <div className="flex items-center gap-1 text-xs font-medium">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {r.cookingTimeMinutes} phút
                      </div>
                      <div className="text-xs text-slate-400">
                        {r.ingredients.length} nguyên liệu
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setViewRecipe(r)}
                          title="Xem công thức"
                          className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(r)}
                          title="Chỉnh sửa món ăn"
                          className="p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteRecipe(r)}
                          title="Xóa món ăn"
                          className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Phân trang */}
        <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs sm:text-sm text-slate-500">
          <span>
            Hiển thị <b className="text-slate-800">{pagedRecipes.length}</b> / <b className="text-slate-800">{filteredRecipes.length}</b> món ăn
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 disabled:opacity-40 font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Trước
            </button>
            <span className="px-2 font-bold text-slate-700">
              Trang {Math.min(page, totalPages)} / {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 disabled:opacity-40 font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Sau
            </button>
          </div>
        </div>
      </div>

      {/* Modal Xem Chi Tiết Công Thức */}
      {viewRecipe && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <span className="text-xs font-mono font-bold text-emerald-600">{viewRecipe.code}</span>
                <h2 className="text-xl font-black text-slate-900">{viewRecipe.name}</h2>
              </div>
              <button onClick={() => setViewRecipe(null)} className="p-2 rounded-xl hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="p-6 space-y-5 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-center">
                  <div className="text-[11px] text-slate-500 font-bold">CALO</div>
                  <div className="text-base font-black text-slate-900 mt-0.5">{viewRecipe.calories} kcal</div>
                </div>
                <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-100 text-center">
                  <div className="text-[11px] text-teal-600 font-bold">ĐẠM</div>
                  <div className="text-base font-black text-teal-800 mt-0.5">{viewRecipe.protein}g</div>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-100 text-center">
                  <div className="text-[11px] text-amber-600 font-bold">CARB / BÉO</div>
                  <div className="text-base font-black text-amber-800 mt-0.5">{viewRecipe.carbs}g / {viewRecipe.fat}g</div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-100 text-center">
                  <div className="text-[11px] text-emerald-600 font-bold">CHI PHÍ</div>
                  <div className="text-base font-black text-emerald-800 mt-0.5">{formatVND(viewRecipe.cost)}</div>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-slate-900 mb-2">Nguyên liệu ({viewRecipe.ingredients.length})</h3>
                {viewRecipe.ingredients.length > 0 ? (
                  <ul className="space-y-1.5">
                    {viewRecipe.ingredients.map((ing, i) => (
                      <li key={i} className="flex justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs sm:text-sm">
                        <span className="font-semibold text-slate-800">{ing.name}</span>
                        <span className="font-mono text-slate-600">
                          {ing.amount} {ing.unit} {ing.notes ? `(${ing.notes})` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-slate-400 italic">Chưa khai báo danh sách nguyên liệu chi tiết.</p>
                )}
              </div>

              <div>
                <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                  <ChefHat className="w-4 h-4 text-emerald-600" />
                  Hướng dẫn chế biến
                </h3>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 whitespace-pre-line leading-relaxed text-slate-700 text-xs sm:text-sm">
                  {viewRecipe.instructions || 'Chưa có hướng dẫn nấu.'}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => {
                    const target = viewRecipe;
                    setViewRecipe(null);
                    openEditModal(target);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                  Chỉnh sửa món này
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Thêm / Chỉnh Sửa Món Ăn Tích Hợp AI Soạn Công Thức */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-600" />
                {editingId ? `Chỉnh sửa món ăn #${editingId}` : 'Thêm món ăn mới vào kho chung'}
              </h2>
              <button onClick={() => setIsFormOpen(false)} className="p-2 rounded-xl hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleSaveRecipe} className="p-6 space-y-5 text-sm">
              {/* Khung Trợ Lý AI Soạn Công Thức Nhanh cho Admin */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                      Trợ Lý SmartMeal AI Soạn Công Thức &amp; Định Giá Tự Động
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      AI tự phân biệt Món Thường / Món Gym / Món Chay và tự điền chuẩn Bữa ăn, Macro, Giá khẩu phần &amp; Bước nấu.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAiGenerate}
                    disabled={isAiGenerating}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shrink-0 shadow-sm cursor-pointer"
                  >
                    {isAiGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {isAiGenerating ? 'SmartMeal AI đang soạn...' : 'AI Tự Soạn Công Thức'}
                  </button>
                </div>

                {/* Bộ chọn chế độ sinh món cho AI */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[11px] font-bold text-slate-600 mr-1">Chế độ AI gợi ý:</span>
                  {[
                    { id: 'AUTO_RANDOM', label: '🎲 Ngẫu nhiên (Thường / Gym / Chay)' },
                    { id: 'NORMAL', label: '🍲 Món bình thường' },
                    { id: 'GYM', label: '🏋️ Món dành cho Gym' },
                    { id: 'VEG', label: '🌱 Món Chay' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setAiTargetMode(m.id as any);
                        if (m.id === 'NORMAL') setForm((prev) => ({ ...prev, isVegetarian: false, isGymFriendly: false }));
                        if (m.id === 'GYM') setForm((prev) => ({ ...prev, isGymFriendly: true }));
                        if (m.id === 'VEG') setForm((prev) => ({ ...prev, isVegetarian: true }));
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                        aiTargetMode === m.id
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {aiSourceNote && (
                  <div className="text-xs font-semibold text-emerald-700 bg-white px-3 py-1.5 rounded-lg border border-emerald-200">
                    ✓ {aiSourceNote}
                  </div>
                )}
              </div>

              {/* Thông tin cơ bản */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Tên món ăn *</label>
                  <input
                    type="text"
                    required
                    value={form.recipeName}
                    onChange={(e) => setForm({ ...form, recipeName: e.target.value })}
                    placeholder="VD: Cơm gạo lứt ức gà áp chảo sốt tiêu đen..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-emerald-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Loại bữa ăn</label>
                  <select
                    value={form.mealType}
                    onChange={(e) => setForm({ ...form, mealType: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-emerald-500 outline-none"
                  >
                    <option value="Breakfast">Bữa Sáng</option>
                    <option value="Lunch">Bữa Trưa</option>
                    <option value="Dinner">Bữa Tối</option>
                    <option value="Snack">Bữa Phụ</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Giá dự kiến 1 khẩu phần (VNĐ) *</label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={form.estimatedCostVND}
                    onChange={(e) => setForm({ ...form, estimatedCostVND: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white font-bold text-emerald-700 outline-none"
                  />
                </div>
              </div>

              {/* Macro & Thời gian */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Calo (kcal)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.totalCalories}
                    onChange={(e) => setForm({ ...form, totalCalories: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Đạm (g)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.totalProteinG}
                    onChange={(e) => setForm({ ...form, totalProteinG: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Carb (g)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.totalCarbsG}
                    onChange={(e) => setForm({ ...form, totalCarbsG: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Béo (g)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.totalFatG}
                    onChange={(e) => setForm({ ...form, totalFatG: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phút nấu</label>
                  <input
                    type="number"
                    min={1}
                    value={form.cookingTimeMinutes}
                    onChange={(e) => setForm({ ...form, cookingTimeMinutes: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white outline-none"
                  />
                </div>
              </div>

              {/* 2 Ô tích phân loại chế độ ăn: Món Chay & Món Dành Cho Gym (nếu không tích cả 2 -> Món Bình Thường) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                <label className="inline-flex items-start gap-2.5 text-xs sm:text-sm font-bold text-emerald-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.isVegetarian}
                    onChange={(e) => setForm({ ...form, isVegetarian: e.target.checked })}
                    className="mt-0.5 w-4 h-4 rounded accent-emerald-600 shrink-0"
                  />
                  <div>
                    <span className="block">🌱 Món Chay</span>
                    <span className="text-[11px] font-medium text-slate-500">Phù hợp lịch ăn chay Mùng 1 &amp; Rằm Âm lịch</span>
                  </div>
                </label>

                <label className="inline-flex items-start gap-2.5 text-xs sm:text-sm font-bold text-teal-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.isGymFriendly}
                    onChange={(e) => setForm({ ...form, isGymFriendly: e.target.checked })}
                    className="mt-0.5 w-4 h-4 rounded accent-teal-600 shrink-0"
                  />
                  <div>
                    <span className="block">🏋️ Món Dành Cho Gym / Eat Clean</span>
                    <span className="text-[11px] font-medium text-slate-500">Giàu đạm nạc, kiểm soát dầu mỡ (Bỏ tích = Món thường)</span>
                  </div>
                </label>
              </div>

              {/* Danh sách Nguyên liệu */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">Nguyên liệu định lượng</label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        ingredients: [...prev.ingredients, { name: '', amount: 100, unit: 'g', notes: '' }],
                      }))
                    }
                    className="text-xs text-emerald-600 hover:text-emerald-700 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Thêm dòng nguyên liệu
                  </button>
                </div>

                <div className="space-y-2">
                  {form.ingredients.map((ing, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs sm:text-sm">
                      <input
                        type="text"
                        placeholder="Tên nguyên liệu"
                        value={ing.name}
                        onChange={(e) => {
                          const next = [...form.ingredients];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setForm({ ...form, ingredients: next });
                        }}
                        className="col-span-5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white outline-none"
                      />
                      <input
                        type="number"
                        placeholder="SL"
                        value={ing.amount}
                        onChange={(e) => {
                          const next = [...form.ingredients];
                          next[idx] = { ...next[idx], amount: e.target.value };
                          setForm({ ...form, ingredients: next });
                        }}
                        className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white outline-none"
                      />
                      <input
                        type="text"
                        placeholder="ĐVT"
                        value={ing.unit}
                        onChange={(e) => {
                          const next = [...form.ingredients];
                          next[idx] = { ...next[idx], unit: e.target.value };
                          setForm({ ...form, ingredients: next });
                        }}
                        className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Ghi chú"
                        value={ing.notes || ''}
                        onChange={(e) => {
                          const next = [...form.ingredients];
                          next[idx] = { ...next[idx], notes: e.target.value };
                          setForm({ ...form, ingredients: next });
                        }}
                        className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (form.ingredients.length <= 1) return;
                          setForm({ ...form, ingredients: form.ingredients.filter((_, i) => i !== idx) });
                        }}
                        className="col-span-1 p-2 text-rose-500 hover:bg-rose-50 rounded-xl cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 mx-auto" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Hướng dẫn nấu */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Hướng dẫn chế biến từng bước *</label>
                <textarea
                  rows={4}
                  required
                  value={form.cookingInstructions}
                  onChange={(e) => setForm({ ...form, cookingInstructions: e.target.value })}
                  placeholder="Bước 1: Sơ chế...&#10;Bước 2: Chế biến..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {editingId ? 'Lưu thay đổi' : 'Lưu món ăn mới'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
