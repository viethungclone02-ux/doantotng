import React, { useState, useEffect, useId, useMemo } from 'react';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import {
  Dumbbell,
  Flame,
  Sparkles,
  Check,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  ShieldAlert,
  Heart,
  Calendar,
  Coins,
  Utensils,
  Apple,
  Leaf,
  Scale,
  User,
  Info,
  Search,
  X,
  Milk,
  Egg,
  Wheat,
  Fish,
  CheckCircle2
} from 'lucide-react';
import {
  AllergyAndPreferenceSelector,
  PRESET_ALLERGEN_GROUPS,
  buildRestrictionsFromProfile
} from '../common/AllergyAndPreferenceSelector';
import { FoodRestrictionItem } from '../../services/userService';

export interface OnboardingData {
  // Thông tin cá nhân
  fullName?: string;
  // Bước 1
  gender: 'nam' | 'nu';
  age: number;
  height: number;
  weight: number;
  activityLevel: 'low' | 'moderate' | 'active' | 'athlete';
  goal: 'cutting' | 'bulking' | 'eat_clean';
  // Bước 2
  weeklyBudget: number;
  cookedMeals: {
    breakfast: boolean;
    lunch: boolean;
    dinner: boolean;
    snack: boolean;
  };
  // Bước 3
  allergies: string[];
  dislikedIngredients: string[];
  foodRestrictions?: FoodRestrictionItem[];
  // Bước 4
  autoLunarVeg: boolean;
  vegSchedule: 'none' | 'nhi_trai' | 'tu_trai' | 'monday';
  gymVegType: 'vegan' | 'ovo_lacto';
}

