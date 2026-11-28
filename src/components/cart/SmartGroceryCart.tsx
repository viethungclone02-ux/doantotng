import React, { useState, useEffect, useMemo } from 'react';
import { groceryService, GroceryItemData, StoreGroupDetail } from '../../services/groceryService';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import { ReceiptScannerModal } from '../scanner/ReceiptScannerModal';
import {
  ShoppingCart,
  Store,
  Leaf,
  Camera,
  CheckCircle2,
  Refrigerator,
  ArrowRight,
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
  AlertCircle,
  Tag
} from 'lucide-react';

export interface ExtraGroceryItem {
  id: string;
  name: string;
  amount: number;
  unit: string;
  expectedPrice: number;
  actualPrice?: number;
  storeCode: 'BHX' | 'CHO' | 'WIN';
  compartment: 'CoolChiller' | 'Freezer' | 'DryPantry';
  isPurchased: boolean;
}

export interface SmartGroceryCartProps {
  onNavigateToTab?: (tab: 'meal-planner' | 'smart-cart' | string) => void;
}

export const SmartGroceryCart: React.FC<SmartGroceryCartProps> = ({ onNavigateToTab }) => {
  const { currentUser, formatVND } = useApp();

  // Storage keys tách biệt theo UserID
  const scopeStorageKey = getUserStorageKey(currentUser?.userId, 'grocery_scope');
  const planStorageKey = getUserStorageKey(currentUser?.userId, 'grocery_selected_plan');
  const purchasedStorageKey = getUserStorageKey(currentUser?.userId, 'grocery_purchased_items');
  const actualPricesStorageKey = getUserStorageKey(currentUser?.userId, 'grocery_actual_prices');
  const extraItemsStorageKey = getUserStorageKey(currentUser?.userId, 'grocery_extra_items');

  // 1. Phạm vi gom nguyên liệu: 3 ngày hoặc 7 ngày
  const [scopeRange, setScopeRange] = useState<'3_days' | '7_days'>(() => {
    try {
      const saved = localStorage.getItem(scopeStorageKey);
      if (saved === '3_days' || saved === '7_days') return saved;
    } catch { }
    return '3_days';
  });

  const handleSetScopeRange = (range: '3_days' | '7_days') => {
    setScopeRange(range);
    try {
      localStorage.setItem(scopeStorageKey, range);
    } catch { }
  };

  // 2. Phương án mua sắm đang chọn: PA 1 (Kết hợp rẻ nhất), PA 2 (Tất cả tại BHX), PA 3 (Tất cả tại WinMart)
  const [selectedPlan, setSelectedPlan] = useState<'PA1' | 'PA2' | 'PA3'>(() => {
    try {
      const saved = localStorage.getItem(planStorageKey);
      if (saved === 'PA1' || saved === 'PA2' || saved === 'PA3') return saved;
    } catch { }
    return 'PA1';
  });

  const handleSelectPlan = (plan: 'PA1' | 'PA2' | 'PA3') => {
    setSelectedPlan(plan);
    try {
      localStorage.setItem(planStorageKey, plan);
    } catch { }
  };

  // 3. Danh sách ID món đã mua (Checkbox 'Đã mua')
  const [purchasedIds, setPurchasedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(purchasedStorageKey);
      if (saved) return JSON.parse(saved);
    } catch { }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(purchasedStorageKey, JSON.stringify(purchasedIds));
    } catch { }
  }, [purchasedIds, purchasedStorageKey]);

  // 4. Giá mua thực tế do người dùng điều chỉnh
  const [actualPrices, setActualPrices] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(actualPricesStorageKey);
      if (saved) return JSON.parse(saved);
    } catch { }
    return {};
  });

  useEffect(() => {
    try {
      localStorage.setItem(actualPricesStorageKey, JSON.stringify(actualPrices));
    } catch { }
  }, [actualPrices, actualPricesStorageKey]);

  // 5. Danh sách món mua lẻ do người dùng tự thêm
  const [extraItems, setExtraItems] = useState<ExtraGroceryItem[]>(() => {
    try {
      const saved = localStorage.getItem(extraItemsStorageKey);
      if (saved) return JSON.parse(saved);
    } catch { }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(extraItemsStorageKey, JSON.stringify(extraItems));
    } catch { }
  }, [extraItems, extraItemsStorageKey]);

  // 6. Dữ liệu từ Backend (sp_Get_Smart_Grocery_List)
  const [rawItems, setRawItems] = useState<GroceryItemData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isCheckingOut, setIsCheckingOut] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Bộ lọc, tìm kiếm, sắp xếp & phân trang
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStore, setFilterStore] = useState<'all' | 'BHX' | 'CHO' | 'WIN'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'unpurchased' | 'purchased'>('all');
  const [sortBy, setSortBy] = useState<'price_asc' | 'price_desc' | 'name_asc'>('price_asc');
  const [pageSize, setPageSize] = useState<number | 'all'>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Modals state
  const [isAddExtraModalOpen, setIsAddExtraModalOpen] = useState(false);
  const [isOcrModalOpen, setIsOcrModalOpen] = useState(false);

  // Form thêm món mua lẻ
  const [extraName, setExtraName] = useState('');
  const [extraAmount, setExtraAmount] = useState<number>(1);
  const [extraUnit, setExtraUnit] = useState('kg');
  const [extraPrice, setExtraPrice] = useState<number>(30000);
  const [extraStore, setExtraStore] = useState<'BHX' | 'CHO' | 'WIN'>('BHX');
  const [extraCompartment, setExtraCompartment] = useState<'CoolChiller' | 'Freezer' | 'DryPantry'>('CoolChiller');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Tải danh sách nguyên liệu từ Backend
  const loadGroceryData = async () => {
    setIsLoading(true);
    try {
      const days = scopeRange === '3_days' ? 3 : 7;
      const res = await groceryService.getComparison(currentUser?.userId, days);
      if (res && res.success && res.data) {
        setRawItems(res.data.items || []);
      }
    } catch (err) {
      console.warn('Lỗi tải giỏ hàng từ Database SQL Server:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadGroceryData();
  }, [currentUser?.userId, scopeRange]);

  // Toggle trạng thái Đã mua / Chưa mua
  const handleTogglePurchased = (itemId: string) => {
    setPurchasedIds((prev) => {
      const isAlready = prev.includes(itemId);
      const updated = isAlready ? prev.filter((id) => id !== itemId) : [...prev, itemId];
      if (!isAlready) {
        showToast('✅ Đã bỏ thực phẩm vào giỏ hàng!');
      }
      return updated;
    });
  };

  // Cập nhật giá mua thực tế
  const handleUpdateActualPrice = (itemId: string, price: number) => {
    setActualPrices((prev) => ({
      ...prev,
      [itemId]: Math.max(0, price),
    }));
  };

  // Thêm món mua lẻ vào giỏ
  const handleAddExtraItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraName.trim()) return;

    const newItem: ExtraGroceryItem = {
      id: `extra-${Date.now()}`,
      name: extraName.trim(),
      amount: extraAmount,
      unit: extraUnit,
      expectedPrice: extraPrice,
      actualPrice: extraPrice,
      storeCode: extraStore,
      compartment: extraCompartment,
      isPurchased: false,
    };

    setExtraItems((prev) => [newItem, ...prev]);
    setIsAddExtraModalOpen(false);
    setExtraName('');
    showToast(`✅ Đã thêm món lẻ "${newItem.name}" vào danh sách cần mua!`);
  };

  // Xóa món mua lẻ
  const handleDeleteExtraItem = (id: string) => {
    setExtraItems((prev) => prev.filter((i) => i.id !== id));
    setPurchasedIds((prev) => prev.filter((itId) => itId !== id));
    showToast('🗑️ Đã xóa món mua lẻ khỏi giỏ hàng.');
  };

  // ===================== TÍNH TOÁN DỮ LIỆU ĐỘNG 100% =====================
  // Danh sách các món cần mua từ thực đơn (ToBuyAmount > 0)
  const menuToBuyItems = useMemo(
    () => rawItems.filter((i) => Number(i.ToBuyAmount) > 0),
    [rawItems]
  );

  // Tổng số món thực đơn cần, số món đã có sẵn trong tủ, số món cần mua
  const totalRequiredCount = rawItems.length + extraItems.length;
  const inPantryCount = rawItems.filter((i) => Number(i.InPantry) > 0).length;
  const needToBuyCount = menuToBuyItems.length + extraItems.length;

  // Tính chi phí động của 3 Phương án
  const summaryCosts = useMemo(() => {
    // 1. Phí các món từ thực đơn
    let costPA1_menu = 0;
    let costBHX_menu = 0;
    let costWinMart_menu = 0;
    let costCho_menu = 0;

    menuToBuyItems.forEach((it) => {
      costPA1_menu += Number(it.CheapestCost || 0);
      costBHX_menu += Number(it.CostBHX || 0);
      costWinMart_menu += Number(it.CostWinMart || 0);
      costCho_menu += Number(it.CostCho || 0);
    });

    // 2. Phí các món lẻ tự thêm
    let costPA1_extra = 0;
    let costBHX_extra = 0;
    let costWinMart_extra = 0;

    extraItems.forEach((it) => {
      const p = it.expectedPrice || 0;
      costPA1_extra += p;
      costBHX_extra += it.storeCode === 'BHX' ? p : Math.round(p * 1.05);
      costWinMart_extra += it.storeCode === 'WIN' ? p : Math.round(p * 1.1);
    });

    const totalPA1 = Math.round(costPA1_menu + costPA1_extra);
    const totalBHX = Math.round(costBHX_menu + costBHX_extra);
    const totalWinMart = Math.round(costWinMart_menu + costWinMart_extra);

    const savings = Math.max(0, Math.min(totalBHX, totalWinMart) - totalPA1);

    return {
      totalPA1,
      totalBHX,
      totalWinMart,
      savings,
    };
  }, [menuToBuyItems, extraItems]);

  // Chuyển đổi và gán cửa hàng theo Phương Án được chọn (Interactive Plan Mapping)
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
      cheapestStoreCode: 'BHX' | 'CHO' | 'WIN';
      assignedStoreCode: 'BHX' | 'CHO' | 'WIN';
      assignedPrice: number;
      actualPrice: number;
      isPurchased: boolean;
      isExtra: boolean;
      compartment: 'CoolChiller' | 'Freezer' | 'DryPantry';
    }> = [];

    // Món từ thực đơn
    menuToBuyItems.forEach((it) => {
      const itemId = `menu-${it.IngredientId}`;
      let assignedStore: 'BHX' | 'CHO' | 'WIN' = it.CheapestStoreCode || 'CHO';
      let assignedPrice = Number(it.CheapestCost || 0);

      if (selectedPlan === 'PA2') {
        assignedStore = 'BHX';
        assignedPrice = Number(it.CostBHX || 0);
      } else if (selectedPlan === 'PA3') {
        assignedStore = 'WIN';
        assignedPrice = Number(it.CostWinMart || 0);
      }

      const comp: 'CoolChiller' | 'Freezer' | 'DryPantry' =
        it.Category === 'Thịt cá'
          ? 'Freezer'
          : it.Category === 'Đồ khô & Tinh bột' || it.Category === 'Gia vị'
            ? 'DryPantry'
            : 'CoolChiller';

      const userActual = actualPrices[itemId];

      list.push({
        id: itemId,
        ingredientId: it.IngredientId,
        name: it.IngredientName,
        category: it.Category,
        totalNeeded: Number(it.TotalNeeded),
        inPantry: Number(it.InPantry),
        toBuyAmount: Number(it.ToBuyAmount),
        unit: it.DefaultUnit,
        costBHX: Number(it.CostBHX || 0),
        costCho: Number(it.CostCho || 0),
        costWinMart: Number(it.CostWinMart || 0),
        cheapestStoreCode: it.CheapestStoreCode || 'CHO',
        assignedStoreCode: assignedStore,
        assignedPrice: assignedPrice,
        actualPrice: userActual !== undefined ? userActual : assignedPrice,
        isPurchased: purchasedIds.includes(itemId),
        isExtra: false,
        compartment: comp,
      });
    });

    // Món mua lẻ
    extraItems.forEach((it) => {
      const userActual = actualPrices[it.id];
      const assignedStore = selectedPlan === 'PA2' ? 'BHX' : selectedPlan === 'PA3' ? 'WIN' : it.storeCode;
      const expected = it.expectedPrice;

      list.push({
        id: it.id,
        ingredientId: 0,
        name: it.name,
        category: 'Món mua lẻ',
        totalNeeded: it.amount,
        inPantry: 0,
        toBuyAmount: it.amount,
        unit: it.unit,
        costBHX: it.storeCode === 'BHX' ? expected : Math.round(expected * 1.05),
        costCho: it.storeCode === 'CHO' ? expected : Math.round(expected * 0.9),
        costWinMart: it.storeCode === 'WIN' ? expected : Math.round(expected * 1.1),
        cheapestStoreCode: it.storeCode,
        assignedStoreCode: assignedStore,
        assignedPrice: expected,
        actualPrice: userActual !== undefined ? userActual : expected,
        isPurchased: purchasedIds.includes(it.id),
        isExtra: true,
        compartment: it.compartment,
      });
    });

    return list;
  }, [menuToBuyItems, extraItems, selectedPlan, actualPrices, purchasedIds]);

  // Lọc và sắp xếp danh sách
  const filteredAndSortedItems = useMemo(() => {
    let result = displayItems.filter((item) => {
      const matchSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
      const matchStore = filterStore === 'all' || item.assignedStoreCode === filterStore;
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

  // Phân trang [10, 20, 50, Tất cả]
  const totalDisplayCount = filteredAndSortedItems.length;
  const totalPages = pageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalDisplayCount / (pageSize as number)));
  const paginatedItems = useMemo(() => {
    if (pageSize === 'all') return filteredAndSortedItems;
    const start = (currentPage - 1) * (pageSize as number);
    return filteredAndSortedItems.slice(start, start + (pageSize as number));
  }, [filteredAndSortedItems, currentPage, pageSize]);

  // Nhóm hiển thị theo Nơi Bán
  const storeGroups = useMemo(() => {
    if (selectedPlan === 'PA2') {
      return [
        {
          storeCode: 'BHX',
          storeName: 'Bách Hóa Xanh (Mua trọn gói 1 điểm đến)',
          storeBadge: 'Tiện lợi mua tất cả thực phẩm tại 1 nơi duy nhất',
          badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
          icon: Store,
          items: paginatedItems,
        },
      ];
    }

    if (selectedPlan === 'PA3') {
      return [
        {
          storeCode: 'WIN',
          storeName: 'WinMart+ (Mua trọn gói 1 điểm đến)',
          storeBadge: 'Thực phẩm mát cao cấp & đồ khô tiện lợi',
          badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
          icon: Store,
          items: paginatedItems,
        },
      ];
    }

    // PA 1: Gom theo từng nơi bán rẻ nhất
    const bhx = paginatedItems.filter((i) => i.assignedStoreCode === 'BHX');
    const cho = paginatedItems.filter((i) => i.assignedStoreCode === 'CHO');
    const win = paginatedItems.filter((i) => i.assignedStoreCode === 'WIN');

    const groups = [];

    if (bhx.length > 0) {
      groups.push({
        storeCode: 'BHX',
        storeName: 'Bách Hóa Xanh (Thịt cá tươi & Trứng giá rẻ nhất)',
        storeBadge: 'Đang có giá thịt tươi & trứng rẻ nhất khu vực',
        badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        icon: Store,
        items: bhx,
      });
    }

    if (cho.length > 0) {
      groups.push({
        storeCode: 'CHO',
        storeName: 'Chợ Dân Sinh (Rau củ tươi & Đồ chay rẻ hơn 30%)',
        storeBadge: 'Rau củ hái trong ngày & đồ chay rẻ hơn siêu thị',
        badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
        icon: Leaf,
        items: cho,
      });
    }

    if (win.length > 0) {
      groups.push({
        storeCode: 'WIN',
        storeName: 'WinMart+ (Đồ khô, Ngũ cốc & Gia vị đóng gói)',
        storeBadge: 'Hàng khô đóng gói sẵn tiện lợi và thương hiệu uy tín',
        badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
        icon: Store,
        items: win,
      });
    }

    return groups;
  }, [selectedPlan, paginatedItems]);

  // Tổng tiền các món đã mua thực tế
  const purchasedItems = useMemo(
    () => displayItems.filter((i) => i.isPurchased),
    [displayItems]
  );

  const totalPurchasedActual = useMemo(
    () => purchasedItems.reduce((acc, it) => acc + (it.actualPrice || it.assignedPrice), 0),
    [purchasedItems]
  );

  // ===================== THAO TÁC CHỐT ĐƠN 1-CLICK (TRANSACTION) =====================
  const handleCheckout = async () => {
    if (purchasedItems.length === 0) {
      showToast('⚠️ Vui lòng tick chọn ít nhất 1 món "Đã mua" để chốt đối soát ngân sách!');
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
        storeCode: it.assignedStoreCode,
        compartment: it.compartment,
        expiryDays: it.compartment === 'Freezer' ? 14 : it.compartment === 'DryPantry' ? 60 : 5,
      }));

      const res = await groceryService.checkout({
        totalAmount: totalPurchasedActual,
        storeCode: selectedPlan === 'PA2' ? 'BHX' : selectedPlan === 'PA3' ? 'WIN' : undefined,
        notes: `Chốt đơn đi chợ thông minh (${purchasedItems.length} món) qua SmartMeal`,
        items: payloadItems,
      });

      if (res && res.success) {
        showToast(
          `🎉 Đã chốt ${purchasedItems.length} món (${formatVND(totalPurchasedActual)})! Đã trừ Ví ngân sách & cất vào Tủ Lạnh Ảo!`
        );

        // Bắn event đồng bộ toàn hệ thống
        window.dispatchEvent(new CustomEvent('smartmeal_pantry_updated'));
        window.dispatchEvent(new CustomEvent('smartmeal_budget_updated'));
        window.dispatchEvent(new CustomEvent('smartmeal_receipt_synced'));

        // Xóa các món đã mua khỏi danh sách mua lẻ và bỏ tick
        const purchasedIdsSet = new Set(purchasedItems.map((p) => p.id));
        setExtraItems((prev) => prev.filter((it) => !purchasedIdsSet.has(it.id)));
        setPurchasedIds([]);

        // Tải lại dữ liệu mới nhất
        loadGroceryData();
      }
    } catch (err: any) {
      showToast(`❌ Không thể chốt đơn: ${err.message || 'Lỗi kết nối cơ sở dữ liệu'}`);
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <div className="space-y-6">

      {/* Toast thông báo */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/90 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-slate-700 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-white ml-2">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ===================== PHẦN 1: THANH TÓM TẮT & KHẤU TRỪ TỦ LẠNH ĐỘNG 100% ===================== */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">

        {/* Bộ chọn phạm vi gom nguyên liệu */}
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-slate-700 shrink-0">
            Gom thực phẩm cho:
          </span>
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              onClick={() => handleSetScopeRange('3_days')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${scopeRange === '3_days'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              3 Ngày Tới
            </button>
            <button
              onClick={() => handleSetScopeRange('7_days')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${scopeRange === '7_days'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              Cả Tuần (7 Ngày)
            </button>
          </div>

          <button
            onClick={loadGroceryData}
            disabled={isLoading}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
            title="Đồng bộ lại từ Database SQL Server"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
          </button>
        </div>

        {/* Thanh công thức khấu trừ tự động tủ lạnh ảo (TÍNH TOÁN ĐỘNG 100%) */}
        <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 bg-emerald-50/70 border border-emerald-200/80 rounded-xl text-xs font-semibold text-emerald-950">
          <div className="flex items-center gap-1.5">
            <ShoppingCart className="w-4 h-4 text-emerald-600" />
            <span>Thực đơn cần: <strong className="font-bold text-slate-800">{totalRequiredCount} món</strong></span>
          </div>
          <span className="text-slate-400">—</span>
          <div className="flex items-center gap-1.5 text-teal-800">
            <Refrigerator className="w-4 h-4 text-teal-600" />
            <span>Đã trừ <strong className="font-bold">{inPantryCount} món có sẵn trong Tủ Lạnh</strong></span>
          </div>
          <span className="text-slate-400">=</span>
          <div className="flex items-center gap-1.5 text-emerald-700 bg-white px-2 py-0.5 rounded-md border border-emerald-200">
            <span>Còn cần mua: <strong className="font-black text-emerald-800">{needToBuyCount} món</strong></span>
          </div>
        </div>

      </div>

      {/* ===================== PHẦN 2: GRID 2 CỘT CHÍNH ===================== */}
      {needToBuyCount === 0 && !isLoading ? (
        /* Empty State khi chưa có món nào cần đi chợ */
        <div className="bg-white rounded-3xl p-8 sm:p-14 border border-dashed border-slate-300 text-center max-w-2xl mx-auto shadow-xs my-6 animate-in fade-in duration-300">
          <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shadow-sm mb-5">
            <ShoppingCart className="w-10 h-10" />
          </div>
          <h3 className="text-xl font-bold text-slate-800 mb-2">Giỏ hàng đi chợ của bạn đang trống</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed mb-6">
            Tất cả nguyên liệu thực đơn trong {scopeRange === '3_days' ? '3 ngày tới' : 'cả tuần'} đã có sẵn trong Tủ Lạnh Ảo, hoặc bạn chưa lên lịch thực đơn cho tuần này.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => onNavigateToTab?.('meal-planner')}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Calendar className="w-4 h-4" />
              <span>Xem Lịch Thực Đơn Tuần</span>
            </button>
            <button
              onClick={() => setIsAddExtraModalOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4 text-emerald-600" />
              <span>+ Thêm nguyên liệu cần mua</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* ================= CỘT TRÁI (7 CỘT / 12): DANH SÁCH ĐI CHỢ & BỘ CÔNG CỤ ================= */}
          <div className="lg:col-span-7 xl:col-span-7 space-y-4">

            {/* Header Cột Trái & Nút Thêm Món Lẻ */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-emerald-600" />
                  Danh Sách Đi Chợ Thông Minh
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedPlan === 'PA1'
                    ? 'AI tự động phân nhóm nguyên liệu theo nơi bán có giá rẻ và tươi nhất'
                    : selectedPlan === 'PA2'
                      ? 'Đang áp dụng phương án mua trọn gói tại Bách Hóa Xanh'
                      : 'Đang áp dụng phương án mua trọn gói tại WinMart+'}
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
                  Đã mua: <strong className="text-emerald-600">{purchasedItems.length}</strong> / {displayItems.length} món
                </div>
              </div>
            </div>

            {/* BỘ CÔNG CỤ: TÌM KIẾM, LỌC NƠI BÁN, LỌC TRẠNG THÁI & SẮP XẾP */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 space-y-2.5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                {/* Ô tìm kiếm */}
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
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
                  />
                </div>

                {/* Bộ lọc Nơi mua, Trạng thái & Sắp xếp */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1">
                    <Filter className="w-3 h-3 text-slate-400" />
                    <select
                      value={filterStore}
                      onChange={(e) => {
                        setFilterStore(e.target.value as any);
                        setCurrentPage(1);
                      }}
                      className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer text-[11px]"
                    >
                      <option value="all">Tất cả nơi bán</option>
                      <option value="BHX">Bách Hóa Xanh</option>
                      <option value="CHO">Chợ Dân Sinh</option>
                      <option value="WIN">WinMart+</option>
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
                      <option value="all">Tất cả trạng thái</option>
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

            {/* DANH SÁCH MÓN THEO TỪNG NHÓM NƠI BÁN */}
            {storeGroups.length === 0 ? (
              <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-400 text-xs">
                Không tìm thấy nguyên liệu nào khớp với điều kiện lọc hiện tại.
              </div>
            ) : (
              storeGroups.map((group) => {
                const groupExpectedTotal = group.items.reduce((s, i) => s + i.assignedPrice, 0);
                const groupPurchasedCount = group.items.filter((i) => i.isPurchased).length;
                const StoreIcon = group.icon;

                return (
                  <div
                    key={group.storeCode}
                    className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden"
                  >
                    {/* Header Nhóm Cửa Hàng */}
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
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${group.badgeColor}`}>
                            {group.storeBadge}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[11px] text-slate-500 block">Dự kiến chi:</span>
                        <strong className="text-sm font-black text-emerald-700">
                          {formatVND(groupExpectedTotal)}
                        </strong>
                      </div>
                    </div>

                    {/* Danh Sách Món Thuộc Nhóm Này */}
                    <div className="divide-y divide-slate-100">
                      {group.items.map((item) => (
                        <div
                          key={item.id}
                          className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${item.isPurchased ? 'bg-slate-50/70 opacity-80' : 'hover:bg-slate-50/50'
                            }`}
                        >
                          {/* Checkbox, Tên Món, Công thức khối lượng & Chip so sánh mini */}
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <button
                              onClick={() => handleTogglePurchased(item.id)}
                              className={`w-5 h-5 rounded-md mt-0.5 flex items-center justify-center shrink-0 border transition-all cursor-pointer ${item.isPurchased
                                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                                  : 'border-slate-300 hover:border-emerald-500 bg-white'
                                }`}
                              title={item.isPurchased ? 'Bỏ tick đã mua' : 'Đánh dấu đã mua'}
                            >
                              {item.isPurchased && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </button>

                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex items-center gap-2">
                                <p className={`text-xs font-bold truncate ${item.isPurchased ? 'line-through text-slate-400' : 'text-slate-800'
                                  }`}>
                                  {item.name}
                                </p>
                                {item.isExtra && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                                    Món mua lẻ
                                  </span>
                                )}
                              </div>

                              {/* Công thức khối lượng thực tế */}
                              <div className="text-[11px] text-slate-500 font-medium flex flex-wrap items-center gap-1.5">
                                <span>Cần: <strong>{item.totalNeeded}{item.unit}</strong></span>
                                <span>—</span>
                                <span className="text-teal-700">Tủ có: <strong>{item.inPantry}{item.unit}</strong></span>
                                <span>=</span>
                                <span className="text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.2 rounded">
                                  Mua: {item.toBuyAmount}{item.unit}
                                </span>
                              </div>

                              {/* Mini Giá So Sánh 3 Nơi (Tô xanh nơi rẻ nhất) */}
                              <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[10px]">
                                <span
                                  className={`px-1.5 py-0.5 rounded border ${item.cheapestStoreCode === 'BHX'
                                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                      : 'bg-slate-50 text-slate-500 border-slate-200'
                                    }`}
                                >
                                  BHX: {formatVND(item.costBHX)}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded border ${item.cheapestStoreCode === 'CHO'
                                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                      : 'bg-slate-50 text-slate-500 border-slate-200'
                                    }`}
                                >
                                  Chợ: {formatVND(item.costCho)}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded border ${item.cheapestStoreCode === 'WIN'
                                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold'
                                      : 'bg-slate-50 text-slate-500 border-slate-200'
                                    }`}
                                >
                                  WinMart: {formatVND(item.costWinMart)}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Giá dự kiến & Ô nhập nhanh giá mua thực tế */}
                          <div className="flex items-center justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                            <div className="text-right">
                              <span className="text-[10px] text-slate-400 block">Dự kiến ({item.assignedStoreCode})</span>
                              <span className="text-xs font-bold text-slate-700">
                                {formatVND(item.assignedPrice)}
                              </span>
                            </div>

                            {/* Ô nhập giá mua thực tế */}
                            <div className="relative w-28">
                              <input
                                type="number"
                                step={1000}
                                min={0}
                                value={item.actualPrice}
                                onChange={(e) => handleUpdateActualPrice(item.id, Number(e.target.value))}
                                aria-label={`Giá mua thực tế cho ${item.name}`}
                                className="w-full px-2.5 py-1 text-xs font-bold text-emerald-800 bg-white border border-slate-200 rounded-lg text-right focus:border-emerald-500 focus:outline-none"
                                placeholder="Giá thực"
                              />
                              <span className="text-[9px] text-slate-400 block text-right mt-0.5">
                                Giá thực tế (đ)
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

            {/* THANH PHÂN TRANG [10, 20, 50, Tất cả] */}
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
                      className={`px-2 py-1 rounded text-[11px] font-bold transition-all cursor-pointer ${pageSize === opt
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                      {opt === 'all' ? 'Tất cả' : opt}
                    </button>
                  ))}
                </div>
                <span>mục/trang</span>
                <span className="text-slate-400">| Tổng {totalDisplayCount} món</span>
              </div>

              {pageSize !== 'all' && totalPages > 1 && (
                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    title="Trang trước"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-bold text-slate-700 px-2">
                    Trang {currentPage} / {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    title="Trang tiếp"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* THANH CHỐT ĐƠN 1-CLICK & ĐỐI SOÁT VÍ NGÂN SÁCH (TRANSACTION) */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-500 block">
                  Tổng tiền các món đã mua ({purchasedItems.length} món):
                </span>
                <span className="text-lg font-black text-slate-900">
                  {formatVND(totalPurchasedActual)}
                </span>
              </div>
              <button
                onClick={handleCheckout}
                disabled={isCheckingOut || purchasedItems.length === 0}
                className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-emerald-600/20 active:scale-95"
              >
                <Coins className={`w-4 h-4 text-amber-200 ${isCheckingOut ? 'animate-spin' : ''}`} />
                <span>
                  {isCheckingOut ? 'Đang thực thi Transaction...' : 'Chốt & Đối Soát Ví Ngân Sách'}
                </span>
              </button>
            </div>

          </div>

          {/* ================= CỘT PHẢI (5 CỘT / 12): SO SÁNH GIÁ 3 NƠI (CLICK ĐỔI PHƯƠNG ÁN) & QUÉT OCR ================= */}
          <div className="lg:col-span-5 xl:col-span-5 space-y-5">

            {/* KHỐI 1: SO SÁNH TỔNG TIỀN GIỎ HÀNG (TÍNH TOÁN ĐỘNG 100%) */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <TrendingDown className="w-4 h-4 text-emerald-600" />
                    So Sánh Tổng Tiền Giỏ Hàng
                  </h3>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                    AI Ma Trận Giá
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click vào phương án bên dưới để đổi nhóm mua sắm ở cột bên trái:
                </p>
              </div>

              {/* 3 THẺ PHƯƠNG ÁN MUA SẮM (INTERACTIVE CLICK) */}
              <div className="space-y-3">

                {/* Phương án 1: Mua kết hợp (AI Đề xuất - Rẻ nhất) */}
                <div
                  onClick={() => handleSelectPlan('PA1')}
                  className={`p-4 rounded-xl cursor-pointer transition-all ${selectedPlan === 'PA1'
                      ? 'border-2 border-emerald-500 bg-emerald-50/70 shadow-xs ring-2 ring-emerald-500/20'
                      : 'border border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50/60'
                    }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                      <h5 className="text-xs font-bold text-emerald-950">
                        PA 1: Mua kết hợp Chợ + Siêu thị
                      </h5>
                    </div>
                    <span className="text-sm font-black text-emerald-700">
                      {formatVND(summaryCosts.totalPA1)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-emerald-800 font-semibold mt-1">
                    <span>Khuyên dùng bởi AI SmartMeal</span>
                    {summaryCosts.savings > 0 && (
                      <span className="bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-full font-bold">
                        Tiết kiệm nhất (-{formatVND(summaryCosts.savings)})
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-600 mt-2">
                    Tối ưu theo ma trận giá: Gom thịt & trứng tại Bách Hóa Xanh + Rau củ tại Chợ Dân Sinh.
                  </p>
                </div>

                {/* Phương án 2: Mua tất cả tại Bách Hóa Xanh */}
                <div
                  onClick={() => handleSelectPlan('PA2')}
                  className={`p-3.5 rounded-xl cursor-pointer transition-all ${selectedPlan === 'PA2'
                      ? 'border-2 border-emerald-500 bg-emerald-50/70 shadow-xs ring-2 ring-emerald-500/20'
                      : 'border border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50/60'
                    }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-800">
                      PA 2: Mua tất cả tại Bách Hóa Xanh
                    </span>
                    <span className="text-xs font-black text-slate-800">
                      {formatVND(summaryCosts.totalBHX)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Tiện lợi 1 điểm đến</span>
                    <span className="text-amber-600 font-semibold">
                      Chênh lệch +{formatVND(Math.max(0, summaryCosts.totalBHX - summaryCosts.totalPA1))}
                    </span>
                  </div>
                </div>

                {/* Phương án 3: Mua tất cả tại WinMart */}
                <div
                  onClick={() => handleSelectPlan('PA3')}
                  className={`p-3.5 rounded-xl cursor-pointer transition-all ${selectedPlan === 'PA3'
                      ? 'border-2 border-emerald-500 bg-emerald-50/70 shadow-xs ring-2 ring-emerald-500/20'
                      : 'border border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50/60'
                    }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-slate-800">
                      PA 3: Mua tất cả tại WinMart+
                    </span>
                    <span className="text-xs font-black text-slate-800">
                      {formatVND(summaryCosts.totalWinMart)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Hàng mát cao cấp</span>
                    <span className="text-rose-600 font-semibold">
                      Đắt hơn +{formatVND(Math.max(0, summaryCosts.totalWinMart - summaryCosts.totalPA1))}
                    </span>
                  </div>
                </div>

              </div>
            </div>

            {/* KHỐI 2: KHUNG QUÉT HÓA ĐƠN SIÊU THỊ BẰNG AI (RECEIPT OCR) */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-indigo-600" />
                  Quét Hóa Đơn Tự Động Bằng AI
                </h3>
                <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-200">
                  Receipt OCR
                </span>
              </div>

              {/* Khung kéo thả nét đứt */}
              <div
                onClick={() => setIsOcrModalOpen(true)}
                className="border-2 border-dashed border-indigo-200 hover:border-indigo-400 bg-indigo-50/40 hover:bg-indigo-50/70 rounded-2xl p-6 text-center cursor-pointer transition-all group"
              >
                <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform shadow-2xs">
                  <Camera className="w-6 h-6" />
                </div>
                <h4 className="text-xs font-bold text-slate-800">
                  📸 Chụp hoặc tải ảnh Hóa đơn Siêu thị lên đây
                </h4>
                <p className="text-[11px] text-slate-500 mt-1 max-w-xs mx-auto leading-relaxed">
                  AI sẽ tự động đọc tên mặt hàng và số tiền thực tế để trừ vào Ví ngân sách và cất nguyên liệu thẳng vào Tủ Lạnh Ảo.
                </p>
                <button className="mt-3 px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold text-[11px] shadow-xs group-hover:bg-indigo-700 transition-colors cursor-pointer">
                  Chọn file ảnh hóa đơn...
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-[11px] text-slate-600 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Hỗ trợ hóa đơn VAT của <strong>WinMart, Bách Hóa Xanh, Co.opmart, Big C (GO!)</strong> và phiếu thu chợ.</span>
              </div>
            </div>

          </div>

        </div>
      )}

      {/* ===================== MODAL THÊM MÓN MUA LẺ ===================== */}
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
                  placeholder="VD: Bánh mì hoa cúc, Dầu hào Maggi, Sữa chua..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Số lượng / Khối lượng:</label>
                  <input
                    type="number"
                    min={0.1}
                    step={0.1}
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
                    <option value="quả">Quả / Trái</option>
                    <option value="bìa">Bìa / Miếng</option>
                    <option value="hộp">Hộp</option>
                    <option value="chai">Chai</option>
                    <option value="gói">Gói</option>
                    <option value="cái">Cái</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Nơi mua dự kiến:</label>
                  <select
                    value={extraStore}
                    onChange={(e) => setExtraStore(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="BHX">Bách Hóa Xanh</option>
                    <option value="CHO">Chợ Dân Sinh</option>
                    <option value="WIN">WinMart+</option>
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

              <div>
                <label className="block font-bold text-slate-800 mb-1">Giá dự kiến (VNĐ):</label>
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
        onSuccessSync={(res) => {
          showToast(
            `🎉 Đã quét hóa đơn ${res.storeName}! Đã phân tách ${res.items.filter((i: any) => i.category === 'FOOD').length
            } món vào Tủ Lạnh Ảo.`
          );
          loadGroceryData();
        }}
      />

    </div>
  );
};
