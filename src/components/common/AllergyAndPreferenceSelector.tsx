import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  Search,
  Plus,
  X,
  Check,
  Sparkles,
  Info,
  Fish,
  Egg,
  Milk,
  Wheat,
  Leaf,
  Loader2
} from 'lucide-react';
import { FoodRestrictionItem, IngredientSearchResult, userService } from '../../services/userService';

// Preset các nhóm dị ứng nguy hiểm phổ biến
export const PRESET_ALLERGEN_GROUPS = [
  { id: 1, label: 'Hải sản có vỏ (Tôm, Cua, Sò)', code: 'SHELLFISH', icon: Fish, desc: 'Đạm Tropomyosin' },
  { id: 2, label: 'Đậu phộng (Lạc)', code: 'PEANUTS', icon: AlertTriangle, desc: 'Sốc phản vệ mạnh' },
  { id: 3, label: 'Sữa bò tươi (Lactose)', code: 'DAIRY', icon: Milk, desc: 'Không dung nạp Lactose' },
  { id: 4, label: 'Trứng gia cầm', code: 'EGGS', icon: Egg, desc: 'Lòng trắng trứng' },
  { id: 5, label: 'Gluten (Lúa mì)', code: 'GLUTEN', icon: Wheat, desc: 'Đạm Gluten bánh mì' },
  { id: 6, label: 'Đậu nành & Chế phẩm', code: 'SOY', icon: Leaf, desc: 'Đậu phụ, sữa đậu nành' },
  { id: 7, label: 'Thịt bò (Dị ứng đạm đỏ)', code: 'BEEF', icon: AlertTriangle, desc: 'Hội chứng Alpha-Gal' },
];

// Preset các nguyên liệu / gia vị kiêng cữ thường gặp
export const PRESET_DISLIKE_ITEMS = [
  'Hành lá',
  'Ngò rí (Rau mùi)',
  'Khổ qua (Mướp đắng)',
  'Mắm tôm',
  'Ớt cay nóng',
  'Tiêu đen',
  'Cần tây',
  'Sầu riêng',
  'Hành tây sống',
  'Mỡ heo',
];

/**
 * Hàm chuẩn hóa và chuyển đổi 2 chiều giữa Profile (allergies, dislikes) và FoodRestrictionItem[]
 * Giúp Onboarding và Cài đặt Dinh dưỡng luôn là Single Source of Truth, không bao giờ bị rỗng.
 */
