import React, { useState, useEffect } from 'react';
import {
  HeartPulse,
  ArrowRight,
  Sparkles,
  ShieldAlert,
  ShoppingCart,
  Snowflake,
  Menu,
  X,
  ChevronDown,
  Dumbbell,
  Wallet,
  CalendarCheck,
  Receipt,
  ShieldCheck,
  Utensils,
  Play,
  Sun,
  Moon
} from 'lucide-react';
import { ProductIntroVideoShowcase } from './ProductIntroVideoShowcase';

export interface LandingPageProps {
  isAuthenticated: boolean;
  userRole?: 'Admin' | 'User' | string;
  userName?: string;
  onNavigateLogin: () => void;
  onNavigateRegister: () => void;
  onNavigateDashboard: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'SmartMeal VN tính toán Calo và Macro (Pro/Carb/Fat) như thế nào?',
    a: 'Hệ thống áp dụng công thức y khoa Mifflin-St Jeor kết hợp hệ số vận động (TDEE) và mục tiêu của bạn (Giảm mỡ giữ cơ, Duy trì, Tăng cơ nạc) để quy đổi chính xác từng gram Đạm, Tinh bột và Chất béo mỗi ngày.',
  },
  {
    q: 'Tính năng Lên lịch đi chợ đối chiếu Tủ lạnh thông minh hoạt động ra sao?',
    a: 'Khi bạn chọn các ngày dự định nấu trên lịch tháng và chọn món ăn, hệ thống tự cộng dồn định lượng nguyên liệu, trừ đi số gram đang còn hạn trong Tủ lạnh của bạn và cho phép tích chọn hoặc xuất file PDF đi chợ.',
  },
  {
    q: 'Cơ chế khóa cứng dị ứng 3 lớp có chặn được món tôi tự gõ tay không?',
    a: 'Có. Ngoài danh mục dị ứng chuẩn (Hải sản có vỏ, Đậu phộng, Trứng, Sữa...), mọi từ khóa dị ứng cá nhân đều được lọc chéo trên toàn bộ Thực đơn tuần, Lịch đi chợ và Trợ lý AI.',
  },
  {
    q: 'Hệ thống nhận diện ngày ăn chay Âm lịch như thế nào?',
    a: 'SmartMeal VN tích hợp bộ quy đổi Âm lịch Việt Nam và 24 Tiết khí thời gian thực. Vào ngày Mùng 1 hoặc Rằm (15 ÂL), hệ thống tự động nhắc lịch và ưu tiên các món chay giàu đạm thực vật.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  isAuthenticated,
  userRole,
  onNavigateLogin,
  onNavigateRegister,
  onNavigateDashboard,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [isTheaterOpen, setIsTheaterOpen] = useState(false);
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

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const primaryCtaAction = isAuthenticated ? onNavigateDashboard : onNavigateRegister;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 selection:bg-emerald-100 selection:text-emerald-900">
      {/* ===================================================================== */}
      {/* 1. HEADER BAR HIỆN ĐẠI (KÍNH MỜ ĐỒNG BỘ THƯƠNG HIỆU & ĐỒ ÁN LHU)      */}
      {/* ===================================================================== */}
      <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-xl border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          {/* Logo SmartMeal VN + LHU Mini Tag */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex items-center gap-2.5 cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md shadow-emerald-600/20 group-hover:scale-105 transition-transform">
                <HeartPulse className="w-5 h-5" />
              </div>
              <div className="text-left">
                <div className="flex items-center gap-1.5">
                  <span className="text-lg font-black tracking-tight text-slate-900">SmartMeal</span>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    VN
                  </span>
                </div>
                <p className="text-[10px] font-semibold text-slate-500 hidden sm:block">
                  Dinh dưỡng AI &amp; Đi chợ thông minh
                </p>
              </div>
            </button>

            <div className="hidden xl:flex items-center gap-2 pl-3 ml-1 border-l border-slate-200">
              <img
                src="/images/lhu-logo.png"
                alt="Trường Đại học Lạc Hồng"
                className="h-6 w-auto object-contain shrink-0"
              />
              <span className="text-[11px] font-semibold text-slate-500">
                Đồ án TN • Khoa CNTT - LHU
              </span>
            </div>
          </div>

          {/* Menu Điều Hướng (Desktop) */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-emerald-600 transition-colors cursor-pointer"
            >
              Hệ phân hệ
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-emerald-600 transition-colors cursor-pointer"
            >
              Quy trình
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('allergy-safety')}
              className="hover:text-emerald-600 transition-colors cursor-pointer"
            >
              An toàn dị ứng
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="hover:text-emerald-600 transition-colors cursor-pointer"
            >
              Hỏi đáp
            </button>
          </nav>

          {/* Cụm Nút Hành Động + Chuyển Sáng/Tối */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsDarkMode((prev) => !prev)}
              className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              title={isDarkMode ? 'Chuyển sang Chế độ Sáng' : 'Chuyển sang Chế độ Tối'}
              aria-label="Chuyển giao diện sáng tối"
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="hidden md:flex items-center gap-2.5">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={onNavigateDashboard}
                  className="bg-slate-900 hover:bg-emerald-600 text-white rounded-xl px-5 py-2.5 text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer flex items-center gap-2"
                >
                  <span>{userRole === 'Admin' ? 'Vào Trang Quản Trị' : 'Vào Bảng Điều Khiển'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onNavigateLogin}
                    className="px-4 py-2.5 rounded-xl text-sm font-bold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50/70 transition-all cursor-pointer"
                  >
                    Đăng nhập
                  </button>
                  <button
                    type="button"
                    onClick={onNavigateRegister}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-5 py-2.5 text-sm font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <span>Bắt đầu ngay</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {/* Nút Menu Mobile */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-xl text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Mở menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Dropdown Mobile */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-slate-100 px-4 py-4 space-y-2 shadow-xl">
            {[
              { id: 'features', label: 'Hệ phân hệ' },
              { id: 'how-it-works', label: 'Quy trình hoạt động' },
              { id: 'allergy-safety', label: 'An toàn dị ứng' },
              { id: 'faq', label: 'Câu hỏi thường gặp' },
            ].map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => scrollToSection(nav.id)}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700"
              >
                {nav.label}
              </button>
            ))}
            <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigateDashboard();
                  }}
                  className="w-full bg-emerald-600 text-white rounded-xl py-2.5 text-sm font-bold"
                >
                  Vào Bảng Điều Khiển
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateLogin();
                    }}
                    className="flex-1 border border-slate-200 text-slate-700 rounded-xl py-2.5 text-sm font-bold"
                  >
                    Đăng nhập
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateRegister();
                    }}
                    className="flex-1 bg-emerald-600 text-white rounded-xl py-2.5 text-sm font-bold"
                  >
                    Bắt đầu ngay
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* ===================================================================== */}
      {/* 2. HERO SECTION HIỆN ĐẠI + KHUNG VIDEO GIỚI THIỆU WEB                 */}
      {/* ===================================================================== */}
      <section className="relative overflow-hidden pt-10 pb-16 lg:pt-16 lg:pb-24">
        {/* Họa tiết lưới mảnh & ánh sáng nền tinh tế */}
        <div
          className="absolute inset-0 opacity-[0.35] pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
        <div className="absolute -top-32 left-1/4 w-[520px] h-[520px] rounded-full bg-emerald-200/40 blur-3xl pointer-events-none" />
        <div className="absolute top-24 -right-24 w-[420px] h-[420px] rounded-full bg-teal-200/35 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Cột Trái (5 cột): Thông điệp sắc gọn & CTA */}
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-emerald-200 shadow-xs text-xs font-bold text-emerald-800">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span>Nền tảng Quản lý Dinh dưỡng &amp; Chi tiêu Đi chợ AI</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 leading-[1.13]">
              Ăn chuẩn dinh dưỡng,
              <span className="block bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 bg-clip-text text-transparent mt-1.5">
                đi chợ thông minh từng bữa.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              <strong className="text-slate-900">SmartMeal VN</strong> kết nối trọn vẹn Thực đơn AI chuẩn TDEE, Lịch ăn chay Âm lịch, Khóa cứng dị ứng thực phẩm với Lịch đi chợ đối chiếu Tủ lạnh ảo và So sánh giá siêu thị thực tế.
            </p>

            {/* Nút CTA Chính + Nút Phóng To Video Giới Thiệu */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={primaryCtaAction}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3.5 rounded-2xl font-bold text-sm shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                <span>{isAuthenticated ? 'Vào Bảng Điều Khiển' : 'Khởi tạo thực đơn ngay'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsTheaterOpen(true)}
                className="bg-white hover:bg-slate-50 text-slate-800 border border-slate-200/90 px-5 py-3.5 rounded-2xl font-bold text-sm shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Play className="w-3 h-3 fill-emerald-700 ml-0.5" />
                </span>
                <span>Phóng to video giới thiệu</span>
              </button>
            </div>

            {/* Chỉ số năng lực thực tế của hệ thống (Không dùng số ảo cường điệu) */}
            <div className="pt-4 border-t border-slate-200/80 grid grid-cols-3 gap-4">
              <div>
                <p className="text-xl sm:text-2xl font-black text-slate-900">06</p>
                <p className="text-[11px] font-semibold text-slate-500">Phân hệ khép kín</p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-black text-emerald-600">03 Lớp</p>
                <p className="text-[11px] font-semibold text-slate-500">Chặn dị ứng thực phẩm</p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-black text-slate-900">Âm lịch</p>
                <p className="text-[11px] font-semibold text-slate-500">Tự nhắc Mùng 1 &amp; Rằm</p>
              </div>
            </div>
          </div>

          {/* Cột Phải (7 cột): Khung Trình Chiếu Video Giới Thiệu Web (60fps Interactive Product Showcase) */}
          <div className="lg:col-span-7">
            <ProductIntroVideoShowcase
              isTheaterOpen={isTheaterOpen}
              onToggleTheater={setIsTheaterOpen}
            />
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. BENTO GRID 6 PHÂN HỆ ĐỒNG BỘ THỰC TẾ TRONG DỰ ÁN                  */}
      {/* ===================================================================== */}
      <section id="features" className="py-20 px-4 sm:px-6 bg-white border-y border-slate-200/70 scroll-mt-20">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="max-w-2xl space-y-3">
            <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              Hệ sinh thái khép kín
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Từ thực đơn cá nhân hóa đến giỏ đi chợ tiết kiệm nhất
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Mọi dữ liệu giữa Thực đơn, Tủ lạnh, Lịch đi chợ và Ví chi tiêu đều liên thông tức thì theo từng tài khoản.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: Sparkles,
                color: 'from-emerald-500 to-teal-600',
                badge: 'Cốt lõi AI',
                title: 'Thực đơn Gym & Lịch Chay Âm lịch',
                desc: 'Cân đối chính xác Calo, Đạm, Tinh bột, Chất béo theo mục tiêu cơ thể và tự động đổi món chay ngày Mùng 1, Rằm.',
              },
              {
                icon: CalendarCheck,
                color: 'from-teal-500 to-cyan-600',
                badge: 'Tính năng mới',
                title: 'Lên Lịch Đi Chợ & Xuất PDF',
                desc: 'Chọn món nấu theo lịch tháng Dương/Âm lịch, tự gộp nguyên liệu, trừ tồn Tủ lạnh ảo và in danh sách PDF đi chợ.',
              },
              {
                icon: ShoppingCart,
                color: 'from-indigo-500 to-violet-600',
                badge: 'Tiết kiệm',
                title: 'So Sánh Giá 3 Chuỗi Chợ / Siêu Thị',
                desc: 'Đối chiếu đơn giá thực tế giữa Bách Hóa Xanh, WinMart+ và Chợ Dân Sinh để gợi ý nơi mua tiết kiệm nhất.',
              },
              {
                icon: Snowflake,
                color: 'from-sky-500 to-blue-600',
                badge: 'Zero-Waste',
                title: 'Tủ Lạnh Thông Minh Chống Lãng Phí',
                desc: 'Theo dõi hạn sử dụng ngăn mát/ngăn đông và ưu tiên gợi ý công thức nấu ngay các nguyên liệu sắp cận date.',
              },
              {
                icon: ShieldAlert,
                color: 'from-rose-500 to-red-600',
                badge: 'An toàn y khoa',
                title: 'Khóa Cứng Dị Ứng 3 Lớp',
                desc: 'Loại bỏ hoàn toàn mọi món ăn chứa thành phần dị ứng của riêng bạn trên cả Kho công thức lẫn Trợ lý AI.',
              },
              {
                icon: Wallet,
                color: 'from-amber-500 to-orange-600',
                badge: 'OCR Hóa đơn',
                title: 'Sổ Chi Tiêu & Quét Hóa Đơn Siêu Thị',
                desc: 'Kiểm soát hạn mức Ví chợ hàng tuần, chụp ảnh hóa đơn OCR để tự động ghi nhận khoản chi và nhập kho Tủ lạnh.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="group rounded-3xl p-6 bg-[#F8FAFC] hover:bg-white border border-slate-200/80 hover:border-emerald-300 hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div
                        className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${item.color} text-white flex items-center justify-center shadow-md`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600">
                        {item.badge}
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-emerald-700 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 4. QUY TRÌNH 3 BƯỚC GỌN GÀNG (#how-it-works)                         */}
      {/* ===================================================================== */}
      <section id="how-it-works" className="py-20 px-4 sm:px-6 bg-[#F8FAFC] scroll-mt-20">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              Trải nghiệm mượt mà
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
              3 bước làm chủ bữa ăn &amp; ngân sách tuần
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: 'Bước 01',
                icon: Dumbbell,
                title: 'Thiết lập thể trạng & Dị ứng',
                desc: 'Nhập chiều cao, cân nặng, mục tiêu tập luyện, hạn mức Ví chợ tuần và danh sách nguyên liệu dị ứng cần khóa cứng.',
              },
              {
                step: 'Bước 02',
                icon: Utensils,
                title: 'Chọn thực đơn & Lên lịch đi chợ',
                desc: 'Nhận thực đơn chuẩn Macro hoặc tự chọn món trên lịch tháng; hệ thống tự trừ đồ sẵn có trong Tủ lạnh và báo giá siêu thị.',
              },
              {
                step: 'Bước 03',
                icon: Receipt,
                title: 'Hoàn tất mua sắm & Đồng bộ tự động',
                desc: 'Xuất PDF đi chợ hoặc quét hóa đơn OCR — nguyên liệu tự nạp vào Tủ lạnh thông minh và khấu trừ chi tiêu tuần.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="bg-white rounded-3xl p-7 border border-slate-200/80 shadow-xs space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 5. CAM KẾT AN TOÀN DỊ ỨNG (#allergy-safety)                           */}
      {/* ===================================================================== */}
      <section id="allergy-safety" className="py-16 px-4 sm:px-6 bg-white scroll-mt-20">
        <div className="no-dark-invert max-w-7xl mx-auto rounded-[32px] bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white p-8 sm:p-12 shadow-2xl border border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
              CƠ CHẾ BẢO VỆ SỨC KHỎE NGƯỜI DÙNG
            </span>
            <h2 className="text-2xl sm:text-3xl font-black leading-tight">
              An tâm tuyệt đối với bộ lọc dị ứng thực phẩm &amp; gợi ý món ăn có thật 100%
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Mọi món ăn do AI gợi ý đều là các món ẩm thực thực tế, quen thuộc với bữa cơm Việt Nam và đã qua kiểm tra chéo thành phần dị ứng cá nhân trước khi hiển thị.
            </p>
          </div>

          <div className="lg:col-span-5 space-y-3">
            {[
              {
                badge: 'LỚP 1 • KHO CÔNG THỨC',
                badgeColor: 'bg-rose-500 text-white',
                title: 'Ẩn hoàn toàn món chứa chất gây dị ứng',
                sub: 'Loại bỏ ngay từ danh sách chọn món và lịch đi chợ.',
              },
              {
                badge: 'LỚP 2 • KHẨU VỊ CÁ NHÂN',
                badgeColor: 'bg-amber-400 text-slate-900',
                title: 'Gắn nhãn nhắc nhở gia vị không thích ăn',
                sub: 'Hiển thị rõ hành, ngò, cay... để bạn chủ động gia giảm.',
              },
              {
                badge: 'LỚP 3 • TRỢ LÝ AI',
                badgeColor: 'bg-emerald-500 text-white',
                title: 'Hoán đổi nguồn Đạm an toàn tương đương',
                sub: 'Giữ nguyên mục tiêu Calo & Protein khi thay thế nguyên liệu.',
              },
            ].map((row) => (
              <div
                key={row.badge}
                className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1"
              >
                <span className={`inline-block text-[10px] font-black px-2 py-0.5 rounded ${row.badgeColor}`}>
                  {row.badge}
                </span>
                <p className="text-sm font-bold text-white pt-0.5">{row.title}</p>
                <p className="text-xs text-slate-400">{row.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 6. HỎI ĐÁP NHANH (#faq) & BANNER CTA CUỐI TRANG                       */}
      {/* ===================================================================== */}
      <section id="faq" className="py-20 px-4 sm:px-6 bg-[#F8FAFC] border-t border-slate-200/70 scroll-mt-20">
        <div className="max-w-3xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Câu hỏi thường gặp
            </h2>
            <p className="text-sm text-slate-600">
              Giải đáp nhanh các thắc mắc khi trải nghiệm hệ thống SmartMeal VN.
            </p>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-sm font-bold text-slate-900">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-emerald-600' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* CTA Card */}
          <div className="mt-12 rounded-3xl bg-gradient-to-r from-emerald-600 to-teal-600 p-8 sm:p-10 text-white text-center shadow-xl shadow-emerald-600/20 space-y-4">
            <h3 className="text-xl sm:text-3xl font-black tracking-tight">
              Bắt đầu lên thực đơn &amp; lịch đi chợ thông minh ngay hôm nay
            </h3>
            <p className="text-xs sm:text-sm text-emerald-100 max-w-lg mx-auto">
              Đăng ký miễn phí bằng tài khoản Gmail chỉ trong 1 phút.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={primaryCtaAction}
                className="bg-white hover:bg-emerald-50 text-emerald-700 font-extrabold px-7 py-3.5 rounded-2xl text-sm shadow-md transition-all hover:-translate-y-0.5 inline-flex items-center gap-2 cursor-pointer"
              >
                <span>{isAuthenticated ? 'Vào Bảng Điều Khiển' : 'Tạo tài khoản miễn phí'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 7. FOOTER HỌC THUẬT & THƯƠNG HIỆU                                    */}
      {/* ===================================================================== */}
      <footer className="bg-white border-t border-slate-200/80 py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 flex items-center justify-center text-white">
                <HeartPulse className="w-4 h-4" />
              </div>
              <span className="font-black text-slate-900">SmartMeal VN</span>
            </div>
            <span className="hidden sm:inline text-slate-300">•</span>
            <div className="flex items-center gap-2.5 bg-slate-50 px-3.5 py-1.5 rounded-xl border border-slate-200/80">
              <img
                src="/images/lhu-logo.png"
                alt="Trường Đại học Lạc Hồng"
                className="h-7 w-auto object-contain shrink-0"
              />
              <span className="text-[11px] font-semibold text-slate-600 leading-tight">
                Đồ án Tốt nghiệp • Khoa CNTT - Trường Đại học Lạc Hồng
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-semibold text-slate-600">
            <button
              type="button"
              onClick={onNavigateLogin}
              className="hover:text-emerald-600 transition-colors cursor-pointer"
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={onNavigateRegister}
              className="hover:text-emerald-600 transition-colors cursor-pointer"
            >
              Đăng ký
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-emerald-600 transition-colors cursor-pointer"
            >
              Hệ phân hệ
            </button>
            <span className="text-slate-400 font-normal">© 2026 SmartMeal VN</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
