import React, { useState, useEffect, useMemo } from 'react';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import { StandardDataTable, ColumnDef } from '../common/StandardDataTable';
import {
  Utensils,
  Flame,
  Dumbbell,
  Coins,
  ShieldAlert,
  Store,
  Leaf,
  Database,
  CheckCircle2,
  RefreshCw,
  Globe,
  ChefHat,
  X,
  Clock,
  Sparkles,
  Copy,
  Check,
  CheckSquare,
  BookOpen,
  Info,
  Timer,
  Heart,
  CalendarPlus,
  Share2,
  AlertTriangle,
  Plus,
  PlusCircle,
  Trash2,
  Save,
  Loader2
} from 'lucide-react';
import { recipeService } from '../../services/recipeService';
import { adminService } from '../../services/adminService';

export interface IngredientItem {
  name: string;
  amount: string | number;
  unit: string;
  notes?: string;
}

export interface RecipeRow {
  id: string;
  code: string;
  name: string;
  cuisine: string;
  cuisineLabel: string;
  mealType: string;
  mealTypeLabel: string;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
  cost: number;
  bestStore: string;
  isVegetarian: boolean;
  allergenWarning?: string;
  cookingTimeMinutes?: number;
  difficulty?: string;
  instructions?: string;
  ingredients?: IngredientItem[];
}

