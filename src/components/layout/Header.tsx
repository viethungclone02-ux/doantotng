import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Wallet,
  Sparkles,
  Bell,
  Search,
  AlertTriangle,
  ShieldAlert,
  Clock,
  Menu,
  X,
  HeartPulse,
  Sun,
  Moon,
  ChevronDown,
  CheckCircle2,
  Refrigerator,
  Leaf
} from 'lucide-react';
import { BudgetStatus } from '../../types';
import { useRealtimeClock } from '../../hooks/useRealtimeClock';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import { adminService, SystemNotificationItem } from '../../services/adminService';

interface HeaderProps {
  budget: BudgetStatus;
  activeAllergies?: string[];
  onOpenAiAssistant?: () => void;
  onOpenBudgetModal?: () => void;
  onToggleMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  budget,
  activeAllergies = ['Tôm', 'Đậu phộng'],
  onOpenAiAssistant,
  onOpenBudgetModal,
  onToggleMobileMenu
}) => {
  const { pantrySummary, currentUser, userProfile } = useApp();

  // Chế độ Sáng / Tối (Dark / Light Mode)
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

  // Modal Lịch Vạn Niên & Nhịp Sinh Học
  const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);

  // Dropdown Chuông Thông Báo (Kết nối với Admin & Tủ lạnh User & Ngân sách)
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [systemNotifs, setSystemNotifs] = useState<SystemNotificationItem[]>([]);
  const [lunarEventBanner, setLunarEventBanner] = useState<string>('');
  
  const readNotifKey = getUserStorageKey(currentUser?.userId, 'read_notifications');
  const [readNotifIds, setReadNotifIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(readNotifKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const markAllAsRead = (ids: string[]) => {
    setReadNotifIds(ids);
    try {
      localStorage.setItem(readNotifKey, JSON.stringify(ids));
    } catch {}
  };

  const markSingleAsRead = (id: string) => {
    setReadNotifIds((prev) => {
      if (prev.includes(id)) return prev;
      const updated = [...prev, id];
      try {
        localStorage.setItem(readNotifKey, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  // Đồng hồ và ngày tháng thay đổi thời gian thực
  const {
    timeStr,
    solarDateStr,
    shortDateStr,
    dayOfWeek,
    shortDayOfWeek,
    lunar
  } = useRealtimeClock();

  const loadNotifications = async () => {
    try {
      const res = await adminService.getPublicNotificationsAndConfigs();
      if (res.notifications) setSystemNotifs(res.notifications);
      const bannerCfg = (res.configs || []).find((c) => c.ConfigKey === 'LUNAR_UPCOMING_EVENT_BANNER');
      if (bannerCfg && bannerCfg.ConfigValue) {
        setLunarEventBanner(bannerCfg.ConfigValue);
      }
    } catch { }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  // Tổng hợp thông báo cá nhân + thông báo từ Admin
  const combinedNotifications = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      content: string;
      badge: string;
      badgeColor: string;
      timeLabel: string;
    }> = [];

    if (pantrySummary?.nearExpireCount > 0) {
      list.push({
        id: 'pantry-near-expiry',
        title: `🚨 Có ${pantrySummary.nearExpireCount} nguyên liệu sắp hết hạn trong Tủ lạnh!`,
        content: `Ưu tiên chế biến ngay: ${pantrySummary.nearExpireItems.slice(0, 3).join(', ')} để tiết kiệm 0đ chi phí.`,
        badge: 'Tủ Lạnh Cận Date',
        badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
        timeLabel: 'Hôm nay',
      });
    }

    if (budget?.weeklyBudget > 0 && budget?.remainingBudget < 150000) {
      list.push({
        id: 'budget-warning-low',
        title: `⚠️ Hạn mức Ví chợ tuần này chỉ còn ${formatVND(budget.remainingBudget)}!`,
        content: `Bạn đã chi ${formatVND(budget.weeklySpent)} / ${formatVND(budget.weeklyBudget)}. Hãy ưu tiên các món tiết kiệm dưới 25k từ kho món.`,
        badge: 'Ví Chợ Cảnh Báo',
        badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
        timeLabel: 'Tuần này',
      });
    }

    if (lunar.isVegetarianDay) {
      list.push({
        id: 'lunar-veg-today',
        title: `🌱 Hôm nay là ${lunar.vegetarianReason} (${lunar.lunarDateStr})`,
        content: 'Thực đơn hôm nay đã sẵn sàng các món chay giàu đạm thực vật thanh lọc cơ thể.',
        badge: 'Lịch Ăn Chay',
        badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        timeLabel: 'Âm lịch hôm nay',
      });
    }

    if (activeAllergies && activeAllergies.length > 0) {
      list.push({
        id: 'allergies-shield-active',
        title: `🛡️ Đang khóa cứng ${activeAllergies.length} nhóm dị ứng thực phẩm`,
        content: `Hệ thống tự động loại bỏ mọi món ăn và gia vị chứa: ${activeAllergies.join(', ')}.`,
        badge: 'An Toàn Dị Ứng',
        badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
        timeLabel: 'Hệ thống bảo vệ',
      });
    }

    systemNotifs.forEach((n) => {
      const badgeMap: Record<string, { text: string; color: string }> = {
        PRICE_ALERT: { text: '📉 Giá Thị Trường', color: 'bg-sky-100 text-sky-800 border-sky-200' },
        VEGETARIAN_REMINDER: { text: '🌱 Lịch Ẩm Thực', color: 'bg-amber-100 text-amber-800 border-amber-200' },
        NUTRITION_TIP: { text: '💡 Dinh Dưỡng & AI', color: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
        SYSTEM: { text: '⚙️ Hệ Thống', color: 'bg-slate-200 text-slate-800 border-slate-300' },
      };
      const b = badgeMap[n.NotificationType] || badgeMap.SYSTEM;
      list.push({
        id: `sys-${n.NotificationId}`,
        title: n.Title,
        content: n.Content,
        badge: b.text,
        badgeColor: b.color,
        timeLabel: new Date(n.CreatedAt).toLocaleDateString('vi-VN'),
      });
    });

    if (list.length === 0) {
      list.push({
        id: 'default-welcome',
        title: '✨ Hệ thống SmartMeal VN đang hoạt động tối ưu',
        content: 'Hồ sơ dị ứng và bảng giá siêu thị Bách Hóa Xanh, WinMart+, Chợ Dân Sinh đã được đồng bộ mới nhất.',
        badge: 'Hệ Thống',
        badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        timeLabel: 'Vừa xong',
      });
    }

    return list;
  }, [pantrySummary, lunar, systemNotifs]);

  const unreadCount = combinedNotifications.filter((n) => !readNotifIds.includes(n.id)).length;

  // Format currency VNĐ
  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
  };

  const spentPercent = Math.round((budget.spentMonth / budget.totalBudgetMonth) * 100);

  return (
    <>
      <header className="fixed top-0 left-0 lg:left-[280px] right-0 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 z-30 px-2.5 sm:px-5 flex items-center justify-between gap-2 shadow-xs">
        {/* Cụm 1: Lịch Dương/Âm & Đồng Hồ Thời Gian Thực */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1 overflow-hidden">
          {/* Nút mở Menu trên Mobile / Tablet */}
          <button
            onClick={onToggleMobileMenu}
            className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors shrink-0 cursor-pointer"
            title="Mở menu điều hướng"
            aria-label="Mở menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Lịch Dương - Âm & Đồng Hồ Thực (Gọn trên 1 hàng, không tràn xuống dưới) */}
          <button
            onClick={() => setIsCalendarModalOpen(true)}
            className="flex items-center gap-2 sm:gap-2.5 px-2 py-1 rounded-xl hover:bg-slate-100/80 transition-all text-left cursor-pointer group min-w-0 shrink-0 max-w-full"
            title="Nhấn để xem Lịch Vạn Niên & Nhịp Sinh Học Dinh Dưỡng"
          >
            <div className="hidden sm:flex w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-100 items-center justify-center text-emerald-600 shrink-0 group-hover:scale-105 transition-transform">
              <Calendar className="w-4 h-4" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                {/* Giờ thời gian thực */}
                <span className="inline-flex items-center gap-1 font-mono text-[11px] sm:text-xs font-black text-emerald-800 bg-emerald-100/70 px-1.5 sm:px-2 py-0.5 rounded-md border border-emerald-200/60 shrink-0">
                  <Clock className="w-3 h-3 text-emerald-600 animate-spin shrink-0" style={{ animationDuration: '60s' }} />
                  {timeStr}
                </span>

                {/* Ngày Dương lịch */}
                <span className="text-xs font-bold text-slate-800 hidden sm:inline whitespace-nowrap">
                  {solarDateStr}
                </span>
                <span className="text-[11px] font-bold text-slate-800 sm:hidden whitespace-nowrap">
                  {shortDayOfWeek}, {shortDateStr}
                </span>

                {/* Ngày Âm lịch tự động chuyển đổi */}
                <span className="hidden md:inline text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60 whitespace-nowrap shrink-0">
                  {lunar.lunarDateStr}
                </span>

                {/* Huy hiệu đặc biệt nếu là ngày Mùng 1 hoặc Rằm ăn chay */}
                {lunar.isVegetarianDay && (
                  <span className="hidden xl:inline text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300 whitespace-nowrap shrink-0">
                    🌱 Ngày Chay
                  </span>
                )}

                <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-emerald-600 transition-colors hidden sm:inline shrink-0" />
              </div>

              <p className="hidden lg:block text-[11px] text-slate-500 mt-0.5 truncate max-w-[320px] xl:max-w-[380px]">
                {lunar.canChiYear} • Tiết {lunar.solarTerm} • {lunar.circadianTip.timeSlotName} ({lunar.circadianTip.organ})
              </p>
            </div>
          </button>

          {/* Nhãn cảnh báo nhanh: Đang bật lọc dị ứng (tự cắt gọn nếu dài để không ép vỡ đồng hồ) */}
          {activeAllergies && activeAllergies.length > 0 && (
            <div
              className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200/80 text-rose-700 text-[11px] font-semibold min-w-0 max-w-[210px] 2xl:max-w-[280px]"
              title={`Đang lọc dị ứng: ${activeAllergies.join(', ')}`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              <span className="truncate">Lọc dị ứng: {activeAllergies.join(', ')}</span>
            </div>
          )}
        </div>

        {/* Cụm 2: Ví ngân sách & Trợ lý AI & Thông báo */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Thanh tìm kiếm nhanh (chỉ hiện trên màn hình rộng) */}
          <div className="relative hidden xl:block w-48 2xl:w-56">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm món ăn, giá chợ..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-100/80 hover:bg-slate-100 focus:bg-white border border-transparent focus:border-emerald-500 rounded-xl transition-all outline-none"
            />
          </div>

          {/* Widget Ví ngân sách đi chợ (Adaptive Mobile/Desktop) */}
          <button
            onClick={onOpenBudgetModal}
            className="flex items-center gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1.5 rounded-xl border border-slate-200/90 bg-slate-50/80 hover:bg-slate-100 transition-colors text-left group cursor-pointer"
            title="Xem chi tiết ví ngân sách đi chợ"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <div>
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-slate-500 font-medium hidden sm:inline">Ví chợ</span>
                {budget.status === 'warning' && (
                  <span className="flex items-center gap-0.5 text-[9px] text-amber-600 bg-amber-50 px-1 rounded font-bold border border-amber-200">
                    <AlertTriangle className="w-2.5 h-2.5" /> {spentPercent}%
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-1">
                {/* Desktop: Hiện đầy đủ Còn ... */}
                <span className="text-xs font-bold text-slate-800 hidden sm:inline">
                  Còn {formatVND(budget.remainingBudget)}
                </span>
                {/* Mobile: Rút gọn chỉ hiện số tiền */}
                <span className="text-[11px] font-bold text-slate-800 sm:hidden">
                  {Math.round(budget.remainingBudget / 1000)}k
                </span>
              </div>
            </div>
          </button>

          {/* Nút gọi nhanh Trợ lý AI */}
          <button
            onClick={onOpenAiAssistant}
            className="relative group overflow-hidden px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 text-white font-semibold text-xs shadow-md shadow-indigo-500/25 hover:shadow-lg hover:shadow-indigo-500/35 transition-all flex items-center gap-1.5 sm:gap-2 active:scale-95 cursor-pointer"
            title="Trợ lý AI Dinh dưỡng (Ctrl+K)"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-100 animate-pulse" />
            <span className="hidden sm:inline">Hỏi AI</span>
            <span className="text-[10px] opacity-80 bg-white/20 px-1.5 py-0.5 rounded ml-0.5 hidden md:inline">Ctrl+K</span>
          </button>

          {/* Nút chuyển Chế độ Sáng / Tối */}
          <button
            type="button"
            onClick={() => setIsDarkMode((prev) => !prev)}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            title={isDarkMode ? 'Chuyển sang Chế độ Sáng' : 'Chuyển sang Chế độ Tối'}
          >
            {isDarkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Nút chuông thông báo (Kết nối trực tiếp với Admin & Cảnh báo cá nhân) */}
          <div className="relative">
            <button
              onClick={() => {
                const nextOpen = !isNotifOpen;
                setIsNotifOpen(nextOpen);
                if (nextOpen) loadNotifications();
              }}
              className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              title="Trung tâm thông báo"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {isNotifOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsNotifOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-3xl border border-slate-200 shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-black">Thông Báo Hệ Thống & Cá Nhân</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => markAllAsRead(combinedNotifications.map((n) => n.id))}
                      className="text-[10px] font-bold text-emerald-300 hover:underline cursor-pointer"
                    >
                      Đánh dấu đã đọc
                    </button>
                  </div>

                  <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                    {combinedNotifications.map((item) => {
                      const isRead = readNotifIds.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          onClick={() => markSingleAsRead(item.id)}
                          className={`p-3.5 hover:bg-slate-50 transition-colors cursor-pointer space-y-1 ${isRead ? 'opacity-65 bg-white' : 'bg-emerald-50/20'
                            }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${item.badgeColor}`}>
                              {item.badge}
                            </span>
                            <span className="text-[10px] text-slate-400">{item.timeLabel}</span>
                          </div>
                          <h4 className="text-xs font-bold text-slate-900 leading-snug">{item.title}</h4>
                          <p className="text-[11px] text-slate-600 leading-relaxed">{item.content}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ===================== MODAL LỊCH VẠN NIÊN & NHỊP SINH HỌC DINH DƯỠNG ===================== */}
      {isCalendarModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setIsCalendarModalOpen(false)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold">Lịch Vạn Niên & Nhịp Sinh Học</h3>
                  <p className="text-xs text-emerald-100 font-medium">Hệ thống đồng bộ thời gian thực chuẩn GMT+7</p>
                </div>
              </div>
              <button
                onClick={() => setIsCalendarModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
                title="Đóng modal"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            {/* Nội dung Modal */}
            <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">

              {/* Thẻ 1: Thông tin Lịch Âm - Dương & Can Chi */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Thời Gian Hiện Tại</span>
                  <span className="font-mono text-sm font-black text-emerald-700 bg-emerald-100/80 px-2.5 py-0.5 rounded-lg border border-emerald-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-emerald-600 animate-spin" style={{ animationDuration: '60s' }} />
                    {timeStr}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-white border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-bold block mb-0.5">DƯƠNG LỊCH</span>
                    <span className="font-bold text-slate-800 text-sm block">{solarDateStr}</span>
                    <span className="text-[11px] text-slate-500">{dayOfWeek}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                    <span className="text-[10px] text-emerald-600 font-bold block mb-0.5">ÂM LỊCH (GS. HỒ NGỌC ĐỨC)</span>
                    <span className="font-bold text-emerald-800 text-sm block">{lunar.lunarDateStr}</span>
                    <span className="text-[11px] text-emerald-700">{lunar.canChiYear}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between text-xs pt-1 text-slate-600">
                  <span>Can chi ngày: <strong className="text-slate-800">{lunar.canChiDay}</strong></span>
                  <span>Tiết khí: <strong className="text-emerald-700 font-bold">{lunar.solarTerm}</strong></span>
                </div>

                {lunar.isVegetarianDay && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-center gap-2">
                    <span className="text-lg">🌱</span>
                    <div>
                      <strong className="font-bold">{lunar.vegetarianReason}:</strong> Thực đơn gợi ý món chay giàu đạm thực vật (Đậu hũ, nấm, hạt).
                    </div>
                  </div>
                )}

                {lunarEventBanner && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
                    <Leaf className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span><strong>Thông điệp Dinh dưỡng từ Quản trị viên:</strong> {lunarEventBanner}</span>
                  </div>
                )}
              </div>

              {/* Thẻ 2: Nhịp Sinh Học & Đồng Hồ Dinh Dưỡng */}
              <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 space-y-2.5">
                <div className="flex items-center gap-2 text-indigo-900 font-bold text-xs uppercase tracking-wider">
                  <HeartPulse className="w-4 h-4 text-indigo-600" />
                  <span>Đồng Hồ Sinh Học Dinh Dưỡng ({lunar.circadianTip.hourRange})</span>
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-indigo-100 shadow-2xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-950">
                      {lunar.circadianTip.timeSlotName} • Cơ quan: {lunar.circadianTip.organ}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${lunar.circadianTip.isMealTime
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                      }`}>
                      {lunar.circadianTip.isMealTime ? '🍽️ Thời điểm ăn uống' : '💤 Nghỉ ngơi & Phục hồi'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {lunar.circadianTip.advice}
                  </p>
                </div>
              </div>

              {/* Thẻ 3: Giờ Hoàng Đạo trong ngày */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                <div className="flex items-center gap-2 text-slate-700 font-bold text-xs uppercase tracking-wider">
                  <Sun className="w-4 h-4 text-amber-500" />
                  <span>Giờ Hoàng Đạo (Tốt cho sức khỏe & Đi chợ chuẩn)</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {lunar.hoangDaoHours.map((hour, idx) => (
                    <span
                      key={idx}
                      className="text-[11px] font-semibold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs"
                    >
                      ⭐ {hour}
                    </span>
                  ))}
                </div>
              </div>

            </div>

            {/* Footer Modal */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setIsCalendarModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
