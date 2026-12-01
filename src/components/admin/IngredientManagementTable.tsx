import React, { useState, useEffect } from 'react';
import {
  adminService,
  AdminIngredientItem,
  AllergenItem,
  AllergenSubstitutionItem,
} from '../../services/adminService';
import {
  Carrot,
  Search,
  Plus,
  Edit2,
  Trash2,
  ArrowUpDown,
  ShieldAlert,
  Leaf,
  RefreshCw,
  X,
  Check,
  AlertCircle,
  ArrowRight,
  Repeat,
  ShieldCheck,
  Sparkles,
  CheckCircle2
} from 'lucide-react';

export const IngredientManagementTable: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState<'ingredients' | 'allergens-swap'>('allergens-swap');
  const [subFilterAllergenId, setSubFilterAllergenId] = useState<number | 'ALL'>('ALL');

  const [ingredients, setIngredients] = useState<AdminIngredientItem[]>([]);
  const [allergens, setAllergens] = useState<AllergenItem[]>([]);
  const [substitutions, setSubstitutions] = useState<AllergenSubstitutionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // 4 Tiêu chí chuẩn cho Tab Nguyên liệu
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedAllergen, setSelectedAllergen] = useState<number | 'ALL'>('ALL');
  const [selectedVegetarian, setSelectedVegetarian] = useState<'ALL' | 'true' | 'false'>('ALL');
  const [sortBy, setSortBy] = useState('IngredientId');
  const [sortDir, setSortDir] = useState<'ASC' | 'DESC'>('DESC');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Modal Nguyên liệu
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AdminIngredientItem | null>(null);
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<AdminIngredientItem | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    ingredientCode: '',
    ingredientName: '',
    category: 'Thịt cá',
    defaultUnit: 'g',
    caloriesPer100g: 0,
    proteinPer100g: 0,
    carbsPer100g: 0,
    fatPer100g: 0,
    averagePriceVND: 0,
    isVegetarian: false,
    allergenId: null as number | null,
  });

  // Modal Nhãn Dị ứng (Thêm / Chuẩn hóa CUSTOM_*)
  const [isAllergenModalOpen, setIsAllergenModalOpen] = useState(false);
  const [allergenForm, setAllergenForm] = useState({
    allergenId: undefined as number | undefined,
    allergenCode: '',
    allergenName: '',
    description: '',
  });

  // Modal Quy tắc Đổi nguyên liệu thay thế
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const [subForm, setSubForm] = useState({
    substitutionId: undefined as number | undefined,
    allergenId: 1,
    originalIngredientName: '',
    substituteIngredientName: '',
    nutritionComparison: '',
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadAllergensAndSubstitutions = async () => {
    try {
      const [algData, subData] = await Promise.all([
        adminService.getAllergens(),
        adminService.getAllergenSubstitutions(),
      ]);
      setAllergens(algData || []);
      setSubstitutions(subData || []);
    } catch (e) {
      console.error(e);
    }
  };

  const loadData = async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getIngredients({
        search: search.trim() || undefined,
        category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
        allergenId: selectedAllergen !== 'ALL' ? Number(selectedAllergen) : undefined,
        isVegetarian: selectedVegetarian === 'ALL' ? undefined : selectedVegetarian === 'true',
        page: currentPage,
        pageSize,
        sortBy,
        sortDir,
      });

      setIngredients(res.data || []);
      setTotalCount(res.pagination?.totalCount || 0);
      setTotalPages(res.pagination?.totalPages || 1);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAllergensAndSubstitutions();
  }, []);

  useEffect(() => {
    loadData();
  }, [search, selectedCategory, selectedAllergen, selectedVegetarian, sortBy, sortDir, currentPage, pageSize]);

  const handleOpenAddModal = () => {
    setEditingItem(null);
    setFormData({
      ingredientCode: `ING_${Date.now().toString().slice(-6)}`,
      ingredientName: '',
      category: 'Thịt cá',
      defaultUnit: 'g',
      caloriesPer100g: 100,
      proteinPer100g: 10,
      carbsPer100g: 0,
      fatPer100g: 2,
      averagePriceVND: 50000,
      isVegetarian: false,
      allergenId: null,
    });
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: AdminIngredientItem) => {
    setEditingItem(item);
    setFormData({
      ingredientCode: item.IngredientCode,
      ingredientName: item.IngredientName,
      category: item.Category,
      defaultUnit: item.DefaultUnit,
      caloriesPer100g: item.CaloriesPer100g,
      proteinPer100g: item.ProteinPer100g,
      carbsPer100g: item.CarbsPer100g,
      fatPer100g: item.FatPer100g,
      averagePriceVND: item.AveragePriceVND,
      isVegetarian: item.IsVegetarian,
      allergenId: item.AllergenId || null,
    });
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSaveIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.ingredientName.trim()) {
      setModalError('Vui lòng nhập tên nguyên liệu.');
      return;
    }
    setIsSubmitting(true);
    setModalError(null);
    try {
      await adminService.upsertIngredient({
        ingredientId: editingItem?.IngredientId,
        ...formData,
      });
      setIsModalOpen(false);
      showToast('Đã lưu thông tin nguyên liệu thành công!');
      loadData();
    } catch (err: any) {
      setModalError(err.message || 'Lỗi khi lưu nguyên liệu.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmItem) return;
    try {
      await adminService.deleteIngredient(deleteConfirmItem.IngredientId);
      setDeleteConfirmItem(null);
      showToast('Đã xóa nguyên liệu thành công!');
      loadData();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi xóa.');
    }
  };

  // Xử lý lưu Nhãn dị ứng (Chuẩn hóa CUSTOM_*)
  const handleSaveAllergen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allergenForm.allergenName.trim() || !allergenForm.allergenCode.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await adminService.upsertAllergen(allergenForm);
      showToast(res.message || 'Đã cập nhật nhãn dị ứng!');
      setIsAllergenModalOpen(false);
      await loadAllergensAndSubstitutions();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi lưu nhãn dị ứng');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAllergen = async (id: number, name: string) => {
    if (!window.confirm(`Bạn có chắc muốn xóa nhãn dị ứng "${name}"?`)) return;
    try {
      await adminService.deleteAllergen(id);
      showToast(`Đã xóa nhãn dị ứng "${name}"!`);
      await loadAllergensAndSubstitutions();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi xóa nhãn dị ứng');
    }
  };

  // Xử lý lưu Quy tắc đổi nguyên liệu thay thế
  const handleSaveSubstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subForm.originalIngredientName.trim() || !subForm.substituteIngredientName.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await adminService.upsertAllergenSubstitution(subForm);
      showToast(res.message || 'Đã lưu quy tắc đổi nguyên liệu thay thế!');
      setIsSubModalOpen(false);
      await loadAllergensAndSubstitutions();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi lưu quy tắc thay thế');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSubstitution = async (id: number) => {
    try {
      await adminService.deleteAllergenSubstitution(id);
      showToast('Đã xóa quy tắc thay thế!');
      await loadAllergensAndSubstitutions();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi xóa');
    }
  };

  const formatVND = (val: number) => {
    return new Intl.NumberFormat('vi-VN').format(val) + 'đ';
  };

  const customAllergenCount = allergens.filter((a) => a.AllergenCode?.startsWith('CUSTOM_')).length;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-slate-900 text-white shadow-2xl flex items-center gap-2.5 animate-in slide-in-from-bottom duration-200 text-xs font-bold border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Header Toolbar & Sub-Tab Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold border border-amber-200/60">
            <Carrot className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-lg font-black text-slate-900 tracking-tight">
              Kho Nguyên Liệu, Nhãn Dị Ứng & Quy Tắc Thay Thế Món
            </h1>
            <p className="text-xs text-slate-500">
              Quản lý định mức Calo/Protein, duyệt từ khóa dị ứng do User tự nhập và cấu hình cặp nguyên liệu thay thế an toàn.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Nút chuyển Tab */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <button
              type="button"
              onClick={() => setActiveSubTab('allergens-swap')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${activeSubTab === 'allergens-swap'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
              <span>Dị Ứng & Quy Tắc Đổi Món</span>
              {customAllergenCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-black">
                  {customAllergenCount} tự nhập
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('ingredients')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeSubTab === 'ingredients'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              🥦 Nguyên Liệu Cốt Lõi ({totalCount})
            </button>
          </div>

          {activeSubTab === 'ingredients' && (
            <button
              onClick={handleOpenAddModal}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Thêm Nguyên Liệu</span>
            </button>
          )}
        </div>
      </div>

      {/* ===================== TAB 1: DANH MỤC NGUYÊN LIỆU CHUẨN ===================== */}
      {activeSubTab === 'ingredients' && (
        <>
          {/* Thanh Bộ Lọc & Tìm Kiếm 4 Tiêu Chí */}
          <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Tìm theo tên hoặc mã nguyên liệu..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden transition-all"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div>
                <select
                  value={selectedCategory}
                  onChange={(e) => {
                    setSelectedCategory(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 outline-hidden"
                >
                  <option value="ALL">Tất cả danh mục ({totalCount})</option>
                  <option value="Thịt cá">🥩 Thịt cá</option>
                  <option value="Trứng sữa">🥚 Trứng sữa</option>
                  <option value="Rau củ">🥦 Rau củ</option>
                  <option value="Đồ khô & Tinh bột">🍚 Đồ khô & Tinh bột</option>
                  <option value="Gia vị">🧂 Gia vị</option>
                  <option value="Đồ chay">🌱 Đồ chay</option>
                </select>
              </div>

              <div>
                <select
                  value={selectedAllergen}
                  onChange={(e) => {
                    setSelectedAllergen(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 outline-hidden"
                >
                  <option value="ALL">Tất cả nhãn dị ứng</option>
                  {allergens.map((alg) => (
                    <option key={alg.AllergenId} value={alg.AllergenId}>
                      🛡️ {alg.AllergenName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 outline-hidden"
                >
                  <option value="IngredientId">Mới nhất</option>
                  <option value="IngredientName">Tên A - Z</option>
                  <option value="Calories">Calo cao nhất</option>
                  <option value="Protein">Đạm (Protein) cao nhất</option>
                  <option value="Price">Giá trung bình</option>
                </select>

                <button
                  onClick={() => setSortDir((prev) => (prev === 'ASC' ? 'DESC' : 'ASC'))}
                  className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
                  title={`Sắp xếp ${sortDir === 'ASC' ? 'Tăng dần' : 'Giảm dần'}`}
                >
                  <ArrowUpDown className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Bảng Dữ Liệu Nguyên Liệu */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px] tracking-wider">
                    <th className="py-3 px-4">Mã & Tên Nguyên Liệu</th>
                    <th className="py-3 px-3">Danh Mục</th>
                    <th className="py-3 px-3 text-center">Đơn Vị</th>
                    <th className="py-3 px-3 text-right">Calo / 100g</th>
                    <th className="py-3 px-3 text-right">Đạm (Protein)</th>
                    <th className="py-3 px-3 text-right">Carbs / Fat</th>
                    <th className="py-3 px-3 text-right">Giá Trung Bình</th>
                    <th className="py-3 px-3">Nhãn Dị Ứng</th>
                    <th className="py-3 px-4 text-center">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
                        Đang tải danh sách nguyên liệu...
                      </td>
                    </tr>
                  ) : ingredients.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400 italic">
                        Không tìm thấy nguyên liệu nào khớp với điều kiện tìm kiếm.
                      </td>
                    </tr>
                  ) : (
                    ingredients.map((item) => (
                      <tr key={item.IngredientId} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900">{item.IngredientName}</div>
                          <div className="text-[10px] font-mono text-slate-400">{item.IngredientCode}</div>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                            {item.Category}
                          </span>
                          {item.IsVegetarian && (
                            <span className="inline-flex items-center gap-0.5 ml-1 text-emerald-600 text-[10px] font-bold">
                              <Leaf className="w-3 h-3" /> Chay
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center font-bold text-slate-600">
                          {item.DefaultUnit}
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-bold text-amber-600">
                          {item.CaloriesPer100g} kcal
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700">
                          {item.ProteinPer100g}g
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-slate-500 text-[11px]">
                          {item.CarbsPer100g}g / {item.FatPer100g}g
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">
                          {formatVND(item.AveragePriceVND)}
                        </td>

                        <td className="py-3 px-3">
                          {item.AllergenName ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-200">
                              <ShieldAlert className="w-3 h-3 text-rose-600" />
                              {item.AllergenName}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleOpenEditModal(item)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer"
                              title="Chỉnh sửa nguyên liệu"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => setDeleteConfirmItem(item)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Xóa nguyên liệu"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Thanh Phân Trang Chuẩn */}
            <div className="p-4 border-t border-slate-200/80 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
              <div className="flex items-center gap-2">
                <span>Hiển thị</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 font-bold text-slate-700 outline-hidden"
                >
                  <option value={10}>10 dòng</option>
                  <option value={20}>20 dòng</option>
                  <option value={50}>50 dòng</option>
                  <option value={100}>Tất cả ({totalCount})</option>
                </select>
                <span>trong tổng số <strong className="text-slate-800">{totalCount}</strong> nguyên liệu</span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold disabled:opacity-40 cursor-pointer"
                >
                  ← Trước
                </button>
                <span className="px-3 py-1 font-bold text-slate-700">
                  Trang {currentPage} / {totalPages || 1}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold disabled:opacity-40 cursor-pointer"
                >
                  Sau →
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ===================== TAB 2: DUYỆT NHÃN DỊ ỨNG TỰ NHẬP & QUY TẮC ĐỔI MÓN THAY THẾ ===================== */}
      {activeSubTab === 'allergens-swap' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* CỘT TRÁI (5/12): DANH SÁCH NHÃN DỊ ỨNG & DUYỆT TỪ KHÓA USER TỰ NHẬP (CUSTOM_*) */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  Danh Mục Nhãn Dị Ứng ({allergens.length})
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Bao gồm nhóm chuẩn Y tế & từ khóa <code className="text-rose-600 font-bold">CUSTOM_*</code> do User tự nhập
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAllergenForm({
                    allergenId: undefined,
                    allergenCode: '',
                    allergenName: '',
                    description: '',
                  });
                  setIsAllergenModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm nhãn
              </button>
            </div>

            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {allergens.map((alg) => {
                const isCustom = alg.AllergenCode?.startsWith('CUSTOM_');
                return (
                  <div
                    key={alg.AllergenId}
                    className={`p-3.5 rounded-2xl border flex items-start justify-between gap-3 transition-all ${isCustom
                        ? 'bg-amber-50/70 border-amber-300'
                        : 'bg-slate-50/70 border-slate-200/80'
                      }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900 text-xs">{alg.AllergenName}</span>
                        <span
                          className={`text-[10px] font-mono font-bold px-2 py-0.2 rounded-md ${isCustom
                              ? 'bg-amber-200 text-amber-900'
                              : 'bg-rose-100 text-rose-800'
                            }`}
                        >
                          {alg.AllergenCode}
                        </span>
                        {isCustom && (
                          <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-rose-600 text-white">
                            User tự nhập • Cần duyệt
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {alg.Description || 'Chưa có mô tả chi tiết cơ chế dị ứng'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setAllergenForm({
                            allergenId: alg.AllergenId,
                            allergenCode: isCustom
                              ? alg.AllergenName.toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 15) || alg.AllergenCode
                              : alg.AllergenCode,
                            allergenName: alg.AllergenName,
                            description:
                              alg.Description === 'Dị ứng do người dùng tự nhập'
                                ? 'Đã được Quản trị viên kiểm duyệt và chuẩn hóa vào danh mục dị ứng hệ thống'
                                : alg.Description || '',
                          });
                          setIsAllergenModalOpen(true);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer flex items-center gap-1 ${isCustom
                            ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>{isCustom ? 'Chuẩn hóa' : 'Sửa'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteAllergen(alg.AllergenId, alg.AllergenName)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Xóa nhãn dị ứng"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* CỘT PHẢI (7/12): BẢNG QUY TẮC HOÁN ĐỔI NGUYÊN LIỆU THAY THẾ AN TOÀN (SMART ALLERGEN SWAP) */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <Repeat className="w-4 h-4 text-emerald-600" />
                  Quy Tắc Đổi Nguyên Liệu Thay Thế An Toàn (Smart Allergen Swap)
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Cấu hình cặp nguyên liệu thay thế khi User bấm nút <strong>"🔄 Đổi nguyên liệu an toàn"</strong> trên trang Kho Món Ăn
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSubForm({
                    substitutionId: undefined,
                    allergenId: allergens[0]?.AllergenId || 1,
                    originalIngredientName: '',
                    substituteIngredientName: '',
                    nutritionComparison: '',
                  });
                  setIsSubModalOpen(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> + Thêm Quy Tắc Đổi Món
              </button>
            </div>

            {/* Bộ lọc theo Nhãn dị ứng + Gợi ý nhanh 1-Click */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-slate-600">Lọc theo nhóm dị ứng:</span>
                <select
                  value={subFilterAllergenId}
                  onChange={(e) => setSubFilterAllergenId(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                >
                  <option value="ALL">Tất cả ({substitutions.length})</option>
                  {allergens.map((a) => (
                    <option key={a.AllergenId} value={a.AllergenId}>
                      {a.AllergenName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { kw: 'tôm', orig: 'Tôm sú / Tôm thẻ', sub: 'Ức gà phi lê / Cá basa', note: 'Giữ nguyên ~24g đạm/100g, loại bỏ 100% giáp xác' },
                  { kw: 'đậu phộng', orig: 'Đậu phộng rang (Lạc)', sub: 'Mè rang / Hạt bí xanh', note: 'Giữ độ bùi & chất béo tốt, an toàn tuyệt đối' },
                  { kw: 'sữa', orig: 'Sữa tươi bò / Phô mai', sub: 'Sữa đậu nành không đường / Đậu hũ non', note: 'Không chứa Lactose, bổ sung đạm thực vật' },
                  { kw: 'trứng', orig: 'Trứng gà / Trứng vịt', sub: 'Đậu hũ non / Nấm đùi gà', note: 'Thay thế nguồn đạm mềm dễ tiêu hóa' },
                ].map((tpl, idx) => {
                  const matchedAllergen = allergens.find((a) =>
                    (a.AllergenName + ' ' + a.AllergenCode).toLowerCase().includes(tpl.kw)
                  );
                  if (!matchedAllergen) return null;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSubForm({
                          substitutionId: undefined,
                          allergenId: matchedAllergen.AllergenId,
                          originalIngredientName: tpl.orig,
                          substituteIngredientName: tpl.sub,
                          nutritionComparison: tpl.note,
                        });
                        setIsSubModalOpen(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-[11px] font-bold text-slate-700 hover:text-emerald-700 cursor-pointer"
                    >
                      + Mẫu: {tpl.orig.split('/')[0].trim()} → {tpl.sub.split('/')[0].trim()}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              {substitutions.filter((s) => subFilterAllergenId === 'ALL' || s.AllergenId === subFilterAllergenId).length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 italic">
                  Chưa có quy tắc đổi nguyên liệu thay thế nào cho bộ lọc này.
                </div>
              ) : (
                substitutions
                  .filter((s) => subFilterAllergenId === 'ALL' || s.AllergenId === subFilterAllergenId)
                  .map((sub) => (
                  <div
                    key={sub.SubstitutionId}
                    className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/90 hover:border-emerald-300 transition-all space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-200">
                        <ShieldAlert className="w-3 h-3 text-rose-600" />
                        Khi User dị ứng: {sub.AllergenName} ({sub.AllergenCode})
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSubForm({
                              substitutionId: sub.SubstitutionId,
                              allergenId: sub.AllergenId,
                              originalIngredientName: sub.OriginalIngredientName,
                              substituteIngredientName: sub.SubstituteIngredientName,
                              nutritionComparison: sub.NutritionComparison || '',
                            });
                            setIsSubModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSubstitution(sub.SubstitutionId)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center bg-white p-3 rounded-xl border border-slate-200/80">
                      <div className="sm:col-span-5">
                        <span className="text-[10px] text-rose-500 font-bold uppercase block">Nguyên liệu gây dị ứng</span>
                        <span className="text-xs font-black text-rose-900 line-through">
                          ⛔ {sub.OriginalIngredientName}
                        </span>
                      </div>
                      <div className="sm:col-span-1 flex justify-center">
                        <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                          <ArrowRight className="w-4 h-4" />
                        </div>
                      </div>
                      <div className="sm:col-span-5">
                        <span className="text-[10px] text-emerald-600 font-bold uppercase block">Nguyên liệu thay thế an toàn</span>
                        <span className="text-xs font-black text-emerald-800">
                          ✅ {sub.SubstituteIngredientName}
                        </span>
                      </div>
                    </div>

                    {sub.NutritionComparison && (
                      <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span><strong>Đánh giá dinh dưỡng:</strong> {sub.NutritionComparison}</span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA NHÃN DỊ ỨNG */}
      {isAllergenModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">
                {allergenForm.allergenId ? '🛡️ Chuẩn Hóa / Cập Nhật Nhãn Dị Ứng' : '➕ Thêm Nhãn Dị Ứng Mới'}
              </h3>
              <button onClick={() => setIsAllergenModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAllergen} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Mã định danh (Code) *</label>
                <input
                  type="text"
                  required
                  value={allergenForm.allergenCode}
                  onChange={(e) => setAllergenForm({ ...allergenForm, allergenCode: e.target.value.toUpperCase() })}
                  placeholder="VD: SESAME, MSG, SHELLFISH..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold uppercase"
                />
                <span className="text-[10px] text-slate-400">Đổi từ mã CUSTOM_* sang mã chuẩn để hoàn tất phê duyệt.</span>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tên nhóm dị ứng hiển thị cho User *</label>
                <input
                  type="text"
                  required
                  value={allergenForm.allergenName}
                  onChange={(e) => setAllergenForm({ ...allergenForm, allergenName: e.target.value })}
                  placeholder="VD: Mè (Vừng) & Dầu mè"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Mô tả y khoa / Ghi chú</label>
                <textarea
                  rows={2}
                  value={allergenForm.description}
                  onChange={(e) => setAllergenForm({ ...allergenForm, description: e.target.value })}
                  placeholder="Mô tả các thực phẩm liên quan cần cảnh báo..."
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAllergenModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                >
                  {isSubmitting ? 'Đang lưu...' : 'Lưu Nhãn Dị Ứng'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL THÊM / SỬA QUY TẮC ĐỔI NGUYÊN LIỆU THAY THẾ */}
      {isSubModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">
                🔄 Cấu Hình Quy Tắc Đổi Nguyên Liệu Thay Thế
              </h3>
              <button onClick={() => setIsSubModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSubstitution} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nhóm Dị Ứng Áp Dụng *</label>
                <select
                  value={subForm.allergenId}
                  onChange={(e) => setSubForm({ ...subForm, allergenId: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold text-rose-700"
                >
                  {allergens.map((a) => (
                    <option key={a.AllergenId} value={a.AllergenId}>
                      ⚠️ {a.AllergenName} ({a.AllergenCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-rose-700 mb-1">Nguyên liệu gốc (Gây dị ứng) *</label>
                  <input
                    type="text"
                    required
                    value={subForm.originalIngredientName}
                    onChange={(e) => setSubForm({ ...subForm, originalIngredientName: e.target.value })}
                    placeholder="VD: Tôm sú tươi / Cua biển"
                    className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/40 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-emerald-700 mb-1">Nguyên liệu thay thế an toàn *</label>
                  <input
                    type="text"
                    required
                    value={subForm.substituteIngredientName}
                    onChange={(e) => setSubForm({ ...subForm, substituteIngredientName: e.target.value })}
                    placeholder="VD: Ức gà phi lê tươi CP"
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/40 font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Ghi chú cân bằng Dinh dưỡng & Giá tiền</label>
                <input
                  type="text"
                  value={subForm.nutritionComparison}
                  onChange={(e) => setSubForm({ ...subForm, nutritionComparison: e.target.value })}
                  placeholder="VD: Giữ nguyên 32g Protein, tiết kiệm 12.000đ/phần, an toàn 100%"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSubModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  {isSubmitting ? 'Đang lưu...' : 'Lưu Quy Tắc'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL THÊM / CHỈNH SỬA NGUYÊN LIỆU */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">
                {editingItem ? '✏️ Cập Nhật Nguyên Liệu' : '✨ Thêm Mới Nguyên Liệu'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveIngredient} className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mã nguyên liệu *</label>
                  <input
                    type="text"
                    disabled={!!editingItem}
                    value={formData.ingredientCode}
                    onChange={(e) => setFormData({ ...formData, ingredientCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono disabled:opacity-60"
                    required
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tên nguyên liệu *</label>
                  <input
                    type="text"
                    value={formData.ingredientName}
                    onChange={(e) => setFormData({ ...formData, ingredientName: e.target.value })}
                    placeholder="VD: Ức gà phi lê CP"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Danh mục *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Thịt cá">Thịt cá</option>
                    <option value="Trứng sữa">Trứng sữa</option>
                    <option value="Rau củ">Rau củ</option>
                    <option value="Đồ khô & Tinh bột">Đồ khô & Tinh bột</option>
                    <option value="Gia vị">Gia vị</option>
                    <option value="Đồ chay">Đồ chay</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Đơn vị chuẩn *</label>
                  <select
                    value={formData.defaultUnit}
                    onChange={(e) => setFormData({ ...formData, defaultUnit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  >
                    <option value="g">gam (g)</option>
                    <option value="ml">mili-lít (ml)</option>
                    <option value="quả">quả (trứng)</option>
                    <option value="bìa">bìa (đậu)</option>
                    <option value="hộp">hộp</option>
                    <option value="bó">bó</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Giá tham khảo (VNĐ)</label>
                  <input
                    type="number"
                    value={formData.averagePriceVND}
                    onChange={(e) => setFormData({ ...formData, averagePriceVND: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-2">
                <p className="font-black text-amber-900 text-xs">🔥 Định mức Dinh Dưỡng per 100g (hoặc 1 đơn vị):</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-0.5">Calo (kcal)</label>
                    <input
                      type="number"
                      value={formData.caloriesPer100g}
                      onChange={(e) => setFormData({ ...formData, caloriesPer100g: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white font-bold font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-0.5">Đạm (Protein g)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData.proteinPer100g}
                      onChange={(e) => setFormData({ ...formData, proteinPer100g: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white font-bold font-mono text-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-0.5">Carbs (g)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData.carbsPer100g}
                      onChange={(e) => setFormData({ ...formData, carbsPer100g: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-0.5">Fat (Chất béo g)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData.fatPer100g}
                      onChange={(e) => setFormData({ ...formData, fatPer100g: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Gắn nhãn Dị ứng (Allergen)</label>
                  <select
                    value={formData.allergenId || ''}
                    onChange={(e) => setFormData({ ...formData, allergenId: e.target.value ? Number(e.target.value) : null })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-rose-700 font-semibold"
                  >
                    <option value="">Không chứa chất dị ứng</option>
                    {allergens.map((alg) => (
                      <option key={alg.AllergenId} value={alg.AllergenId}>
                        ⚠️ {alg.AllergenName} ({alg.AllergenCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="isVegetarianCheck"
                    checked={formData.isVegetarian}
                    onChange={(e) => setFormData({ ...formData, isVegetarian: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <label htmlFor="isVegetarianCheck" className="font-bold text-slate-800 cursor-pointer select-none">
                    🌱 Phù hợp thực đơn Ăn Chay (Vegetarian)
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Đang lưu...' : 'Lưu Thay Đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL XÁC NHẬN XÓA NGUYÊN LIỆU */}
      {deleteConfirmItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 text-center space-y-4 animate-in zoom-in-95 duration-200">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">Xác Nhận Xóa Nguyên Liệu?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Bạn có chắc chắn muốn xóa nguyên liệu <strong className="text-slate-800">{deleteConfirmItem.IngredientName}</strong>?
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setDeleteConfirmItem(null)}
                className="w-full py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={handleDeleteConfirm}
                className="w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md cursor-pointer"
              >
                Xác Nhận Xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
