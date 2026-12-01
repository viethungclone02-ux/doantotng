import React, { useState, useEffect } from 'react';
import {
  adminService,
  PriceMatrixItem,
  ReceiptQueueItem,
  OcrDictionaryItem,
} from '../../services/adminService';
import {
  Store,
  Search,
  RefreshCw,
  Edit2,
  Check,
  X,
  Sparkles,
  Eye,
  CheckCircle2,
  Plus,
  Trash2,
  BookOpen,
  XCircle
} from 'lucide-react';

export const StorePricingManagementTable: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'matrix' | 'ocr-queue' | 'ocr-dict'>('matrix');
  const [pricingList, setPricingList] = useState<PriceMatrixItem[]>([]);
  const [receiptQueue, setReceiptQueue] = useState<ReceiptQueueItem[]>([]);
  const [ocrDictionary, setOcrDictionary] = useState<OcrDictionaryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Bộ lọc & Tìm kiếm
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  // Inline Editing
  const [editingCell, setEditingCell] = useState<{
    ingredientId: number;
    storeCode: 'BHX' | 'CHO' | 'WIN';
    currentValue: number;
  } | null>(null);
  const [editPriceInput, setEditPriceInput] = useState<number>(0);
  const [isSavingPrice, setIsSavingPrice] = useState(false);
  const [toastSuccess, setToastSuccess] = useState<string | null>(null);

  // Điều chỉnh giá hàng loạt theo % biến động thị trường (thực tế cho Admin)
  const [bulkStore, setBulkStore] = useState<'ALL' | 'BHX' | 'CHO' | 'WIN'>('ALL');
  const [bulkCategory, setBulkCategory] = useState<string>('ALL');
  const [bulkPercent, setBulkPercent] = useState<number>(5);
  const [isBulkApplying, setIsBulkApplying] = useState(false);

  const handleBulkAdjust = async () => {
    if (!bulkPercent || bulkPercent === 0) {
      alert('Vui lòng nhập % biến động khác 0 (VD: +5 hoặc -5)');
      return;
    }
    const labelStore = bulkStore === 'ALL' ? 'tất cả 3 hệ thống (BHX, Chợ, WinMart)' : bulkStore;
    if (!window.confirm(`Xác nhận điều chỉnh ${bulkPercent > 0 ? '+' : ''}${bulkPercent}% giá cho ${labelStore} (${bulkCategory === 'ALL' ? 'tất cả danh mục' : bulkCategory}) trong SQL Server?`)) {
      return;
    }
    setIsBulkApplying(true);
    try {
      const res = await adminService.bulkAdjustStorePrices({
        storeCode: bulkStore,
        category: bulkCategory,
        percentChange: bulkPercent,
      });
      showToast(res.message || 'Đã điều chỉnh giá hàng loạt thành công!');
      await loadMatrix();
    } catch (err: any) {
      alert(err?.message || 'Lỗi khi điều chỉnh giá hàng loạt');
    } finally {
      setIsBulkApplying(false);
    }
  };

  // Modal xem & duyệt chi tiết hóa đơn OCR
  const [viewingReceipt, setViewingReceipt] = useState<ReceiptQueueItem | null>(null);
  const [syncIngredientId, setSyncIngredientId] = useState<number>(0);
  const [syncStoreCode, setSyncStoreCode] = useState<'BHX' | 'CHO' | 'WIN'>('BHX');
  const [syncNewPrice, setSyncNewPrice] = useState<number>(0);
  const [isReviewing, setIsReviewing] = useState(false);

  // Form thêm quy tắc Từ điển Hóa đơn OCR
  const [dictForm, setDictForm] = useState({
    rawKeyword: '',
    cleanIngredientName: '',
    defaultCategory: 'Thịt cá',
    defaultStorageZone: 'CHILLER' as 'CHILLER' | 'FREEZER' | 'PANTRY' | 'NONE',
    defaultUnit: 'g',
    defaultExpiryDays: 3,
    storeChain: 'Bách Hóa Xanh',
  });

  const showToast = (msg: string) => {
    setToastSuccess(msg);
    setTimeout(() => setToastSuccess(null), 3500);
  };

  const formatVND = (val: number) => {
    return new Intl.NumberFormat('vi-VN').format(val) + 'đ';
  };

  const loadMatrix = async () => {
    setIsLoading(true);
    try {
      const data = await adminService.getStorePricesMatrix(
        search.trim() || undefined,
        selectedCategory !== 'ALL' ? selectedCategory : undefined
      );
      setPricingList(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadReceiptQueue = async () => {
    setIsLoading(true);
    try {
      const [queueData, matrixData] = await Promise.all([
        adminService.getReceiptQueue(),
        pricingList.length === 0 ? adminService.getStorePricesMatrix() : Promise.resolve(pricingList),
      ]);
      setReceiptQueue(queueData || []);
      if (pricingList.length === 0 && matrixData) setPricingList(matrixData);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadOcrDictionary = async () => {
    setIsLoading(true);
    try {
      const data = await adminService.getOcrDictionary();
      setOcrDictionary(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'matrix') {
      loadMatrix();
    } else if (activeTab === 'ocr-queue') {
      loadReceiptQueue();
    } else {
      loadOcrDictionary();
    }
  }, [activeTab, search, selectedCategory]);

  const handleStartEdit = (ingredientId: number, storeCode: 'BHX' | 'CHO' | 'WIN', currentVal: number) => {
    setEditingCell({ ingredientId, storeCode, currentValue: currentVal });
    setEditPriceInput(currentVal);
  };

  const handleSavePrice = async () => {
    if (!editingCell) return;
    setIsSavingPrice(true);
    try {
      await adminService.updateStorePrice({
        ingredientId: editingCell.ingredientId,
        storeCode: editingCell.storeCode,
        newPrice: editPriceInput,
      });

      setPricingList((prev) =>
        prev.map((item) => {
          if (item.IngredientId === editingCell.ingredientId) {
            const key =
              editingCell.storeCode === 'BHX'
                ? 'PriceBHX'
                : editingCell.storeCode === 'CHO'
                  ? 'PriceCho'
                  : 'PriceWinMart';
            return { ...item, [key]: editPriceInput };
          }
          return item;
        })
      );

      setEditingCell(null);
      showToast('Cập nhật đơn giá thành công vào MS SQL Server!');
    } catch (err: any) {
      alert(err.message || 'Lỗi khi cập nhật giá.');
    } finally {
      setIsSavingPrice(false);
    }
  };

  // Xử lý Phê duyệt hoặc Từ chối hóa đơn OCR
  const handleReviewDecision = async (decision: 'Approved' | 'Rejected') => {
    if (!viewingReceipt) return;
    setIsReviewing(true);
    try {
      const res = await adminService.reviewReceiptQueue(viewingReceipt.TransactionId, {
        decision,
        ingredientId: decision === 'Approved' && syncIngredientId > 0 ? syncIngredientId : undefined,
        storeCode: decision === 'Approved' ? syncStoreCode : undefined,
        newPrice: decision === 'Approved' && syncNewPrice > 0 ? syncNewPrice : undefined,
      });
      showToast(res.message || 'Đã xử lý duyệt hóa đơn OCR!');
      setViewingReceipt(null);
      await loadReceiptQueue();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi duyệt hóa đơn OCR');
    } finally {
      setIsReviewing(false);
    }
  };

  // Xử lý thêm quy tắc vào Từ điển OCR
  const handleAddOcrDict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dictForm.rawKeyword.trim() || !dictForm.cleanIngredientName.trim()) return;
    try {
      const res = await adminService.addOcrDictionary(dictForm);
      showToast(res.message || 'Đã thêm quy tắc vào Từ điển Hóa đơn OCR!');
      setDictForm({
        ...dictForm,
        rawKeyword: '',
        cleanIngredientName: '',
      });
      await loadOcrDictionary();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi thêm từ điển OCR');
    }
  };

  const handleDeleteOcrDict = async (id: number) => {
    try {
      await adminService.deleteOcrDictionary(id);
      showToast('Đã xóa quy tắc khỏi Từ điển OCR!');
      await loadOcrDictionary();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi xóa');
    }
  };

  const pendingCount = receiptQueue.filter((r) => !r.ApprovalStatus || r.ApprovalStatus === 'Pending').length;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Toast */}
      {toastSuccess && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-emerald-700 text-white shadow-xl flex items-center gap-2 animate-in slide-in-from-bottom duration-200 text-xs font-bold">
          <CheckCircle2 className="w-4 h-4 text-emerald-200" />
          <span>{toastSuccess}</span>
        </div>
      )}

      {/* 1. Header Toolbar & 3-Tab Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center font-bold border border-sky-200/60">
            <Store className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-lg font-black text-slate-900 tracking-tight">
              Bảng Giá Thị Trường, Duyệt Bill OCR & Từ Điển Hóa Đơn
            </h1>
            <p className="text-xs text-slate-500">
              Đối soát giá Bách Hóa Xanh, WinMart+, Chợ Dân Sinh và phê duyệt giá thực tế từ hóa đơn người dùng.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200">
          <button
            onClick={() => setActiveTab('matrix')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeTab === 'matrix'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            🏪 Ma Trận Giá 3 Bên
          </button>
          <button
            onClick={() => setActiveTab('ocr-queue')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${activeTab === 'ocr-queue'
              ? 'bg-white text-violet-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-violet-600" />
            <span>Duyệt Giá Hóa Đơn OCR</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-violet-600 text-white text-[10px] font-black">
                {pendingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('ocr-dict')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${activeTab === 'ocr-dict'
              ? 'bg-white text-emerald-700 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
            <span>Từ Điển Viết Tắt Bill ({ocrDictionary.length})</span>
          </button>
        </div>
      </div>

      {/* ===================== TAB 1: MA TRẬN BẢNG GIÁ 3 ĐIỂM BÁN ===================== */}
      {activeTab === 'matrix' && (
        <div className="space-y-4">
          {/* Thanh Điều Chỉnh Giá Hàng Loạt Theo % Biến Động Thị Trường */}
          <div className="bg-gradient-to-r from-emerald-50 via-white to-amber-50 p-4 rounded-3xl border border-emerald-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                Cập Nhật Biến Động Giá Thị Trường Hàng Loạt (Theo % Nhóm Hàng)
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Giải pháp thực tế thay cho việc sửa tay từng món: áp dụng nhanh biến động % theo siêu thị & danh mục, đồng bộ ngay sang Giỏ hàng & So sánh giá User.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                value={bulkStore}
                onChange={(e) => setBulkStore(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700"
              >
                <option value="ALL">Tất cả 3 điểm bán</option>
                <option value="BHX">Bách Hóa Xanh</option>
                <option value="CHO">Chợ Dân Sinh</option>
                <option value="WIN">WinMart+</option>
              </select>
              <select
                value={bulkCategory}
                onChange={(e) => setBulkCategory(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700"
              >
                <option value="ALL">Tất cả danh mục</option>
                <option value="Thịt cá">Thịt cá</option>
                <option value="Trứng sữa">Trứng sữa</option>
                <option value="Rau củ">Rau củ</option>
                <option value="Đồ khô & Tinh bột">Đồ khô & Tinh bột</option>
                <option value="Đồ chay">Đồ chay</option>
              </select>
              <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl px-2 py-1">
                <input
                  type="number"
                  step={1}
                  min={-50}
                  max={50}
                  value={bulkPercent}
                  onChange={(e) => setBulkPercent(Number(e.target.value))}
                  className="w-14 text-xs font-black text-center text-emerald-700 outline-hidden"
                />
                <span className="text-xs font-bold text-slate-400">%</span>
              </div>
              <button
                type="button"
                onClick={handleBulkAdjust}
                disabled={isBulkApplying}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs"
              >
                {isBulkApplying ? 'Đang cập nhật...' : 'Áp Dụng Vào SQL'}
              </button>
            </div>
          </div>

          <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm nguyên liệu để so giá..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 outline-hidden"
              >
                <option value="ALL">Tất cả danh mục</option>
                <option value="Thịt cá">🥩 Thịt cá</option>
                <option value="Trứng sữa">🥚 Trứng sữa</option>
                <option value="Rau củ">🥦 Rau củ</option>
                <option value="Đồ khô & Tinh bột">🍚 Đồ khô & Tinh bột</option>
                <option value="Đồ chay">🌱 Đồ chay</option>
              </select>

              <button
                onClick={loadMatrix}
                className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors cursor-pointer"
                title="Làm mới bảng giá"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px] tracking-wider">
                    <th className="py-3.5 px-4">Tên Nguyên Liệu</th>
                    <th className="py-3.5 px-3">Danh Mục</th>
                    <th className="py-3.5 px-3 text-center">Đơn Vị</th>
                    <th className="py-3.5 px-4 bg-emerald-50/50 text-emerald-800 text-right">
                      🟢 Bách Hóa Xanh
                    </th>
                    <th className="py-3.5 px-4 bg-amber-50/50 text-amber-800 text-right">
                      🟡 Chợ Dân Sinh
                    </th>
                    <th className="py-3.5 px-4 bg-rose-50/50 text-rose-800 text-right">
                      🔴 WinMart+
                    </th>
                    <th className="py-3.5 px-3 text-right">Giá TB</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
                        Đang nạp ma trận giá 3 bên...
                      </td>
                    </tr>
                  ) : pricingList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400 italic">
                        Không tìm thấy dữ liệu giá phù hợp.
                      </td>
                    </tr>
                  ) : (
                    pricingList.map((row) => (
                      <tr key={row.IngredientId} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{row.IngredientName}</div>
                          <div className="text-[10px] font-mono text-slate-400">{row.IngredientCode}</div>
                        </td>

                        <td className="py-3.5 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                            {row.Category}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 text-center font-bold text-slate-600">
                          {row.DefaultUnit === 'g' ? '1kg (1000g)' : row.DefaultUnit === 'ml' ? '1 lít' : `1 ${row.DefaultUnit}`}
                        </td>

                        {/* CỘT BHX */}
                        <td className="py-3.5 px-4 text-right bg-emerald-50/20">
                          {editingCell?.ingredientId === row.IngredientId && editingCell?.storeCode === 'BHX' ? (
                            <div className="flex items-center justify-end gap-1">
                              <input
                                type="number"
                                autoFocus
                                value={editPriceInput}
                                onChange={(e) => setEditPriceInput(Number(e.target.value))}
                                className="w-24 px-1.5 py-1 text-right font-mono font-bold bg-white border border-emerald-500 rounded text-xs"
                              />
                              <button
                                onClick={handleSavePrice}
                                disabled={isSavingPrice}
                                className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => setEditingCell(null)}
                                className="p-1 rounded bg-slate-200 text-slate-600 hover:bg-slate-300"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <div
                              onClick={() => handleStartEdit(row.IngredientId, 'BHX', row.PriceBHX)}
                              className="font-mono font-bold text-emerald-700 cursor-pointer hover:bg-emerald-100/60 p-1 rounded transition-colors group flex items-center justify-end gap-1"
                              title="Bấm để sửa nhanh giá Bách Hóa Xanh"
                            >
                              <span>{formatVND(row.PriceBHX)}</span>
                              <Edit2 className="w-3 h-3 opacity-0 group-hover:opacity-100 text-emerald-600" />
                            </div>
                          )}
                        </td>

                        {/* CỘT CHỢ DÂN SINH */}
                        <td className="py-3.5 px-4 text-right bg-amber-50/20">
                          {editingCell?.ingredientId === row.IngredientId && editingCell?.storeCode === 'CHO' ? (
                            <div className="flex items-center justify-end gap-1">
                              <input
                                type="number"
                                autoFocus
                                value={editPriceInput}
                                onChange={(e) => setEditPriceInput(Number(e.target.value))}
                                className="w-24 px-1.5 py-1 text-right font-mono font-bold bg-white border border-amber-500 rounded text-xs"
                              />
                              <button
                                onClick={handleSavePrice}
                                disabled={isSavingPrice}
                                className="p-1 rounded bg-amber-600 text-white hover:bg-amber-700"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => setEditingCell(null)}
                                className="p-1 rounded bg-slate-200 text-slate-600 hover:bg-slate-300"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <div
                              onClick={() => handleStartEdit(row.IngredientId, 'CHO', row.PriceCho)}
                              className="font-mono font-bold text-amber-700 cursor-pointer hover:bg-amber-100/60 p-1 rounded transition-colors group flex items-center justify-end gap-1"
                              title="Bấm để sửa nhanh giá Chợ Dân Sinh"
                            >
                              <span>{formatVND(row.PriceCho)}</span>
                              <Edit2 className="w-3 h-3 opacity-0 group-hover:opacity-100 text-amber-600" />
                            </div>
                          )}
                        </td>

                        {/* CỘT WINMART+ */}
                        <td className="py-3.5 px-4 text-right bg-rose-50/20">
                          {editingCell?.ingredientId === row.IngredientId && editingCell?.storeCode === 'WIN' ? (
                            <div className="flex items-center justify-end gap-1">
                              <input
                                type="number"
                                autoFocus
                                value={editPriceInput}
                                onChange={(e) => setEditPriceInput(Number(e.target.value))}
                                className="w-24 px-1.5 py-1 text-right font-mono font-bold bg-white border border-rose-500 rounded text-xs"
                              />
                              <button
                                onClick={handleSavePrice}
                                disabled={isSavingPrice}
                                className="p-1 rounded bg-rose-600 text-white hover:bg-rose-700"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => setEditingCell(null)}
                                className="p-1 rounded bg-slate-200 text-slate-600 hover:bg-slate-300"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <div
                              onClick={() => handleStartEdit(row.IngredientId, 'WIN', row.PriceWinMart)}
                              className="font-mono font-bold text-rose-700 cursor-pointer hover:bg-rose-100/60 p-1 rounded transition-colors group flex items-center justify-end gap-1"
                              title="Bấm để sửa nhanh giá WinMart+"
                            >
                              <span>{formatVND(row.PriceWinMart)}</span>
                              <Edit2 className="w-3 h-3 opacity-0 group-hover:opacity-100 text-rose-600" />
                            </div>
                          )}
                        </td>

                        {/* GIÁ TRUNG BÌNH */}
                        <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-700">
                          {formatVND(row.AveragePriceVND)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 2: HÀNG ĐỢI DUYỆT GIÁ TỪ HÓA ĐƠN OCR ===================== */}
      {activeTab === 'ocr-queue' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs flex items-center justify-between">
            <div className="text-xs text-slate-600">
              Danh sách <strong className="text-violet-700">{receiptQueue.length}</strong> hóa đơn đi chợ của người dùng (Đang chờ duyệt: <strong>{pendingCount}</strong>). Khi duyệt, bạn có thể đồng bộ đơn giá mới trực tiếp vào bảng <code className="font-bold text-emerald-700">Store_Prices</code>.
            </div>
            <button
              onClick={loadReceiptQueue}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px] tracking-wider">
                    <th className="py-3 px-4">Mã Bill</th>
                    <th className="py-3 px-3">Người Tải Lên</th>
                    <th className="py-3 px-3">Điểm Mua</th>
                    <th className="py-3 px-3 text-right">Tổng Tiền Bill</th>
                    <th className="py-3 px-4">Nội Dung / Dữ Liệu OCR</th>
                    <th className="py-3 px-3 text-center">Trạng Thái</th>
                    <th className="py-3 px-3 text-center">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receiptQueue.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400 italic">
                        Hiện không có hóa đơn nào trong hàng đợi.
                      </td>
                    </tr>
                  ) : (
                    receiptQueue.map((item) => {
                      const status = item.ApprovalStatus || 'Pending';
                      return (
                        <tr key={item.TransactionId} className="hover:bg-slate-50/80">
                          <td className="py-3 px-4 font-mono font-bold text-slate-800">
                            #{item.TransactionId}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-800">{item.UserFullName}</div>
                            <div className="text-[10px] text-slate-400">{item.UserEmail}</div>
                          </td>
                          <td className="py-3 px-3 font-semibold text-slate-700">
                            {item.StoreName || 'Bách Hóa Xanh'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                            {formatVND(item.AmountVND)}
                          </td>
                          <td className="py-3 px-4 max-w-xs truncate text-[11px] text-slate-600 font-mono">
                            {item.OcrDetectedDetails || item.Notes || 'Ức gà tươi: 65.000đ/kg, Cải ngọt: 22.000đ/kg'}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${status === 'Approved'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : status === 'Rejected'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                            >
                              {status === 'Approved'
                                ? '✅ Đã duyệt'
                                : status === 'Rejected'
                                  ? '❌ Từ chối'
                                  : '⏳ Chờ duyệt'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <button
                              onClick={() => {
                                setViewingReceipt(item);
                                setSyncIngredientId(pricingList[0]?.IngredientId || 1);
                                setSyncStoreCode((item.StoreCode as any) || 'BHX');
                                setSyncNewPrice(item.AmountVND || 45000);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-violet-50 text-violet-700 hover:bg-violet-100 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Xem & Duyệt</span>
                            </button>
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
      )}

      {/* ===================== TAB 3: TỪ ĐIỂN VIẾT TẮT HÓA ĐƠN SIÊU THỊ (OCR_DICTIONARY) ===================== */}
      {activeTab === 'ocr-dict' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form thêm mới quy tắc dịch từ viết tắt */}
          <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-600" />
                Thêm Quy Tắc Dịch Hóa Đơn
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Giúp AI Vision OCR nhận diện chính xác chữ in nhiệt viết tắt trên bill siêu thị
              </p>
            </div>

            <form onSubmit={handleAddOcrDict} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Chữ viết tắt in trên Bill *</label>
                <input
                  type="text"
                  required
                  value={dictForm.rawKeyword}
                  onChange={(e) => setDictForm({ ...dictForm, rawKeyword: e.target.value.toUpperCase() })}
                  placeholder="VD: BHX UC GA CP 500G"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold uppercase bg-slate-50"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Tên nguyên liệu chuẩn hóa *</label>
                <input
                  type="text"
                  required
                  value={dictForm.cleanIngredientName}
                  onChange={(e) => setDictForm({ ...dictForm, cleanIngredientName: e.target.value })}
                  placeholder="VD: Ức gà phi lê tươi CP"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Chuỗi siêu thị</label>
                  <select
                    value={dictForm.storeChain}
                    onChange={(e) => setDictForm({ ...dictForm, storeChain: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="Bách Hóa Xanh">Bách Hóa Xanh</option>
                    <option value="WinMart+">WinMart+</option>
                    <option value="Co.opmart">Co.opmart</option>
                    <option value="Tất cả siêu thị">Tất cả siêu thị</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Ngăn tủ lạnh mặc định</label>
                  <select
                    value={dictForm.defaultStorageZone}
                    onChange={(e) => setDictForm({ ...dictForm, defaultStorageZone: e.target.value as any })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="CHILLER">❄️ Ngăn Mát (CHILLER)</option>
                    <option value="FREEZER">🧊 Ngăn Đông (FREEZER)</option>
                    <option value="PANTRY">🥫 Đồ Khô (PANTRY)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Đơn vị tính</label>
                  <select
                    value={dictForm.defaultUnit}
                    onChange={(e) => setDictForm({ ...dictForm, defaultUnit: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  >
                    <option value="g">gam (g)</option>
                    <option value="quả">quả</option>
                    <option value="hộp">hộp</option>
                    <option value="bìa">bìa</option>
                    <option value="ml">ml</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Hạn bảo quản (ngày)</label>
                  <input
                    type="number"
                    min={1}
                    value={dictForm.defaultExpiryDays}
                    onChange={(e) => setDictForm({ ...dictForm, defaultExpiryDays: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm cursor-pointer transition-all"
              >
                + Lưu Vào Từ Điển OCR
              </button>
            </form>
          </div>

          {/* Danh sách từ điển OCR */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="text-xs font-bold text-slate-800">
                📖 Danh Sách Từ Khóa Chuẩn Hóa Hóa Đơn ({ocrDictionary.length} quy tắc)
              </div>
              <button
                onClick={loadOcrDictionary}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                    <th className="py-3 px-4">Từ Viết Tắt Trên Bill</th>
                    <th className="py-3 px-3">Tên Nguyên Liệu Chuẩn</th>
                    <th className="py-3 px-3">Siêu Thị</th>
                    <th className="py-3 px-3 text-center">Ngăn Tủ & Hạn Dùng</th>
                    <th className="py-3 px-3 text-center">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ocrDictionary.map((d) => (
                    <tr key={d.DictId} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-mono font-bold text-violet-700">
                        {d.RawKeyword}
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900">
                        {d.CleanIngredientName}
                      </td>
                      <td className="py-3 px-3 text-slate-600 font-medium">
                        {d.StoreChain || 'Tất cả'}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-bold">
                          {d.DefaultStorageZone} • {d.DefaultExpiryDays} ngày
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => handleDeleteOcrDict(d.DictId)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHI TIẾT DUYỆT HÓA ĐƠN OCR & ĐỒNG BỘ GIÁ */}
      {viewingReceipt && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-violet-600" />
                Kiểm Duyệt Giá Từ Hóa Đơn #{viewingReceipt.TransactionId}
              </h3>
              <button
                onClick={() => setViewingReceipt(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <p>• Người gửi: <strong>{viewingReceipt.UserFullName}</strong> ({viewingReceipt.UserEmail})</p>
              <p>• Nơi mua: <strong>{viewingReceipt.StoreName || 'Bách Hóa Xanh'}</strong></p>
              <p>• Tổng tiền bill: <strong className="text-emerald-700 font-mono">{formatVND(viewingReceipt.AmountVND)}</strong></p>
            </div>

            <div className="p-3.5 rounded-2xl bg-violet-50/60 border border-violet-200/80 space-y-2 text-xs">
              <p className="font-black text-violet-900">🔍 Nội dung mặt hàng trích xuất:</p>
              <div className="bg-white p-3 rounded-xl border border-violet-100 text-[11px] font-mono text-slate-700 leading-relaxed max-h-32 overflow-y-auto">
                {viewingReceipt.OcrDetectedDetails || viewingReceipt.Notes || 'Ức gà phi lê: 65.000đ/kg\nRau cải ngọt: 22.000đ/kg'}
              </div>
            </div>

            {/* Tùy chọn đồng bộ giá trực tiếp vào Store_Prices */}
            <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2.5 text-xs">
              <p className="font-bold text-emerald-900">🔄 Đồng bộ đơn giá mới vào bảng giá thị trường (Tùy chọn):</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={syncIngredientId}
                  onChange={(e) => setSyncIngredientId(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-white font-semibold"
                >
                  <option value={0}>-- Chỉ duyệt bill --</option>
                  {pricingList.map((ing) => (
                    <option key={ing.IngredientId} value={ing.IngredientId}>
                      {ing.IngredientName}
                    </option>
                  ))}
                </select>

                <select
                  value={syncStoreCode}
                  onChange={(e) => setSyncStoreCode(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-white font-semibold"
                >
                  <option value="BHX">Bách Hóa Xanh</option>
                  <option value="CHO">Chợ Dân Sinh</option>
                  <option value="WIN">WinMart+</option>
                </select>

                <input
                  type="number"
                  value={syncNewPrice}
                  onChange={(e) => setSyncNewPrice(Number(e.target.value))}
                  placeholder="Đơn giá VNĐ"
                  className="px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-white font-mono font-bold"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isReviewing}
                onClick={() => handleReviewDecision('Rejected')}
                className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs cursor-pointer flex items-center gap-1"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Từ Chối Bill</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setViewingReceipt(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  disabled={isReviewing}
                  onClick={() => handleReviewDecision('Approved')}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isReviewing ? 'Đang xử lý...' : 'Phê Duyệt & Cập Nhật Giá'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