export function buildRestrictionsFromProfile(
  allergies?: string[] | null,
  dislikes?: string[] | null,
  existingRestrictions?: FoodRestrictionItem[] | null
): FoodRestrictionItem[] {
  // Nếu existingRestrictions đã có dữ liệu, bảo lưu và kiểm tra hợp nhất thêm nếu thiếu
  if (Array.isArray(existingRestrictions) && existingRestrictions.length > 0) {
    const list = existingRestrictions.map((r) => ({ ...r }));

    const allergyList = Array.isArray(allergies) ? allergies : [];
    for (const a of allergyList) {
      if (!a || !a.trim()) continue;
      const cleanA = a.trim();
      const exists = list.some(
        (r) =>
          r.restrictionType === 'ALLERGY' &&
          (r.displayName?.toLowerCase() === cleanA.toLowerCase() ||
            r.customKeyword?.toLowerCase() === cleanA.toLowerCase() ||
            r.allergenGroupName?.toLowerCase() === cleanA.toLowerCase())
      );
      if (!exists) {
        const preset = PRESET_ALLERGEN_GROUPS.find(
          (p) =>
            p.label.toLowerCase().includes(cleanA.toLowerCase()) ||
            cleanA.toLowerCase().includes(p.label.toLowerCase()) ||
            p.code.toLowerCase() === cleanA.toLowerCase()
        );
        if (preset) {
          list.push({
            allergenGroupId: preset.id,
            allergenGroupName: preset.label,
            allergenCode: preset.code,
            displayName: preset.label,
            restrictionType: 'ALLERGY',
            severityLevel: 'Critical',
          });
        } else {
          list.push({
            customKeyword: cleanA,
            displayName: cleanA,
            restrictionType: 'ALLERGY',
            severityLevel: 'Critical',
          });
        }
      }
    }

    const dislikeList = Array.isArray(dislikes) ? dislikes : [];
    for (const d of dislikeList) {
      if (!d || !d.trim()) continue;
      const cleanD = d.trim();
      const exists = list.some(
        (r) =>
          r.restrictionType === 'DISLIKE' &&
          (r.displayName?.toLowerCase() === cleanD.toLowerCase() ||
            r.customKeyword?.toLowerCase() === cleanD.toLowerCase())
      );
      if (!exists) {
        list.push({
          customKeyword: cleanD,
          displayName: cleanD,
          restrictionType: 'DISLIKE',
          severityLevel: 'Medium',
        });
      }
    }

    return list;
  }

  // Nếu existingRestrictions rỗng hoặc chưa có, tái tạo từ mảng allergies và dislikes
  const list: FoodRestrictionItem[] = [];
  const allergyCodeMap: Record<string, string> = {
    seafood_shell: 'Hải sản có vỏ (Tôm, Cua, Sò)',
    peanuts: 'Đậu phộng (Lạc)',
    dairy: 'Sữa bò tươi (Lactose)',
    egg: 'Trứng gia cầm',
    gluten: 'Gluten (Lúa mì)',
    soy: 'Đậu nành & Chế phẩm',
    beef: 'Thịt bò (Dị ứng đạm đỏ)',
  };

  const allergyList = Array.isArray(allergies) ? allergies : [];
  for (const a of allergyList) {
    if (!a || !a.trim()) continue;
    const resolvedName = allergyCodeMap[a.trim()] || a.trim();
    const preset = PRESET_ALLERGEN_GROUPS.find(
      (p) =>
        p.label.toLowerCase().includes(resolvedName.toLowerCase()) ||
        resolvedName.toLowerCase().includes(p.label.toLowerCase()) ||
        p.code.toLowerCase() === a.trim().toLowerCase()
    );
    if (preset) {
      list.push({
        allergenGroupId: preset.id,
        allergenGroupName: preset.label,
        allergenCode: preset.code,
        displayName: preset.label,
        restrictionType: 'ALLERGY',
        severityLevel: 'Critical',
      });
    } else {
      list.push({
        customKeyword: resolvedName,
        displayName: resolvedName,
        restrictionType: 'ALLERGY',
        severityLevel: 'Critical',
      });
    }
  }

  const dislikeList = Array.isArray(dislikes) ? dislikes : [];
  for (const d of dislikeList) {
    if (!d || !d.trim()) continue;
    const cleanD = d.trim();
    list.push({
      customKeyword: cleanD,
      displayName: cleanD,
      restrictionType: 'DISLIKE',
      severityLevel: 'Medium',
    });
  }

  return list;
}

interface AllergyAndPreferenceSelectorProps {
  restrictions: FoodRestrictionItem[];
  onChange: (updatedRestrictions: FoodRestrictionItem[]) => void;
  showSaveButton?: boolean;
  onSave?: () => Promise<void>;
  isSaving?: boolean;
  className?: string;
}

