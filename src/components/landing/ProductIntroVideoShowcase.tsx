import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Leaf,
  CalendarCheck,
  FileText,
  CheckCircle2,
  Store,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Play,
  Pause,
  RotateCcw,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  Wallet,
  Check,
  ArrowRight,
  RefreshCw,
  X,
  Flame
} from 'lucide-react';

interface SceneMeta {
  id: number;
  shortTitle: string;
  urlPath: string;
}

const INTRO_SCENES: SceneMeta[] = [
  {
    id: 0,
    shortTitle: 'Thực đơn AI & Lịch Âm',
    urlPath: 'smartmeal.vn/dashboard • Thực đơn AI & Lịch Chay Âm lịch',
  },
  {
    id: 1,
    shortTitle: 'Lên lịch chợ & Xuất PDF',
    urlPath: 'smartmeal.vn/dashboard • Lên lịch đi chợ & Đối chiếu Tủ lạnh',
  },
  {
    id: 2,
    shortTitle: 'So giá & Quét Bill OCR',
    urlPath: 'smartmeal.vn/dashboard • So sánh giá & Quét Hóa đơn OCR',
  },
  {
    id: 3,
    shortTitle: 'Zero-Waste & Khóa Dị ứng',
    urlPath: 'smartmeal.vn/dashboard • Tủ lạnh Zero-Waste & Khóa dị ứng 3 lớp',
  },
];

export const SCENE_DURATION_MS = 7000;
export const TOTAL_DURATION_MS = INTRO_SCENES.length * SCENE_DURATION_MS; // 28.000ms (00:28)

// Nội suy mượt Ease-In-Out Cubic
function easeInOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

interface CursorKeyframe {
  atMs: number;
  x: number; // % từ trái
  y: number; // % từ trên
  clicking?: boolean;
  tag?: string;
}

function interpolateCursor(
  sceneMs: number,
  keyframes: CursorKeyframe[]
): { x: number; y: number; clicking: boolean; tag?: string } {
  if (keyframes.length === 0) return { x: 80, y: 80, clicking: false };
  if (sceneMs <= keyframes[0].atMs) {
    return {
      x: keyframes[0].x,
      y: keyframes[0].y,
      clicking: Boolean(keyframes[0].clicking),
      tag: keyframes[0].tag,
    };
  }
  for (let i = 0; i < keyframes.length - 1; i++) {
    const a = keyframes[i];
    const b = keyframes[i + 1];
    if (sceneMs >= a.atMs && sceneMs <= b.atMs) {
      const span = Math.max(1, b.atMs - a.atMs);
      const p = easeInOutCubic((sceneMs - a.atMs) / span);
      return {
        x: a.x + (b.x - a.x) * p,
        y: a.y + (b.y - a.y) * p,
        clicking: Boolean(a.clicking && sceneMs - a.atMs < 380),
        tag: sceneMs - a.atMs < span * 0.7 ? a.tag : b.tag,
      };
    }
  }
  const last = keyframes[keyframes.length - 1];
  return {
    x: last.x,
    y: last.y,
    clicking: Boolean(last.clicking && sceneMs - last.atMs < 380),
    tag: last.tag,
  };
}

function formatVND(val: number): string {
  return Math.round(val).toLocaleString('vi-VN') + 'đ';
}

export interface ProductIntroVideoShowcaseProps {
  isTheaterOpen: boolean;
  onToggleTheater: (open: boolean) => void;
}

