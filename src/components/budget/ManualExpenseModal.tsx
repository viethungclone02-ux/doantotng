import React, { useState } from 'react';
import { 
  X, 
  Wallet, 
  Store, 
  Calendar, 
  Plus, 
  Trash2, 
  Refrigerator, 
  CheckCircle2, 
  Sparkles, 
  AlertCircle,
  ShoppingBag,
  Tag,
  ArrowRight
} from 'lucide-react';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import { budgetService } from '../../services/budgetService';

interface ManualExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (newTx: any) => void;
}

interface FoodPantryDraft {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  compartment: 'CoolChiller' | 'Freezer' | 'DryPantry';
  expiryDays: number;
}

export const ManualExpenseModal: React.FC<ManualExpenseModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { recordReceiptExpense, formatVND, currentUser } = useApp();
  const pantryStorageKey = getUserStorageKey(currentUser?.userId, 'virtual_pantry_items');

  const [notes, setNotes] = useState('');
  const [storeSelect, setStoreSelect] = useState('Chợ Dân Sinh');
  const [customStore, setCustomStore] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [transactionDate, setTransactionDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [categoryType, setCategoryType] = useState<'FOOD' | 'HOUSEHOLD' | 'OTHER'>('FOOD');

  // Tùy chọn nạp vào Tủ Lạnh Ảo
  const [addToPantry, setAddToPantry] = useState(true);
  const [foodItems, setFoodItems] = useState<FoodPantryDraft[]>([
    {
      id: 'f-1',
      name: '',
      quantity: 1,
      unit: 'bìa',
      compartment: 'CoolChiller',
      expiryDays: 3,
    },
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const quickNotesSuggestions = [
    'Đi chợ sáng mua rau & đậu hũ',
    'Mua ức gà tươi & trứng gà',
    'Mua rau củ & nấm tươi',
    'Trái cây tráng miệng & sữa',
    'Gia vị đồ khô chuẩn gym',
  ];

  const quickStoreOptions = [
    'Chợ Dân Sinh',
    'Bách Hóa Xanh',
    'WinMart+',
    'Co.opmart',
    'Chợ Đầu Mối',
    'Gánh hàng rong / Quán ăn vỉa hè',
    'Khác (Tự nhập tên)',
  ];

  const parsedAmount = parseInt(amountStr.replace(/\D/g, '') || '0', 10);

  const handleQuickAddAmount = (addValue: number) => {
    const current = parsedAmount;
    setAmountStr(String(current + addValue));
  };

  const handleAddFoodItemRow = () => {
    setFoodItems((prev) => [
      ...prev,
      {
        id: `f-${Date.now()}`,
        name: '',
        quantity: 1,
        unit: 'kg',
        compartment: 'CoolChiller',
        expiryDays: 3,
      },
    ]);
  };

  const handleRemoveFoodItemRow = (id: string) => {
    setFoodItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateFoodItem = (id: string, field: keyof FoodPantryDraft, value: any) => {
    setFoodItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: value };
          // Tự động gợi ý hạn sử dụng & ngăn khi chọn
          if (field === 'compartment') {
            if (value === 'Freezer') updated.expiryDays = 30;
            else if (value === 'DryPantry') updated.expiryDays = 90;
            else updated.expiryDays = 3;
          }
          return updated;
        }
        return item;
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!notes.trim()) {
      setErrorMsg('Vui lòng nhập nội dung hoặc tên khoản chi tiêu.');
      return;
    }

    if (parsedAmount <= 0) {
      setErrorMsg('Số tiền chi tiêu phải lớn hơn 0đ.');
      return;
    }

    const finalStore = storeSelect === 'Khác (Tự nhập tên)' ? (customStore.trim() || 'Chợ Dân Sinh') : storeSelect;

    // Chuẩn bị danh sách thực phẩm nếu người dùng tick chọn
    const validFoods = addToPantry
      ? foodItems
          .filter((f) => f.name.trim().length > 0)
          .map((f) => ({
            cleanName: f.name.trim(),
            quantity: Number(f.quantity) || 1,
            unit: f.unit || 'phần',
            compartment: f.compartment,
            estimatedExpiryDays: Number(f.expiryDays) || 3,
          }))
      : [];

    setIsSubmitting(true);

    try {
      const payload = {
        userId: 1,
        amountVND: parsedAmount,
        category: categoryType === 'FOOD' ? 'Đi chợ' : categoryType === 'HOUSEHOLD' ? 'Gia dụng' : 'Ăn uống / Khác',
        storeName: finalStore,
        notes: notes.trim(),
        transactionDate: transactionDate,
        foodItems: validFoods,
      };

      // 1. Gửi lên Backend NestJS / Database SQL Server
      const res = await budgetService.createTransaction(payload);

      // 2. Ghi nhận trừ tiền ngân sách trong AppContext
      recordReceiptExpense(parsedAmount);

      // 3. Nếu có thực phẩm thêm vào Tủ Lạnh Ảo, cập nhật trực tiếp vào pantryStorageKey
      if (validFoods.length > 0) {
        try {
          const savedItems = localStorage.getItem(pantryStorageKey);
          const existing = savedItems ? JSON.parse(savedItems) : [];
          const newPantryRows = validFoods.map((f, idx) => {
            const comp = f.compartment === 'Freezer' ? 'ngan_dong' : f.compartment === 'DryPantry' ? 'do_kho' : 'ngan_mat';
            const days = f.estimatedExpiryDays;
            return {
              id: `man-pantry-${Date.now()}-${idx}`,
              name: f.cleanName,
              compartment: comp,
              currentAmount: f.quantity,
              initialAmount: f.quantity,
              unit: f.unit,
              purchaseDate: new Date(transactionDate).toLocaleDateString('vi-VN'),
              daysLeft: days,
              status: days <= 1 ? 'danger' : days <= 3 ? 'warning' : 'safe',
              warningNote: days <= 1 ? 'Cận date: Còn 1 ngày' : days <= 3 ? `Cận date: Còn ${days} ngày` : undefined,
            };
          });
          const merged = [...newPantryRows, ...existing];
          localStorage.setItem(pantryStorageKey, JSON.stringify(merged));
        } catch {}
      }

      // 4. Phát sự kiện để bảng lịch sử chi tiêu và tủ lạnh tự động nạp lại
      window.dispatchEvent(new CustomEvent('smartmeal_receipt_synced'));
      window.dispatchEvent(new CustomEvent('smartmeal_pantry_updated'));

      // 5. Gọi callback thành công
      onSuccess?.({
        id: res?.data?.transactionId ? String(res.data.transactionId) : `tx-${Date.now()}`,
        code: `TX${Math.floor(1000 + Math.random() * 9000)}`,
        name: notes.trim(),
        storeName: finalStore,
        category: categoryType === 'FOOD' ? 'Đi chợ' : categoryType === 'HOUSEHOLD' ? 'Gia dụng' : 'Ăn uống',
        cost: parsedAmount,
        receiptStatus: 'Nhập tay',
        dateStr: new Date(transactionDate).toLocaleDateString('vi-VN'),
        detailsJson: JSON.stringify({
          source: 'MANUAL',
          storeName: finalStore,
          totalBillAmount: parsedAmount,
          foodItems: validFoods,
        }),
      });

      onClose();
    } catch (err: any) {
      console.warn('Lỗi khi ghi nhận khoản chi nhập tay:', err);
      // Fallback cục bộ
      recordReceiptExpense(parsedAmount);
      if (validFoods.length > 0) {
        try {
          const savedItems = localStorage.getItem(pantryStorageKey);
          const existing = savedItems ? JSON.parse(savedItems) : [];
          const newPantryRows = validFoods.map((f, idx) => {
            const comp = f.compartment === 'Freezer' ? 'ngan_dong' : f.compartment === 'DryPantry' ? 'do_kho' : 'ngan_mat';
            const days = f.estimatedExpiryDays;
            return {
              id: `man-pantry-${Date.now()}-${idx}`,
              name: f.cleanName,
              compartment: comp,
              currentAmount: f.quantity,
              initialAmount: f.quantity,
              unit: f.unit,
              purchaseDate: new Date(transactionDate).toLocaleDateString('vi-VN'),
              daysLeft: days,
              status: days <= 1 ? 'danger' : days <= 3 ? 'warning' : 'safe',
              warningNote: days <= 1 ? 'Cận date: Còn 1 ngày' : days <= 3 ? `Cận date: Còn ${days} ngày` : undefined,
            };
          });
          localStorage.setItem(pantryStorageKey, JSON.stringify([...newPantryRows, ...existing]));
        } catch {}
      }
      window.dispatchEvent(new CustomEvent('smartmeal_receipt_synced'));
      window.dispatchEvent(new CustomEvent('smartmeal_pantry_updated'));
      onSuccess?.({
        id: `tx-${Date.now()}`,
        code: `TX${Math.floor(1000 + Math.random() * 9000)}`,
        name: notes.trim(),
        storeName: finalStore,
        category: categoryType === 'FOOD' ? 'Đi chợ' : categoryType === 'HOUSEHOLD' ? 'Gia dụng' : 'Ăn uống',
        cost: parsedAmount,
        receiptStatus: 'Nhập tay',
        dateStr: new Date(transactionDate).toLocaleDateString('vi-VN'),
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-xl max-h-[92vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
        
        {/* Header Modal */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-600 via-teal-600 to-slate-900 text-white flex items-start justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0 font-bold">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold leading-tight">
                Ghi Nhận Khoản Chi Mới (Nhập Tay)
              </h3>
              <p className="text-xs text-emerald-100 mt-0.5">
                Dành cho trường hợp đi chợ cóc, chợ dân sinh hoặc hàng quán không có hóa đơn in
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Thân Form cuộn mượt */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/60 text-xs">
          
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1. Tên khoản chi & Gợi ý nhanh */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2">
            <label className="block font-bold text-slate-800">
              1. Tên đợt đi chợ / Nội dung chi tiêu <span className="text-rose-500">*</span>:
            </label>
            <input
              type="text"
              placeholder="VD: Đi chợ sáng mua rau muống & đậu hũ, Ức gà tươi..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 bg-slate-50/50"
            />
            {/* Gợi ý nhanh */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[10px] text-slate-400">Gợi ý nhanh:</span>
              {quickNotesSuggestions.map((sug, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setNotes(sug)}
                  className="text-[10px] bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-600 px-2 py-0.5 rounded-md transition-colors border border-slate-200/60 cursor-pointer"
                >
                  {sug}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Số tiền chi tiêu & Phím cộng nhanh */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-800">
                2. Tổng số tiền đã chi (VNĐ) <span className="text-rose-500">*</span>:
              </label>
              <span className="font-black text-rose-700 text-sm">
                -{formatVND(parsedAmount)}
              </span>
            </div>

            <div className="relative">
              <input
                type="text"
                placeholder="Nhập số tiền (VD: 35000)"
                value={amountStr ? new Intl.NumberFormat('vi-VN').format(parsedAmount) : ''}
                onChange={(e) => setAmountStr(e.target.value.replace(/\D/g, ''))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 bg-slate-50/50"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">
                VNĐ
              </span>
            </div>

            {/* Phím bấm cộng tiền nhanh */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {[10000, 20000, 50000, 100000, 200000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => handleQuickAddAmount(v)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-200 transition-colors cursor-pointer"
                >
                  +{new Intl.NumberFormat('vi-VN').format(v)}đ
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAmountStr('')}
                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] transition-colors ml-auto cursor-pointer"
              >
                Xóa
              </button>
            </div>
          </div>

          {/* 3. Địa điểm & Ngày mua */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            
            {/* Địa điểm */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-1.5">
              <label className="font-bold text-slate-800 flex items-center gap-1">
                <Store className="w-3.5 h-3.5 text-slate-500" /> Nơi mua sắm:
              </label>
              <select
                value={storeSelect}
                onChange={(e) => setStoreSelect(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              >
                {quickStoreOptions.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              {storeSelect === 'Khác (Tự nhập tên)' && (
                <input
                  type="text"
                  placeholder="Gõ tên siêu thị / chợ / quán..."
                  value={customStore}
                  onChange={(e) => setCustomStore(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white mt-1.5"
                />
              )}
            </div>

            {/* Ngày chi tiêu */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-1.5">
              <label className="font-bold text-slate-800 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-500" /> Ngày giao dịch:
              </label>
              <input
                type="date"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50/60 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>

          </div>

          {/* 4. Danh mục chi tiêu */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2">
            <label className="font-bold text-slate-800 block">
              3. Phân loại danh mục:
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'FOOD', label: '🥗 Thực Phẩm Đi Chợ', desc: 'Đồ tươi, gia vị' },
                { id: 'HOUSEHOLD', label: '🧴 Đồ Tiêu Dùng', desc: 'Gia dụng, giấy, tẩy rửa' },
                { id: 'OTHER', label: '☕ Ăn Ngoài / Khác', desc: 'Quán ăn, nước uống' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setCategoryType(cat.id as any);
                    if (cat.id !== 'FOOD') setAddToPantry(false);
                    else setAddToPantry(true);
                  }}
                  className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                    categoryType === cat.id
                      ? 'border-emerald-600 bg-emerald-50/80 text-emerald-900 font-bold ring-1 ring-emerald-500/30 shadow-2xs'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="block text-[11px] font-bold">{cat.label}</span>
                  <span className="block text-[9px] text-slate-400 mt-0.5">{cat.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 5. KHỐI TỦ LẠNH ẢO: TÙY CHỌN TỰ ĐỘNG CẤT THỰC PHẨM VÀO TỦ LẠNH */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <label className="font-bold text-slate-800 flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={addToPantry}
                  onChange={(e) => setAddToPantry(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                />
                <Refrigerator className="w-4 h-4 text-emerald-600" />
                <span>Đồng thời cất thực phẩm này vào Tủ Lạnh Ảo</span>
              </label>

              {addToPantry && (
                <button
                  type="button"
                  onClick={handleAddFoodItemRow}
                  className="text-[10px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Thêm món
                </button>
              )}
            </div>

            {addToPantry && (
              <div className="space-y-2.5">
                <p className="text-[10px] text-slate-500">
                  Điền các món thực phẩm vừa mua để AI ghi nhớ vào Tủ Lạnh Ảo và tính hạn sử dụng:
                </p>

                {foodItems.map((item, idx) => (
                  <div key={item.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-emerald-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        placeholder="Tên món (VD: Đậu hũ non, Rau muống...)"
                        value={item.name}
                        onChange={(e) => handleUpdateFoodItem(item.id, 'name', e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                      {foodItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveFoodItemRow(item.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                          title="Xóa dòng này"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[10px]">
                      {/* Số lượng & Đơn vị */}
                      <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-lg border border-slate-200">
                        <input
                          type="number"
                          min="0.1"
                          step="0.5"
                          value={item.quantity}
                          onChange={(e) => handleUpdateFoodItem(item.id, 'quantity', parseFloat(e.target.value) || 1)}
                          className="w-12 text-center font-bold text-slate-700 focus:outline-none"
                        />
                        <select
                          value={item.unit}
                          onChange={(e) => handleUpdateFoodItem(item.id, 'unit', e.target.value)}
                          className="bg-transparent text-slate-500 font-semibold focus:outline-none"
                        >
                          <option value="bìa">bìa</option>
                          <option value="g">g</option>
                          <option value="kg">kg</option>
                          <option value="quả">quả</option>
                          <option value="bó">bó</option>
                          <option value="vỉ">vỉ</option>
                          <option value="hộp">hộp</option>
                          <option value="chai">chai</option>
                        </select>
                      </div>

                      {/* Ngăn bảo quản */}
                      <select
                        value={item.compartment}
                        onChange={(e) => handleUpdateFoodItem(item.id, 'compartment', e.target.value)}
                        className="bg-white px-2 py-1 rounded-lg border border-slate-200 font-semibold text-slate-700 focus:outline-none"
                      >
                        <option value="CoolChiller">❄️ Ngăn Mát</option>
                        <option value="Freezer">🧊 Ngăn Đông</option>
                        <option value="DryPantry">🌾 Tủ Đồ Khô</option>
                      </select>

                      {/* Hạn sử dụng */}
                      <div className="flex items-center justify-between bg-white px-2 py-1 rounded-lg border border-slate-200">
                        <span className="text-slate-400">HSD:</span>
                        <input
                          type="number"
                          min="1"
                          max="365"
                          value={item.expiryDays}
                          onChange={(e) => handleUpdateFoodItem(item.id, 'expiryDays', parseInt(e.target.value, 10) || 1)}
                          className="w-10 text-center font-bold text-emerald-700 focus:outline-none"
                        />
                        <span className="text-slate-500">ngày</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </form>

        {/* Footer Modal */}
        <div className="p-3 sm:p-4 bg-white border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            Hủy bỏ
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-500/20 hover:shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
          >
            {isSubmitting ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>Đang lưu...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Lưu Khoản Chi Tiêu</span>
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};
