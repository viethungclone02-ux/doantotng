import React, { useState } from 'react';
import {
  Heart,
  Zap,
  ArrowRight,
  CheckCircle2,
  Star,
  Sparkles,
  ShieldAlert,
  ShoppingCart,
  Snowflake,
  Menu,
  X,
  ChevronDown,
  Flame,
  Dumbbell,
  Wallet,
  CalendarDays,
  AlertTriangle,
  Receipt,
  Clock,
  ShieldCheck,
  Utensils,
  Leaf
} from 'lucide-react';

export interface LandingPageProps {
  isAuthenticated: boolean;
  userRole?: 'Admin' | 'User' | string;
  userName?: string;
  onNavigateLogin: () => void;
  onNavigateRegister: () => void;
  onNavigateDashboard: () => void;
}

const PREVIEW_PLANS = {
  gym: {
    label: 'Ngày Tập Gym • Tăng Cơ',
    badge: '150g Đạm • 1.850 kcal',
    budgetUsed: 418000,
    budgetTotal: 600000,
    allergyBlocked: ['Đậu phộng', 'Tôm & Giáp xác'],
    meals: [
      {
        slot: 'Bữa Sáng',
        name: 'Yến mạch nấu sữa đậu nành & Hạt chia',
        kcal: 420,
        protein: 24,
        cost: '18.000đ',
        store: 'Bách Hóa Xanh',
      },
      {
        slot: 'Bữa Trưa',
        name: 'Cơm gạo lứt ức gà áp chảo sốt tiêu đen',
        kcal: 680,
        protein: 58,
        cost: '32.000đ',
        store: 'Chợ Dân Sinh',
      },
      {
        slot: 'Bữa Tối',
        name: 'Cá hồi nướng chanh leo & Bông cải xanh',
        kcal: 590,
        protein: 48,
        cost: '48.000đ',
        store: 'WinMart+',
      },
    ],
  },
  vegetarian: {
    label: 'Ngày Rằm Chay (15 Âm Lịch)',
    badge: 'Tự động đổi thực đơn chay',
    budgetUsed: 325000,
    budgetTotal: 600000,
    allergyBlocked: ['Đậu phộng', 'Tôm & Giáp xác'],
    meals: [
      {
        slot: 'Bữa Sáng',
        name: 'Phở chay nấm đùi gà & Tàu hũ ky giòn',
        kcal: 380,
        protein: 22,
        cost: '18.000đ',
        store: 'Chợ Dân Sinh',
      },
      {
        slot: 'Bữa Trưa',
        name: 'Đậu hũ non sốt nấm đông cô & Cơm gạo lứt',
        kcal: 560,
        protein: 32,
        cost: '24.000đ',
        store: 'Bách Hóa Xanh',
      },
      {
        slot: 'Bữa Tối',
        name: 'Canh chua chay nấm bào ngư & Đậu bắp',
        kcal: 490,
        protein: 28,
        cost: '22.000đ',
        store: 'Chợ Dân Sinh',
      },
    ],
  },
};

