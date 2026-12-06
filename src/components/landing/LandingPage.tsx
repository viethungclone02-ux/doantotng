import React, { useState, useEffect, useRef } from 'react';
import {
  HeartPulse,
  ArrowRight,
  CheckCircle2,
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
  CalendarCheck,
  Receipt,
  ShieldCheck,
  Utensils,
  Leaf,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  RotateCcw,
  Volume2,
  VolumeX,
  FileText,
  Store
} from 'lucide-react';

export interface LandingPageProps {
  isAuthenticated: boolean;
  userRole?: 'Admin' | 'User' | string;
  userName?: string;
  onNavigateLogin: () => void;
  onNavigateRegister: () => void;
  onNavigateDashboard: () => void;
}

interface IntroScene {
  id: number;
  timeRange: string;
  shortTitle: string;
  caption: string;
  urlPath: string;
}

const INTRO_SCENES: IntroScene[] = [
  {
    id: 0,
    timeRange: '00:00',
    shortTitle: 'Thực đơn AI & Lịch Âm',
    caption: 'Tự động tính chuẩn Calo/Macro theo thể trạng và chuyển sang thực đơn Chay vào ngày Mùng 1, Rằm.',
    urlPath: 'smartmeal.vn/dashboard • Thực đơn Dinh dưỡng',
  },
  {
    id: 1,
    timeRange: '00:06',
    shortTitle: 'Lên lịch đi chợ & PDF',
    caption: 'Chọn món theo lịch tháng, tự động trừ nguyên liệu sẵn có trong Tủ lạnh ảo và xuất danh sách PDF.',
    urlPath: 'smartmeal.vn/dashboard • Lên lịch đi chợ',
  },
  {
    id: 2,
    timeRange: '00:12',
    shortTitle: 'So giá chợ & Quét Bill OCR',
    caption: 'Đối chiếu giá thực tế giữa Bách Hóa Xanh, WinMart+, Chợ Dân Sinh và quét hóa đơn tự trừ Ví tuần.',
    urlPath: 'smartmeal.vn/dashboard • So sánh giá & Ví chợ',
  },
  {
    id: 3,
    timeRange: '00:18',
    shortTitle: 'Khóa cứng dị ứng 3 lớp',
    caption: 'Chặn tuyệt đối mọi thành phần gây dị ứng từ Kho món ăn đến Trợ lý AI, gợi ý đạm thay thế an toàn.',
    urlPath: 'smartmeal.vn/dashboard • Hồ sơ An toàn Dị ứng',
  },
];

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

const SCENE_DURATION_MS = 6000;
const TOTAL_DURATION_MS = INTRO_SCENES.length * SCENE_DURATION_MS; // 24s