interface OnboardingWizardProps {
  onComplete?: (data: OnboardingData) => void;
  onCancel?: () => void;
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  onComplete,
  onCancel
}) => {
  const { userProfile, budget, isSaving, clearAllDataToDefaults, updateFoodRestrictions, currentUser } = useApp();
  const stepKey = getUserStorageKey(currentUser?.userId, 'onboarding_step');
  const formKey = getUserStorageKey(currentUser?.userId, 'onboarding_form_data');

  // Khôi phục bước đang điền nếu người dùng từng F5 giữa chừng
  const [currentStep, setCurrentStep] = useState<number>(() => {
    try {
      const savedStep = localStorage.getItem(stepKey);
      if (savedStep) {
        const stepNum = parseInt(savedStep, 10);
        if (stepNum >= 1 && stepNum <= 4) return stepNum;
      }
    } catch { }
    return 1;
  });

  // Tự động ghi nhớ bước hiện tại
  useEffect(() => {
    try {
      localStorage.setItem(stepKey, currentStep.toString());
    } catch { }
  }, [currentStep, stepKey]);

  // Form State: Khởi tạo ưu tiên từ smartmeal_onboarding_form_data (LocalStorage)
  // để khi refresh F5 hoặc Reset Onboarding, dữ liệu người dùng đã nhập không bị xóa mất!
  const [formData, setFormData] = useState<OnboardingData>(() => {
    try {
      const savedFormData = localStorage.getItem(formKey);
      if (savedFormData) {
        const parsed = JSON.parse(savedFormData);
        if (parsed && typeof parsed === 'object') {
          return {
            fullName: parsed.fullName ?? (currentUser?.fullName || (userProfile?.name !== 'Người dùng' ? userProfile?.name : '') || ''),
            gender: parsed.gender ?? (userProfile?.gender === 'Nữ' ? 'nu' : 'nam'),
            age: parsed.age ?? (userProfile?.age || 22),
            height: parsed.height ?? (userProfile?.heightCm || 172),
            weight: parsed.weight ?? (userProfile?.currentWeightKg || 68),
            activityLevel: parsed.activityLevel ?? (userProfile?.activityLevel <= 1.25 ? 'low' : userProfile?.activityLevel <= 1.45 ? 'moderate' : userProfile?.activityLevel <= 1.65 ? 'active' : 'athlete'),
            goal: parsed.goal ?? (userProfile?.nutritionGoal === 'cutting' ? 'cutting' : userProfile?.nutritionGoal === 'maintenance' ? 'eat_clean' : 'bulking'),
            weeklyBudget: parsed.weeklyBudget ?? (budget?.weeklyBudget || 700000),
            cookedMeals: parsed.cookedMeals ?? {
              breakfast: true,
              lunch: true,
              dinner: true,
              snack: true,
            },
            allergies: Array.isArray(parsed.allergies) ? parsed.allergies : (userProfile?.allergies || []),
            dislikedIngredients: Array.isArray(parsed.dislikedIngredients) ? parsed.dislikedIngredients : (userProfile?.dislikes || []),
            foodRestrictions: Array.isArray(parsed.foodRestrictions) ? parsed.foodRestrictions : (userProfile?.foodRestrictions || []),
            autoLunarVeg: parsed.autoLunarVeg ?? (userProfile?.lunarVegetarian?.enabled ?? true),
            vegSchedule: parsed.vegSchedule ?? (userProfile?.lunarVegetarian?.rule === 'tu_trai' ? 'tu_trai' : userProfile?.lunarVegetarian?.rule === 'weekly' ? 'monday' : 'nhi_trai'),
            gymVegType: parsed.gymVegType ?? (userProfile?.lunarVegetarian?.proteinSource || 'ovo_lacto'),
          };
        }
      }
    } catch (e) {
      console.warn('Lỗi đọc smartmeal_onboarding_form_data:', e);
    }

    return {
      fullName: currentUser?.fullName || (userProfile?.name !== 'Người dùng' ? userProfile?.name : '') || '',
      gender: userProfile?.gender === 'Nữ' ? 'nu' : 'nam',
      age: userProfile?.age || 22,
      height: userProfile?.heightCm || 172,
      weight: userProfile?.currentWeightKg || 68,
      activityLevel: userProfile?.activityLevel <= 1.25 ? 'low' : userProfile?.activityLevel <= 1.45 ? 'moderate' : userProfile?.activityLevel <= 1.65 ? 'active' : 'athlete',
      goal: userProfile?.nutritionGoal === 'cutting' ? 'cutting' : userProfile?.nutritionGoal === 'maintenance' ? 'eat_clean' : 'bulking',
      weeklyBudget: budget?.weeklyBudget || 700000,
      cookedMeals: {
        breakfast: true,
        lunch: true,
        dinner: true,
        snack: true,
      },
      allergies: userProfile?.allergies?.length ? userProfile.allergies : [],
      dislikedIngredients: userProfile?.dislikes?.length ? userProfile.dislikes : [],
      foodRestrictions: userProfile?.foodRestrictions || [],
      autoLunarVeg: userProfile?.lunarVegetarian?.enabled ?? true,
      vegSchedule: userProfile?.lunarVegetarian?.rule === 'tu_trai' ? 'tu_trai' : userProfile?.lunarVegetarian?.rule === 'weekly' ? 'monday' : 'nhi_trai',
      gymVegType: userProfile?.lunarVegetarian?.proteinSource || 'ovo_lacto',
    };
  });

  // Tự động lưu mọi thay đổi form vào localStorage để không bao giờ bị mất khi F5
  useEffect(() => {
    try {
      localStorage.setItem(formKey, JSON.stringify(formData));
    } catch { }
  }, [formData, formKey]);

  // Quản lý Dị ứng & Khẩu vị chuẩn hóa đồng bộ Single Source of Truth
  const [restrictions, setRestrictions] = useState<FoodRestrictionItem[]>(() => {
    return buildRestrictionsFromProfile(
      formData.allergies,
      formData.dislikedIngredients,
      formData.foodRestrictions || userProfile.foodRestrictions
    );
  });

  const handleRestrictionsChange = (updated: FoodRestrictionItem[]) => {
    setRestrictions(updated);
    const algs = updated.filter((r) => r.restrictionType === 'ALLERGY').map((r) => r.displayName);
    const dis = updated.filter((r) => r.restrictionType === 'DISLIKE').map((r) => r.displayName);
    setFormData((prev) => ({
      ...prev,
      allergies: algs,
      dislikedIngredients: dis,
      foodRestrictions: updated,
    }));
    updateFoodRestrictions(updated);
  };

  // Hàm khôi phục lại mẫu mặc định nếu người dùng muốn làm lại từ đầu
  const handleRestoreDefaults = () => {
    if (window.confirm('Bạn có chắc chắn muốn xóa dữ liệu đã nhập và khôi phục về hồ sơ mặc định?')) {
      clearAllDataToDefaults();
      setFormData({
        fullName: currentUser?.fullName || (userProfile?.name !== 'Người dùng' ? userProfile?.name : '') || '',
        gender: 'nam',
        age: 22,
        height: 172,
        weight: 68,
        activityLevel: 'moderate',
        goal: 'bulking',
        weeklyBudget: 700000,
        cookedMeals: {
          breakfast: true,
          lunch: true,
          dinner: true,
          snack: true,
        },
        allergies: [],
        dislikedIngredients: [],
        autoLunarVeg: true,
        vegSchedule: 'nhi_trai',
        gymVegType: 'ovo_lacto',
      });
      setCurrentStep(1);
    }
  };

  const [dislikeInput, setDislikeInput] = useState('');

  // 1. Tính toán TDEE và Macro tự động theo công thức Mifflin-St Jeor
  const calculateTDEEAndMacros = () => {
    const { gender, weight, height, age, activityLevel, goal } = formData;

    // BMR (Mifflin-St Jeor)
    let bmr = 10 * weight + 6.25 * height - 5 * age;
    bmr += gender === 'nam' ? 5 : -161;

    // Multiplier
    const activityMultipliers = {
      low: 1.2,        // Ít vận động
      moderate: 1.375,  // 3-4 buổi/tuần
      active: 1.55,     // 5-6 buổi/tuần
      athlete: 1.725,   // Vận động nặng / ngày 2 cữ
    };

    let maintenanceCalories = Math.round(bmr * activityMultipliers[activityLevel]);
    let targetCalories = maintenanceCalories;

    if (goal === 'cutting') {
      targetCalories = maintenanceCalories - 450; // Thâm hụt để giảm mỡ
    } else if (goal === 'bulking') {
      targetCalories = maintenanceCalories + 350; // Thặng dư để tăng cơ
    }

    // Phân bổ Macro theo mục tiêu thể hình
    let proteinPerKg = goal === 'bulking' ? 2.2 : goal === 'cutting' ? 2.0 : 1.6;
    let proteinGrams = Math.round(weight * proteinPerKg);
    let fatGrams = Math.round((targetCalories * 0.25) / 9);
    let remainingCalories = targetCalories - (proteinGrams * 4 + fatGrams * 9);
    let carbGrams = Math.max(80, Math.round(remainingCalories / 4));

    return {
      bmr: Math.round(bmr),
      targetCalories,
      proteinGrams,
      carbGrams,
      fatGrams,
    };
  };

  const calculatedNutrition = calculateTDEEAndMacros();

  // Helper format VNĐ
  const formatVND = (val: number) => new Intl.NumberFormat('vi-VN').format(val) + 'đ';

  // Danh mục dị ứng chuẩn Việt Nam
  const allergyList = [
    { id: 'seafood_shell', label: 'Hải sản có vỏ (Tôm, Cua, Sò)', icon: Fish },
    { id: 'peanuts', label: 'Đậu phộng (Lạc)', icon: Apple },
    { id: 'dairy', label: 'Sữa bò tươi (Lactose)', icon: Milk },
    { id: 'egg', label: 'Trứng gia cầm', icon: Egg },
    { id: 'gluten', label: 'Gluten (Bột mì bánh mì)', icon: Wheat },
    { id: 'soy', label: 'Đậu nành & Chế phẩm đậu', icon: Leaf },
    { id: 'beef', label: 'Thịt bò (Dị ứng đạm đỏ)', icon: Heart },
  ];

  // Xử lý thêm nguyên liệu ghét
  const handleAddDislike = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!dislikeInput.trim()) return;
    if (!formData.dislikedIngredients.includes(dislikeInput.trim())) {
      setFormData({
        ...formData,
        dislikedIngredients: [...formData.dislikedIngredients, dislikeInput.trim()],
      });
    }
    setDislikeInput('');
  };

  const handleRemoveDislike = (item: string) => {
    setFormData({
      ...formData,
      dislikedIngredients: formData.dislikedIngredients.filter((i) => i !== item),
    });
  };

  // Toggle dị ứng
  const toggleAllergy = (id: string) => {
    const exists = formData.allergies.includes(id);
    setFormData({
      ...formData,
      allergies: exists
        ? formData.allergies.filter((a) => a !== id)
        : [...formData.allergies, id],
    });
  };

  // Đếm số bữa tự nấu
  const totalMealsPerDay = Object.values(formData.cookedMeals).filter(Boolean).length;
  const estimatedCostPerMeal = totalMealsPerDay > 0
    ? Math.round(formData.weeklyBudget / (7 * totalMealsPerDay))
    : 0;

  const steps = [
    { number: 1, title: 'Chỉ Số & Mục Tiêu', subtitle: 'Calo & Macro' },
    { number: 2, title: 'Ngân Sách Đi Chợ', subtitle: 'Chi phí / tuần' },
    { number: 3, title: 'Dị Ứng & Khẩu Vị', subtitle: 'An toàn dinh dưỡng' },
    { number: 4, title: 'Lịch Ăn Chay Âm Lịch', subtitle: 'Tùy biến cho Gym' },
  ];

  const handleNext = () => {
    if (currentStep < 4) {
      setCurrentStep(currentStep + 1);
    } else {
      try {
        localStorage.removeItem(stepKey);
        localStorage.removeItem(formKey);
      } catch { }
      onComplete?.({
        ...formData,
        foodRestrictions: restrictions,
      });
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    } else {
      onCancel?.();
    }
  };

  return (
    <div className="max-w-4xl mx-auto my-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-md overflow-hidden">

        {/* HEADER: Thanh tiến trình 4 bước (Stepper) */}
        <div className="bg-slate-50/80 border-b border-slate-200/70 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold tracking-wider uppercase text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  Thiết Lập Ban Đầu • SmartMealVN
                </span>
                <span className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  Tự động lưu thay đổi
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-800 mt-1">
                {steps[currentStep - 1].title}
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleRestoreDefaults}
                className="text-[11px] text-slate-400 hover:text-rose-600 hover:underline transition-colors hidden sm:inline"
                title="Xóa bản nháp và trở về dữ liệu mặc định ban đầu"
              >
                Khôi phục mặc định
              </button>
              <div className="text-right">
                <span className="text-xs font-semibold text-slate-500">
                  Bước {currentStep} / 4
                </span>
                <p className="text-xs font-bold text-emerald-600">
                  {Math.round((currentStep / 4) * 100)}% hoàn thành
                </p>
              </div>
            </div>
          </div>

          {/* Stepper Dots & Connector */}
          <div className="grid grid-cols-4 gap-3 relative">
            {steps.map((s) => {
              const isPassed = currentStep > s.number;
              const isCurrent = currentStep === s.number;
              return (
                <button
                  key={s.number}
                  onClick={() => setCurrentStep(s.number)}
                  className={`text-left group transition-all cursor-pointer p-2 rounded-xl ${isCurrent ? 'bg-white shadow-xs border border-slate-200' : 'hover:bg-slate-100/70'
                    }`}
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold transition-all ${isPassed
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : isCurrent
                          ? 'bg-emerald-500 text-white ring-4 ring-emerald-100'
                          : 'bg-slate-200 text-slate-600'
                        }`}
                    >
                      {isPassed ? <Check className="w-4 h-4 stroke-[2.5]" /> : s.number}
                    </div>
                    <span className={`text-xs font-bold truncate ${isCurrent ? 'text-slate-800' : 'text-slate-500'
                      }`}>
                      {s.title}
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 h-1 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${isPassed || isCurrent ? 'bg-emerald-500' : 'bg-transparent'
                        }`}
                      style={{ width: isPassed ? '100%' : isCurrent ? '100%' : '0%' }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* NỘI DUNG 4 BƯỚC */}
        <div className="p-8">

          {/* ===================== BƯỚC 1: CHỈ SỐ & MỤC TIÊU ===================== */}
          {currentStep === 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Cột trái: Form nhập thông tin */}
              <div className="lg:col-span-7 space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                    <User className="w-4 h-4 text-emerald-600" />
                    Chỉ Số Nhân Trắc Học
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Dùng để ước tính mức tiêu hao năng lượng nền (BMR) chuẩn cho người Việt
                  </p>
                </div>

                {/* Họ và tên */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Họ và tên của bạn
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={formData.fullName || ''}
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      placeholder="VD: Nguyễn Văn Minh"
                      className="w-full px-3.5 py-2.5 text-xs font-semibold text-slate-800 border border-slate-200 rounded-xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 focus:outline-none bg-slate-50/50 focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                {/* Giới tính & Tuổi */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Giới tính
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, gender: 'nam' })}
                        className={`py-2 text-xs font-bold rounded-xl border transition-all ${formData.gender === 'nam'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-xs'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                      >
                        Nam
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, gender: 'nu' })}
                        className={`py-2 text-xs font-bold rounded-xl border transition-all ${formData.gender === 'nu'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-xs'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                      >
                        Nữ
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Tuổi (Năm)
                    </label>
                    <input
                      type="number"
                      value={formData.age}
                      onChange={(e) => setFormData({ ...formData, age: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Chiều cao & Cân nặng */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Chiều cao (cm)
                    </label>
                    <input
                      type="number"
                      value={formData.height}
                      onChange={(e) => setFormData({ ...formData, height: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Cân nặng (kg)
                    </label>
                    <input
                      type="number"
                      value={formData.weight}
                      onChange={(e) => setFormData({ ...formData, weight: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Mức độ vận động */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Mức độ vận động trong tuần
                  </label>
                  <select
                    value={formData.activityLevel}
                    onChange={(e) => setFormData({ ...formData, activityLevel: e.target.value as any })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="low">Ít vận động (Dân văn phòng, ngồi nhiều)</option>
                    <option value="moderate">Vận động vừa (Tập Gym/thể thao 3 - 4 buổi/tuần)</option>
                    <option value="active">Năng động (Tập 5 - 6 buổi/tuần)</option>
                    <option value="athlete">Cường độ rất cao (Vận động viên / Lao động nặng)</option>
                  </select>
                </div>

                {/* 3 Thẻ chọn Mục tiêu Gym */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">
                    Mục tiêu dinh dưỡng thể hình
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {/* Thẻ 1: Giảm mỡ */}
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, goal: 'cutting' })}
                      className={`p-3.5 rounded-xl border text-left transition-all relative ${formData.goal === 'cutting'
                        ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center mb-2">
                        <Flame className="w-4 h-4" />
                      </div>
                      <p className="text-xs font-bold text-slate-800">Giảm Mỡ</p>
                      <span className="text-[10px] text-slate-500 font-medium">Cutting (-450 kcal)</span>
                    </button>

                    {/* Thẻ 2: Tăng cơ */}
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, goal: 'bulking' })}
                      className={`p-3.5 rounded-xl border text-left transition-all relative ${formData.goal === 'bulking'
                        ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center mb-2">
                        <Dumbbell className="w-4 h-4" />
                      </div>
                      <p className="text-xs font-bold text-slate-800">Tăng Cơ</p>
                      <span className="text-[10px] text-slate-500 font-medium">Bulking (+350 kcal)</span>
                    </button>

                    {/* Thẻ 3: Ăn sạch */}
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, goal: 'eat_clean' })}
                      className={`p-3.5 rounded-xl border text-left transition-all relative ${formData.goal === 'eat_clean'
                        ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center mb-2">
                        <Apple className="w-4 h-4" />
                      </div>
                      <p className="text-xs font-bold text-slate-800">Ăn Sạch</p>
                      <span className="text-[10px] text-slate-500 font-medium">Eat Clean (Duy trì)</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Cột phải: Live Preview TDEE & Macro Calculator */}
              <div className="lg:col-span-5 bg-gradient-to-b from-slate-50 to-emerald-50/30 rounded-2xl border border-slate-200/80 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200/70">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Scale className="w-4 h-4 text-emerald-600" /> Xem Trước Chỉ Số (Live Preview)
                    </span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                      Tự động tính
                    </span>
                  </div>

                  {/* TDEE Box */}
                  <div className="mt-4 p-4 rounded-xl bg-white border border-emerald-200/80 shadow-xs">
                    <span className="text-[11px] text-slate-500 font-medium">
                      Mức Năng Lượng Đích (TDEE Mục Tiêu)
                    </span>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-2xl font-black text-emerald-600 tracking-tight">
                        {calculatedNutrition.targetCalories.toLocaleString('vi-VN')}
                      </span>
                      <span className="text-xs font-bold text-slate-600">kcal / ngày</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      BMR tiêu chuẩn: {calculatedNutrition.bmr} kcal • Đã tính thâm hụt/thặng dư theo mục tiêu.
                    </p>
                  </div>

                  {/* Phân bổ tỷ lệ Macro */}
                  <div className="mt-4 space-y-3">
                    <p className="text-xs font-bold text-slate-700">Tỷ Lệ Macro Đề Xuất (Gam/ngày):</p>

                    {/* Protein */}
                    <div className="bg-white p-3 rounded-xl border border-slate-200/70">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-emerald-700 flex items-center gap-1">
                          <Dumbbell className="w-3.5 h-3.5" /> Chất Đạm (Protein)
                        </span>
                        <span className="font-bold text-slate-800">
                          {calculatedNutrition.proteinGrams}g ({calculatedNutrition.proteinGrams * 4} kcal)
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div className="bg-emerald-500 h-full rounded-full w-full"></div>
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        Đảm bảo ~2.2g/kg trọng lượng cơ thể cho người tập Gym.
                      </span>
                    </div>

                    {/* Carb */}
                    <div className="bg-white p-3 rounded-xl border border-slate-200/70">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-sky-700">Tinh Bột (Carbohydrate)</span>
                        <span className="font-bold text-slate-800">
                          {calculatedNutrition.carbGrams}g ({calculatedNutrition.carbGrams * 4} kcal)
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div className="bg-sky-500 h-full rounded-full w-4/5"></div>
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        Cung cấp năng lượng chính cho buổi tập nặng.
                      </span>
                    </div>

                    {/* Fat */}
                    <div className="bg-white p-3 rounded-xl border border-slate-200/70">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-amber-700">Chất Béo Tốt (Fat)</span>
                        <span className="font-bold text-slate-800">
                          {calculatedNutrition.fatGrams}g ({calculatedNutrition.fatGrams * 9} kcal)
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div className="bg-amber-500 h-full rounded-full w-3/5"></div>
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        Hỗ trợ điều hòa hormone & hấp thu vitamin tan trong dầu.
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center gap-2 text-[11px] text-slate-500">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span>AI sẽ dùng các chỉ số này để cân đối định lượng từng lạng thịt và gram rau.</span>
                </div>
              </div>
            </div>
          )}

          {/* ===================== BƯỚC 2: THIẾT LẬP VÍ NGÂN SÁCH ===================== */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <Coins className="w-4 h-4 text-emerald-600" />
                  Ngân Sách Đi Chợ & Tần Suất Nấu Nướng
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Giúp hệ thống tự động lọc ra các điểm bán có giá rẻ nhất (WinMart, Bách Hóa Xanh hay Chợ Dân Sinh)
                </p>
              </div>

              {/* Nhập trực tiếp Ngân sách tuần có định dạng dấu chấm ngàn */}
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label htmlFor="weekly-budget-input" className="text-sm font-bold text-slate-800 block">
                      Trần ngân sách ăn uống mỗi tuần (VNĐ)
                    </label>
                    <p className="text-xs text-slate-500">
                      Nhập số tiền thực tế bạn muốn chi cho thực phẩm mỗi tuần
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <input
                        id="weekly-budget-input"
                        type="text"
                        value={new Intl.NumberFormat('vi-VN').format(formData.weeklyBudget || 0)}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, '');
                          const num = Math.min(20000000, Math.max(0, Number(raw) || 0));
                          setFormData({ ...formData, weeklyBudget: num });
                        }}
                        aria-label="Ngân sách ăn uống mỗi tuần (VNĐ)"
                        className="w-44 px-3.5 py-2 text-base font-black text-emerald-700 bg-white border border-slate-300 rounded-xl text-right focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none"
                      />
                    </div>
                    <span className="text-xs font-bold text-slate-600">VNĐ/tuần</span>
                  </div>
                </div>

                {/* Các nút chọn nhanh mức ngân sách phổ biến */}
                <div>
                  <div className="text-[11px] font-bold text-slate-500 mb-1.5">Gợi ý ngân sách nhanh:</div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { val: 400000, label: '400.000đ (Tiết kiệm)' },
                      { val: 700000, label: '700.000đ (Tiêu chuẩn)' },
                      { val: 1000000, label: '1.000.000đ (Gymer)' },
                      { val: 1500000, label: '1.500.000đ (Thoải mái)' },
                      { val: 2000000, label: '2.000.000đ (Gia đình)' },
                    ].map((preset) => (
                      <button
                        key={preset.val}
                        type="button"
                        onClick={() => setFormData({ ...formData, weeklyBudget: preset.val })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${formData.weeklyBudget === preset.val
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Thống kê quy đổi theo ngày */}
                <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-between text-xs">
                  <span className="text-emerald-900 font-semibold">Ước tính hạn mức trung bình mỗi ngày:</span>
                  <span className="font-black text-emerald-800 text-sm">
                    ~ {formatVND(Math.round((formData.weeklyBudget || 0) / 7))} / ngày
                  </span>
                </div>

                {/* Validation cảnh báo nếu số tiền quá thấp */}
                {formData.weeklyBudget > 0 && formData.weeklyBudget < 200000 && (
                  <div className="text-xs font-bold text-rose-600 flex items-center gap-1.5">
                    <span>⚠️ Ngân sách tối thiểu nên từ 200.000đ/tuần (~28.000đ/ngày) để đảm bảo đủ calo cơ bản.</span>
                  </div>
                )}
              </div>

              {/* Tích chọn số bữa tự nấu */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-2">
                  Các bữa bạn dự định tự nấu ở nhà mỗi ngày:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { key: 'breakfast', label: 'Bữa Sáng', time: '6:30 - 8:00', icon: Apple },
                    { key: 'lunch', label: 'Bữa Trưa', time: '11:30 - 13:00', icon: Utensils },
                    { key: 'dinner', label: 'Bữa Tối', time: '18:30 - 20:00', icon: Utensils },
                    { key: 'snack', label: 'Bữa Phụ Gym', time: 'Trước khi tập', icon: Dumbbell },
                  ].map((meal) => {
                    const isChecked = formData.cookedMeals[meal.key as keyof typeof formData.cookedMeals];
                    const Icon = meal.icon;
                    return (
                      <button
                        key={meal.key}
                        type="button"
                        onClick={() =>
                          setFormData({
                            ...formData,
                            cookedMeals: {
                              ...formData.cookedMeals,
                              [meal.key]: !isChecked,
                            },
                          })
                        }
                        className={`p-3.5 rounded-xl border text-left transition-all ${isChecked
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-1 ring-emerald-500/20'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <Icon className={`w-4 h-4 ${isChecked ? 'text-emerald-600' : 'text-slate-500'}`} />
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center border ${isChecked
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300'
                              }`}
                          >
                            {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                        </div>
                        <p className="text-xs font-bold">{meal.label}</p>
                        <span className="text-[10px] text-slate-500">{meal.time}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Khung phân tích tính khả thi của ngân sách */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Coins className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-800">
                      Ước Tính Chi Phí Đi Chợ Cho Mỗi Bữa Ăn:
                    </h4>
                    <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                      ~ {formatVND(estimatedCostPerMeal)} / bữa
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {estimatedCostPerMeal < 25000 ? (
                      <span className="text-amber-600 font-medium">
                        ⚠️ Ngân sách khá thắt chặt (~{formatVND(estimatedCostPerMeal)}/bữa). AI sẽ ưu tiên tối đa trứng gà, đậu hũ non và ức gà tại Bách Hóa Xanh/Chợ truyền thống để đạt đủ đạm.
                      </span>
                    ) : (
                      <span className="text-slate-600">
                        ✅ Ngân sách lý tưởng cho chế độ {formData.goal === 'bulking' ? 'Tăng Cơ' : 'Eat Clean'}. Bạn có thể đa dạng thêm cá thu, bò bắp hoa và các loại rau thủy canh sạch.
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ===================== BƯỚC 3: DỊ ỨNG & KHẨU VỊ ===================== */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <AllergyAndPreferenceSelector
                restrictions={restrictions}
                onChange={handleRestrictionsChange}
              />
            </div>
          )}

          {/* ===================== BƯỚC 4: LỊCH ĂN CHAY ÂM LỊCH ===================== */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  Lịch Ăn Chay Theo Âm Lịch & Tối Ưu Cho Thể Hình
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tự động chuyển đổi mâm cơm gia đình sang các món chay thuần Việt nhưng vẫn đảm bảo đủ Protein cho người tập luyện
                </p>
              </div>

              {/* Công tắc Bật / Tắt Tự động chuyển đổi */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Leaf className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-800">
                      Tự động chuyển sang thực đơn Chay vào các ngày Âm lịch
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Hệ thống tự đối chiếu lịch vạn niên và nhắc bạn đi chợ mua đồ chay trước 1 ngày
                    </p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.autoLunarVeg}
                    onChange={(e) => setFormData({ ...formData, autoLunarVeg: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              {/* Các gói lựa chọn ăn chay */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-2">
                  Tần suất ăn chay mong muốn:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      id: 'nhi_trai',
                      title: 'Nhị Trai (2 ngày / tháng)',
                      desc: 'Mùng 1 & Ngày Rằm 15 Âm lịch hàng tháng',
                      badge: 'Phổ biến nhất tại Việt Nam',
                    },
                    {
                      id: 'tu_trai',
                      title: 'Tứ Trai (4 ngày / tháng)',
                      desc: 'Mùng 1, 14, 15 và 30 Âm lịch (hoặc 29 tháng thiếu)',
                      badge: 'Phật tử truyền thống',
                    },
                    {
                      id: 'monday',
                      title: 'Thứ Hai Xanh (Green Monday)',
                      desc: 'Ăn chay định kỳ mỗi Thứ Hai đầu tuần để thanh lọc',
                      badge: 'Xu hướng sống xanh',
                    },
                    {
                      id: 'none',
                      title: 'Không Ăn Chay',
                      desc: 'Duy trì thực đơn mặn thông thường suốt cả tháng',
                      badge: 'Toàn thời gian',
                    },
                  ].map((pkg) => {
                    const isSelected = formData.vegSchedule === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setFormData({ ...formData, vegSchedule: pkg.id as any })}
                        className={`p-4 rounded-xl border text-left transition-all ${isSelected
                          ? 'bg-emerald-50/80 border-emerald-500 ring-1 ring-emerald-500/20'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-slate-800">{pkg.title}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isSelected ? 'bg-emerald-200 text-emerald-800' : 'bg-slate-100 text-slate-600'
                            }`}>
                            {pkg.badge}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">{pkg.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tùy chọn nguồn đạm chay cho người tập Gym */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                <div className="flex items-center gap-2">
                  <Dumbbell className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-bold text-slate-800">
                    Chế độ nạp Đạm (Protein) trong ngày ăn chay:
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, gymVegType: 'ovo_lacto' })}
                    className={`p-3 rounded-xl border text-left transition-all ${formData.gymVegType === 'ovo_lacto'
                      ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/20'
                      : 'border-slate-200 hover:bg-slate-50'
                      }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs font-bold text-slate-800">Ovo-Lacto Vegetarian</p>
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded">
                        Khuyên dùng cho Gym
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Được dùng thêm Trứng gà công nghiệp, Sữa tươi, Sữa chua Hy Lạp & Whey Protein để đảm bảo đủ 150g Đạm.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, gymVegType: 'vegan' })}
                    className={`p-3 rounded-xl border text-left transition-all ${formData.gymVegType === 'vegan'
                      ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/20'
                      : 'border-slate-200 hover:bg-slate-50'
                      }`}
                  >
                    <p className="text-xs font-bold text-slate-800 mb-1">Thuần Thực Vật (Vegan)</p>
                    <p className="text-[11px] text-slate-500">
                      100% nguồn gốc thực vật: Đậu hũ, nấm đùi gà, đậu nành Edamame, hạt diêm mạch (Quinoa), đậu xanh, đậu lăng.
                    </p>
                  </button>
                </div>
              </div>

              {/* Tóm tắt hồ sơ trước khi hoàn tất */}
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    Tóm Tắt Hồ Sơ Sẽ Thiết Lập:
                  </span>
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                    Sẵn sàng lưu & đồng bộ
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-700 pt-1">
                  <div className="bg-white/80 p-2 rounded-lg border border-emerald-100">
                    <span className="text-slate-400 block text-[10px]">Họ tên:</span>
                    <strong className="text-slate-800 truncate block">{formData.fullName || 'Người dùng'}</strong>
                  </div>
                  <div className="bg-white/80 p-2 rounded-lg border border-emerald-100">
                    <span className="text-slate-400 block text-[10px]">Mục tiêu calo:</span>
                    <strong className="text-emerald-700 block">{calculatedNutrition.targetCalories} kcal</strong>
                  </div>
                  <div className="bg-white/80 p-2 rounded-lg border border-emerald-100">
                    <span className="text-slate-400 block text-[10px]">Ngân sách/tuần:</span>
                    <strong className="text-slate-800 block">{formatVND(formData.weeklyBudget)}</strong>
                  </div>
                  <div className="bg-white/80 p-2 rounded-lg border border-emerald-100">
                    <span className="text-slate-400 block text-[10px]">Ăn chay âm lịch:</span>
                    <strong className="text-slate-800 block">
                      {formData.autoLunarVeg && formData.vegSchedule !== 'none' ? 'Bật tự động' : 'Tắt'}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* FOOTER: NÚT QUAY LẠI & TIẾP THEO */}
        <div className="bg-slate-50 border-t border-slate-200/80 px-8 py-4 flex items-center justify-between">
          <button
            type="button"
            onClick={handleBack}
            className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{currentStep === 1 ? 'Đóng / Thoát' : 'Quay Lại'}</span>
          </button>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 hidden sm:inline">
              {currentStep < 4 ? `Bước tiếp theo: ${steps[currentStep].title}` : 'Sẵn sàng khởi tạo thực đơn!'}
            </span>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleNext}
              className="px-6 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 rounded-xl shadow-md shadow-emerald-500/20 hover:shadow-lg transition-all flex items-center gap-2 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Đang lưu và áp dụng...</span>
                </>
              ) : (
                <>
                  <span>{currentStep === 4 ? 'Hoàn Tất Thiết Lập & Vào Ứng Dụng' : 'Tiếp Tục'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
