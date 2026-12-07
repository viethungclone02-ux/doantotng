import React, { useState, useEffect, useMemo } from 'react';
import {
  CalendarDays,
  ShoppingBag,
  Refrigerator,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Leaf,
  Plus,
  Minus,
  Trash2,
  Search,
  ArrowRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FileDown,
  History,
  CheckSquare,
  Square,
  Wallet,
  Loader2,
  Utensils,
  Store,
  Sparkles,
  ArrowUpDown
} from 'lucide-react';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import { recipeService } from '../../services/recipeService';
import {
  groceryService,
  ShoppingScheduleItem,
  ShoppingScheduleRecord,
} from '../../services/groceryService';
import { convertSolar2Lunar } from '../../utils/lunarCalendar';
import { UNIFIED_RECIPES } from '../../data/unifiedRecipes';
import { checkTextHasAllergen, containsFoodTerm } from '../../services/aiService';

interface CatalogDish {
  recipeId: number;
  code: string;
  name: string;
  mealType: string;
  calories: number;
  protein: number;
  cost: number;
  isVegetarian: boolean;
  ingredients: Array<{ name: string; amount: number; unit: string }>;
}

interface ScheduledDishSelection {
  key: string;
  dateStr: string;
  recipeId: number;
  name: string;
  servings: number;
  isVegetarian: boolean;
  ingredients: Array<{ name: string; amount: number; unit: string }>;
}

interface ShoppingSchedulerProps {
  onNavigateToTab?: (tabId: string) => void;
}

const WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function formatDateISO(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatDateVN(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('T')[0].split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export const ShoppingScheduler: React.FC<ShoppingSchedulerProps> = ({ onNavigateToTab }) => {
  const { currentUser, userProfile, budget, formatVND, refreshAppDataFromDb } = useApp() as any;

  const todayDate = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const todayIso = useMemo(() => formatDateISO(todayDate), [todayDate]);

  // Key lưu nháp theo UserID để F5 không bị mất tiến trình đang làm
  const draftStorageKey = getUserStorageKey(currentUser?.userId, 'shopping_scheduler_state');

  const initialDraft = useMemo(() => {
    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (raw) return JSON.parse(raw);
    } catch {}
    return null;
  }, [draftStorageKey]);

  const [activeMainTab, setActiveMainTab] = useState<'create' | 'history'>(
    initialDraft?.activeMainTab === 'history' ? 'history' : 'create'
  );
  const [step, setStep] = useState<1 | 2 | 3>(
    initialDraft?.step === 2 || initialDraft?.step === 3 ? initialDraft.step : 1
  );

  // Tháng đang xem trên Lịch (hỗ trợ lùi/tiến sang các tháng sau thoải mái)
  const [viewYear, setViewYear] = useState<number>(
    initialDraft?.viewYear || todayDate.getFullYear()
  );
  const [viewMonth, setViewMonth] = useState<number>(
    initialDraft?.viewMonth ?? todayDate.getMonth() // 0..11
  );

  const [selectedDate, setSelectedDate] = useState<string>(
    initialDraft?.selectedDate && initialDraft.selectedDate >= todayIso
      ? initialDraft.selectedDate
      : todayIso
  );
  const [scheduleTitle, setScheduleTitle] = useState<string>(initialDraft?.scheduleTitle || '');
  const [selections, setSelections] = useState<ScheduledDishSelection[]>(
    Array.isArray(initialDraft?.selections) ? initialDraft.selections : []
  );
  const [previewItems, setPreviewItems] = useState<ShoppingScheduleItem[]>(
    Array.isArray(initialDraft?.previewItems) ? initialDraft.previewItems : []
  );
  const [savedSchedule, setSavedSchedule] = useState<ShoppingScheduleRecord | null>(
    initialDraft?.savedSchedule || null
  );
  const [webCheckedMap, setWebCheckedMap] = useState<Record<number, boolean>>(
    initialDraft?.webCheckedMap || {}
  );

  // Khi đổi tài khoản khác -> nạp đúng dữ liệu nháp của tài khoản đó
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        setActiveMainTab(parsed.activeMainTab === 'history' ? 'history' : 'create');
        setStep(parsed.step === 2 || parsed.step === 3 ? parsed.step : 1);
        setViewYear(parsed.viewYear || todayDate.getFullYear());
        setViewMonth(parsed.viewMonth ?? todayDate.getMonth());
        setSelectedDate(parsed.selectedDate >= todayIso ? parsed.selectedDate : todayIso);
        setScheduleTitle(parsed.scheduleTitle || '');
        setSelections(Array.isArray(parsed.selections) ? parsed.selections : []);
        setPreviewItems(Array.isArray(parsed.previewItems) ? parsed.previewItems : []);
        setSavedSchedule(parsed.savedSchedule || null);
        setWebCheckedMap(parsed.webCheckedMap || {});
      } else {
        setActiveMainTab('create');
        setStep(1);
        setViewYear(todayDate.getFullYear());
        setViewMonth(todayDate.getMonth());
        setSelectedDate(todayIso);
        setScheduleTitle('');
        setSelections([]);
        setPreviewItems([]);
        setSavedSchedule(null);
        setWebCheckedMap({});
      }
    } catch {}
  }, [draftStorageKey, todayIso, todayDate]);

  // Tự động lưu trạng thái vào LocalStorage theo UserID để F5 giữ nguyên 100%
  useEffect(() => {
    try {
      localStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          activeMainTab,
          step,
          viewYear,
          viewMonth,
          selectedDate,
          scheduleTitle,
          selections,
          previewItems,
          savedSchedule,
          webCheckedMap,
        })
      );
    } catch {}
  }, [
    draftStorageKey,
    activeMainTab,
    step,
    viewYear,
    viewMonth,
    selectedDate,
    scheduleTitle,
    selections,
    previewItems,
    savedSchedule,
    webCheckedMap,
  ]);

  // Xây dựng lưới Lịch Tháng đầy đủ (Thứ 2 -> Chủ Nhật, hiện trọn vẹn mọi ngày trong tháng)
  const monthCalendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1, 12, 0, 0);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Đổi Chủ nhật (0) -> 6, Thứ 2 (1) -> 0 ...
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

    const cells: Array<
      | null
      | {
          iso: string;
          dayNum: number;
          lunarStr: string;
          isVegDay: boolean;
          isPast: boolean;
          isToday: boolean;
        }
    > = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day, 12, 0, 0);
      const iso = formatDateISO(d);
      const lunar = convertSolar2Lunar(day, viewMonth + 1, viewYear, 12);
      const isUserVegDay =
        Boolean(userProfile?.lunarVegetarian?.enabled) &&
        (lunar.day === 1 || lunar.day === 15);
      cells.push({
        iso,
        dayNum: day,
        lunarStr: `${String(lunar.day).padStart(2, '0')}/${String(lunar.month).padStart(2, '0')}`,
        isVegDay: isUserVegDay,
        isPast: iso < todayIso,
        isToday: iso === todayIso,
      });
    }

    return cells;
  }, [viewYear, viewMonth, userProfile?.lunarVegetarian?.enabled, todayIso]);

  const canGoPrevMonth =
    viewYear > todayDate.getFullYear() ||
    (viewYear === todayDate.getFullYear() && viewMonth > todayDate.getMonth());

  const handlePrevMonth = () => {
    if (!canGoPrevMonth) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // Kho món ăn
  const [catalog, setCatalog] = useState<CatalogDish[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [dishSearch, setDishSearch] = useState('');
  const [mealFilter, setMealFilter] = useState<'ALL' | 'Breakfast' | 'Lunch' | 'Dinner'>('ALL');
  const [onlyVegFilter, setOnlyVegFilter] = useState(false);

  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Tab Lịch sử đã tạo (4 tiêu chí chuẩn)
  const [historyList, setHistoryList] = useState<ShoppingScheduleRecord[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [histSearch, setHistSearch] = useState('');
  const [histStatus, setHistStatus] = useState<'ALL' | 'PLANNED' | 'COMPLETED'>('ALL');
  const [histSortBy, setHistSortBy] = useState<'CreatedAt' | 'StartDate' | 'TotalEstimatedCost'>('CreatedAt');
  const [histSortOrder, setHistSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [histPage, setHistPage] = useState(1);
  const [histPageSize, setHistPageSize] = useState<'10' | '20' | '50' | 'All'>('10');
  const [histTotalRecords, setHistTotalRecords] = useState(0);
  const [histTotalPages, setHistTotalPages] = useState(1);

  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Tự động bật lọc Chay nếu ngày đang chọn là Mùng 1 / Rằm Âm lịch
  useEffect(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    if (y && m && d && userProfile?.lunarVegetarian?.enabled) {
      const lunar = convertSolar2Lunar(d, m, y, 12);
      if (lunar.day === 1 || lunar.day === 15) {
        setOnlyVegFilter(true);
      }
    }
  }, [selectedDate, userProfile?.lunarVegetarian?.enabled]);

  // Tải trọn vẹn Kho Món Ăn đồng bộ (SQL + UNIFIED_RECIPES + Món AI của User)
  useEffect(() => {
    const fetchCatalog = async () => {
      setIsLoadingCatalog(true);
      const byName = new Map<string, CatalogDish>();

      // 1. Nạp trước toàn bộ Kho món chuẩn UNIFIED_RECIPES
      (UNIFIED_RECIPES as any[]).forEach((u, idx) => {
        const name = String(u.name || '').trim();
        if (!name) return;
        byName.set(name.toLowerCase(), {
          recipeId: -(idx + 1),
          code: String(u.code || `REC_${idx + 1}`),
          name,
          mealType: String(u.mealType || 'Lunch'),
          calories: Number(u.calories || 0),
          protein: Number(u.protein || 0),
          cost: Number(u.cost || 0),
          isVegetarian: Boolean(u.isVegetarian),
          ingredients: Array.isArray(u.ingredients)
            ? u.ingredients.map((x: any) => ({
                name: String(x.name || '').trim(),
                amount: Number(x.amount || 100),
                unit: String(x.unit || 'g'),
              }))
            : [],
        });
      });

      // 2. Hợp nhất toàn bộ món thật từ SQL Server (bao gồm cả món AI của User đã lưu vào SQL)
      try {
        const res = await recipeService.getRecipes({ pageSize: 'All' });
        if (res?.success && Array.isArray(res.data)) {
          res.data.forEach((r: any) => {
            const code = String(r.RecipeCode || r.code || '');
            const name = String(r.RecipeName || r.name || '').trim();
            if (!name) return;

            let parsedIngs: Array<{ name: string; amount: number; unit: string }> = [];
            if (r.IngredientsJson) {
              try {
                const raw = JSON.parse(r.IngredientsJson);
                if (Array.isArray(raw)) {
                  parsedIngs = raw
                    .map((x: any) => ({
                      name: String(x.name || x.IngredientName || '').trim(),
                      amount: Number(x.amount ?? x.Amount ?? 100),
                      unit: String(x.unit || x.Unit || 'g'),
                    }))
                    .filter((x: any) => x.name);
                }
              } catch {}
            } else if (Array.isArray(r.ingredients) && r.ingredients.length > 0) {
              parsedIngs = r.ingredients
                .map((x: any) => ({
                  name: String(x.name || x.IngredientName || '').trim(),
                  amount: Number(x.amount ?? x.Amount ?? 100),
                  unit: String(x.unit || x.Unit || 'g'),
                }))
                .filter((x: any) => x.name);
            }

            const existing = byName.get(name.toLowerCase());
            if (parsedIngs.length === 0 && existing?.ingredients?.length) {
              parsedIngs = existing.ingredients;
            }

            byName.set(name.toLowerCase(), {
              recipeId: Number(r.RecipeId || r.id || existing?.recipeId || 0),
              code: code || existing?.code || '',
              name,
              mealType: String(r.MealType || r.mealType || existing?.mealType || 'Lunch'),
              calories: Number(r.TotalCalories || r.calories || existing?.calories || 0),
              protein: Number(r.TotalProteinG || r.protein || existing?.protein || 0),
              cost: Number(r.EstimatedCostVND || r.cost || existing?.cost || 0),
              isVegetarian: Boolean(r.IsVegetarian ?? r.isVegetarian ?? existing?.isVegetarian),
              ingredients: parsedIngs,
            });
          });
        }
      } catch (err: any) {
        showToast(err?.message || 'Không thể tải danh sách món ăn từ máy chủ, đang dùng Kho món nội bộ.', 'err');
      }

      // 3. Hợp nhất thêm các món AI vừa tạo trong localStorage của User (nếu chưa có trong SQL)
      try {
        const aiKey = getUserStorageKey(currentUser?.userId, 'ai_created_recipes');
        const aiRaw = localStorage.getItem(aiKey);
        if (aiRaw) {
          const parsedAi = JSON.parse(aiRaw);
          if (Array.isArray(parsedAi)) {
            parsedAi.forEach((m: any, idx: number) => {
              const name = String(m?.name || '').trim();
              if (!name || byName.has(name.toLowerCase())) return;
              const mType =
                m.mealTypeLabel === 'Bữa Sáng'
                  ? 'Breakfast'
                  : m.mealTypeLabel === 'Bữa Tối'
                    ? 'Dinner'
                    : m.mealType || 'Lunch';
              byName.set(name.toLowerCase(), {
                recipeId: -(10000 + idx),
                code: String(m.code || `AI_${idx + 1}`),
                name,
                mealType: mType,
                calories: Number(m.calories || 450),
                protein: Number(m.protein || 30),
                cost: Number(m.cost || 30000),
                isVegetarian: Boolean(m.isVegetarian),
                ingredients: Array.isArray(m.ingredients)
                  ? m.ingredients
                      .map((x: any) => ({
                        name: String(x.name || '').trim(),
                        amount: Number(x.amount || 100),
                        unit: String(x.unit || 'g'),
                      }))
                      .filter((x: any) => x.name)
                  : [],
              });
            });
          }
        }
      } catch {}

      setCatalog(Array.from(byName.values()));
      setIsLoadingCatalog(false);
    };

    fetchCatalog();
    const handleRecipesUpdated = () => fetchCatalog();
    window.addEventListener('smartmeal_recipes_updated', handleRecipesUpdated);
    return () => window.removeEventListener('smartmeal_recipes_updated', handleRecipesUpdated);
  }, [currentUser?.userId]);

  const allergyKeywords = useMemo(() => {
    const raw: string[] = Array.isArray(userProfile?.allergies) ? userProfile.allergies : [];
    return raw.map((s) => s.toLowerCase().trim()).filter(Boolean);
  }, [userProfile?.allergies]);

  const dislikeKeywords = useMemo(() => {
    const raw: string[] = Array.isArray(userProfile?.dislikes) ? userProfile.dislikes : [];
    return raw.map((s) => s.toLowerCase().trim()).filter(Boolean);
  }, [userProfile?.dislikes]);

  const getDishDislikeMatches = (dish: CatalogDish): string[] => {
    if (dislikeKeywords.length === 0) return [];
    const haystack = `${dish.name} , ${dish.ingredients.map((i) => i.name).join(' , ')}`.toLowerCase();
    return dislikeKeywords.filter((kw) => containsFoodTerm(haystack, kw));
  };

  const isDishAllergic = (dish: CatalogDish): boolean => {
    if (allergyKeywords.length === 0) return false;
    const haystack = `${dish.name} , ${dish.ingredients.map((i) => i.name).join(' , ')}`.toLowerCase();
    return allergyKeywords.some((kw) => checkTextHasAllergen(haystack, kw));
  };

  const filteredDishes = useMemo(() => {
    return catalog.filter((d) => {
      if (isDishAllergic(d)) return false;
      if (mealFilter !== 'ALL' && d.mealType !== mealFilter) return false;
      if (onlyVegFilter && !d.isVegetarian) return false;
      if (dishSearch.trim()) {
        const q = dishSearch.toLowerCase().trim();
        const inName = d.name.toLowerCase().includes(q);
        const inIng = d.ingredients.some((i) => i.name.toLowerCase().includes(q));
        if (!inName && !inIng) return false;
      }
      return true;
    });
  }, [catalog, mealFilter, onlyVegFilter, dishSearch, allergyKeywords]);

  const handleAddDishToDate = (dish: CatalogDish) => {
    const key = `${selectedDate}_${dish.recipeId}`;
    setSelections((prev) => {
      const existing = prev.find((s) => s.key === key);
      if (existing) {
        return prev.map((s) => (s.key === key ? { ...s, servings: Math.min(10, s.servings + 1) } : s));
      }
      return [
        ...prev,
        {
          key,
          dateStr: selectedDate,
          recipeId: dish.recipeId,
          name: dish.name,
          servings: 1,
          isVegetarian: dish.isVegetarian,
          ingredients: dish.ingredients,
        },
      ];
    });
  };

  const handleUpdateServings = (key: string, delta: number) => {
    setSelections((prev) =>
      prev
        .map((s) => (s.key === key ? { ...s, servings: s.servings + delta } : s))
        .filter((s) => s.servings > 0)
    );
  };

  const handleRemoveSelection = (key: string) => {
    setSelections((prev) => prev.filter((s) => s.key !== key));
  };

  const handleProceedToStep2 = async () => {
    if (selections.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 món ăn vào lịch trước khi tiếp tục.', 'err');
      return;
    }

    setIsPreviewLoading(true);
    try {
      const res = await groceryService.previewSchedule(
        selections.map((s) => {
          const catalogMatch = catalog.find((c) => c.recipeId === s.recipeId);
          return {
            recipeId: s.recipeId,
            servings: s.servings,
            dishName: s.name,
            scheduledDate: s.dateStr,
            ingredients:
              s.ingredients && s.ingredients.length > 0
                ? s.ingredients
                : catalogMatch?.ingredients || [],
          };
        })
      );
      if (res?.success && res.data?.items) {
        setPreviewItems(res.data.items);
        setStep(2);
      }
    } catch (err: any) {
      showToast(err?.message || 'Không thể tổng hợp nguyên liệu đi chợ. Vui lòng thử lại.', 'err');
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const recalcRowCost = (unit: string, qty: number, unitPrice: number): number => {
    if (qty <= 0) return 0;
    const isWeightOrVol = ['g', 'ml', 'gram'].includes(unit.toLowerCase());
    return Math.round(isWeightOrVol ? (qty / 1000) * unitPrice : qty * unitPrice);
  };

  const formatUnitPriceLabel = (unit: string, unitPrice: number): string => {
    const lower = unit.toLowerCase();
    if (lower === 'g' || lower === 'gram') return `${formatVND(unitPrice)}/kg`;
    if (lower === 'ml') return `${formatVND(unitPrice)}/lít`;
    return `${formatVND(unitPrice)}/${unit}`;
  };

  const handleToggleItemCheck = (idx: number) => {
    setPreviewItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const nextChecked = !item.isChecked;
        const nextQty =
          nextChecked && item.customQuantityG <= 0
            ? Math.max(1, item.neededQuantityG)
            : item.customQuantityG;
        return {
          ...item,
          isChecked: nextChecked,
          customQuantityG: nextQty,
          estimatedCostVND: recalcRowCost(item.unit, nextQty, item.unitPriceVND),
        };
      })
    );
  };

  const handleChangeCustomQty = (idx: number, rawVal: string) => {
    const qty = Math.max(0, Number(rawVal) || 0);
    setPreviewItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        return {
          ...item,
          customQuantityG: qty,
          isChecked: qty > 0,
          estimatedCostVND: recalcRowCost(item.unit, qty, item.unitPriceVND),
        };
      })
    );
  };

  const liveTotalCost = useMemo(
    () =>
      previewItems
        .filter((i) => i.isChecked)
        .reduce((sum, i) => sum + Number(i.estimatedCostVND || 0), 0),
    [previewItems]
  );

  const groupedPreviewItems = useMemo(() => {
    const groups: Record<string, Array<{ item: ShoppingScheduleItem; idx: number }>> = {};
    previewItems.forEach((item, idx) => {
      const cat = item.category || 'Rau củ';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push({ item, idx });
    });
    return groups;
  }, [previewItems]);

  const scheduleDateRange = useMemo(() => {
    if (selections.length === 0) return { start: selectedDate, end: selectedDate };
    const sorted = [...selections].map((s) => s.dateStr).sort();
    return { start: sorted[0], end: sorted[sorted.length - 1] };
  }, [selections, selectedDate]);

  const handleSaveSchedule = async () => {
    const checkedCount = previewItems.filter((i) => i.isChecked && i.customQuantityG > 0).length;
    if (checkedCount === 0) {
      showToast('Vui lòng chọn ít nhất 1 nguyên liệu cần mua.', 'err');
      return;
    }

    const autoTitle =
      scheduleTitle.trim() ||
      `Đi chợ ngày ${formatDateVN(scheduleDateRange.start)} (${selections.length} món)`;

    setIsSaving(true);
    try {
      const res = await groceryService.saveSchedule({
        scheduleTitle: autoTitle,
        startDate: scheduleDateRange.start,
        endDate: scheduleDateRange.end,
        selectedRecipes: selections.map((s) => ({
          recipeId: s.recipeId,
          name: s.name,
          dateStr: s.dateStr,
          servings: s.servings,
        })),
        totalEstimatedCost: liveTotalCost,
        items: previewItems,
      });

      if (res?.success) {
        const activeItems = previewItems.filter((i) => i.isChecked && i.customQuantityG > 0);
        const newRecord: ShoppingScheduleRecord = {
          scheduleId: res.data.scheduleId,
          scheduleTitle: autoTitle,
          startDate: scheduleDateRange.start,
          endDate: scheduleDateRange.end,
          totalEstimatedCost: liveTotalCost,
          status: 'PLANNED',
          createdAt: new Date().toISOString(),
          checkedItemsCount: activeItems.length,
          selectedRecipes: selections.map((s) => ({
            recipeId: s.recipeId,
            name: s.name,
            dateStr: s.dateStr,
            servings: s.servings,
          })),
          items: activeItems,
        };
        setSavedSchedule(newRecord);
        setWebCheckedMap({});
        setStep(3);
        showToast('Đã lưu lịch đi chợ thành công!');
      }
    } catch (err: any) {
      showToast(err?.message || 'Không thể lưu lịch đi chợ.', 'err');
    } finally {
      setIsSaving(false);
    }
  };

  const loadHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const res = await groceryService.getSchedules({
        search: histSearch.trim() || undefined,
        status: histStatus,
        sortBy: histSortBy,
        sortOrder: histSortOrder,
        page: histPage,
        pageSize: histPageSize,
      });
      if (res?.success) {
        setHistoryList(res.data || []);
        setHistTotalRecords(res.pagination?.totalRecords || 0);
        setHistTotalPages(res.pagination?.totalPages || 1);
      }
    } catch (err: any) {
      showToast(err?.message || 'Không thể tải lịch sử đi chợ.', 'err');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (activeMainTab === 'history') {
      loadHistory();
    }
  }, [activeMainTab, histSearch, histStatus, histSortBy, histSortOrder, histPage, histPageSize]);

  const handleCompleteSchedule = async (target: ShoppingScheduleRecord) => {
    setIsCompleting(true);
    try {
      const res = await groceryService.completeSchedule(target.scheduleId);
      showToast(res.message || 'Đã cập nhật Tủ Lạnh Ảo và trừ Ví chợ thành công!');
      if (savedSchedule?.scheduleId === target.scheduleId) {
        setSavedSchedule({ ...target, status: 'COMPLETED' });
      }
      if (typeof refreshAppDataFromDb === 'function') {
        refreshAppDataFromDb();
      }
      if (activeMainTab === 'history') {
        loadHistory();
      }
    } catch (err: any) {
      showToast(err?.message || 'Không thể hoàn tất lịch đi chợ.', 'err');
    } finally {
      setIsCompleting(false);
    }
  };

  const handleExportPdf = (record: ShoppingScheduleRecord) => {
    const activeItems = (record.items || []).filter(
      (i) => i.isChecked !== false && Number(i.customQuantityG) > 0
    );
    const grouped: Record<string, ShoppingScheduleItem[]> = {};
    activeItems.forEach((it) => {
      const cat = it.category || 'Khác';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(it);
    });

    const recipesHtml = (record.selectedRecipes || [])
      .map(
        (r: any) =>
          `<li><strong>${r.name}</strong> — ${r.servings} người ăn (${formatDateVN(r.dateStr)})</li>`
      )
      .join('');

    const groupsHtml = Object.entries(grouped)
      .map(
        ([cat, list]) => `
        <h3 style="margin: 16px 0 6px; font-size: 14px; color: #059669; border-bottom: 1px solid #d1fae5; padding-bottom: 4px;">
          Khu vực: ${cat} (${list.length} món)
        </h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <thead>
            <tr style="background: #f8fafc; text-align: left;">
              <th style="padding: 7px 8px; border: 1px solid #e2e8f0; width: 36px; text-align: center;">Mua</th>
              <th style="padding: 7px 8px; border: 1px solid #e2e8f0;">Nguyên liệu</th>
              <th style="padding: 7px 8px; border: 1px solid #e2e8f0;">Cần mua thêm</th>
              <th style="padding: 7px 8px; border: 1px solid #e2e8f0;">Tồn tủ lạnh</th>
              <th style="padding: 7px 8px; border: 1px solid #e2e8f0; text-align: right;">Ước tính</th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map(
                (it) => `
              <tr>
                <td style="padding: 7px 8px; border: 1px solid #e2e8f0; text-align: center; font-size: 15px;">☐</td>
                <td style="padding: 7px 8px; border: 1px solid #e2e8f0; font-weight: 600;">${it.ingredientName}</td>
                <td style="padding: 7px 8px; border: 1px solid #e2e8f0; font-weight: 700; color: #059669;">${Number(it.customQuantityG)} ${it.unit}</td>
                <td style="padding: 7px 8px; border: 1px solid #e2e8f0; color: #64748b;">${Number(it.inPantryQuantityG) > 0 ? `Còn ${Number(it.inPantryQuantityG)} ${it.unit}` : 'Chưa có'}</td>
                <td style="padding: 7px 8px; border: 1px solid #e2e8f0; text-align: right;">${Number(it.estimatedCostVND || 0).toLocaleString('vi-VN')}đ</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      )
      .join('');

    const win = window.open('', '_blank', 'width=860,height=900');
    if (!win) {
      showToast('Trình duyệt đang chặn cửa sổ bật lên. Vui lòng cho phép Pop-up để xuất PDF.', 'err');
      return;
    }

    win.document.write(`
      <!DOCTYPE html>
      <html lang="vi">
        <head>
          <meta charset="UTF-8" />
          <title>${record.scheduleTitle} - SmartMeal VN</title>
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; padding: 28px; max-width: 780px; margin: 0 auto; }
            @media print { .no-print { display: none; } body { padding: 0; } }
          </style>
        </head>
        <body>
          <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #059669; padding-bottom: 12px;">
            <div>
              <div style="font-size: 20px; font-weight: 800; color: #059669;">SMARTMEAL VN — DANH SÁCH ĐI CHỢ</div>
              <div style="font-size: 15px; font-weight: 700; margin-top: 4px;">${record.scheduleTitle}</div>
              <div style="font-size: 12px; color: #475569; margin-top: 2px;">
                Ngày áp dụng: ${formatDateVN(record.startDate)} → ${formatDateVN(record.endDate)}
              </div>
            </div>
            <div style="text-align: right;">
              <div style="font-size: 12px; color: #64748b;">Tổng chi phí dự kiến</div>
              <div style="font-size: 20px; font-weight: 900; color: #059669;">
                ${Number(record.totalEstimatedCost || 0).toLocaleString('vi-VN')}đ
              </div>
            </div>
          </div>

          ${
            recipesHtml
              ? `<div style="margin-top: 14px; background: #f8fafc; padding: 10px 14px; border-radius: 8px; border: 1px solid #e2e8f0;">
                  <div style="font-size: 13px; font-weight: 700; margin-bottom: 4px;">Thực đơn đã chọn nấu:</div>
                  <ul style="margin: 0; padding-left: 18px; font-size: 12px; line-height: 1.6;">${recipesHtml}</ul>
                </div>`
              : ''
          }

          ${groupsHtml}

          <div style="margin-top: 22px; font-size: 11px; color: #64748b; text-align: center; border-top: 1px dashed #cbd5e1; padding-top: 10px;">
            Xuất từ hệ thống SmartMeal VN • Đồ án Tốt nghiệp Khoa CNTT - Trường Đại học Lạc Hồng
          </div>
          <script>
            window.onload = function() { setTimeout(function() { window.print(); }, 250); };
          </script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const remainingBudget = Number(budget?.remainingWeek || 0);
  const isOverBudget = remainingBudget > 0 && liveTotalCost > remainingBudget;
  const isNearBudget = !isOverBudget && remainingBudget > 0 && liveTotalCost >= remainingBudget * 0.8;

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold flex items-center gap-2 border ${
            toast.type === 'ok'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-rose-600 text-white border-rose-500'
          }`}
        >
          {toast.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header & Nút chuyển Tab */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-emerald-600" />
            Lên Lịch Đi Chợ Chủ Động
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Chọn ngày trong tháng hoặc tháng sau &amp; món muốn nấu → Đối chiếu Tủ Lạnh Ảo → Xuất PDF đi chợ.
          </p>
        </div>

        <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveMainTab('create')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeMainTab === 'create'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Tạo Lịch Đi Chợ
          </button>
          <button
            type="button"
            onClick={() => setActiveMainTab('history')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeMainTab === 'history'
                ? 'bg-white text-emerald-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Lịch Sử Đã Tạo
          </button>
        </div>
      </div>

      {activeMainTab === 'create' && (
        <div className="space-y-6">
          {/* Stepper 3 Bước */}
          <div className="grid grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
            {[
              { s: 1, title: 'Bước 1: Chọn Ngày & Món Ăn', sub: `${selections.length} món đã chọn` },
              { s: 2, title: 'Bước 2: Đối Chiếu Tủ Lạnh & Tick Chọn', sub: 'Tùy chỉnh định lượng cần mua' },
              { s: 3, title: 'Bước 3: Hoàn Tất & Xuất PDF', sub: 'Checklist & Nạp tủ lạnh' },
            ].map((st) => {
              const active = step === st.s;
              const done = step > st.s;
              return (
                <div
                  key={st.s}
                  className={`p-3 rounded-xl border transition-all flex items-center gap-3 ${
                    active
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : done
                        ? 'bg-slate-50 border-emerald-200 text-emerald-700'
                        : 'bg-slate-50/60 border-slate-200/70 text-slate-400'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-full text-xs font-black flex items-center justify-center shrink-0 ${
                      active || done ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {done ? '✓' : st.s}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{st.title}</p>
                    <p className="text-[11px] opacity-80 truncate hidden sm:block">{st.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ---------------- BƯỚC 1: LỊCH THÁNG ĐẦY ĐỦ & CHỌN MÓN ---------------- */}
          {step === 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Cột Trái: Lịch Tháng Đầy Đủ (hỗ trợ qua tháng sau) */}
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Tên lịch đi chợ (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={scheduleTitle}
                    onChange={(e) => setScheduleTitle(e.target.value)}
                    placeholder="VD: Đi chợ cuối tuần / đầu tháng sau..."
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:border-emerald-500 outline-none"
                  />
                </div>

                {/* Thanh điều hướng Tháng / Năm */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">
                      1. Chọn ngày dự định nấu
                    </span>
                    {userProfile?.lunarVegetarian?.enabled && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        🌱 Tự nhắc Mùng 1 &amp; Rằm
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                    <button
                      type="button"
                      disabled={!canGoPrevMonth}
                      onClick={handlePrevMonth}
                      className="p-1.5 rounded-lg hover:bg-white disabled:opacity-35 text-slate-700 cursor-pointer"
                      title="Tháng trước"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-extrabold text-slate-800">
                        Tháng {String(viewMonth + 1).padStart(2, '0')} / {viewYear}
                      </span>
                      {(viewMonth !== todayDate.getMonth() || viewYear !== todayDate.getFullYear()) && (
                        <button
                          type="button"
                          onClick={() => {
                            setViewYear(todayDate.getFullYear());
                            setViewMonth(todayDate.getMonth());
                            setSelectedDate(todayIso);
                          }}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 cursor-pointer"
                        >
                          Hôm nay
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleNextMonth}
                      className="p-1.5 rounded-lg hover:bg-white text-slate-700 cursor-pointer flex items-center gap-0.5 text-xs font-bold"
                      title="Xem tháng sau"
                    >
                      <span className="text-[10px] text-emerald-700 hidden sm:inline">Tháng sau</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Thứ trong tuần */}
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {WEEKDAY_HEADERS.map((w) => (
                      <div key={w} className="text-[10px] font-extrabold text-slate-400 py-1">
                        {w}
                      </div>
                    ))}
                  </div>

                  {/* Ô ngày đầy đủ trong tháng */}
                  <div className="grid grid-cols-7 gap-1">
                    {monthCalendarCells.map((cell, idx) => {
                      if (!cell) {
                        return <div key={`empty-${idx}`} className="h-12" />;
                      }
                      const isSelected = cell.iso === selectedDate;
                      const countOnDay = selections.filter((s) => s.dateStr === cell.iso).length;

                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          disabled={cell.isPast}
                          onClick={() => setSelectedDate(cell.iso)}
                          className={`h-12 rounded-xl border text-center transition-all relative flex flex-col items-center justify-center ${
                            cell.isPast
                              ? 'bg-slate-50/40 border-slate-100 text-slate-300 cursor-not-allowed'
                              : isSelected
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-md cursor-pointer'
                                : cell.isVegDay
                                  ? 'bg-emerald-50/80 border-emerald-300 text-slate-800 hover:bg-emerald-100/70 cursor-pointer'
                                  : cell.isToday
                                    ? 'bg-white border-emerald-400 text-slate-900 ring-1 ring-emerald-400/40 cursor-pointer'
                                    : 'bg-slate-50/80 border-slate-200/80 text-slate-700 hover:bg-slate-100 cursor-pointer'
                          }`}
                        >
                          <span className="text-xs font-extrabold leading-none">{cell.dayNum}</span>
                          <span
                            className={`text-[9px] mt-0.5 leading-none ${
                              isSelected
                                ? 'text-emerald-100'
                                : cell.isPast
                                  ? 'text-slate-300'
                                  : cell.isVegDay
                                    ? 'text-emerald-700 font-bold'
                                    : 'text-slate-400'
                            }`}
                          >
                            {cell.lunarStr}
                          </span>
                          {countOnDay > 0 && (
                            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center">
                              {countOnDay}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Danh sách món đã chọn */}
                <div className="border-t border-slate-100 pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold text-slate-800">
                      Món đã chọn ({selections.length} món)
                    </h3>
                    {selections.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelections([])}
                        className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Xóa tất cả
                      </button>
                    )}
                  </div>

                  {selections.length === 0 ? (
                    <div className="p-5 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-400">
                      Chưa chọn món nào. Hãy bấm nút <strong>+ Chọn</strong> ở Kho món ăn bên phải.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                      {selections.map((s) => (
                        <div
                          key={s.key}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                              {formatDateVN(s.dateStr)}
                            </span>
                            <p className="text-xs font-bold text-slate-800 mt-1 truncate">{s.name}</p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleUpdateServings(s.key, -1)}
                              className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-extrabold text-slate-800 min-w-[46px] text-center">
                              {s.servings} người
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateServings(s.key, 1)}
                              className="w-6 h-6 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveSelection(s.key)}
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={selections.length === 0 || isPreviewLoading}
                    onClick={handleProceedToStep2}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isPreviewLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Đang tổng hợp &amp; đối chiếu Tủ lạnh ảo...</span>
                      </>
                    ) : (
                      <>
                        <span>Tổng hợp nguyên liệu &amp; Kiểm tra Tủ lạnh</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Cột Phải: Kho Món Ăn */}
              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                      <Utensils className="w-4 h-4 text-emerald-600" />
                      Chọn món cho ngày {formatDateVN(selectedDate)}
                    </h3>
                    {allergyKeywords.length > 0 && (
                      <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1 mt-0.5">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        Đã tự động ẩn mọi món chứa dị ứng: {userProfile.allergies.join(', ')}
                      </p>
                    )}
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyVegFilter}
                      onChange={(e) => setOnlyVegFilter(e.target.checked)}
                      className="accent-emerald-600"
                    />
                    <Leaf className="w-3.5 h-3.5" />
                    Chỉ hiện món Chay
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={dishSearch}
                      onChange={(e) => setDishSearch(e.target.value)}
                      placeholder="Tìm món ăn hoặc nguyên liệu trong Kho món ăn..."
                      className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-emerald-500 outline-none"
                    />
                  </div>
                  <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                    {[
                      { id: 'ALL', label: 'Tất cả' },
                      { id: 'Breakfast', label: 'Sáng' },
                      { id: 'Lunch', label: 'Trưa' },
                      { id: 'Dinner', label: 'Tối' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMealFilter(m.id as any)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                          mealFilter === m.id ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {isLoadingCatalog ? (
                  <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    Đang tải danh sách món từ Kho món ăn...
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto pr-1">
                    {filteredDishes.map((dish) => {
                      const dislikesMatched = getDishDislikeMatches(dish);
                      const selectedOnDate = selections.find(
                        (s) => s.dateStr === selectedDate && s.recipeId === dish.recipeId
                      );

                      return (
                        <div
                          key={dish.recipeId}
                          className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 ${
                            selectedOnDate
                              ? 'bg-emerald-50/60 border-emerald-400'
                              : 'bg-white border-slate-200 hover:border-emerald-300'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                                {dish.mealType === 'Breakfast'
                                  ? 'Bữa Sáng'
                                  : dish.mealType === 'Dinner'
                                    ? 'Bữa Tối'
                                    : 'Bữa Trưa'}
                              </span>
                              {dish.isVegetarian && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">
                                  🌱 Chay
                                </span>
                              )}
                            </div>

                            <h4 className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">
                              {dish.name}
                            </h4>

                            {dish.ingredients.length > 0 && (
                              <p className="text-[11px] text-slate-500 truncate">
                                {dish.ingredients.map((i) => i.name).join(', ')}
                              </p>
                            )}

                            {dislikesMatched.length > 0 && (
                              <div className="px-2 py-1 rounded-lg bg-amber-50 border border-amber-300 text-[10px] font-bold text-amber-800 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                                <span>Cảnh báo không thích: Có {dislikesMatched.join(', ')}</span>
                              </div>
                            )}
                          </div>

                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                            <div className="text-[11px] font-semibold text-slate-600">
                              <span className="text-emerald-700 font-extrabold">{formatVND(dish.cost)}</span> •{' '}
                              {dish.calories} kcal • {dish.protein}g P
                            </div>

                            <button
                              type="button"
                              onClick={() => handleAddDishToDate(dish)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              {selectedOnDate ? `Đã chọn (${selectedOnDate.servings})` : 'Chọn'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------------- BƯỚC 2: TỔNG HỢP NGUYÊN LIỆU & ĐỐI CHIẾU TỦ LẠNH ---------------- */}
          {step === 2 && (
            <div className="space-y-5">
              <div
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isOverBudget
                    ? 'bg-rose-50 border-rose-300 text-rose-900'
                    : isNearBudget
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm shrink-0">
                    <Wallet
                      className={`w-5 h-5 ${
                        isOverBudget ? 'text-rose-600' : isNearBudget ? 'text-amber-600' : 'text-emerald-600'
                      }`}
                    />
                  </div>
                  <div>
                    <p className="text-xs font-extrabold">
                      Tổng tiền đi chợ dự kiến:{' '}
                      <span className="text-base">{formatVND(liveTotalCost)}</span>
                    </p>
                    <p className="text-[11px] opacity-85">
                      Ví chợ tuần còn lại: <strong>{formatVND(remainingBudget)}</strong>
                      {isOverBudget && ' — 🚨 Đang vượt hạn mức Ví chợ còn lại!'}
                      {isNearBudget && ' — ⚠️ Sắp chạm trần ngân sách tuần.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Sửa món đã chọn
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleSaveSchedule}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>Hoàn tất &amp; Lưu danh sách</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {Object.entries(groupedPreviewItems).map(([category, rows]) => (
                  <div
                    key={category}
                    className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden"
                  >
                    <div className="px-5 py-3 bg-slate-50 border-b border-slate-200/70 flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                        Khu vực: {category} ({rows.length} nguyên liệu)
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Đơn giá tính theo Bảng giá thị trường (BHX / Chợ / WinMart)
                      </span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {rows.map(({ item, idx }) => (
                        <div
                          key={`${item.ingredientName}-${idx}`}
                          className={`px-5 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center transition-colors ${
                            item.isChecked ? 'bg-white' : 'bg-slate-50/70 opacity-65'
                          }`}
                        >
                          <div className="md:col-span-4 flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={item.isChecked}
                              onChange={() => handleToggleItemCheck(idx)}
                              className="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0"
                            />
                            <div>
                              <p
                                className={`text-xs sm:text-sm font-bold ${
                                  item.isChecked ? 'text-slate-800' : 'line-through text-slate-400'
                                }`}
                              >
                                {item.ingredientName}
                              </p>
                              <span className="text-[10px] font-semibold text-slate-500">
                                Đơn giá: {formatUnitPriceLabel(item.unit, item.unitPriceVND)} • Rẻ nhất tại{' '}
                                {item.cheapestStoreCode === 'CHO'
                                  ? 'Chợ Dân Sinh'
                                  : item.cheapestStoreCode === 'WIN'
                                    ? 'WinMart+'
                                    : 'Bách Hóa Xanh'}
                              </span>
                            </div>
                          </div>

                          <div className="md:col-span-4 flex flex-wrap items-center gap-2 text-xs">
                            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                              Cần: <strong>{item.neededQuantityG} {item.unit}</strong>
                            </span>
                            {item.inPantryQuantityG > 0 ? (
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold flex items-center gap-1">
                                <Refrigerator className="w-3.5 h-3.5" />
                                Tủ còn {item.inPantryQuantityG} {item.unit}
                              </span>
                            ) : (
                              <span className="px-2 py-1 rounded-lg bg-slate-50 text-slate-400 text-[11px]">
                                Tủ chưa có
                              </span>
                            )}
                          </div>

                          <div className="md:col-span-2 flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              step={['g', 'ml'].includes(item.unit.toLowerCase()) ? 10 : 1}
                              value={item.customQuantityG}
                              onChange={(e) => handleChangeCustomQty(idx, e.target.value)}
                              className="w-20 px-2.5 py-1.5 text-xs font-bold text-right rounded-lg border border-slate-200 focus:border-emerald-500 outline-none"
                            />
                            <span className="text-xs text-slate-500 font-semibold">{item.unit}</span>
                          </div>

                          <div className="md:col-span-2 text-right font-extrabold text-xs sm:text-sm text-emerald-700">
                            {item.isChecked ? formatVND(item.estimatedCostVND) : '0đ'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ---------------- BƯỚC 3: HOÀN TẤT & HIỂN THỊ ---------------- */}
          {step === 3 && savedSchedule && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-emerald-200 p-6 shadow-sm space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {savedSchedule.status === 'COMPLETED'
                        ? 'Đã mua xong & Nạp Tủ Lạnh Ảo'
                        : 'Đã lưu lịch đi chợ'}
                    </span>
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-800 mt-1">
                      {savedSchedule.scheduleTitle}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Áp dụng: {formatDateVN(savedSchedule.startDate)} → {formatDateVN(savedSchedule.endDate)} • Tổng dự kiến:{' '}
                      <strong className="text-emerald-700">{formatVND(savedSchedule.totalEstimatedCost)}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleExportPdf(savedSchedule)}
                      className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileDown className="w-4 h-4" />
                      Xuất file PDF đi chợ
                    </button>

                    {savedSchedule.status !== 'COMPLETED' && (
                      <button
                        type="button"
                        disabled={isCompleting}
                        onClick={() => handleCompleteSchedule(savedSchedule)}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer"
                      >
                        {isCompleting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <ShoppingBag className="w-4 h-4" />
                        )}
                        Đã mua xong (Nạp Tủ lạnh &amp; Trừ Ví)
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onNavigateToTab?.('price-compare')}
                      className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Store className="w-4 h-4" />
                      So sánh giá 3 siêu thị →
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Checklist đi chợ trực tiếp trên Web (Bấm để đánh dấu món đã nhặt vào giỏ)
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(savedSchedule.items || []).map((it, idx) => {
                      const picked = Boolean(webCheckedMap[idx]);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setWebCheckedMap((p) => ({ ...p, [idx]: !p[idx] }))}
                          className={`p-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                            picked
                              ? 'bg-emerald-50/70 border-emerald-300 text-slate-400 line-through'
                              : 'bg-slate-50/70 border-slate-200 text-slate-800 hover:border-emerald-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {picked ? (
                              <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-bold truncate">{it.ingredientName}</p>
                              <span className="text-[10px] text-slate-500">{it.category}</span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-xs font-extrabold text-emerald-700">
                              {Number(it.customQuantityG)} {it.unit}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {formatVND(Number(it.estimatedCostVND || 0))}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setSelections([]);
                      setPreviewItems([]);
                      setScheduleTitle('');
                      setSavedSchedule(null);
                      setWebCheckedMap({});
                      setStep(1);
                    }}
                    className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    + Tạo lịch đi chợ mới khác
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: LỊCH SỬ ĐÃ TẠO */}
      {activeMainTab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={histSearch}
                onChange={(e) => {
                  setHistSearch(e.target.value);
                  setHistPage(1);
                }}
                placeholder="Tìm theo tên lịch, món hoặc nguyên liệu..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:border-emerald-500 outline-none"
              />
            </div>

            <select
              value={histStatus}
              onChange={(e) => {
                setHistStatus(e.target.value as any);
                setHistPage(1);
              }}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white"
            >
              <option value="ALL">Trạng thái: Tất cả</option>
              <option value="PLANNED">Đang lên lịch (Chưa mua)</option>
              <option value="COMPLETED">Đã mua &amp; Nạp tủ lạnh</option>
            </select>

            <div className="flex items-center gap-2">
              <select
                value={histSortBy}
                onChange={(e) => setHistSortBy(e.target.value as any)}
                className="flex-1 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white"
              >
                <option value="CreatedAt">Sắp xếp: Ngày tạo</option>
                <option value="StartDate">Sắp xếp: Ngày đi chợ</option>
                <option value="TotalEstimatedCost">Sắp xếp: Tổng tiền</option>
              </select>
              <button
                type="button"
                onClick={() => setHistSortOrder((p) => (p === 'DESC' ? 'ASC' : 'DESC'))}
                className="px-2.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold flex items-center gap-1 cursor-pointer"
                title="Đảo chiều sắp xếp"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                {histSortOrder}
              </button>
            </div>

            <select
              value={histPageSize}
              onChange={(e) => {
                setHistPageSize(e.target.value as any);
                setHistPage(1);
              }}
              className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white"
            >
              <option value="10">Hiển thị: 10 dòng / trang</option>
              <option value="20">Hiển thị: 20 dòng / trang</option>
              <option value="50">Hiển thị: 50 dòng / trang</option>
              <option value="All">Hiển thị: Tất cả</option>
            </select>
          </div>

          {isLoadingHistory ? (
            <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              Đang tải lịch sử đi chợ...
            </div>
          ) : historyList.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Chưa có lịch đi chợ nào khớp điều kiện lọc.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-y border-slate-200">
                    <th className="py-3 px-3 font-bold">Tên Lịch Đi Chợ</th>
                    <th className="py-3 px-3 font-bold">Ngày Áp Dụng</th>
                    <th className="py-3 px-3 font-bold">Số Nguyên Liệu</th>
                    <th className="py-3 px-3 font-bold">Tổng Dự Kiến</th>
                    <th className="py-3 px-3 font-bold">Trạng Thái</th>
                    <th className="py-3 px-3 font-bold text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historyList.map((row) => (
                    <tr key={row.scheduleId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-bold text-slate-800">{row.scheduleTitle}</td>
                      <td className="py-3 px-3 text-slate-600">
                        {formatDateVN(row.startDate)} → {formatDateVN(row.endDate)}
                      </td>
                      <td className="py-3 px-3 text-slate-600">{row.checkedItemsCount} nguyên liệu</td>
                      <td className="py-3 px-3 font-extrabold text-emerald-700">
                        {formatVND(row.totalEstimatedCost)}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            row.status === 'COMPLETED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {row.status === 'COMPLETED' ? 'Đã mua xong' : 'Đang lên lịch'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right space-x-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSavedSchedule(row);
                            setWebCheckedMap({});
                            setStep(3);
                            setActiveMainTab('create');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 font-bold text-slate-700 cursor-pointer"
                        >
                          Xem
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportPdf(row)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
                        >
                          PDF
                        </button>
                        {row.status !== 'COMPLETED' && (
                          <button
                            type="button"
                            disabled={isCompleting}
                            onClick={() => handleCompleteSchedule(row)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                          >
                            Đã mua
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Tổng cộng: {histTotalRecords} lịch đi chợ</span>
            {histPageSize !== 'All' && histTotalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={histPage <= 1}
                  onClick={() => setHistPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40 font-bold cursor-pointer"
                >
                  Trước
                </button>
                <span className="font-bold text-slate-700">
                  Trang {histPage} / {histTotalPages}
                </span>
                <button
                  type="button"
                  disabled={histPage >= histTotalPages}
                  onClick={() => setHistPage((p) => Math.min(histTotalPages, p + 1))}
                  className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40 font-bold cursor-pointer"
                >
                  Sau
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
