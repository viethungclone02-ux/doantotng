import React, { useState, useEffect } from 'react';
import { useApp } from '../../../context/AppContext';
import { useRealtimeClock } from '../../../hooks/useRealtimeClock';
import { getInitialsFromName } from '../AdminAccountProfilePage';
import {
  Clock,
  Menu,
  ExternalLink,
  LogOut,
  ChevronRight,
  Sun,
  Moon
} from 'lucide-react';

interface AdminHeaderProps {
  activeTab?: string;
  onSelectTab?: (tabId: string) => void;
  onToggleMobileMenu?: () => void;
  onSwitchToUserView?: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  activeTab = 'admin-dashboard',
  onSelectTab,
  onToggleMobileMenu,
  onSwitchToUserView,
}) => {
  const { currentUser, logoutUser } = useApp();
  const { timeStr, solarDateStr } = useRealtimeClock();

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

  const getBreadcrumbTitle = () => {
    switch (activeTab) {
      case 'admin-dashboard':
        return 'Tổng Quan Hệ Thống';
      case 'admin-recipes':
        return 'Kho Món Ăn & Công Thức';
      case 'admin-ingredients':
        return 'Nguyên Liệu & Nhãn Dị Ứng';
      case 'admin-pricing':
        return 'Bảng Giá & Hóa Đơn OCR';
      case 'admin-users':
        return 'Quản Trị Người Dùng';
      case 'admin-notifications':
        return 'Thông Báo & Tham Số Hệ Thống';
      case 'admin-audit':
        return 'Nhật Ký Hệ Thống';
      case 'admin-profile':
        return 'Hồ Sơ Cá Nhân';
      default:
        return 'Bảng Điều Khiển Quản Trị';
    }
  };

  return (
    <header className="fixed top-0 left-0 lg:left-[280px] right-0 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 z-30 px-4 sm:px-6 flex items-center justify-between shadow-2xs">
      {/* Cụm trái: Mobile menu & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobileMenu}
          className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors shrink-0 cursor-pointer"
          aria-label="Mở Menu Admin"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 font-semibold">
            <span>Quản trị</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
          </div>
          <span className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
            {getBreadcrumbTitle()}
          </span>
        </div>
      </div>

      {/* Cụm phải: Đồng hồ, Chuyển giao diện User & Tài khoản Admin */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-medium text-slate-600">
          <Clock className="w-3.5 h-3.5 text-emerald-600" />
          <span className="font-mono font-bold text-slate-800">{timeStr}</span>
          <span className="text-slate-300">•</span>
          <span>{solarDateStr}</span>
        </div>

        <button
          onClick={onSwitchToUserView}
          className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 text-emerald-700 text-xs font-bold transition-all cursor-pointer"
          title="Xem trang web ở vai trò Người Dùng"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Giao diện Người dùng</span>
        </button>

        {/* Nút chuyển Chế độ Sáng / Tối đồng bộ với trang Người dùng */}
        <button
          type="button"
          onClick={() => setIsDarkMode((prev) => !prev)}
          className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          title={isDarkMode ? 'Chuyển sang Chế độ Sáng' : 'Chuyển sang Chế độ Tối'}
        >
          {isDarkMode ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4" />}
        </button>

        <div className="flex items-center gap-1.5 pl-2.5 sm:pl-3 border-l border-slate-200">
          <button
            type="button"
            onClick={() => onSelectTab?.('admin-profile')}
            title="Mở trang Hồ sơ cá nhân"
            className={`flex items-center gap-2.5 px-2 py-1 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'admin-profile' ? 'bg-emerald-50' : 'hover:bg-slate-100'
            }`}
          >
            <div className="w-9 h-9 rounded-full overflow-hidden bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center justify-center font-bold text-xs shrink-0">
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                getInitialsFromName(currentUser?.fullName)
              )}
            </div>
            <div className="hidden lg:block text-left">
              <p className="text-xs font-bold text-slate-900 leading-none">
                {currentUser?.fullName || 'Quản Trị Viên'}
              </p>
              <p className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                Quản trị hệ thống
              </p>
            </div>
          </button>

          <button
            onClick={logoutUser}
            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            title="Đăng xuất"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
