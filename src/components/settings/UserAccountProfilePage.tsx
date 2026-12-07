import React, { useEffect, useRef, useState } from 'react';
import {
  User,
  Mail,
  Phone,
  Calendar,
  LogOut,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Camera,
  Trash2,
  Flame,
  Dumbbell,
  Wallet,
  Scale,
  ShieldAlert,
  Leaf,
  SlidersHorizontal,
  ArrowRight,
  HeartPulse,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { userService, AccountInfoData } from '../../services/userService';
import { getInitialsFromName } from '../admin/AdminAccountProfilePage';

interface UserAccountProfilePageProps {
  onNavigateTab?: (tabId: any) => void;
}

function resizeImageToDataUrl(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng hình ảnh không hợp lệ.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ xử lý ảnh.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const UserAccountProfilePage: React.FC<UserAccountProfilePageProps> = ({
  onNavigateTab,
}) => {
  const { currentUser, userProfile, budget, formatVND, setAuthUser, logoutUser } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [account, setAccount] = useState<AccountInfoData | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [fullName, setFullName] = useState(currentUser?.fullName || userProfile.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phoneNumber, setPhoneNumber] = useState(currentUser?.phoneNumber || '');
  const [avatarUrl, setAvatarUrl] = useState<string>(currentUser?.avatarUrl || '');

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    userService.getAccount().then((data) => {
      if (!mounted || !data) return;
      setAccount(data);
      setFullName(data.fullName || '');
      setEmail(data.email || '');
      setPhoneNumber(data.phoneNumber || '');
      setAvatarUrl(data.avatarUrl || '');

      if (
        currentUser &&
        (currentUser.fullName !== data.fullName ||
          currentUser.email !== data.email ||
          (currentUser.phoneNumber || '') !== (data.phoneNumber || '') ||
          (currentUser.avatarUrl || '') !== (data.avatarUrl || ''))
      ) {
        setAuthUser({
          ...currentUser,
          fullName: data.fullName,
          email: data.email,
          phoneNumber: data.phoneNumber || undefined,
          avatarUrl: data.avatarUrl || undefined,
        });
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', message: 'Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WEBP).' });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setFeedback({ type: 'error', message: 'Kích thước ảnh tối đa là 8MB.' });
      return;
    }

    try {
      const croppedDataUrl = await resizeImageToDataUrl(file, 256);
      setAvatarUrl(croppedDataUrl);
      setFeedback(null);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Không thể tải ảnh đại diện.' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phoneNumber.trim();

    if (cleanName.length < 2) {
      setFeedback({ type: 'error', message: 'Vui lòng nhập họ và tên hợp lệ (tối thiểu 2 ký tự).' });
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFeedback({ type: 'error', message: 'Vui lòng nhập địa chỉ Email hợp lệ.' });
      return;
    }
    if (cleanPhone && !/^[0-9+\s.-]{8,15}$/.test(cleanPhone)) {
      setFeedback({ type: 'error', message: 'Số điện thoại không hợp lệ (gồm 8 – 15 chữ số).' });
      return;
    }

    setIsSaving(true);
    try {
      const res = await userService.updateAccount({
        fullName: cleanName,
        email: cleanEmail,
        phoneNumber: cleanPhone,
        avatarUrl: avatarUrl || null,
      });

      if (res.success && res.data) {
        setAccount(res.data);
        setFullName(res.data.fullName);
        setEmail(res.data.email);
        setPhoneNumber(res.data.phoneNumber || '');
        setAvatarUrl(res.data.avatarUrl || '');

        if (currentUser) {
          setAuthUser({
            ...currentUser,
            fullName: res.data.fullName,
            email: res.data.email,
            phoneNumber: res.data.phoneNumber || undefined,
            avatarUrl: res.data.avatarUrl || undefined,
            accessToken: res.data.accessToken || currentUser.accessToken,
          });
        }

        setFeedback({
          type: 'success',
          message: res.message || 'Đã lưu thay đổi hồ sơ thành công!',
        });
      }
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Không thể lưu thay đổi hồ sơ. Vui lòng kiểm tra kết nối máy chủ.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    logoutUser();
    onNavigateTab?.('login');
  };

  const displayFullName =
    fullName.trim() || account?.fullName || currentUser?.fullName || userProfile.name || 'Người dùng';
  const displayEmail = email.trim() || account?.email || currentUser?.email || '';
  const createdDateStr = account?.createdAt
    ? new Date(account.createdAt).toLocaleDateString('vi-VN')
    : null;

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* 1. BANNER CÁ NHÂN HÓA PHONG CÁCH SỐNG KHỎE SMARTMEAL */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Ảnh bìa Gradient tươi sáng dành riêng cho Người dùng */}
        <div className="h-28 sm:h-36 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 relative overflow-hidden">
          <div className="absolute -top-12 -right-12 w-56 h-56 rounded-full bg-white/15 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-16 left-1/4 w-64 h-64 rounded-full bg-emerald-300/25 blur-2xl pointer-events-none" />
          <div className="absolute top-4 right-5 hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-white text-xs font-bold">
            <HeartPulse className="w-3.5 h-3.5" />
            <span>Hành trình Ăn sạch &amp; Sống khỏe</span>
          </div>
        </div>

        {/* Cụm Avatar nổi + Tên & Nhãn mục tiêu dinh dưỡng cá nhân */}
        <div className="px-6 sm:px-8 pb-6 sm:pb-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5 min-w-0">
              {/* Khung Avatar tròn viền trắng nổi bật */}
              <div className="relative self-start shrink-0 group">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Bấm để thay đổi ảnh đại diện"
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-black text-2xl sm:text-3xl flex items-center justify-center ring-4 ring-white shadow-lg cursor-pointer relative"
                >
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayFullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{getInitialsFromName(displayFullName)}</span>
                  )}
                  <span className="absolute inset-0 bg-slate-900/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Camera className="w-6 h-6 text-white" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Thay đổi ảnh đại diện"
                  className="absolute bottom-0.5 right-0.5 w-8 h-8 rounded-full bg-emerald-600 hover:bg-emerald-700 border-2 border-white shadow-md text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </div>

              {/* Tên + Các huy hiệu lối sống của riêng User */}
              <div className="min-w-0 pb-0.5 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900 truncate">
                    {displayFullName}
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                    <Dumbbell className="w-3 h-3" />
                    Mục tiêu: {userProfile.nutritionGoalLabel}
                  </span>
                  {userProfile.lunarVegetarian?.enabled && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/80">
                      <Leaf className="w-3 h-3" />
                      Ăn chay Âm lịch
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-500 font-medium">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    {displayEmail}
                  </span>
                  {createdDateStr && (
                    <span className="inline-flex items-center gap-1.5 text-slate-400">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      Đồng hành từ {createdDateStr}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Nút Đổi / Gỡ ảnh đại diện */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200/80 text-emerald-700 text-xs font-bold transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Đổi ảnh đại diện</span>
              </button>

              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  title="Gỡ ảnh đại diện"
                  className="p-2.5 rounded-2xl bg-slate-50 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. LƯỚI BENTO 2 CỘT DÀNH RIÊNG CHO NGƯỜI DÙNG */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* CỘT TRÁI (7 CỘT): BIỂU MẪU THÔNG TIN LIÊN HỆ CÁ NHÂN */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 sm:p-7 space-y-5"
        >
          <div className="pb-3.5 border-b border-slate-100">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              Thông tin liên hệ của bạn
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cập nhật họ tên, số điện thoại và địa chỉ Gmail dùng để đồng bộ thực đơn &amp; lịch đi chợ.
            </p>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center gap-2.5 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Họ và tên */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Họ và tên
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nhập họ và tên của bạn"
                    required
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50/70 focus:bg-white border border-slate-200/90 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 text-sm font-semibold text-slate-800 outline-none transition-all"
                  />
                </div>
              </div>

              {/* Số điện thoại */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  Số điện thoại
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="Chưa cập nhật — nhập SĐT"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50/70 focus:bg-white border border-slate-200/90 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 text-sm font-semibold text-slate-800 outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Địa chỉ Gmail */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                Địa chỉ Gmail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tenban@gmail.com"
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50/70 focus:bg-white border border-slate-200/90 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 text-sm font-semibold text-slate-800 outline-none transition-all"
                />
              </div>
            </div>
          </div>

          {/* Nút hành động */}
          <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100/80 border border-rose-200/80 text-rose-600 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Đăng xuất</span>
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-emerald-600/20 transition-all active:scale-[0.99] cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Lưu thay đổi hồ sơ</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* CỘT PHẢI (5 CỘT): TÓM TẮT THỂ TRẠNG, MACRO & AN TOÀN DỊ ỨNG CỦA NGƯỜI DÙNG */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Hồ sơ Dinh dưỡng của tôi
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Định mức cá nhân hóa đang áp dụng cho thực đơn
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
          </div>

          {/* 3 Ô chỉ số cốt lõi */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-3 rounded-2xl bg-orange-50/70 border border-orange-100">
              <span className="text-[10px] font-bold text-orange-600 uppercase flex items-center justify-center gap-1">
                <Flame className="w-3 h-3" />
                Calo/ngày
              </span>
              <p className="text-sm sm:text-base font-black text-slate-900 mt-1">
                {userProfile.targetCalories}
                <span className="text-[10px] font-semibold text-slate-500 ml-0.5">kcal</span>
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100">
              <span className="text-[10px] font-bold text-emerald-700 uppercase flex items-center justify-center gap-1">
                <Dumbbell className="w-3 h-3" />
                Đạm/ngày
              </span>
              <p className="text-sm sm:text-base font-black text-slate-900 mt-1">
                {userProfile.macros.proteinG}
                <span className="text-[10px] font-semibold text-slate-500 ml-0.5">g</span>
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-teal-50/70 border border-teal-100">
              <span className="text-[10px] font-bold text-teal-700 uppercase flex items-center justify-center gap-1">
                <Wallet className="w-3 h-3" />
                Ví tuần
              </span>
              <p className="text-xs sm:text-sm font-black text-slate-900 mt-1 truncate">
                {formatVND(budget.weeklyBudget)}
              </p>
            </div>
          </div>

          {/* Thể trạng cơ thể */}
          <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/70 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <Scale className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-slate-800">
                  {userProfile.gender} • {userProfile.age} tuổi • {userProfile.heightCm} cm
                </p>
                <p className="text-slate-500 mt-0.5">
                  Hiện tại <strong className="text-slate-700">{userProfile.currentWeightKg} kg</strong> → Mục tiêu{' '}
                  <strong className="text-emerald-700">{userProfile.targetWeightKg} kg</strong>
                </p>
              </div>
            </div>
          </div>

          {/* Bộ lọc dị ứng thực phẩm */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
              Thực phẩm dị ứng đang khóa cứng
            </span>
            {userProfile.allergies && userProfile.allergies.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {userProfile.allergies.map((alg) => (
                  <span
                    key={alg}
                    className="px-2.5 py-1 rounded-xl bg-rose-50 text-rose-700 border border-rose-200/80 text-xs font-semibold"
                  >
                    {alg}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">
                Chưa thiết lập danh mục dị ứng cần tránh.
              </p>
            )}
          </div>

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('nutrition-settings')}
              className="w-full py-2.5 px-4 rounded-2xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200/80 text-emerald-700 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>Điều chỉnh chỉ số cơ thể &amp; Dị ứng</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