export const ProductIntroVideoShowcase: React.FC<ProductIntroVideoShowcaseProps> = ({
  isTheaterOpen,
  onToggleTheater,
}) => {
  const [hasCustomMp4, setHasCustomMp4] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [elapsedMs, setElapsedMs] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);

  // Động cơ 60fps requestAnimationFrame mượt liên tục
  useEffect(() => {
    if (hasCustomMp4 || !isPlaying) {
      lastFrameTimeRef.current = null;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    const tick = (now: number) => {
      if (lastFrameTimeRef.current !== null) {
        const delta = Math.min(100, now - lastFrameTimeRef.current);
        setElapsedMs((prev) => (prev + delta) % TOTAL_DURATION_MS);
      }
      lastFrameTimeRef.current = now;
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [hasCustomMp4, isPlaying]);

  // Đóng Theater bằng phím ESC
  useEffect(() => {
    if (!isTheaterOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggleTheater(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTheaterOpen, onToggleTheater]);

  const activeSceneIdx = Math.min(
    INTRO_SCENES.length - 1,
    Math.floor(elapsedMs / SCENE_DURATION_MS)
  );
  const sceneMs = elapsedMs - activeSceneIdx * SCENE_DURATION_MS; // 0..7000ms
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

  const handleRestart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasCustomMp4 && videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play();
    } else {
      setElapsedMs(0);
    }
    setIsPlaying(true);
  };

  const jumpToScene = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setElapsedMs(idx * SCENE_DURATION_MS);
    setIsPlaying(true);
  };

  const handleScrubBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    if (hasCustomMp4 && videoRef.current && videoRef.current.duration) {
      videoRef.current.currentTime = ratio * videoRef.current.duration;
    } else {
      setElapsedMs(ratio * (TOTAL_DURATION_MS - 1));
    }
  };

  // =========================================================================
  // DIỄN HOẠT CHI TIẾT TỪNG CẢNH (MICRO-INTERACTIONS + CURSOR + COUNTERS)
  // =========================================================================

  // --- CẢNH 1 (0..7000ms): THỰC ĐƠN AI & LỊCH CHAY ÂM LỊCH ---
  const s1SwitchedVeg = sceneMs >= 2200;
  const s1MacroFill = easeInOutCubic(Math.min(1, sceneMs / 1600));
  const s1Kcal = Math.round(1200 + 650 * s1MacroFill);
  const s1Protein = s1SwitchedVeg ? 144 : Math.round(90 + 60 * s1MacroFill);
  const s1Cursor = interpolateCursor(sceneMs, [
    { atMs: 0, x: 84, y: 78 },
    { atMs: 1850, x: 75, y: 24, tag: 'AI Xếp Thực Đơn' },
    { atMs: 2150, x: 75, y: 24, clicking: true, tag: 'Đổi lịch Rằm 15 ÂL!' },
    { atMs: 4200, x: 54, y: 66 },
    { atMs: 7000, x: 62, y: 72 },
  ]);
  const s1Caption = !s1SwitchedVeg
    ? 'AI tự động tính chuẩn Calo & Macro (Đạm/Tinh bột/Béo) theo thể trạng người dùng...'
    : 'Nhận diện ngày Rằm 15 Âm lịch: tự động chuyển sang thực đơn Chay thanh đạm vẫn đủ 144g Protein!';

  // --- CẢNH 2 (0..7000ms): LÊN LỊCH ĐI CHỢ & ĐỐI CHIẾU TỦ LẠNH + XUẤT PDF ---
  const s2CheckedBroccoli = sceneMs >= 1850;
  const s2PdfOpen = sceneMs >= 3950;
  const s2CostAnim = s2CheckedBroccoli
    ? 13500 + 18000 * easeInOutCubic(Math.min(1, (sceneMs - 1850) / 600))
    : 13500;
  const s2Cursor = interpolateCursor(sceneMs, [
    { atMs: 0, x: 18, y: 78 },
    { atMs: 1550, x: 24, y: 58, tag: 'Tích chọn nguyên liệu' },
    { atMs: 1850, x: 24, y: 58, clicking: true, tag: 'Đã chọn mua thêm!' },
    { atMs: 3600, x: 83, y: 21, tag: 'Xuất PDF đi chợ' },
    { atMs: 3900, x: 83, y: 21, clicking: true, tag: 'Tạo phiếu PDF!' },
    { atMs: 5600, x: 68, y: 55 },
    { atMs: 7000, x: 72, y: 60 },
  ]);
  const s2Caption = !s2PdfOpen
    ? 'Tự động đối chiếu Tủ lạnh ảo: Ức gà còn 200g -> nhắc chỉ mua thêm 150g tránh lãng phí.'
    : 'Bấm Xuất PDF tạo ngay Phiếu đi chợ thông minh có ô tick từng món rõ ràng!';

  // --- CẢNH 3 (0..7000ms): SO SÁNH GIÁ 3 NƠI & QUÉT BILL LASER OCR ---
  const s3ScanStarted = sceneMs >= 1450;
  const s3ScanFinished = sceneMs >= 4250;
  const s3LaserProgress = s3ScanStarted
    ? Math.min(1, (sceneMs - 1450) / 2600)
    : 0;
  const s3WalletDeductProgress = s3ScanFinished
    ? easeInOutCubic(Math.min(1, (sceneMs - 4250) / 1100))
    : 0;
  const s3WalletAmount = 1602000 - 142000 * s3WalletDeductProgress;
  const s3Cursor = interpolateCursor(sceneMs, [
    { atMs: 0, x: 32, y: 42, tag: 'Bách Hóa Xanh rẻ nhất' },
    { atMs: 1150, x: 78, y: 24, tag: 'Quét hóa đơn OCR' },
    { atMs: 1450, x: 78, y: 24, clicking: true, tag: 'Đang quét Laser...' },
    { atMs: 4400, x: 74, y: 74 },
    { atMs: 7000, x: 76, y: 76 },
  ]);
  const s3Caption = !s3ScanFinished
    ? 'Đối chiếu giá Bách Hóa Xanh, Chợ, WinMart+ và quét tia Laser OCR đọc hóa đơn siêu thị...'
    : 'Tự bóc tách 5 nguyên liệu nạp vào Tủ lạnh & tự trừ Ví tuần từ 1.602.000đ xuống 1.460.000đ!';

  // --- CẢNH 4 (0..7000ms): TỦ LẠNH ZERO-WASTE & KHÓA CỨNG DỊ ỨNG 3 LỚP ---
  const s4AllergyLocked = sceneMs >= 1000;
  const s4SmartSwapped = sceneMs >= 3250;
  const s4Cursor = interpolateCursor(sceneMs, [
    { atMs: 0, x: 28, y: 65 },
    { atMs: 2800, x: 77, y: 58, tag: 'Smart Swap an toàn' },
    { atMs: 3150, x: 77, y: 58, clicking: true, tag: 'Đổi món tương đương!' },
    { atMs: 5200, x: 68, y: 62 },
    { atMs: 7000, x: 70, y: 64 },
  ]);
  const s4Caption = !s4SmartSwapped
    ? 'Cảnh báo đồ cận date Tủ lạnh & tự động khóa cứng món dính Tôm / Đậu phộng gây dị ứng...'
    : 'Smart Swap tráo ngay sang món Ức gà xào nấm cận date: An toàn 100% dị ứng & tốn 0đ đi chợ!';

  const activeCursor =
    activeSceneIdx === 0
      ? s1Cursor
      : activeSceneIdx === 1
        ? s2Cursor
        : activeSceneIdx === 2
          ? s3Cursor
          : s4Cursor;

  const activeCaption =
    activeSceneIdx === 0
      ? s1Caption
      : activeSceneIdx === 1
        ? s2Caption
        : activeSceneIdx === 2
          ? s3Caption
          : s4Caption;

  const renderPlayerCard = (expanded: boolean) => (
    <div
      className={`no-dark-invert rounded-[28px] bg-slate-950 border border-slate-800/90 shadow-[0_28px_70px_-15px_rgba(15,23,42,0.55)] overflow-hidden text-white select-none ${
        expanded ? 'w-full max-w-5xl mx-auto' : 'w-full'
      }`}
    >
      {/* 1. Thanh Trình Duyệt & Nút Phóng To */}
      <div className="px-4 py-3 bg-slate-900/95 border-b border-slate-800/90 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <span className="w-3 h-3 rounded-full bg-rose-500/90" />
          <span className="w-3 h-3 rounded-full bg-amber-400/90" />
          <span className="w-3 h-3 rounded-full bg-emerald-500/90" />
        </div>

        <div className="px-3.5 py-1 rounded-full bg-slate-800/90 border border-slate-700/70 text-[11px] font-medium text-slate-300 flex items-center gap-2 truncate">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
            }`}
          />
          <span className="truncate">{activeScene.urlPath}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            LIVE DEMO • 60FPS
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleTheater(!expanded);
            }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-emerald-600 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title={expanded ? 'Thu nhỏ màn hình' : 'Phóng to trình chiếu toàn màn hình'}
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* 2. Khung Hiển Thị Video Chuyển Động (Viewport) */}
      <div
        onClick={togglePlay}
        className={`relative bg-slate-950 cursor-pointer overflow-hidden ${
          expanded ? 'min-h-[450px] sm:min-h-[520px]' : 'min-h-[370px] sm:min-h-[410px]'
        } flex flex-col justify-between p-4 sm:p-6`}
      >
        {/* Tự động phát file MP4 riêng nếu có /videos/intro.mp4 */}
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

        {!hasCustomMp4 && (
          <>
            {/* Ánh sáng nền Emerald tinh tế */}
            <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />

            {/* HUD Đầu Cảnh + Đồng hồ 00:XX / 00:28 */}
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-300">
                <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
                <span>
                  Cảnh {activeSceneIdx + 1}/4: {activeScene.shortTitle}
                </span>
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-300 bg-slate-900/90 px-2.5 py-1 rounded-lg border border-slate-800">
                {formatTime(elapsedMs)} / {formatTime(TOTAL_DURATION_MS)}
              </span>
            </div>

            {/* ============================================================= */}
            {/* NỘI DUNG 4 CẢNH DIỄN HOẠT SỐNG ĐỘNG                           */}
            {/* ============================================================= */}
            <div className="relative z-10 my-auto py-3">
              {/* ---------------- CẢNH 1: THỰC ĐƠN AI & LỊCH ÂM ---------------- */}
              {activeSceneIdx === 0 && (
                <div className="space-y-3 animate-in fade-in duration-300">
                  {/* Hàng trên: Thanh Macro chạy động + Nút AI Đổi Lịch Chay Âm Lịch */}
                  <div className="p-3.5 rounded-2xl bg-slate-900/95 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-white">
                          Mục tiêu TDEE: {s1Kcal.toLocaleString('vi-VN')} kcal
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          {s1Protein}g Đạm {s1SwitchedVeg ? '(Thực vật)' : '(Gym)'} • 185g Carb • 52g Fat
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-teal-400 transition-all duration-300"
                          style={{ width: `${Math.round(40 + 56 * s1MacroFill)}%` }}
                        />
                      </div>
                    </div>

                    <div
                      className={`px-3 py-2 rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 border transition-all duration-300 shrink-0 ${
                        s1SwitchedVeg
                          ? 'bg-[#10B981] text-slate-950 border-emerald-300 shadow-lg shadow-emerald-500/30 scale-[1.02]'
                          : 'bg-slate-800 text-emerald-300 border-emerald-500/40'
                      }`}
                    >
                      <Leaf className="w-3.5 h-3.5" />
                      <span>
                        {s1SwitchedVeg
                          ? 'Rằm 15/10 ÂL • Đã bật Chay AI'
                          : 'AI Xếp Thực Đơn • Rằm 15 ÂL'}
                      </span>
                    </div>
                  </div>

                  {/* Danh sách 3 bữa tự động chuyển Mặn -> Chay khi con trỏ bấm */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {(s1SwitchedVeg
                      ? [
                          {
                            slot: 'Bữa Sáng • Chay',
                            dish: 'Phở chay nấm đùi gà & Tàu hũ ky',
                            macro: '390 kcal • 24g Đạm',
                            price: '18.000đ',
                          },
                          {
                            slot: 'Bữa Trưa • Chay',
                            dish: 'Đậu hũ non sốt nấm đông cô & Cơm lứt',
                            macro: '560 kcal • 34g Đạm',
                            price: '24.000đ',
                          },
                          {
                            slot: 'Bữa Tối • Chay',
                            dish: 'Canh chua chay nấm bào ngư & Đậu hũ',
                            macro: '480 kcal • 28g Đạm',
                            price: '22.000đ',
                          },
                        ]
                      : [
                          {
                            slot: 'Bữa Sáng • Gym',
                            dish: 'Yến mạch nấu 2 trứng gà & Sữa hạt',
                            macro: '410 kcal • 26g Đạm',
                            price: '19.000đ',
                          },
                          {
                            slot: 'Bữa Trưa • Gym',
                            dish: 'Cơm gạo lứt ức gà áp chảo tiêu đen',
                            macro: '620 kcal • 52g Đạm',
                            price: '32.000đ',
                          },
                          {
                            slot: 'Bữa Tối • Gym',
                            dish: 'Cá hồi áp chảo & Bông cải xanh hấp',
                            macro: '540 kcal • 44g Đạm',
                            price: '48.000đ',
                          },
                        ]
                    ).map((m) => (
                      <div
                        key={m.slot}
                        className={`p-3 rounded-2xl border transition-all duration-300 flex flex-col justify-between gap-2 ${
                          s1SwitchedVeg
                            ? 'bg-emerald-950/50 border-emerald-500/40'
                            : 'bg-slate-900/90 border-slate-800'
                        }`}
                      >
                        <div>
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                            {m.slot}
                          </span>
                          <p className="text-xs font-bold text-white mt-1.5 leading-snug">
                            {m.dish}
                          </p>
                        </div>
                        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/10">
                          <span className="text-slate-400">{m.macro}</span>
                          <span className="font-black text-[#10B981]">{m.price}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* --------- CẢNH 2: LÊN LỊCH ĐI CHỢ & TỦ LẠNH + XUẤT PDF --------- */}
              {activeSceneIdx === 1 && (
                <div className="relative animate-in fade-in duration-300">
                  <div className="p-3.5 rounded-2xl bg-slate-900/95 border border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <CalendarCheck className="w-4 h-4 text-[#10B981] shrink-0" />
                        <span className="text-xs font-extrabold text-white truncate">
                          Lịch đi chợ tháng 12 • Đã đối chiếu Tủ lạnh ảo
                        </span>
                      </div>

                      <div
                        className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-3 py-1.5 rounded-xl transition-all duration-200 shrink-0 ${
                          s2PdfOpen
                            ? 'bg-[#10B981] text-slate-950 shadow-lg shadow-emerald-500/30 scale-105'
                            : 'bg-emerald-600/90 text-white'
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Xuất PDF ({formatVND(s2CostAnim)})</span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {[
                        {
                          name: 'Ức gà phi lê tươi',
                          checked: true,
                          stockNote: 'Tủ lạnh còn 200g',
                          buyNote: 'Chỉ mua thêm 150g',
                          cost: '13.500đ',
                        },
                        {
                          name: 'Bông cải xanh Đà Lạt',
                          checked: s2CheckedBroccoli,
                          stockNote: 'Tủ lạnh: 0g',
                          buyNote: 'Mua thêm 400g',
                          cost: '18.000đ',
                        },
                        {
                          name: 'Trứng gà ta Ba Huân',
                          checked: false,
                          stockNote: 'Tủ lạnh còn 6 quả',
                          buyNote: 'Đủ dùng • Không cần mua',
                          cost: '0đ',
                        },
                      ].map((item) => (
                        <div
                          key={item.name}
                          className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs transition-all duration-300 ${
                            item.checked
                              ? 'bg-slate-800/90 border-emerald-500/40'
                              : 'bg-slate-900/60 border-slate-800 opacity-75'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                                item.checked
                                  ? 'bg-[#10B981] border-[#10B981] text-slate-950'
                                  : 'border-slate-600 bg-slate-900'
                              }`}
                            >
                              {item.checked && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                            <span className="font-bold text-white truncate">{item.name}</span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 text-[11px]">
                            <span className="hidden sm:inline text-amber-300/90 font-medium">
                              {item.stockNote}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                              {item.buyNote}
                            </span>
                            <span className="font-mono font-extrabold text-white w-16 text-right">
                              {item.cost}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Bản xem trước Phiếu PDF bật ra khi con trỏ bấm Xuất PDF */}
                  {s2PdfOpen && (
                    <div className="mt-2.5 p-3 rounded-2xl bg-white text-slate-900 border-2 border-[#10B981] shadow-2xl animate-in zoom-in-95 fade-in duration-200 flex items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                            PHIẾU ĐI CHỢ SMARTMEAL.PDF
                          </span>
                          <span className="text-[11px] font-bold text-slate-500">
                            Đã trừ đồ có sẵn trong tủ
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-800">
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Ức gà: 150g
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Bông cải xanh: 400g
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[10px] text-slate-400 font-bold block uppercase">
                          Tổng dự kiến
                        </span>
                        <span className="text-sm font-black text-emerald-700">31.500đ</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* --------- CẢNH 3: SO SÁNH GIÁ 3 NƠI & QUÉT BILL LASER OCR -------- */}
              {activeSceneIdx === 2 && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 animate-in fade-in duration-300">
                  {/* Cột trái: So giá 3 siêu thị + Ví tuần tự động đếm lùi */}
                  <div className="sm:col-span-6 p-3.5 rounded-2xl bg-slate-900/95 border border-slate-800 flex flex-col justify-between gap-2.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
                          <Store className="w-4 h-4 text-[#10B981]" />
                          So giá giỏ hàng 3 nơi
                        </span>
                        <span className="animate-badge-pop text-[10px] font-black px-2 py-0.5 rounded-full bg-[#10B981] text-slate-950 shadow-sm">
                          Tiết kiệm -19%
                        </span>
                      </div>

                      {[
                        { store: 'Bách Hóa Xanh', price: '142.000đ', best: true },
                        { store: 'Chợ Dân Sinh', price: '151.000đ', best: false },
                        { store: 'WinMart+', price: '168.500đ', best: false },
                      ].map((s) => (
                        <div
                          key={s.store}
                          className={`px-3 py-1.5 rounded-xl border flex items-center justify-between text-xs ${
                            s.best
                              ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                              : 'bg-slate-900/60 border-slate-800 text-slate-400'
                          }`}
                        >
                          <span className="font-bold">{s.store}</span>
                          <span className={`font-mono font-black ${s.best ? 'text-[#10B981]' : ''}`}>
                            {s.price}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Ví Ngân Sách Tuần tự động trừ mượt 1.602.000đ -> 1.460.000đ */}
                    <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-400 font-semibold flex items-center gap-1">
                          <Wallet className="w-3.5 h-3.5 text-[#10B981]" />
                          Số dư Ví tuần:
                        </span>
                        <span className="font-mono text-xs sm:text-sm font-black text-[#10B981]">
                          {formatVND(s3WalletAmount)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#10B981]"
                          style={{ width: `${82 - 14 * s3WalletDeductProgress}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Cột phải: Hóa đơn siêu thị Mini + Tia Laser Xanh Quét Dọc */}
                  <div className="sm:col-span-6 p-3.5 rounded-2xl bg-slate-900/95 border border-emerald-500/35 flex flex-col justify-between relative overflow-hidden">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                        <Receipt className="w-3.5 h-3.5" />
                        Hóa đơn Bách Hóa Xanh
                      </span>
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-lg border transition-colors ${
                          s3ScanStarted
                            ? 'bg-[#10B981] text-slate-950 border-emerald-300'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {s3ScanFinished ? 'Đã bóc tách' : s3ScanStarted ? 'Đang quét OCR...' : 'Quét Bill OCR'}
                      </span>
                    </div>

                    {/* Khung giấy hóa đơn có tia Laser quét dọc từ trên xuống */}
                    <div className="relative rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-1.5 overflow-hidden">
                      {s3ScanStarted && !s3ScanFinished && (
                        <div
                          className="absolute left-0 right-0 z-20 pointer-events-none"
                          style={{ top: `${s3LaserProgress * 100}%` }}
                        >
                          <div className="h-[2px] bg-[#10B981] shadow-[0_0_14px_3px_#10B981]" />
                          <div className="h-6 -mt-6 bg-gradient-to-t from-emerald-500/25 to-transparent" />
                        </div>
                      )}

                      {[
                        { threshold: 0.18, raw: 'UC GA CP 500G', parsed: 'Ức gà phi lê (500g) • 45k' },
                        { threshold: 0.42, raw: 'CAI NGOT 300G', parsed: 'Cải ngọt tươi (300g) • 15k' },
                        { threshold: 0.66, raw: 'TRUNG GA 10Q', parsed: 'Trứng gà ta (10 quả) • 32k' },
                        { threshold: 0.88, raw: 'DAU HU + NAM', parsed: 'Đậu hũ & Nấm (2 món) • 50k' },
                      ].map((line) => {
                        const revealed = s3ScanFinished || s3LaserProgress >= line.threshold;
                        return (
                          <div
                            key={line.raw}
                            className={`px-2 py-1 rounded-lg text-[11px] flex items-center justify-between transition-all duration-200 ${
                              revealed
                                ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/30'
                                : 'bg-slate-900 text-slate-500 font-mono'
                            }`}
                          >
                            <span className="truncate font-semibold">
                              {revealed ? `✓ ${line.parsed}` : line.raw}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Toast thông báo hoàn tất quét OCR */}
                    {s3ScanFinished && (
                      <div className="mt-2 px-3 py-1.5 rounded-xl bg-[#10B981] text-slate-950 text-[11px] font-extrabold flex items-center gap-1.5 shadow-lg animate-in slide-in-from-bottom-2 duration-200">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          ✓ Đã nạp 5 món vào Tủ lạnh &amp; trừ ví 142.000đ
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ----- CẢNH 4: TỦ LẠNH ZERO-WASTE & KHÓA CỨNG DỊ ỨNG 3 LỚP ----- */}
              {activeSceneIdx === 3 && (
                <div className="space-y-2.5 animate-in fade-in duration-300">
                  {/* Thanh trên: Tủ lạnh Zero-Waste nhắc đồ cận date 0đ */}
                  <div className="p-3 rounded-2xl bg-slate-900/95 border border-amber-500/35 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Snowflake className="w-4 h-4 text-amber-400 shrink-0" />
                      <span className="text-xs font-bold text-white">
                        Tủ lạnh Zero-Waste:{' '}
                        <span className="text-amber-300">Nấm đùi gà &amp; Đậu hũ (Còn 1 ngày)</span>
                      </span>
                    </div>
                    <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Ưu tiên gợi ý món vét tủ tốn 0đ
                    </span>
                  </div>

                  {/* Khu vực chính: Chặn đỏ món dị ứng -> Smart Swap sang món an toàn */}
                  <div className="p-3.5 rounded-2xl bg-slate-900/95 border border-slate-800 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-rose-300 flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4 text-rose-400" />
                        Khóa cứng dị ứng 3 lớp:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-500/40">
                          🔒 Đậu phộng
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 border border-rose-500/40">
                          🔒 Hải sản có vỏ
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                      {/* Thẻ món dính dị ứng bị gạch đỏ & khóa cứng */}
                      <div
                        className={`sm:col-span-5 p-3 rounded-xl border transition-all duration-300 ${
                          s4AllergyLocked
                            ? 'bg-rose-950/50 border-rose-500/50 opacity-75'
                            : 'bg-slate-800 border-slate-700'
                        }`}
                      >
                        <span className="text-[10px] font-black uppercase text-rose-300 block">
                          {s4AllergyLocked ? '⛔ Đã chặn & Khóa cứng' : 'Đang kiểm tra...'}
                        </span>
                        <p
                          className={`text-xs font-bold mt-1 ${
                            s4AllergyLocked ? 'line-through text-rose-200/80' : 'text-white'
                          }`}
                        >
                          Gỏi cuốn tôm thịt sốt bơ đậu phộng
                        </p>
                        <p className="text-[10px] text-rose-300 mt-1">
                          Vi phạm: Chứa Tôm &amp; Đậu phộng
                        </p>
                      </div>

                      {/* Nút Smart Swap ở giữa */}
                      <div className="sm:col-span-2 flex justify-center">
                        <div
                          className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black flex items-center gap-1 border transition-all ${
                            s4SmartSwapped
                              ? 'bg-[#10B981] text-slate-950 border-emerald-300 scale-105'
                              : 'bg-slate-800 text-emerald-300 border-emerald-500/40'
                          }`}
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${
                              sceneMs >= 2900 && sceneMs <= 3500 ? 'animate-spin' : ''
                            }`}
                          />
                          <span>Swap</span>
                        </div>
                      </div>

                      {/* Thẻ món an toàn được tráo đổi tức thì */}
                      <div
                        className={`sm:col-span-5 p-3 rounded-xl border transition-all duration-300 ${
                          s4SmartSwapped
                            ? 'bg-emerald-950/70 border-[#10B981] shadow-lg shadow-emerald-500/20 scale-[1.02]'
                            : 'bg-slate-900/50 border-slate-800 opacity-50'
                        }`}
                      >
                        <span className="text-[10px] font-black uppercase text-[#10B981] flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {s4SmartSwapped ? 'Đã tự động đổi món an toàn' : 'Món thay thế tương đương'}
                        </span>
                        <p className="text-xs font-bold text-white mt-1">
                          Ức gà áp chảo xào nấm đùi gà
                        </p>
                        <p className="text-[10px] text-emerald-300 mt-1 font-semibold">
                          An toàn 100% • 46g Đạm • Vét tủ 0đ
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Phụ đề động (Dynamic Caption) đổi mượt theo từng hành động trong cảnh */}
            <div className="relative z-10 px-3.5 py-2 rounded-xl bg-slate-900/90 backdrop-blur-md border border-slate-800 text-center">
              <p className="text-[11px] sm:text-xs font-medium text-slate-100 leading-snug">
                {activeCaption}
              </p>
            </div>

            {/* ============================================================= */}
            {/* CON TRỎ CHUỘT ẢO CHUYỂN ĐỘNG 60FPS + HIỆU ỨNG CLICK RIPPLE   */}
            {/* ============================================================= */}
            <div
              className="hidden sm:block absolute z-30 pointer-events-none will-change-transform"
              style={{
                left: `${activeCursor.x}%`,
                top: `${activeCursor.y}%`,
                transform: `translate(-4px, -4px) scale(${activeCursor.clicking ? 0.88 : 1})`,
              }}
            >
              {/* Vòng sáng Click Ripple */}
              {activeCursor.clicking && (
                <span className="absolute -left-3 -top-3 w-8 h-8 rounded-full bg-[#10B981]/60 animate-ping" />
              )}

              {/* Mũi tên con trỏ */}
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
              >
                <path
                  d="M4 3L11.5 20.5L14.2 13.8L21 11L4 3Z"
                  fill="#10B981"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>

              {/* Nhãn hành động đi kèm con trỏ */}
              {activeCursor.tag && (
                <span className="ml-3 -mt-1 inline-block whitespace-nowrap px-2 py-0.5 rounded-md bg-slate-900/95 text-[#10B981] border border-emerald-500/40 text-[10px] font-bold shadow-lg">
                  {activeCursor.tag}
                </span>
              )}
            </div>
          </>
        )}

        {/* Nút Play lớn giữa màn hình khi đang tạm dừng */}
        {!isPlaying && (
          <div className="absolute inset-0 z-40 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center">
            <div className="w-16 h-16 rounded-full bg-[#10B981] text-slate-950 flex items-center justify-center shadow-2xl shadow-emerald-500/50 hover:scale-105 transition-transform">
              <Play className="w-7 h-7 fill-slate-950 ml-1" />
            </div>
          </div>
        )}
      </div>

      {/* 3. Bộ Điều Khiển Player Chuyên Nghiệp (Scrubber 60fps + 4 Tab Cảnh) */}
      <div className="p-3.5 bg-slate-900 border-t border-slate-800/90 space-y-3">
        {/* Thanh Progress Bar mượt liên tục (không giật khấc) */}
        <div
          onClick={handleScrubBarClick}
          className="group w-full h-2 rounded-full bg-slate-800 cursor-pointer relative overflow-hidden"
          title="Nhấn vào vị trí bất kỳ để tua nhanh"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-teal-300 will-change-[width]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Cụm nút Phát/Tạm dừng, Xem lại & 4 Tab Chuyển Cảnh */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePlay();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#10B981] hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 fill-slate-950" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-slate-950" />
              )}
              <span>{isPlaying ? 'Tạm dừng' : 'Phát tiếp'}</span>
            </button>

            <button
              type="button"
              onClick={handleRestart}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Xem lại từ đầu (00:00)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {hasCustomMp4 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMuted((prev) => !prev);
                }}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                title={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>

          {/* 4 Nút Tab Cảnh bấm nhảy trực tiếp */}
          {!hasCustomMp4 && (
            <div className="flex flex-wrap items-center gap-1">
              {INTRO_SCENES.map((scene, idx) => (
                <button
                  key={scene.id}
                  type="button"
                  onClick={(e) => jumpToScene(idx, e)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    activeSceneIdx === idx
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 shadow-xs'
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
    <>
      {/* Khung Video trực tiếp trên Hero Landing Page */}
      {!isTheaterOpen && renderPlayerCard(false)}

      {/* Placeholder giữ bố cục mượt khi đang mở chế độ Phóng to Theater */}
      {isTheaterOpen && (
        <div className="rounded-[28px] bg-slate-900/90 border border-slate-800 min-h-[430px] flex flex-col items-center justify-center p-6 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-[#10B981] animate-pulse" />
          <p className="text-sm font-bold text-white">
            Đang mở trình chiếu Video Giới Thiệu ở chế độ toàn màn hình
          </p>
          <button
            type="button"
            onClick={() => onToggleTheater(false)}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-emerald-300 cursor-pointer"
          >
            Thu về khung trang chủ
          </button>
        </div>
      )}

      {/* Modal Trình Chiếu Lớn Giữa Màn Hình (Phục vụ Thuyết trình Bảo vệ Đồ án) */}
      {isTheaterOpen && (
        <div
          onClick={() => onToggleTheater(false)}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md p-3 sm:p-8 flex items-center justify-center animate-in fade-in duration-200"
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-5xl space-y-3">
            <div className="flex items-center justify-between text-white px-1">
              <span className="text-xs sm:text-sm font-bold flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#10B981]" />
                Trình chiếu Video Giới Thiệu Hệ Thống SmartMeal VN
              </span>
              <button
                type="button"
                onClick={() => onToggleTheater(false)}
                className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                Đóng (ESC)
              </button>
            </div>
            {renderPlayerCard(true)}
          </div>
        </div>
      )}
    </>
  );
};
