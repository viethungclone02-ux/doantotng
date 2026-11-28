import React, { useState, useMemo } from 'react';
import { 
  Search, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  ChevronLeft, 
  ChevronRight, 
  Filter, 
  X,
  ShieldAlert, 
  ShieldCheck, 
  SlidersHorizontal,
  ChevronDown,
  Heart,
  CheckSquare,
  Square,
  Clock,
  Utensils,
  Sparkles,
  RotateCcw
} from 'lucide-react';

export type PageSizeOption = '8' | '10' | '15' | '20' | '50' | 'All';

export interface ColumnDef<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  render?: (row: T) => React.ReactNode;
}

export interface CustomFilterDef {
  key: string;
  label: string;
  options: { label: string; value: string }[];
}

export interface StandardDataTableProps<T> {
  title?: string;
  subtitle?: string;
  columns: ColumnDef<T>[];
  data: T[];
  customFilters?: CustomFilterDef[];
  searchPlaceholder?: string;
  
  // Hỗ trợ bộ lọc mặc định chuyên sâu
  enableDietFilter?: boolean;        // Lọc Chay / Mặn
  enableStoreFilter?: boolean;       // Lọc Địa điểm bán (Bách Hóa Xanh, WinMart, Chợ)
  enableCuisineFilter?: boolean;     // Lọc Nền Ẩm Thực Toàn Thế Giới (Việt Nam, Nhật, Hàn, Ý, Mỹ...)
  enableMealTypeFilter?: boolean;    // Lọc Bữa Sáng / Trưa / Tối
  enableCookingTimeFilter?: boolean; // Lọc Thời gian nấu (<15p, 15-30p, >30p)
  enablePriceRangeFilter?: boolean;  // Lọc khoảng giá
  enableAllergenToggle?: boolean;    // Nút gạt "Ẩn món chứa chất dị ứng của tôi"
  userAllergens?: string[];          // Danh sách dị ứng của user (VD: ['Tôm', 'Đậu phộng'])

  // Hỗ trợ Món Yêu Thích (Favorites)
  enableFavorites?: boolean;
  favoriteIds?: string[];
  onToggleFavorite?: (id: string, row: T) => void;

  // Hỗ trợ Chọn dòng (Select) & Thao tác hàng loạt (Bulk Actions)
  enableSelection?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  renderBulkActions?: (selectedIds: string[], selectedRows: T[]) => React.ReactNode;

  defaultSortKey?: string;
  defaultSortOrder?: 'ASC' | 'DESC';
  defaultPageSize?: PageSizeOption;
}

// Hàm kiểm tra trùng chất gây dị ứng thông minh chuẩn Việt Nam
function checkRowAllergenConflict(row: any, userAllergens: string[]): boolean {
  if (!userAllergens || userAllergens.length === 0) return false;
  const allergenTokens = userAllergens.flatMap((a) => {
    const lower = a.toLowerCase();
    const tokens: string[] = [];
    if (lower.includes('tôm') || lower.includes('cua') || lower.includes('hải sản') || lower.includes('sò') || lower.includes('shell')) {
      tokens.push('tôm', 'cua', 'hải sản', 'sò', 'mực', 'nghêu');
    }
    if (lower.includes('đậu phộng') || lower.includes('lạc') || lower.includes('peanut')) {
      tokens.push('đậu phộng', 'lạc', 'peanut');
    }
    if (lower.includes('sữa') || lower.includes('dairy') || lower.includes('lactose')) {
      tokens.push('sữa', 'bơ', 'phô mai', 'cheese');
    }
    if (lower.includes('trứng') || lower.includes('egg')) {
      tokens.push('trứng');
    }
    if (lower.includes('gluten') || lower.includes('bột mì') || lower.includes('wheat')) {
      tokens.push('gluten', 'bột mì', 'mì ý');
    }
    if (lower.includes('đậu nành') || lower.includes('soy')) {
      tokens.push('đậu nành', 'nành', 'đậu hũ non');
    }
    if (lower.includes('thịt bò') || lower.includes('bò') || lower.includes('beef')) {
      tokens.push('thịt bò', 'bắp bò');
    }
    return tokens.length > 0 ? tokens : [lower];
  });

  const warnText = String(row.allergenWarning || row.allergenNote || '').toLowerCase();
  const nameText = String(row.name || '').toLowerCase();
  const ingText = Array.isArray(row.ingredients)
    ? row.ingredients.map((i: any) => i.name || '').join(' ').toLowerCase()
    : '';

  return allergenTokens.some((token) =>
    warnText.includes(token) || ingText.includes(token) || nameText.includes(token)
  );
}

