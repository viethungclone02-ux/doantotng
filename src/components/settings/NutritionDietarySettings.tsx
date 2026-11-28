import React, { useState, useMemo, useEffect } from 'react';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import {
  Dumbbell,
  Flame,
  Scale,
  Activity,
  ShieldAlert,
  Leaf,
  Wallet,
  Save,
  SlidersHorizontal,
  PieChart as PieChartIcon,
  AlertTriangle,
  Plus,
  X,
  Check,
  Sparkles,
  Calendar,
  TrendingDown,
  TrendingUp,
  RefreshCw,
  Info,
  Search,
  ChevronDown,
  CheckCircle2,
  Clock,
  ArrowRight,
  Database,
  UserCheck
} from 'lucide-react';
import { StandardDataTable, ColumnDef } from '../common/StandardDataTable';
import { AllergyAndPreferenceSelector, buildRestrictionsFromProfile } from '../common/AllergyAndPreferenceSelector';
import { FoodRestrictionItem } from '../../services/userService';

// Interface dữ liệu lịch sử thay đổi cân nặng & mục tiêu
interface WeightHistoryRow {
  id: string;
  dateStr: string;
  weightKg: number;
  goal: string;
  goalLabel: string;
  tdeeKcal: number;
  targetKcal: number;
  targetProteinG: number;
  weeklyBudgetVND: number;
  notes: string;
}

