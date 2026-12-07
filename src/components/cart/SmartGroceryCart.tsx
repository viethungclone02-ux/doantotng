import React, { useState, useEffect, useMemo } from 'react';
import {
  groceryService,
  GroceryItemData,
  MarketPriceBoardItem,
  CustomStoreOption,
} from '../../services/groceryService';
import { pantryService } from '../../services/pantryService';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import { ReceiptScannerModal } from '../scanner/ReceiptScannerModal';
import {
  ShoppingCart,
  Store,
  Leaf,
  Camera,
  CheckCircle2,
  Refrigerator,
  Sparkles,
  Check,
  TrendingDown,
  X,
  Plus,
  Coins,
  ShieldCheck,
  Receipt,
  Search,
  Filter,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Trash2,
  RefreshCw,
  Calendar,
  Edit3,
  Clock,
  Tag,
  BarChart3,
  Info,
} from 'lucide-react';

export interface ExtraGroceryItem {
  id: string;
  ingredientId?: number;
  name: string;
  amount: number;
  unit: string;
  expectedPrice: number;
  actualPrice?: number;
  storeCode: string;
  customStoreName?: string;
  compartment: 'CoolChiller' | 'Freezer' | 'DryPantry';
  isPurchased: boolean;
}

export interface SmartGroceryCartProps {
  onNavigateToTab?: (tab: 'meal-planner' | 'smart-cart' | string) => void;
}

type PlanChoice = 'PA1' | 'PA2' | 'PA3' | 'PA4' | 'PA5';

const PRESET_EXTRA_STORES = [
  { code: 'Siêu thị Co.opmart Biên Hòa', label: 'Siêu thị Co.opmart' },
  { code: 'Big C Đồng Nai', label: 'Big C / GO!' },
  { code: 'Lotte Mart', label: 'Lotte Mart' },
  { code: 'Aeon Mall', label: 'Aeon Mall' },
];

