import React from 'react';
import { useApp } from '../../../context/AppContext';
import { useRealtimeClock } from '../../../hooks/useRealtimeClock';
import {
  ShieldCheck,
  Clock,
  Menu,
  ExternalLink,
  LogOut,
  Bell,
  Sparkles,
  Server,
  ChevronRight,
  Database
} from 'lucide-react';

interface AdminHeaderProps {
  activeTab?: string;
  onToggleMobileMenu?: () => void;
  onSwitchToUserView?: () => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  activeTab = 'admin-dashboard',
  onToggleMobileMenu,
  onSwitchToUserView,
}) => {
  const { currentUser, logoutUser } = useApp();
  const { timeStr, solarDateStr } = useRealtimeClock();

  const getBreadcrumbTitle = () => {
    switch (activeTab) {
      case 'admin-dashboard':
        return 'Tổng Quan Hệ Thống';
      case 'admin-recipes':
        return 'Kho Món Ăn & Công Thức';
      case 'admin-ingredients':
        return 'Nguyên Liệu & Nhãn Dị Ứng';
      case 'admin-pricing':
        return 'Bảng Giá Siêu Thị / Chợ';
      case 'admin-users':
        return 'Quản Trị Người Dùng';
      case 'admin-audit':
        return 'Nhật Ký Kiểm Toán (Audit)';
      default:
        return 'Bảng Điều Khiển Quản Trị';
    }
  };

  return (
    <header className="fixed top-0 left-0 lg:left-[270px] right-0 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 z-30 px-3 sm:px-6 flex items-center justify-between shadow-2xs">
      {/* Cụm trái: Mobile menu button & Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onToggleMobileMenu}
          className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors shrink-0 cursor-pointer"
          aria-label="Mở Menu Admin"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 font-medium">
            <span>Admin Portal</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <span className="text-xs sm:text-sm font-black text-slate-800 truncate">
            {getBreadcrumbTitle()}
          </span>

          <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200/80 px-2 py-0.5 rounded-full ml-1">
            <ShieldCheck className="w-3 h-3 text-rose-600" />
            2-Layer RBAC
          </span>
        </div>
      </div>

      {/* Cụm phải: Đồng hồ, Nút Xem Khách, Thông tin Admin & Đăng xuất */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Đồng hồ realtime */}
        <div className="hidden xl:flex items-center gap-2 px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <span className="font-mono font-bold text-slate-800">{timeStr}</span>
          <span className="text-slate-400">|</span>
          <span className="text-slate-600">{solarDateStr}</span>
        </div>

        {/* Nút Xem Giao Diện Khách trên Header */}
        <button
          onClick={onSwitchToUserView}
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold transition-all cursor-pointer shadow-2xs"
          title="Xem trang web ở vai trò Người Dùng"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Giao diện User</span>
        </button>

        {/* Thông tin Admin Pill */}
        <div className="flex items-center gap-2 pl-2 sm:pl-3 border-l border-slate-200">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-rose-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
            AD
          </div>
          <div className="hidden lg:block text-left">
            <p className="text-xs font-bold text-slate-800 leading-none">
              {currentUser?.fullName || 'Quản Trị Viên'}
            </p>
            <p className="text-[10px] text-rose-600 font-semibold mt-0.5">
              Super Admin
            </p>
          </div>

          <button
            onClick={logoutUser}
            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer ml-1"
            title="Đăng xuất"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
