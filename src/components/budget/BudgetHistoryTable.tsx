import React, { useState, useEffect } from 'react';
import { StandardDataTable, ColumnDef } from '../common/StandardDataTable';
import { 
  Wallet, 
  Store, 
  Receipt, 
  Calendar, 
  ArrowUpRight, 
  TrendingDown, 
  CheckCircle2, 
  Plus, 
  Camera, 
  Sparkles, 
  Coins, 
  Layers,
  Edit3,
  Eye,
  X,
  Refrigerator,
  ShoppingBag
} from 'lucide-react';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import { budgetService } from '../../services/budgetService';
import { ReceiptScannerModal } from '../scanner/ReceiptScannerModal';
import { ManualExpenseModal } from './ManualExpenseModal';

interface PurchasedDetailItem {
  cleanName: string;
  rawName?: string;
  subCategory?: string;
  compartment?: 'CoolChiller' | 'Freezer' | 'DryPantry' | string;
  quantity?: number;
  unit?: string;
  price?: number;
}

interface ParsedTransactionDetails {
  receiptCode?: string | null;
  foodTotalAmount?: number;
  householdTotalAmount?: number;
  foodCount?: number;
  householdCount?: number;
  foodItems: PurchasedDetailItem[];
  householdItems: PurchasedDetailItem[];
}

interface TransactionRow {
  id: string;
  code: string;
  name: string; // Tên đợt đi chợ / nội dung
  storeName: string;
  category: string;
  cost: number; // Tiền chi
  receiptStatus: 'Đã quét OCR' | 'Nhập tay';
  dateStr: string;
  detailsJson?: string | null;
}

function parseTransactionDetails(row: TransactionRow): ParsedTransactionDetails {
  let raw: any = {};
  if (row.detailsJson) {
    try {
      raw = JSON.parse(row.detailsJson);
    } catch {}
  }

  let foodItems: PurchasedDetailItem[] = Array.isArray(raw.foodItems) ? raw.foodItems : [];
  const householdItems: PurchasedDetailItem[] = Array.isArray(raw.householdItems) ? raw.householdItems : [];

  // Dự phòng cho các giao dịch cũ chỉ lưu chuỗi tóm tắt "Món A + Món B + ..."
  if (foodItems.length === 0 && householdItems.length === 0 && row.name) {
    const summaryPart = row.name.replace(/\s*•\s*.*$/, '').replace(/^Hoàn tất lịch đi chợ:\s*/i, '').trim();
    const parts = summaryPart
      .split(/\s*\+\s*/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !/^\d+\s*món khác$/i.test(s));
    if (parts.length > 0) {
      foodItems = parts.map((p) => ({ cleanName: p }));
    }
  }

  return {
    receiptCode: raw.receiptCode || null,
    foodTotalAmount: typeof raw.foodTotalAmount === 'number' ? raw.foodTotalAmount : undefined,
    householdTotalAmount: typeof raw.householdTotalAmount === 'number' ? raw.householdTotalAmount : undefined,
    foodCount: typeof raw.foodCount === 'number' ? raw.foodCount : foodItems.length,
    householdCount: typeof raw.householdCount === 'number' ? raw.householdCount : householdItems.length,
    foodItems,
    householdItems,
  };
}