export const AllergyAndPreferenceSelector: React.FC<AllergyAndPreferenceSelectorProps> = ({
  restrictions,
  onChange,
  showSaveButton = false,
  onSave,
  isSaving = false,
  className = '',
}) => {
  // Input tìm kiếm / nhập dị ứng tùy chỉnh
  const [customAllergyInput, setCustomAllergyInput] = useState<string>('');
  const [allergySuggestions, setAllergySuggestions] = useState<IngredientSearchResult[]>([]);
  const [isSearchingAllergy, setIsSearchingAllergy] = useState<boolean>(false);
  const [isAllergyDropdownOpen, setIsAllergyDropdownOpen] = useState<boolean>(false);
  const allergyDropdownRef = useRef<HTMLDivElement>(null);

  // Input nhập gia vị / nguyên liệu không thích
  const [customDislikeInput, setCustomDislikeInput] = useState<string>('');
  const [dislikeSuggestions, setDislikeSuggestions] = useState<IngredientSearchResult[]>([]);
  const [isSearchingDislike, setIsSearchingDislike] = useState<boolean>(false);
  const [isDislikeDropdownOpen, setIsDislikeDropdownOpen] = useState<boolean>(false);
  const dislikeDropdownRef = useRef<HTMLDivElement>(null);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (allergyDropdownRef.current && !allergyDropdownRef.current.contains(e.target as Node)) {
        setIsAllergyDropdownOpen(false);
      }
      if (dislikeDropdownRef.current && !dislikeDropdownRef.current.contains(e.target as Node)) {
        setIsDislikeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced search cho ô Dị ứng
  useEffect(() => {
    const q = customAllergyInput.trim();
    if (!q || q.length < 2) {
      setAllergySuggestions([]);
      setIsSearchingAllergy(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingAllergy(true);
      try {
        const res = await userService.searchIngredients(q);
        if (res && res.success && Array.isArray(res.data)) {
          setAllergySuggestions(res.data);
          setIsAllergyDropdownOpen(true);
        }
      } catch {
        setAllergySuggestions([]);
      } finally {
        setIsSearchingAllergy(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [customAllergyInput]);

  // Debounced search cho ô Không thích
  useEffect(() => {
    const q = customDislikeInput.trim();
    if (!q || q.length < 2) {
      setDislikeSuggestions([]);
      setIsSearchingDislike(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingDislike(true);
      try {
        const res = await userService.searchIngredients(q);
        if (res && res.success && Array.isArray(res.data)) {
          setDislikeSuggestions(res.data);
          setIsDislikeDropdownOpen(true);
        }
      } catch {
        setDislikeSuggestions([]);
      } finally {
        setIsSearchingDislike(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [customDislikeInput]);

  // Danh sách các mục Dị ứng và Không thích đang kích hoạt
  const activeAllergies = restrictions.filter((r) => r.restrictionType === 'ALLERGY');
  const activeDislikes = restrictions.filter((r) => r.restrictionType === 'DISLIKE');

  // Toggle Preset Allergen
  const handleTogglePresetAllergen = (preset: typeof PRESET_ALLERGEN_GROUPS[0]) => {
    const exists = activeAllergies.find((r) => r.allergenGroupId === preset.id || r.displayName.toLowerCase() === preset.label.toLowerCase());
    if (exists) {
      onChange(restrictions.filter((r) => r !== exists));
    } else {
      const newItem: FoodRestrictionItem = {
        allergenGroupId: preset.id,
        allergenCode: preset.code,
        allergenGroupName: preset.label,
        displayName: preset.label,
        restrictionType: 'ALLERGY',
        severityLevel: 'Critical',
      };
      onChange([...restrictions, newItem]);
    }
  };

  // Thêm Dị ứng từ gợi ý DB
  const handleSelectAllergySuggestion = (ing: IngredientSearchResult) => {
    const exists = activeAllergies.find((r) => r.ingredientId === ing.IngredientId || r.displayName.toLowerCase() === ing.IngredientName.toLowerCase());
    if (!exists) {
      const newItem: FoodRestrictionItem = {
        ingredientId: ing.IngredientId,
        ingredientName: ing.IngredientName,
        allergenGroupId: ing.AllergenId ?? null,
        displayName: ing.IngredientName,
        restrictionType: 'ALLERGY',
        severityLevel: 'Critical',
      };
      onChange([...restrictions, newItem]);
    }
    setCustomAllergyInput('');
    setIsAllergyDropdownOpen(false);
  };

  // Thêm Dị ứng tự gõ (CustomKeyword)
  const handleAddCustomAllergy = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = customAllergyInput.trim();
    if (!val) return;

    // Kiểm tra xem đã có chưa
    const exists = activeAllergies.find((r) => r.displayName.toLowerCase() === val.toLowerCase() || r.customKeyword?.toLowerCase() === val.toLowerCase());
    if (!exists) {
      // Kiểm tra xem từ khóa có trùng với preset không
      const matchedPreset = PRESET_ALLERGEN_GROUPS.find((p) => p.label.toLowerCase().includes(val.toLowerCase()) || val.toLowerCase().includes(p.label.toLowerCase()));
      if (matchedPreset) {
        handleTogglePresetAllergen(matchedPreset);
      } else {
        const newItem: FoodRestrictionItem = {
          customKeyword: val,
          displayName: val,
          restrictionType: 'ALLERGY',
          severityLevel: 'Critical',
        };
        onChange([...restrictions, newItem]);
      }
    }
    setCustomAllergyInput('');
    setIsAllergyDropdownOpen(false);
  };

  // Toggle Preset Dislike
  const handleTogglePresetDislike = (itemName: string) => {
    const exists = activeDislikes.find((r) => r.displayName.toLowerCase() === itemName.toLowerCase() || r.customKeyword?.toLowerCase() === itemName.toLowerCase());
    if (exists) {
      onChange(restrictions.filter((r) => r !== exists));
    } else {
      const newItem: FoodRestrictionItem = {
        customKeyword: itemName,
        displayName: itemName,
        restrictionType: 'DISLIKE',
        severityLevel: 'Medium',
      };
      onChange([...restrictions, newItem]);
    }
  };

  // Thêm Dislike từ gợi ý DB
  const handleSelectDislikeSuggestion = (ing: IngredientSearchResult) => {
    const exists = activeDislikes.find((r) => r.ingredientId === ing.IngredientId || r.displayName.toLowerCase() === ing.IngredientName.toLowerCase());
    if (!exists) {
      const newItem: FoodRestrictionItem = {
        ingredientId: ing.IngredientId,
        ingredientName: ing.IngredientName,
        displayName: ing.IngredientName,
        restrictionType: 'DISLIKE',
        severityLevel: 'Medium',
      };
      onChange([...restrictions, newItem]);
    }
    setCustomDislikeInput('');
    setIsDislikeDropdownOpen(false);
  };

  // Thêm Dislike tự gõ
  const handleAddCustomDislike = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const val = customDislikeInput.trim();
    if (!val) return;

    const exists = activeDislikes.find((r) => r.displayName.toLowerCase() === val.toLowerCase() || r.customKeyword?.toLowerCase() === val.toLowerCase());
    if (!exists) {
      const newItem: FoodRestrictionItem = {
        customKeyword: val,
        displayName: val,
        restrictionType: 'DISLIKE',
        severityLevel: 'Medium',
      };
      onChange([...restrictions, newItem]);
    }
    setCustomDislikeInput('');
    setIsDislikeDropdownOpen(false);
  };

  // Xóa một restriction
  const handleRemoveRestriction = (target: FoodRestrictionItem) => {
    onChange(restrictions.filter((r) => r !== target));
  };

  return (
    <div className={`space-y-6 ${className}`}>
      
      {/* ========================================================================= */}
      {/* MỨC ĐỘ 1: DỊ ỨNG NGUY HIỂM (CẤM TUYỆT ĐỐI - MÀU ĐỎ ROSE-600) */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border-2 border-rose-300 bg-rose-50/40 p-4 sm:p-5 space-y-4 shadow-xs">
        
        {/* Banner cảnh báo Đỏ nổi bật */}
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-600 text-white shadow-xs">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-rose-100" />
          <div className="space-y-0.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-rose-50 flex items-center gap-1.5">
              <span>MỨC ĐỘ 1 - DỊ ỨNG NGUY HIỂM (CẤM TUYỆT ĐỐI)</span>
              <span className="text-[10px] bg-rose-800/80 px-2 py-0.2 rounded-full border border-rose-400/50">
                Chặn 100%
              </span>
            </h4>
            <p className="text-xs text-rose-100 leading-relaxed font-medium">
              Hệ thống sẽ <strong>loại bỏ triệt để</strong> các món ăn chứa thành phần này khỏi Thực đơn tuần, Gợi ý AI, và cảnh báo khẩn cấp nếu bạn tìm kiếm món đó trong Kho món ăn.
            </p>
          </div>
        </div>

        {/* 1.1 Khu vực chọn nhanh (Preset Pills) */}
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-2">
            1. Các nhóm dị ứng thường gặp (Bấm để kích hoạt cấm):
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
            {PRESET_ALLERGEN_GROUPS.map((preset) => {
              const isSelected = activeAllergies.some((r) => r.allergenGroupId === preset.id || r.displayName.toLowerCase() === preset.label.toLowerCase());
              const Icon = preset.icon;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleTogglePresetAllergen(preset)}
                  className={`p-2.5 rounded-xl border text-left transition-all flex items-start justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-rose-600 border-rose-700 text-white shadow-sm ring-2 ring-rose-400/40'
                      : 'bg-white border-slate-200/90 text-slate-700 hover:border-rose-300 hover:bg-rose-50/50'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-rose-100' : 'text-rose-600'}`} />
                      <span className="text-xs font-bold leading-tight">{preset.label}</span>
                    </div>
                    <span className={`text-[10px] block ${isSelected ? 'text-rose-200' : 'text-slate-500'}`}>
                      {preset.desc}
                    </span>
                  </div>
                  <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                    isSelected ? 'bg-white text-rose-700' : 'border border-slate-300 text-slate-400'
                  }`}>
                    {isSelected ? '✓' : '+'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 1.2 Ô NHẬP DỊ ỨNG TÙY CHỈNH (AUTOCOMPLETE + FREE-TEXT INPUT BẮT BUỘC) */}
        <div className="pt-2 border-t border-rose-200/70">
          <label className="block text-xs font-bold text-slate-800 mb-1">
            2. Không có món bạn dị ứng ở trên? Hãy tự gõ tên nguyên liệu / món ăn:
          </label>
          <p className="text-[11px] text-slate-500 mb-2">
            Ví dụ: <strong>Nhộng tằm, Mắm tôm, Dứa (Thơm), Đu đủ, Măng tươi, Nhộng ong...</strong> Hệ thống sẽ lưu chính xác từ khóa tùy chỉnh và quét an toàn kép không bao giờ để lọt.
          </p>

          <div ref={allergyDropdownRef} className="relative">
            <form onSubmit={handleAddCustomAllergy} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customAllergyInput}
                  onChange={(e) => setCustomAllergyInput(e.target.value)}
                  onFocus={() => {
                    if (allergySuggestions.length > 0) setIsAllergyDropdownOpen(true);
                  }}
                  placeholder="Gõ tên món/nguyên liệu bạn bị dị ứng (VD: Nhộng tằm, Dứa, Mắm tôm)..."
                  className="w-full pl-9 pr-8 py-2.5 text-xs font-medium text-slate-800 bg-white border border-rose-300 rounded-xl focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20 focus:outline-none"
                />
                {isSearchingAllergy && (
                  <Loader2 className="w-3.5 h-3.5 text-rose-500 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
                )}
              </div>
              <button
                type="submit"
                disabled={!customAllergyInput.trim()}
                className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-95 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>+ Thêm vào danh sách Cấm</span>
              </button>
            </form>

            {/* Dropdown gợi ý nguyên liệu từ DB nếu có */}
            {isAllergyDropdownOpen && allergySuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-rose-200 rounded-xl shadow-lg z-30 max-h-56 overflow-y-auto divide-y divide-slate-100">
                <div className="p-2 bg-rose-50/70 text-[10px] font-bold text-rose-800 uppercase tracking-wider flex items-center justify-between">
                  <span>Khớp nguyên liệu trong Cơ sở dữ liệu:</span>
                  <span className="text-slate-500 lowercase font-normal">bấm để chọn</span>
                </div>
                {allergySuggestions.map((item) => (
                  <button
                    key={item.IngredientId}
                    type="button"
                    onClick={() => handleSelectAllergySuggestion(item)}
                    className="w-full px-3 py-2 text-left hover:bg-rose-50 text-xs flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-slate-800">{item.IngredientName}</span>
                      <span className="text-[11px] text-slate-500 ml-2">({item.Category})</span>
                    </div>
                    {item.AllergenName ? (
                      <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                        {item.AllergenName}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                        ID: {item.IngredientId}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 1.3 Danh sách các thẻ Dị Ứng đang cấm */}
          <div className="mt-3">
            <span className="text-xs font-bold text-rose-900 block mb-1.5">
              Đang cấm tuyệt đối ({activeAllergies.length} thành phần):
            </span>
            <div className="flex flex-wrap gap-2">
              {activeAllergies.map((item, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-900 text-xs font-bold shadow-2xs animate-in zoom-in-95 duration-150"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>{item.displayName}</span>
                  {item.customKeyword && (
                    <span className="text-[9px] bg-rose-200/80 text-rose-800 px-1 py-0.2 rounded font-semibold">
                      Tự nhập
                    </span>
                  )}
                  {item.ingredientId && (
                    <span className="text-[9px] bg-white text-rose-700 px-1 py-0.2 rounded font-semibold border border-rose-200">
                      Nguyên liệu DB
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveRestriction(item)}
                    className="p-0.5 hover:bg-rose-200 text-rose-600 hover:text-rose-900 rounded-full transition-colors cursor-pointer ml-0.5"
                    title={`Xóa bỏ cấm dị ứng với ${item.displayName}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
              {activeAllergies.length === 0 && (
                <span className="text-xs text-slate-500 italic py-1">
                  Chưa chọn thành phần dị ứng nào.
                </span>
              )}
            </div>
          </div>

        </div>

      </div>

      {/* ========================================================================= */}
      {/* MỨC ĐỘ 2: NGUYÊN LIỆU / GIA VỊ KHÔNG THÍCH ĂN (HẠN CHẾ & CẢNH BÁO - MÀU VÀNG CAM) */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/40 p-4 sm:p-5 space-y-4 shadow-xs">
        
        {/* Banner Cảnh báo Vàng */}
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-500 text-white shadow-xs">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-100" />
          <div className="space-y-0.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-amber-50 flex items-center gap-1.5">
              <span>MỨC ĐỘ 2 - NGUYÊN LIỆU / GIA VỊ KHÔNG THÍCH ĂN (HẠN CHẾ & CẢNH BÁO)</span>
              <span className="text-[10px] bg-amber-700/80 px-2 py-0.2 rounded-full border border-amber-300/40">
                Khẩu vị riêng
              </span>
            </h4>
            <p className="text-xs text-amber-100 leading-relaxed font-medium">
              Không gây nguy hiểm tính mạng nhưng không hợp khẩu vị. Hệ thống sẽ <strong>hiển thị nhãn cảnh báo vàng</strong> trên thẻ món ăn và ghi chú cách bỏ qua/thay thế gia vị khi nấu.
            </p>
          </div>
        </div>

        {/* 2.1 Chọn nhanh các gia vị kiêng cữ */}
        <div>
          <label className="block text-xs font-bold text-slate-800 mb-2">
            1. Các loại gia vị & rau thơm thường kiêng (Bấm để chọn nhanh):
          </label>
          <div className="flex flex-wrap gap-2">
            {PRESET_DISLIKE_ITEMS.map((item) => {
              const isSelected = activeDislikes.some((r) => r.displayName.toLowerCase() === item.toLowerCase() || r.customKeyword?.toLowerCase() === item.toLowerCase());
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleTogglePresetDislike(item)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-amber-600 border-amber-700 text-white shadow-xs ring-1 ring-amber-400'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300 hover:bg-amber-50/60'
                  }`}
                >
                  <span>{item}</span>
                  <span className={`text-[10px] ${isSelected ? 'text-amber-100' : 'text-slate-400'}`}>
                    {isSelected ? '✓' : '+'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2.2 Ô nhập nguyên liệu không thích tự do */}
        <div className="pt-2 border-t border-amber-200/70">
          <label className="block text-xs font-bold text-slate-800 mb-1">
            2. Tự gõ các nguyên liệu khác bạn không thích ăn:
          </label>
          <p className="text-[11px] text-slate-500 mb-2">
            Ví dụ: <strong>Súp lơ trắng, cà rốt, nấm hương, mướp hương, củ cải trắng...</strong>
          </p>

          <div ref={dislikeDropdownRef} className="relative">
            <form onSubmit={handleAddCustomDislike} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customDislikeInput}
                  onChange={(e) => setCustomDislikeInput(e.target.value)}
                  onFocus={() => {
                    if (dislikeSuggestions.length > 0) setIsDislikeDropdownOpen(true);
                  }}
                  placeholder="Gõ tên nguyên liệu bạn không thích (VD: Mướp hương, Cà rốt)..."
                  className="w-full pl-9 pr-8 py-2.5 text-xs font-medium text-slate-800 bg-white border border-amber-300 rounded-xl focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none"
                />
                {isSearchingDislike && (
                  <Loader2 className="w-3.5 h-3.5 text-amber-500 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
                )}
              </div>
              <button
                type="submit"
                disabled={!customDislikeInput.trim()}
                className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 active:scale-95 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>+ Thêm không thích</span>
              </button>
            </form>

            {/* Dropdown gợi ý DB */}
            {isDislikeDropdownOpen && dislikeSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-amber-200 rounded-xl shadow-lg z-30 max-h-56 overflow-y-auto divide-y divide-slate-100">
                <div className="p-2 bg-amber-50/70 text-[10px] font-bold text-amber-800 uppercase tracking-wider flex items-center justify-between">
                  <span>Khớp nguyên liệu trong Cơ sở dữ liệu:</span>
                  <span className="text-slate-500 lowercase font-normal">bấm để chọn</span>
                </div>
                {dislikeSuggestions.map((item) => (
                  <button
                    key={item.IngredientId}
                    type="button"
                    onClick={() => handleSelectDislikeSuggestion(item)}
                    className="w-full px-3 py-2 text-left hover:bg-amber-50 text-xs flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-slate-800">{item.IngredientName}</span>
                      <span className="text-[11px] text-slate-500 ml-2">({item.Category})</span>
                    </div>
                    <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                      ID: {item.IngredientId}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2.3 Danh sách các nguyên liệu không thích đã chọn */}
          <div className="mt-3">
            <span className="text-xs font-bold text-amber-900 block mb-1.5">
              Đang hạn chế khẩu vị ({activeDislikes.length} nguyên liệu):
            </span>
            <div className="flex flex-wrap gap-2">
              {activeDislikes.map((item, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold shadow-2xs animate-in zoom-in-95 duration-150"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>{item.displayName}</span>
                  {item.customKeyword && (
                    <span className="text-[9px] bg-amber-200/80 text-amber-800 px-1 py-0.2 rounded font-semibold">
                      Tự gõ
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveRestriction(item)}
                    className="p-0.5 hover:bg-amber-200 text-amber-700 hover:text-amber-900 rounded-full transition-colors cursor-pointer ml-0.5"
                    title={`Bỏ hạn chế với ${item.displayName}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
              {activeDislikes.length === 0 && (
                <span className="text-xs text-slate-500 italic py-1">
                  Chưa có nguyên liệu kiêng cữ nào.
                </span>
              )}
            </div>
          </div>

        </div>

      </div>

      {/* Nút lưu nhanh nếu được yêu cầu */}
      {showSaveButton && onSave && (
        <div className="flex items-center justify-end pt-2">
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang lưu vào SQL Server...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Lưu Hồ Sơ An Toàn Thực Phẩm</span>
              </>
            )}
          </button>
        </div>
      )}

    </div>
  );
};