export const NutritionDietarySettings: React.FC = () => {
  const { userProfile, budget, currentUser, updateNutritionSettings, updateFoodRestrictions } = useApp();
  const formatVND = (num: number) => new Intl.NumberFormat('vi-VN').format(num) + 'đ';

  // =========================================================================
  // KHỐI 1: CHỈ SỐ CƠ THỂ & MỤC TIÊU (BODY METRICS & GOAL)
  // =========================================================================
  const [heightCm, setHeightCm] = useState<number>(userProfile.heightCm || 168);
  const [currentWeightKg, setCurrentWeightKg] = useState<number>(userProfile.currentWeightKg || 62);
  const [targetWeightKg, setTargetWeightKg] = useState<number>(userProfile.targetWeightKg || 60);
  const [age, setAge] = useState<number>(userProfile.age || 24);
  const [gender, setGender] = useState<'male' | 'female'>(userProfile.gender === 'Nữ' ? 'female' : 'male');

  // Dropdown Mức độ vận động (Activity Level)
  const [activityLevel, setActivityLevel] = useState<number>(userProfile.activityLevel); // 1.2, 1.375, 1.55, 1.725
  const activityOptions = [
    { value: 1.2, label: 'Ít vận động (Văn phòng, ít tập thể dục)', multiplierText: 'x1.2' },
    { value: 1.375, label: 'Tập nhẹ (1-3 buổi/tuần, đi bộ hoặc yoga)', multiplierText: 'x1.375' },
    { value: 1.55, label: 'Tập Gym vừa phải (3-5 buổi/tuần, tạ + cardio)', multiplierText: 'x1.55' },
    { value: 1.725, label: 'Tập nặng (6-7 buổi/tuần, VĐV, tập cường độ cao)', multiplierText: 'x1.725' },
  ];

  // Thẻ chọn Mục tiêu Dinh dưỡng
  const [nutritionGoal, setNutritionGoal] = useState<'cutting' | 'maintenance' | 'bulking'>(userProfile.nutritionGoal);

  // =========================================================================
  // KHỐI 2: TÙY CHỈNH TỶ LỆ MACRO & PHÂN BỔ BỮA ĂN
  // =========================================================================
  const [macroPreset, setMacroPreset] = useState<'balanced' | 'high_protein' | 'keto' | 'custom'>('high_protein');
  const [proteinPct, setProteinPct] = useState<number>(userProfile.macros.proteinPct);
  const [carbsPct, setCarbsPct] = useState<number>(userProfile.macros.carbsPct);
  const [fatPct, setFatPct] = useState<number>(userProfile.macros.fatPct);

  // Áp dụng Preset Diet
  const handleApplyPreset = (preset: 'balanced' | 'high_protein' | 'keto' | 'custom') => {
    setMacroPreset(preset);
    if (preset === 'balanced') {
      setProteinPct(30);
      setCarbsPct(45);
      setFatPct(25);
    } else if (preset === 'high_protein') {
      setProteinPct(40);
      setCarbsPct(30);
      setFatPct(30);
    } else if (preset === 'keto') {
      setProteinPct(20);
      setCarbsPct(5);
      setFatPct(75);
    }
  };

  // Thay đổi thanh trượt thủ công
  const handleSliderChange = (type: 'protein' | 'carbs' | 'fat', value: number) => {
    setMacroPreset('custom');
    if (type === 'protein') {
      const remaining = 100 - value;
      const currentOtherTotal = carbsPct + fatPct || 1;
      setProteinPct(value);
      setCarbsPct(Math.round((carbsPct / currentOtherTotal) * remaining));
      setFatPct(100 - value - Math.round((carbsPct / currentOtherTotal) * remaining));
    } else if (type === 'carbs') {
      const remaining = 100 - value;
      const currentOtherTotal = proteinPct + fatPct || 1;
      setCarbsPct(value);
      setProteinPct(Math.round((proteinPct / currentOtherTotal) * remaining));
      setFatPct(100 - value - Math.round((proteinPct / currentOtherTotal) * remaining));
    } else {
      const remaining = 100 - value;
      const currentOtherTotal = proteinPct + carbsPct || 1;
      setFatPct(value);
      setProteinPct(Math.round((proteinPct / currentOtherTotal) * remaining));
      setCarbsPct(100 - value - Math.round((proteinPct / currentOtherTotal) * remaining));
    }
  };

  // Phân bổ Calo các bữa ăn trong ngày
  const mealDistribution = {
    breakfast: 25,
    lunch: 40,
    dinner: 30,
    snack: 5,
  };

  // =========================================================================
  // KHỐI 3: HỒ SƠ AN TOÀN DỊ ỨNG & NGUYÊN LIỆU KIÊNG CỮ
  // =========================================================================
  const [allergies, setAllergies] = useState<string[]>(userProfile.allergies);
  const [dislikes, setDislikes] = useState<string[]>(userProfile.dislikes);
  const [restrictions, setRestrictions] = useState<FoodRestrictionItem[]>(() => {
    return buildRestrictionsFromProfile(userProfile.allergies, userProfile.dislikes, userProfile.foodRestrictions);
  });
  const [isSavingRestrictions, setIsSavingRestrictions] = useState<boolean>(false);

  useEffect(() => {
    setRestrictions(
      buildRestrictionsFromProfile(userProfile.allergies, userProfile.dislikes, userProfile.foodRestrictions)
    );
  }, [userProfile.foodRestrictions, userProfile.allergies, userProfile.dislikes]);

  const handleRestrictionsChange = (updated: FoodRestrictionItem[]) => {
    setRestrictions(updated);
    setAllergies(updated.filter((r) => r.restrictionType === 'ALLERGY').map((r) => r.displayName));
    setDislikes(updated.filter((r) => r.restrictionType === 'DISLIKE').map((r) => r.displayName));
  };

  const handleSaveRestrictions = async (newRestrictions?: FoodRestrictionItem[]) => {
    setIsSavingRestrictions(true);
    try {
      await updateFoodRestrictions(newRestrictions || restrictions);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (e) {
      console.error('Lỗi khi lưu dị ứng và khẩu vị:', e);
    } finally {
      setIsSavingRestrictions(false);
    }
  };

  // =========================================================================
  // KHỐI 4: LỊCH ĂN CHAY ÂM LỊCH & TRẦN NGÂN SÁCH
  // =========================================================================
  const [autoLunarVegetarian, setAutoLunarVegetarian] = useState<boolean>(userProfile.lunarVegetarian.enabled);
  const [lunarSchedule, setLunarSchedule] = useState<'nhi_trai' | 'tu_trai' | 'thap_trai' | 'fixed_days'>(
    userProfile.lunarVegetarian.rule as any || 'nhi_trai'
  );
  const [vegetarianProteinType, setVegetarianProteinType] = useState<'vegan' | 'ovo_lacto'>(
    userProfile.lunarVegetarian.proteinSource || 'ovo_lacto'
  );
  const [weeklyBudgetCap, setWeeklyBudgetCap] = useState<number>(budget.weeklyBudget);
  const [dailyWarningCap, setDailyWarningCap] = useState<number>(budget.dailyCap);

  // Toast trạng thái lưu
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Tự động đồng bộ lại Form Settings khi userProfile hoặc budget thay đổi sau F5
  useEffect(() => {
    if (userProfile.heightCm > 0) setHeightCm(userProfile.heightCm);
    if (userProfile.currentWeightKg > 0) setCurrentWeightKg(userProfile.currentWeightKg);
    if (userProfile.targetWeightKg > 0) setTargetWeightKg(userProfile.targetWeightKg);
    if (userProfile.age > 0) setAge(userProfile.age);
    setGender(userProfile.gender === 'Nữ' ? 'female' : 'male');
    if (userProfile.activityLevel) setActivityLevel(userProfile.activityLevel);
    if (userProfile.nutritionGoal) setNutritionGoal(userProfile.nutritionGoal);
    if (userProfile.macros.proteinPct > 0) {
      setProteinPct(userProfile.macros.proteinPct);
      setCarbsPct(userProfile.macros.carbsPct);
      setFatPct(userProfile.macros.fatPct);
    }
    setAllergies(userProfile.allergies);
    setDislikes(userProfile.dislikes);
    setRestrictions(
      buildRestrictionsFromProfile(userProfile.allergies, userProfile.dislikes, userProfile.foodRestrictions)
    );
    setAutoLunarVegetarian(Boolean(userProfile.lunarVegetarian?.enabled));
    setLunarSchedule(userProfile.lunarVegetarian?.rule as any || 'nhi_trai');
    setVegetarianProteinType(userProfile.lunarVegetarian?.proteinSource || 'ovo_lacto');
    if (budget.weeklyBudget > 0) setWeeklyBudgetCap(budget.weeklyBudget);
    if (budget.dailyCap > 0) setDailyWarningCap(budget.dailyCap);
  }, [userProfile, budget]);

  // =========================================================================
  // TÍNH TOÁN BMR, TDEE, DAILY TARGET, GRAMS THEO THỜI GIAN THỰC (CỘT PHẢI)
  // =========================================================================
  const { bmr, tdee, dailyTargetKcal, proteinGrams, carbsGrams, fatGrams, proteinPerKg } = useMemo(() => {
    const validWeight = currentWeightKg > 0 ? currentWeightKg : 62;
    const validHeight = heightCm > 0 ? heightCm : 168;
    const validAge = age > 0 ? age : 24;

    let calculatedBmr = 10 * validWeight + 6.25 * validHeight - 5 * validAge + (gender === 'male' ? 5 : -161);
    calculatedBmr = Math.round(calculatedBmr);

    const calculatedTdee = Math.round(calculatedBmr * (activityLevel || 1.375));

    let target = calculatedTdee;
    if (nutritionGoal === 'cutting') {
      target = Math.max(1200, calculatedTdee - 400);
    } else if (nutritionGoal === 'bulking') {
      target = calculatedTdee + 300;
    }

    const pPct = proteinPct || 30;
    const cPct = carbsPct || 45;
    const fPct = fatPct || 25;

    const pGrams = Math.round((target * (pPct / 100)) / 4);
    const cGrams = Math.round((target * (cPct / 100)) / 4);
    const fGrams = Math.round((target * (fPct / 100)) / 9);
    const pPerKg = (pGrams / validWeight).toFixed(1);

    return {
      bmr: calculatedBmr,
      tdee: calculatedTdee,
      dailyTargetKcal: target,
      proteinGrams: pGrams,
      carbsGrams: cGrams,
      fatGrams: fGrams,
      proteinPerKg: pPerKg,
    };
  }, [currentWeightKg, heightCm, age, gender, activityLevel, nutritionGoal, proteinPct, carbsPct, fatPct]);

  // Lưu cấu hình và đồng bộ hóa tức thì sang toàn bộ ứng dụng (Header, Sidebar, Bento, AI, Thực đơn)
  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      const scheduleMap: Record<string, string> = {
        nhi_trai: 'Nhị trai (Mùng 1 & Rằm 15 ÂL)',
        tu_trai: 'Tứ trai (Ngày 1, 14, 15, 30 ÂL)',
        thap_trai: 'Thập trai (10 ngày/tháng)',
        fixed_days: 'Thứ cố định trong tuần',
      };

      await updateNutritionSettings({
        gender: gender === 'male' ? 'Nam' : 'Nữ',
        heightCm,
        currentWeightKg,
        targetWeightKg,
        age,
        activityLevel,
        nutritionGoal,
        macros: {
          proteinPct,
          carbsPct,
          fatPct,
          proteinG: proteinGrams,
          carbsG: carbsGrams,
          fatG: fatGrams,
          proteinPerKg: Number(proteinPerKg),
        },
        allergies,
        dislikes,
        foodRestrictions: restrictions,
        lunarVegetarian: {
          enabled: autoLunarVegetarian,
          rule: (lunarSchedule === 'fixed_days' ? 'weekly' : lunarSchedule) as any,
          ruleLabel: scheduleMap[lunarSchedule] || 'Nhị trai (Mùng 1 & Rằm 15 ÂL)',
          proteinSource: vegetarianProteinType,
        },
        weeklyBudget: weeklyBudgetCap,
        dailyCap: dailyWarningCap,
      });

      if (restrictions && restrictions.length > 0) {
        await updateFoodRestrictions(restrictions);
      }

      // Lưu bản ghi lịch sử mới khi user cập nhật cân nặng/mục tiêu (Cô lập theo UserID)
      const newHistoryEntry: WeightHistoryRow = {
        id: `wh-${Date.now()}`,
        dateStr: new Date().toLocaleDateString('vi-VN'),
        weightKg: currentWeightKg,
        goal: nutritionGoal,
        goalLabel:
          nutritionGoal === 'cutting'
            ? 'Giảm mỡ giữ cơ (Cutting)'
            : nutritionGoal === 'bulking'
            ? 'Tăng cơ nạc (Lean Bulking)'
            : 'Duy trì vóc dáng (Maintenance)',
        tdeeKcal: tdee,
        targetKcal: dailyTargetKcal,
        targetProteinG: proteinGrams,
        weeklyBudgetVND: weeklyBudgetCap,
        notes: `Cập nhật ngày ${new Date().toLocaleDateString('vi-VN')} - Tỷ lệ ${proteinPct}P / ${carbsPct}C / ${fatPct}F`,
      };
      setWeightHistoryData((prev) => {
        const updated = [newHistoryEntry, ...prev.filter((item) => item.dateStr !== newHistoryEntry.dateStr)];
        try {
          localStorage.setItem(weightStorageKey, JSON.stringify(updated));
        } catch {}
        return updated;
      });

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      console.error('Lỗi khi lưu cài đặt dinh dưỡng:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // =========================================================================
  // DỮ LIỆU BẢNG LỊCH SỬ CÂN NẶNG & THAY ĐỔI MỤC TIÊU (LƯU & CÔ LẬP THEO USERID)
  // =========================================================================
  const weightStorageKey = getUserStorageKey(currentUser?.userId, 'weight_history');
  const [weightHistoryData, setWeightHistoryData] = useState<WeightHistoryRow[]>(() => {
    try {
      const saved = localStorage.getItem(weightStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: `wh-${Date.now()}`,
        dateStr: new Date().toLocaleDateString('vi-VN'),
        weightKg: userProfile.currentWeightKg || 65,
        goal: userProfile.nutritionGoal || 'maintenance',
        goalLabel:
          userProfile.nutritionGoal === 'cutting'
            ? 'Giảm mỡ giữ cơ (Cutting)'
            : userProfile.nutritionGoal === 'bulking'
            ? 'Tăng cơ nạc (Lean Bulking)'
            : 'Duy trì vóc dáng (Maintenance)',
        tdeeKcal: userProfile.tdee || 2100,
        targetKcal: userProfile.targetCalories || 2100,
        targetProteinG: userProfile.macros?.proteinG || 120,
        weeklyBudgetVND: budget.weeklyBudget || 700000,
        notes: 'Thiết lập ban đầu khi kích hoạt hồ sơ thể chất SmartMeal VN',
      },
    ];
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(weightStorageKey);
      if (saved) {
        setWeightHistoryData(JSON.parse(saved));
      } else {
        const initialRecord: WeightHistoryRow = {
          id: `wh-${Date.now()}`,
          dateStr: new Date().toLocaleDateString('vi-VN'),
          weightKg: userProfile.currentWeightKg || 65,
          goal: userProfile.nutritionGoal || 'maintenance',
          goalLabel:
            userProfile.nutritionGoal === 'cutting'
              ? 'Giảm mỡ giữ cơ (Cutting)'
              : userProfile.nutritionGoal === 'bulking'
              ? 'Tăng cơ nạc (Lean Bulking)'
              : 'Duy trì vóc dáng (Maintenance)',
          tdeeKcal: userProfile.tdee || 2100,
          targetKcal: userProfile.targetCalories || 2100,
          targetProteinG: userProfile.macros?.proteinG || 120,
          weeklyBudgetVND: budget.weeklyBudget || 700000,
          notes: 'Thiết lập ban đầu khi kích hoạt hồ sơ thể chất SmartMeal VN',
        };
        setWeightHistoryData([initialRecord]);
        localStorage.setItem(weightStorageKey, JSON.stringify([initialRecord]));
      }
    } catch {}
  }, [weightStorageKey, userProfile.currentWeightKg, userProfile.nutritionGoal]);

  // Định nghĩa cột cho Bảng Lịch Sử
  const historyColumns: ColumnDef<WeightHistoryRow>[] = [
    {
      key: 'dateStr',
      header: 'Ngày Ghi Nhận',
      sortable: true,
      render: (row) => (
        <span className="font-semibold text-slate-800 text-xs flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-emerald-600" />
          {row.dateStr}
        </span>
      ),
    },
    {
      key: 'weightKg',
      header: 'Cân Nặng (kg)',
      sortable: true,
      render: (row) => (
        <span className="font-black text-xs text-slate-900">
          {row.weightKg.toFixed(1)} kg
        </span>
      ),
    },
    {
      key: 'goalLabel',
      header: 'Mục Tiêu Khi Đó',
      sortable: true,
      render: (row) => {
        const isBulking = row.goal === 'bulking';
        const isCutting = row.goal === 'cutting';
        return (
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${isBulking
              ? 'bg-amber-100 text-amber-800 border-amber-200'
              : isCutting
                ? 'bg-rose-100 text-rose-800 border-rose-200'
                : 'bg-blue-100 text-blue-800 border-blue-200'
            }`}>
            {row.goalLabel}
          </span>
        );
      },
    },
    {
      key: 'tdeeKcal',
      header: 'TDEE (kcal)',
      sortable: true,
      render: (row) => (
        <span className="text-xs font-semibold text-slate-700">
          {row.tdeeKcal} kcal
        </span>
      ),
    },
    {
      key: 'targetProteinG',
      header: 'Đạm Mục Tiêu',
      sortable: true,
      render: (row) => (
        <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
          {row.targetProteinG}g Đạm
        </span>
      ),
    },
    {
      key: 'weeklyBudgetVND',
      header: 'Ngân Sách Tuần',
      sortable: true,
      render: (row) => (
        <span className="text-xs font-mono font-bold text-slate-800">
          {formatVND(row.weeklyBudgetVND)}
        </span>
      ),
    },
    {
      key: 'notes',
      header: 'Ghi Chú Tiến Trình',
      render: (row) => (
        <span className="text-xs text-slate-600 italic">
          {row.notes}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">

      {/* Header Trang Cài Đặt */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 font-bold">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                Cài Đặt Dinh Dưỡng, Tỷ Lệ Macro (Gym), Dị Ứng & Lịch Ăn Chay
              </h2>
              <p className="text-xs text-slate-500">
                Nutrition & Dietary Settings • Đồng bộ hóa công thức TDEE, loại trừ chất dị ứng và tự động hóa thực đơn chay Âm lịch.
              </p>
            </div>
          </div>
        </div>

        {/* Nút lưu nhanh */}
        <button
          onClick={handleSaveSettings}
          disabled={isSaving}
          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-50"
        >
          {isSaving ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>{isSaving ? 'Đang lưu vào SQL...' : 'Lưu Thay Đổi'}</span>
        </button>
      </div>

      {/* Toast thông báo lưu thành công */}
      {saveSuccess && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3.5 rounded-2xl shadow-xl flex items-center gap-3 border border-emerald-400 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <CheckCircle2 className="w-5 h-5 text-white shrink-0" />
          <div className="text-xs">
            <p className="font-bold">Đã lưu cấu hình thành công!</p>
            <p className="text-emerald-100 text-[11px]">Database MS SQL Server & SmartMeal AI đã được cập nhật thông số dinh dưỡng mới.</p>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* BỐ CỤC 2 CỘT CHÍNH: CỘT TRÁI (65%) & CỘT PHẢI (35% STICKY) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* ===================== CỘT TRÁI (65% CHIỀU RỘNG) ===================== */}
        <div className="lg:col-span-8 space-y-6">

          {/* KHỐI 1: CHỈ SỐ CƠ THỂ & CÔNG THỨC TÍNH TDEE */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                <Scale className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  Khối 1: Chỉ Số Cơ Thể & Công Thức Tính TDEE (Body Metrics & Goal)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Công thức Mifflin-St Jeor chuẩn y khoa cho gymer tăng cơ giảm mỡ.
                </p>
              </div>
            </div>

            {/* Các ô nhập chỉ số */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 mb-1 block">Chiều cao (cm)</label>
                <input
                  type="number"
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 mb-1 block">Cân nặng (kg)</label>
                <input
                  type="number"
                  value={currentWeightKg}
                  onChange={(e) => setCurrentWeightKg(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 mb-1 block">Mục tiêu (kg)</label>
                <input
                  type="number"
                  value={targetWeightKg}
                  onChange={(e) => setTargetWeightKg(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-emerald-700 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 mb-1 block">Tuổi</label>
                <input
                  type="number"
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 mb-1 block">Giới tính</label>
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setGender('male')}
                    className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${gender === 'male' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600'
                      }`}
                  >
                    Nam
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('female')}
                    className={`flex-1 py-1.5 rounded-lg font-bold transition-all ${gender === 'female' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600'
                      }`}
                  >
                    Nữ
                  </button>
                </div>
              </div>
            </div>

            {/* Mức độ vận động */}
            <div>
              <label className="font-bold text-slate-700 mb-1.5 text-xs block">
                Mức độ vận động hàng tuần (Activity Level):
              </label>
              <div className="relative">
                <select
                  value={activityLevel}
                  onChange={(e) => setActivityLevel(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer appearance-none"
                >
                  {activityOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} — [{opt.multiplierText}]
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
              </div>
            </div>

            {/* 3 Thẻ chọn Mục tiêu Dinh dưỡng */}
            <div>
              <label className="font-bold text-slate-700 mb-2 text-xs block">
                Mục Tiêu Dinh Dưỡng (Nutrition Goal):
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">

                {/* Thẻ Cutting */}
                <div
                  onClick={() => setNutritionGoal('cutting')}
                  className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${nutritionGoal === 'cutting'
                      ? 'border-rose-500 bg-rose-50/50 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-xs text-rose-900 flex items-center gap-1.5">
                      <Flame className="w-4 h-4 text-rose-600" /> Giảm Mỡ Giữ Cơ
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-rose-200 text-rose-900">
                      -400 kcal
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Cutting: Thâm hụt calo an toàn, giữ cơ bắp, đốt mỡ thừa.
                  </p>
                </div>

                {/* Thẻ Maintenance */}
                <div
                  onClick={() => setNutritionGoal('maintenance')}
                  className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${nutritionGoal === 'maintenance'
                      ? 'border-blue-500 bg-blue-50/50 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-xs text-blue-900 flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-blue-600" /> Duy Trì Vóc Dáng
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-200 text-blue-900">
                      = TDEE
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Maintenance: Giữ nguyên mức tiêu thụ năng lượng hàng ngày.
                  </p>
                </div>

                {/* Thẻ Bulking */}
                <div
                  onClick={() => setNutritionGoal('bulking')}
                  className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${nutritionGoal === 'bulking'
                      ? 'border-emerald-600 bg-emerald-50/60 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-xs text-emerald-950 flex items-center gap-1.5">
                      <Dumbbell className="w-4 h-4 text-emerald-600" /> Tăng Cơ Nạc
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-200 text-emerald-900">
                      +300 kcal
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Lean Bulking: Dư thừa năng lượng sạch để phát triển cơ nạc tối đa.
                  </p>
                </div>

              </div>
            </div>

          </div>

          {/* KHỐI 2: TÙY CHỈNH TỶ LỆ MACRO & PHÂN BỔ BỮA ĂN */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <PieChartIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    Khối 2: Tùy Chỉnh Tỷ Lệ Đa Lượng Macro & Phân Bổ Bữa Ăn
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Kéo thanh trượt điều chỉnh % Đạm - Tinh bột - Chất béo (Tổng luôn = 100%).
                  </p>
                </div>
              </div>

              <span className={`text-xs font-mono font-black px-2.5 py-1 rounded-xl border ${proteinPct + carbsPct + fatPct === 100
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}>
                Tổng: {proteinPct + carbsPct + fatPct}%
              </span>
            </div>

            {/* Preset Diet Buttons */}
            <div>
              <label className="font-bold text-slate-700 mb-1.5 text-xs block">
                Chế độ ăn mẫu gợi ý (Preset Diet):
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleApplyPreset('balanced')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${macroPreset === 'balanced'
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                >
                  Chuẩn Gym Cân Bằng (30P / 45C / 25F)
                </button>

                <button
                  type="button"
                  onClick={() => handleApplyPreset('high_protein')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${macroPreset === 'high_protein'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                >
                  Giàu Đạm - Ít Tinh Bột (40P / 30C / 30F)
                </button>

                <button
                  type="button"
                  onClick={() => handleApplyPreset('keto')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${macroPreset === 'keto'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                >
                  Keto (20P / 5C / 75F)
                </button>

                <button
                  type="button"
                  onClick={() => setMacroPreset('custom')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${macroPreset === 'custom'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                >
                  Tự chỉnh thủ công (Custom)
                </button>
              </div>
            </div>

            {/* 3 Thanh trượt Interactive Range Sliders */}
            <div className="space-y-4 pt-1">

              {/* Thanh trượt Protein (Xanh dương) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-blue-700 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                    Chất Đạm - Protein ({proteinPct}%)
                  </span>
                  <div className="font-bold font-mono text-blue-800 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 text-[11px]">
                    {proteinGrams}g/ngày ~ {proteinPerKg}g/kg thể trọng
                  </div>
                </div>
                <input
                  type="range"
                  min="10"
                  max="60"
                  value={proteinPct}
                  onChange={(e) => handleSliderChange('protein', Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>

              {/* Thanh trượt Carbs (Xanh lá) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-700 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    Đường Bột - Carbs ({carbsPct}%)
                  </span>
                  <div className="font-bold font-mono text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 text-[11px]">
                    {carbsGrams}g/ngày (Carb chuyển hóa chậm)
                  </div>
                </div>
                <input
                  type="range"
                  min="5"
                  max="70"
                  value={carbsPct}
                  onChange={(e) => handleSliderChange('carbs', Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                />
              </div>

              {/* Thanh trượt Fat (Vàng cam) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-700 flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                    Chất Béo Tốt - Fat ({fatPct}%)
                  </span>
                  <div className="font-bold font-mono text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 text-[11px]">
                    {fatGrams}g/ngày (Omega-3, Dầu olive)
                  </div>
                </div>
                <input
                  type="range"
                  min="10"
                  max="80"
                  value={fatPct}
                  onChange={(e) => handleSliderChange('fat', Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
              </div>

            </div>

            {/* Cảnh báo an toàn y tế và giới hạn dinh dưỡng khoa học */}
            {gender === 'female' && dailyTargetKcal < 1200 && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  <strong>🚨 Cảnh báo y tế:</strong> Mức năng lượng {dailyTargetKcal} kcal/ngày dưới ngưỡng an toàn tối thiểu cho nữ giới (1,200 kcal/ngày). Cắt giảm sâu hơn mức này dễ gây mệt mỏi, suy giảm chuyển hóa nền và mất cơ.
                </span>
              </div>
            )}
            {gender === 'male' && dailyTargetKcal < 1500 && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  <strong>🚨 Cảnh báo y tế:</strong> Mức năng lượng {dailyTargetKcal} kcal/ngày dưới ngưỡng an toàn tối thiểu cho nam giới (1,500 kcal/ngày). Hãy điều chỉnh để đảm bảo sức khỏe luyện tập.
                </span>
              </div>
            )}
            {(proteinPct < 15 || fatPct < 15) && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2">
                <Info className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>⚠️ Lưu ý tỷ lệ Macro:</strong> Cơ thể cần tối thiểu 15% Protein và 15% Chất béo thiết yếu để duy trì tái tạo mô cơ và nội tiết.
                </span>
              </div>
            )}

            {/* Tỷ lệ chia Calo cho các bữa trong ngày */}
            <div className="pt-3 border-t border-slate-100">
              <label className="font-bold text-slate-700 mb-2 text-xs block">
                Phân bổ Calo các bữa ăn trong ngày:
              </label>

              {/* Progress Bar Mini trực quan */}
              <div className="w-full h-3 rounded-full overflow-hidden flex bg-slate-100 shadow-inner mb-3">
                <div style={{ width: '25%' }} className="bg-amber-400" title="Bữa Sáng: 25%"></div>
                <div style={{ width: '40%' }} className="bg-blue-500" title="Bữa Trưa: 40%"></div>
                <div style={{ width: '30%' }} className="bg-indigo-600" title="Bữa Tối: 30%"></div>
                <div style={{ width: '5%' }} className="bg-emerald-500" title="Bữa Phụ: 5%"></div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-100 text-center">
                  <div className="font-bold text-amber-900">Bữa Sáng (25%)</div>
                  <div className="font-black text-amber-700 text-xs mt-0.5">
                    {Math.round(dailyTargetKcal * 0.25)} kcal
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-100 text-center">
                  <div className="font-bold text-blue-900">Bữa Trưa (40%)</div>
                  <div className="font-black text-blue-700 text-xs mt-0.5">
                    {Math.round(dailyTargetKcal * 0.40)} kcal
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100 text-center">
                  <div className="font-bold text-indigo-900">Bữa Tối (30%)</div>
                  <div className="font-black text-indigo-700 text-xs mt-0.5">
                    {Math.round(dailyTargetKcal * 0.30)} kcal
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100 text-center">
                  <div className="font-bold text-emerald-900">Bữa Phụ (5%)</div>
                  <div className="font-black text-emerald-700 text-xs mt-0.5">
                    {Math.round(dailyTargetKcal * 0.05)} kcal
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* KHỐI 3: HỒ SƠ AN TOÀN DỊ ỨNG & NGUYÊN LIỆU KIÊNG CỮ */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs">
            <AllergyAndPreferenceSelector
              restrictions={restrictions}
              onChange={handleRestrictionsChange}
              showSaveButton={true}
              onSave={() => handleSaveRestrictions(restrictions)}
              isSaving={isSavingRestrictions}
            />
          </div>

          {/* KHỐI 4: LỊCH ĂN CHAY ÂM LỊCH & TRẦN NGÂN SÁCH */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                <Leaf className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  Khối 4: Lịch Ăn Chay Âm Lịch & Trần Ngân Sách (Lunar & Budget)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tự động phát hiện ngày rằm, mùng 1 Âm lịch và khóa trần chi tiêu đi chợ.
                </p>
              </div>
            </div>

            {/* Công tắc bật ăn chay Âm lịch */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-100">
              <div className="space-y-0.5">
                <div className="font-bold text-xs text-emerald-950 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  Tự động kích hoạt chế độ Ăn Chay theo Lịch Âm Việt Nam
                </div>
                <p className="text-[11px] text-emerald-800">
                  Vào ngày Rằm và Mùng 1, AI sẽ tự động thay thế thịt cá bằng món chay giàu đạm thực vật.
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={autoLunarVegetarian}
                  onChange={(e) => setAutoLunarVegetarian(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
            </div>

            {/* Quy tắc ngày chay */}
            <div>
              <label className="font-bold text-slate-700 mb-1.5 text-xs block">
                Bộ chọn quy tắc ngày ăn chay:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {[
                  { key: 'nhi_trai', label: 'Nhị Trai', desc: 'Mùng 1 & Rằm 15 ÂL' },
                  { key: 'tu_trai', label: 'Tứ Trai', desc: 'Ngày 1, 14, 15, 30 ÂL' },
                  { key: 'thap_trai', label: 'Thập Trai', desc: '10 ngày chay/tháng' },
                  { key: 'fixed_days', label: 'Cố Định', desc: 'Thứ 2 & Thứ 6 tuần' },
                ].map((rule) => (
                  <button
                    key={rule.key}
                    type="button"
                    onClick={() => setLunarSchedule(rule.key as any)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${lunarSchedule === rule.key
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold shadow-2xs'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                      }`}
                  >
                    <div>{rule.label}</div>
                    <div className="text-[10px] text-slate-500 font-normal mt-0.5">{rule.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Tùy chọn bù đắp Protein cho dân Gym */}
            <div>
              <label className="font-bold text-slate-700 mb-1.5 text-xs block">
                Chiến lược nạp Protein ngày chay cho dân Gym:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">

                <div
                  onClick={() => setVegetarianProteinType('ovo_lacto')}
                  className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${vegetarianProteinType === 'ovo_lacto'
                      ? 'border-emerald-600 bg-emerald-50/70 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                >
                  <div className="font-bold text-emerald-950 flex items-center gap-1.5 mb-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Chay Ovo-Lacto (Khuyên dùng cho Gym)
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Cho phép dùng <strong>Trứng gà, Sữa tươi và Whey Protein</strong> vào ngày chay để giữ vững 160g đạm, không sợ mất cơ.
                  </p>
                </div>

                <div
                  onClick={() => setVegetarianProteinType('vegan')}
                  className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${vegetarianProteinType === 'vegan'
                      ? 'border-emerald-600 bg-emerald-50/70 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                >
                  <div className="font-bold text-slate-900 flex items-center gap-1.5 mb-1">
                    <Leaf className="w-4 h-4 text-emerald-600" />
                    Chay Thuần Thực Vật (Vegan)
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    100% từ Đậu hũ non, Tàu hũ ky, Nấm đùi gà, Đậu đen, Đậu gà hữu cơ.
                  </p>
                </div>

              </div>
            </div>

            {/* Cài đặt Trần Ngân Sách */}
            <div className="pt-3 border-t border-slate-100">
              <label className="font-bold text-slate-700 mb-2 text-xs block flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-emerald-600" /> Cài Đặt Trần Ngân Sách Đi Chợ:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[11px] text-slate-600 mb-1 block">Hạn mức tiền ăn tối đa mỗi tuần (VNĐ):</label>
                  <input
                    type="number"
                    step="50000"
                    value={weeklyBudgetCap}
                    onChange={(e) => setWeeklyBudgetCap(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block font-mono">
                    = {formatVND(weeklyBudgetCap)}/tuần
                  </span>
                </div>

                <div>
                  <label className="text-[11px] text-slate-600 mb-1 block">Cảnh báo khi chi tiêu ngày vượt quá (VNĐ):</label>
                  <input
                    type="number"
                    step="5000"
                    value={dailyWarningCap}
                    onChange={(e) => setDailyWarningCap(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold text-rose-700 focus:outline-none focus:border-rose-400"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block font-mono">
                    = {formatVND(dailyWarningCap)}/ngày
                  </span>
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* ===================== CỘT PHẢI (35% CHIỀU RỘNG - STICKY CARD) ===================== */}
        <div className="lg:col-span-4 sticky top-20 space-y-4">

          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-md space-y-5">

            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center font-bold shadow-xs">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-sm text-slate-900">
                  Tổng Hợp Chỉ Số Thời Gian Thực
                </h3>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                Live Macro
              </span>
            </div>

            {/* Donut Chart SVG mô phỏng Macro */}
            <div className="flex items-center justify-center py-2">
              <div className="relative w-40 h-40 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  {/* Vòng nền */}
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="#f1f5f9" strokeWidth="12" />

                  {/* Vòng Protein (Xanh dương) */}
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#2563eb"
                    strokeWidth="12"
                    strokeDasharray={`${(proteinPct / 100) * 238.76} 238.76`}
                    strokeDashoffset="0"
                  />

                  {/* Vòng Carbs (Xanh lá) */}
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#10b981"
                    strokeWidth="12"
                    strokeDasharray={`${(carbsPct / 100) * 238.76} 238.76`}
                    strokeDashoffset={`-${(proteinPct / 100) * 238.76}`}
                  />

                  {/* Vòng Fat (Cam vàng) */}
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#f59e0b"
                    strokeWidth="12"
                    strokeDasharray={`${(fatPct / 100) * 238.76} 238.76`}
                    strokeDashoffset={`-${((proteinPct + carbsPct) / 100) * 238.76}`}
                  />
                </svg>

                {/* Tâm Donut Chart */}
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Mục Tiêu</span>
                  <span className="text-xl font-black text-slate-800 leading-none">{dailyTargetKcal}</span>
                  <span className="text-[10px] text-slate-500 font-bold">kcal/ngày</span>
                </div>
              </div>
            </div>

            {/* Chú thích màu Macro */}
            <div className="flex items-center justify-around text-[11px] font-bold border-b border-slate-100 pb-3">
              <span className="flex items-center gap-1.5 text-blue-700">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span> Đạm {proteinPct}%
              </span>
              <span className="flex items-center gap-1.5 text-emerald-700">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Carb {carbsPct}%
              </span>
              <span className="flex items-center gap-1.5 text-amber-700">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Fat {fatPct}%
              </span>
            </div>

            {/* Các con số tổng hợp tính toán theo thời gian thực */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50">
                <span className="text-slate-600 font-medium">BMR (Năng lượng nền cơ thể):</span>
                <span className="font-bold font-mono text-slate-800">{bmr} kcal</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50">
                <span className="text-slate-600 font-medium">TDEE (Năng lượng tiêu hao):</span>
                <span className="font-bold font-mono text-indigo-700">{tdee} kcal</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50/80 border border-emerald-100">
                <span className="text-emerald-900 font-bold">Mục tiêu nạp mỗi ngày:</span>
                <span className="font-black font-mono text-emerald-700 text-sm">{dailyTargetKcal} kcal/ngày</span>
              </div>

              {/* Định lượng chi tiết Grams */}
              <div className="p-3 rounded-2xl bg-slate-100/80 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Định Lượng Khối Lượng:</div>
                <div className="flex items-center justify-between font-mono font-bold text-xs">
                  <span className="text-blue-700">{proteinGrams}g Protein ({proteinPerKg}g/kg)</span>
                  <span className="text-emerald-700">{carbsGrams}g Carbs</span>
                  <span className="text-amber-700">{fatGrams}g Fat</span>
                </div>
              </div>

              <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 text-[11px]">
                <span className="text-slate-500">Chi phí TB mỗi 100g Protein:</span>
                <span className="font-bold text-slate-700 font-mono">~22.000đ (Bách Hóa Xanh/Chợ)</span>
              </div>
            </div>

            {/* Nút bấm chính: Lưu & Cập nhật AI */}
            <button
              onClick={handleSaveSettings}
              disabled={isSaving}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-700 hover:to-indigo-700 text-white font-bold text-xs shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>💾 Lưu Cấu Hình & Cập Nhật Thực Đơn AI</span>
            </button>

            <p className="text-[10px] text-slate-400 text-center italic">
              *Tự động đồng bộ vào Stored Procedure sp_Update_User_Health_Profile & Prompt Gemini.
            </p>

          </div>

        </div>

      </div>

      {/* ========================================================================= */}
      {/* KHU VỰC DƯỚI CÙNG (FULL WIDTH) - BẢNG LỊCH SỬ CÂN NẶNG & THAY ĐỔI MỤC TIÊU */}
      {/* ========================================================================= */}
      <div className="space-y-3 pt-2">
        <StandardDataTable
          title="Bảng Lịch Sử Cân Nặng & Thay Đổi Mục Tiêu Dinh Dưỡng"
          subtitle="Ghi lại tiến trình thay đổi chỉ số cân nặng, TDEE, khẩu phần Protein và ngân sách qua từng giai đoạn luyện tập"
          columns={historyColumns}
          data={weightHistoryData}
          searchPlaceholder="Tìm kiếm theo ghi chú, ngày ghi nhận hoặc mục tiêu..."
          enableDietFilter={false}
          enableStoreFilter={false}
          enablePriceRangeFilter={false}
          enableAllergenToggle={false}
          defaultSortKey="dateStr"
          defaultSortOrder="DESC"
          defaultPageSize="10"
        />
      </div>

    </div>
  );
};
