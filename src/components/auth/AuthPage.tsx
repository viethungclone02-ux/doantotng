import React, { useState, useMemo, useEffect } from 'react';
import {
  HeartPulse,
  Sparkles,
  ShieldAlert,
  CalendarCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  User,
  Phone,
  ArrowRight,
  ArrowLeft,
  Check,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
  ChevronDown,
  Sun,
  Moon
} from 'lucide-react';
import { UserAccount } from '../../services/authService';
import { useApp } from '../../context/AppContext';
import { ForgotPasswordModal } from './ForgotPasswordModal';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  onAuthSuccess?: (
    user: UserAccount,
    targetTab: 'bento-dashboard' | 'onboarding' | 'admin-recipes' | 'admin-dashboard'
  ) => void;
  onNavigateHome?: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = 'login',
  onAuthSuccess,
  onNavigateHome,
}) => {
  const { loginUser, registerUser } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('smartmeal_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    try {
      localStorage.setItem('smartmeal_theme', isDarkMode ? 'dark' : 'light');
    } catch {}
  }, [isDarkMode]);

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
  const [showDemoAccounts, setShowDemoAccounts] = useState(false);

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

  // Chuẩn định dạng @gmail.com (cho phép tài khoản quản trị hệ thống admin@smartmeal.vn khi đăng nhập)
  const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
  const isValidGmail = (val: string) => GMAIL_REGEX.test(val.trim());
  const isValidLoginEmail = (val: string) => {
    const clean = val.trim().toLowerCase();
    return GMAIL_REGEX.test(clean) || clean === 'admin@smartmeal.vn';
  };
  const applyGmailDomain = (val: string) => {
    const clean = val.trim();
    if (!clean) return '@gmail.com';
    const localPart = clean.split('@')[0];
    return `${localPart}@gmail.com`;
  };

  // Tính toán độ mạnh mật khẩu (4 cấp độ)
  const passwordStrength = useMemo(() => {
    const pwd = regPassword;
    if (!pwd) return { score: 0, label: '', color: '', percent: 0 };

    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score += 1;
    if (/[0-9]/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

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

  const passwordCriteria = useMemo(() => {
    const pwd = regPassword;
    return [
      { id: 'len', label: 'Tối thiểu 8 ký tự', valid: pwd.length >= 8 },
      { id: 'case', label: 'Chữ hoa & chữ thường', valid: /[a-z]/.test(pwd) && /[A-Z]/.test(pwd) },
      { id: 'num', label: 'Ít nhất 1 chữ số (0-9)', valid: /[0-9]/.test(pwd) },
      { id: 'special', label: 'Ký tự đặc biệt (!@#$...)', valid: /[^A-Za-z0-9]/.test(pwd) },
    ];
  }, [regPassword]);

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

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setErrorMessage(null);
    setSuccessMessage(null);
    if (typeof window !== 'undefined') {
      const targetPath = nextMode === 'login' ? '/login' : '/register';
      if (window.location.pathname !== targetPath) {
        window.history.replaceState({}, '', targetPath);
      }
    }
  };

  // Xử lý Đăng nhập
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!loginEmail.trim()) {
      setErrorMessage('Vui lòng nhập địa chỉ Gmail của bạn.');
      return;
    }
    if (!isValidLoginEmail(loginEmail)) {
      setErrorMessage('Vui lòng nhập đúng định dạng @gmail.com (ví dụ: tenban@gmail.com).');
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
      const targetTab: 'bento-dashboard' | 'onboarding' | 'admin-recipes' | 'admin-dashboard' =
        user.role === 'Admin'
          ? 'admin-dashboard'
          : isFirstTime
            ? 'onboarding'
            : 'bento-dashboard';
      onAuthSuccess?.(user, targetTab);
    } catch (err: any) {
      setErrorMessage(err.message || 'Gmail hoặc mật khẩu không chính xác.');
    } finally {
      setIsLoading(false);
    }
  };

  // Xử lý Đăng ký
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!regFullName.trim()) {
      setErrorMessage('Vui lòng nhập họ và tên của bạn.');
      return;
    }
    if (!regEmail.trim() || !isValidGmail(regEmail)) {
      setErrorMessage('Vui lòng nhập đúng định dạng Gmail có đuôi @gmail.com (ví dụ: tenban@gmail.com).');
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
      const targetTab: 'bento-dashboard' | 'onboarding' | 'admin-recipes' | 'admin-dashboard' =
        user.role === 'Admin' ? 'admin-dashboard' : 'onboarding';
      onAuthSuccess?.(user, targetTab);
    } catch (err: any) {
      setErrorMessage(err.message || 'Không thể tạo tài khoản. Vui lòng kiểm tra lại thông tin.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] relative overflow-hidden flex flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
      {/* Họa tiết chấm lưới & ánh sáng nền tinh tế đồng bộ với Landing Page */}
      <div
        className="absolute inset-0 opacity-[0.35] pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />
      <div className="absolute -top-32 -left-24 w-[480px] h-[480px] rounded-full bg-emerald-200/40 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-24 w-[480px] h-[480px] rounded-full bg-teal-200/40 blur-3xl pointer-events-none" />

      {/* THANH TOP BAR RỘNG RÃI */}
      <div className="relative z-10 max-w-[1220px] w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={onNavigateHome}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md shadow-emerald-600/20 group-hover:scale-105 transition-transform">
            <HeartPulse className="w-6 h-6" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">SmartMeal</span>
            <span className="text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              VN
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsDarkMode((prev) => !prev)}
            className="w-10 h-10 rounded-xl bg-white/95 hover:bg-white border border-slate-200/90 flex items-center justify-center text-slate-600 hover:text-emerald-700 shadow-xs transition-all cursor-pointer shrink-0"
            title={isDarkMode ? 'Chuyển sang Chế độ Sáng' : 'Chuyển sang Chế độ Tối'}
            aria-label="Chuyển giao diện sáng tối"
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4" />}
          </button>

          {onNavigateHome && (
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/95 hover:bg-white border border-slate-200/90 text-sm font-bold text-slate-700 hover:text-emerald-700 shadow-xs transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Trang chủ</span>
            </button>
          )}
        </div>
      </div>

      {/* KHUNG TRUNG TÂM STUDIO CARD 2 CỘT RỘNG RÃI, DỄ ĐỌC */}
      <div className="relative z-10 max-w-[1220px] min-h-[680px] w-full mx-auto my-6 bg-white rounded-[36px] border border-slate-200/80 shadow-[0_28px_70px_-15px_rgba(15,23,42,0.14)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* =================================================================== */}
        {/* CỘT TRÁI (5 CỘT): DARK EDITORIAL SHOWCASE & NHẬN DIỆN LHU           */}
        {/* =================================================================== */}
        <div className="no-dark-invert hidden lg:flex lg:col-span-5 bg-gradient-to-br from-slate-900 via-[#0F172A] to-emerald-950 text-white p-11 xl:p-12 flex-col justify-between relative overflow-hidden select-none">
          <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-teal-400/15 blur-3xl pointer-events-none" />

          {/* Header Cột Trái */}
          <div className="relative z-10 space-y-4">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-emerald-300">
              <Sparkles className="w-4 h-4" />
              Trợ lý Dinh dưỡng &amp; Đi chợ AI
            </span>
            <h1 className="text-3xl xl:text-[32px] font-black leading-[1.22] tracking-tight text-white">
              Tối ưu từng bữa ăn ngon, chuẩn Macro &amp; tiết kiệm ngân sách tuần.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Đồng bộ xuyên suốt từ Thực đơn cá nhân hóa, Lịch ăn chay Âm lịch đến Lịch đi chợ trừ sẵn đồ trong Tủ lạnh thông minh.
            </p>
          </div>

          {/* 3 Điểm Nhấn Rõ Ràng */}
          <div className="relative z-10 space-y-3.5 my-8">
            {[
              {
                icon: Sparkles,
                iconBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
                title: 'Thực đơn AI & Lịch Chay Âm lịch',
                desc: 'Tự tính TDEE và nhắc món chay giàu đạm ngày Mùng 1, Rằm.',
              },
              {
                icon: CalendarCheck,
                iconBg: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
                title: 'Lên lịch đi chợ & Xuất PDF 1 chạm',
                desc: 'Tự đối chiếu tồn Tủ lạnh ảo và so giá 3 chuỗi chợ/siêu thị.',
              },
              {
                icon: ShieldAlert,
                iconBg: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
                title: 'Khóa cứng dị ứng thực phẩm 3 lớp',
                desc: 'Chặn tuyệt đối thành phần dị ứng cá nhân khỏi mọi gợi ý món.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="p-4 rounded-2xl bg-white/[0.06] border border-white/10 flex items-start gap-3.5"
                >
                  <div
                    className={`w-11 h-11 rounded-xl border ${feat.iconBg} flex items-center justify-center shrink-0`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white">{feat.title}</h3>
                    <p className="text-xs text-slate-300/90 mt-1 leading-relaxed">{feat.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Huy Hiệu Học Thuật Trường Đại học Lạc Hồng */}
          <div className="relative z-10 pt-5 border-t border-white/10">
            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white text-slate-800 shadow-md">
              <img
                src="/images/lhu-logo.png"
                alt="Trường Đại học Lạc Hồng"
                className="h-8 w-auto object-contain shrink-0"
              />
              <span className="text-xs font-bold text-slate-700 leading-snug">
                Đồ án Tốt nghiệp • Khoa CNTT - Trường Đại học Lạc Hồng
              </span>
            </div>
          </div>
        </div>

        {/* =================================================================== */}
        {/* CỘT PHẢI (7 CỘT): FORM ĐĂNG NHẬP / ĐĂNG KÝ KÍCH THƯỚC RỘNG THOÁNG   */}
        {/* =================================================================== */}
        <div className="lg:col-span-7 p-7 sm:p-12 xl:p-14 flex flex-col justify-center">
          <div className="max-w-lg w-full mx-auto space-y-7">
            {/* Chuyển Tab Đăng nhập / Đăng ký */}
            <div className="p-1.5 bg-slate-100 rounded-2xl flex items-center border border-slate-200/70">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`flex-1 py-3 text-sm font-extrabold rounded-xl transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Đăng Nhập
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`flex-1 py-3 text-sm font-extrabold rounded-xl transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Tạo Tài Khoản Mới
              </button>
            </div>

            {/* Thông báo lỗi / thành công */}
            {errorMessage && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-3 animate-in fade-in duration-200">
                <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <div className="flex-1 font-semibold leading-relaxed">{errorMessage}</div>
              </div>
            )}

            {successMessage && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-3 animate-in fade-in duration-200">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="flex-1 font-semibold leading-relaxed">{successMessage}</div>
              </div>
            )}

            {/* =============================================================== */}
            {/* FORM ĐĂNG NHẬP                                                  */}
            {/* =============================================================== */}
            {mode === 'login' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-3xl sm:text-[32px] font-black text-slate-900 tracking-tight">
                    Chào mừng trở lại
                  </h2>
                  <p className="text-sm text-slate-500 mt-1.5">
                    Đăng nhập bằng Gmail để tiếp tục quản lý thực đơn và lịch đi chợ của bạn.
                  </p>
                </div>

                <form onSubmit={handleLoginSubmit} noValidate className="space-y-5">
                  {/* Ô nhập Gmail chuẩn @gmail.com */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">
                      Địa chỉ Gmail
                    </label>
                    <div className="relative">
                      <Mail className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="tenban@gmail.com"
                        required
                        autoComplete="email"
                        className={`w-full pl-11 pr-32 py-3.5 text-sm sm:text-[15px] font-medium bg-slate-50/70 focus:bg-white border rounded-2xl outline-none transition-all ${
                          loginEmail.trim() && !isValidLoginEmail(loginEmail)
                            ? 'border-amber-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15'
                            : 'border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15'
                        }`}
                      />
                      {isValidLoginEmail(loginEmail) ? (
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 text-xs font-bold text-emerald-600 pointer-events-none">
                          <CheckCircle2 className="w-4 h-4" />
                          Hợp lệ
                        </span>
                      ) : (
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => setLoginEmail(applyGmailDomain(loginEmail))}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 border border-slate-200 hover:border-emerald-200 text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                          title="Điền nhanh đuôi @gmail.com"
                        >
                          @gmail.com
                        </button>
                      )}
                    </div>
                    {loginEmail.trim() && loginEmail.includes('@') && !isValidLoginEmail(loginEmail) && (
                      <p className="text-xs text-rose-500 font-medium mt-1.5">
                        Vui lòng nhập đúng đuôi @gmail.com (VD: minh.nguyen@gmail.com).
                      </p>
                    )}
                  </div>

                  {/* Mật khẩu */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">
                      Mật khẩu
                    </label>
                    <div className="relative">
                      <Lock className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showLoginPassword ? 'text' : 'password'}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Nhập mật khẩu của bạn"
                        required
                        autoComplete="current-password"
                        className="w-full pl-11 pr-12 py-3.5 text-sm sm:text-[15px] font-medium bg-slate-50/70 focus:bg-white border border-slate-200 rounded-2xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 outline-none transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((prev) => !prev)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1 cursor-pointer"
                        title={showLoginPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      >
                        {showLoginPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  {/* Ghi nhớ & Quên mật khẩu */}
                  <div className="flex items-center justify-between text-sm pt-0.5">
                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 text-emerald-600 rounded-md border-slate-300 focus:ring-emerald-500 accent-emerald-600"
                      />
                      <span className="text-slate-600 font-medium">Duy trì đăng nhập</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => setIsForgotModalOpen(true)}
                      className="text-emerald-600 hover:text-emerald-700 font-bold hover:underline cursor-pointer"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>

                  {/* Nút Đăng Nhập */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-4 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-sm sm:text-base font-extrabold shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Đang xác thực tài khoản...</span>
                      </>
                    ) : (
                      <>
                        <span>Đăng Nhập Vào Hệ Thống</span>
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                </form>

                {/* Tài khoản dùng thử thu gọn tinh tế phục vụ Hội đồng chấm Đồ án */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">
                      Chưa có tài khoản?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="font-extrabold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
                      >
                        Đăng ký ngay
                      </button>
                    </span>

                    <button
                      type="button"
                      onClick={() => setShowDemoAccounts((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Tài khoản mẫu</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${showDemoAccounts ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>

                  {showDemoAccounts && (
                    <div className="grid grid-cols-2 gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200/80 animate-in fade-in duration-150">
                      <button
                        type="button"
                        onClick={() => handleQuickFill('user')}
                        className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-400 text-left transition-all cursor-pointer"
                      >
                        <span className="text-xs font-bold text-slate-800 block truncate">
                          Nguyễn Văn Minh
                        </span>
                        <span className="text-[11px] text-slate-400 block truncate">
                          nguyenvanminh@gmail.com
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickFill('admin')}
                        className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 text-left transition-all cursor-pointer"
                      >
                        <span className="text-xs font-bold text-slate-800 block truncate">
                          Quản Trị Viên
                        </span>
                        <span className="text-[11px] text-slate-400 block truncate">
                          admin@smartmeal.vn
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* =============================================================== */}
            {/* FORM ĐĂNG KÝ                                                    */}
            {/* =============================================================== */}
            {mode === 'register' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-3xl sm:text-[32px] font-black text-slate-900 tracking-tight">
                    Tạo tài khoản mới
                  </h2>
                  <p className="text-sm text-slate-500 mt-1.5">
                    Sử dụng địa chỉ Gmail để đồng bộ hồ sơ dinh dưỡng và nhận mã bảo mật OTP.
                  </p>
                </div>

                <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4">
                  {/* Họ tên & SĐT */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1.5">
                        Họ và tên
                      </label>
                      <div className="relative">
                        <User className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={regFullName}
                          onChange={(e) => setRegFullName(e.target.value)}
                          placeholder="Nguyễn Văn Minh"
                          required
                          className="w-full pl-11 pr-3.5 py-3 text-sm font-medium bg-slate-50/70 focus:bg-white border border-slate-200 rounded-2xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 outline-none transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1.5">
                        Số điện thoại <span className="text-xs text-slate-400 font-normal">(tùy chọn)</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="tel"
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value)}
                          placeholder="0901234567"
                          className="w-full pl-11 pr-3.5 py-3 text-sm font-medium bg-slate-50/70 focus:bg-white border border-slate-200 rounded-2xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 outline-none transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Địa chỉ Gmail */}
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1.5">
                      Địa chỉ Gmail
                    </label>
                    <div className="relative">
                      <Mail className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="tenban@gmail.com"
                        required
                        autoComplete="email"
                        className={`w-full pl-11 pr-32 py-3 text-sm font-medium bg-slate-50/70 focus:bg-white border rounded-2xl outline-none transition-all ${
                          regEmail.trim() && !isValidGmail(regEmail)
                            ? 'border-amber-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/15'
                            : 'border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15'
                        }`}
                      />
                      {isValidGmail(regEmail) ? (
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 text-xs font-bold text-emerald-600 pointer-events-none">
                          <CheckCircle2 className="w-4 h-4" />
                          Hợp lệ
                        </span>
                      ) : (
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => setRegEmail(applyGmailDomain(regEmail))}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 border border-slate-200 hover:border-emerald-200 text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                          title="Điền nhanh đuôi @gmail.com"
                        >
                          @gmail.com
                        </button>
                      )}
                    </div>
                    {regEmail.trim() && regEmail.includes('@') && !isValidGmail(regEmail) && (
                      <p className="text-xs text-rose-500 font-medium mt-1.5">
                        Chỉ hỗ trợ tài khoản đuôi @gmail.com (VD: minh.nguyen@gmail.com).
                      </p>
                    )}
                  </div>

                  {/* Mật khẩu & Xác nhận mật khẩu */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1.5">
                        Mật khẩu
                      </label>
                      <div className="relative">
                        <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type={showRegPassword ? 'text' : 'password'}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Tối thiểu 8 ký tự"
                          required
                          autoComplete="new-password"
                          className="w-full pl-11 pr-10 py-3 text-sm font-medium bg-slate-50/70 focus:bg-white border border-slate-200 rounded-2xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 outline-none transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegPassword((prev) => !prev)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                        >
                          {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1.5">
                        Nhập lại mật khẩu
                      </label>
                      <div className="relative">
                        <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type={showRegPassword ? 'text' : 'password'}
                          value={regConfirmPassword}
                          onChange={(e) => setRegConfirmPassword(e.target.value)}
                          placeholder="Xác nhận mật khẩu"
                          required
                          autoComplete="new-password"
                          className={`w-full pl-11 pr-3.5 py-3 text-sm font-medium bg-slate-50/70 focus:bg-white border rounded-2xl outline-none transition-all ${
                            regConfirmPassword && regConfirmPassword !== regPassword
                              ? 'border-rose-400 focus:border-rose-500 ring-2 ring-rose-500/15'
                              : 'border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15'
                          }`}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Thanh đo độ mạnh mật khẩu */}
                  {regPassword.length > 0 && (
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-medium">Độ an toàn mật khẩu:</span>
                        <span className={`font-bold ${passwordStrength.color.split(' ')[1]}`}>
                          {passwordStrength.label}
                        </span>
                      </div>
                      <div className="w-full bg-slate-200/80 h-2 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 rounded-full ${passwordStrength.color.split(' ')[0]}`}
                          style={{ width: `${passwordStrength.percent}%` }}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        {passwordCriteria.map((c) => (
                          <div key={c.id} className="flex items-center gap-1.5 text-xs">
                            {c.valid ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 stroke-[3]" />
                            ) : (
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0 ml-1 mr-1" />
                            )}
                            <span className={c.valid ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                              {c.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Điều khoản */}
                  <label className="flex items-start gap-2.5 cursor-pointer select-none pt-0.5">
                    <input
                      type="checkbox"
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                      className="w-4 h-4 mt-1 text-emerald-600 rounded-md border-slate-300 focus:ring-emerald-500 accent-emerald-600 shrink-0"
                    />
                    <span className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                      Tôi đồng ý với <strong className="text-slate-800">Điều khoản sử dụng</strong> và{' '}
                      <strong className="text-slate-800">Chính sách bảo mật hồ sơ sức khỏe</strong> của SmartMeal VN.
                    </span>
                  </label>

                  {/* Nút Đăng Ký */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-4 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-sm sm:text-base font-extrabold shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Đang khởi tạo tài khoản...</span>
                      </>
                    ) : (
                      <>
                        <span>Hoàn Tất Đăng Ký &amp; Thiết Lập Hồ Sơ</span>
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                </form>

                <div className="pt-3.5 border-t border-slate-100 text-center text-sm text-slate-500">
                  Đã có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-extrabold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
                  >
                    Đăng nhập ngay
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* FOOTER NHỎ DƯỚI ĐÁY TRANG */}
      <div className="relative z-10 max-w-[1220px] w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex lg:hidden items-center gap-2 bg-white px-3 py-1 rounded-xl border border-slate-200/80 text-slate-600 font-semibold">
          <img
            src="/images/lhu-logo.png"
            alt="Trường Đại học Lạc Hồng"
            className="h-5 w-auto object-contain shrink-0"
          />
          <span>Đồ án Tốt nghiệp • Khoa CNTT - ĐH Lạc Hồng</span>
        </div>
        <span className="mx-auto sm:mx-0">
          © 2026 SmartMeal VN • Hệ thống quản lý thực đơn dinh dưỡng &amp; đi chợ thông minh.
        </span>
      </div>

      {/* MODAL QUÊN MẬT KHẨU (3 BƯỚC OTP QUA GMAIL) */}
      <ForgotPasswordModal
        isOpen={isForgotModalOpen}
        initialEmail={loginEmail}
        onClose={() => setIsForgotModalOpen(false)}
        onSuccessLoginRedirect={(resetEmail) => {
          switchMode('login');
          setLoginEmail(resetEmail);
          setLoginPassword('');
          setSuccessMessage('Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.');
        }}
      />
    </div>
  );
};
