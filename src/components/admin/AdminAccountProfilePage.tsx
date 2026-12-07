import React, { useEffect, useRef, useState } from 'react';
import {
  User,
  Mail,
  Phone,
  ShieldCheck,
  Calendar,
  LogOut,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Camera,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { userService, AccountInfoData } from '../../services/userService';

interface AdminAccountProfilePageProps {
  portal?: 'admin' | 'user';
  onNavigateTab?: (tabId: any) => void;
}

export function getInitialsFromName(name?: string | null): string {
  const clean = (name || '').trim();
  if (!clean) return 'SM';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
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

export const AdminAccountProfilePage: React.FC<AdminAccountProfilePageProps> = ({
  portal = 'admin',
  onNavigateTab,
}) => {
  const { currentUser, userProfile, setAuthUser, logoutUser } = useApp();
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

  // Chỉ hiển thị Vai trò hệ thống khi đang ở trang Admin và tài khoản là Admin
  const showSystemRole = portal === 'admin' && currentUser?.role === 'Admin';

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
  const activeStatus = (account?.status || currentUser?.status || 'Active') === 'Active';

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* 1. TIÊU ĐỀ TRANG */}
      <div className="space-y-1">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600">
          Thông tin tài khoản
        </span>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Hồ Sơ Cá Nhân
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Quản lý ảnh đại diện và thông tin liên hệ cá nhân trên hệ thống SmartMeal VN.
        </p>
      </div>

      {/* 2. THẺ ĐỊNH DANH & THAY ĐỔI ẢNH ĐẠI DIỆN */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 sm:gap-5 min-w-0">
          <div className="relative shrink-0 group">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Bấm để thay đổi ảnh đại diện"
              className="w-20 h-20 rounded-full overflow-hidden bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 text-white font-black text-2xl flex items-center justify-center shadow-lg shadow-emerald-600/20 ring-4 ring-emerald-50 cursor-pointer relative"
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
                <Camera className="w-5 h-5 text-white" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Thay đổi ảnh đại diện"
              className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 shadow-sm text-emerald-600 flex items-center justify-center transition-colors cursor-pointer"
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

          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg sm:text-2xl font-black text-slate-900 truncate">
                {displayFullName}
              </h2>
              {showSystemRole && (
                <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Quản trị viên
                </span>
              )}
              {!activeStatus && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                  Tạm khóa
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
                  Tham gia ngày {createdDateStr}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Cụm nút Chọn / Xóa ảnh đại diện */}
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

      {/* 3. BIỂU MẪU CHI TIẾT THÔNG TIN CÁ NHÂN */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 sm:p-8 space-y-6"
      >
        <div className="pb-4 border-b border-slate-100">
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
            Chi tiết thông tin tài khoản
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Hiển thị chính xác thông tin bạn đã đăng ký và cho phép cập nhật trực tiếp vào hệ thống.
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Họ và tên */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Họ và tên
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nhập họ và tên của bạn"
                required
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-slate-50/70 focus:bg-white border border-slate-200/90 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 text-sm font-semibold text-slate-800 outline-none transition-all"
              />
            </div>
          </div>

          {/* Số điện thoại */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Số điện thoại liên hệ
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Chưa cập nhật — nhập số điện thoại"
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-slate-50/70 focus:bg-white border border-slate-200/90 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 text-sm font-semibold text-slate-800 outline-none transition-all"
              />
            </div>
          </div>

          {/* Email */}
          <div className={showSystemRole ? 'space-y-2' : 'space-y-2 sm:col-span-2'}>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
              Địa chỉ Email đăng nhập
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Nhập địa chỉ Email"
                required
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-slate-50/70 focus:bg-white border border-slate-200/90 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 text-sm font-semibold text-slate-800 outline-none transition-all"
              />
            </div>
          </div>

          {/* Vai trò hệ thống: CHỈ HIỆN Ở ADMIN, KHÔNG HIỆN Ở USER */}
          {showSystemRole && (
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Vai trò trong hệ thống
              </label>
              <div className="w-full px-4 py-3 rounded-2xl bg-slate-100/80 border border-slate-200/80 text-sm font-semibold text-slate-700 flex items-center justify-between select-none">
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  Quản trị viên (Toàn quyền hệ thống)
                </span>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200/80">
                  Đang hiệu lực
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Thanh nút hành động cuối thẻ */}
        <div className="pt-5 border-t border-slate-100 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-rose-50 hover:bg-rose-100/80 border border-rose-200/80 text-rose-600 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Đăng xuất tài khoản</span>
          </button>

          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-emerald-600/20 transition-all active:scale-[0.99] cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang lưu thay đổi...</span>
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
    </div>
  );
};