function formatRelativeUpdated(dateStr?: string | null): string {
  if (!dateStr) return 'Giá tham khảo';
  const ts = new Date(dateStr).getTime();
  if (isNaN(ts)) return 'Giá tham khảo';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 5) return 'Vừa cập nhật';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} giờ trước`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Hôm qua';
  if (diffDay <= 30) return `${diffDay} ngày trước`;
  return new Date(ts).toLocaleDateString('vi-VN');
}

function isRecentlyScannedOrUpdated(dateStr?: string | null): boolean {
  if (!dateStr) return false;
  const ts = new Date(dateStr).getTime();
  if (isNaN(ts)) return false;
  // Trong vòng 6 giờ gần nhất (mới quét OCR hoặc user vừa sửa giá)
  return Date.now() - ts <= 6 * 3600 * 1000;
}

function calcLineCost(qty: number, unit: string, normalizedPricePerKgOrUnit: number): number {
  const u = (unit || 'g').toLowerCase().trim();
  if (u === 'g' || u === 'ml' || u === 'gram') {
    return Math.round((qty / 1000) * normalizedPricePerKgOrUnit);
  }
  return Math.round(qty * normalizedPricePerKgOrUnit);
}

export const SmartGroceryCart: React.FC<SmartGroceryCartProps> = ({ onNavigateToTab }) => {
  const { currentUser, formatVND } = useApp();

  // Storage keys tách biệt theo UserID
  const scopeStorageKey = getUserStorageKey(currentUser?.userId, 'grocery_scope');
  const planStorageKey = getUserStorageKey(currentUser?.userId, 'grocery_selected_plan');
  const customStoreStorageKey = getUserStorageKey(currentUser?.userId, 'grocery_custom_store_name');
  const purchasedStorageKey = getUserStorageKey(currentUser?.userId, 'grocery_purchased_items');
  const actualPricesStorageKey = getUserStorageKey(currentUser?.userId, 'grocery_actual_prices');
  const itemStoresStorageKey = getUserStorageKey(currentUser?.userId, 'grocery_item_stores');
  const extraItemsStorageKey = getUserStorageKey(currentUser?.userId, 'grocery_extra_items');
  const currentMealPlanSyncKey = getUserStorageKey(currentUser?.userId, 'current_meal_plan');

  // Chế độ xem: Giỏ Đi Chợ vs Bảng Giá Tham Khảo & Cập Nhật Thực Tế
  const [activeSubView, setActiveSubView] = useState<'cart' | 'market'>('cart');
  const [showPantrySufficient, setShowPantrySufficient] = useState<boolean>(false);

  // 1. Phạm vi gom nguyên liệu: 3 ngày hoặc 7 ngày
  const [scopeRange, setScopeRange] = useState<'3_days' | '7_days'>(() => {
    try {
      const saved = localStorage.getItem(scopeStorageKey);
      if (saved === '3_days' || saved === '7_days') return saved;
    } catch {}
    return '3_days';
  });

  const handleSetScopeRange = (range: '3_days' | '7_days') => {
    setScopeRange(range);
    try {
      localStorage.setItem(scopeStorageKey, range);
    } catch {}
  };

  // 2. Phương án mua sắm đang chọn: PA1..PA5
  const [selectedPlan, setSelectedPlan] = useState<PlanChoice>(() => {
    try {
      const saved = localStorage.getItem(planStorageKey) as PlanChoice | null;
      if (saved && ['PA1', 'PA2', 'PA3', 'PA4', 'PA5'].includes(saved)) return saved;
    } catch {}
    return 'PA1';
  });

  const handleSelectPlan = (plan: PlanChoice) => {
    setSelectedPlan(plan);
    try {
      localStorage.setItem(planStorageKey, plan);
    } catch {}
  };

  // Tên cửa hàng tùy chọn cho PA 5 (Mua ở nơi khác ngoài BHX / Chợ / WinMart)
  const [selectedCustomStoreName, setSelectedCustomStoreName] = useState<string>(() => {
    try {
      return localStorage.getItem(customStoreStorageKey) || 'Siêu thị Co.opmart Biên Hòa';
    } catch {}
    return 'Siêu thị Co.opmart Biên Hòa';
  });

  const [isTypingNewCustomStore, setIsTypingNewCustomStore] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(customStoreStorageKey, selectedCustomStoreName);
    } catch {}
  }, [selectedCustomStoreName, customStoreStorageKey]);

  // 3. Danh sách ID món đã mua (Checkbox 'Đã mua')
  const [purchasedIds, setPurchasedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(purchasedStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(purchasedStorageKey, JSON.stringify(purchasedIds));
    } catch {}
  }, [purchasedIds, purchasedStorageKey]);

  // 4. Giá mua thực tế & nơi mua từng món do người dùng điều chỉnh
  const [actualPrices, setActualPrices] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(actualPricesStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(actualPricesStorageKey, JSON.stringify(actualPrices));
    } catch {}
  }, [actualPrices, actualPricesStorageKey]);

  const [itemCustomStores, setItemCustomStores] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(itemStoresStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(itemStoresStorageKey, JSON.stringify(itemCustomStores));
    } catch {}
  }, [itemCustomStores, itemStoresStorageKey]);

  // 5. Danh sách món mua lẻ do người dùng tự thêm
  const [extraItems, setExtraItems] = useState<ExtraGroceryItem[]>(() => {
    try {
      const saved = localStorage.getItem(extraItemsStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(extraItemsStorageKey, JSON.stringify(extraItems));
    } catch {}
  }, [extraItems, extraItemsStorageKey]);

  // 6. Dữ liệu từ Backend (sp_Get_Smart_Grocery_List + Bảng Giá Tham Khảo + Tủ Lạnh Ảo)
  const [rawItems, setRawItems] = useState<GroceryItemData[]>([]);
  const [marketItems, setMarketItems] = useState<MarketPriceBoardItem[]>([]);
  const [customStoresList, setCustomStoresList] = useState<CustomStoreOption[]>([]);
  const [livePantryRows, setLivePantryRows] = useState<any[]>([]);
  const [mealPlanSyncTick, setMealPlanSyncTick] = useState(0);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isCheckingOut, setIsCheckingOut] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Bộ lọc Giỏ hàng
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStore, setFilterStore] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'unpurchased' | 'purchased'>('all');
  const [sortBy, setSortBy] = useState<'price_asc' | 'price_desc' | 'name_asc'>('price_asc');
  const [pageSize, setPageSize] = useState<number | 'all'>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Bộ lọc Bảng Giá Tham Khảo
  const [marketSearch, setMarketSearch] = useState('');
  const [marketCategory, setMarketCategory] = useState('ALL');
  const [marketSort, setMarketSort] = useState<'recent' | 'cheapest' | 'name'>('recent');

  // Modals state
  const [isAddExtraModalOpen, setIsAddExtraModalOpen] = useState(false);
  const [isOcrModalOpen, setIsOcrModalOpen] = useState(false);
  const [isUpdatePriceModalOpen, setIsUpdatePriceModalOpen] = useState(false);

  // Form thêm món mua lẻ
  const [extraName, setExtraName] = useState('');
  const [extraAmount, setExtraAmount] = useState<number>(1);
  const [extraUnit, setExtraUnit] = useState('kg');
  const [extraPrice, setExtraPrice] = useState<number>(35000);
  const [extraStore, setExtraStore] = useState<string>('BHX');
  const [extraCustomStoreText, setExtraCustomStoreText] = useState<string>('');
  const [extraCompartment, setExtraCompartment] = useState<'CoolChiller' | 'Freezer' | 'DryPantry'>('CoolChiller');

  // Form Cập nhật giá thực tế tại nơi mua (Tab Bảng Giá hoặc từ Giỏ)
  const [editingMarketItem, setEditingMarketItem] = useState<MarketPriceBoardItem | null>(null);
  const [newMarketIngName, setNewMarketIngName] = useState('');
  const [newMarketCategory, setNewMarketCategory] = useState('Thịt cá');
  const [updateQty, setUpdateQty] = useState<number>(1);
  const [updateUnit, setUpdateUnit] = useState<string>('kg');
  const [updatePaidPrice, setUpdatePaidPrice] = useState<number>(50000);
  const [updateStoreChoice, setUpdateStoreChoice] = useState<string>('BHX');
  const [updateCustomStoreInput, setUpdateCustomStoreInput] = useState<string>('');
  const [isSavingMarketPrice, setIsSavingMarketPrice] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4500);
  };

  // Tải đồng thời Giỏ hàng SQL + Bảng Giá Tham Khảo Thị Trường + Tủ Lạnh Ảo
  const loadGroceryData = async () => {
    setIsLoading(true);
    try {
      const days = scopeRange === '3_days' ? 3 : 7;
      const [compareRes, marketRes, pantryRes] = await Promise.allSettled([
        groceryService.getComparison(currentUser?.userId, days),
        groceryService.getMarketPrices(),
        pantryService.getPantry(currentUser?.userId),
      ]);

      if (compareRes.status === 'fulfilled' && compareRes.value?.success) {
        setRawItems(compareRes.value.data?.items || []);
      }
      if (marketRes.status === 'fulfilled' && marketRes.value?.success) {
        setMarketItems(marketRes.value.data?.items || []);
        setCustomStoresList(marketRes.value.data?.customStores || []);
      }
      if (pantryRes.status === 'fulfilled' && pantryRes.value?.success) {
        setLivePantryRows(pantryRes.value.data?.all || []);
      }
    } catch (err) {
      console.warn('Lỗi tải dữ liệu đi chợ:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadGroceryData();
    const handleRefresh = () => {
      setMealPlanSyncTick((t) => t + 1);
      loadGroceryData();
    };
    window.addEventListener('smartmeal_receipt_synced', handleRefresh);
    window.addEventListener('smartmeal_pantry_updated', handleRefresh);
    window.addEventListener('smartmeal_mealplan_updated', handleRefresh);
    return () => {
      window.removeEventListener('smartmeal_receipt_synced', handleRefresh);
      window.removeEventListener('smartmeal_pantry_updated', handleRefresh);
      window.removeEventListener('smartmeal_mealplan_updated', handleRefresh);
    };
  }, [currentUser?.userId, scopeRange]);

  // Danh sách các cửa hàng ngoài 3 nơi chuẩn để hiển thị trong PA 5 & Dropdown
  const availableOtherStoreOptions = useMemo(() => {
    const map = new Map<string, string>();
    PRESET_EXTRA_STORES.forEach((p) => map.set(p.code.toLowerCase(), p.code));
    customStoresList.forEach((cs) => {
      if (cs.storeName && !/bách hóa xanh|^chợ dân sinh|winmart\+/i.test(cs.storeName)) {
        map.set(cs.storeName.toLowerCase(), cs.storeName);
      }
    });
    if (selectedCustomStoreName.trim()) {
      map.set(selectedCustomStoreName.trim().toLowerCase(), selectedCustomStoreName.trim());
    }
    return Array.from(map.values());
  }, [customStoresList, selectedCustomStoreName]);

  // Hợp nhất nguyên liệu từ SQL (sp_Get_Smart_Grocery_List) + Thực đơn tuần hiện hành (meal_plan_v2) đối chiếu Bảng Giá & Tủ Lạnh
  const mergedMenuItems = useMemo(() => {
    const byName = new Map<string, GroceryItemData>();
    const clearedW0Key = getUserStorageKey(currentUser?.userId, 'meal_plan_cleared_w0');
    const v2PlanKey = getUserStorageKey(currentUser?.userId, 'meal_plan_v2');
    const isCleared = localStorage.getItem(clearedW0Key) === 'true';

    if (!isCleared) {
      rawItems.forEach((it) => {
        byName.set(it.IngredientName.toLowerCase().trim(), { ...it });
      });
    }

    try {
      const savedPlanStr = localStorage.getItem(v2PlanKey);
      if (savedPlanStr) {
        const parsedDays = JSON.parse(savedPlanStr);
        if (Array.isArray(parsedDays) && parsedDays.length > 0) {
          const daysCount = scopeRange === '3_days' ? Math.min(3, parsedDays.length) : parsedDays.length;
          const agg = new Map<string, { name: string; amount: number; unit: string }>();

          for (let i = 0; i < daysCount; i++) {
            const d = parsedDays[i];
            const meals = [d?.breakfast, d?.lunch, d?.dinner].filter(Boolean);
            for (const meal of meals) {
              if (!Array.isArray(meal.ingredients)) continue;
              for (const ing of meal.ingredients) {
                const rawName = String(ing?.name || '').trim();
                if (!rawName) continue;
                const key = rawName.toLowerCase();
                let amt = parseFloat(String(ing?.amount || '100').replace(/[^\d.]/g, '')) || 100;
                let u = String(ing?.unit || 'g').trim();
                if (u.toLowerCase() === 'kg') {
                  amt *= 1000;
                  u = 'g';
                } else if (u.toLowerCase() === 'l' || u.toLowerCase() === 'lít') {
                  amt *= 1000;
                  u = 'ml';
                }
                const prev = agg.get(key);
                if (prev) {
                  prev.amount += amt;
                } else {
                  agg.set(key, { name: rawName, amount: amt, unit: u });
                }
              }
            }
          }

          agg.forEach((val, key) => {
            // Nếu đã có trong rawItems SQL thì bỏ qua không nhân đôi
            const alreadyMatched = Array.from(byName.keys()).some(
              (k) => k === key || k.includes(key) || key.includes(k)
            );
            if (alreadyMatched) return;

            // Tra cứu giá chuẩn từ marketItems
            const matchedMarket = marketItems.find((m) => {
              const mKey = m.ingredientName.toLowerCase();
              return mKey === key || mKey.includes(key) || key.includes(mKey);
            });

            // Đối chiếu Tủ Lạnh Ảo hiện có
            const matchedPantry = livePantryRows.filter((p) => {
              const pName = String(p.IngredientName || '').toLowerCase();
              return pName && (pName === key || pName.includes(key) || key.includes(pName));
            });
            const inPantryQty = matchedPantry.reduce(
              (s, p) => s + Number(p.CurrentQuantity || 0),
              0
            );

            const defaultUnit = matchedMarket?.defaultUnit || val.unit || 'g';
            const totalNeeded = Math.round(val.amount);
            const toBuy = Math.max(0, totalNeeded - inPantryQty);

            const priceBHX = matchedMarket?.priceBHX || (defaultUnit === 'quả' ? 3500 : 65000);
            const priceCho = matchedMarket?.priceCho || Math.round(priceBHX * 0.88);
            const priceWin = matchedMarket?.priceWinMart || Math.round(priceBHX * 1.08);

            const costBHX = calcLineCost(toBuy || totalNeeded, defaultUnit, priceBHX);
            const costCho = calcLineCost(toBuy || totalNeeded, defaultUnit, priceCho);
            const costWin = calcLineCost(toBuy || totalNeeded, defaultUnit, priceWin);

            const cheapestCode: 'BHX' | 'CHO' | 'WIN' =
              costCho <= costBHX && costCho <= costWin
                ? 'CHO'
                : costBHX <= costWin
                  ? 'BHX'
                  : 'WIN';

            byName.set(key, {
              IngredientId: matchedMarket?.ingredientId || 0,
              IngredientCode: matchedMarket?.ingredientCode || `PLAN_${key.slice(0, 8)}`,
              IngredientName: matchedMarket?.ingredientName || val.name,
              Category: matchedMarket?.category || 'Rau củ',
              DefaultUnit: defaultUnit,
              TotalNeeded: totalNeeded,
              InPantry: inPantryQty,
              ToBuyAmount: toBuy,
              PriceBHX: priceBHX,
              PriceCho: priceCho,
              PriceWinMart: priceWin,
              PriceAverage: matchedMarket?.averagePriceVND || priceBHX,
              CostBHX: toBuy > 0 ? costBHX : 0,
              CostCho: toBuy > 0 ? costCho : 0,
              CostWinMart: toBuy > 0 ? costWin : 0,
              CheapestStoreCode: cheapestCode,
              CheapestCost: toBuy > 0 ? Math.min(costBHX, costCho, costWin) : 0,
              LastUpdated: matchedMarket?.latestUpdatedAt || new Date().toISOString(),
            });
          });
        }
      }
    } catch {}

    return Array.from(byName.values());
  }, [rawItems, marketItems, livePantryRows, currentMealPlanSyncKey, scopeRange, mealPlanSyncTick]);

  // Map tra cứu nhanh MarketPriceBoardItem theo IngredientId hoặc Tên (để lấy giá cửa hàng khác như Co.opmart / Big C!)
  const findMarketInfo = (ingId: number, name: string): MarketPriceBoardItem | undefined => {
    if (ingId > 0) {
      const byId = marketItems.find((m) => m.ingredientId === ingId);
      if (byId) return byId;
    }
    const lower = name.toLowerCase().trim();
    return marketItems.find((m) => {
      const mk = m.ingredientName.toLowerCase();
      return mk === lower || mk.includes(lower) || lower.includes(mk);
    });
  };

  // Những món mới quét OCR / vừa cập nhật giá gần đây (hiển thị strip thông báo cho User thấy ngay)
  const recentlyUpdatedMarketItems = useMemo(
    () => marketItems.filter((m) => isRecentlyScannedOrUpdated(m.latestUpdatedAt)).slice(0, 6),
    [marketItems]
  );

  // Toggle trạng thái Đã mua / Chưa mua
  const handleTogglePurchased = (itemId: string) => {
    setPurchasedIds((prev) => {
      const isAlready = prev.includes(itemId);
      const updated = isAlready ? prev.filter((id) => id !== itemId) : [...prev, itemId];
      if (!isAlready) {
        showToast('✅ Đã đánh dấu thực phẩm vào danh sách mua!');
      }
      return updated;
    });
  };

  // Cập nhật giá mua thực tế tại quầy
  const handleUpdateActualPrice = (itemId: string, price: number) => {
    setActualPrices((prev) => ({
      ...prev,
      [itemId]: Math.max(0, price),
    }));
  };

  // Đổi nơi mua riêng cho từng món
  const handleChangeItemStore = (itemId: string, storeValue: string) => {
    setItemCustomStores((prev) => ({
      ...prev,
      [itemId]: storeValue,
    }));
  };

  // Thêm món mua lẻ vào giỏ (hỗ trợ cả nơi mua tùy chọn)
  const handleAddExtraItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraName.trim()) return;

    const isCustom = extraStore === 'CUSTOM';
    const customName = isCustom ? (extraCustomStoreText.trim() || selectedCustomStoreName) : undefined;

    const newItem: ExtraGroceryItem = {
      id: `extra-${Date.now()}`,
      name: extraName.trim(),
      amount: extraAmount,
      unit: extraUnit,
      expectedPrice: extraPrice,
      actualPrice: extraPrice,
      storeCode: isCustom ? customName || 'OTHER' : extraStore,
      customStoreName: customName,
      compartment: extraCompartment,
      isPurchased: false,
    };

    setExtraItems((prev) => [newItem, ...prev]);
    setIsAddExtraModalOpen(false);
    setExtraName('');
    showToast(`✅ Đã thêm "${newItem.name}" vào giỏ đi chợ!`);
  };

  // Thêm nhanh 1 nguyên liệu từ Bảng Giá Tham Khảo sang Giỏ Đi Chợ
  const handleQuickAddFromMarketBoard = (mItem: MarketPriceBoardItem) => {
    const defaultQty = mItem.defaultUnit === 'g' ? 500 : mItem.defaultUnit === 'ml' ? 1000 : 2;
    const estCost = calcLineCost(defaultQty, mItem.defaultUnit, mItem.cheapestPriceVND);
    const isCore = ['BHX', 'CHO', 'WIN'].includes(mItem.cheapestStoreCode);
    const comp: 'CoolChiller' | 'Freezer' | 'DryPantry' =
      mItem.category === 'Thịt cá'
        ? 'Freezer'
        : mItem.category === 'Đồ khô & Tinh bột' || mItem.category === 'Gia vị'
          ? 'DryPantry'
          : 'CoolChiller';

    const newItem: ExtraGroceryItem = {
      id: `extra-${mItem.ingredientId}-${Date.now()}`,
      ingredientId: mItem.ingredientId,
      name: mItem.ingredientName,
      amount: defaultQty,
      unit: mItem.defaultUnit,
      expectedPrice: estCost,
      actualPrice: estCost,
      storeCode: isCore ? mItem.cheapestStoreCode : mItem.cheapestStoreName,
      customStoreName: isCore ? undefined : mItem.cheapestStoreName,
      compartment: comp,
      isPurchased: false,
    };

    setExtraItems((prev) => [newItem, ...prev]);
    setActiveSubView('cart');
    showToast(`🛒 Đã thêm "${mItem.ingredientName}" (${defaultQty}${mItem.defaultUnit}) vào Giỏ Đi Chợ!`);
  };

  // Mở Modal cập nhật giá thực tế cho 1 nguyên liệu (hoặc đóng góp nguyên liệu mới)
  const openUpdatePriceModal = (item?: MarketPriceBoardItem) => {
    if (item) {
      setEditingMarketItem(item);
      setNewMarketIngName(item.ingredientName);
      setNewMarketCategory(item.category);
      const u = item.defaultUnit === 'g' ? 'kg' : item.defaultUnit === 'ml' ? 'lít' : item.defaultUnit;
      setUpdateQty(1);
      setUpdateUnit(u);
      setUpdatePaidPrice(item.cheapestPriceVND || item.averagePriceVND || 40000);
      if (item.otherStores?.length > 0) {
        setUpdateStoreChoice(item.otherStores[0].storeName);
      } else {
        setUpdateStoreChoice('BHX');
      }
    } else {
      setEditingMarketItem(null);
      setNewMarketIngName('');
      setNewMarketCategory('Thịt cá');
      setUpdateQty(1);
      setUpdateUnit('kg');
      setUpdatePaidPrice(45000);
      setUpdateStoreChoice('BHX');
    }
    setUpdateCustomStoreInput('');
    setIsUpdatePriceModalOpen(true);
  };

  const handleSubmitMarketPriceUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetStore =
      updateStoreChoice === 'CUSTOM_NEW'
        ? updateCustomStoreInput.trim()
        : updateStoreChoice.trim();

    if (!targetStore) {
      showToast('⚠️ Vui lòng nhập tên siêu thị / chợ nơi bạn mua!');
      return;
    }
    if (!editingMarketItem && !newMarketIngName.trim()) {
      showToast('⚠️ Vui lòng nhập tên nguyên liệu!');
      return;
    }

    setIsSavingMarketPrice(true);
    try {
      const res = await groceryService.upsertMarketPrice({
        ingredientId: editingMarketItem?.ingredientId,
        ingredientName: editingMarketItem ? editingMarketItem.ingredientName : newMarketIngName.trim(),
        category: newMarketCategory,
        quantity: updateQty,
        unit: updateUnit,
        paidPriceVND: updatePaidPrice,
        storeCodeOrName: targetStore,
      });

      if (res?.success) {
        showToast(`✅ ${res.message}`);
        if (!['BHX', 'CHO', 'WIN'].includes(targetStore.toUpperCase())) {
          setSelectedCustomStoreName(res.data?.storeName || targetStore);
        }
        setIsUpdatePriceModalOpen(false);
        await loadGroceryData();
      }
    } catch (err: any) {
      showToast(`❌ Không thể lưu giá: ${err?.message || 'Lỗi kết nối'}`);
    } finally {
      setIsSavingMarketPrice(false);
    }
  };

  const handleDeleteExtraItem = (id: string) => {
    setExtraItems((prev) => prev.filter((i) => i.id !== id));
    setPurchasedIds((prev) => prev.filter((itId) => itId !== id));
    showToast('🗑️ Đã xóa món mua lẻ khỏi giỏ hàng.');
  };

  // ===================== TÍNH TOÁN GIỎ HÀNG & 5 PHƯƠNG ÁN MUA SẮM ĐỘNG =====================
  const menuToBuyItems = useMemo(
    () =>
      showPantrySufficient
        ? mergedMenuItems
        : mergedMenuItems.filter((i) => Number(i.ToBuyAmount) > 0),
    [mergedMenuItems, showPantrySufficient]
  );

  const totalRequiredCount = mergedMenuItems.length + extraItems.length;
  const inPantryCount = mergedMenuItems.filter((i) => Number(i.InPantry) > 0).length;
  const needToBuyCount =
    mergedMenuItems.filter((i) => Number(i.ToBuyAmount) > 0).length + extraItems.length;

  // Hàm tính giá dự kiến tại cửa hàng tùy chọn (PA 5: Co.opmart, Big C, hoặc tự nhập)
  const getCustomStoreCostForMenu = (it: GroceryItemData, customStoreName: string): { cost: number; hasExactPrice: boolean } => {
    const qty = Number(it.ToBuyAmount) > 0 ? Number(it.ToBuyAmount) : Number(it.TotalNeeded || 100);
    const mInfo = findMarketInfo(it.IngredientId, it.IngredientName);
    const matchedOther = mInfo?.otherStores?.find(
      (o) => o.storeName.toLowerCase() === customStoreName.toLowerCase().trim()
    );
    if (matchedOther && matchedOther.priceVND > 0) {
      return {
        cost: calcLineCost(qty, it.DefaultUnit, matchedOther.priceVND),
        hasExactPrice: true,
      };
    }
    const refUnitPrice = Number(mInfo?.averagePriceVND || it.PriceAverage || it.PriceBHX || 30000);
    return {
      cost: calcLineCost(qty, it.DefaultUnit, refUnitPrice),
      hasExactPrice: false,
    };
  };

  // Tính chi phí động của cả 5 Phương án (PA1..PA5)
  const summaryCosts = useMemo(() => {
    let costPA1 = 0;
    let costBHX = 0;
    let costCho = 0;
    let costWinMart = 0;
    let costCustom = 0;
    let exactCustomCount = 0;

    menuToBuyItems.forEach((it) => {
      const qty = Number(it.ToBuyAmount) > 0 ? Number(it.ToBuyAmount) : Number(it.TotalNeeded || 100);
      const cBHX = Number(it.CostBHX) || calcLineCost(qty, it.DefaultUnit, it.PriceBHX);
      const cCho = Number(it.CostCho) || calcLineCost(qty, it.DefaultUnit, it.PriceCho);
      const cWin = Number(it.CostWinMart) || calcLineCost(qty, it.DefaultUnit, it.PriceWinMart);
      const customInfo = getCustomStoreCostForMenu(it, selectedCustomStoreName);

      // PA1 xét cả nơi rẻ nhất trong các cửa hàng đã biết giá (kể cả Co.opmart / Big C nếu rẻ hơn!)
      const mInfo = findMarketInfo(it.IngredientId, it.IngredientName);
      let bestOtherCost = Infinity;
      if (mInfo?.otherStores?.length) {
        for (const os of mInfo.otherStores) {
          if (os.priceVND > 0) {
            bestOtherCost = Math.min(bestOtherCost, calcLineCost(qty, it.DefaultUnit, os.priceVND));
          }
        }
      }

      costPA1 += Math.min(cBHX, cCho, cWin, bestOtherCost);
      costBHX += cBHX;
      costCho += cCho;
      costWinMart += cWin;
      costCustom += customInfo.cost;
      if (customInfo.hasExactPrice) exactCustomCount++;
    });

    extraItems.forEach((it) => {
      const p = it.expectedPrice || 0;
      costPA1 += p;
      costBHX += it.storeCode === 'BHX' ? p : Math.round(p * 1.03);
      costCho += it.storeCode === 'CHO' ? p : Math.round(p * 0.94);
      costWinMart += it.storeCode === 'WIN' ? p : Math.round(p * 1.08);
      costCustom +=
        it.customStoreName?.toLowerCase() === selectedCustomStoreName.toLowerCase()
          ? p
          : p;
    });

    const highestSingle = Math.max(costBHX, costWinMart);
    const savings = Math.max(0, highestSingle - costPA1);

    return {
      totalPA1: Math.round(costPA1),
      totalBHX: Math.round(costBHX),
      totalCho: Math.round(costCho),
      totalWinMart: Math.round(costWinMart),
      totalCustom: Math.round(costCustom),
      exactCustomCount,
      savings: Math.round(savings),
    };
  }, [menuToBuyItems, extraItems, selectedCustomStoreName, marketItems]);

  // Chuyển đổi danh sách hiển thị theo Phương Án đang chọn + Nơi mua từng món
  const displayItems = useMemo(() => {
    const list: Array<{
      id: string;
      ingredientId: number;
      name: string;
      category: string;
      totalNeeded: number;
      inPantry: number;
      toBuyAmount: number;
      unit: string;
      costBHX: number;
      costCho: number;
      costWinMart: number;
      otherStoreBadges: Array<{ storeName: string; cost: number }>;
      cheapestLabel: string;
      assignedStoreCode: string;
      assignedStoreLabel: string;
      assignedCustomStoreName?: string;
      assignedPrice: number;
      actualPrice: number;
      lastUpdatedText: string;
      isRecentlyUpdated: boolean;
      isPurchased: boolean;
      isExtra: boolean;
      compartment: 'CoolChiller' | 'Freezer' | 'DryPantry';
    }> = [];

    menuToBuyItems.forEach((it) => {
      const itemId = `menu-${it.IngredientId || it.IngredientName}`;
      const buyQty = Number(it.ToBuyAmount) > 0 ? Number(it.ToBuyAmount) : Number(it.TotalNeeded || 100);
      const mInfo = findMarketInfo(it.IngredientId, it.IngredientName);

      const cBHX = Number(it.CostBHX) || calcLineCost(buyQty, it.DefaultUnit, it.PriceBHX);
      const cCho = Number(it.CostCho) || calcLineCost(buyQty, it.DefaultUnit, it.PriceCho);
      const cWin = Number(it.CostWinMart) || calcLineCost(buyQty, it.DefaultUnit, it.PriceWinMart);

      const otherBadges = (mInfo?.otherStores || [])
        .filter((o) => o.priceVND > 0)
        .slice(0, 2)
        .map((o) => ({
          storeName: o.storeName,
          cost: calcLineCost(buyQty, it.DefaultUnit, o.priceVND),
        }));

      // Tìm nơi rẻ nhất thực sự (tính cả cửa hàng ngoài nếu rẻ hơn)
      const allOpts = [
        { code: 'CHO', label: 'Chợ Dân Sinh', cost: cCho, isCustom: false },
        { code: 'BHX', label: 'Bách Hóa Xanh', cost: cBHX, isCustom: false },
        { code: 'WIN', label: 'WinMart+', cost: cWin, isCustom: false },
        ...otherBadges.map((ob) => ({
          code: ob.storeName,
          label: ob.storeName,
          cost: ob.cost,
          isCustom: true,
        })),
      ].sort((a, b) => a.cost - b.cost);

      const bestOpt = allOpts[0];

      let assignedCode = bestOpt.code;
      let assignedLabel = bestOpt.label;
      let assignedCustomName: string | undefined = bestOpt.isCustom ? bestOpt.label : undefined;
      let assignedPrice = bestOpt.cost;

      if (selectedPlan === 'PA2') {
        assignedCode = 'BHX';
        assignedLabel = 'Bách Hóa Xanh';
        assignedCustomName = undefined;
        assignedPrice = cBHX;
      } else if (selectedPlan === 'PA3') {
        assignedCode = 'CHO';
        assignedLabel = 'Chợ Dân Sinh';
        assignedCustomName = undefined;
        assignedPrice = cCho;
      } else if (selectedPlan === 'PA4') {
        assignedCode = 'WIN';
        assignedLabel = 'WinMart+';
        assignedCustomName = undefined;
        assignedPrice = cWin;
      } else if (selectedPlan === 'PA5') {
        const customInfo = getCustomStoreCostForMenu(it, selectedCustomStoreName);
        assignedCode = 'CUSTOM';
        assignedLabel = selectedCustomStoreName;
        assignedCustomName = selectedCustomStoreName;
        assignedPrice = customInfo.cost;
      }

      // Cho phép User đổi riêng nơi mua trên từng dòng nếu muốn
      const manualStoreOverride = itemCustomStores[itemId];
      if (manualStoreOverride) {
        if (manualStoreOverride === 'BHX') {
          assignedCode = 'BHX';
          assignedLabel = 'Bách Hóa Xanh';
          assignedCustomName = undefined;
          assignedPrice = cBHX;
        } else if (manualStoreOverride === 'CHO') {
          assignedCode = 'CHO';
          assignedLabel = 'Chợ Dân Sinh';
          assignedCustomName = undefined;
          assignedPrice = cCho;
        } else if (manualStoreOverride === 'WIN') {
          assignedCode = 'WIN';
          assignedLabel = 'WinMart+';
          assignedCustomName = undefined;
          assignedPrice = cWin;
        } else {
          const cInfo = getCustomStoreCostForMenu(it, manualStoreOverride);
          assignedCode = 'CUSTOM';
          assignedLabel = manualStoreOverride;
          assignedCustomName = manualStoreOverride;
          assignedPrice = cInfo.cost;
        }
      }

      const comp: 'CoolChiller' | 'Freezer' | 'DryPantry' =
        it.Category === 'Thịt cá'
          ? 'Freezer'
          : it.Category === 'Đồ khô & Tinh bột' || it.Category === 'Gia vị'
            ? 'DryPantry'
            : 'CoolChiller';

      const userActual = actualPrices[itemId];
      const updatedDate = mInfo?.latestUpdatedAt || it.LastUpdated;

      list.push({
        id: itemId,
        ingredientId: it.IngredientId || mInfo?.ingredientId || 0,
        name: it.IngredientName,
        category: it.Category,
        totalNeeded: Number(it.TotalNeeded),
        inPantry: Number(it.InPantry),
        toBuyAmount: buyQty,
        unit: it.DefaultUnit,
        costBHX: cBHX,
        costCho: cCho,
        costWinMart: cWin,
        otherStoreBadges: otherBadges,
        cheapestLabel: bestOpt.code,
        assignedStoreCode: assignedCode,
        assignedStoreLabel: assignedLabel,
        assignedCustomStoreName: assignedCustomName,
        assignedPrice,
        actualPrice: userActual !== undefined ? userActual : assignedPrice,
        lastUpdatedText: formatRelativeUpdated(updatedDate),
        isRecentlyUpdated: isRecentlyScannedOrUpdated(updatedDate),
        isPurchased: purchasedIds.includes(itemId),
        isExtra: false,
        compartment: comp,
      });
    });

    extraItems.forEach((it) => {
      const userActual = actualPrices[it.id];
      const expected = it.expectedPrice;
      const cBHX = it.storeCode === 'BHX' ? expected : Math.round(expected * 1.03);
      const cCho = it.storeCode === 'CHO' ? expected : Math.round(expected * 0.94);
      const cWin = it.storeCode === 'WIN' ? expected : Math.round(expected * 1.08);

      let assignedCode = it.customStoreName ? 'CUSTOM' : it.storeCode;
      let assignedLabel =
        it.customStoreName ||
        (it.storeCode === 'BHX'
          ? 'Bách Hóa Xanh'
          : it.storeCode === 'CHO'
            ? 'Chợ Dân Sinh'
            : it.storeCode === 'WIN'
              ? 'WinMart+'
              : it.storeCode);
      let assignedCustomName = it.customStoreName;
      let assignedPrice = expected;

      if (selectedPlan === 'PA2') {
        assignedCode = 'BHX';
        assignedLabel = 'Bách Hóa Xanh';
        assignedCustomName = undefined;
        assignedPrice = cBHX;
      } else if (selectedPlan === 'PA3') {
        assignedCode = 'CHO';
        assignedLabel = 'Chợ Dân Sinh';
        assignedCustomName = undefined;
        assignedPrice = cCho;
      } else if (selectedPlan === 'PA4') {
        assignedCode = 'WIN';
        assignedLabel = 'WinMart+';
        assignedCustomName = undefined;
        assignedPrice = cWin;
      } else if (selectedPlan === 'PA5') {
        assignedCode = 'CUSTOM';
        assignedLabel = selectedCustomStoreName;
        assignedCustomName = selectedCustomStoreName;
      }

      const manualOverride = itemCustomStores[it.id];
      if (manualOverride) {
        if (manualOverride === 'BHX') {
          assignedCode = 'BHX';
          assignedLabel = 'Bách Hóa Xanh';
          assignedCustomName = undefined;
        } else if (manualOverride === 'CHO') {
          assignedCode = 'CHO';
          assignedLabel = 'Chợ Dân Sinh';
          assignedCustomName = undefined;
        } else if (manualOverride === 'WIN') {
          assignedCode = 'WIN';
          assignedLabel = 'WinMart+';
          assignedCustomName = undefined;
        } else {
          assignedCode = 'CUSTOM';
          assignedLabel = manualOverride;
          assignedCustomName = manualOverride;
        }
      }

      list.push({
        id: it.id,
        ingredientId: it.ingredientId || 0,
        name: it.name,
        category: 'Món mua thêm',
        totalNeeded: it.amount,
        inPantry: 0,
        toBuyAmount: it.amount,
        unit: it.unit,
        costBHX: cBHX,
        costCho: cCho,
        costWinMart: cWin,
        otherStoreBadges: it.customStoreName ? [{ storeName: it.customStoreName, cost: expected }] : [],
        cheapestLabel: it.customStoreName || it.storeCode,
        assignedStoreCode: assignedCode,
        assignedStoreLabel: assignedLabel,
        assignedCustomStoreName: assignedCustomName,
        assignedPrice,
        actualPrice: userActual !== undefined ? userActual : assignedPrice,
        lastUpdatedText: 'Tự thêm',
        isRecentlyUpdated: false,
        isPurchased: purchasedIds.includes(it.id),
        isExtra: true,
        compartment: it.compartment,
      });
    });

    return list;
  }, [
    menuToBuyItems,
    extraItems,
    selectedPlan,
    selectedCustomStoreName,
    actualPrices,
    itemCustomStores,
    purchasedIds,
    marketItems,
  ]);

  // Lọc và sắp xếp Giỏ hàng
  const filteredAndSortedItems = useMemo(() => {
    const result = displayItems.filter((item) => {
      const matchSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
      const matchStore =
        filterStore === 'all' ||
        item.assignedStoreCode === filterStore ||
        (filterStore === 'CUSTOM' && Boolean(item.assignedCustomStoreName));
      const matchStatus =
        filterStatus === 'all'
          ? true
          : filterStatus === 'purchased'
            ? item.isPurchased
            : !item.isPurchased;
      return matchSearch && matchStore && matchStatus;
    });

    result.sort((a, b) => {
      if (sortBy === 'price_asc') return a.actualPrice - b.actualPrice;
      if (sortBy === 'price_desc') return b.actualPrice - a.actualPrice;
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name, 'vi');
      return 0;
    });

    return result;
  }, [displayItems, searchQuery, filterStore, filterStatus, sortBy]);

  const totalDisplayCount = filteredAndSortedItems.length;
  const totalPages = pageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalDisplayCount / (pageSize as number)));
  const paginatedItems = useMemo(() => {
    if (pageSize === 'all') return filteredAndSortedItems;
    const start = (currentPage - 1) * (pageSize as number);
    return filteredAndSortedItems.slice(start, start + (pageSize as number));
  }, [filteredAndSortedItems, currentPage, pageSize]);

  // Nhóm hiển thị theo Nơi Bán (hỗ trợ động cả PA1..PA5 và các nơi mua tùy chọn)
  const storeGroups = useMemo(() => {
    if (selectedPlan === 'PA2') {
      return [
        {
          groupKey: 'BHX_ALL',
          storeName: 'Bách Hóa Xanh (Mua trọn gói 1 điểm đến)',
          storeBadge: 'Giá tham khảo chuỗi Bách Hóa Xanh • Sửa giá tại quầy để cập nhật thực tế',
          badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
          icon: Store,
          items: paginatedItems,
        },
      ];
    }
    if (selectedPlan === 'PA3') {
      return [
        {
          groupKey: 'CHO_ALL',
          storeName: 'Chợ Dân Sinh (Mua trọn gói rau thịt tươi trong ngày)',
          storeBadge: 'Tiết kiệm rau củ & đồ tươi • Nhập giá thực mua để lưu cho lần sau',
          badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
          icon: Leaf,
          items: paginatedItems,
        },
      ];
    }
    if (selectedPlan === 'PA4') {
      return [
        {
          groupKey: 'WIN_ALL',
          storeName: 'WinMart+ (Mua trọn gói 1 điểm đến)',
          storeBadge: 'Thực phẩm mát đóng khay & đồ khô tiện lợi',
          badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
          icon: Store,
          items: paginatedItems,
        },
      ];
    }
    if (selectedPlan === 'PA5') {
      return [
        {
          groupKey: `CUSTOM_${selectedCustomStoreName}`,
          storeName: `${selectedCustomStoreName} (Nơi mua tự chọn của bạn)`,
          storeBadge: 'Khi bấm Chốt đơn, giá thực tế bạn nhập sẽ được lưu riêng cho nơi mua này!',
          badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
          icon: Store,
          items: paginatedItems,
        },
      ];
    }

    // PA 1: Gom tự động theo nơi bán được gán (bao gồm cả BHX, Chợ, WinMart và bất kỳ Siêu thị khác nào rẻ nhất)
    const buckets = new Map<string, typeof paginatedItems>();
    paginatedItems.forEach((item) => {
      const key = item.assignedCustomStoreName || item.assignedStoreCode;
      const arr = buckets.get(key) || [];
      arr.push(item);
      buckets.set(key, arr);
    });

    const groups: Array<{
      groupKey: string;
      storeName: string;
      storeBadge: string;
      badgeColor: string;
      icon: any;
      items: typeof paginatedItems;
    }> = [];

    buckets.forEach((items, key) => {
      if (key === 'BHX') {
        groups.push({
          groupKey: 'BHX',
          storeName: 'Bách Hóa Xanh (Thịt cá & Trứng sữa giá tốt)',
          storeBadge: 'Giá tham khảo tốt nhất nhóm thịt tươi & trứng sữa',
          badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
          icon: Store,
          items,
        });
      } else if (key === 'CHO') {
        groups.push({
          groupKey: 'CHO',
          storeName: 'Chợ Dân Sinh (Rau củ tươi & Đồ chay tiết kiệm)',
          storeBadge: 'Rau củ & đậu hũ tiết kiệm hơn siêu thị ~15–25%',
          badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
          icon: Leaf,
          items,
        });
      } else if (key === 'WIN') {
        groups.push({
          groupKey: 'WIN',
          storeName: 'WinMart+ (Đồ khô, Ngũ cốc & Gia vị)',
          storeBadge: 'Hàng đóng gói sẵn tiện lợi gần nhà',
          badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
          icon: Store,
          items,
        });
      } else {
        groups.push({
          groupKey: `OTHER_${key}`,
          storeName: `${key} (Giá thực tế tốt nhất từ hóa đơn/cập nhật)`,
          storeBadge: 'Cửa hàng/Siêu thị ngoài có mức giá thực tế cạnh tranh nhất',
          badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
          icon: Store,
          items,
        });
      }
    });

    return groups;
  }, [selectedPlan, selectedCustomStoreName, paginatedItems]);

  // Lọc Bảng Giá Tham Khảo Thị Trường (Tab 2)
  const filteredMarketBoard = useMemo(() => {
    const q = marketSearch.toLowerCase().trim();
    const list = marketItems.filter((m) => {
      const matchQ =
        !q ||
        m.ingredientName.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.otherStores.some((o) => o.storeName.toLowerCase().includes(q));
      const matchCat = marketCategory === 'ALL' || m.category === marketCategory;
      return matchQ && matchCat;
    });

    list.sort((a, b) => {
      if (marketSort === 'cheapest') return a.cheapestPriceVND - b.cheapestPriceVND;
      if (marketSort === 'name') return a.ingredientName.localeCompare(b.ingredientName, 'vi');
      const tA = a.latestUpdatedAt ? new Date(a.latestUpdatedAt).getTime() : 0;
      const tB = b.latestUpdatedAt ? new Date(b.latestUpdatedAt).getTime() : 0;
      return tB - tA;
    });

    return list;
  }, [marketItems, marketSearch, marketCategory, marketSort]);

  const purchasedItems = useMemo(() => displayItems.filter((i) => i.isPurchased), [displayItems]);
  const totalPurchasedActual = useMemo(
    () => purchasedItems.reduce((acc, it) => acc + (it.actualPrice || it.assignedPrice), 0),
    [purchasedItems]
  );

  // ===================== CHỐT ĐƠN 1-CLICK & CẬP NHẬT GIÁ NƠI MUA =====================
  const handleCheckout = async () => {
    if (purchasedItems.length === 0) {
      showToast('⚠️ Vui lòng tick chọn ít nhất 1 món "Đã mua" để chốt đối soát ngân sách & cập nhật giá!');
      return;
    }

    setIsCheckingOut(true);
    try {
      const payloadItems = purchasedItems.map((it) => ({
        ingredientId: it.ingredientId,
        ingredientName: it.name,
        quantity: it.toBuyAmount,
        unit: it.unit,
        actualPrice: it.actualPrice,
        storeCode: it.assignedCustomStoreName ? undefined : it.assignedStoreCode,
        customStoreName: it.assignedCustomStoreName,
        compartment: it.compartment,
        expiryDays: it.compartment === 'Freezer' ? 14 : it.compartment === 'DryPantry' ? 60 : 5,
      }));

      const headerStoreCode =
        selectedPlan === 'PA2'
          ? 'BHX'
          : selectedPlan === 'PA3'
            ? 'CHO'
            : selectedPlan === 'PA4'
              ? 'WIN'
              : undefined;
      const headerCustomStore = selectedPlan === 'PA5' ? selectedCustomStoreName : undefined;

      const res = await groceryService.checkout({
        totalAmount: totalPurchasedActual,
        storeCode: headerStoreCode,
        customStoreName: headerCustomStore,
        notes: `Chốt giỏ đi chợ (${purchasedItems.length} món)${
          headerCustomStore ? ` tại ${headerCustomStore}` : ''
        }`,
        items: payloadItems,
      });

      if (res && res.success) {
        showToast(
          `🎉 Đã chốt ${purchasedItems.length} món (${formatVND(
            totalPurchasedActual
          )})! Đã cất vào Tủ Lạnh, trừ Ví & cập nhật Bảng Giá Thực Tế!`
        );

        window.dispatchEvent(new CustomEvent('smartmeal_pantry_updated'));
        window.dispatchEvent(new CustomEvent('smartmeal_budget_updated'));
        window.dispatchEvent(new CustomEvent('smartmeal_receipt_synced'));

        const purchasedIdsSet = new Set(purchasedItems.map((p) => p.id));
        setExtraItems((prev) => prev.filter((it) => !purchasedIdsSet.has(it.id)));
        setPurchasedIds([]);

        await loadGroceryData();
      }
    } catch (err: any) {
      showToast(`❌ Không thể chốt đơn: ${err.message || 'Lỗi kết nối cơ sở dữ liệu'}`);
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toast thông báo */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-slate-700 animate-in fade-in slide-in-from-bottom-4 duration-200 max-w-md">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold leading-snug">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-white ml-2">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ===================== THANH CHUYỂN CHẾ ĐỘ: GIỎ ĐI CHỢ vs BẢNG GIÁ THAM KHẢO & CẬP NHẬT ===================== */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveSubView('cart')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeSubView === 'cart'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Giỏ Đi Chợ & Phương Án Mua ({needToBuyCount} món)</span>
          </button>

          <button
            onClick={() => setActiveSubView('market')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeSubView === 'market'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Bảng Giá Tham Khảo & Cập Nhật Nơi Mua ({marketItems.length} mặt hàng)</span>
            {recentlyUpdatedMarketItems.length > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                  activeSubView === 'market'
                    ? 'bg-white/25 text-white'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                +{recentlyUpdatedMarketItems.length} mới cập nhật
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsOcrModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Quét Hóa Đơn OCR (Tự học giá)</span>
          </button>

          <button
            onClick={() => openUpdatePriceModal()}
            className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>+ Báo giá nơi mua mới</span>
          </button>

          <button
            onClick={loadGroceryData}
            disabled={isLoading}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            title="Làm mới dữ liệu giá"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Strip báo nhanh các mặt hàng vừa được Quét OCR / Cập nhật giá gần đây để User thấy ngay kết quả */}
      {recentlyUpdatedMarketItems.length > 0 && activeSubView === 'cart' && (
        <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-indigo-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              Vừa cập nhật từ Hóa đơn OCR / Thực tế:
            </span>
            {recentlyUpdatedMarketItems.slice(0, 4).map((m) => (
              <span
                key={m.ingredientId}
                className="px-2.5 py-0.5 rounded-full bg-white border border-indigo-200 text-slate-800 font-semibold text-[11px]"
              >
                {m.ingredientName}: <strong className="text-emerald-700">{formatVND(m.cheapestPriceVND)}</strong>/{m.displayUnit.replace(/^1\s+/, '')} ({m.cheapestStoreName})
              </span>
            ))}
          </div>
          <button
            onClick={() => setActiveSubView('market')}
            className="text-indigo-700 hover:text-indigo-900 font-bold underline shrink-0 cursor-pointer text-left sm:text-right"
          >
            Xem & so sánh toàn bộ &rarr;
          </button>
        </div>
      )}

      {/* ========================================================================================= */}
      {/* TAB 2: BẢNG GIÁ THAM KHẢO THỊ TRƯỜNG & CẬP NHẬT GIÁ THỰC TẾ TẠI NƠI MUA                   */}
      {/* ========================================================================================= */}
      {activeSubView === 'market' ? (
        <div className="space-y-4">
          {/* Ghi chú minh bạch về Giá tham khảo + Crowdsourcing */}
          <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-slate-700 leading-relaxed">
                <strong className="text-emerald-950">Cơ chế Giá Tham Khảo Thực Tế:</strong> Mức giá hiển thị là{' '}
                <strong>khoảng giá tham khảo theo quy cách chuẩn (1 kg / 1 lít / đơn vị)</strong>, tự động cập nhật mới mỗi khi bạn{' '}
                <strong>Quét Hóa Đơn AI (OCR)</strong>, <strong>Chốt giỏ hàng</strong> hoặc bấm{' '}
                <strong>"Sửa giá nơi mua"</strong> tại siêu thị/chợ bất kỳ (kể cả Co.opmart, Big C, chợ gần nhà).
              </div>
            </div>
            <button
              onClick={() => openUpdatePriceModal()}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0 flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm / Cập nhật giá nguyên liệu</span>
            </button>
          </div>

          {/* Thanh tìm kiếm & lọc danh mục Bảng Giá */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={marketSearch}
                onChange={(e) => setMarketSearch(e.target.value)}
                placeholder="Tìm nguyên liệu hoặc tên siêu thị (VD: Ức gà, Sữa tươi, Big C, Co.opmart)..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', 'Thịt cá', 'Rau củ', 'Trứng sữa', 'Đồ chay', 'Đồ khô & Tinh bột', 'Gia vị'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    onClick={() => setMarketCategory(cat)}
                    className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition-all cursor-pointer ${
                      marketCategory === cat
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat === 'ALL' ? 'Tất cả nhóm' : cat}
                  </button>
                )
              )}

              <select
                value={marketSort}
                onChange={(e) => setMarketSort(e.target.value as any)}
                className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-700 text-[11px] cursor-pointer"
              >
                <option value="recent">Mới cập nhật / Quét OCR</option>
                <option value="cheapest">Giá rẻ nhất trước</option>
                <option value="name">Tên A &rarr; Z</option>
              </select>
            </div>
          </div>

          {/* Bảng Ma Trận Giá Tham Khảo Đa Cửa Hàng */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="py-3.5 px-4">Nguyên liệu & Quy cách</th>
                    <th className="py-3.5 px-3 text-right">Bách Hóa Xanh</th>
                    <th className="py-3.5 px-3 text-right">Chợ Dân Sinh</th>
                    <th className="py-3.5 px-3 text-right">WinMart+</th>
                    <th className="py-3.5 px-3">Nơi mua khác (Co.op / Big C / Tự nhập)</th>
                    <th className="py-3.5 px-3">Cập nhật gần nhất</th>
                    <th className="py-3.5 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMarketBoard.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        Không tìm thấy mặt hàng nào khớp từ khóa. Bạn có thể bấm "+ Thêm / Cập nhật giá nguyên liệu" để bổ sung ngay!
                      </td>
                    </tr>
                  ) : (
                    filteredMarketBoard.map((item) => {
                      const isFresh = isRecentlyScannedOrUpdated(item.latestUpdatedAt);
                      return (
                        <tr key={item.ingredientId} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-800">{item.ingredientName}</span>
                              {isFresh && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold text-[10px]">
                                  Mới cập nhật
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                              <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-medium">
                                {item.category}
                              </span>
                              <span>• Đơn giá chuẩn: <strong>{item.displayUnit}</strong></span>
                            </div>
                          </td>

                          <td className="py-3 px-3 text-right">
                            <span
                              className={`font-bold px-2 py-0.5 rounded ${
                                item.cheapestStoreCode === 'BHX'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatVND(item.priceBHX)}
                            </span>
                          </td>

                          <td className="py-3 px-3 text-right">
                            <span
                              className={`font-bold px-2 py-0.5 rounded ${
                                item.cheapestStoreCode === 'CHO'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatVND(item.priceCho)}
                            </span>
                          </td>

                          <td className="py-3 px-3 text-right">
                            <span
                              className={`font-bold px-2 py-0.5 rounded ${
                                item.cheapestStoreCode === 'WIN'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'text-slate-700'
                              }`}
                            >
                              {formatVND(item.priceWinMart)}
                            </span>
                          </td>

                          <td className="py-3 px-3">
                            {item.otherStores.length === 0 ? (
                              <span className="text-[11px] text-slate-400 italic">
                                Chưa có báo giá nơi khác
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {item.otherStores.map((os) => (
                                  <span
                                    key={`${item.ingredientId}-${os.storeId}`}
                                    className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                                      item.cheapestStoreCode === os.storeCode
                                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300 font-bold'
                                        : 'bg-indigo-50/70 text-indigo-900 border-indigo-200'
                                    }`}
                                  >
                                    {os.storeName}: <strong>{formatVND(os.priceVND)}</strong>
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-3">
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                              <Clock className="w-3 h-3 text-slate-400" />
                              {formatRelativeUpdated(item.latestUpdatedAt)}
                            </span>
                            <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                              Rẻ nhất: {item.cheapestStoreName}
                            </div>
                          </td>

                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => openUpdatePriceModal(item)}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                                title="Cập nhật giá thực tế tại nơi bạn mua"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Sửa giá nơi mua</span>
                              </button>
                              <button
                                onClick={() => handleQuickAddFromMarketBoard(item)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                                title="Thêm mặt hàng này vào Giỏ Đi Chợ"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Giỏ chợ</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================================= */
        /* TAB 1: GIỎ ĐI CHỢ THÔNG MINH & 5 PHƯƠNG ÁN MUA SẮM LINH HOẠT                              */
        /* ========================================================================================= */
        <>
          {/* Thanh tóm tắt phạm vi gom thực phẩm & khấu trừ Tủ Lạnh */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold text-slate-700 shrink-0">Gom thực phẩm cho:</span>
              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  onClick={() => handleSetScopeRange('3_days')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    scopeRange === '3_days'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  3 Ngày Tới
                </button>
                <button
                  onClick={() => handleSetScopeRange('7_days')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    scopeRange === '7_days'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Cả Tuần (7 Ngày)
                </button>
              </div>

              {inPantryCount > 0 && (
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showPantrySufficient}
                    onChange={(e) => setShowPantrySufficient(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Hiện cả món đã có đủ trong Tủ lạnh ({inPantryCount})</span>
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 px-4 py-2 bg-emerald-50/70 border border-emerald-200/80 rounded-xl text-xs font-semibold text-emerald-950">
              <div className="flex items-center gap-1.5">
                <ShoppingCart className="w-4 h-4 text-emerald-600" />
                <span>
                  Thực đơn cần: <strong className="font-bold text-slate-800">{totalRequiredCount} món</strong>
                </span>
              </div>
              <span className="text-slate-400">—</span>
              <div className="flex items-center gap-1.5 text-teal-800">
                <Refrigerator className="w-4 h-4 text-teal-600" />
                <span>
                  Đã trừ <strong className="font-bold">{inPantryCount} món có sẵn trong Tủ Lạnh</strong>
                </span>
              </div>
              <span className="text-slate-400">=</span>
              <div className="flex items-center gap-1.5 text-emerald-700 bg-white px-2 py-0.5 rounded-md border border-emerald-200">
                <span>
                  Còn cần mua: <strong className="font-black text-emerald-800">{needToBuyCount} món</strong>
                </span>
              </div>
            </div>
          </div>

          {displayItems.length === 0 && !isLoading ? (
            <div className="bg-white rounded-3xl p-8 sm:p-14 border border-dashed border-slate-300 text-center max-w-2xl mx-auto shadow-xs my-6">
              <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shadow-sm mb-5">
                <ShoppingCart className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-2">
                Nguyên liệu thực đơn đã đủ trong Tủ Lạnh Ảo!
              </h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed mb-6">
                Bạn vừa quét hóa đơn nạp đủ nguyên liệu, hoặc chưa lên lịch thực đơn mới. Bạn vẫn có thể xem Bảng Giá Tham Khảo hoặc bật hiện cả món đã đủ trong tủ.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() => setActiveSubView('market')}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>Xem Bảng Giá Tham Khảo & Đồ Vừa Quét</span>
                </button>
                {inPantryCount > 0 && (
                  <button
                    onClick={() => setShowPantrySufficient(true)}
                    className="px-5 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Refrigerator className="w-4 h-4" />
                    <span>Hiện {inPantryCount} món đã đủ để so sánh giá</span>
                  </button>
                )}
                <button
                  onClick={() => setIsAddExtraModalOpen(true)}
                  className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-emerald-600" />
                  <span>+ Thêm món mua lẻ</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* ================= CỘT TRÁI (7 CỘT): DANH SÁCH ĐI CHỢ & SỬA GIÁ/NƠI MUA TỪNG MÓN ================= */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                      <ShoppingCart className="w-5 h-5 text-emerald-600" />
                      Danh Sách Đi Chợ Thông Minh
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Đổi nơi mua hoặc gõ lại <strong>Giá thực tế tại quầy</strong> — khi chốt đơn hệ thống tự học giá mới cho nơi đó!
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setIsAddExtraModalOpen(true)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                      <span>+ Thêm món mua lẻ</span>
                    </button>

                    <div className="text-xs font-bold text-slate-600 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
                      Đã chọn: <strong className="text-emerald-600">{purchasedItems.length}</strong>/{displayItems.length}
                    </div>
                  </div>
                </div>

                {/* Bộ lọc Giỏ hàng */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="relative flex-1 max-w-sm">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setCurrentPage(1);
                        }}
                        placeholder="Tìm tên nguyên liệu trong giỏ..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 focus:bg-white"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1">
                        <Filter className="w-3 h-3 text-slate-400" />
                        <select
                          value={filterStore}
                          onChange={(e) => {
                            setFilterStore(e.target.value);
                            setCurrentPage(1);
                          }}
                          className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer text-[11px]"
                        >
                          <option value="all">Tất cả nơi bán</option>
                          <option value="BHX">Bách Hóa Xanh</option>
                          <option value="CHO">Chợ Dân Sinh</option>
                          <option value="WIN">WinMart+</option>
                          <option value="CUSTOM">Siêu thị / Nơi khác</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1">
                        <select
                          value={filterStatus}
                          onChange={(e) => {
                            setFilterStatus(e.target.value as any);
                            setCurrentPage(1);
                          }}
                          className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer text-[11px]"
                        >
                          <option value="all">Mọi trạng thái</option>
                          <option value="unpurchased">Chưa mua</option>
                          <option value="purchased">Đã mua</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1">
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                        <select
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as any)}
                          className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer text-[11px]"
                        >
                          <option value="price_asc">Giá: Thấp &rarr; Cao</option>
                          <option value="price_desc">Giá: Cao &rarr; Thấp</option>
                          <option value="name_asc">Tên: A &rarr; Z</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Danh sách món theo nhóm nơi bán */}
                {storeGroups.length === 0 ? (
                  <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400 text-xs">
                    Không tìm thấy nguyên liệu nào khớp với bộ lọc hiện tại.
                  </div>
                ) : (
                  storeGroups.map((group) => {
                    const groupExpectedTotal = group.items.reduce((s, i) => s + i.assignedPrice, 0);
                    const groupPurchasedCount = group.items.filter((i) => i.isPurchased).length;
                    const StoreIcon = group.icon;

                    return (
                      <div
                        key={group.groupKey}
                        className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden"
                      >
                        <div className="p-4 bg-slate-50/80 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 shadow-2xs flex items-center justify-center text-emerald-600">
                              <StoreIcon className="w-5 h-5" />
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                                {group.storeName}
                                <span className="text-[10px] font-bold text-slate-500">
                                  ({groupPurchasedCount}/{group.items.length} món)
                                </span>
                              </h4>
                              <span
                                className={`inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full border ${group.badgeColor}`}
                              >
                                {group.storeBadge}
                              </span>
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="text-[11px] text-slate-500 block">Tham khảo nhóm này:</span>
                            <strong className="text-sm font-black text-emerald-700">
                              {formatVND(groupExpectedTotal)}
                            </strong>
                          </div>
                        </div>

                        <div className="divide-y divide-slate-100">
                          {group.items.map((item) => (
                            <div
                              key={item.id}
                              className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                                item.isPurchased ? 'bg-emerald-50/40' : 'hover:bg-slate-50/50'
                              }`}
                            >
                              <div className="flex items-start gap-3 flex-1 min-w-0">
                                <button
                                  onClick={() => handleTogglePurchased(item.id)}
                                  className={`w-5 h-5 rounded-md mt-0.5 flex items-center justify-center shrink-0 border transition-all cursor-pointer ${
                                    item.isPurchased
                                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                                      : 'border-slate-300 hover:border-emerald-500 bg-white'
                                  }`}
                                  title={item.isPurchased ? 'Bỏ tick đã mua' : 'Tick đánh dấu đã mua'}
                                >
                                  {item.isPurchased && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                </button>

                                <div className="flex-1 min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <p
                                      className={`text-xs font-bold ${
                                        item.isPurchased ? 'line-through text-slate-400' : 'text-slate-800'
                                      }`}
                                    >
                                      {item.name}
                                    </p>
                                    {item.isExtra && (
                                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                                        Mua thêm
                                      </span>
                                    )}
                                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                      • <Clock className="w-2.5 h-2.5" /> {item.lastUpdatedText}
                                    </span>
                                  </div>

                                  <div className="text-[11px] text-slate-500 font-medium flex flex-wrap items-center gap-1.5">
                                    <span>
                                      Cần: <strong>{item.totalNeeded}{item.unit}</strong>
                                    </span>
                                    <span>—</span>
                                    <span className="text-teal-700">
                                      Tủ có: <strong>{item.inPantry}{item.unit}</strong>
                                    </span>
                                    <span>=</span>
                                    <span className="text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.2 rounded">
                                      Mua: {item.toBuyAmount}{item.unit}
                                    </span>
                                  </div>

                                  {/* Chip so sánh giá đa nơi (gồm cả Co.opmart / Big C nếu có!) */}
                                  <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[10px]">
                                    <span
                                      className={`px-1.5 py-0.5 rounded border ${
                                        item.cheapestLabel === 'BHX'
                                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                          : 'bg-slate-50 text-slate-500 border-slate-200'
                                      }`}
                                    >
                                      BHX: {formatVND(item.costBHX)}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded border ${
                                        item.cheapestLabel === 'CHO'
                                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                          : 'bg-slate-50 text-slate-500 border-slate-200'
                                      }`}
                                    >
                                      Chợ: {formatVND(item.costCho)}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded border ${
                                        item.cheapestLabel === 'WIN'
                                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                          : 'bg-slate-50 text-slate-500 border-slate-200'
                                      }`}
                                    >
                                      WinMart: {formatVND(item.costWinMart)}
                                    </span>
                                    {item.otherStoreBadges.map((ob) => (
                                      <span
                                        key={ob.storeName}
                                        className={`px-1.5 py-0.5 rounded border ${
                                          item.cheapestLabel === ob.storeName
                                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                            : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                        }`}
                                      >
                                        {ob.storeName}: {formatVND(ob.cost)}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </div>

                              {/* Đổi nơi mua từng món & Nhập giá thực tế tại quầy */}
                              <div className="flex items-center justify-end gap-2.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                                <div className="text-right">
                                  <select
                                    value={item.assignedCustomStoreName || item.assignedStoreCode}
                                    onChange={(e) => handleChangeItemStore(item.id, e.target.value)}
                                    aria-label={`Chọn nơi mua cho ${item.name}`}
                                    className="text-[10px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md px-1.5 py-0.5 cursor-pointer focus:outline-none max-w-[130px] truncate"
                                    title="Đổi nơi mua thực tế cho món này"
                                  >
                                    <option value="BHX">Mua ở: BHX</option>
                                    <option value="CHO">Mua ở: Chợ</option>
                                    <option value="WIN">Mua ở: WinMart+</option>
                                    {availableOtherStoreOptions.map((st) => (
                                      <option key={st} value={st}>
                                        Mua ở: {st}
                                      </option>
                                    ))}
                                  </select>
                                  <span className="text-xs font-bold text-slate-700 block mt-0.5">
                                    ~{formatVND(item.assignedPrice)}
                                  </span>
                                </div>

                                <div className="relative w-28">
                                  <input
                                    type="number"
                                    step={1000}
                                    min={0}
                                    value={item.actualPrice}
                                    onChange={(e) => handleUpdateActualPrice(item.id, Number(e.target.value))}
                                    aria-label={`Giá mua thực tế cho ${item.name}`}
                                    className="w-full px-2.5 py-1 text-xs font-bold text-emerald-800 bg-white border border-slate-200 rounded-lg text-right focus:border-emerald-500 focus:outline-none"
                                  />
                                  <span className="text-[9px] text-slate-400 block text-right mt-0.5">
                                    Giá thực mua (đ)
                                  </span>
                                </div>

                                {item.isExtra && (
                                  <button
                                    onClick={() => handleDeleteExtraItem(item.id)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                                    title="Xóa món lẻ này"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}

                {/* Thanh phân trang */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-slate-500 font-medium">
                    <span>Hiển thị</span>
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                      {([10, 20, 50, 'all'] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setPageSize(opt);
                            setCurrentPage(1);
                          }}
                          className={`px-2 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${
                            pageSize === opt
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt === 'all' ? 'Tất cả' : opt}
                        </button>
                      ))}
                    </div>
                    <span>mục/trang | Tổng {totalDisplayCount} món</span>
                  </div>

                  {pageSize !== 'all' && totalPages > 1 && (
                    <div className="flex items-center gap-1.5 self-end sm:self-auto">
                      <button
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-xs font-bold text-slate-700 px-2">
                        Trang {currentPage} / {totalPages}
                      </span>
                      <button
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Thanh Chốt Đơn & Cập Nhật Giá Thực Tế */}
                <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-xs text-slate-500 block">
                      Tổng tiền thực tế đã chọn ({purchasedItems.length} món):
                    </span>
                    <span className="text-lg font-black text-slate-900">
                      {formatVND(totalPurchasedActual)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {purchasedItems.length < displayItems.length && displayItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPurchasedIds(displayItems.map((d) => d.id))}
                        className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Chọn tất cả ({displayItems.length})
                      </button>
                    )}
                    <button
                      onClick={handleCheckout}
                      disabled={isCheckingOut || purchasedItems.length === 0}
                      className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-emerald-600/20 active:scale-95"
                    >
                      <Coins className={`w-4 h-4 text-amber-200 ${isCheckingOut ? 'animate-spin' : ''}`} />
                      <span>
                        {isCheckingOut
                          ? 'Đang lưu...'
                          : 'Chốt Đơn, Cất Tủ Lạnh & Lưu Giá Thực Tế'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* ================= CỘT PHẢI (5 CỘT): 5 PHƯƠNG ÁN MUA SẮM LINH HOẠT & QUÉT OCR ================= */}
              <div className="lg:col-span-5 space-y-5">
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                        <TrendingDown className="w-4 h-4 text-emerald-600" />
                        Phương Án Đi Chợ & Khoảng Giá Tham Khảo
                      </h3>
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                        5 Phương Án
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Chọn 1 trong 5 phương án (bao gồm cả mua tại siêu thị/cửa hàng khác ngoài 3 nơi mặc định):
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {/* PA 1: Kết hợp tối ưu */}
                    <div
                      onClick={() => handleSelectPlan('PA1')}
                      className={`p-3.5 rounded-xl cursor-pointer transition-all ${
                        selectedPlan === 'PA1'
                          ? 'border-2 border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                          : 'border border-slate-200 bg-white hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-emerald-600" />
                          <h5 className="text-xs font-bold text-emerald-950">
                            PA 1: Chia giỏ theo nơi rẻ nhất từng món
                          </h5>
                        </div>
                        <span className="text-sm font-black text-emerald-700">
                          ~{formatVND(summaryCosts.totalPA1)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-emerald-800 font-semibold">
                        <span>Tiết kiệm tối đa (kể cả siêu thị ngoài có giá tốt)</span>
                        {summaryCosts.savings > 0 && (
                          <span className="bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-full font-bold text-[10px]">
                            Rẻ hơn tới {formatVND(summaryCosts.savings)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* PA 2: Trọn gói Bách Hóa Xanh */}
                    <div
                      onClick={() => handleSelectPlan('PA2')}
                      className={`p-3 rounded-xl cursor-pointer transition-all ${
                        selectedPlan === 'PA2'
                          ? 'border-2 border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                          : 'border border-slate-200 bg-white hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-bold text-slate-800">
                          PA 2: Mua 1 điểm tại Bách Hóa Xanh
                        </span>
                        <span className="text-xs font-black text-slate-800">
                          ~{formatVND(summaryCosts.totalBHX)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Tiện lợi 1 điểm dừng (Thịt cá & trứng ổn định)</span>
                        <span className="text-amber-700 font-semibold">
                          +{formatVND(Math.max(0, summaryCosts.totalBHX - summaryCosts.totalPA1))}
                        </span>
                      </div>
                    </div>

                    {/* PA 3: Trọn gói Chợ Dân Sinh */}
                    <div
                      onClick={() => handleSelectPlan('PA3')}
                      className={`p-3 rounded-xl cursor-pointer transition-all ${
                        selectedPlan === 'PA3'
                          ? 'border-2 border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                          : 'border border-slate-200 bg-white hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-bold text-slate-800">
                          PA 3: Mua trọn gói tại Chợ Dân Sinh / Chợ gần nhà
                        </span>
                        <span className="text-xs font-black text-teal-800">
                          ~{formatVND(summaryCosts.totalCho)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Rau củ tươi & đồ chay mềm giá</span>
                        <span className="text-teal-700 font-semibold">
                          +{formatVND(Math.max(0, summaryCosts.totalCho - summaryCosts.totalPA1))}
                        </span>
                      </div>
                    </div>

                    {/* PA 4: Trọn gói WinMart+ */}
                    <div
                      onClick={() => handleSelectPlan('PA4')}
                      className={`p-3 rounded-xl cursor-pointer transition-all ${
                        selectedPlan === 'PA4'
                          ? 'border-2 border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                          : 'border border-slate-200 bg-white hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-bold text-slate-800">
                          PA 4: Mua 1 điểm tại WinMart+
                        </span>
                        <span className="text-xs font-black text-slate-800">
                          ~{formatVND(summaryCosts.totalWinMart)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Hàng khay mát & đồ khô đóng gói</span>
                        <span className="text-rose-600 font-semibold">
                          +{formatVND(Math.max(0, summaryCosts.totalWinMart - summaryCosts.totalPA1))}
                        </span>
                      </div>
                    </div>

                    {/* PA 5: Mua tại Siêu thị / Cửa hàng khác (Co.opmart, Big C, hoặc tự nhập tên nơi mua!) */}
                    <div
                      onClick={() => handleSelectPlan('PA5')}
                      className={`p-3.5 rounded-xl cursor-pointer transition-all ${
                        selectedPlan === 'PA5'
                          ? 'border-2 border-indigo-500 bg-indigo-50/60 ring-2 ring-indigo-500/20'
                          : 'border border-slate-200 bg-white hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-indigo-600" />
                          PA 5: Mua ở nơi khác (Co.opmart, Big C, Tự nhập...)
                        </span>
                        <span className="text-xs font-black text-indigo-700">
                          ~{formatVND(summaryCosts.totalCustom)}
                        </span>
                      </div>

                      <div
                        className="mt-2 space-y-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!isTypingNewCustomStore ? (
                          <div className="flex items-center gap-1.5">
                            <select
                              value={selectedCustomStoreName}
                              onChange={(e) => {
                                setSelectedCustomStoreName(e.target.value);
                                handleSelectPlan('PA5');
                              }}
                              className="flex-1 px-2.5 py-1.5 text-xs font-semibold bg-white border border-indigo-200 rounded-lg text-slate-800 focus:outline-none focus:border-indigo-500"
                            >
                              {availableOtherStoreOptions.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                setIsTypingNewCustomStore(true);
                                handleSelectPlan('PA5');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                            >
                              + Nơi khác
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={selectedCustomStoreName}
                              onChange={(e) => setSelectedCustomStoreName(e.target.value)}
                              placeholder="Nhập tên nơi mua (VD: Lotte Mart, Tạp hóa Cô Tư...)"
                              className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-indigo-300 rounded-lg focus:outline-none focus:border-indigo-600"
                            />
                            <button
                              type="button"
                              onClick={() => setIsTypingNewCustomStore(false)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              Xong
                            </button>
                          </div>
                        )}
                        <p className="text-[10px] text-slate-600 leading-snug">
                          {summaryCosts.exactCustomCount > 0
                            ? `Đã có ${summaryCosts.exactCustomCount} món lưu giá thực tế tại ${selectedCustomStoreName}; các món còn lại lấy giá tham khảo trung bình.`
                            : `Chưa có lịch sử giá riêng tại "${selectedCustomStoreName}" — hệ thống tạm tính theo giá tham khảo và sẽ lưu giá thực tế ngay khi bạn Chốt đơn!`}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Khung Quét Hóa Đơn Siêu Thị Bằng AI (Receipt OCR) */}
                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-indigo-600" />
                      Quét Hóa Đơn Tự Động Học Giá (OCR)
                    </h3>
                    <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-200">
                      Tự cập nhật giá
                    </span>
                  </div>

                  <div
                    onClick={() => setIsOcrModalOpen(true)}
                    className="border-2 border-dashed border-indigo-200 hover:border-indigo-400 bg-indigo-50/40 hover:bg-indigo-50/70 rounded-2xl p-5 text-center cursor-pointer transition-all group"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-2.5 group-hover:scale-110 transition-transform shadow-2xs">
                      <Camera className="w-5 h-5" />
                    </div>
                    <h4 className="text-xs font-bold text-slate-800">
                      📸 Quét hóa đơn đi chợ về để tự động cập nhật giá
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-1 max-w-xs mx-auto leading-relaxed">
                      Mọi thực phẩm quét từ BHX, WinMart, Co.opmart, Big C... sẽ tự động cất vào Tủ Lạnh, trừ Ví và xuất hiện ngay bên tab <strong>Bảng Giá Tham Khảo</strong>!
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-[11px] text-slate-600 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      Không ghi đè nhầm siêu thị: mua ở <strong>Big C / Co.opmart / Chợ riêng</strong> sẽ lưu đúng tên nơi mua đó để so sánh lần sau.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ===================== MODAL CẬP NHẬT GIÁ THỰC TẾ NƠI MUA ===================== */}
      {isUpdatePriceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-emerald-100" />
                <h3 className="font-bold text-sm">
                  {editingMarketItem
                    ? `Cập Nhật Giá Thực Tế: ${editingMarketItem.ingredientName}`
                    : 'Đóng Góp Giá Thực Tế Nguyên Liệu Mới'}
                </h3>
              </div>
              <button
                onClick={() => setIsUpdatePriceModalOpen(false)}
                className="w-7 h-7 rounded-lg hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitMarketPriceUpdate} className="p-5 space-y-4 text-xs">
              {!editingMarketItem && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-800 mb-1">Tên nguyên liệu:</label>
                    <input
                      type="text"
                      required
                      value={newMarketIngName}
                      onChange={(e) => setNewMarketIngName(e.target.value)}
                      placeholder="VD: Thịt đùi heo, Táo Envy..."
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">Nhóm:</label>
                    <select
                      value={newMarketCategory}
                      onChange={(e) => setNewMarketCategory(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-200 rounded-xl bg-white"
                    >
                      <option value="Thịt cá">Thịt cá</option>
                      <option value="Rau củ">Rau củ</option>
                      <option value="Trứng sữa">Trứng sữa</option>
                      <option value="Đồ chay">Đồ chay</option>
                      <option value="Đồ khô & Tinh bột">Đồ khô & Tinh bột</option>
                      <option value="Gia vị">Gia vị</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Bạn đã mua ở đâu? (Chọn nhanh hoặc tự nhập tên nơi mua):
                </label>
                <select
                  value={updateStoreChoice}
                  onChange={(e) => setUpdateStoreChoice(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:border-emerald-500 focus:outline-none font-semibold"
                >
                  <option value="BHX">Bách Hóa Xanh</option>
                  <option value="CHO">Chợ Dân Sinh</option>
                  <option value="WIN">WinMart+</option>
                  {availableOtherStoreOptions.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                  <option value="CUSTOM_NEW">+ Nhập tên siêu thị / chợ / cửa hàng khác...</option>
                </select>

                {updateStoreChoice === 'CUSTOM_NEW' && (
                  <input
                    type="text"
                    required
                    value={updateCustomStoreInput}
                    onChange={(e) => setUpdateCustomStoreInput(e.target.value)}
                    placeholder="VD: Chợ Tân Hiệp, Siêu thị Mega Market, Tạp hóa gần nhà..."
                    className="mt-2 w-full px-3 py-2 border border-indigo-300 rounded-xl focus:border-indigo-600 focus:outline-none"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Số lượng bạn mua:</label>
                  <input
                    type="number"
                    min={0.05}
                    step="any"
                    required
                    value={updateQty}
                    onChange={(e) => setUpdateQty(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Đơn vị lúc mua:</label>
                  <select
                    value={updateUnit}
                    onChange={(e) => setUpdateUnit(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="kg">Kilogam (kg)</option>
                    <option value="g">Gam (g)</option>
                    <option value="lít">Lít</option>
                    <option value="ml">Mililit (ml)</option>
                    <option value="quả">Quả / Trái</option>
                    <option value="vỉ">Vỉ</option>
                    <option value="bìa">Bìa / Miếng</option>
                    <option value="hộp">Hộp</option>
                    <option value="gói">Gói</option>
                    <option value="chai">Chai</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Số tiền thực tế đã trả cho lượng trên (VNĐ):
                </label>
                <input
                  type="number"
                  min={500}
                  step={500}
                  required
                  value={updatePaidPrice}
                  onChange={(e) => setUpdatePaidPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold text-emerald-800 focus:border-emerald-500 focus:outline-none"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Hệ thống tự quy đổi về đơn giá chuẩn (1 kg / 1 lít / 1 đơn vị) để so sánh công bằng giữa các nơi.
                </p>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsUpdatePriceModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSavingMarketPrice}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold shadow-xs cursor-pointer"
                >
                  {isSavingMarketPrice ? 'Đang lưu...' : 'Lưu Giá Thực Tế'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL THÊM MÓN MUA LẺ (HỖ TRỢ NƠI MUA BẤT KỲ) ===================== */}
      {isAddExtraModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-100" />
                <h3 className="font-bold text-sm">Thêm Nguyên Liệu Mua Lẻ Vào Giỏ</h3>
              </div>
              <button
                onClick={() => setIsAddExtraModalOpen(false)}
                className="w-7 h-7 rounded-lg hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddExtraItem} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-800 mb-1">Tên nguyên liệu / sản phẩm:</label>
                <input
                  type="text"
                  required
                  value={extraName}
                  onChange={(e) => setExtraName(e.target.value)}
                  placeholder="VD: Dầu hào Maggi, Sữa chua, Cá thu..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Số lượng / Khối lượng:</label>
                  <input
                    type="number"
                    min={0.1}
                    step="any"
                    required
                    value={extraAmount}
                    onChange={(e) => setExtraAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Đơn vị đo:</label>
                  <select
                    value={extraUnit}
                    onChange={(e) => setExtraUnit(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="g">Gam (g)</option>
                    <option value="kg">Kilogam (kg)</option>
                    <option value="ml">Mililit (ml)</option>
                    <option value="lít">Lít</option>
                    <option value="quả">Quả / Trái</option>
                    <option value="bìa">Bìa / Miếng</option>
                    <option value="hộp">Hộp</option>
                    <option value="chai">Chai</option>
                    <option value="gói">Gói</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Nơi mua dự kiến:</label>
                  <select
                    value={extraStore}
                    onChange={(e) => setExtraStore(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="BHX">Bách Hóa Xanh</option>
                    <option value="CHO">Chợ Dân Sinh</option>
                    <option value="WIN">WinMart+</option>
                    {availableOtherStoreOptions.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                    <option value="CUSTOM">+ Tự nhập nơi khác...</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Ngăn cất khi chốt:</label>
                  <select
                    value={extraCompartment}
                    onChange={(e) => setExtraCompartment(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="CoolChiller">Ngăn Mát</option>
                    <option value="Freezer">Ngăn Đông Đá</option>
                    <option value="DryPantry">Tủ Đồ Khô</option>
                  </select>
                </div>
              </div>

              {extraStore === 'CUSTOM' && (
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Tên cửa hàng / chợ bạn mua:</label>
                  <input
                    type="text"
                    required
                    value={extraCustomStoreText}
                    onChange={(e) => setExtraCustomStoreText(e.target.value)}
                    placeholder="VD: Co.opmart, Lotte Mart, Chợ Biên Hòa..."
                    className="w-full px-3 py-2 border border-indigo-300 rounded-xl focus:border-indigo-600 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-800 mb-1">Giá dự kiến / thực mua (VNĐ):</label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  required
                  value={extraPrice}
                  onChange={(e) => setExtraPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddExtraModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs transition-colors cursor-pointer"
                >
                  Thêm Vào Giỏ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL QUÉT HÓA ĐƠN & MÃ QR GEMINI AI ===================== */}
      <ReceiptScannerModal
        isOpen={isOcrModalOpen}
        onClose={() => setIsOcrModalOpen(false)}
        onSuccessSync={async (res) => {
          const foodCount = res.items.filter((i: any) => i.category === 'FOOD').length;
          showToast(
            `🎉 Đã quét hóa đơn ${res.storeName}! Đã cập nhật ${foodCount} thực phẩm vào Tủ Lạnh & Bảng Giá Tham Khảo.`
          );
          await loadGroceryData();
          setActiveSubView('market');
        }}
      />
    </div>
  );
};
