import React from 'react';
import { useApp } from '../../context/AppContext';
import { getInitialsFromName } from '../admin/AdminAccountProfilePage';
import {
  LayoutDashboard,
  UtensilsCrossed,
  CalendarCheck,
  ShoppingBag,
  Refrigerator,
  Wallet,
  Sparkles,
  Settings,
  TrendingDown,
  HeartPulse,
  LogOut,
  X,
  Shield,
  ChevronRight
} from 'lucide-react';

interface SidebarProps {
  activeTab?: string;
  onSelectTab?: (tabId: string) => void;
  isOpen?: boolean;
  onClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab = 'dashboard',
  onSelectTab,
  isOpen = false,
  onClose
}) => {
  const { userProfile, pantrySummary, budget, formatVND, currentUser, logoutUser } = useApp();

  const navigationItems = [
    {
      id: 'dashboard',
      label: 'Tổng Quan',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: 'menu-planner',
      label: 'Thực Đơn Dinh Dưỡng',
      icon: UtensilsCrossed,
      badge: 'Gym Clean',
      badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      id: 'shopping-scheduler',
      label: 'Lên Lịch Đi Chợ',
      icon: CalendarCheck,
      badge: 'Mới',
      badgeColor: 'bg-teal-50 text-teal-700 border-teal-200',
    },
    {
      id: 'price-compare',
      label: 'So Sánh Giá Đi Chợ',
      icon: ShoppingBag,
      badge: 'Tiết kiệm',
      badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    },
    {
      id: 'smart-fridge',
      label: 'Tủ Lạnh Thông Minh',
      icon: Refrigerator,
      badge: `${pantrySummary.nearExpireCount} Cận date`,
      badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      id: 'budget-tracking',
      label: 'Sổ Chi Tiêu & Ngân Sách',
      icon: Wallet,
      badge: null,
    },
    {
      id: 'recipe-detail',
      label: 'Kho Món Ăn & Công Thức',
      icon: UtensilsCrossed,
      badge: null,
    },
    {
      id: 'nutrition-settings',
      label: 'Cài Đặt Dinh Dưỡng',
      icon: Settings,
      badge: 'Macro Gym',
      badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    },
    {
      id: 'ai-assistant',
      label: 'Trợ Lý AI Đi Chợ',
      icon: Sparkles,
      isAiSpecial: true,
      badge: 'SmartMeal AI',
      badgeColor: 'bg-violet-100 text-violet-700 border-violet-200',
    },
  ];

  const handleNavClick = (id: string) => {
    onSelectTab?.(id);
    onClose?.();
  };

  return (
    <>
      {/* Nền mờ Backdrop trên thiết bị di động */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-40 lg:hidden animate-in fade-in duration-200 cursor-pointer"
        />
      )}

      <aside className={`fixed top-0 left-0 bottom-0 w-[280px] bg-white border-r border-slate-200/80 z-50 flex flex-col select-none shadow-xl lg:shadow-sm transform transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}>
        {/* Brand Logo Header */}
        <div className="shrink-0">
          <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center text-white shadow-md shadow-emerald-500/20">
                <HeartPulse className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-800 text-lg tracking-tight">SmartMeal</span>
                  <span className="text-[11px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">VN</span>
                </div>
                <p className="text-[11px] text-slate-500 font-medium">Ăn sạch • Tiết kiệm • Đa quốc gia</p>
              </div>
            </div>

            {/* Nút đóng Sidebar trên Mobile */}
            <button
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Goal Mini Badge */}
          <div className="p-3.5 mx-3 my-3 rounded-xl bg-slate-50 border border-slate-200/70">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium mb-1">
              <span>Ngân sách tuần</span>
              <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                <TrendingDown className="w-3.5 h-3.5" /> Còn {formatVND(budget.remainingWeek)}
              </span>
            </div>
            <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, Math.round((budget.spentWeek / (budget.weeklyBudget || 1)) * 100))}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Main Navigation (giữ nguyên kích thước rộng rãi như giao diện gốc, cuộn mượt độc lập không đẩy mất Footer) */}
        <nav className="flex-1 min-h-0 overflow-y-auto px-3 pb-2 space-y-1">
          <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wider uppercase text-slate-500">
            Menu Quản Lý
          </p>
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            if (item.isAiSpecial) {
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full group relative flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${isActive
                    ? 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25'
                    : 'text-slate-700 hover:bg-violet-50/70 hover:text-indigo-600'
                    }`}
                >
                  <div className="flex items-center gap-3 text-left">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-indigo-500 group-hover:scale-110 transition-transform'}`} />
                    <span className="font-semibold">{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 whitespace-nowrap ${isActive ? 'bg-white/20 text-white border-white/30' : item.badgeColor
                      }`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            }

            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${isActive
                  ? 'bg-emerald-50 text-emerald-700 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
              >
                <div className="flex items-center gap-3 text-left">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-600' : 'text-slate-500'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded-md border shrink-0 whitespace-nowrap ${item.badgeColor}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer cố định đáy Sidebar: Logo LHU + Tài khoản + Nút Đăng xuất luôn hiển thị 100% */}
        <div className="shrink-0 p-3 border-t border-slate-100 bg-white space-y-2">
          <div className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200/80 flex items-center gap-2">
            <img
              src="/images/lhu-logo.png"
              alt="Trường Đại học Lạc Hồng"
              className="h-5 w-auto object-contain shrink-0"
            />
            <span className="text-[10px] font-semibold text-slate-500 leading-tight truncate">
              Đồ án TN • Khoa CNTT - LHU
            </span>
          </div>

          {currentUser?.role === 'Admin' && (
            <button
              type="button"
              onClick={() => onSelectTab?.('admin-dashboard')}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-rose-600 to-indigo-600 hover:from-rose-500 hover:to-indigo-500 shadow-md shadow-rose-950/20 transition-all cursor-pointer group"
            >
              <Shield className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
              <span>Quay lại Trang Quản Trị</span>
            </button>
          )}

          <div
            className={`p-2 rounded-xl border flex items-center justify-between gap-2 transition-all ${
              activeTab === 'user-profile'
                ? 'bg-emerald-50/70 border-emerald-300 ring-1 ring-emerald-500/20'
                : 'bg-slate-50 border-slate-100 hover:border-emerald-200'
            }`}
          >
            <button
              type="button"
              onClick={() => handleNavClick('user-profile')}
              title="Mở trang Hồ sơ cá nhân"
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
            >
              <div
                className={`w-9 h-9 rounded-full overflow-hidden font-bold flex items-center justify-center text-xs shrink-0 ring-2 ${
                  currentUser?.role === 'Admin'
                    ? 'bg-indigo-100 text-indigo-700 ring-indigo-500/20'
                    : 'bg-emerald-100 text-emerald-700 ring-emerald-500/20'
                }`}
              >
                {currentUser?.avatarUrl ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.fullName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getInitialsFromName(currentUser?.fullName || userProfile.name)
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-bold text-slate-800 group-hover:text-emerald-700 transition-colors truncate">
                    {currentUser?.fullName || userProfile.name}
                  </p>
                  {currentUser?.role === 'Admin' && (
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200">
                      Admin
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-slate-400 truncate">
                  {currentUser?.email || 'nguyenvanminh@gmail.com'}
                </p>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                logoutUser();
                onSelectTab?.('login');
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
              title="Đăng xuất khỏi hệ thống"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

          {/* Nút Đăng xuất ở góc dưới cùng Sidebar */}
          <button
            type="button"
            onClick={() => {
              logoutUser();
              onSelectTab?.('login');
            }}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100/80 border border-rose-200/80 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-[0.99]"
            title="Đăng xuất khỏi hệ thống"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>
    </>
  );
};
