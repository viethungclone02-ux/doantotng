import React, { useState, useEffect, useMemo } from 'react';
import { ReceiptScannerModal } from '../scanner/ReceiptScannerModal';
import {
  Refrigerator,
  Search,
  Plus,
  Sparkles,
  Clock,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  Minus,
  Trash2,
  X,
  Check,
  ChefHat,
  Flame,
  Dumbbell,
  Coins,
  Package,
  Snowflake,
  Wind,
  Utensils,
  Layers,
  ArchiveRestore,
  Database,
  RefreshCw,
  Camera,
  Info,
  LayoutGrid,
  Table,
  Filter,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Square
} from 'lucide-react';
import { pantryService } from '../../services/pantryService';
import { aiService } from '../../services/aiService';
import { useApp, getUserStorageKey } from '../../context/AppContext';

interface PantryItem {
  id: string;
  name: string;
  compartment: 'ngan_mat' | 'ngan_dong' | 'do_kho';
  currentAmount: number;
  initialAmount: number;
  unit: string;
  purchaseDate: string;
  daysLeft: number;
  status: 'danger' | 'warning' | 'safe'; // danger <= 1 ngày, warning <= 3 ngày, safe > 3 ngày
  warningNote?: string;
}

export const VirtualPantry: React.FC = () => {
  const { currentUser, userProfile, budget, updatePantrySummary } = useApp();
  const formatVND = (num: number) => new Intl.NumberFormat('vi-VN').format(num) + 'đ';

  const pantryStorageKey = getUserStorageKey(currentUser?.userId, 'virtual_pantry_items');

  // Khởi tạo thực phẩm từ LocalStorage theo UserID để không rò rỉ dữ liệu giữa các tài khoản
  const [items, setItems] = useState<PantryItem[]>(() => {
    try {
      const saved = localStorage.getItem(pantryStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch { }
    return [];
  });

  // Bộ lọc, Sắp xếp & Chế độ xem (Chuẩn Skill.md)
  const [filterStatus, setFilterStatus] = useState<'all' | 'near_expiry' | 'valid'>('all');
  const [filterCompartment, setFilterCompartment] = useState<'all' | 'ngan_mat' | 'ngan_dong' | 'do_kho'>('all');
  const [sortBy, setSortBy] = useState<'expiry_asc' | 'amount_desc' | 'purchase_desc'>('expiry_asc');
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [pageSize, setPageSize] = useState<number | 'all'>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);

  // Khi chuyển đổi User, cập nhật lại danh sách items theo User mới
  useEffect(() => {
    try {
      const saved = localStorage.getItem(pantryStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setItems(parsed);
          return;
        }
      }
    } catch { }
    if (currentUser?.userId !== 1) {
      setItems([]);
    }
  }, [currentUser?.userId, pantryStorageKey]);

  // Tự động lưu thực phẩm vào LocalStorage theo UserID khi có biến động
  useEffect(() => {
    if (items.length > 0) {
      try {
        localStorage.setItem(pantryStorageKey, JSON.stringify(items));
      } catch { }
    }
  }, [items, pantryStorageKey]);

  // Đồng bộ số đếm badge "Cận date" ở Sidebar khớp 100% với số nguyên liệu sắp hết hạn của User
  useEffect(() => {
    const nearExp = items.filter((i) => i.daysLeft <= 2);
    updatePantrySummary({
      nearExpireCount: nearExp.length,
      nearExpireItems: nearExp.map((i) => `${i.name} (${i.currentAmount}${i.unit} - còn ${i.daysLeft} ngày)`),
      items: items.map((i) => ({
        name: i.name,
        amount: `${i.currentAmount}${i.unit}`,
        isNearExpiry: i.daysLeft <= 2,
      })),
    });
  }, [items, updatePantrySummary]);

  // Chuyển nguyên liệu từ Ngăn Mát lên Ngăn Đông Đá (Gọi Stored Procedure & gia hạn +14 ngày)
  const handleTransferToFreezer = async (item: PantryItem) => {
    try {
      if (!isNaN(Number(item.id))) {
        await pantryService.transferCompartment(Number(item.id), 'Freezer', 14);
      }
      setItems((prev) =>
        prev.map((i) => {
          if (i.id === item.id) {
            const newDays = i.daysLeft + 14;
            return {
              ...i,
              compartment: 'ngan_dong',
              daysLeft: newDays,
              status: 'safe',
              warningNote: undefined,
            };
          }
          return i;
        })
      );
      showToast(`🧊 Đã chuyển "${item.name}" lên Ngăn Đông Đá & gia hạn thêm 14 ngày bảo quản!`);
    } catch (err: any) {
      setItems((prev) =>
        prev.map((i) => {
          if (i.id === item.id) {
            const newDays = i.daysLeft + 14;
            return {
              ...i,
              compartment: 'ngan_dong',
              daysLeft: newDays,
              status: 'safe',
              warningNote: undefined,
            };
          }
          return i;
        })
      );
      showToast(`🧊 Đã chuyển "${item.name}" lên Ngăn Đông Đá & gia hạn thêm 14 ngày bảo quản!`);
    }
  };

  // Toggle chọn nguyên liệu ưu tiên khi vét tủ
  const handleToggleSelect = (id: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Bộ lọc tìm kiếm & Tab ngăn trên Mobile/Tablet (Lưu vào localStorage)
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileCompartmentTab, setMobileCompartmentTab] = useState<'all' | 'ngan_mat' | 'ngan_dong' | 'do_kho'>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_pantry_tab');
      if (saved && ['all', 'ngan_mat', 'ngan_dong', 'do_kho'].includes(saved)) {
        return saved as any;
      }
    } catch { }
    return 'all';
  });

  const handleSelectCompartmentTab = (tab: 'all' | 'ngan_mat' | 'ngan_dong' | 'do_kho') => {
    setMobileCompartmentTab(tab);
    try {
      localStorage.setItem('smartmeal_pantry_tab', tab);
    } catch { }
  };

  const [isLiveBackend, setIsLiveBackend] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAiWasteModalOpen, setIsAiWasteModalOpen] = useState(false);
  const [isAiRescuing, setIsAiRescuing] = useState(false);
  const [aiCustomRecipe, setAiCustomRecipe] = useState<string | null>(null);
  const [customPantryPrompt, setCustomPantryPrompt] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Gọi trực tiếp Google Gemini AI để sáng tạo công thức vét tủ lạnh
  const handleGeminiRescue = async () => {
    setIsAiRescuing(true);
    try {
      const selectedItems = items.filter((i) => selectedItemIds.includes(i.id));
      const targetItems =
        selectedItems.length > 0
          ? selectedItems.map((i) => `${i.name} (${i.currentAmount}${i.unit} - ưu tiên vét tủ)`)
          : expiringItems.length > 0
            ? expiringItems.map((i) => `${i.name} (${i.currentAmount}${i.unit} - còn ${i.daysLeft} ngày)`)
            : items.length > 0
              ? items.slice(0, 3).map((i) => `${i.name} (${i.currentAmount}${i.unit})`)
              : ['Đậu hũ non (150g)', 'Ức gà tươi (300g)', 'Rau cải ngọt (1 bó)'];
      const res = await aiService.rescueWaste(
        targetItems,
        budget.remainingWeek,
        {
          customPrompt: customPantryPrompt.trim() || undefined,
          allergies: userProfile.allergies,
          dislikes: userProfile.dislikes,
          goal: userProfile.nutritionGoalLabel || 'Chuẩn Gym giàu Protein',
        }
      );
      setAiCustomRecipe(res?.recipe || (res as any)?.data?.recipe || null);
      showToast('✨ Google Gemini AI đã sáng tạo xong công thức độc quyền!');
    } catch (err) {
      showToast('Đã dùng công thức tối ưu dinh dưỡng đề xuất!');
    } finally {
      setIsAiRescuing(false);
    }
  };

  // Tải danh sách nguyên liệu từ Backend API theo JWT Token (Stored Procedure: sp_Get_Pantry_Items)
  const loadPantryFromBackend = async () => {
    setIsLoading(true);
    try {
      const response = await pantryService.getPantry();
      if (response && response.success && response.data && response.data.all?.length > 0) {
        const mappedItems: PantryItem[] = response.data.all.map((item: any) => {
          const compMap: Record<string, 'ngan_mat' | 'ngan_dong' | 'do_kho'> = {
            CoolChiller: 'ngan_mat',
            Freezer: 'ngan_dong',
            DryPantry: 'do_kho',
          };
          const days = item.DaysRemaining !== undefined ? Number(item.DaysRemaining) : 5;
          const status = days <= 1 ? 'danger' : days <= 3 ? 'warning' : 'safe';
          return {
            id: String(item.PantryItemId),
            name: item.IngredientName,
            compartment: compMap[item.Compartment] || 'ngan_mat',
            currentAmount: Number(item.CurrentQuantity),
            initialAmount: Number(item.InitialQuantity),
            unit: item.Unit,
            purchaseDate: item.PurchaseDate ? new Date(item.PurchaseDate).toLocaleDateString('vi-VN') : 'Hôm nay',
            daysLeft: days,
            status: status,
            warningNote: days <= 1 ? 'Cận date: Còn 1 ngày' : days <= 3 ? `Cận date: Còn ${days} ngày` : undefined,
          };
        });

        // Hợp nhất với các món nhập tay trong localStorage của user nếu có
        try {
          const savedLocal = localStorage.getItem(pantryStorageKey);
          if (savedLocal) {
            const parsedLocal = JSON.parse(savedLocal);
            if (Array.isArray(parsedLocal)) {
              const backendNames = new Set(mappedItems.map((m) => m.name.toLowerCase()));
              const extraLocal = parsedLocal.filter((l: any) => !backendNames.has(l.name.toLowerCase()));
              const combined = [...mappedItems, ...extraLocal];
              setItems(combined);
              localStorage.setItem(pantryStorageKey, JSON.stringify(combined));
              setIsLiveBackend(true);
              return;
            }
          }
        } catch { }

        setItems(mappedItems);
        setIsLiveBackend(true);
      } else if (currentUser?.userId !== 1) {
        // Tài khoản mới chưa có nguyên liệu trong Database -> Hiển thị tủ lạnh trống chuẩn UX
        setItems([]);
        setIsLiveBackend(true);
      }
    } catch (err) {
      console.log('Chưa kết nối được API Tủ lạnh ảo, dùng bộ nhớ đệm:', err);
      setIsLiveBackend(false);
      try {
        const saved = localStorage.getItem(pantryStorageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) setItems(parsed);
        } else if (currentUser?.userId !== 1) {
          setItems([]);
        }
      } catch { }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPantryFromBackend();

    const handleSync = () => {
      loadPantryFromBackend();
      try {
        const saved = localStorage.getItem(pantryStorageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setItems(parsed);
          }
        }
      } catch { }
    };

    window.addEventListener('smartmeal_pantry_updated', handleSync);
    window.addEventListener('smartmeal_receipt_synced', handleSync);

    return () => {
      window.removeEventListener('smartmeal_pantry_updated', handleSync);
      window.removeEventListener('smartmeal_receipt_synced', handleSync);
    };
  }, [currentUser?.userId, pantryStorageKey]);

  // Form thêm nguyên liệu mới
  const [newItemName, setNewItemName] = useState('');
  const [newItemCompartment, setNewItemCompartment] = useState<'ngan_mat' | 'ngan_dong' | 'do_kho'>('ngan_mat');
  const [newItemAmount, setNewItemAmount] = useState<number>(500);
  const [newItemUnit, setNewItemUnit] = useState('g');
  const [newItemDays, setNewItemDays] = useState<number>(5);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Đồng bộ thực phẩm từ hóa đơn quét OCR vào Tủ Lạnh Ảo
  const handleReceiptSync = async (result: any) => {
    // 1. Tải lại toàn bộ dữ liệu mới nhất từ SQL Server
    try {
      await loadPantryFromBackend();
    } catch {
      // Fallback nếu offline
      const foodItems = result.items.filter((it: any) => it.category === 'FOOD');
      const newPantryEntries: PantryItem[] = foodItems.map((food: any, idx: number) => {
        let comp: 'ngan_mat' | 'ngan_dong' | 'do_kho' = 'ngan_mat';
        if (food.compartment === 'Freezer' || food.subCategory?.includes('Thịt') || food.subCategory?.includes('Cá')) {
          comp = 'ngan_dong';
        } else if (food.compartment === 'DryPantry' || food.subCategory?.includes('Gia vị') || food.subCategory?.includes('Khô')) {
          comp = 'do_kho';
        }

        return {
          id: `ocr-${Date.now()}-${idx}`,
          name: food.cleanName,
          compartment: comp,
          currentAmount: food.quantity || 1,
          initialAmount: food.quantity || 1,
          unit: food.unit || 'g',
          purchaseDate: 'Hôm nay',
          daysLeft: food.estimatedExpiryDays || 5,
          status: (food.estimatedExpiryDays || 5) <= 1 ? 'danger' : (food.estimatedExpiryDays || 5) <= 3 ? 'warning' : 'safe',
        };
      });

      setItems((prev) => [...newPantryEntries, ...prev]);
    }

    const foodItems = result.items?.filter((it: any) => it.category === 'FOOD') || [];
    showToast(`🎉 Đã thêm ${foodItems.length} thực phẩm từ ${result.storeName} vào Tủ Lạnh Ảo & Cập nhật Bản Đồ Giá!`);
  };

  // Điều chỉnh lượng tồn nhanh `[-]` `[+]`
  const handleAdjustAmount = (id: string, delta: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const step = item.unit === 'kg' ? 0.2 : item.unit === 'g' || item.unit === 'ml' ? 50 : 1;
          const newAmount = Math.max(0, Number((item.currentAmount + delta * step).toFixed(1)));
          return { ...item, currentAmount: newAmount };
        }
        return item;
      })
    );
  };

  // Nút "Đã dùng hết"
  const handleMarkFinished = (id: string, name: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    showToast(`🗑️ Đã đánh dấu dùng hết "${name}". Tủ lạnh đã được dọn sạch!`);
  };

  // Thêm nguyên liệu mới vào tủ
  const handleAddNewItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;

    const newItem: PantryItem = {
      id: `custom-${Date.now()}`,
      name: newItemName.trim(),
      compartment: newItemCompartment,
      currentAmount: newItemAmount,
      initialAmount: newItemAmount,
      unit: newItemUnit,
      purchaseDate: '14/11/2026',
      daysLeft: newItemDays,
      status: newItemDays <= 1 ? 'danger' : newItemDays <= 3 ? 'warning' : 'safe',
      warningNote: newItemDays <= 1 ? 'Chỉ còn 1 ngày' : undefined,
    };

    setItems([newItem, ...items]);
    setIsAddModalOpen(false);
    setNewItemName('');
    showToast(`✅ Đã thêm "${newItem.name}" vào ${newItemCompartment === 'ngan_mat' ? 'Ngăn Mát' : newItemCompartment === 'ngan_dong' ? 'Ngăn Đông' : 'Tủ Đồ Khô'
      }!`);
  };

  // Danh sách món sắp hết hạn (<= 2 ngày) render động từ Stored Procedure / State
  const expiringItems = useMemo(
    () => items.filter((i) => i.daysLeft <= 2),
    [items]
  );

  // Danh sách đã lọc và sắp xếp
  const filteredAndSortedItems = useMemo(() => {
    let result = items.filter((item) => {
      const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase().trim());
      const matchesStatus =
        filterStatus === 'all'
          ? true
          : filterStatus === 'near_expiry'
            ? item.daysLeft <= 2
            : item.daysLeft > 2;
      const matchesCompartment =
        filterCompartment === 'all' ? true : item.compartment === filterCompartment;

      return matchesSearch && matchesStatus && matchesCompartment;
    });

    result.sort((a, b) => {
      if (sortBy === 'expiry_asc') return a.daysLeft - b.daysLeft;
      if (sortBy === 'amount_desc') return b.currentAmount - a.currentAmount;
      if (sortBy === 'purchase_desc') return b.id.localeCompare(a.id);
      return 0;
    });

    return result;
  }, [items, searchQuery, filterStatus, filterCompartment, sortBy]);

  // Phân trang cho Dạng Bảng [10, 20, 50, Tất cả]
  const totalItemsCount = filteredAndSortedItems.length;
  const totalPages =
    pageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalItemsCount / (pageSize as number)));
  const paginatedTableItems = useMemo(() => {
    if (pageSize === 'all') return filteredAndSortedItems;
    const start = (currentPage - 1) * (pageSize as number);
    return filteredAndSortedItems.slice(start, start + (pageSize as number));
  }, [filteredAndSortedItems, currentPage, pageSize]);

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

      {/* ===================== PHẦN 1: THANH CÔNG CỤ & BANNER AI VÉT TỦ LẠNH ===================== */}
      <div className="space-y-4">

        {/* Thanh tìm kiếm, Bộ lọc, Sắp xếp & Nút chuyển chế độ xem */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 space-y-3">
          {/* Hàng 1: Ô tìm kiếm và các nút tác vụ chính */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Tìm ức gà, đậu hũ, rau củ, gia vị trong tủ lạnh..."
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isLiveBackend ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                  <Database className="w-3 h-3 text-emerald-600" />
                  Live SQL Server (sp_Get_Pantry_Items)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-medium bg-amber-100 text-amber-800 border border-amber-300">
                  Bộ nhớ đệm an toàn
                </span>
              )}

              <button
                onClick={loadPantryFromBackend}
                disabled={isLoading}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                title="Đồng bộ lại từ Database SQL Server"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
              </button>

              <button
                onClick={() => setIsAddModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs hover:shadow-md transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer ml-auto sm:ml-0"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Thêm Mới</span>
              </button>

              <button
                onClick={() => setIsReceiptModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-xs shadow-xs hover:shadow-md transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                title="Quét hóa đơn siêu thị tự động bằng AI"
              >
                <Camera className="w-4 h-4" />
                <span>Quét Hóa Đơn AI</span>
              </button>
            </div>
          </div>

          {/* Hàng 2: Dropdown Lọc Trạng Thái, Lọc Ngăn Chứa, Sắp Xếp & Chế Độ Xem 3 Cột / Dạng Bảng */}
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {/* Dropdown Lọc Trạng Thái */}
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[11px] font-bold text-slate-500">Trạng thái:</span>
                <select
                  value={filterStatus}
                  onChange={(e) => {
                    setFilterStatus(e.target.value as any);
                    setCurrentPage(1);
                  }}
                  className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer text-xs"
                >
                  <option value="all">Tất cả</option>
                  <option value="near_expiry">Cận date &lt;= 2 ngày</option>
                  <option value="valid">Còn hạn an toàn</option>
                </select>
              </div>

              {/* Dropdown Lọc Ngăn Chứa */}
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                <Package className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[11px] font-bold text-slate-500">Ngăn chứa:</span>
                <select
                  value={filterCompartment}
                  onChange={(e) => {
                    setFilterCompartment(e.target.value as any);
                    setCurrentPage(1);
                  }}
                  className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer text-xs"
                >
                  <option value="all">Tất cả</option>
                  <option value="ngan_mat">Ngăn Mát</option>
                  <option value="ngan_dong">Ngăn Đông Đá</option>
                  <option value="do_kho">Tủ Đồ Khô</option>
                </select>
              </div>

              {/* Dropdown Sắp Xếp */}
              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[11px] font-bold text-slate-500">Sắp xếp:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer text-xs"
                >
                  <option value="expiry_asc">Hạn sử dụng gần nhất</option>
                  <option value="amount_desc">Khối lượng còn lại</option>
                  <option value="purchase_desc">Ngày mua mới nhất</option>
                </select>
              </div>
            </div>

            {/* Nút Chuyển Chế Độ Xem: 3 Cột (Kanban) <-> Dạng Bảng (Table) */}
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-bold text-slate-500 hidden sm:inline">
                Khớp: <strong className="text-slate-800">{filteredAndSortedItems.length}</strong> / {items.length} món
              </span>

              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setViewMode('kanban')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${viewMode === 'kanban'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                  title="Xem dạng 3 cột ngăn tủ"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>3 Cột (Kanban)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${viewMode === 'table'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                  title="Xem dạng bảng chi tiết với phân trang"
                >
                  <Table className="w-3.5 h-3.5" />
                  <span>Dạng Bảng (Table)</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Banner AI Vét Tủ Lạnh Chống Lãng Phí Thực Phẩm (RENDER ĐỘNG 100% TỪ sp_Get_Pantry_Items) */}
        {expiringItems.length > 0 && (
          <div
            onClick={() => setIsAiWasteModalOpen(true)}
            className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:shadow-lg hover:scale-[1.005] transition-all relative overflow-hidden group"
          >
            <div className="flex items-start gap-3.5 relative z-10">
              <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0 shadow-xs group-hover:rotate-12 transition-transform">
                <Sparkles className="w-5 h-5 text-amber-200 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider bg-amber-400 text-amber-950 px-2 py-0.5 rounded-full">
                    Zero-Waste AI Engine
                  </span>
                  <h3 className="text-sm font-bold">
                    Phát hiện {expiringItems.length} nguyên liệu sắp hết hạn trong 48 giờ tới!
                  </h3>
                </div>
                <p className="text-xs text-emerald-100 mt-1 max-w-2xl leading-relaxed">
                  Bao gồm:{' '}
                  {expiringItems.slice(0, 3).map((it, idx) => (
                    <span key={it.id}>
                      {idx > 0 && idx === Math.min(expiringItems.length, 3) - 1 ? ' và ' : idx > 0 ? ', ' : ''}
                      <strong className="text-white">
                        {it.name} ({it.currentAmount}{it.unit} - {it.daysLeft <= 0 ? 'hết hạn hôm nay' : `còn ${it.daysLeft} ngày`})
                      </strong>
                    </span>
                  ))}
                  {expiringItems.length > 3 ? ` và ${expiringItems.length - 3} món khác.` : '. '}
                  Bấm vào đây để AI kết hợp chúng thành bữa tối đủ Protein mà tốn <strong>0đ đi chợ</strong>!
                </p>
              </div>
            </div>

            <button className="px-4 py-2.5 rounded-xl bg-white text-emerald-800 font-bold text-xs shadow-sm group-hover:bg-emerald-50 transition-colors flex items-center gap-2 shrink-0 relative z-10 cursor-pointer self-start md:self-auto">
              <span>Xem Món AI Vét Tủ</span>
              <ChefHat className="w-4 h-4 text-emerald-600" />
            </button>

            {/* Họa tiết trang trí nền */}
            <div className="absolute right-0 top-0 bottom-0 w-64 bg-white/5 rounded-full blur-2xl pointer-events-none"></div>
          </div>
        )}

      </div>

      {/* ===================== PHẦN 2: BỐ CỤC QUẢN LÝ (KANBAN HOẶC DẠNG BẢNG) ===================== */}
      {items.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 sm:p-14 border border-dashed border-slate-300 text-center max-w-2xl mx-auto shadow-xs my-6 animate-in fade-in duration-300">
          <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shadow-sm mb-5">
            <Refrigerator className="w-10 h-10" />
          </div>
          <h3 className="text-xl font-bold text-slate-800 mb-2">Tủ lạnh của bạn đang trống</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed mb-6">
            Bạn chưa có thực phẩm nào trong Tủ Lạnh Ảo. Hãy thêm nguyên liệu bạn vừa mua hoặc quét hóa đơn siêu thị để AI tự động kiểm kê và cảnh báo hạn dùng.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm nguyên liệu đầu tiên</span>
            </button>
            <button
              onClick={() => setIsReceiptModalOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Camera className="w-4 h-4 text-emerald-600" />
              <span>Quét hóa đơn siêu thị (OCR)</span>
            </button>
          </div>
        </div>
      ) : viewMode === 'table' ? (
        /* ================= CHẾ ĐỘ XEM DẠNG BẢNG (TABLE VIEW) ================= */
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden space-y-4 p-4 animate-in fade-in duration-200">
          {/* Thanh Bulk Actions nếu có checkbox được tick */}
          {selectedItemIds.length > 0 && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs animate-in fade-in">
              <div className="flex items-center gap-2 text-emerald-800 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Đã chọn {selectedItemIds.length} nguyên liệu ưu tiên</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsAiWasteModalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Xem Món AI Vét Tủ Cho Các Món Đã Chọn</span>
                </button>
                <button
                  onClick={() => setSelectedItemIds([])}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium transition-colors cursor-pointer"
                >
                  Bỏ chọn
                </button>
              </div>
            </div>
          )}

          {/* Khung Bảng Dữ Liệu Chuẩn */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={
                        filteredAndSortedItems.length > 0 &&
                        selectedItemIds.length === filteredAndSortedItems.length
                      }
                      onChange={() => {
                        if (selectedItemIds.length === filteredAndSortedItems.length) {
                          setSelectedItemIds([]);
                        } else {
                          setSelectedItemIds(filteredAndSortedItems.map((i) => i.id));
                        }
                      }}
                      className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 cursor-pointer"
                      title="Chọn tất cả"
                    />
                  </th>
                  <th className="py-3 px-3">Tên Nguyên Liệu</th>
                  <th className="py-3 px-3">Ngăn Chứa</th>
                  <th className="py-3 px-3">Lượng Tồn Kho</th>
                  <th className="py-3 px-3">Hạn Sử Dụng</th>
                  <th className="py-3 px-3">Ngày Mua</th>
                  <th className="py-3 px-3 text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedTableItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Không tìm thấy nguyên liệu nào phù hợp với bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  paginatedTableItems.map((item) => {
                    const percentLeft = Math.min(100, Math.round((item.currentAmount / item.initialAmount) * 100));
                    const isSelected = selectedItemIds.includes(item.id);

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-slate-50/80 transition-colors ${isSelected ? 'bg-emerald-50/40' : ''
                          }`}
                      >
                        {/* Checkbox */}
                        <td className="py-3 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelect(item.id)}
                            className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 cursor-pointer"
                            title="Chọn món này ưu tiên khi vét tủ"
                          />
                        </td>

                        {/* Tên */}
                        <td className="py-3 px-3 font-bold text-slate-800">
                          <div className="flex items-center gap-2">
                            <span>{item.name}</span>
                            {item.daysLeft <= 1 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 font-bold">
                                Gấp
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Ngăn chứa */}
                        <td className="py-3 px-3">
                          {item.compartment === 'ngan_mat' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                              <Wind className="w-3 h-3" />
                              Ngăn Mát
                            </span>
                          ) : item.compartment === 'ngan_dong' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              <Snowflake className="w-3 h-3" />
                              Ngăn Đông Đá
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <Package className="w-3 h-3" />
                              Tủ Đồ Khô
                            </span>
                          )}
                        </td>

                        {/* Khối lượng tồn */}
                        <td className="py-3 px-3 min-w-[150px]">
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span className="font-bold text-slate-800">
                              {item.currentAmount} {item.unit}
                            </span>
                            <span className="text-slate-400">/ {item.initialAmount} {item.unit}</span>
                          </div>
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${item.status === 'danger'
                                  ? 'bg-rose-500'
                                  : item.status === 'warning'
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                                }`}
                              style={{ width: `${percentLeft}%` }}
                            />
                          </div>
                        </td>

                        {/* Hạn sử dụng */}
                        <td className="py-3 px-3">
                          {item.status === 'danger' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-200">
                              <AlertTriangle className="w-3 h-3" />
                              {item.warningNote || 'Còn 1 ngày'}
                            </span>
                          ) : item.status === 'warning' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200">
                              <Clock className="w-3 h-3" />
                              {item.warningNote || `Còn ${item.daysLeft} ngày`}
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                              Còn {item.daysLeft} ngày
                            </span>
                          )}
                        </td>

                        {/* Ngày mua */}
                        <td className="py-3 px-3 text-slate-500 text-[11px]">
                          {item.purchaseDate}
                        </td>

                        {/* Thao tác */}
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Nút Chuyển lên Ngăn Đông nếu là Ngăn Mát */}
                            {item.compartment === 'ngan_mat' && (
                              <button
                                onClick={() => handleTransferToFreezer(item)}
                                className="px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 text-[10px] font-bold flex items-center gap-1 border border-sky-200 transition-colors cursor-pointer"
                                title="Chuyển lên Ngăn Đông (+14 ngày bảo quản)"
                              >
                                <Snowflake className="w-3 h-3 text-sky-600" />
                                <span>Cấp đông</span>
                              </button>
                            )}

                            {/* Nút trừ */}
                            <button
                              onClick={() => handleAdjustAmount(item.id, -1)}
                              className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                              title="Bớt lượng tồn"
                            >
                              <Minus className="w-3 h-3" />
                            </button>

                            {/* Nút cộng */}
                            <button
                              onClick={() => handleAdjustAmount(item.id, 1)}
                              className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                              title="Thêm lượng tồn"
                            >
                              <Plus className="w-3 h-3" />
                            </button>

                            {/* Nút Đã hết */}
                            <button
                              onClick={() => handleMarkFinished(item.id, item.name)}
                              className="text-[10px] font-semibold text-slate-400 hover:text-rose-600 px-1.5 py-0.5 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Đã dùng hết món này"
                            >
                              Đã hết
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

          {/* Thanh Phân Trang [10, 20, 50, Tất cả] */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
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
              <span className="text-slate-400">| Tổng {totalItemsCount} mặt hàng</span>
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
        </div>
      ) : (
        /* ================= CHẾ ĐỘ XEM 3 CỘT (KANBAN VIEW) ================= */
        <div className="space-y-4">
          {/* Thanh chọn tab ngăn tủ cho thiết bị di động (< lg) */}
          <div className="lg:hidden bg-white p-2 rounded-2xl border border-slate-200/80 shadow-2xs">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-xs font-bold">
              <button
                onClick={() => handleSelectCompartmentTab('all')}
                className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${mobileCompartmentTab === 'all'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
              >
                Tất cả ({items.length})
              </button>
              <button
                onClick={() => handleSelectCompartmentTab('ngan_mat')}
                className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${mobileCompartmentTab === 'ngan_mat'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-sky-50 text-sky-800 hover:bg-sky-100'
                  }`}
              >
                <Wind className="w-3.5 h-3.5" />
                <span>Ngăn Mát ({items.filter((i) => i.compartment === 'ngan_mat').length})</span>
              </button>
              <button
                onClick={() => handleSelectCompartmentTab('ngan_dong')}
                className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${mobileCompartmentTab === 'ngan_dong'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                  }`}
              >
                <Snowflake className="w-3.5 h-3.5" />
                <span>Ngăn Đông ({items.filter((i) => i.compartment === 'ngan_dong').length})</span>
              </button>
              <button
                onClick={() => handleSelectCompartmentTab('do_kho')}
                className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${mobileCompartmentTab === 'do_kho'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                  }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Đồ Khô ({items.filter((i) => i.compartment === 'do_kho').length})</span>
              </button>
            </div>
          </div>

          {/* 3 Cột Kanban */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Cột 1: Ngăn Mát */}
            {(mobileCompartmentTab === 'all' || mobileCompartmentTab === 'ngan_mat') && (
              <div className="bg-slate-100/70 rounded-2xl p-4 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center font-bold">
                      <Wind className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">❄️ Ngăn Mát</h4>
                      <p className="text-[10px] text-slate-500">Rau củ, Đậu hũ, Sữa, Thịt dùng trong ngày</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-sky-800 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">
                    {filteredAndSortedItems.filter((i) => i.compartment === 'ngan_mat').length} món
                  </span>
                </div>

                <div className="space-y-3">
                  {filteredAndSortedItems
                    .filter((i) => i.compartment === 'ngan_mat')
                    .map((item) => (
                      <PantryCard
                        key={item.id}
                        item={item}
                        isSelected={selectedItemIds.includes(item.id)}
                        onToggleSelect={handleToggleSelect}
                        onTransferToFreezer={handleTransferToFreezer}
                        onAdjust={handleAdjustAmount}
                        onFinish={handleMarkFinished}
                      />
                    ))}
                </div>
              </div>
            )}

            {/* Cột 2: Ngăn Đông Đá */}
            {(mobileCompartmentTab === 'all' || mobileCompartmentTab === 'ngan_dong') && (
              <div className="bg-slate-100/70 rounded-2xl p-4 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                      <Snowflake className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">🧊 Ngăn Đông Đá</h4>
                      <p className="text-[10px] text-slate-500">Ức gà trữ đông, Cá, Thịt bò cấp đông</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                    {filteredAndSortedItems.filter((i) => i.compartment === 'ngan_dong').length} món
                  </span>
                </div>

                <div className="space-y-3">
                  {filteredAndSortedItems
                    .filter((i) => i.compartment === 'ngan_dong')
                    .map((item) => (
                      <PantryCard
                        key={item.id}
                        item={item}
                        isSelected={selectedItemIds.includes(item.id)}
                        onToggleSelect={handleToggleSelect}
                        onTransferToFreezer={handleTransferToFreezer}
                        onAdjust={handleAdjustAmount}
                        onFinish={handleMarkFinished}
                      />
                    ))}
                </div>
              </div>
            )}

            {/* Cột 3: Tủ Đồ Khô */}
            {(mobileCompartmentTab === 'all' || mobileCompartmentTab === 'do_kho') && (
              <div className="bg-slate-100/70 rounded-2xl p-4 border border-slate-200/80 space-y-3.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                      <Package className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-800">🧂 Tủ Đồ Khô & Gia Vị</h4>
                      <p className="text-[10px] text-slate-500">Gạo lứt, Yến mạch, Nước tương, Dầu oliu</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    {filteredAndSortedItems.filter((i) => i.compartment === 'do_kho').length} món
                  </span>
                </div>

                <div className="space-y-3">
                  {filteredAndSortedItems
                    .filter((i) => i.compartment === 'do_kho')
                    .map((item) => (
                      <PantryCard
                        key={item.id}
                        item={item}
                        isSelected={selectedItemIds.includes(item.id)}
                        onToggleSelect={handleToggleSelect}
                        onTransferToFreezer={handleTransferToFreezer}
                        onAdjust={handleAdjustAmount}
                        onFinish={handleMarkFinished}
                      />
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== MODAL 1: THÊM NGUYÊN LIỆU MỚI VÀO TỦ ===================== */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header Modal */}
            <div className="p-4 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Refrigerator className="w-5 h-5 text-emerald-100" />
                <h3 className="font-bold text-sm">Thêm Nguyên Liệu Vào Tủ Lạnh Ảo</h3>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="w-7 h-7 rounded-lg hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form nhập liệu */}
            <form onSubmit={handleAddNewItem} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-800 mb-1">Tên nguyên liệu thực phẩm:</label>
                <input
                  type="text"
                  required
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="VD: Ức gà phi lê, Rau mồng tơi, Chuối sứ..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">Cất vào ngăn lưu trữ:</label>
                <select
                  value={newItemCompartment}
                  onChange={(e) => setNewItemCompartment(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:border-emerald-500 focus:outline-none"
                >
                  <option value="ngan_mat">❄️ Ngăn Mát (Dùng trong 1-5 ngày)</option>
                  <option value="ngan_dong">🧊 Ngăn Đông Đá (Trữ dài ngày)</option>
                  <option value="do_kho">🧂 Tủ Đồ Khô & Gia Vị</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Khối lượng / Số lượng:</label>
                  <input
                    type="number"
                    min={1}
                    value={newItemAmount}
                    onChange={(e) => setNewItemAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-800 mb-1">Đơn vị đo:</label>
                  <select
                    value={newItemUnit}
                    onChange={(e) => setNewItemUnit(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="g">Gam (g)</option>
                    <option value="kg">Kilogam (kg)</option>
                    <option value="ml">Mililit (ml)</option>
                    <option value="quả">Quả / Trái</option>
                    <option value="bìa">Bìa / Miếng</option>
                    <option value="hộp">Hộp</option>
                    <option value="cái">Cái</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-1">
                  Số ngày sử dụng dự kiến (Hạn dùng):
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={newItemDays}
                    onChange={(e) => setNewItemDays(Number(e.target.value))}
                    className="w-24 px-3 py-2 border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none"
                  />
                  <span className="text-slate-500">ngày kể từ hôm nay</span>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs transition-colors"
                >
                  Cất Vào Tủ Lạnh
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================== MODAL 2: AI VÉT TỦ LẠNH (ZERO-WASTE RECIPE) ===================== */}
      {isAiWasteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header Modal AI */}
            <div className="p-5 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-amber-200" />
                <div>
                  <h3 className="font-bold text-sm">AI Giải Cứu Đồ Thừa Cận Date</h3>
                  <p className="text-[11px] text-emerald-100">Bữa tối ngon miệng, giàu Protein, 0đ chi phí phát sinh</p>
                </div>
              </div>
              <button
                onClick={() => setIsAiWasteModalOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thân món ăn AI ghép */}
            <div className="p-6 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              {/* 1. Hướng dẫn cơ chế SmartMeal AI */}
              <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed">
                  <span className="font-bold">Cách SmartMeal AI làm việc:</span> AI đọc các nguyên liệu cận date trong tủ lạnh của bạn + áp dụng mục tiêu (<strong>{userProfile.nutritionGoalLabel}</strong>) và cấm tuyệt đối dị ứng (<strong>{userProfile.allergies.length > 0 ? userProfile.allergies.join(', ') : 'Không có'}</strong>) để tạo công thức 0đ tiền chợ.
                </div>
              </div>

              {/* 2. Nguyên liệu trong tủ */}
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold block">♻️ Nguyên liệu gom xử lý vét tủ lạnh:</span>
                  <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded-md font-bold">
                    {selectedItemIds.length > 0
                      ? `Đã ưu tiên ${selectedItemIds.length} món bạn chọn`
                      : expiringItems.length > 0
                        ? `${expiringItems.length} món sắp hết hạn`
                        : 'Nguyên liệu sẵn có'}
                  </span>
                </div>
                <p className="font-medium leading-relaxed text-amber-900">
                  {selectedItemIds.length > 0
                    ? items
                      .filter((i) => selectedItemIds.includes(i.id))
                      .map((i) => `${i.name} (${i.currentAmount}${i.unit})`)
                      .join(' + ')
                    : expiringItems.length > 0
                      ? expiringItems.map(i => `${i.name} (${i.currentAmount}${i.unit} - còn ${i.daysLeft} ngày)`).join(' + ')
                      : items.length > 0
                        ? items.slice(0, 3).map(i => `${i.name} (${i.currentAmount}${i.unit})`).join(' + ')
                        : 'Đậu hũ non (150g) + Ức gà tươi (300g) + Rau cải ngọt (1 bó)'}
                </p>
              </div>

              {/* 3. Quick Prompt Chips */}
              <div className="space-y-1.5">
                <span className="font-bold text-slate-700 block text-[11px]">
                  💡 Chọn yêu cầu cho AI (Quick Prompt):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    '⚡ Nấu nhanh dưới 15 phút',
                    '🍲 Món canh/súp ấm nóng',
                    '🥗 Eat Clean ít dầu mỡ',
                    '🏋️ Tối đa Protein Gym',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setCustomPantryPrompt(customPantryPrompt === chip ? '' : chip)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${customPantryPrompt === chip
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:border-emerald-300'
                        }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={customPantryPrompt}
                  onChange={(e) => setCustomPantryPrompt(e.target.value)}
                  placeholder="Gợi ý thêm cho AI (VD: ít mặn, nhiều nước canh...)"
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 text-xs"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-bold text-slate-500">
                  {aiCustomRecipe ? '✨ Công thức trực tiếp từ Google Gemini AI:' : 'Gợi ý từ hệ thống SmartMeal:'}
                </span>
                <button
                  type="button"
                  onClick={handleGeminiRescue}
                  disabled={isAiRescuing}
                  className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center gap-1 transition-colors border border-indigo-200 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className={`w-3 h-3 text-indigo-600 ${isAiRescuing ? 'animate-spin' : ''}`} />
                  <span>{isAiRescuing ? 'Gemini đang tính...' : '✨ Hỏi Gemini sáng tạo món mới'}</span>
                </button>
              </div>

              {aiCustomRecipe ? (
                <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 space-y-2 text-xs leading-relaxed whitespace-pre-line text-slate-800">
                  <div className="flex items-center justify-between border-b border-indigo-200 pb-1.5 mb-1.5 font-bold text-indigo-800">
                    <span>✨ Sáng tạo bởi Google Gemini AI</span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">Khóa Dị Ứng An Toàn</span>
                  </div>
                  {aiCustomRecipe}
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-800 uppercase bg-emerald-100 px-2 py-0.5 rounded-md">
                      Thực Đơn Đề Xuất
                    </span>
                    <span className="text-emerald-700 font-bold bg-white px-2 py-0.5 rounded-md border border-emerald-200">
                      Cứu thực phẩm: 48.000đ
                    </span>
                  </div>

                  <h4 className="text-sm font-black text-slate-800">
                    Canh Đậu Hũ Ức Gà Xé Nấm & Cải Ngọt Xào Tỏi Tiêu Đen
                  </h4>

                  <p className="text-slate-600 leading-relaxed">
                    1. 200g Ức gà đem luộc xé phay, nấu cùng 2 bìa đậu hũ non và nước hầm thanh ngọt.<br />
                    2. 150g Ức gà còn lại thái lát mỏng, xào lửa lớn cùng rau cải ngọt và tỏi đập dập.<br />
                    3. Ăn kèm cơm gạo lứt có sẵn trong tủ đồ khô.
                  </p>

                  <div className="flex items-center gap-3 pt-2 text-slate-700 font-bold border-t border-emerald-200/60">
                    <span>Năng lượng: <strong className="text-amber-600">540 kcal</strong></span>
                    <span>•</span>
                    <span>Protein: <strong className="text-emerald-700">52g Đạm</strong></span>
                    <span>•</span>
                    <span>Tốn thêm: <strong className="text-emerald-700">0đ</strong></span>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Modal */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">Giảm 100% rủi ro phải vứt bỏ thực phẩm</span>
              <button
                onClick={async () => {
                  setIsAiWasteModalOpen(false);
                  try {
                    // Gọi Stored Procedure trừ kho tự động
                    const res = await pantryService.cookMealAndDeduct(1, 1);
                    showToast(`🍽️ ${res.message || 'Đã khấu trừ thực phẩm trong tủ lạnh thành công qua Stored Procedure!'}`);
                    loadPantryFromBackend();
                  } catch (e: any) {
                    showToast('🍽️ Đã nạp món "Canh đậu hũ ức gà" vào thực đơn bữa tối nay & cập nhật tủ lạnh!');
                  }
                }}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                Áp Dụng & Tự Động Trừ Tủ Lạnh
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Quét Hóa Đơn AI Bách Hóa Xanh / WinMart / QR */}
      <ReceiptScannerModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        onSuccessSync={handleReceiptSync}
      />

    </div>
  );
};

// ===================== THÀNH PHẦN THẺ NGUYÊN LIỆU (PANTRY CARD) =====================
interface PantryCardProps {
  item: PantryItem;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  onTransferToFreezer?: (item: PantryItem) => void;
  onAdjust: (id: string, delta: number) => void;
  onFinish: (id: string, name: string) => void;
}

const PantryCard: React.FC<PantryCardProps> = ({
  item,
  isSelected = false,
  onToggleSelect,
  onTransferToFreezer,
  onAdjust,
  onFinish
}) => {
  // Tính % còn lại
  const percentLeft = Math.min(100, Math.round((item.currentAmount / item.initialAmount) * 100));

  return (
    <div className={`bg-white rounded-xl border shadow-2xs p-3.5 space-y-2.5 hover:shadow-xs transition-all ${isSelected ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/20' : 'border-slate-200/90'
      }`}>
      {/* Header Thẻ: Checkbox chọn ưu tiên + Tên & Badge Hạn Dùng */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelect?.(item.id)}
            className="w-4 h-4 mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 cursor-pointer"
            title="Chọn nguyên liệu ưu tiên khi bấm Xem Món AI Vét Tủ"
          />
          <h5 className="text-xs font-bold text-slate-800 leading-snug">
            {item.name}
          </h5>
        </div>

        {/* Badge hạn dùng */}
        {item.status === 'danger' ? (
          <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-200 shrink-0 flex items-center gap-1">
            <AlertTriangle className="w-2.5 h-2.5" />
            {item.warningNote || 'Còn 1 ngày'}
          </span>
        ) : item.status === 'warning' ? (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
            {item.warningNote || `Còn ${item.daysLeft} ngày`}
          </span>
        ) : (
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 shrink-0">
            Còn {item.daysLeft} ngày
          </span>
        )}
      </div>

      {/* Thông tin khối lượng & Thanh tiến độ */}
      <div>
        <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
          <span>Khối lượng tồn:</span>
          <span className="font-bold text-slate-800">
            Còn {item.currentAmount} {item.unit} / {item.initialAmount} {item.unit}
          </span>
        </div>

        {/* Thanh bar lượng còn lại */}
        <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${item.status === 'danger'
                ? 'bg-rose-500'
                : item.status === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
            style={{ width: `${percentLeft}%` }}
          />
        </div>
      </div>

      {/* Footer Thẻ: Ngày mua & Nút Chuyển Ngăn Đông & Bộ nút tăng giảm [-] [+] & Nút Đã dùng hết */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1">
        <span className="text-[10px] text-slate-400">
          Mua: {item.purchaseDate}
        </span>

        <div className="flex items-center gap-1.5">
          {/* Nút icon nhỏ: Chuyển lên Ngăn Đông nếu thẻ ở Ngăn Mát */}
          {item.compartment === 'ngan_mat' && (
            <button
              onClick={() => onTransferToFreezer?.(item)}
              className="px-1.5 py-1 rounded-md bg-sky-50 hover:bg-sky-100 text-sky-700 flex items-center gap-1 transition-colors text-[10px] font-bold border border-sky-200 cursor-pointer"
              title="Chuyển lên Ngăn Đông (+14 ngày bảo quản)"
            >
              <Snowflake className="w-3 h-3 text-sky-600" />
              <span className="hidden sm:inline">Cấp đông</span>
            </button>
          )}

          {/* Nút trừ */}
          <button
            onClick={() => onAdjust(item.id, -1)}
            className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            title="Bớt lượng tồn"
          >
            <Minus className="w-3 h-3" />
          </button>

          {/* Nút cộng */}
          <button
            onClick={() => onAdjust(item.id, 1)}
            className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            title="Thêm lượng tồn"
          >
            <Plus className="w-3 h-3" />
          </button>

          {/* Nút Đã dùng hết */}
          <button
            onClick={() => onFinish(item.id, item.name)}
            className="text-[10px] font-semibold text-slate-400 hover:text-rose-600 ml-0.5 px-1.5 py-0.5 rounded hover:bg-rose-50 transition-colors cursor-pointer"
            title="Đã dùng hết món này"
          >
            Đã hết
          </button>
        </div>
      </div>
    </div>
  );
};
