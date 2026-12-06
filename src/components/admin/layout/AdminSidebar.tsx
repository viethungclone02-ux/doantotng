import React from 'react';
import { useApp } from '../../../context/AppContext';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Carrot,
  Store,
  Users,
  FileText,
  LogOut,
  ExternalLink,
  Shield,
  Server,
  Database,
  CheckCircle2,
  X,
  ChevronRight,
  Sparkles,
  BellRing
} from 'lucide-react';

export type AdminTabType =
  | 'admin-dashboard'
  | 'admin-recipes'
  | 'admin-ingredients'
  | 'admin-pricing'
  | 'admin-users'
  | 'admin-notifications'
  | 'admin-audit';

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
      group: '1. ĐIỀU HÀNH & KHO DỮ LIỆU',
      items: [
        {
          id: 'admin-dashboard',
          label: 'Tổng Quan Hệ Thống',
          subLabel: 'KPIs, Biểu đồ & Máy chủ',
          icon: LayoutDashboard,
        },
        {
          id: 'admin-recipes',
          label: 'Kho Món Ăn & Công Thức',
          subLabel: 'Danh mục món & Cách nấu',
          icon: UtensilsCrossed,
        },
        {
          id: 'admin-ingredients',
          label: 'Nguyên Liệu & Dị Ứng',
          subLabel: 'Duyệt CUSTOM & Đổi món thay thế',
          icon: Carrot,
        },
      ],
    },
    {
      group: '2. GIÁ THỊ TRƯỜNG & HÓA ĐƠN',
      items: [
        {
          id: 'admin-pricing',
          label: 'Bảng Giá Thị Trường & OCR',
          subLabel: 'Ma trận 3 bên, Điều chỉnh % & Bill',
          icon: Store,
        },
      ],
    },
    {
      group: '3. NGƯỜI DÙNG & VẬN HÀNH',
      items: [
        {
          id: 'admin-users',
          label: 'Quản Trị Người Dùng',
          subLabel: 'Phân quyền RBAC & Khóa/Mở',
          icon: Users,
        },
        {
          id: 'admin-notifications',
          label: 'Thông Báo & Cấu Hình',
          subLabel: 'Phát sóng Chuông User & Tham số',
          icon: BellRing,
        },
        {
          id: 'admin-audit',
          label: 'Nhật Ký Kiểm Toán (Audit)',
          subLabel: 'Truy vết thao tác toàn hệ thống',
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
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-40 lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 w-[270px] bg-slate-900 text-slate-100 z-50 flex flex-col border-r border-slate-800 transition-transform duration-300 ease-in-out shadow-2xl ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
      >
        {/* Header Logo Admin */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800/80 bg-slate-950/40 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-rose-600 via-indigo-600 to-emerald-500 p-0.5 shadow-md flex items-center justify-center">
              <div className="w-full h-full bg-slate-900 rounded-[10px] flex items-center justify-center text-rose-400 font-black">
                <Shield className="w-5 h-5 text-rose-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-sm tracking-tight text-white">SmartMeal</span>
                <span className="text-[10px] font-black uppercase px-1.5 py-0.2 bg-rose-500 text-white rounded">ADMIN</span>
              </div>
              <p className="text-[10px] text-slate-400">Hệ Thống Quản Trị Trung Tâm</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nút Xem Giao Diện Người Dùng (Client Preview) */}
        <div className="p-3 border-b border-slate-800/60 bg-slate-950/20">
          <button
            onClick={onSwitchToUserView}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 transition-all text-xs font-semibold group cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <ExternalLink className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
              <span>Xem giao diện Người Dùng</span>
            </div>
            <span className="text-[10px] bg-emerald-500/20 px-1.5 py-0.5 rounded text-emerald-300">Live</span>
          </button>
        </div>

        {/* Navigation Menu */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5 custom-scrollbar">
          {navModules.map((section, idx) => (
            <div key={idx} className="space-y-1">
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {section.group}
              </div>
              <div className="space-y-1 mt-1.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleNavClick(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer group ${isActive
                          ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold shadow-md shadow-emerald-950/50'
                          : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                        }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-slate-800 text-slate-400 group-hover:text-emerald-400 group-hover:bg-slate-700'
                            }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs truncate">{item.label}</p>
                          <p
                            className={`text-[10px] truncate ${isActive ? 'text-emerald-100' : 'text-slate-400'
                              }`}
                          >
                            {item.subLabel}
                          </p>
                        </div>
                      </div>

                      <ChevronRight
                        className={`w-3.5 h-3.5 shrink-0 transition-transform ${isActive ? 'text-white translate-x-0.5' : 'text-slate-600 opacity-0 group-hover:opacity-100'
                          }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer Sidebar: Admin Profile & Server Health */}
        <div className="p-3 border-t border-slate-800 bg-slate-950/60 shrink-0 space-y-2.5">
          {/* Logo Đồ án Tốt nghiệp Đại học Lạc Hồng */}
          <div className="px-2.5 py-1.5 rounded-xl bg-white/95 flex items-center gap-2 shadow-sm">
            <img
              src="/images/lhu-logo.png"
              alt="Trường Đại học Lạc Hồng"
              className="h-5 w-auto object-contain shrink-0"
            />
            <span className="text-[10px] font-bold text-slate-700 leading-tight truncate">
              Đồ án TN • Khoa CNTT - LHU
            </span>
          </div>

          {/* Server status pill */}
          <div className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="text-slate-300 font-medium">SQL Server 2019</span>
            </div>
            <span className="text-[10px] text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-800/50 px-1.5 py-0.5 rounded">
              ONLINE
            </span>
          </div>

          {/* User profile & Logout */}
          <div className="flex items-center justify-between p-2 rounded-xl bg-slate-900/80 border border-slate-800/60">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-rose-500 to-amber-500 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                AD
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {currentUser?.fullName || 'Quản Trị Viên'}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {currentUser?.email || 'admin@smartmeal.vn'}
                </p>
              </div>
            </div>

            <button
              onClick={logoutUser}
              title="Đăng xuất quyền Quản trị"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
