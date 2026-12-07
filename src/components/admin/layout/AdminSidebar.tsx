import React from 'react';
import { useApp } from '../../../context/AppContext';
import { getInitialsFromName } from '../AdminAccountProfilePage';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Carrot,
  Store,
  Users,
  FileText,
  LogOut,
  ExternalLink,
  HeartPulse,
  X,
  BellRing,
  ChevronRight
} from 'lucide-react';

export type AdminTabType =
  | 'admin-dashboard'
  | 'admin-recipes'
  | 'admin-ingredients'
  | 'admin-pricing'
  | 'admin-users'
  | 'admin-notifications'
  | 'admin-audit'
  | 'admin-profile';

interface AdminSidebarProps {
  activeTab?: string;
  onSelectTab?: (tabId: string) => void;
  isOpen?: boolean;
  onClose?: () => void;
  onSwitchToUserView?: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeTab = 'admin-dashboard',
  onSelectTab,
  isOpen = false,
  onClose,
  onSwitchToUserView,
}) => {
  const { currentUser, logoutUser } = useApp();

  const navModules = [
    {
      group: 'Điều Hành & Danh Mục',
      items: [
        {
          id: 'admin-dashboard',
          label: 'Tổng Quan Hệ Thống',
          icon: LayoutDashboard,
        },
        {
          id: 'admin-recipes',
          label: 'Kho Món Ăn & Công Thức',
          icon: UtensilsCrossed,
        },
        {
          id: 'admin-ingredients',
          label: 'Nguyên Liệu & Dị Ứng',
          icon: Carrot,
        },
      ],
    },
    {
      group: 'Thị Trường & Hóa Đơn',
      items: [
        {
          id: 'admin-pricing',
          label: 'Bảng Giá & Hóa Đơn OCR',
          icon: Store,
        },
      ],
    },
    {
      group: 'Tài Khoản & Vận Hành',
      items: [
        {
          id: 'admin-users',
          label: 'Quản Trị Người Dùng',
          icon: Users,
        },
        {
          id: 'admin-notifications',
          label: 'Thông Báo & Tham Số',
          icon: BellRing,
        },
        {
          id: 'admin-audit',
          label: 'Nhật Ký Hệ Thống',
          icon: FileText,
        },
      ],
    },
  ];

  const handleNavClick = (id: string) => {
    onSelectTab?.(id);
    onClose?.();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-40 lg:hidden transition-opacity cursor-pointer"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`no-dark-invert fixed top-0 bottom-0 left-0 w-[280px] bg-[#0F172A] text-slate-100 z-50 flex flex-col border-r border-slate-800/90 select-none transition-transform duration-300 ease-in-out shadow-2xl lg:shadow-sm ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Header Logo SmartMeal VN Admin */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-md shadow-emerald-900/40">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-base tracking-tight text-white">SmartMeal</span>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-md">
                  Admin
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">Quản trị trung tâm</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Chuyển nhanh sang Giao Diện Người Dùng */}
        <div className="px-3 pt-3 pb-1 shrink-0">
          <button
            onClick={onSwitchToUserView}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 hover:text-white transition-all text-xs font-semibold group cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <ExternalLink className="w-4 h-4 text-emerald-400 group-hover:translate-x-0.5 transition-transform" />
              <span>Chuyển sang trang Người dùng</span>
            </div>
          </button>
        </div>

        {/* Navigation Menu rộng thoáng, đồng bộ kích thước chuẩn */}
        <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-5">
          {navModules.map((section, idx) => (
            <div key={idx} className="space-y-1">
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {section.group}
              </p>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-left transition-all cursor-pointer group ${
                        isActive
                          ? 'bg-emerald-600 text-white font-semibold shadow-md shadow-emerald-950/40'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive ? 'text-white' : 'text-slate-400 group-hover:text-emerald-400'
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer cố định đáy Sidebar: Logo LHU + Hồ sơ Admin + Đăng xuất */}
        <div className="p-3 border-t border-slate-800/90 bg-slate-950/40 shrink-0 space-y-2">
          <div className="px-2.5 py-1.5 rounded-xl bg-white flex items-center gap-2">
            <img
              src="/images/lhu-logo.png"
              alt="Trường Đại học Lạc Hồng"
              className="h-5 w-auto object-contain shrink-0"
            />
            <span className="text-[10px] font-bold text-slate-700 leading-tight truncate">
              Đồ án TN • Khoa CNTT - LHU
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleNavClick('admin-profile')}
            title="Mở trang Hồ sơ cá nhân"
            className={`w-full flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-all cursor-pointer group ${
              activeTab === 'admin-profile'
                ? 'bg-emerald-950/60 border-emerald-500/60 ring-1 ring-emerald-500/30'
                : 'bg-slate-900 hover:bg-slate-800/90 border-slate-800 hover:border-emerald-500/40'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full overflow-hidden bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 flex items-center justify-center font-bold text-xs shrink-0">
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
              <div className="min-w-0">
                <p className="text-xs font-bold text-white group-hover:text-emerald-300 transition-colors truncate">
                  {currentUser?.fullName || 'Quản Trị Viên'}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {currentUser?.email || 'admin@smartmeal.vn'}
                </p>
              </div>
            </div>
            <ChevronRight
              className={`w-4 h-4 transition-all shrink-0 ${
                activeTab === 'admin-profile'
                  ? 'text-emerald-400 translate-x-0.5'
                  : 'text-slate-500 group-hover:text-emerald-400 group-hover:translate-x-0.5'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={logoutUser}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold text-rose-300 hover:text-white bg-rose-500/10 hover:bg-rose-600 border border-rose-500/25 transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>
    </>
  );
};