function getCompartmentBadge(compartment?: string) {
  if (compartment === 'Freezer') {
    return { label: 'Ngăn Đông', cls: 'bg-sky-50 text-sky-700 border-sky-200' };
  }
  if (compartment === 'DryPantry') {
    return { label: 'Tủ Đồ Khô', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
  }
  return { label: 'Ngăn Mát', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
}

export const BudgetHistoryTable: React.FC = () => {
  const { budget, formatVND, currentUser } = useApp();
  const txStorageKey = getUserStorageKey(currentUser?.userId, 'expense_transactions');

  const [transactions, setTransactions] = useState<TransactionRow[]>(() => {
    try {
      const saved = localStorage.getItem(txStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [];
  });
  const [isLiveDb, setIsLiveDb] = useState<boolean>(false);

  // Trạng thái mở Modal
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<TransactionRow | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Tải dữ liệu giao dịch từ Database SQL Server theo JWT Bearer Token (Bảng Budget_Transactions)
  const loadFromDb = async () => {
    try {
      const res = await budgetService.getTransactions();
      if (res && res.success && res.data && res.data.length > 0) {
        const mapped: TransactionRow[] = res.data.map((item) => {
          const isOcr = item.Category?.includes('OCR') || 
                        item.Category?.includes('Quét') || 
                        item.Notes?.includes('Quét');
          return {
            id: String(item.TransactionId),
            code: `TX${1000 + item.TransactionId}`,
            name: item.Notes || `Hóa đơn đi chợ #${item.TransactionId}`,
            storeName: item.StoreName,
            category: item.Category || 'Đi chợ',
            cost: Number(item.AmountVND),
            receiptStatus: isOcr ? 'Đã quét OCR' : 'Nhập tay',
            dateStr: item.TransactionDate
              ? new Date(item.TransactionDate).toLocaleDateString('vi-VN')
              : 'Hôm nay',
            detailsJson: item.OcrDetectedDetails || null,
          };
        });
        setTransactions(mapped);
        try {
          localStorage.setItem(txStorageKey, JSON.stringify(mapped));
        } catch {}
        setIsLiveDb(true);
      } else {
        try {
          const saved = localStorage.getItem(txStorageKey);
          if (saved) {
            setTransactions(JSON.parse(saved));
          } else if (currentUser?.userId !== 1) {
            setTransactions([]);
          }
        } catch {
          if (currentUser?.userId !== 1) setTransactions([]);
        }
        setIsLiveDb(true);
      }
    } catch (e) {
      console.warn('Chưa kết nối Backend Budget, dùng dữ liệu đã lưu:', e);
      try {
        const saved = localStorage.getItem(txStorageKey);
        if (saved) setTransactions(JSON.parse(saved));
        else if (currentUser?.userId !== 1) setTransactions([]);
      } catch {
        if (currentUser?.userId !== 1) setTransactions([]);
      }
    }
  };

  useEffect(() => {
    loadFromDb();

    // Lắng nghe sự kiện đồng bộ hóa đơn thành công để reload ngay lập tức
    window.addEventListener('smartmeal_receipt_synced', loadFromDb);
    return () => window.removeEventListener('smartmeal_receipt_synced', loadFromDb);
  }, [currentUser?.userId]);

  // Xử lý khi nhập tay khoản chi thành công
  const handleManualSuccess = (newTx: TransactionRow) => {
    setTransactions((prev) => {
      const updated = [newTx, ...prev];
      try {
        localStorage.setItem(txStorageKey, JSON.stringify(updated));
      } catch {}
      return updated;
    });
    showToast(`🎉 Đã ghi nhận khoản chi nhập tay "${newTx.name}" (-${formatVND(newTx.cost)})!`);
  };

  // Xử lý khi quét hóa đơn thành công
  const handleScanSuccess = () => {
    showToast('🎉 Đã quét hóa đơn AI và ghi nhận vào sổ chi tiêu thành công!');
    loadFromDb();
  };

  // Tính toán ngân sách tháng
  const monthlyTotal = budget.totalBudgetMonth || 4500000;
  const monthlySpent = budget.spentMonth || 0;
  const monthlyRemaining = Math.max(0, monthlyTotal - monthlySpent);
  const spentPercent = Math.min(100, Math.round((monthlySpent / monthlyTotal) * 100));

  const columns: ColumnDef<TransactionRow>[] = [
    {
      key: 'name',
      header: 'Khoản Chi / Nội Dung Đi Chợ',
      sortable: true,
      render: (row) => {
        // Chỉ hiển thị tên món sạch sẽ, bỏ các hậu tố và chữ (nhập tay)
        const cleanName = (row.name || 'Khoản chi').replace(/\s*•\s*.*$/, '').replace(/\s*\(Nhập tay\)/gi, '').trim();

        return (
          <div className="font-bold text-slate-800 text-xs">{cleanName}</div>
        );
      },
    },
    {
      key: 'storeName',
      header: 'Nơi Mua Sắm',
      sortable: true,
      render: (row) => {
        let displayStore = (row.storeName || '').trim();
        if (!displayStore || displayStore === 'Chợ truyền thống') {
          const match = (row.name || '').match(/\s*•\s*(.*)$/);
          if (match && match[1]) {
            displayStore = match[1].trim();
          }
        }
        displayStore = displayStore || 'Chợ Dân Sinh';

        return (
          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 inline-flex items-center gap-1">
            <Store className="w-3 h-3 text-slate-400" />
            {displayStore}
          </span>
        );
      },
    },
    {
      key: 'cost',
      header: 'Số Tiền Chi (VNĐ)',
      sortable: true,
      render: (row) => (
        <span className="font-black text-xs text-rose-700">
          -{formatVND(row.cost)}
        </span>
      ),
    },
    {
      key: 'receiptStatus',
      header: 'Phương Thức Nhập',
      sortable: true,
      render: (row) => (
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 w-fit ${
          row.receiptStatus === 'Đã quét OCR' 
            ? 'bg-indigo-100 text-indigo-700 border border-indigo-200' 
            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
        }`}>
          {row.receiptStatus === 'Đã quét OCR' ? (
            <Camera className="w-2.5 h-2.5 text-indigo-600" />
          ) : (
            <Edit3 className="w-2.5 h-2.5 text-emerald-600" />
          )}
          {row.receiptStatus}
        </span>
      ),
    },
    {
      key: 'dateStr',
      header: 'Ngày Ghi Nhận',
      sortable: true,
      align: 'right',
    },
    {
      key: 'actions',
      header: 'Chi Tiết',
      sortable: false,
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={() => setSelectedTx(row)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 text-xs font-bold transition-colors cursor-pointer"
          title="Xem chi tiết các món đã mua"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Chi tiết</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      
      {/* Toast thông báo tương tác */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-slate-700 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* ===================== THANH CÔNG CỤ TRÊN CÙNG (ACTION BAR & BUDGET OVERVIEW) ===================== */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        
        {/* Cụm 1: Chỉ số tổng quan ngân sách đi chợ tháng */}
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center font-bold shadow-2xs">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800">
                  {formatVND(monthlySpent)} / {formatVND(monthlyTotal)}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  spentPercent > 90
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}>
                  Đã tiêu {spentPercent}%
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Còn lại: <strong className="text-emerald-700 font-bold">{formatVND(monthlyRemaining)}</strong> trong hạn mức tháng
              </p>
            </div>
          </div>

          {/* Thanh đo ngân sách visual */}
          <div className="hidden sm:block w-36">
            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-500 rounded-full ${
                  spentPercent > 90 ? 'bg-rose-500' : spentPercent > 75 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${spentPercent}%` }}
              />
            </div>
            <span className="text-[9px] text-slate-400 block mt-1 text-right font-medium">Hạn mức tháng</span>
          </div>
        </div>

        {/* Cụm 2: Hai nút hành động: QUÉT HÓA ĐƠN AI & NHẬP TAY KHOẢN CHI */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Nút 1: Quét Hóa Đơn (AI OCR) */}
          <button
            type="button"
            onClick={() => setIsScanModalOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-bold text-xs shadow-md shadow-indigo-500/20 hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            title="Quét hóa đơn siêu thị (WinMart, Bách Hóa Xanh, Co.opmart...) bằng AI"
          >
            <Camera className="w-4 h-4 text-indigo-100" />
            <span>Quét Hóa Đơn (AI OCR)</span>
            <Sparkles className="w-3.5 h-3.5 text-indigo-200 animate-pulse" />
          </button>

          {/* Nút 2: Nhập Tay Khoản Chi (Dành cho chợ dân sinh, quán ăn không có hóa đơn) */}
          <button
            type="button"
            onClick={() => setIsManualModalOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-500/20 hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            title="Ghi chép thủ công khi đi chợ cóc, chợ dân sinh không có hóa đơn in"
          >
            <Plus className="w-4 h-4 text-emerald-100" />
            <span>+ Nhập Tay Khoản Chi</span>
          </button>
        </div>

      </div>

      {/* ===================== BẢNG LỊCH SỬ CHI TIÊU ĐI CHỢ HOẶC TRẠNG THÁI TRỐNG ===================== */}
      {transactions.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 sm:p-14 border border-dashed border-slate-300 text-center max-w-2xl mx-auto shadow-xs my-6 animate-in fade-in duration-300">
          <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shadow-sm mb-5">
            <Wallet className="w-10 h-10" />
          </div>
          <h3 className="text-xl font-bold text-slate-800 mb-2">Chưa có giao dịch chi tiêu nào</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed mb-6">
            Bắt đầu ghi nhận các khoản chi đi chợ hoặc quét hóa đơn siêu thị (WinMart, Bách Hóa Xanh...) để AI tự động kiểm kê và theo dõi ngân sách cho bạn.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => setIsManualModalOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>+ Ghi nhận chi tiêu đầu tiên</span>
            </button>
            <button
              onClick={() => setIsScanModalOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white text-xs font-bold shadow-md shadow-indigo-500/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Camera className="w-4 h-4" />
              <span>Quét hóa đơn AI (OCR)</span>
            </button>
          </div>
        </div>
      ) : (
        <StandardDataTable
          title="Sổ Lịch Sử Chi Tiêu Đi Chợ Tháng 11/2026"
          subtitle="Tuân thủ nghiêm ngặt 4 cụm điều khiển: Tìm kiếm • Bộ lọc • Sắp xếp • Phân trang [10, 20, 50, Tất cả]"
          columns={columns}
          data={transactions}
          searchPlaceholder="Tìm theo tên hóa đơn, nguyên liệu, siêu thị (Bách Hóa Xanh, Chợ, WinMart)..."
          enableDietFilter={false}
          enableStoreFilter={true}
          enablePriceRangeFilter={true}
          enableAllergenToggle={false}
          defaultSortKey="cost"
          defaultSortOrder="DESC"
          defaultPageSize="10"
        />
      )}

      {/* MODAL 1: QUÉT HÓA ĐƠN BẰNG AI OCR */}
      <ReceiptScannerModal
        isOpen={isScanModalOpen}
        onClose={() => setIsScanModalOpen(false)}
        onSuccessSync={handleScanSuccess}
      />

      {/* MODAL 2: NHẬP TAY KHOẢN CHI TIÊU ĐI CHỢ */}
      <ManualExpenseModal
        isOpen={isManualModalOpen}
        onClose={() => setIsManualModalOpen(false)}
        onSuccess={handleManualSuccess}
      />

      {/* MODAL 3: XEM CHI TIẾT ĐỒ ĐÃ MUA TRONG GIAO DỊCH */}
      {selectedTx && (() => {
        const parsed = parseTransactionDetails(selectedTx);
        const cleanTitle = (selectedTx.name || 'Chi tiết giao dịch')
          .replace(/\s*•\s*.*$/, '')
          .replace(/\s*\(Nhập tay\)/gi, '')
          .trim();
        const displayStore =
          (selectedTx.storeName || '').trim() ||
          selectedTx.name?.match(/\s*•\s*(.*)$/)?.[1]?.trim() ||
          'Chợ Dân Sinh';

        return (
          <div
            onClick={() => setSelectedTx(null)}
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full max-h-[88vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
            >
              {/* Header */}
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                      Chi Tiết Đồ Đã Mua
                    </h3>
                    <p className="text-xs text-slate-500 truncate">
                      {displayStore} • {selectedTx.dateStr}
                      {parsed.receiptCode ? ` • Mã HĐ: ${parsed.receiptCode}` : ''}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 overflow-y-auto space-y-5 text-xs">
                {/* Tóm tắt hóa đơn */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3 flex-wrap">
                  <div className="space-y-1 min-w-0">
                    <p className="font-extrabold text-slate-900 text-sm">{cleanTitle}</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold text-[11px]">
                        <Store className="w-3 h-3 text-emerald-600" />
                        {displayStore}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border ${
                          selectedTx.receiptStatus === 'Đã quét OCR'
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {selectedTx.receiptStatus}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-[11px] text-slate-500 block">Tổng thanh toán</span>
                    <span className="text-lg font-black text-rose-600">
                      -{formatVND(selectedTx.cost)}
                    </span>
                  </div>
                </div>

                {/* Danh sách Thực phẩm đã mua */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Refrigerator className="w-4 h-4 text-emerald-600" />
                      <span>Thực phẩm đi chợ ({parsed.foodItems.length} món)</span>
                    </h4>
                    {parsed.foodTotalAmount !== undefined && parsed.foodTotalAmount > 0 && (
                      <span className="font-bold text-emerald-700">
                        {formatVND(parsed.foodTotalAmount)}
                      </span>
                    )}
                  </div>

                  {parsed.foodItems.length > 0 ? (
                    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 overflow-hidden bg-white">
                      {parsed.foodItems.map((item, idx) => {
                        const badge = getCompartmentBadge(item.compartment);
                        return (
                          <div
                            key={idx}
                            className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="font-bold text-slate-800 text-xs sm:text-sm truncate">
                                {item.cleanName}
                              </p>
                              <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500">
                                {item.quantity ? (
                                  <span className="font-semibold text-slate-600">
                                    SL: {item.quantity} {item.unit || ''}
                                  </span>
                                ) : null}
                                {item.compartment && (
                                  <span
                                    className={`px-2 py-0.2 rounded-md border text-[10px] font-bold ${badge.cls}`}
                                  >
                                    {badge.label}
                                  </span>
                                )}
                              </div>
                            </div>

                            {item.price && item.price > 0 ? (
                              <span className="font-extrabold text-slate-900 shrink-0">
                                {formatVND(item.price)}
                              </span>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-slate-400 italic py-2">
                      Không có danh sách thực phẩm chi tiết cho khoản chi này.
                    </p>
                  )}
                </div>

                {/* Danh sách Đồ gia dụng / tiêu dùng (nếu có) */}
                {(parsed.householdItems.length > 0 || (parsed.householdCount ?? 0) > 0) && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <ShoppingBag className="w-4 h-4 text-amber-600" />
                        <span>
                          Đồ gia dụng &amp; tiêu dùng ({parsed.householdItems.length || parsed.householdCount} món)
                        </span>
                      </h4>
                      {parsed.householdTotalAmount !== undefined && parsed.householdTotalAmount > 0 && (
                        <span className="font-bold text-amber-700">
                          {formatVND(parsed.householdTotalAmount)}
                        </span>
                      )}
                    </div>

                    {parsed.householdItems.length > 0 ? (
                      <div className="divide-y divide-slate-100 rounded-2xl border border-amber-200/70 overflow-hidden bg-amber-50/20">
                        {parsed.householdItems.map((item, idx) => (
                          <div
                            key={idx}
                            className="px-4 py-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-slate-800 text-xs sm:text-sm truncate">
                                {item.cleanName}
                              </p>
                              {item.quantity ? (
                                <p className="text-[11px] text-slate-500">
                                  SL: {item.quantity} {item.unit || 'cái'} • Không cất tủ lạnh
                                </p>
                              ) : null}
                            </div>
                            {item.price && item.price > 0 ? (
                              <span className="font-extrabold text-amber-800 shrink-0">
                                {formatVND(item.price)}
                              </span>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="px-4 py-3 rounded-2xl border border-amber-200/70 bg-amber-50/30 flex items-center justify-between text-slate-600">
                        <span>
                          {parsed.householdCount} mặt hàng tiêu dùng / gia dụng đã lọc riêng khỏi Tủ lạnh
                        </span>
                        {parsed.householdTotalAmount ? (
                          <span className="font-bold text-amber-800">
                            {formatVND(parsed.householdTotalAmount)}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
};