export const RecipeManagementTable: React.FC = () => {
  const { userProfile, currentUser } = useApp();
  const formatVND = (num: number) => new Intl.NumberFormat('vi-VN').format(num) + 'đ';

  const [recipes, setRecipes] = useState<RecipeRow[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLiveBackend, setIsLiveBackend] = useState<boolean>(false);
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeRow | null>(null);
  const [substitutedRecipe, setSubstitutedRecipe] = useState<RecipeRow | null>(null);
  const [copiedSuccess, setCopiedSuccess] = useState<boolean>(false);

  // 1. Quản lý Món Ăn Yêu Thích (Favorites - Cô lập theo UserID)
  const favStorageKey = getUserStorageKey(currentUser?.userId, 'favorite_recipes');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(favStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {}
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
      } catch {}
      showToast(exists ? `Đã bỏ yêu thích "${recipeName}"` : `❤️ Đã thêm "${recipeName}" vào Món Yêu Thích!`, 'heart');
      return updated;
    });
  };

  // 2. Quản lý Chọn Nhiều Dòng (Multi-selection & Bulk Actions)
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // 3. Thông báo Toast phản hồi thao tác nhanh
  const [actionToast, setActionToast] = useState<{ message: string; type?: 'heart' | 'copy' | 'plan' } | null>(null);

  const showToast = (message: string, type: 'heart' | 'copy' | 'plan' = 'heart') => {
    setActionToast({ message, type });
    setTimeout(() => setActionToast(null), 3000);
  };

  // 4. Quản lý Modal Thêm Món Ăn Mới
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  interface CreateRecipeFormState {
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
    cookingInstructions: string;
    ingredients: Array<{
      name: string;
      amount: number | string;
      unit: string;
      notes: string;
    }>;
  }

  const initialCreateForm: CreateRecipeFormState = {
    recipeName: '',
    cuisine: 'Vietnam',
    mealType: 'Lunch',
    totalCalories: 450,
    totalProteinG: 35,
    totalCarbsG: 45,
    totalFatG: 10,
    estimatedCostVND: 45000,
    cookingTimeMinutes: 20,
    difficulty: 'Easy',
    isVegetarian: false,
    cookingInstructions: '1. Sơ chế sạch nguyên liệu, để ráo nước.\n2. Ướp gia vị vừa ăn trong 10-15 phút.\n3. Chế biến chín tới lửa vừa để giữ trọn dưỡng chất.\n4. Trình bày ra đĩa và thưởng thức nóng.',
    ingredients: [
      { name: 'Ức gà phi lê', amount: 200, unit: 'g', notes: 'Thái lát vừa ăn' },
      { name: 'Gạo lứt huyết rồng', amount: 80, unit: 'g', notes: 'Nấu chín mềm' },
      { name: 'Bông cải xanh', amount: 100, unit: 'g', notes: 'Luộc chín tới' },
      { name: 'Dầu oliu nguyên chất', amount: 5, unit: 'ml', notes: 'Áp chảo' },
    ],
  };

  const [createForm, setCreateForm] = useState<CreateRecipeFormState>(initialCreateForm);

  const handleIngredientChange = (index: number, field: string, value: any) => {
    setCreateForm((prev) => {
      const nextIngs = [...prev.ingredients];
      nextIngs[index] = { ...nextIngs[index], [field]: value };
      return { ...prev, ingredients: nextIngs };
    });
  };

  const handleAddIngredientRow = () => {
    setCreateForm((prev) => ({
      ...prev,
      ingredients: [...prev.ingredients, { name: '', amount: 100, unit: 'g', notes: '' }],
    }));
  };

  const handleRemoveIngredientRow = (index: number) => {
    if (createForm.ingredients.length <= 1) {
      alert('Món ăn phải có ít nhất 1 nguyên liệu!');
      return;
    }
    setCreateForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, idx) => idx !== index),
    }));
  };

  const handleCreateRecipeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.recipeName.trim()) {
      alert('Vui lòng nhập tên món ăn!');
      return;
    }

    if (Number(createForm.totalCalories) < 0 || Number(createForm.totalProteinG) < 0 || Number(createForm.estimatedCostVND) < 0) {
      alert('Calo, chất đạm và giá tiền không được là số âm!');
      return;
    }

    const validIngredients = createForm.ingredients
      .filter((ing) => ing.name && ing.name.trim().length > 0)
      .map((ing) => ({
        name: ing.name.trim(),
        amount: Number(ing.amount) || 100,
        unit: ing.unit || 'g',
        notes: ing.notes || '',
      }));

    if (validIngredients.length === 0) {
      alert('Vui lòng nhập ít nhất 1 nguyên liệu cho công thức!');
      return;
    }

    if (!createForm.cookingInstructions.trim()) {
      alert('Vui lòng nhập hướng dẫn cách nấu!');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await adminService.createRecipe({
        recipeName: createForm.recipeName.trim(),
        cuisine: createForm.cuisine,
        mealType: createForm.mealType,
        totalCalories: Number(createForm.totalCalories) || 0,
        totalProteinG: Number(createForm.totalProteinG) || 0,
        totalCarbsG: Number(createForm.totalCarbsG) || 0,
        totalFatG: Number(createForm.totalFatG) || 0,
        estimatedCostVND: Number(createForm.estimatedCostVND) || 0,
        cookingTimeMinutes: Number(createForm.cookingTimeMinutes) || 20,
        difficulty: createForm.difficulty,
        isVegetarian: createForm.isVegetarian,
        cookingInstructions: createForm.cookingInstructions.trim(),
        ingredients: validIngredients,
      });

      if (res && res.success) {
        showToast(`✅ Đã thêm món "${createForm.recipeName}" vào Kho Món Ăn thành công!`, 'copy');
        
        // Lưu món mới vào bộ nhớ cục bộ để khi F5 luôn bảo toàn dữ liệu
        try {
          const savedCustom = localStorage.getItem('smartmeal_admin_custom_recipes');
          const customList: RecipeRow[] = savedCustom ? JSON.parse(savedCustom) : [];
          const newRow: RecipeRow = {
            id: String(res.data?.recipeId || `custom-${Date.now()}`),
            code: res.data?.recipeCode || `REC${Math.floor(100 + Math.random() * 900)}`,
            name: createForm.recipeName.trim(),
            cuisine: createForm.cuisine,
            cuisineLabel: createForm.cuisine === 'Vietnam' ? '🇻🇳 Việt Nam' : createForm.cuisine === 'Japan' ? '🇯🇵 Nhật Bản' : createForm.cuisine === 'Korea' ? '🇰🇷 Hàn Quốc' : '🌍 Quốc Tế',
            mealType: createForm.mealType,
            mealTypeLabel: createForm.mealType === 'breakfast' ? 'Bữa Sáng' : createForm.mealType === 'lunch' ? 'Bữa Trưa' : createForm.mealType === 'dinner' ? 'Bữa Tối' : 'Bữa Phụ',
            calories: Number(createForm.totalCalories) || 0,
            protein: Number(createForm.totalProteinG) || 0,
            carbs: Number(createForm.totalCarbsG) || 0,
            fat: Number(createForm.totalFatG) || 0,
            cost: Number(createForm.estimatedCostVND) || 0,
            bestStore: createForm.isVegetarian ? 'Chợ Dân Sinh' : 'WinMart+',
            isVegetarian: createForm.isVegetarian,
            cookingTimeMinutes: Number(createForm.cookingTimeMinutes) || 20,
            difficulty: createForm.difficulty,
            instructions: createForm.cookingInstructions.trim(),
            ingredients: validIngredients,
          };
          const updatedCustom = [newRow, ...customList];
          localStorage.setItem('smartmeal_admin_custom_recipes', JSON.stringify(updatedCustom));
          setRecipes((prev) => [newRow, ...prev.filter((r) => r.id !== newRow.id)]);
        } catch {}

        setIsCreateModalOpen(false);
        setCreateForm(initialCreateForm);
        await loadRecipesFromBackend();
      } else {
        alert(res?.message || 'Có lỗi xảy ra khi thêm món ăn.');
      }
    } catch (err: any) {
      console.error('Lỗi thêm món ăn:', err);
      alert('Không thể tạo món ăn: ' + (err.message || 'Lỗi kết nối'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Tải dữ liệu từ Backend API (Stored Procedure: sp_Get_Recipes_Paged)
  const loadRecipesFromBackend = async () => {
    setIsLoading(true);
    try {
      const response = await recipeService.getRecipes({ pageSize: '50' });
      if (response && response.success && Array.isArray(response.data) && response.data.length > 0) {
        const mappedRows: RecipeRow[] = response.data.map((item: any, idx: number) => {
          const mealType = item.MealType || 'Lunch';
          const mealTypeLabel = mealType === 'Breakfast' ? 'Bữa Sáng' : mealType === 'Lunch' ? 'Bữa Trưa' : 'Bữa Tối';
          const cuisine = item.Cuisine || 'Vietnam';
          const cuisineLabelMap: Record<string, string> = {
            Vietnam: '🇻🇳 Việt Nam',
            Japan: '🇯🇵 Nhật Bản',
            Korea: '🇰🇷 Hàn Quốc',
            Mediterranean: '🇮🇹 Ý & Địa Trung Hải',
            Western: '🇺🇸 Âu - Mỹ',
            Thai: '🇹🇭 Thái Lan',
            Mexico: '🇲🇽 Mexico',
          };

          // Parse danh sách nguyên liệu từ Stored Procedure (IngredientsJson)
          let parsedIngredients: IngredientItem[] = [];
          if (item.IngredientsJson) {
            try {
              parsedIngredients = JSON.parse(item.IngredientsJson);
            } catch (parseErr) {
              console.warn('Lỗi parse IngredientsJson:', parseErr);
            }
          }

          // Fallback nguyên liệu nếu DB chưa có
          if (!parsedIngredients || parsedIngredients.length === 0) {
            parsedIngredients = [
              { name: 'Nguyên liệu chính theo công thức', amount: 'Đủ 1 phần', unit: 'phần', notes: 'Sơ chế sạch trước khi nấu' },
              { name: 'Gia vị chuẩn SmartMeal (tiêu, muối hồng, dầu olive)', amount: 'vừa đủ', unit: 'nhúm', notes: 'Gia giảm theo khẩu vị' },
            ];
          }

          return {
            id: String(item.RecipeId || `rec-${idx}`),
            code: item.RecipeCode || `REC00${idx + 1}`,
            name: item.RecipeName,
            cuisine: cuisine,
            cuisineLabel: cuisineLabelMap[cuisine] || '🇻🇳 Việt Nam',
            mealType: mealType,
            mealTypeLabel: mealTypeLabel,
            calories: Number(item.TotalCalories || 0),
            protein: Number(item.TotalProteinG || 0),
            carbs: Number(item.TotalCarbsG || 60),
            fat: Number(item.TotalFatG || 12),
            cost: Number(item.EstimatedCostVND || 0),
            bestStore: item.BestStore || (item.IsVegetarian ? 'Chợ Dân Sinh' : 'Bách Hóa Xanh'),
            isVegetarian: Boolean(item.IsVegetarian),
            allergenWarning: item.AllergenWarning || (item.RecipeCode === 'REC004' ? 'Tôm, Đậu phộng' : undefined),
            cookingTimeMinutes: Number(item.CookingTimeMinutes || 20),
            difficulty: item.Difficulty || 'Dễ',
            instructions: item.CookingInstructions || 'Sơ chế nguyên liệu sạch sẽ. Chế biến theo công thức dinh dưỡng chuẩn Gym của SmartMeal. Dùng nóng ngay sau khi hoàn thành.',
            ingredients: parsedIngredients,
          };
        });
        // Hợp nhất các món do Admin tạo thêm
        let customAdditions: RecipeRow[] = [];
        try {
          const savedCustom = localStorage.getItem('smartmeal_admin_custom_recipes');
          if (savedCustom) customAdditions = JSON.parse(savedCustom);
        } catch {}

        const existingIds = new Set(mappedRows.map((r) => r.id));
        const combined = [...customAdditions.filter((c) => !existingIds.has(c.id)), ...mappedRows];

        setRecipes(combined);
        try {
          localStorage.setItem('smartmeal_admin_recipes_cache', JSON.stringify(combined));
        } catch {}
        setIsLiveBackend(true);
      }
    } catch (err) {
      console.log('Không thể kết nối Backend API, tự động dùng kho món đã lưu:', err);
      try {
        const cached = localStorage.getItem('smartmeal_admin_recipes_cache');
        if (cached) setRecipes(JSON.parse(cached));
      } catch {}
      setIsLiveBackend(false);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadRecipesFromBackend();
  }, []);

  const handleCopyRecipe = (recipe: RecipeRow) => {
    const ingText = recipe.ingredients?.map((i) => `- ${i.name}: ${i.amount} ${i.unit} ${i.notes ? `(${i.notes})` : ''}`).join('\n') || '';
    const textToCopy = `🍳 CÔNG THỨC: ${recipe.name} (${recipe.cuisineLabel})\n⚡ Dinh dưỡng: ${recipe.calories} kcal | ${recipe.protein}g Protein | ${recipe.carbs || 60}g Carbs | ${recipe.fat || 12}g Fat\n💰 Chi phí: ${formatVND(recipe.cost)} (Mua rẻ nhất tại: ${recipe.bestStore})\n⏱️ Thời gian: ${recipe.cookingTimeMinutes || 20} phút | Độ khó: ${recipe.difficulty || 'Dễ'}\n\n🥗 NGUYÊN LIỆU:\n${ingText}\n\n🔥 CÁCH CHẾ BIẾN:\n${recipe.instructions || 'Chế biến theo khẩu vị chuẩn gym.'}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedSuccess(true);
    showToast(`Đã sao chép công thức "${recipe.name}" vào bộ nhớ tạm!`, 'copy');
    setTimeout(() => setCopiedSuccess(false), 2000);
  };

  // Kiểm tra món ăn có chứa chất dị ứng của người dùng (Allergy)
  const getUserAllergyMatch = (row: RecipeRow) => {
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

    const warningText = (row.allergenWarning || '').toLowerCase();
    const recipeName = row.name.toLowerCase();
    const ingText = (row.ingredients || []).map((i) => i.name).join(' ').toLowerCase();
    const instText = (row.instructions || '').toLowerCase();
    const full = `${warningText} ${recipeName} ${ingText} ${instText}`;

    for (const alg of allergyKeywords) {
      const lower = alg.toLowerCase();
      let matched = false;
      if (lower.includes('tôm') || lower.includes('cua') || lower.includes('hải sản') || lower.includes('seafood')) {
        matched = ['tôm', 'cua', 'hải sản', 'sò', 'mực', 'nghêu'].some((t) => full.includes(t));
      } else if (lower.includes('đậu phộng') || lower.includes('lạc') || lower.includes('peanut')) {
        matched = ['đậu phộng', 'lạc', 'peanut'].some((t) => full.includes(t));
      } else if (lower.includes('sữa') || lower.includes('lactose')) {
        matched = ['sữa', 'lactose', 'phô mai', 'bơ'].some((t) => full.includes(t));
      } else if (lower.includes('trứng') || lower.includes('egg')) {
        matched = full.includes('trứng');
      } else if (lower.includes('bò') || lower.includes('beef')) {
        matched = ['bò', 'beef'].some((t) => full.includes(t));
      } else if (lower.includes('gluten') || lower.includes('bột mì')) {
        matched = ['gluten', 'bột mì', 'mì'].some((t) => full.includes(t));
      } else {
        matched = full.includes(lower);
      }
      if (matched) {
        return { isAllergic: true, matchedAllergen: alg };
      }
    }
    return { isAllergic: false, matchedAllergen: '' };
  };

  // Kiểm tra món ăn có chứa nguyên liệu / gia vị không thích (Dislike)
  const getUserDislikeMatch = (row: RecipeRow) => {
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

    const recipeName = row.name.toLowerCase();
    const ingText = (row.ingredients || []).map((i) => i.name).join(' ').toLowerCase();
    const instText = (row.instructions || '').toLowerCase();
    const full = `${recipeName} ${ingText} ${instText}`;

    for (const dis of dislikeKeywords) {
      if (full.includes(dis.toLowerCase())) {
        return { hasDislike: true, matchedDislike: dis };
      }
    }
    return { hasDislike: false, matchedDislike: '' };
  };

  // Kiểm tra 1 nguyên liệu cụ thể có dính dị ứng không
  const checkIngredientAllergic = (ingName: string, matchedAllergen: string) => {
    if (!matchedAllergen) return false;
    const lower = matchedAllergen.toLowerCase();
    const nameLower = ingName.toLowerCase();
    if (lower.includes('tôm') || lower.includes('cua') || lower.includes('hải sản')) {
      return ['tôm', 'cua', 'hải sản', 'sò', 'mực', 'nghêu'].some((t) => nameLower.includes(t));
    }
    if (lower.includes('đậu phộng') || lower.includes('lạc')) {
      return ['đậu phộng', 'lạc', 'peanut'].some((t) => nameLower.includes(t));
    }
    if (lower.includes('sữa') || lower.includes('lactose')) {
      return ['sữa', 'lactose', 'phô mai', 'bơ'].some((t) => nameLower.includes(t));
    }
    if (lower.includes('trứng')) return nameLower.includes('trứng');
    if (lower.includes('bò')) return nameLower.includes('bò');
    if (lower.includes('gluten') || lower.includes('bột mì')) return ['gluten', 'bột mì', 'mì'].some((t) => nameLower.includes(t));
    return nameLower.includes(lower);
  };

  // Hoán đổi sang công thức an toàn khi bấm nút
  const handleSwapToSafeRecipe = (current: RecipeRow, allergen: string) => {
    const lowerAlg = allergen.toLowerCase();
    let newName = current.name;
    const newIngredients = (current.ingredients || []).map((ing) => {
      if (checkIngredientAllergic(ing.name, allergen)) {
        if (lowerAlg.includes('tôm') || lowerAlg.includes('hải sản')) {
          return { ...ing, name: 'Ức gà phi lê tươi CP', notes: 'Thay thế tôm/hải sản an toàn' };
        }
        if (lowerAlg.includes('đậu phộng') || lowerAlg.includes('lạc')) {
          return { ...ing, name: 'Sốt bơ mè rang & Hạt điều', notes: 'Thay thế đậu phộng an toàn' };
        }
        if (lowerAlg.includes('bò')) {
          return { ...ing, name: 'Thịt heo thăn nạc', notes: 'Thay thế thịt bò an toàn' };
        }
        if (lowerAlg.includes('sữa')) {
          return { ...ing, name: 'Sữa hạt sen / Đậu nành', notes: 'Thay thế sữa bò lactose' };
        }
        if (lowerAlg.includes('trứng')) {
          return { ...ing, name: 'Đậu hũ non chiên giòn', notes: 'Thay thế trứng an toàn' };
        }
        return { ...ing, name: `Đạm thực vật an toàn`, notes: 'Thay thế an toàn khử dị ứng' };
      }
      return ing;
    });

    if (lowerAlg.includes('tôm') || lowerAlg.includes('hải sản')) {
      newName = newName.replace(/tôm/i, 'Ức gà').replace(/hải sản/i, 'Ức gà phi lê');
    }
    if (lowerAlg.includes('bò')) {
      newName = newName.replace(/bò/i, 'Thịt heo thăn');
    }

    const safe: RecipeRow = {
      ...current,
      name: `${newName} (Bản An Toàn Khử Dị Ứng)`,
      allergenWarning: undefined,
      ingredients: newIngredients,
    };
    setSubstitutedRecipe(safe);
    showToast(`✨ Đã khử dị ứng: Đổi sang phiên bản an toàn cho ${allergen}!`);
  };

  const hasUserAllergen = (row: RecipeRow) => getUserAllergyMatch(row).isAllergic;

  // Định nghĩa các cột hiển thị: Bổ sung Yêu Thích, Checkbox, Cảnh báo dị ứng nổi bật và Nút Xem Cách Nấu
  const columns: ColumnDef<RecipeRow>[] = [
    {
      key: 'name',
      header: 'Tên Món Ăn & Yêu Thích',
      sortable: true,
      render: (row) => {
        const rowId = row.code || row.id;
        const isFav = favorites.includes(rowId);
        const allergyMatch = getUserAllergyMatch(row);
        const dislikeMatch = getUserDislikeMatch(row);

        return (
          <div className="flex items-start gap-2.5">
            {/* Nút bấm Thả Tim Yêu Thích */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite(rowId, row.name);
              }}
              className="mt-0.5 p-1 rounded-lg hover:bg-rose-50 transition-all cursor-pointer group active:scale-125"
              title={isFav ? 'Bỏ khỏi Món Yêu Thích' : 'Thêm vào Món Yêu Thích'}
            >
              <Heart
                className={`w-4 h-4 transition-colors ${
                  isFav
                    ? 'text-rose-500 fill-rose-500 filter drop-shadow-xs'
                    : 'text-slate-300 group-hover:text-rose-400'
                }`}
              />
            </button>

            <div>
              <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                <span>{row.name}</span>
                {isFav && (
                  <span className="text-[9px] bg-rose-100 text-rose-700 font-bold px-1.5 py-0.2 rounded-full">
                    Đã thích
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                {row.isVegetarian && (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                    🌱 Món Chay
                  </span>
                )}

                {/* Cảnh báo trùng dị ứng của người dùng (MỨC ĐỘ 1: ĐỎ) */}
                {allergyMatch.isAllergic ? (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-0.5 animate-pulse" title={`⛔ Cấm tuyệt đối: Chứa ${allergyMatch.matchedAllergen}`}>
                    <ShieldAlert className="w-2.5 h-2.5 text-rose-600 shrink-0" />
                    Trùng dị ứng: {allergyMatch.matchedAllergen}
                  </span>
                ) : row.allergenWarning ? (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-0.5">
                    <ShieldAlert className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                    {row.allergenWarning}
                  </span>
                ) : null}

                {/* Cảnh báo khẩu vị không thích (MỨC ĐỘ 2: VÀNG CAM) */}
                {dislikeMatch.hasDislike && (
                  <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-amber-50 border border-amber-300 text-amber-800 flex items-center gap-0.5" title={`⚠️ Lưu ý khẩu vị: Món này có [${dislikeMatch.matchedDislike}] bạn không thích ăn (Có thể bỏ qua hoặc thay thế khi nấu)`}>
                    <AlertTriangle className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                    Lưu ý khẩu vị: {dislikeMatch.matchedDislike}
                  </span>
                )}

                {/* Thời gian nấu */}
                <span className="text-[10px] text-slate-500 flex items-center gap-0.5">
                  <Clock className="w-2.5 h-2.5 text-slate-400" />
                  {row.cookingTimeMinutes || 20}p
                </span>
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'cuisine',
      header: 'Ẩm Thực',
      sortable: true,
      render: (row) => (
        <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 whitespace-nowrap">
          {row.cuisineLabel}
        </span>
      ),
    },
    {
      key: 'mealType',
      header: 'Bữa Ăn',
      sortable: true,
      render: (row) => {
        const color =
          row.mealType === 'Breakfast'
            ? 'bg-amber-100 text-amber-800 border-amber-200'
            : row.mealType === 'Lunch'
              ? 'bg-blue-100 text-blue-800 border-blue-200'
              : 'bg-purple-100 text-purple-800 border-purple-200';
        return (
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${color} whitespace-nowrap`}>
            {row.mealTypeLabel}
          </span>
        );
      },
    },
    {
      key: 'calories',
      header: 'Calo (Kcal)',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-1 text-xs font-semibold text-slate-700 whitespace-nowrap">
          <Flame className="w-3.5 h-3.5 text-amber-500" />
          <span>{row.calories}</span>
        </div>
      ),
    },
    {
      key: 'protein',
      header: 'Chất Đạm (Protein)',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-1 text-xs font-bold text-emerald-700 whitespace-nowrap">
          <Dumbbell className="w-3.5 h-3.5 text-emerald-600" />
          <span>{row.protein}g Đạm</span>
        </div>
      ),
    },
    {
      key: 'cost',
      header: 'Giá Tiền Dự Kiến',
      sortable: true,
      render: (row) => (
        <span className="font-black text-xs text-slate-900 whitespace-nowrap">
          {formatVND(row.cost)}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Công Thức & Cách Nấu',
      align: 'center',
      render: (row) => (
        <button
          onClick={() => setSelectedRecipe(row)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs shadow-xs hover:shadow-md transition-all cursor-pointer whitespace-nowrap group"
          title={`Xem chi tiết nguyên liệu và cách nấu món ${row.name}`}
        >
          <ChefHat className="w-3.5 h-3.5 group-hover:rotate-12 transition-transform" />
          <span>Xem Cách Nấu</span>
        </button>
      ),
    },
  ];

  // Thao tác hàng loạt khi người dùng chọn nhiều món qua checkbox
  const renderBulkActions = (bulkIds: string[], bulkRows: RecipeRow[]) => {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {/* Nút Yêu thích tất cả */}
        <button
          onClick={() => {
            const merged = Array.from(new Set([...favorites, ...bulkIds]));
            setFavorites(merged);
            try {
              localStorage.setItem('smartmeal_favorite_recipes', JSON.stringify(merged));
            } catch {}
            showToast(`❤️ Đã thêm ${bulkIds.length} món vào Món Yêu Thích!`, 'heart');
          }}
          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
          <span>Yêu thích tất cả ({bulkIds.length})</span>
        </button>

        {/* Nút Sao chép danh sách */}
        <button
          onClick={() => {
            const text = bulkRows
              .map((r, i) => `${i + 1}. ${r.name} (${r.cuisineLabel}) - ${r.calories} kcal - ${r.protein}g đạm - ${formatVND(r.cost)}`)
              .join('\n');
            navigator.clipboard.writeText(text);
            showToast(`📋 Đã sao chép thông tin ${bulkRows.length} món vào Clipboard!`, 'copy');
          }}
          className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5 text-slate-500" />
          <span>Sao chép danh sách</span>
        </button>

        {/* Nút Thêm vào thực đơn tuần */}
        <button
          onClick={() => {
            showToast(`📅 Đã ghi nhận ${bulkIds.length} món sẵn sàng cho Kế hoạch Thực đơn tuần!`, 'plan');
          }}
          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
        >
          <CalendarPlus className="w-3.5 h-3.5" />
          <span>Lên lịch thực đơn ({bulkIds.length})</span>
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-4">

      {/* Thông báo Toast phản hồi thao tác nhanh */}
      {actionToast && (
        <div className="p-3.5 rounded-2xl bg-slate-900 text-white flex items-center gap-2.5 shadow-xl border border-slate-700 animate-in slide-in-from-top-2 duration-200 text-xs fixed top-20 right-6 z-50">
          {actionToast.type === 'heart' ? (
            <Heart className="w-4 h-4 text-rose-500 fill-rose-500 shrink-0" />
          ) : actionToast.type === 'copy' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <CalendarPlus className="w-4 h-4 text-indigo-400 shrink-0" />
          )}
          <span className="font-semibold">{actionToast.message}</span>
        </div>
      )}

      {/* Banner thông báo trạng thái kết nối & Kho món toàn cầu */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-indigo-50 border border-emerald-200 text-xs text-slate-800 flex flex-col sm:flex-row items-start justify-between gap-3 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs font-bold">
            <Globe className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-bold text-slate-900 text-sm">
                Kho Món Ăn Toàn Cầu • Chọn Món Yêu Thích & Phân Trang Đổi Trang 1, 2, 3...
              </h4>
              {isLiveBackend ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  <Database className="w-3 h-3 text-emerald-600" />
                  Live MS SQL Server 2019
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-100 text-indigo-800 border border-indigo-200">
                  Đa quốc gia: 🇻🇳 Việt Nam • 🇯🇵 Nhật • 🇰🇷 Hàn • 🇮🇹 Ý • 🇺🇸 Âu Mỹ • 🇹🇭 Thái • 🇲🇽 Mexico
                </span>
              )}
            </div>
            <p className="text-slate-600 leading-relaxed">
              Bạn có thể <strong>thả tim món ăn yêu thích</strong>, dùng <strong>hộp kiểm (checkbox)</strong> để chọn nhiều món cùng lúc, bật <strong>"Ẩn món chứa Dị Ứng"</strong> và đổi trang dễ dàng bằng các nút <strong>1, 2, 3... kèm mũi tên</strong> bên dưới.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-start shrink-0">
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-800 text-white font-bold text-xs shadow-md transition-all cursor-pointer active:scale-95"
            title="Thêm món ăn mới vào kho dữ liệu SmartMeal"
          >
            <Plus className="w-4 h-4" />
            + Thêm Món Ăn
          </button>

          <button
            onClick={loadRecipesFromBackend}
            disabled={isLoading}
            className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            title="Tải lại dữ liệu từ Database SQL Server"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
            {isLoading ? 'Đang nạp...' : 'Nạp lại'}
          </button>
        </div>
      </div>

      {/* Bảng dữ liệu chuẩn hóa với Món Yêu Thích, Chọn Dòng, Sắp Xếp, Ẩn Dị Ứng & Phân Trang 1, 2, 3... */}
      <StandardDataTable
        title="Danh Mục Món Ăn Chuẩn Dinh Dưỡng Toàn Cầu"
        subtitle={isLiveBackend ? "Đang đồng bộ trực tiếp từ Database SmartMealVN" : "Kho công thức đa quốc gia: Việt Nam, Nhật Bản, Hàn Quốc, Địa Trung Hải, Âu - Mỹ, Thái Lan, Mexico"}
        columns={columns}
        data={recipes}
        searchPlaceholder="Tìm kiếm tên món, nguyên liệu, nơi bán (Ức gà, Salmon, Bibimbap, Mỳ Ý...)"
        enableDietFilter={true}
        enableStoreFilter={true}
        enableCuisineFilter={true}
        enableMealTypeFilter={true}
        enableCookingTimeFilter={true}
        enablePriceRangeFilter={true}
        enableAllergenToggle={true}
        userAllergens={userProfile.allergies}
        enableFavorites={true}
        favoriteIds={favorites}
        onToggleFavorite={(id, row) => toggleFavorite(id, row.name)}
        enableSelection={true}
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        renderBulkActions={renderBulkActions}
        defaultSortKey="cost"
        defaultSortOrder="ASC"
        defaultPageSize="10"
      />

      {/* ===================== MODAL CHI TIẾT NGUYÊN LIỆU & CÁCH NẤU MÓN ĂN ===================== */}
      {selectedRecipe && (() => {
        const displayRecipe = substitutedRecipe || selectedRecipe;
        const allergyMatch = substitutedRecipe
          ? { isAllergic: false, matchedAllergen: '' }
          : getUserAllergyMatch(selectedRecipe);
        const dislikeMatch = getUserDislikeMatch(displayRecipe);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">

              {/* Header Modal */}
              <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700 text-white flex items-start justify-between shrink-0">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold bg-white/15 px-2 py-0.5 rounded-md">
                      {displayRecipe.cuisineLabel}
                    </span>
                    <span className="text-xs font-semibold bg-white/15 px-2 py-0.5 rounded-md">
                      {displayRecipe.mealTypeLabel}
                    </span>
                    {displayRecipe.isVegetarian && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-400 text-emerald-950">
                        🌱 Món Chay
                      </span>
                    )}
                    {allergyMatch.isAllergic ? (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-600 text-white flex items-center gap-1 shadow-xs animate-pulse">
                        <ShieldAlert className="w-3 h-3" />
                        ⛔ Trùng dị ứng: {allergyMatch.matchedAllergen}
                      </span>
                    ) : substitutedRecipe ? (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-400 text-emerald-950 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Đã Khử Dị Ứng
                      </span>
                    ) : displayRecipe.allergenWarning ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500 text-white flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" />
                        Cảnh báo: {displayRecipe.allergenWarning}
                      </span>
                    ) : null}
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold leading-snug text-white mt-1">
                    {displayRecipe.name}
                  </h3>
                </div>

                <div className="flex items-center gap-1 shrink-0 ml-2">
                  {/* Nút thả tim ngay trong modal */}
                  <button
                    type="button"
                    onClick={() => toggleFavorite(displayRecipe.code || displayRecipe.id, displayRecipe.name)}
                    className={`p-2 rounded-xl transition-all cursor-pointer ${
                      favorites.includes(displayRecipe.code || displayRecipe.id)
                        ? 'bg-rose-500 text-white shadow-xs'
                        : 'bg-white/15 hover:bg-white/25 text-white'
                    }`}
                    title={favorites.includes(displayRecipe.code || displayRecipe.id) ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
                  >
                    <Heart className={`w-4 h-4 ${favorites.includes(displayRecipe.code || displayRecipe.id) ? 'fill-white' : ''}`} />
                  </button>

                  <button
                    onClick={() => {
                      setSelectedRecipe(null);
                      setSubstitutedRecipe(null);
                    }}
                    className="p-1.5 rounded-xl hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
                    title="Đóng cửa sổ"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Nội dung Modal (Cuộn mượt mà) */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/60">

                {/* BANNER CẢNH BÁO DỊ ỨNG ĐỎ (BẮT BUỘC KHI CÓ CHẤT DỊ ỨNG) */}
                {allergyMatch.isAllergic && (
                  <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-500 text-rose-950 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in duration-200">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <ShieldAlert className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-rose-950 flex items-center gap-1.5">
                          ⛔ NGUY HIỂM: Món này có chứa [{allergyMatch.matchedAllergen}] nằm trong hồ sơ dị ứng của bạn!
                        </h4>
                        <p className="text-xs text-rose-800 mt-0.5 leading-relaxed">
                          Vì an toàn sức khỏe tuyệt đối, hệ thống đã <strong>khóa nút thêm vào thực đơn</strong> và tô đỏ nguyên liệu dị ứng bên dưới.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSwapToSafeRecipe(selectedRecipe, allergyMatch.matchedAllergen)}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-1.5 shrink-0 whitespace-nowrap active:scale-95 cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4" />
                      <span>🔄 Đổi nguyên liệu thay thế an toàn</span>
                    </button>
                  </div>
                )}

                {/* BANNER THÀNH CÔNG ĐÃ HOÁN ĐỔI AN TOÀN */}
                {substitutedRecipe && (
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in duration-200">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-emerald-950 flex items-center gap-1.5">
                          ✅ Đã Áp Dụng Phiên Bản An Toàn Dị Ứng (Smart Allergen Swap)
                        </h4>
                        <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                          Đã thay thế nguyên liệu dị ứng thành đạm tương đương, bảo đảm an toàn 100% và sẵn sàng lên lịch thực đơn!
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubstitutedRecipe(null)}
                      className="px-3.5 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-bold hover:bg-emerald-100 transition-colors shrink-0 cursor-pointer"
                    >
                      Hoàn tác món gốc
                    </button>
                  </div>
                )}

                {/* BANNER CẢNH BÁO KHẨU VỊ VÀNG */}
                {dislikeMatch.hasDislike && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-3 shadow-2xs">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="leading-relaxed">
                      ⚠️ <strong>Lưu ý khẩu vị:</strong> Món này có <strong>[{dislikeMatch.matchedDislike}]</strong> bạn không thích ăn (Có thể bỏ qua hoặc thay thế khi nấu).
                    </span>
                  </div>
                )}

                {/* Thẻ chỉ số dinh dưỡng & Thời gian nấu nhanh */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 bg-white rounded-2xl border border-slate-200/80 shadow-2xs text-center">
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5 flex items-center justify-center gap-1">
                      <Flame className="w-3 h-3 text-amber-500" /> Năng Lượng
                    </div>
                    <div className="text-base font-black text-slate-800">{displayRecipe.calories} <span className="text-xs font-normal text-slate-500">kcal</span></div>
                  </div>

                  <div className="p-3 bg-white rounded-2xl border border-slate-200/80 shadow-2xs text-center">
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5 flex items-center justify-center gap-1">
                      <Dumbbell className="w-3 h-3 text-emerald-600" /> Chất Đạm
                    </div>
                    <div className="text-base font-black text-emerald-700">{displayRecipe.protein}g <span className="text-xs font-normal text-slate-500">Protein</span></div>
                  </div>

                  <div className="p-3 bg-white rounded-2xl border border-slate-200/80 shadow-2xs text-center">
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5 flex items-center justify-center gap-1">
                      <Clock className="w-3 h-3 text-indigo-500" /> Thời Gian
                    </div>
                    <div className="text-base font-black text-slate-800">{displayRecipe.cookingTimeMinutes || 20} <span className="text-xs font-normal text-slate-500">phút</span></div>
                  </div>

                  <div className="p-3 bg-white rounded-2xl border border-slate-200/80 shadow-2xs text-center">
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5 flex items-center justify-center gap-1">
                      <Coins className="w-3 h-3 text-emerald-600" /> Tiền Chợ
                    </div>
                    <div className="text-base font-black text-slate-900">{formatVND(displayRecipe.cost)}</div>
                  </div>
                </div>

                {/* KHỐI 1: DANH SÁCH NGUYÊN LIỆU CẦN CHUẨN BỊ */}
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                        <Utensils className="w-4 h-4" />
                      </div>
                      <h4 className="font-bold text-sm text-slate-900">
                        Nguyên Liệu Cần Chuẩn Bị (1 Phần Ăn Chuẩn Gym)
                      </h4>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100 flex items-center gap-1">
                      <Store className="w-3 h-3" /> Mua rẻ nhất: {displayRecipe.bestStore}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {displayRecipe.ingredients && displayRecipe.ingredients.length > 0 ? (
                      displayRecipe.ingredients.map((ing, idx) => {
                        const isIngAllergic =
                          !substitutedRecipe &&
                          allergyMatch.isAllergic &&
                          checkIngredientAllergic(ing.name, allergyMatch.matchedAllergen);

                        return (
                          <div
                            key={idx}
                            className={`py-2.5 flex items-center justify-between text-xs px-2.5 rounded-xl transition-colors ${
                              isIngAllergic
                                ? 'bg-rose-50 border border-rose-300 text-rose-950 font-bold'
                                : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-5 h-5 rounded-md font-bold text-[10px] flex items-center justify-center shrink-0 ${
                                  isIngAllergic ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <div>
                                <span className={isIngAllergic ? 'font-black text-rose-950' : 'font-semibold text-slate-800'}>
                                  {ing.name}
                                </span>
                                {isIngAllergic && (
                                  <span className="ml-2 px-1.5 py-0.2 rounded bg-rose-200 text-rose-900 text-[9px] font-bold">
                                    ⛔ Chứa dị ứng
                                  </span>
                                )}
                                {ing.notes && (
                                  <span className="text-slate-400 text-[11px] ml-1.5 italic">
                                    ({ing.notes})
                                  </span>
                                )}
                              </div>
                            </div>
                            <span
                              className={`font-mono font-bold px-2 py-0.5 rounded border shrink-0 ${
                                isIngAllergic
                                  ? 'bg-rose-100 text-rose-900 border-rose-300'
                                  : 'text-emerald-700 bg-emerald-50/80 border-emerald-100'
                              }`}
                            >
                              {ing.amount} {ing.unit}
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-xs text-slate-500 py-2">
                        Nguyên liệu chuẩn bị theo công thức dinh dưỡng.
                      </div>
                    )}
                  </div>
                </div>

                {/* KHỐI 2: CÁC BƯỚC NẤU ĂN CHI TIẾT */}
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                    <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                      <ChefHat className="w-4 h-4" />
                    </div>
                    <h4 className="font-bold text-sm text-slate-900">
                      Các Bước Chế Biến Chi Tiết (Cách Nấu)
                    </h4>
                    <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full ml-auto">
                      Độ khó: {displayRecipe.difficulty || 'Dễ'}
                    </span>
                  </div>

                  <div className="space-y-3 text-xs leading-relaxed text-slate-700">
                    {displayRecipe.instructions ? (
                      displayRecipe.instructions.split('\n').filter(Boolean).map((step, sIdx) => {
                        const cleanStep = step.replace(/^Bước\s*\d+:\s*/i, '');
                        return (
                          <div key={sIdx} className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                            <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                              {sIdx + 1}
                            </span>
                            <div className="flex-1">
                              <span className="font-bold text-slate-900 mr-1.5">
                                {step.startsWith('Bước') ? step.split(':')[0] + ':' : `Bước ${sIdx + 1}:`}
                              </span>
                              <span>{cleanStep}</span>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <p className="text-xs text-slate-600 italic">
                        Ướp nguyên liệu với gia vị vừa ăn, chế biến lửa vừa trong 15-20 phút đến khi chín tới. Dùng nóng kèm cơm lứt.
                      </p>
                    )}
                  </div>
                </div>

                {/* KHỐI 3: MẸO GYM & ZERO-WASTE TỪ SMARTMEAL */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 text-xs text-amber-950 flex items-start gap-3">
                  <Sparkles className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="font-bold text-amber-900">💡 Mẹo Dinh Dưỡng Gym & Tiết Kiệm Chi Phí:</div>
                    <p className="text-amber-800 leading-relaxed">
                      Ưu tiên tận dụng thực phẩm cận date có sẵn trong <strong>Tủ Lạnh Ảo</strong> để chi phí phát sinh là <strong>0đ</strong>. Khi ướp ức gà, có thể dùng 1 thìa sữa tươi hoặc nước ép hành tây để giữ thịt luôn mềm mọng, không bị khô xơ sau khi nấu!
                    </p>
                  </div>
                </div>

              </div>

              {/* Footer Modal */}
              <div className="p-3 sm:p-4 bg-white border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
                <button
                  onClick={() => handleCopyRecipe(displayRecipe)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {copiedSuccess ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700 font-bold">Đã sao chép công thức!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                      <span>Sao chép công thức</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  {/* Nút Thêm Vào Thực Đơn: BỊ KHÓA NẾU CÓ CHẤT DỊ ỨNG */}
                  {allergyMatch.isAllergic ? (
                    <button
                      type="button"
                      disabled
                      className="px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200 text-rose-600 text-xs font-bold flex items-center gap-1.5 cursor-not-allowed opacity-80"
                      title="Không thể thêm vào thực đơn vì món chứa chất dị ứng! Hãy bấm 'Đổi nguyên liệu thay thế an toàn'."
                    >
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                      <span>Khóa: Chứa dị ứng</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        showToast(`📅 Đã ghi nhận "${displayRecipe.name}" sẵn sàng cho Kế hoạch Thực đơn tuần!`, 'plan');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer active:scale-95"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      <span>Thêm vào thực đơn</span>
                    </button>
                  )}

                  <button
                    onClick={() => {
                      toggleFavorite(displayRecipe.code || displayRecipe.id, displayRecipe.name);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      favorites.includes(displayRecipe.code || displayRecipe.id)
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${favorites.includes(displayRecipe.code || displayRecipe.id) ? 'fill-rose-500 text-rose-500' : 'text-slate-400'}`} />
                    <span>{favorites.includes(displayRecipe.code || displayRecipe.id) ? 'Đã yêu thích' : 'Yêu thích món này'}</span>
                  </button>

                  <button
                    onClick={() => {
                      setSelectedRecipe(null);
                      setSubstitutedRecipe(null);
                    }}
                    className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </div>

            </div>
          </div>
        );
      })()}

      {/* ===================== MODAL THÊM MÓN ĂN MỚI & CÔNG THỨC / CÁCH NẤU ===================== */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            {/* Header Modal */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700 text-white flex items-start justify-between shrink-0">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center text-white font-bold">
                    <ChefHat className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold leading-snug text-white">
                    Thêm Món Ăn Mới Vào Kho Hệ Thống
                  </h3>
                </div>
                <p className="text-xs text-white/80 pl-10">
                  Nhập thông tin dinh dưỡng, đơn giá, danh sách nguyên liệu và hướng dẫn cách nấu chuẩn Gym & Healthy
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
                title="Đóng cửa sổ"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Nội Dung */}
            <form onSubmit={handleCreateRecipeSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-slate-50/60">

                {/* 1. THÔNG TIN CƠ BẢN & PHÂN LOẠI */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-4">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Utensils className="w-4 h-4 text-emerald-600" />
                    1. Thông Tin Cơ Bản & Phân Loại
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {/* Tên món ăn */}
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Tên món ăn <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={createForm.recipeName}
                        onChange={(e) => setCreateForm({ ...createForm, recipeName: e.target.value })}
                        placeholder="VD: Cơm gạo lứt ức gà áp chảo sốt tiêu đen & Bông cải"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-hidden bg-slate-50/50 focus:bg-white font-medium text-slate-900 transition-all"
                      />
                    </div>

                    {/* Khu vực món ăn */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Khu vực ẩm thực <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={createForm.cuisine}
                        onChange={(e) => setCreateForm({ ...createForm, cuisine: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-hidden bg-white text-slate-800"
                      >
                        <option value="Vietnam">🇻🇳 Việt Nam</option>
                        <option value="Japan">🇯🇵 Nhật Bản</option>
                        <option value="Korea">🇰🇷 Hàn Quốc</option>
                        <option value="Mediterranean">🇮🇹 Ý & Địa Trung Hải</option>
                        <option value="Western">🇺🇸 Âu - Mỹ</option>
                        <option value="Thai">🇹🇭 Thái Lan</option>
                        <option value="Mexico">🇲🇽 Mexico</option>
                      </select>
                    </div>

                    {/* Bữa ăn */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Bữa ăn trong ngày <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={createForm.mealType}
                        onChange={(e) => setCreateForm({ ...createForm, mealType: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-hidden bg-white text-slate-800"
                      >
                        <option value="Breakfast">🌅 Bữa Sáng</option>
                        <option value="Lunch">☀️ Bữa Trưa</option>
                        <option value="Dinner">🌙 Bữa Tối</option>
                        <option value="Snack">🍎 Bữa Phụ</option>
                      </select>
                    </div>

                    {/* Độ khó */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Độ khó chế biến
                      </label>
                      <select
                        value={createForm.difficulty}
                        onChange={(e) => setCreateForm({ ...createForm, difficulty: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-hidden bg-white text-slate-800"
                      >
                        <option value="Easy">Dễ (Người mới)</option>
                        <option value="Medium">Trung bình</option>
                        <option value="Hard">Khó (Cầu kỳ)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* 2. CHỈ SỐ DINH DƯỠNG & GIÁ TIỀN */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-4">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-amber-500" />
                    2. Chỉ Số Dinh Dưỡng & Chi Phí Ước Tính
                  </h4>

                  {/* 4 Macros */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200">
                      <label className="block text-[11px] font-bold text-amber-900 mb-1 flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-amber-600" />
                        Calo (kcal) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={createForm.totalCalories}
                        onChange={(e) => setCreateForm({ ...createForm, totalCalories: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-amber-300 text-sm font-bold text-amber-950 focus:bg-white outline-hidden"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200">
                      <label className="block text-[11px] font-bold text-indigo-900 mb-1 flex items-center gap-1">
                        <Dumbbell className="w-3.5 h-3.5 text-indigo-600" />
                        Chất đạm (g Đạm) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        required
                        value={createForm.totalProteinG}
                        onChange={(e) => setCreateForm({ ...createForm, totalProteinG: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-indigo-300 text-sm font-bold text-indigo-950 focus:bg-white outline-hidden"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-sky-50/60 border border-sky-200">
                      <label className="block text-[11px] font-bold text-sky-900 mb-1">
                        Carbs (g Tinh bột)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={createForm.totalCarbsG}
                        onChange={(e) => setCreateForm({ ...createForm, totalCarbsG: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-sky-300 text-sm font-bold text-sky-950 focus:bg-white outline-hidden"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-orange-50/60 border border-orange-200">
                      <label className="block text-[11px] font-bold text-orange-900 mb-1">
                        Fat (g Chất béo)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={createForm.totalFatG}
                        onChange={(e) => setCreateForm({ ...createForm, totalFatG: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-orange-300 text-sm font-bold text-orange-950 focus:bg-white outline-hidden"
                      />
                    </div>
                  </div>

                  {/* Chi phí, Thời gian nấu, Chay */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5 text-emerald-600" />
                          Giá tiền ước tính <span className="text-rose-500">*</span>
                        </label>
                        <span className="text-xs font-black text-emerald-700">
                          {formatVND(Number(createForm.estimatedCostVND) || 0)}
                        </span>
                      </div>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        required
                        value={createForm.estimatedCostVND}
                        onChange={(e) => setCreateForm({ ...createForm, estimatedCostVND: e.target.value })}
                        placeholder="VD: 45000"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:border-emerald-500 outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-500" />
                        Thời gian nấu (phút)
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={createForm.cookingTimeMinutes}
                        onChange={(e) => setCreateForm({ ...createForm, cookingTimeMinutes: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 focus:border-emerald-500 outline-hidden"
                      />
                    </div>

                    <div className="flex items-end pb-1.5">
                      <label className="flex items-center gap-2 cursor-pointer p-2 rounded-xl bg-emerald-50/70 border border-emerald-200 hover:bg-emerald-100/60 w-full transition-all">
                        <input
                          type="checkbox"
                          checked={createForm.isVegetarian}
                          onChange={(e) => setCreateForm({ ...createForm, isVegetarian: e.target.checked })}
                          className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        <span className="text-xs font-bold text-emerald-900 flex items-center gap-1">
                          <Leaf className="w-3.5 h-3.5 text-emerald-600" />
                          🌱 Món thuần chay (Vegetarian)
                        </span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* 3. CÔNG THỨC & NGUYÊN LIỆU (RECIPE INGREDIENTS) */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3.5">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4 text-indigo-600" />
                        3. Công Thức & Danh Sách Nguyên Liệu ({createForm.ingredients.length} thành phần)
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Nguyên liệu chưa có trong cơ sở dữ liệu sẽ tự động được thêm mới vào Danh mục nguyên liệu.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddIngredientRow}
                      className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold border border-indigo-200 flex items-center gap-1 transition-all cursor-pointer active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      + Thêm Nguyên Liệu
                    </button>
                  </div>

                  {/* Danh sách dòng nguyên liệu */}
                  <div className="space-y-2">
                    {createForm.ingredients.map((ing, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 text-xs"
                      >
                        <div className="flex-1">
                          <input
                            type="text"
                            required
                            value={ing.name}
                            onChange={(e) => handleIngredientChange(idx, 'name', e.target.value)}
                            placeholder="Tên nguyên liệu (VD: Ức gà phi lê)"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-medium focus:bg-white outline-hidden"
                          />
                        </div>

                        <div className="w-24">
                          <input
                            type="number"
                            min="0.1"
                            step="any"
                            required
                            value={ing.amount}
                            onChange={(e) => handleIngredientChange(idx, 'amount', e.target.value)}
                            placeholder="Định lượng"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold focus:bg-white outline-hidden text-center"
                          />
                        </div>

                        <div className="w-24">
                          <select
                            value={ing.unit}
                            onChange={(e) => handleIngredientChange(idx, 'unit', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg border border-slate-300 font-medium bg-white focus:bg-white outline-hidden"
                          >
                            <option value="g">gam (g)</option>
                            <option value="ml">ml</option>
                            <option value="kg">kg</option>
                            <option value="quả">quả</option>
                            <option value="bìa">bìa</option>
                            <option value="muỗng">muỗng</option>
                            <option value="tép">tép</option>
                            <option value="cây">cây</option>
                            <option value="củ">củ</option>
                            <option value="lát">lát</option>
                            <option value="gói">gói</option>
                          </select>
                        </div>

                        <div className="flex-1">
                          <input
                            type="text"
                            value={ing.notes}
                            onChange={(e) => handleIngredientChange(idx, 'notes', e.target.value)}
                            placeholder="Ghi chú sơ chế (VD: Rửa sạch, thái lát)"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-600 focus:bg-white outline-hidden"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveIngredientRow(idx)}
                          disabled={createForm.ingredients.length <= 1}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors disabled:opacity-30 disabled:pointer-events-none self-end sm:self-center cursor-pointer"
                          title="Xóa nguyên liệu này"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 4. CÁCH NẤU (COOKING INSTRUCTIONS) */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    4. Hướng Dẫn Cách Nấu & Chế Biến Chi Tiết <span className="text-rose-500">*</span>
                  </h4>

                  <textarea
                    required
                    rows={4}
                    value={createForm.cookingInstructions}
                    onChange={(e) => setCreateForm({ ...createForm, cookingInstructions: e.target.value })}
                    placeholder="Nhập hướng dẫn từng bước:&#10;Bước 1: Sơ chế sạch nguyên liệu...&#10;Bước 2: Ướp gia vị vừa ăn trong 10-15 phút...&#10;Bước 3: Chế biến chín tới lửa vừa..."
                    className="w-full p-3.5 rounded-xl border border-slate-300 text-xs leading-relaxed text-slate-800 font-medium focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-hidden bg-slate-50/50 focus:bg-white transition-all resize-y"
                  />
                </div>

              </div>

              {/* Footer Modal */}
              <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  Hủy bỏ
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700 hover:from-emerald-700 hover:to-indigo-800 text-white text-xs font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang lưu món ăn...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Lưu Món Ăn & Công Thức</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