export function StandardDataTable<T extends Record<string, any>>({
  title,
  subtitle,
  columns,
  data,
  customFilters = [],
  searchPlaceholder = 'Tìm kiếm tên món ăn, nguyên liệu, nơi bán...',
  enableDietFilter = true,
  enableStoreFilter = true,
  enableCuisineFilter = false,
  enableMealTypeFilter = false,
  enableCookingTimeFilter = false,
  enablePriceRangeFilter = true,
  enableAllergenToggle = true,
  userAllergens = ['Tôm', 'Đậu phộng'],
  enableFavorites = false,
  favoriteIds = [],
  onToggleFavorite,
  enableSelection = false,
  selectedIds,
  onSelectionChange,
  renderBulkActions,
  defaultSortKey = 'cost',
  defaultSortOrder = 'ASC',
  defaultPageSize = '10',
}: StandardDataTableProps<T>) {
  
  // 1. Ô TÌM KIẾM (SEARCH INPUT)
  const [searchKeyword, setSearchKeyword] = useState<string>('');

  // 2. BỘ LỌC ĐA TIÊU CHÍ (FILTER DROPDOWNS & ALLERGEN TOGGLE)
  const [dietFilter, setDietFilter] = useState<'all' | 'veg' | 'non_veg'>('all');
  const [storeFilter, setStoreFilter] = useState<string>('all');
  const [cuisineFilter, setCuisineFilter] = useState<string>('all');
  const [mealTypeFilter, setMealTypeFilter] = useState<string>('all');
  const [cookingTimeFilter, setCookingTimeFilter] = useState<string>('all');
  const [priceRangeFilter, setPriceRangeFilter] = useState<string>('all');

  // Ghi nhớ tùy chọn ẩn món dị ứng và chỉ xem món yêu thích vào LocalStorage
  const [hideAllergens, setHideAllergens] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_table_hide_allergens');
      if (saved !== null) return saved === 'true';
    } catch {}
    return false;
  });

  const [onlyFavorites, setOnlyFavorites] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_table_only_favorites');
      if (saved !== null) return saved === 'true';
    } catch {}
    return false;
  });

  // Tự động lưu lựa chọn khi người dùng bấm bật/tắt
  React.useEffect(() => {
    try {
      localStorage.setItem('smartmeal_table_hide_allergens', String(hideAllergens));
    } catch {}
  }, [hideAllergens]);

  React.useEffect(() => {
    try {
      localStorage.setItem('smartmeal_table_only_favorites', String(onlyFavorites));
    } catch {}
  }, [onlyFavorites]);

  const [customFilterValues, setCustomFilterValues] = useState<Record<string, string>>({});

  // 3. SẮP XẾP (SORT SELECT & COLUMN HEADER SORT)
  const [sortKey, setSortKey] = useState<string | undefined>(defaultSortKey);
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>(defaultSortOrder);

  // 4. CHỌN DÒNG (SELECTION)
  const [internalSelectedIds, setInternalSelectedIds] = useState<string[]>([]);
  const activeSelectedIds = selectedIds ?? internalSelectedIds;

  const handleUpdateSelection = (newIds: string[]) => {
    if (onSelectionChange) {
      onSelectionChange(newIds);
    } else {
      setInternalSelectedIds(newIds);
    }
  };

  const toggleSelectRow = (id: string) => {
    const exists = activeSelectedIds.includes(id);
    const updated = exists
      ? activeSelectedIds.filter((item) => item !== id)
      : [...activeSelectedIds, id];
    handleUpdateSelection(updated);
  };

  // 5. THANH PHÂN TRANG (PAGINATION FOOTER) - Ghi nhớ số lượng hiển thị mỗi trang
  const [pageSize, setPageSize] = useState<PageSizeOption>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_table_page_size');
      if (saved && ['8', '10', '15', '20', '50', 'All'].includes(saved)) {
        return saved as PageSizeOption;
      }
    } catch {}
    return defaultPageSize;
  });

  React.useEffect(() => {
    try {
      localStorage.setItem('smartmeal_table_page_size', String(pageSize));
    } catch {}
  }, [pageSize]);

  const [currentPage, setCurrentPage] = useState<number>(1);

  // Click vào tiêu đề cột để đảo chiều sort
  const handleColumnSort = (key: string) => {
    if (sortKey === key) {
      setSortOrder(sortOrder === 'ASC' ? 'DESC' : 'ASC');
    } else {
      setSortKey(key);
      setSortOrder('ASC');
    }
  };

  // Thay đổi tiêu chí sort qua Dropdown Sort Select
  const handleQuickSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === 'price_asc') { setSortKey('cost'); setSortOrder('ASC'); }
    else if (val === 'price_desc') { setSortKey('cost'); setSortOrder('DESC'); }
    else if (val === 'protein_desc') { setSortKey('protein'); setSortOrder('DESC'); }
    else if (val === 'protein_asc') { setSortKey('protein'); setSortOrder('ASC'); }
    else if (val === 'calories_asc') { setSortKey('calories'); setSortOrder('ASC'); }
    else if (val === 'calories_desc') { setSortKey('calories'); setSortOrder('DESC'); }
    else if (val === 'time_asc') { setSortKey('cookingTimeMinutes'); setSortOrder('ASC'); }
    else if (val === 'time_desc') { setSortKey('cookingTimeMinutes'); setSortOrder('DESC'); }
    else if (val === 'name_asc') { setSortKey('name'); setSortOrder('ASC'); }
    else if (val === 'name_desc') { setSortKey('name'); setSortOrder('DESC'); }
    else if (val === 'fav_first') { setSortKey('fav_first'); setSortOrder('DESC'); }
  };

  // Đếm số món bị dị ứng trên toàn bộ data gốc
  const allergenConflictTotalCount = useMemo(() => {
    return data.filter((row) => checkRowAllergenConflict(row, userAllergens)).length;
  }, [data, userAllergens]);

  // Logic lọc và sắp xếp dữ liệu
  const processedData = useMemo(() => {
    let result = [...data];

    // 1. Tìm kiếm theo tên món, nguyên liệu, nơi mua
    if (searchKeyword.trim()) {
      const q = searchKeyword.toLowerCase().trim();
      result = result.filter((row) =>
        Object.values(row).some(
          (val) => val != null && String(val).toLowerCase().includes(q)
        )
      );
    }

    // 2. Lọc Chế độ ăn (Tất cả / Món Chay / Món Mặn)
    if (dietFilter === 'veg') {
      result = result.filter((row) => row.isVegetarian === true);
    } else if (dietFilter === 'non_veg') {
      result = result.filter((row) => row.isVegetarian === false);
    }

    // 3. Lọc Địa điểm bán (Bách Hóa Xanh, WinMart, Chợ Dân Sinh)
    if (storeFilter !== 'all') {
      result = result.filter((row) => {
        const storeField = row.bestStore || row.storeName || row.store || '';
        return String(storeField).toLowerCase().includes(storeFilter.toLowerCase());
      });
    }

    // 4. Lọc Nền Ẩm Thực Toàn Thế Giới
    if (enableCuisineFilter && cuisineFilter !== 'all') {
      result = result.filter((row) => {
        const c = String(row.cuisine || row.cuisineLabel || '').toLowerCase();
        return c.includes(cuisineFilter.toLowerCase());
      });
    }

    // 5. Lọc Bữa ăn (Sáng / Trưa / Tối)
    if (enableMealTypeFilter && mealTypeFilter !== 'all') {
      result = result.filter((row) => {
        const m = String(row.mealType || row.mealSession || '').toLowerCase();
        return m.includes(mealTypeFilter.toLowerCase());
      });
    }

    // 6. Lọc Thời gian nấu (<15p, 15-30p, >30p)
    if (enableCookingTimeFilter && cookingTimeFilter !== 'all') {
      result = result.filter((row) => {
        const time = Number(row.cookingTimeMinutes || row.cookTime || 20);
        if (cookingTimeFilter === 'quick') return time <= 15;
        if (cookingTimeFilter === 'standard') return time > 15 && time <= 30;
        if (cookingTimeFilter === 'elaborate') return time > 30;
        return true;
      });
    }

    // 7. Lọc Khoảng giá
    if (priceRangeFilter === 'under_30k') {
      result = result.filter((row) => (row.cost || row.price || 0) < 30000);
    } else if (priceRangeFilter === '30k_50k') {
      result = result.filter((row) => {
        const p = row.cost || row.price || 0;
        return p >= 30000 && p <= 50000;
      });
    } else if (priceRangeFilter === 'above_50k') {
      result = result.filter((row) => (row.cost || row.price || 0) > 50000);
    }

    // 8. Nút gạt: Ẩn món chứa chất dị ứng của tôi
    if (hideAllergens) {
      result = result.filter((row) => !checkRowAllergenConflict(row, userAllergens));
    }

    // 9. Lọc Món Yêu Thích
    if (onlyFavorites) {
      result = result.filter((row) => favoriteIds.includes(String(row.code || row.id)));
    }

    // 10. Lọc Custom filters (nếu có)
    Object.entries(customFilterValues).forEach(([fKey, fVal]) => {
      if (fVal && fVal !== 'all') {
        result = result.filter((row) => String(row[fKey]) === String(fVal));
      }
    });

    // 11. Sắp xếp (Sorting)
    if (sortKey) {
      if (sortKey === 'fav_first') {
        result.sort((a, b) => {
          const favA = favoriteIds.includes(String(a.code || a.id)) ? 1 : 0;
          const favB = favoriteIds.includes(String(b.code || b.id)) ? 1 : 0;
          return favB - favA;
        });
      } else {
        result.sort((a, b) => {
          const valA = a[sortKey];
          const valB = b[sortKey];

          if (valA == null) return 1;
          if (valB == null) return -1;

          if (typeof valA === 'number' && typeof valB === 'number') {
            return sortOrder === 'ASC' ? valA - valB : valB - valA;
          }

          const strA = String(valA).toLowerCase();
          const strB = String(valB).toLowerCase();
          return sortOrder === 'ASC' ? strA.localeCompare(strB) : strB.localeCompare(strA);
        });
      }
    }

    return result;
  }, [
    data, 
    searchKeyword, 
    dietFilter, 
    storeFilter, 
    cuisineFilter,
    mealTypeFilter,
    cookingTimeFilter,
    priceRangeFilter, 
    hideAllergens, 
    onlyFavorites,
    favoriteIds,
    userAllergens, 
    customFilterValues, 
    sortKey, 
    sortOrder
  ]);

  // Phân trang
  const totalRecords = processedData.length;
  const isShowAll = pageSize === 'All';
  const numericPageSize = isShowAll ? totalRecords : Number(pageSize);
  const totalPages = isShowAll ? 1 : Math.max(1, Math.ceil(totalRecords / numericPageSize));

  const startRecord = isShowAll ? 1 : totalRecords > 0 ? (currentPage - 1) * numericPageSize + 1 : 0;
  const endRecord = isShowAll ? totalRecords : Math.min(currentPage * numericPageSize, totalRecords);

  const pagedData = useMemo(() => {
    if (isShowAll) return processedData;
    const start = (currentPage - 1) * numericPageSize;
    return processedData.slice(start, start + numericPageSize);
  }, [processedData, currentPage, numericPageSize, isShowAll]);

  // Tạo danh sách các số trang: Trang 1, 2, 3...
  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 4) {
      return [1, 2, 3, 4, 5, '...', totalPages];
    }
    if (currentPage >= totalPages - 3) {
      return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
  }, [totalPages, currentPage]);

  // Quản lý Chọn tất cả trên trang hiện tại
  const currentPageRowIds = useMemo(() => {
    return pagedData.map((row) => String(row.code || row.id));
  }, [pagedData]);

  const isAllCurrentPageSelected = 
    currentPageRowIds.length > 0 && 
    currentPageRowIds.every((id) => activeSelectedIds.includes(id));

  const isSomeCurrentPageSelected =
    currentPageRowIds.some((id) => activeSelectedIds.includes(id)) && !isAllCurrentPageSelected;

  const toggleSelectAllCurrentPage = () => {
    if (isAllCurrentPageSelected) {
      // Bỏ chọn tất cả trang này
      const remaining = activeSelectedIds.filter((id) => !currentPageRowIds.includes(id));
      handleUpdateSelection(remaining);
    } else {
      // Chọn tất cả trang này
      const merged = Array.from(new Set([...activeSelectedIds, ...currentPageRowIds]));
      handleUpdateSelection(merged);
    }
  };

  // Reset bộ lọc
  const handleResetFilters = () => {
    setSearchKeyword('');
    setDietFilter('all');
    setStoreFilter('all');
    setCuisineFilter('all');
    setMealTypeFilter('all');
    setCookingTimeFilter('all');
    setPriceRangeFilter('all');
    setHideAllergens(false);
    setOnlyFavorites(false);
    setCustomFilterValues({});
    setCurrentPage(1);
  };

  const isFilterActive = Boolean(
    searchKeyword || 
    dietFilter !== 'all' || 
    storeFilter !== 'all' || 
    cuisineFilter !== 'all' || 
    mealTypeFilter !== 'all' || 
    cookingTimeFilter !== 'all' || 
    priceRangeFilter !== 'all' || 
    hideAllergens || 
    onlyFavorites
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden space-y-4 p-4 sm:p-5">
      
      {/* Tiêu đề & Thông số tổng quan */}
      {(title || subtitle) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
          <div>
            {title && <h3 className="text-base font-bold text-slate-800">{title}</h3>}
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {enableFavorites && favoriteIds.length > 0 && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1">
                <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                <strong>{favoriteIds.length}</strong> món yêu thích
              </span>
            )}
            <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
              Tổng cộng: <strong className="font-black">{totalRecords} món ăn</strong>
            </span>
          </div>
        </div>
      )}

      {/* ===================== CỤM ĐIỀU KHIỂN (TABLE CONTROL BAR) ===================== */}
      <div className="space-y-3 bg-slate-50/70 p-3 sm:p-3.5 rounded-2xl border border-slate-200/70">
        
        {/* HÀNG 1: Ô TÌM KIẾM + SẮP XẾP NHANH + CÔNG TẮC DỊ ỨNG + LỌC YÊU THÍCH */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          
          {/* 1. Ô TÌM KIẾM (SEARCH INPUT) */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => {
                setSearchKeyword(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={searchPlaceholder}
              className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:outline-none transition-all shadow-2xs font-medium"
            />
            {searchKeyword && (
              <button
                onClick={() => setSearchKeyword('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {/* 2. NÚT LỌC MÓN YÊU THÍCH */}
            {enableFavorites && (
              <button
                type="button"
                onClick={() => {
                  setOnlyFavorites(!onlyFavorites);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all border cursor-pointer ${
                  onlyFavorites
                    ? 'bg-rose-500 border-rose-600 text-white shadow-xs'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
                title="Bật/Tắt hiển thị chỉ các món bạn đã thả tim yêu thích"
              >
                <Heart className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-white text-white' : 'text-rose-500'}`} />
                <span>Món Yêu Thích</span>
                {favoriteIds.length > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                    onlyFavorites ? 'bg-white text-rose-600' : 'bg-rose-100 text-rose-700'
                  }`}>
                    {favoriteIds.length}
                  </span>
                )}
              </button>
            )}

            {/* 3. NÚT GẠT BẬT/TẮT: ẨN MÓN CHỨA CHẤT DỊ ỨNG */}
            {enableAllergenToggle && (
              <button
                type="button"
                onClick={() => {
                  setHideAllergens(!hideAllergens);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all border cursor-pointer ${
                  hideAllergens
                    ? 'bg-rose-50 border-rose-400 text-rose-700 shadow-2xs ring-1 ring-rose-400/30'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
                title="Ẩn hoàn toàn các món ăn có chứa thành phần nằm trong danh mục dị ứng của bạn"
              >
                {hideAllergens ? (
                  <>
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>Đang Ẩn Dị Ứng ({userAllergens.join(', ')})</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Ẩn món chứa Dị Ứng</span>
                    {allergenConflictTotalCount > 0 && (
                      <span className="text-[10px] bg-rose-100 text-rose-700 font-bold px-1.5 rounded-full">
                        {allergenConflictTotalCount}
                      </span>
                    )}
                  </>
                )}
              </button>
            )}

            {/* 4. DROPDOWN SẮP XẾP NHANH (SORT SELECT) */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-semibold shrink-0">Sắp xếp:</span>
              <select
                onChange={handleQuickSortChange}
                value={
                  sortKey === 'cost' && sortOrder === 'ASC' ? 'price_asc' :
                  sortKey === 'cost' && sortOrder === 'DESC' ? 'price_desc' :
                  sortKey === 'protein' && sortOrder === 'DESC' ? 'protein_desc' :
                  sortKey === 'protein' && sortOrder === 'ASC' ? 'protein_asc' :
                  sortKey === 'calories' && sortOrder === 'ASC' ? 'calories_asc' :
                  sortKey === 'calories' && sortOrder === 'DESC' ? 'calories_desc' :
                  sortKey === 'cookingTimeMinutes' && sortOrder === 'ASC' ? 'time_asc' :
                  sortKey === 'cookingTimeMinutes' && sortOrder === 'DESC' ? 'time_desc' :
                  sortKey === 'name' && sortOrder === 'ASC' ? 'name_asc' :
                  sortKey === 'name' && sortOrder === 'DESC' ? 'name_desc' :
                  sortKey === 'fav_first' ? 'fav_first' : 'price_asc'
                }
                className="px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-white text-slate-700 focus:border-emerald-500 focus:outline-none cursor-pointer shadow-2xs"
              >
                <option value="price_asc">Giá tiền: Thấp ➔ Cao</option>
                <option value="price_desc">Giá tiền: Cao ➔ Thấp</option>
                <option value="protein_desc">Đạm (Protein): Cao ➔ Thấp</option>
                <option value="protein_asc">Đạm (Protein): Thấp ➔ Cao</option>
                <option value="calories_asc">Lượng Calo: Thấp ➔ Cao</option>
                <option value="calories_desc">Lượng Calo: Cao ➔ Thấp</option>
                <option value="time_asc">Thời gian: Nhanh nhất</option>
                <option value="time_desc">Thời gian: Lâu nhất</option>
                <option value="name_asc">Tên món: A ➔ Z</option>
                <option value="name_desc">Tên món: Z ➔ A</option>
                {enableFavorites && <option value="fav_first">❤️ Món Yêu Thích lên đầu</option>}
              </select>
            </div>
          </div>

        </div>

        {/* HÀNG 2: CÁC BỘ LỌC ĐA TIÊU CHÍ (FILTER DROPDOWNS & PILLS) */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/60 text-xs">
          <span className="text-slate-500 font-semibold flex items-center gap-1 shrink-0">
            <Filter className="w-3 h-3 text-emerald-600" /> Bộ lọc:
          </span>

          {/* Lọc Bữa ăn: Bữa Sáng / Bữa Trưa / Bữa Tối */}
          {enableMealTypeFilter && (
            <select
              value={mealTypeFilter}
              onChange={(e) => {
                setMealTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              <option value="all">Bữa ăn: Tất cả</option>
              <option value="Breakfast">🍳 Bữa Sáng</option>
              <option value="Lunch">🍱 Bữa Trưa</option>
              <option value="Dinner">🍲 Bữa Tối</option>
            </select>
          )}

          {/* Lọc Chế độ ăn: Tất cả / Món Chay / Món Mặn */}
          {enableDietFilter && (
            <select
              value={dietFilter}
              onChange={(e) => {
                setDietFilter(e.target.value as any);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              <option value="all">Chế độ ăn: Tất cả</option>
              <option value="veg">🌱 Chỉ Món Chay</option>
              <option value="non_veg">🥩 Chỉ Món Mặn</option>
            </select>
          )}

          {/* Lọc Nền Ẩm Thực Toàn Thế Giới */}
          {enableCuisineFilter && (
            <select
              value={cuisineFilter}
              onChange={(e) => {
                setCuisineFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              <option value="all">🌍 Ẩm thực: Toàn thế giới</option>
              <option value="Vietnam">🇻🇳 Ẩm thực Việt Nam</option>
              <option value="Japan">🇯🇵 Ẩm thực Nhật Bản</option>
              <option value="Korea">🇰🇷 Ẩm thực Hàn Quốc</option>
              <option value="Mediterranean">🇮🇹 Ý & Địa Trung Hải</option>
              <option value="Western">🇺🇸 Món Âu - Mỹ</option>
              <option value="Thai">🇹🇭 Món Thái Lan</option>
              <option value="Mexico">🇲🇽 Món Mexico</option>
            </select>
          )}

          {/* Lọc Khoảng giá */}
          {enablePriceRangeFilter && (
            <select
              value={priceRangeFilter}
              onChange={(e) => {
                setPriceRangeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              <option value="all">Khoảng giá: Tất cả mức giá</option>
              <option value="under_30k">Dưới 30.000đ (Tiết kiệm)</option>
              <option value="30k_50k">30.000đ - 50.000đ (Phổ thông)</option>
              <option value="above_50k">Trên 50.000đ (Cao cấp)</option>
            </select>
          )}

          {/* Lọc Thời gian nấu */}
          {enableCookingTimeFilter && (
            <select
              value={cookingTimeFilter}
              onChange={(e) => {
                setCookingTimeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              <option value="all">Thời gian: Tất cả</option>
              <option value="quick">⚡ Dưới 15 phút</option>
              <option value="standard">⏱️ 15 - 30 phút</option>
              <option value="elaborate">🍲 Trên 30 phút</option>
            </select>
          )}

          {/* Lọc Địa điểm bán: Bách Hóa Xanh / WinMart / Chợ */}
          {enableStoreFilter && (
            <select
              value={storeFilter}
              onChange={(e) => {
                setStoreFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              <option value="all">Nơi mua: Tất cả địa điểm</option>
              <option value="Bách Hóa Xanh">🛒 Bách Hóa Xanh</option>
              <option value="WinMart">🏪 WinMart</option>
              <option value="Chợ">🥬 Chợ Dân Sinh</option>
              <option value="Co.opmart">🏬 Co.opmart</option>
            </select>
          )}

          {/* Custom Filters nếu có */}
          {customFilters.map((cf) => (
            <select
              key={cf.key}
              value={customFilterValues[cf.key] || 'all'}
              onChange={(e) => {
                setCustomFilterValues({
                  ...customFilterValues,
                  [cf.key]: e.target.value,
                });
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 text-xs font-medium border border-slate-200 rounded-lg bg-white text-slate-700 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              <option value="all">{cf.label}: Tất cả</option>
              {cf.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ))}

          {/* Nút Xóa lọc nếu đang có tiêu chí kích hoạt */}
          {isFilterActive && (
            <button
              onClick={handleResetFilters}
              className="text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:underline px-2 py-0.5 ml-auto flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Đặt lại bộ lọc
            </button>
          )}

        </div>

      </div>

      {/* ===================== THANH THAO TÁC HÀNG LOẠT (BULK ACTIONS BAR) ===================== */}
      {enableSelection && activeSelectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-emerald-50/90 border border-emerald-200 rounded-2xl animate-in slide-in-from-top-1 duration-150 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center justify-center shadow-2xs">
              {activeSelectedIds.length}
            </span>
            <span className="text-xs font-bold text-emerald-950">
              Đang chọn <strong>{activeSelectedIds.length}</strong> món ăn trên bảng
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {renderBulkActions ? (
              renderBulkActions(
                activeSelectedIds,
                data.filter((r) => activeSelectedIds.includes(String(r.code || r.id)))
              )
            ) : null}

            <button
              onClick={() => handleUpdateSelection([])}
              className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer"
            >
              Bỏ chọn tất cả
            </button>
          </div>
        </div>
      )}

      {/* ===================== BẢNG DỮ LIỆU CHÍNH (DATA TABLE) ===================== */}
      <div className="overflow-x-auto border border-slate-100 rounded-2xl">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
              {/* Cột Checkbox Chọn Hàng Loạt */}
              {enableSelection && (
                <th className="py-3 px-3.5 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={isAllCurrentPageSelected}
                    ref={(input) => {
                      if (input) input.indeterminate = isSomeCurrentPageSelected;
                    }}
                    onChange={toggleSelectAllCurrentPage}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    title="Chọn tất cả món trên trang này"
                  />
                </th>
              )}

              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => col.sortable && handleColumnSort(col.key)}
                  className={`py-3 px-3.5 text-${col.align || 'left'} ${
                    col.sortable ? 'cursor-pointer hover:bg-slate-100 select-none' : ''
                  }`}
                >
                  <div className={`flex items-center gap-1.5 ${col.align === 'right' ? 'justify-end' : col.align === 'center' ? 'justify-center' : ''}`}>
                    <span>{col.header}</span>
                    {col.sortable && (
                      <span className="text-slate-400">
                        {sortKey === col.key ? (
                          sortOrder === 'ASC' ? (
                            <ArrowUp className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                          ) : (
                            <ArrowDown className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3" />
                        )}
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {pagedData.length > 0 ? (
              pagedData.map((row, idx) => {
                const rowId = String(row.code || row.id);
                const isSelected = activeSelectedIds.includes(rowId);
                const hasAllergen = checkRowAllergenConflict(row, userAllergens);

                return (
                  <tr 
                    key={rowId || idx} 
                    className={`transition-colors ${
                      isSelected 
                        ? 'bg-emerald-50/60' 
                        : hasAllergen && !hideAllergens 
                        ? 'bg-rose-50/30 hover:bg-rose-50/50' 
                        : 'hover:bg-slate-50/70'
                    }`}
                  >
                    {/* Checkbox từng dòng */}
                    {enableSelection && (
                      <td className="py-3 px-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectRow(rowId)}
                          className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                      </td>
                    )}

                    {columns.map((col) => (
                      <td 
                        key={col.key} 
                        className={`py-3 px-3.5 text-slate-700 text-${col.align || 'left'}`}
                      >
                        {col.render ? col.render(row) : String(row[col.key] ?? '')}
                      </td>
                    ))}
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={columns.length + (enableSelection ? 1 : 0)} className="py-12 text-center text-slate-400 text-xs">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Utensils className="w-8 h-8 text-slate-300" />
                    <p className="font-semibold text-slate-600">Không tìm thấy món ăn nào</p>
                    <p className="text-slate-400 text-[11px]">Vui lòng thử từ khóa khác hoặc bấm "Đặt lại bộ lọc"</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ===================== 4. THANH PHÂN TRANG Ở CHÂN BẢNG (PAGINATION FOOTER) ===================== */}
      {/* THAY THẾ PHẦN XEM SỐ DÒNG BẰNG TRANG 1, 2, 3... KÈM MŨI TÊN ĐỔI TRANG THEO YÊU CẦU */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-3 border-t border-slate-100 gap-3 text-xs">
        
        {/* Thông tin số trang & dòng đang hiển thị */}
        <div className="text-slate-500 font-medium">
          {totalRecords > 0 ? (
            <span>
              Trang <strong className="text-slate-900 font-bold">{currentPage}</strong> / <strong className="text-slate-900 font-bold">{totalPages}</strong> • Hiển thị <strong className="text-slate-800">{startRecord} - {endRecord}</strong> trên <strong className="text-slate-800">{totalRecords}</strong> món
            </span>
          ) : (
            <span>Không có dữ liệu món ăn</span>
          )}
        </div>

        {/* Cụm điều khiển phân trang: Nút Trước + Số trang 1, 2, 3... + Nút Sau */}
        <div className="flex flex-wrap items-center gap-3">
          
          {/* CÁC NÚT BẤM SỐ TRANG: 1, 2, 3... KÈM MŨI TÊN CHUYỂN TRANG */}
          <div className="flex items-center gap-1.5">
            {/* Nút mũi tên chuyển về Trang Trước */}
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1 || isShowAll}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed font-bold text-xs flex items-center gap-1 transition-all shadow-2xs cursor-pointer active:scale-95"
              title="Về trang trước"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Trước</span>
            </button>

            {/* Danh sách các số trang: 1, 2, 3... */}
            <div className="flex items-center gap-1">
              {pageNumbers.map((page, idx) => {
                if (page === '...') {
                  return (
                    <span key={`dots-${idx}`} className="w-7 h-7 flex items-center justify-center text-slate-400 text-xs font-bold">
                      ...
                    </span>
                  );
                }

                const pageNum = Number(page);
                const isActive = currentPage === pageNum;

                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                      isActive
                        ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/20'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                    title={`Đến trang ${pageNum}`}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>

            {/* Nút mũi tên chuyển sang Trang Sau */}
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages || isShowAll}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed font-bold text-xs flex items-center gap-1 transition-all shadow-2xs cursor-pointer active:scale-95"
              title="Đến trang sau"
            >
              <span className="hidden sm:inline">Sau</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Tùy chọn số lượng món/trang (nhỏ gọn ở góc) */}
          <div className="flex items-center gap-1 text-[11px] text-slate-400 pl-2 border-l border-slate-200">
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(e.target.value as PageSizeOption);
                setCurrentPage(1);
              }}
              className="px-2 py-1 text-xs font-semibold border border-slate-200 rounded-lg bg-white text-slate-600 focus:border-emerald-500 focus:outline-none cursor-pointer"
            >
              <option value="8">8 món / trang</option>
              <option value="10">10 món / trang</option>
              <option value="15">15 món / trang</option>
              <option value="20">20 món / trang</option>
              <option value="All">Xem tất cả</option>
            </select>
          </div>

        </div>

      </div>

    </div>
  );
}