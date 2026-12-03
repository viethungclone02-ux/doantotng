import React, { useState, useMemo, useEffect } from 'react';
import {
  Heart,
  Sparkles,
  ShieldAlert,
  Receipt,
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Phone,
  ArrowRight,
  Check,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
  ShieldCheck,
  Flame,
  HelpCircle,
  X
} from 'lucide-react';
import { authService, UserAccount } from '../../services/authService';
import { useApp } from '../../context/AppContext';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  onAuthSuccess?: (user: UserAccount, targetTab: 'bento-dashboard' | 'onboarding' | 'admin-recipes' | 'admin-dashboard') => void;
  onNavigateHome?: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = 'login',
  onAuthSuccess,
  onNavigateHome,
}) => {
  const { loginUser, registerUser, setAuthUser } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
    setErrorMessage(null);
    setSuccessMessage(null);
  }, [initialMode]);

  // Form Đăng nhập
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Form Đăng ký
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);

  // Trạng thái xử lý
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Modal Quên mật khẩu
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState(false);

  // =========================================================================
  // TÍNH TOÁN ĐỘ MẠNH CỦA MẬT KHẨU (4 CẤP ĐỘ)
  // =========================================================================
  const passwordStrength = useMemo(() => {
    const pwd = regPassword;
    if (!pwd) return { score: 0, label: '', color: '', percent: 0 };

    let score = 0;
    const hasMinLength = pwd.length >= 8;
    const hasLower = /[a-z]/.test(pwd);
    const hasUpper = /[A-Z]/.test(pwd);
    const hasNumber = /[0-9]/.test(pwd);
    const hasSpecial = /[^A-Za-z0-9]/.test(pwd);

    if (hasMinLength) score += 1;
    if (hasLower && hasUpper) score += 1;
    if (hasNumber) score += 1;
    if (hasSpecial) score += 1;

    switch (score) {
      case 1:
        return { score: 1, label: 'Yếu', color: 'bg-rose-500 text-rose-600', percent: 25 };
      case 2:
        return { score: 2, label: 'Trung bình', color: 'bg-amber-500 text-amber-600', percent: 50 };
      case 3:
        return { score: 3, label: 'Mạnh', color: 'bg-sky-500 text-sky-600', percent: 75 };
      case 4:
        return { score: 4, label: 'Rất mạnh', color: 'bg-emerald-500 text-emerald-600', percent: 100 };
      default:
        return { score: 0, label: 'Quá ngắn', color: 'bg-slate-300 text-slate-400', percent: 10 };
    }
  }, [regPassword]);

  // Kiểm tra tính hợp lệ của từng tiêu chí mật khẩu
  const passwordCriteria = useMemo(() => {
    const pwd = regPassword;
    return [
      { id: 'len', label: 'Tối thiểu 8 ký tự', valid: pwd.length >= 8 },
      { id: 'case', label: 'Có cả chữ hoa & chữ thường', valid: /[a-z]/.test(pwd) && /[A-Z]/.test(pwd) },
      { id: 'num', label: 'Có ít nhất 1 chữ số (0-9)', valid: /[0-9]/.test(pwd) },
      { id: 'special', label: 'Có ký tự đặc biệt (!@#$%...)', valid: /[^A-Za-z0-9]/.test(pwd) },
    ];
  }, [regPassword]);

  // Điền nhanh tài khoản mẫu trong SQL Server để kiểm thử
  const handleQuickFill = (type: 'user' | 'admin') => {
    setErrorMessage(null);
    if (type === 'user') {
      setLoginEmail('nguyenvanminh@gmail.com');
      setLoginPassword('123456');
    } else {
      setLoginEmail('admin@smartmeal.vn');
      setLoginPassword('123456');
    }
  };

  // =========================================================================
  // XỬ LÝ ĐĂNG NHẬP
  // =========================================================================
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!loginEmail.trim()) {
      setErrorMessage('Vui lòng nhập địa chỉ email của bạn.');
      return;
    }
    if (!loginPassword) {
      setErrorMessage('Vui lòng nhập mật khẩu.');
      return;
    }

    setIsLoading(true);
    try {
      const user = await loginUser({
        email: loginEmail.trim(),
        password: loginPassword,
        rememberMe,
      });

      setSuccessMessage(`Chào mừng ${user.fullName} đăng nhập thành công!`);
      const isFirstTime = !user.hasCompletedOnboarding && user.role !== 'Admin';
      const targetTab: 'bento-dashboard' | 'onboarding' | 'admin-recipes' | 'admin-dashboard' = user.role === 'Admin'
        ? 'admin-dashboard'
        : isFirstTime
          ? 'onboarding'
          : 'bento-dashboard';
      onAuthSuccess?.(user, targetTab);
    } catch (err: any) {
      setErrorMessage(err.message || 'Email hoặc mật khẩu không chính xác.');
    } finally {
      setIsLoading(false);
    }
  };

  // =========================================================================
  // XỬ LÝ ĐĂNG KÝ
  // =========================================================================
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!regFullName.trim()) {
      setErrorMessage('Vui lòng nhập họ và tên của bạn.');
      return;
    }
    if (!regEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      setErrorMessage('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    if (regPassword.length < 8) {
      setErrorMessage('Mật khẩu phải có tối thiểu 8 ký tự.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMessage('Mật khẩu xác nhận không khớp với mật khẩu đã nhập.');
      return;
    }
    if (!agreeTerms) {
      setErrorMessage('Vui lòng đồng ý với Điều khoản sử dụng và Chính sách bảo mật của SmartMeal VN.');
      return;
    }

    setIsLoading(true);
    try {
      const user = await registerUser({
        fullName: regFullName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        phoneNumber: regPhone.trim() || undefined,
      });

      setSuccessMessage('Đăng ký thành công! Đang chuyển hướng thiết lập hồ sơ dinh dưỡng ban đầu...');
      const targetTab: 'bento-dashboard' | 'onboarding' | 'admin-recipes' | 'admin-dashboard' = user.role === 'Admin' ? 'admin-dashboard' : 'onboarding';
      onAuthSuccess?.(user, targetTab);
    } catch (err: any) {
      setErrorMessage(err.message || 'Không thể tạo tài khoản. Vui lòng kiểm tra lại thông tin.');
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý gửi yêu cầu quên mật khẩu
  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail || !forgotEmail.includes('@')) return;
    setForgotSuccess(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-stretch">
      {/* ========================================================================= */}
      {/* CỘT TRÁI (45%): BRANDING, GIÁ TRỊ CỐT LÕI & GLASSMORPHISM CARDS           */}
      {/* ========================================================================= */}
      <div className="hidden lg:flex lg:w-[45%] bg-gradient-to-br from-emerald-600 via-teal-700 to-emerald-900 text-white relative overflow-hidden flex-col justify-between p-10 xl:p-14 select-none">
        {/* Họa tiết vòng tròn gradient mờ phía sau */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-400/20 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute top-1/2 -right-32 w-80 h-80 bg-teal-300/15 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-20 left-10 w-80 h-80 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none"></div>

        {/* HEADER CỘT TRÁI: LOGO SMARTMEAL VN */}
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center shadow-lg shadow-emerald-950/20">
              <Heart className="w-7 h-7 text-emerald-300 fill-emerald-300/40" />
            </div>
            <div>
              <span className="text-2xl font-black tracking-tight text-white flex items-center gap-1.5">
                SmartMeal <span className="text-emerald-300 font-extrabold text-sm px-2 py-0.5 rounded-full bg-white/10 border border-white/20">VN</span>
              </span>
              <p className="text-xs text-emerald-100 font-medium tracking-wide">
                Ăn sạch • Tiết kiệm • Đa quốc gia
              </p>
            </div>
          </div>

          <div className="mt-8">
            <h1 className="text-2xl xl:text-3xl font-black leading-tight text-white drop-shadow-xs">
              Biến từng đồng đi chợ thành từng gram dinh dưỡng tối ưu
            </h1>
            <p className="text-sm text-emerald-100/90 mt-2 font-normal leading-relaxed">
              Giải pháp toàn diện kết hợp trí tuệ nhân tạo (AI) giúp tối ưu hóa chi tiêu thực phẩm, cân đối Calo/Macro thể hình và phòng chống dị ứng kép cho gia đình Việt.
            </p>
          </div>
        </div>

        {/* PHẦN GIỮA: 3 THẺ KÍNH MỜ (GLASSMORPHISM CARDS) GIỚI THIỆU TÍNH NĂNG ĐẮC GIÁ */}
        <div className="relative z-10 space-y-3.5 my-8">
          {/* Card 1: AI Thực đơn & Ăn chay */}
          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 hover:bg-white/15 transition-all shadow-sm flex items-start gap-3.5 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-900/30 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5 text-indigo-100" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                AI Xếp Thực Đơn Gym & Ăn Chay Âm Lịch
                <span className="text-[10px] bg-indigo-500/30 text-indigo-200 border border-indigo-300/30 px-1.5 py-0.2 rounded-full">Tự động</span>
              </h3>
              <p className="text-[11px] text-emerald-100/80 mt-1 leading-snug">
                Tự động nhận diện Rằm, Mùng 1 để chuyển sang thực đơn chay giàu đạm thực vật (Đậu hũ, nấm, hạt).
              </p>
            </div>
          </div>

          {/* Card 2: Khóa cứng dị ứng */}
          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 hover:bg-white/15 transition-all shadow-sm flex items-start gap-3.5 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-red-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-red-900/30 group-hover:scale-105 transition-transform">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                Khóa Cứng Dị Ứng Thực Phẩm 3 Lớp An Toàn
                <span className="text-[10px] bg-rose-500/30 text-rose-200 border border-rose-300/30 px-1.5 py-0.2 rounded-full">Zero-Error</span>
              </h3>
              <p className="text-[11px] text-emerald-100/80 mt-1 leading-snug">
                Chặn triệt để mọi nguyên liệu dị ứng (Tôm, đậu phộng, nhộng tằm...) từ gợi ý đến công thức nấu nướng.
              </p>
            </div>
          </div>

          {/* Card 3: Quét hóa đơn OCR & So sánh giá chợ */}
          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 hover:bg-white/15 transition-all shadow-sm flex items-start gap-3.5 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-amber-900/30 group-hover:scale-105 transition-transform">
              <Receipt className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                Quét Hóa Đơn Siêu Thị (OCR) & So Sánh Giá Chợ
                <span className="text-[10px] bg-emerald-500/30 text-emerald-200 border border-emerald-300/30 px-1.5 py-0.2 rounded-full">Tiết kiệm</span>
              </h3>
              <p className="text-[11px] text-emerald-100/80 mt-1 leading-snug">
                Đối chiếu giá tức thì giữa WinMart, Bách Hóa Xanh và Chợ truyền thống để tối ưu chi phí từng bữa.
              </p>
            </div>
          </div>
        </div>

        {/* PHẦN DƯỚI: MINI PREVIEW KẾT QUẢ THỰC TẾ */}
        <div className="relative z-10 pt-4 border-t border-white/15 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-emerald-300/20 border border-emerald-300/30 flex items-center justify-center text-emerald-300 font-bold">
              ✓
            </div>
            <div>
              <p className="font-bold text-white text-xs">Tiết kiệm trung bình 350.000đ / tháng</p>
              <p className="text-[11px] text-emerald-200/80">Đạt chuẩn 150g Đạm tinh khiết / ngày</p>
            </div>
          </div>
          <span className="text-[11px] font-semibold text-emerald-300 bg-white/10 px-2.5 py-1 rounded-full border border-white/15">
            Version 2.0
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* CỘT PHẢI (55%): FORM ĐĂNG NHẬP / ĐĂNG KÝ (RESPONSIVE TOÀN DIỆN)             */}
      {/* ========================================================================= */}
      <div className="w-full lg:w-[55%] flex flex-col justify-between p-6 sm:p-10 xl:p-14 overflow-y-auto">
        {/* HEADER CỘT PHẢI: LOGO MOBILE & NÚT VỀ TRANG CHỦ */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20">
              <Heart className="w-5 h-5 text-white fill-white/30" />
            </div>
            <div>
              <span className="text-lg font-black tracking-tight text-slate-800">
                SmartMeal <span className="text-emerald-600 text-xs px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200">VN</span>
              </span>
            </div>
          </div>

          <div className="ml-auto">
            {onNavigateHome && (
              <button
                type="button"
                onClick={onNavigateHome}
                className="text-xs font-semibold text-slate-500 hover:text-emerald-600 transition-colors flex items-center gap-1 cursor-pointer"
              >
                Về trang chủ
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* KHUNG TRUNG TÂM FORM: CHIA 2 TAB ĐĂNG NHẬP / ĐĂNG KÝ */}
        <div className="max-w-md w-full mx-auto my-auto py-4">
          {/* TAB SWITCHER */}
          <div className="p-1 bg-slate-100/90 rounded-2xl flex items-center mb-7 border border-slate-200/60 shadow-2xs">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMessage(null);
                setSuccessMessage(null);
                if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
                  window.history.replaceState({}, '', '/login');
                }
              }}
              className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${mode === 'login'
                  ? 'bg-white text-emerald-700 shadow-sm shadow-slate-200/50'
                  : 'text-slate-500 hover:text-slate-800'
                }`}
            >
              Đăng Nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMessage(null);
                setSuccessMessage(null);
                if (typeof window !== 'undefined' && window.location.pathname !== '/register') {
                  window.history.replaceState({}, '', '/register');
                }
              }}
              className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${mode === 'register'
                  ? 'bg-white text-emerald-700 shadow-sm shadow-slate-200/50'
                  : 'text-slate-500 hover:text-slate-800'
                }`}
            >
              Đăng Ký Tài Khoản
            </button>
          </div>

          {/* THÔNG BÁO LỖI (NẾU CÓ) */}
          {errorMessage && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">{errorMessage}</div>
            </div>
          )}

          {/* THÔNG BÁO THÀNH CÔNG (NẾU CÓ) */}
          {successMessage && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">{successMessage}</div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 1: FORM ĐĂNG NHẬP                                                    */}
          {/* ========================================================================= */}
          {mode === 'login' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-slate-800 tracking-tight">
                  Chào mừng trở lại!
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Đăng nhập để tiếp tục quản lý ví chợ và thực đơn dinh dưỡng của bạn
                </p>
              </div>

              {/* KHỐI GỢI Ý ĐĂNG NHẬP NHANH (DEMO ACCOUNTS TỪ SQL SERVER) */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                  Điền nhanh tài khoản kiểm thử (Từ SQL Server):
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickFill('user')}
                    className="p-2 rounded-lg bg-white border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 text-left transition-all cursor-pointer group"
                  >
                    <span className="text-[10px] font-bold text-slate-700 block truncate group-hover:text-emerald-700">
                      👤 Nguyễn Văn Minh
                    </span>
                    <span className="text-[10px] text-slate-400 block truncate">User Gym • mk: 123456</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickFill('admin')}
                    className="p-2 rounded-lg bg-white border border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/50 text-left transition-all cursor-pointer group"
                  >
                    <span className="text-[10px] font-bold text-slate-700 block truncate group-hover:text-indigo-700">
                      🛡️ Quản Trị Viên
                    </span>
                    <span className="text-[10px] text-slate-400 block truncate">Admin Portal • mk: 123456</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                {/* Email */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Địa chỉ Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="minh.nguyen@gmail.com"
                      required
                      autoComplete="email"
                      className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Mật khẩu */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      autoComplete="current-password"
                      className="w-full pl-10 pr-10 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-0.5 cursor-pointer"
                      title={showLoginPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Ghi nhớ & Quên mật khẩu */}
                <div className="flex items-center justify-between text-xs pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 rounded-md border-slate-300 focus:ring-emerald-500 accent-emerald-600"
                    />
                    <span className="text-slate-600 font-medium">Ghi nhớ đăng nhập</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(loginEmail);
                      setForgotSuccess(false);
                      setIsForgotModalOpen(true);
                    }}
                    className="text-emerald-600 hover:text-emerald-700 font-semibold hover:underline cursor-pointer"
                  >
                    Quên mật khẩu?
                  </button>
                </div>

                {/* Nút Đăng Nhập */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-xs font-bold shadow-md shadow-emerald-600/20 hover:shadow-lg hover:shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang xác thực thông tin...</span>
                    </>
                  ) : (
                    <>
                      <span>Đăng Nhập</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              {/* Chuyển sang Đăng ký */}
              <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
                Chưa có tài khoản?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMessage(null);
                  }}
                  className="font-bold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
                >
                  Đăng ký miễn phí ngay
                </button>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: FORM ĐĂNG KÝ                                                      */}
          {/* ========================================================================= */}
          {mode === 'register' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-black text-slate-800 tracking-tight">
                  Tạo tài khoản SmartMeal VN
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Chỉ mất 1 phút để bắt đầu hành trình ăn sạch & tiết kiệm
                </p>
              </div>

              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                {/* Họ và tên */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Họ và tên
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      placeholder="Nguyễn Văn Minh"
                      required
                      className="w-full pl-10 pr-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Địa chỉ Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="minh.nguyen@gmail.com"
                      required
                      autoComplete="email"
                      className="w-full pl-10 pr-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Số điện thoại (tùy chọn) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Số điện thoại <span className="text-[10px] text-slate-400 font-normal">(tùy chọn)</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="0901234567"
                      className="w-full pl-10 pr-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all"
                    />
                  </div>
                </div>

                {/* Mật khẩu */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Tối thiểu 8 ký tự..."
                      required
                      autoComplete="new-password"
                      className="w-full pl-10 pr-10 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-0.5 cursor-pointer"
                    >
                      {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* THANH ĐO ĐỘ MẠNH CỦA MẬT KHẨU (4 CẤP ĐỘ) */}
                  {regPassword.length > 0 && (
                    <div className="mt-2 space-y-1.5 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 font-medium">Độ mạnh mật khẩu:</span>
                        <span className={`font-bold ${passwordStrength.color.split(' ')[1]}`}>
                          {passwordStrength.label}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 rounded-full ${passwordStrength.color.split(' ')[0]}`}
                          style={{ width: `${passwordStrength.percent}%` }}
                        ></div>
                      </div>

                      {/* Checklist 4 tiêu chí an toàn */}
                      <div className="grid grid-cols-2 gap-1 pt-1">
                        {passwordCriteria.map((c) => (
                          <div key={c.id} className="flex items-center gap-1.5 text-[10px]">
                            {c.valid ? (
                              <Check className="w-3 h-3 text-emerald-600 shrink-0 stroke-[3]" />
                            ) : (
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0 ml-0.5 mr-1"></span>
                            )}
                            <span className={c.valid ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                              {c.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Xác nhận Mật khẩu */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Xác nhận lại mật khẩu
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu..."
                      required
                      autoComplete="new-password"
                      className={`w-full pl-10 pr-3.5 py-2 text-xs bg-white border rounded-xl outline-none transition-all ${regConfirmPassword && regConfirmPassword !== regPassword
                          ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/20'
                          : 'border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                        }`}
                    />
                  </div>
                  {regConfirmPassword && regConfirmPassword !== regPassword && (
                    <p className="text-[11px] text-rose-500 font-medium mt-1">
                      Mật khẩu xác nhận chưa khớp.
                    </p>
                  )}
                </div>

                {/* Điều khoản sử dụng */}
                <div className="pt-1">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                      className="w-4 h-4 mt-0.5 text-emerald-600 rounded-md border-slate-300 focus:ring-emerald-500 accent-emerald-600 shrink-0"
                    />
                    <span className="text-[11px] text-slate-600 leading-snug">
                      Tôi đồng ý với{' '}
                      <span className="text-emerald-600 font-semibold hover:underline">
                        Điều khoản sử dụng
                      </span>{' '}
                      và{' '}
                      <span className="text-emerald-600 font-semibold hover:underline">
                        Chính sách bảo mật dữ liệu sức khỏe/dị ứng
                      </span>{' '}
                      của SmartMeal VN.
                    </span>
                  </label>
                </div>

                {/* Nút Đăng Ký */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-xs font-bold shadow-md shadow-emerald-600/20 hover:shadow-lg hover:shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed mt-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang khởi tạo tài khoản & ví ngân sách...</span>
                    </>
                  ) : (
                    <>
                      <span>Đăng Ký & Thiết Lập Hồ Sơ Dinh Dưỡng</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              {/* Chuyển sang Đăng nhập */}
              <div className="pt-3 border-t border-slate-100 text-center text-xs text-slate-500">
                Đã có tài khoản?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMessage(null);
                  }}
                  className="font-bold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
                >
                  Đăng nhập ngay
                </button>
              </div>
            </div>
          )}
        </div>

        {/* FOOTER BẢN QUYỀN */}
        <div className="text-center text-[11px] text-slate-400 mt-6">
          © 2026 SmartMeal VN. Hệ thống quản lý thực đơn dinh dưỡng & chi tiêu đi chợ thông minh.
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL QUÊN MẬT KHẨU                                                      */}
      {/* ========================================================================= */}
      {isForgotModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95 duration-200 relative">
            <button
              onClick={() => setIsForgotModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
              <KeyRound className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-black text-slate-800">
              Khôi phục mật khẩu
            </h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Nhập địa chỉ email đăng ký tài khoản của bạn. Chúng tôi sẽ gửi mã xác thực OTP để tạo mật khẩu mới.
            </p>

            {forgotSuccess ? (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  Đã gửi email khôi phục!
                </div>
                <p className="text-[11px] text-emerald-700 leading-relaxed">
                  Vui lòng kiểm tra hộp thư đến của <strong>{forgotEmail}</strong> để nhận hướng dẫn đặt lại mật khẩu.
                </p>
                <button
                  type="button"
                  onClick={() => setIsForgotModalOpen(false)}
                  className="w-full mt-3 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs"
                >
                  Đã hiểu & Quay lại Đăng nhập
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Email tài khoản
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="minh.nguyen@gmail.com"
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsForgotModalOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                  >
                    Gửi mã xác thực
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