export const LandingPage: React.FC<LandingPageProps> = ({
  isAuthenticated,
  userRole,
  onNavigateLogin,
  onNavigateRegister,
  onNavigateDashboard,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Trạng thái Video Giới Thiệu Web (Hỗ trợ cả file /videos/intro.mp4 thật nếu có + Animated Reel sắc nét)
  const [hasCustomMp4, setHasCustomMp4] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [isTheaterOpen, setIsTheaterOpen] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const heroVideoSectionRef = useRef<HTMLDivElement | null>(null);

  // Chạy timeline mượt cho Animated Web Intro Reel khi chưa gắn file MP4 ngoài
  useEffect(() => {
    if (hasCustomMp4 || !isPlaying) return;
    const interval = setInterval(() => {
      setElapsedMs((prev) => (prev + 100) % TOTAL_DURATION_MS);
    }, 100);
    return () => clearInterval(interval);
  }, [hasCustomMp4, isPlaying]);

  const activeSceneIdx = Math.min(
    INTRO_SCENES.length - 1,
    Math.floor(elapsedMs / SCENE_DURATION_MS)
  );
  const activeScene = INTRO_SCENES[activeSceneIdx];
  const progressPercent = (elapsedMs / TOTAL_DURATION_MS) * 100;

  const formatTime = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const secs = String(totalSec % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const togglePlay = () => {
    if (hasCustomMp4 && videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play();
        setIsPlaying(true);
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const jumpToScene = (idx: number) => {
    setElapsedMs(idx * SCENE_DURATION_MS);
    setIsPlaying(true);
  };

  const handleScrubBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    if (hasCustomMp4 && videoRef.current && videoRef.current.duration) {
      videoRef.current.currentTime = ratio * videoRef.current.duration;
    } else {
      setElapsedMs(Math.floor(ratio * (TOTAL_DURATION_MS - 1)));
    }
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const primaryCtaAction = isAuthenticated ? onNavigateDashboard : onNavigateRegister;

  // Component khung nội dung Video Giới Thiệu Web (dùng chung cho Hero & chế độ Phóng to Theater)
  const renderIntroVideoPlayer = (expanded = false) => (
    <div
      className={`rounded-[28px] bg-[#0B1120] border border-slate-800/90 shadow-[0_28px_70px_-15px_rgba(15,23,42,0.45)] overflow-hidden text-white select-none ${
        expanded ? 'w-full max-w-5xl mx-auto' : 'w-full'
      }`}
    >
      {/* Top Browser / Player Bar */}
      <div className="px-4 py-3 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <span className="w-3 h-3 rounded-full bg-rose-500/90" />
          <span className="w-3 h-3 rounded-full bg-amber-400/90" />
          <span className="w-3 h-3 rounded-full bg-emerald-500/90" />
        </div>

        <div className="px-3.5 py-1 rounded-full bg-slate-800/90 border border-slate-700/70 text-[11px] font-medium text-slate-300 flex items-center gap-2 truncate">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isPlaying ? 'bg-rose-500 animate-pulse' : 'bg-slate-500'
            }`}
          />
          <span className="truncate">{activeScene.urlPath}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            Video Giới Thiệu • HD
          </span>
          <button
            type="button"
            onClick={() => setIsTheaterOpen(!expanded)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title={expanded ? 'Thu nhỏ video' : 'Xem rộng toàn màn hình'}
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Viewport Video (16:10) */}
      <div
        onClick={togglePlay}
        className={`relative bg-gradient-to-br from-slate-950 via-[#0F172A] to-emerald-950/70 cursor-pointer overflow-hidden ${
          expanded ? 'min-h-[420px] sm:min-h-[490px]' : 'min-h-[340px] sm:min-h-[380px]'
        } flex flex-col justify-between p-4 sm:p-6`}
      >
        {/* Thẻ <video> thật tự động kích hoạt nếu bạn đặt file public/videos/intro.mp4 */}
        <video
          ref={videoRef}
          src="/videos/intro.mp4"
          autoPlay
          loop
          muted={isMuted}
          playsInline
          onLoadedData={() => setHasCustomMp4(true)}
          onError={() => setHasCustomMp4(false)}
          onTimeUpdate={(e) => {
            if (hasCustomMp4 && e.currentTarget.duration) {
              setElapsedMs(
                (e.currentTarget.currentTime / e.currentTarget.duration) * TOTAL_DURATION_MS
              );
            }
          }}
          className={`absolute inset-0 w-full h-full object-cover ${
            hasCustomMp4 ? 'block z-10' : 'hidden'
          }`}
        />

        {/* Animated Motion Reel của hệ thống SmartMeal VN (hiển thị sắc nét ngay lập tức khi chưa có file MP4 riêng) */}
        {!hasCustomMp4 && (
          <>
            {/* Ambient Glow */}
            <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 -left-20 w-64 h-64 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />

            {/* Top HUD in Video */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-bold text-emerald-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Cảnh {activeSceneIdx + 1}/4: {activeScene.shortTitle}</span>
              </div>
              <span className="text-[11px] font-mono font-semibold text-slate-400 bg-slate-900/80 px-2.5 py-1 rounded-lg border border-slate-800">
                {formatTime(elapsedMs)} / {formatTime(TOTAL_DURATION_MS)}
              </span>
            </div>

            {/* 4 Cảnh Chuyển Động Minh Họa Trực Quan Luồng Web */}
            <div className="relative z-10 my-auto py-3">
              {/* CẢNH 1: THỰC ĐƠN AI & LỊCH CHAY ÂM LỊCH */}
              {activeSceneIdx === 0 && (
                <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-2xl bg-white/95 text-slate-900 shadow-lg">
                      <span className="text-[10px] font-bold uppercase text-emerald-600">Mục tiêu hôm nay</span>
                      <p className="text-base font-black mt-0.5">1.850 kcal</p>
                      <p className="text-[11px] text-slate-500 font-semibold">150g Đạm • 180g Carb • 55g Fat</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 text-white">
                      <span className="text-[10px] font-bold uppercase text-emerald-300 flex items-center gap-1">
                        <Leaf className="w-3 h-3" /> Lịch Vạn Niên
                      </span>
                      <p className="text-sm font-extrabold mt-0.5">15/10 Âm lịch (Ngày Rằm)</p>
                      <p className="text-[11px] text-emerald-200/90">Đã tự động gợi ý món Chay đủ Đạm</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-white/10 border border-white/15">
                      <span className="text-[10px] font-bold uppercase text-amber-300">Ngân sách tuần</span>
                      <p className="text-sm font-extrabold text-white mt-0.5">Còn 420.000đ</p>
                      <div className="w-full h-1.5 rounded-full bg-white/15 mt-2 overflow-hidden">
                        <div className="w-2/3 h-full rounded-full bg-emerald-400" />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      { meal: 'Bữa Sáng', dish: 'Phở chay nấm đùi gà & Đậu hũ non', macro: '390 kcal • 24g Đạm', price: '18.000đ' },
                      { meal: 'Bữa Trưa', dish: 'Đậu hũ sốt nấm đông cô & Cơm gạo lứt', macro: '560 kcal • 34g Đạm', price: '24.000đ' },
                    ].map((m) => (
                      <div key={m.meal} className="p-3 rounded-2xl bg-slate-900/90 border border-slate-700/80 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                            {m.meal}
                          </span>
                          <p className="text-xs font-bold text-white mt-1 truncate">{m.dish}</p>
                          <p className="text-[11px] text-slate-400">{m.macro}</p>
                        </div>
                        <span className="text-xs font-black text-emerald-400 shrink-0">{m.price}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* CẢNH 2: LÊN LỊCH ĐI CHỢ & ĐỐI CHIẾU TỦ LẠNH + XUẤT PDF */}
              {activeSceneIdx === 1 && (
                <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="p-3.5 rounded-2xl bg-white/95 text-slate-900 shadow-lg space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold flex items-center gap-1.5 text-slate-800">
                        <CalendarCheck className="w-4 h-4 text-emerald-600" />
                        Lịch đi chợ tuần này • Tự động khấu trừ Tủ lạnh thông minh
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-600 text-white">
                        <FileText className="w-3 h-3" /> Xuất PDF đi chợ
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {[
                        { name: 'Ức gà phi lê tươi', need: '600g', fridge: 'Đang có 250g', buy: 'Mua thêm 350g', cost: '31.500đ' },
                        { name: 'Bông cải xanh Đà Lạt', need: '400g', fridge: 'Chưa có (0g)', buy: 'Mua đủ 400g', cost: '18.000đ' },
                        { name: 'Trứng gà ta vỉ', need: '300g', fridge: 'Đang có 300g', buy: 'Đủ dùng • 0đ', cost: '0đ' },
                      ].map((row) => (
                        <div key={row.name} className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span className="font-bold text-slate-800 truncate">{row.name}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 text-[11px]">
                            <span className="hidden sm:inline text-slate-500">{row.fridge}</span>
                            <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                              {row.buy}
                            </span>
                            <span className="font-extrabold text-slate-900 w-16 text-right">{row.cost}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* CẢNH 3: SO SÁNH GIÁ SIÊU THỊ & QUÉT HÓA ĐƠN OCR */}
              {activeSceneIdx === 2 && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="sm:col-span-7 p-3.5 rounded-2xl bg-white/95 text-slate-900 space-y-2 shadow-lg">
                    <span className="text-xs font-extrabold flex items-center gap-1.5 text-slate-800">
                      <Store className="w-4 h-4 text-emerald-600" />
                      Đối chiếu giá giỏ hàng thời gian thực
                    </span>
                    {[
                      { store: 'Bách Hóa Xanh', total: '142.000đ', tag: 'Rẻ nhất (-19%)', best: true },
                      { store: 'Chợ Dân Sinh', total: '151.000đ', tag: 'Tươi trong ngày', best: false },
                      { store: 'WinMart+', total: '168.500đ', tag: 'Đủ combo', best: false },
                    ].map((s) => (
                      <div
                        key={s.store}
                        className={`px-3 py-2 rounded-xl border flex items-center justify-between text-xs ${
                          s.best
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        <div>
                          <p className="font-bold">{s.store}</p>
                          <p className="text-[10px] text-emerald-700 font-semibold">{s.tag}</p>
                        </div>
                        <span className="text-sm font-black text-emerald-700">{s.total}</span>
                      </div>
                    ))}
                  </div>

                  <div className="sm:col-span-5 p-3.5 rounded-2xl bg-slate-900/95 border border-emerald-500/40 flex flex-col justify-between relative overflow-hidden">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full">
                        <Receipt className="w-3 h-3" /> Quét Hóa Đơn OCR
                      </span>
                      <p className="text-xs font-bold text-white pt-1">Tự bóc tách mặt hàng &amp; cập nhật Ví tuần</p>
                      <p className="text-[11px] text-slate-400">Tự động đẩy thực phẩm vừa mua vào Tủ lạnh ảo</p>
                    </div>
                    <div className="mt-3 p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-[11px] text-emerald-200 font-semibold">
                      ✓ Đã nhận diện 5 nguyên liệu • Trừ ví 142.000đ
                    </div>
                  </div>
                </div>
              )}

              {/* CẢNH 4: KHÓA CỨNG DỊ ỨNG 3 LỚP */}
              {activeSceneIdx === 3 && (
                <div className="p-4 rounded-2xl bg-slate-900/95 border border-rose-500/40 space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-rose-300">
                      <ShieldAlert className="w-4 h-4 text-rose-400" />
                      Khiên Khóa Cứng Dị Ứng Thực Phẩm Đang Bật
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/30">
                        ✕ Hải sản có vỏ (Tôm, Cua)
                      </span>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-400/30">
                        ✕ Đậu phộng
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-rose-950/50 border border-rose-500/30 opacity-80">
                      <span className="text-[10px] font-black text-rose-300 uppercase">Đã tự động chặn</span>
                      <p className="font-bold text-slate-200 line-through mt-0.5">Gỏi cuốn tôm thịt sốt bơ đậu phộng</p>
                      <p className="text-[11px] text-rose-300/90 mt-0.5">Phát hiện 2 thành phần nguy cơ dị ứng</p>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40">
                      <span className="text-[10px] font-black text-emerald-300 uppercase">AI Đổi món tương đương Đạm</span>
                      <p className="font-bold text-white mt-0.5">Ức gà áp chảo sốt tiêu đen &amp; Rau củ</p>
                      <p className="text-[11px] text-emerald-300 mt-0.5">An toàn 100% • Giữ chuẩn 46g Protein</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Phụ đề thuyết minh của Video */}
            <div className="relative z-10 px-3.5 py-2 rounded-xl bg-black/55 backdrop-blur-md border border-white/10 text-center">
              <p className="text-[11px] sm:text-xs font-medium text-slate-100 leading-snug">
                {activeScene.caption}
              </p>
            </div>
          </>
        )}

        {/* Overlay nút Play lớn khi đang tạm dừng */}
        {!isPlaying && (
          <div className="absolute inset-0 z-20 bg-slate-950/45 backdrop-blur-[2px] flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-2xl shadow-emerald-500/50 hover:scale-105 transition-transform">
              <Play className="w-7 h-7 fill-white ml-1" />
            </div>
          </div>
        )}
      </div>

      {/* Thanh Điều Khiển Video (Player Controls + Timeline Scrubber + Chapters) */}
      <div className="p-3.5 bg-slate-900 border-t border-slate-800 space-y-3">
        {/* Thanh tua tiến trình (Scrubber) */}
        <div
          onClick={handleScrubBarClick}
          className="group w-full h-2 rounded-full bg-slate-800 cursor-pointer relative overflow-hidden"
          title="Nhấn để tua video"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400 transition-all duration-100"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Hàng nút điều khiển & chọn phân cảnh nhanh */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-white" />}
              <span>{isPlaying ? 'Tạm dừng' : 'Phát tiếp'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (hasCustomMp4 && videoRef.current) {
                  videoRef.current.currentTime = 0;
                  videoRef.current.play();
                } else {
                  setElapsedMs(0);
                }
                setIsPlaying(true);
              }}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Xem lại từ đầu"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {hasCustomMp4 && (
              <button
                type="button"
                onClick={() => setIsMuted((prev) => !prev)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                title={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>

          {/* 4 Nút chuyển nhanh phân cảnh Video */}
          {!hasCustomMp4 && (
            <div className="flex flex-wrap items-center gap-1">
              {INTRO_SCENES.map((scene, idx) => (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => jumpToScene(idx)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    activeSceneIdx === idx
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-slate-800/80 text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {idx + 1}. {scene.shortTitle}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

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

          {/* Cụm Nút Hành Động */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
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
                onClick={() => {
                  setIsPlaying(true);
                  setIsTheaterOpen(true);
                }}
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

          {/* Cột Phải (7 cột): Khung Trình Chiếu Video Giới Thiệu Web */}
          <div ref={heroVideoSectionRef} className="lg:col-span-7">
            {renderIntroVideoPlayer(false)}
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
        <div className="max-w-7xl mx-auto rounded-[32px] bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white p-8 sm:p-12 shadow-2xl border border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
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

      {/* ===================================================================== */}
      {/* MODAL THEATER XEM VIDEO GIỚI THIỆU RỘNG TOÀN MÀN HÌNH                 */}
      {/* ===================================================================== */}
      {isTheaterOpen && (
        <div
          onClick={() => setIsTheaterOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md p-4 sm:p-8 flex items-center justify-center animate-in fade-in duration-200"
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-5xl space-y-3">
            <div className="flex items-center justify-between text-white px-1">
              <span className="text-xs sm:text-sm font-bold flex items-center gap-2">
                <Flame className="w-4 h-4 text-emerald-400" />
                Video giới thiệu tổng quan hệ thống SmartMeal VN
              </span>
              <button
                type="button"
                onClick={() => setIsTheaterOpen(false)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                Đóng
              </button>
            </div>
            {renderIntroVideoPlayer(true)}
          </div>
        </div>
      )}
    </div>
  );
};