const FAQ_ITEMS = [
  {
    q: 'SmartMeal VN tính toán Calo và Macro (Pro/Carb/Fat) như thế nào?',
    a: 'Hệ thống áp dụng công thức y khoa Mifflin-St Jeor kết hợp hệ số vận động (TDEE) và mục tiêu của bạn (Giảm mỡ giữ cơ, Duy trì, Tăng cơ nạc) để quy đổi chính xác gram Đạm, Tinh bột và Chất béo, kèm cảnh báo ngưỡng an toàn.',
  },
  {
    q: 'Cơ chế khóa cứng dị ứng 3 lớp có chặn được món tôi tự gõ tay không?',
    a: 'Có. Ngoài danh mục dị ứng chuẩn (Tôm, Đậu phộng, Trứng, Sữa...), mọi từ khóa dị ứng bạn tự nhập tay đều được lọc ở mọi thực đơn AI và kho công thức để loại bỏ hoàn toàn nguy cơ ăn nhầm.',
  },
  {
    q: 'Tính năng tự động ăn chay lịch Âm hoạt động ra sao?',
    a: 'Bạn chỉ cần bật chế độ ăn chay Âm lịch (Mùng 1 & Rằm hoặc tùy chọn thêm ngày 14, 30) trong phần Cài đặt. SmartMeal VN tự động quy đổi ngày Âm lịch thực tế và chuyển toàn bộ bữa ăn ngày đó sang món chay giàu đạm thực vật.',
  },
  {
    q: 'Giỏ đi chợ có trừ sẵn nguyên liệu đang có trong Tủ lạnh ảo không?',
    a: 'Có. Khi lập danh sách đi chợ cho thực đơn tuần, hệ thống tự đối chiếu định lượng với Tủ lạnh ảo của bạn, chỉ tính phần thiếu cần mua thêm và gợi ý nơi bán rẻ nhất giữa Bách Hóa Xanh, WinMart+ và Chợ truyền thống.',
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
  const [previewMode, setPreviewMode] = useState<'gym' | 'vegetarian'>('gym');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const activePreview = PREVIEW_PLANS[previewMode];
  const budgetPct = Math.round((activePreview.budgetUsed / activePreview.budgetTotal) * 100);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const primaryCtaAction = isAuthenticated ? onNavigateDashboard : onNavigateRegister;

  return (
    <div className="min-h-screen bg-white text-[#0F172A] selection:bg-emerald-100 selection:text-emerald-900">
      {/* ===================================================================== */}
      {/* 1. FLOATING NAVBAR (THANH ĐIỀU HƯỚNG DẠNG VIÊN THUỐC NỔI)            */}
      {/* ===================================================================== */}
      <div className="sticky top-4 z-50 px-4">
        <header className="max-w-5xl mx-auto px-4 sm:px-6 py-3 rounded-full bg-white/90 backdrop-blur-md shadow-lg border border-slate-100 flex items-center justify-between gap-4">
          {/* Logo SmartMeal VN */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 cursor-pointer shrink-0"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#10B981] to-[#059669] flex items-center justify-center shadow-md shadow-emerald-600/20">
              <Heart className="w-5 h-5 text-white fill-white/30" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F172A]">
                SmartMeal
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-[#059669] border border-emerald-200">
                VN
              </span>
            </div>
          </button>

          {/* Menu Smooth Scroll (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-[#059669] transition-colors cursor-pointer"
            >
              Tính năng
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-[#059669] transition-colors cursor-pointer"
            >
              Cách hoạt động
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('allergy-safety')}
              className="hover:text-[#059669] transition-colors cursor-pointer"
            >
              An toàn dị ứng
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="hover:text-[#059669] transition-colors cursor-pointer"
            >
              Câu hỏi thường gặp
            </button>
          </nav>

          {/* CTA Bên Phải */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onNavigateDashboard}
                className="bg-[#059669] hover:bg-emerald-700 text-white rounded-full px-5 py-2 text-sm font-semibold shadow-md shadow-emerald-600/20 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <span>{userRole === 'Admin' ? 'Vào bảng điều khiển' : 'Vào bảng điều khiển'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onNavigateLogin}
                  className="text-sm font-semibold text-slate-600 hover:text-[#059669] px-3 py-1.5 transition-colors cursor-pointer"
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  onClick={onNavigateRegister}
                  className="bg-[#059669] hover:bg-emerald-700 text-white rounded-full px-5 py-2 text-sm font-semibold shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                >
                  Bắt đầu ngay
                </button>
              </>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-full text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Mở menu điều hướng"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </header>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden max-w-5xl mx-auto mt-2 p-4 rounded-3xl bg-white/95 backdrop-blur-md shadow-xl border border-slate-100 space-y-2 animate-in fade-in duration-200">
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="w-full text-left px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#059669]"
            >
              Tính năng
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="w-full text-left px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#059669]"
            >
              Cách hoạt động
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('allergy-safety')}
              className="w-full text-left px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#059669]"
            >
              An toàn dị ứng
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="w-full text-left px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#059669]"
            >
              Câu hỏi thường gặp
            </button>
            <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigateDashboard();
                  }}
                  className="w-full bg-[#059669] hover:bg-emerald-700 text-white rounded-full py-2.5 text-sm font-semibold"
                >
                  Vào bảng điều khiển
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateLogin();
                    }}
                    className="flex-1 border border-slate-200 text-slate-700 rounded-full py-2.5 text-sm font-semibold"
                  >
                    Đăng nhập
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigateRegister();
                    }}
                    className="flex-1 bg-[#059669] text-white rounded-full py-2.5 text-sm font-semibold"
                  >
                    Bắt đầu ngay
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 2. HERO SECTION (2 CỘT - TÂM ĐIỂM MÀN HÌNH ĐẦU TIÊN)                  */}
      {/* ===================================================================== */}
      <section className="relative overflow-hidden">
        {/* Background gradient subtle accents */}
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-emerald-100/50 blur-3xl pointer-events-none" />
        <div className="absolute top-20 right-0 w-96 h-96 rounded-full bg-teal-100/40 blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center max-w-7xl mx-auto py-14 lg:py-20 px-6">
          {/* Cột Trái (6 cột) */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-3.5 py-1.5 text-xs font-bold tracking-wide">
              <Zap className="w-3.5 h-3.5 text-[#059669] fill-[#059669]" />
              <span>TIẾT KIỆM +7 GIỜ/TUẦN &amp; 30% TIỀN ĐI CHỢ</span>
            </div>

            <h1 className="text-4xl sm:text-5xl xl:text-[54px] font-extrabold tracking-tight leading-[1.12]">
              <span className="block text-[#0F172A]">Không cần tính calo</span>
              <span className="block text-[#059669] mt-1">Chỉ chọn món tủ &amp; ngân sách</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              Giảm mỡ, tăng cơ cùng trợ lý AI <strong className="text-[#0F172A]">SmartMeal VN</strong>: tự động tính chuẩn Calo &amp; Pro|Carb|Fat, lọc cứng dị ứng thực phẩm, tự động ăn chay lịch Âm — kèm Giỏ đi chợ so sánh giá siêu thị và trừ sẵn đồ trong tủ lạnh.
            </p>

            {/* Cụm CTA */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
              <button
                type="button"
                onClick={primaryCtaAction}
                className="bg-[#059669] hover:bg-emerald-700 text-white px-7 py-4 rounded-2xl font-bold text-sm sm:text-base shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all hover:-translate-y-0.5 cursor-pointer"
              >
                <span>{isAuthenticated ? 'VÀO BẢNG ĐIỀU KHIỂN' : 'TẠO THỰC ĐƠN MIỄN PHÍ NGAY'}</span>
                <ArrowRight className="w-5 h-5" />
              </button>

              <div className="space-y-1 text-xs text-slate-600">
                <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>Miễn phí 100% • 1 phút thiết lập</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-500">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                  <span>Đồng bộ dữ liệu thời gian thực</span>
                </div>
              </div>
            </div>

            {/* Social Proof */}
            <div className="pt-3 flex flex-wrap items-center gap-4">
              <div className="flex -space-x-2">
                {[
                  { bg: 'bg-emerald-600', text: 'MH' },
                  { bg: 'bg-teal-600', text: 'TL' },
                  { bg: 'bg-slate-800', text: 'QA' },
                  { bg: 'bg-emerald-500', text: 'KN' },
                ].map((av, idx) => (
                  <div
                    key={idx}
                    className={`w-9 h-9 rounded-full ${av.bg} text-white text-xs font-bold flex items-center justify-center ring-2 ring-white shadow-sm`}
                  >
                    {av.text}
                  </div>
                ))}
              </div>
              <div>
                <div className="flex items-center gap-0.5 text-amber-400">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-xs font-semibold text-slate-600 mt-0.5">
                  4.700+ Người dùng Gym &amp; Healthy tin chọn
                </p>
              </div>
            </div>
          </div>

          {/* Cột Phải (6 cột - Mockup trình duyệt macOS nghiêng nhẹ) */}
          <div className="lg:col-span-6">
            <div className="bg-slate-900 rounded-3xl p-3 shadow-2xl border-4 border-slate-800 transform lg:rotate-2 hover:rotate-0 transition-transform duration-500">
              {/* Top Chrome Bar */}
              <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800 mb-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-rose-500" />
                  <span className="w-3 h-3 rounded-full bg-amber-400" />
                  <span className="w-3 h-3 rounded-full bg-emerald-500" />
                </div>
                <div className="px-3 py-1 rounded-full bg-slate-800 text-[11px] font-medium text-slate-300 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
                  smartmeal.vn/meal-planner
                </div>
                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                  Live Preview
                </span>
              </div>

              {/* Interactive Preview Content */}
              <div className="bg-slate-50 rounded-2xl p-4 sm:p-5 space-y-4 text-left">
                {/* Switcher Chế độ Preview */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('gym')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        previewMode === 'gym'
                          ? 'bg-[#059669] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Dumbbell className="w-3.5 h-3.5" />
                      Ngày Tập Gym
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('vegetarian')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        previewMode === 'vegetarian'
                          ? 'bg-[#059669] text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Leaf className="w-3.5 h-3.5" />
                      Rằm Chay (15 ÂL)
                    </button>
                  </div>

                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                    {activePreview.badge}
                  </span>
                </div>

                {/* Thanh Ngân Sách & Lọc Dị Ứng */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-white rounded-xl p-3 border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-600 flex items-center gap-1">
                        <Wallet className="w-3.5 h-3.5 text-[#059669]" />
                        Ngân sách tuần
                      </span>
                      <span className="font-extrabold text-[#059669]">
                        {activePreview.budgetUsed.toLocaleString('vi-VN')}đ / 600k
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#059669] transition-all duration-500"
                        style={{ width: `${budgetPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="bg-white rounded-xl p-3 border border-rose-200/80 space-y-1">
                    <span className="text-[11px] font-bold text-rose-700 flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                      Đã khóa cứng dị ứng:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {activePreview.allergyBlocked.map((item) => (
                        <span
                          key={item}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200"
                        >
                          ✕ {item}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Danh sách thẻ món ăn trong ngày */}
                <div className="space-y-2.5">
                  {activePreview.meals.map((meal) => (
                    <div
                      key={meal.slot}
                      className="bg-white rounded-xl p-3 border border-slate-200/90 hover:border-emerald-300 transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-[#059669]">
                            {meal.slot}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium truncate">
                            Rẻ nhất tại {meal.store}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-[#0F172A] mt-1 truncate">
                          {meal.name}
                        </p>
                      </div>

                      <div className="text-right shrink-0 space-y-0.5">
                        <div className="flex items-center justify-end gap-1.5 text-[11px] font-bold">
                          <span className="text-amber-600 flex items-center gap-0.5">
                            <Flame className="w-3 h-3" /> {meal.kcal}
                          </span>
                          <span className="text-slate-300">|</span>
                          <span className="text-indigo-600">{meal.protein}g Đạm</span>
                        </div>
                        <div className="text-xs font-extrabold text-[#059669]">{meal.cost}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. SECTION "BẠN CÓ ĐANG..." (NỖI ĐAU CỦA NGƯỜI DÙNG)                   */}
      {/* ===================================================================== */}
      <section className="bg-slate-50 py-20 px-6 border-y border-slate-100">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-block text-xs font-extrabold uppercase tracking-widest text-[#059669] bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              Vấn đề thường gặp
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
              BẠN CÓ ĐANG...
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Ăn uống lành mạnh và tập luyện không nên tốn hàng giờ tính toán hay lo lắng chuyện tiền chợ mỗi ngày.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Dumbbell,
                color: 'bg-emerald-50 text-[#059669]',
                text: 'Đau đầu không biết hôm nay ăn gì vừa đủ Đạm tập Gym vừa không vượt ngân sách?',
              },
              {
                icon: Clock,
                color: 'bg-amber-50 text-amber-600',
                text: 'Mua đồ siêu thị về nhét tủ lạnh rồi quên nấu tới lúc hết hạn phải bỏ đi?',
              },
              {
                icon: Receipt,
                color: 'bg-sky-50 text-sky-600',
                text: 'Ngại ghi chép chi tiêu đi chợ bằng tay từng món sau mỗi lần đi siêu thị?',
              },
              {
                icon: AlertTriangle,
                color: 'bg-rose-50 text-rose-600',
                text: 'Lo lắng món ăn dính thành phần gây dị ứng hoặc quên ngày Mùng 1 / Rằm ăn chay?',
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={idx}
                  className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-md hover:border-emerald-200 transition-all space-y-4"
                >
                  <div className={`w-12 h-12 rounded-2xl ${item.color} flex items-center justify-center`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <p className="text-sm sm:text-[15px] font-semibold text-[#0F172A] leading-relaxed">
                    “{item.text}”
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 4. SECTION TÍNH NĂNG NỔI BẬT (BENTO GRID 4 TÍNH NĂNG CỐT LÕI)          */}
      {/* ===================================================================== */}
      <section id="features" className="py-20 px-6 bg-white scroll-mt-24">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-block text-xs font-extrabold uppercase tracking-widest text-[#059669] bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              4 Trụ cột công nghệ
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
              Mọi thứ bạn cần trong một hệ thống đồng bộ
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Kết nối liền mạch giữa Thực đơn AI, Hồ sơ dị ứng, Tủ lạnh ảo và Giá siêu thị thực tế.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Feature 1 */}
            <div className="rounded-3xl p-8 bg-slate-50 border border-slate-200/80 hover:border-emerald-300 transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#10B981] to-[#059669] text-white flex items-center justify-center shadow-md shadow-emerald-600/20">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold text-[#0F172A]">
                ✨ AI Xếp Thực Đơn &amp; Lịch Chay Âm Lịch
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Tự tính TDEE/Macro chuẩn y khoa theo cân nặng, mục tiêu Gym và tự động đổi toàn bộ bữa ăn sang món chay vào ngày Mùng 1, Rằm Âm lịch.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="rounded-3xl p-8 bg-slate-50 border border-slate-200/80 hover:border-rose-300 transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-rose-600 text-white flex items-center justify-center shadow-md shadow-rose-600/20">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold text-[#0F172A]">
                🛡️ Khóa Cứng Dị Ứng 3 Lớp
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Chặn tuyệt đối nguyên liệu dị ứng (kể cả từ khóa người dùng tự gõ tay) khỏi mọi gợi ý món và cảnh báo rõ ràng từng gia vị không thích ăn.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="rounded-3xl p-8 bg-slate-50 border border-slate-200/80 hover:border-emerald-300 transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center shadow-md shadow-teal-600/20">
                <ShoppingCart className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold text-[#0F172A]">
                🛒 So Sánh Giá Chợ &amp; Quét Hóa Đơn OCR
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Tự trừ đồ có sẵn trong Tủ lạnh ảo, so sánh giá giữa Bách Hóa Xanh / WinMart / Chợ và chụp hóa đơn siêu thị tự động ghi chi tiêu trừ ví.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="rounded-3xl p-8 bg-slate-50 border border-slate-200/80 hover:border-sky-300 transition-all space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-sky-600/20">
                <Snowflake className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold text-[#0F172A]">
                ❄️ Tủ Lạnh Thông Minh (Zero-Waste)
              </h3>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Cảnh báo nguyên liệu sắp hết hạn trong tủ mát/tủ đông và dùng AI gợi ý món “vét tủ” ngon miệng tốn 0đ đi chợ.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* CÁCH HOẠT ĐỘNG (#how-it-works)                                        */}
      {/* ===================================================================== */}
      <section id="how-it-works" className="py-20 px-6 bg-slate-50 border-t border-slate-100 scroll-mt-24">
        <div className="max-w-7xl mx-auto space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-block text-xs font-extrabold uppercase tracking-widest text-[#059669] bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              Quy trình 3 bước
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
              Cách SmartMeal VN hoạt động
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                icon: CalendarDays,
                title: 'Thiết lập hồ sơ 1 phút',
                desc: 'Nhập chiều cao, cân nặng, mục tiêu tập luyện, ngân sách tuần, lịch chay Âm lịch và các món dị ứng/không thích.',
              },
              {
                step: '02',
                icon: Utensils,
                title: 'AI lên lịch & Tối ưu giỏ chợ',
                desc: 'Hệ thống xếp thực đơn đủ Calo & Macro từng bữa, tự đối chiếu Tủ lạnh ảo và chọn siêu thị giá tốt nhất.',
              },
              {
                step: '03',
                icon: Receipt,
                title: 'Nấu ăn & Quét bill tự động',
                desc: 'Đánh dấu đã nấu để cập nhật Macro hôm nay, hoặc chụp hóa đơn OCR để trừ ví và nạp đồ vào Tủ lạnh ảo.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="bg-white rounded-3xl p-7 border border-slate-200 shadow-sm space-y-4 relative overflow-hidden"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#059669] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-3xl font-black text-slate-200">{item.step}</span>
                  </div>
                  <h3 className="text-lg font-extrabold text-[#0F172A]">{item.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* AN TOÀN DỊ ỨNG (#allergy-safety)                                      */}
      {/* ===================================================================== */}
      <section id="allergy-safety" className="py-20 px-6 bg-white scroll-mt-24">
        <div className="max-w-6xl mx-auto rounded-3xl bg-slate-900 text-white p-8 sm:p-12 shadow-xl border border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
              BẢO VỆ AN TOÀN DỊ ỨNG KÉP
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              Chặn tuyệt đối thành phần dị ứng &amp; gợi ý nguyên liệu thay thế tương đương Đạm
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Dù bạn dị ứng hải sản có vỏ, đậu phộng, lactose hay tự nhập từ khóa riêng (nhộng tằm, mắm ruốc...), hệ thống luôn kiểm tra chéo ở tầng Backend &amp; AI trước khi hiển thị món ăn.
            </p>
          </div>

          <div className="lg:col-span-5 space-y-3">
            {[
              {
                badge: 'CHẶN ĐỎ TUYỆT ĐỐI',
                badgeColor: 'bg-rose-500 text-white',
                title: 'Loại bỏ khỏi Kho món & Gợi ý AI',
                sub: 'Không xuất hiện trong thực đơn tuần của bạn.',
              },
              {
                badge: 'CẢNH BÁO VÀNG',
                badgeColor: 'bg-amber-400 text-slate-900',
                title: 'Ghi rõ gia vị không thích ăn',
                sub: 'VD: “Cảnh báo: Có hành lá, mắm tôm” ngay trên thẻ món.',
              },
              {
                badge: 'ĐỔI MÓN AN TOÀN',
                badgeColor: 'bg-[#10B981] text-white',
                title: 'Hoán đổi nguyên liệu tương đương Macro',
                sub: 'Giữ nguyên lượng Đạm & Calo khi thay nguyên liệu.',
              },
            ].map((row) => (
              <div
                key={row.badge}
                className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700/80 space-y-1"
              >
                <span className={`inline-block text-[10px] font-black px-2 py-0.5 rounded ${row.badgeColor}`}>
                  {row.badge}
                </span>
                <p className="text-sm font-bold text-white">{row.title}</p>
                <p className="text-xs text-slate-400">{row.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* CÂU HỎI THƯỜNG GẶP (#faq)                                             */}
      {/* ===================================================================== */}
      <section id="faq" className="py-20 px-6 bg-slate-50 border-t border-slate-100 scroll-mt-24">
        <div className="max-w-3xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-extrabold text-[#0F172A] tracking-tight">
              Câu hỏi thường gặp
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Giải đáp nhanh về cách sử dụng SmartMeal VN.
            </p>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-bold text-[#0F172A]">{item.q}</span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#059669]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 5. SECTION CTA CUỐI TRANG & FOOTER GỌN GÀNG                           */}
      {/* ===================================================================== */}
      <section className="py-16 px-6 bg-white">
        <div className="max-w-5xl mx-auto bg-gradient-to-r from-[#059669] to-teal-600 rounded-3xl p-10 sm:p-14 text-white text-center shadow-xl shadow-emerald-600/20 space-y-6">
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight max-w-2xl mx-auto leading-tight">
            Sẵn sàng ăn sạch, đủ đạm và tiết kiệm hơn mỗi tuần?
          </h2>
          <p className="text-sm sm:text-base text-emerald-100 max-w-xl mx-auto">
            Thiết lập hồ sơ cá nhân trong 1 phút — đồng bộ thực đơn AI, tủ lạnh ảo và giỏ đi chợ tiết kiệm ngay hôm nay.
          </p>
          <div>
            <button
              type="button"
              onClick={primaryCtaAction}
              className="bg-white hover:bg-emerald-50 text-[#059669] font-extrabold px-8 py-4 rounded-2xl shadow-lg transition-all hover:-translate-y-0.5 inline-flex items-center gap-2 cursor-pointer"
            >
              <span>{isAuthenticated ? 'Vào bảng điều khiển' : 'Bắt đầu miễn phí ngay'}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-50 border-t border-slate-200/80 py-10 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#059669] flex items-center justify-center text-white">
                <Heart className="w-4 h-4 fill-white/30" />
              </div>
              <span className="font-extrabold text-[#0F172A]">SmartMeal VN</span>
            </div>
            <span className="hidden sm:inline text-slate-300">•</span>
            <div className="flex items-center gap-2.5 bg-white px-3 py-1.5 rounded-xl border border-slate-200/80 shadow-sm">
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
              className="hover:text-[#059669] transition-colors cursor-pointer"
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={onNavigateRegister}
              className="hover:text-[#059669] transition-colors cursor-pointer"
            >
              Đăng ký
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-[#059669] transition-colors cursor-pointer"
            >
              Tính năng
            </button>
            <span className="text-slate-400 font-normal">© 2026 SmartMeal VN</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
