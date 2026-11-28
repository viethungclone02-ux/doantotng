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
  Edit3
} from 'lucide-react';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import { budgetService } from '../../services/budgetService';
import { ReceiptScannerModal } from '../scanner/ReceiptScannerModal';
import { ManualExpenseModal } from './ManualExpenseModal';

interface TransactionRow {
  id: string;
  code: string;
  name: string; // Tên đợt đi chợ / nội dung
  storeName: string;
  category: string;
  cost: number; // Tiền chi
  receiptStatus: 'Đã quét OCR' | 'Nhập tay';
  dateStr: string;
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

      {isLiveDb && (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold w-fit">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>Dữ liệu thực tế từ Database SQL Server: Bảng <strong>Budget_Transactions</strong></span>
        </div>
      )}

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

    </div>
  );
};
