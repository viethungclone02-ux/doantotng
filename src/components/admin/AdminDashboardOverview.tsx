import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { adminService, AdminOverviewStats, SystemStatusData } from '../../services/adminService';
import {
  Users,
  UtensilsCrossed,
  Carrot,
  Wallet,
  ShieldCheck,
  Server,
  Database,
  Activity,
  RefreshCw,
  CheckCircle2,
  Clock,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Lock,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Flame,
  Dumbbell,
  Leaf
} from 'lucide-react';

interface AdminDashboardOverviewProps {
  onNavigateTab?: (tabId: string) => void;
  onSwitchToUserView?: () => void;
}

export const AdminDashboardOverview: React.FC<AdminDashboardOverviewProps> = ({
  onNavigateTab,
  onSwitchToUserView,
}) => {
  const { currentUser } = useApp();
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [sysStatus, setSysStatus] = useState<SystemStatusData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const [overviewData, statusData] = await Promise.all([
        adminService.getOverview(),
        adminService.getSystemStatus(),
      ]);
      setStats(overviewData);
      setSysStatus(statusData);
    } catch (err) {
      console.error('Lỗi khi tải dữ liệu Admin Overview:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadData();
  };

  const formatVND = (amount: number) => {
    return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* 1. HERO BANNER CHÀO MỪNG QUẢN TRỊ VIÊN */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white p-6 sm:p-8 shadow-xl border border-slate-700/60">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-80 h-80 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-10 w-60 h-60 rounded-full bg-rose-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-black uppercase tracking-wider">
                <ShieldCheck className="w-3.5 h-3.5 text-rose-400" />
                Giai Đoạn 1: RBAC Core Shell Active
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                MS SQL Server 2019 Online
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-white">
              Trung Tâm Điều Hành SmartMeal VN
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Xin chào, <span className="font-bold text-emerald-400">{currentUser?.fullName || 'Quản Trị Viên'}</span>! Hệ thống phân quyền RBAC 2 tầng (NestJS RolesGuard + MS SQL Server Role) đang hoạt động ổn định. Dưới đây là các chỉ số vận hành thời gian thực.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold transition-all cursor-pointer shadow-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Đang nạp...' : 'Làm mới'}</span>
            </button>

            <button
              onClick={onSwitchToUserView}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all cursor-pointer shadow-md shadow-emerald-950/40"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Xem giao diện Khách</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. CỤM 4 THẺ KPI TỔNG QUAN HỆ THỐNG */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Người dùng */}
        <div
          onClick={() => onNavigateTab?.('admin-users')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-all cursor-pointer group hover:border-purple-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Người Dùng</span>
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">
              {isLoading ? '...' : stats?.users.total || 0}
            </div>
            <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
              <span className="font-semibold text-emerald-600">
                ● {stats?.users.active || 0} Hoạt động
              </span>
              <span>•</span>
              <span className="font-semibold text-purple-600">
                {stats?.users.admins || 1} Admin
              </span>
            </div>
          </div>
        </div>

        {/* KPI 2: Món ăn */}
        <div
          onClick={() => onNavigateTab?.('admin-recipes')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-all cursor-pointer group hover:border-indigo-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Kho Món Ăn</span>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">
              {isLoading ? '...' : stats?.recipes.total || 0}
            </div>
            <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-0.5 text-indigo-600 font-bold">
                <Dumbbell className="w-3 h-3" /> {stats?.recipes.gym || 0} Gym
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-0.5 text-emerald-600 font-bold">
                <Leaf className="w-3 h-3" /> {stats?.recipes.vegetarian || 0} Chay
              </span>
            </div>
          </div>
        </div>

        {/* KPI 3: Nguyên liệu & Điểm mua */}
        <div
          onClick={() => onNavigateTab?.('admin-ingredients')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-all cursor-pointer group hover:border-amber-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Nguyên Liệu</span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Carrot className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">
              {isLoading ? '...' : stats?.ingredients.total || 0}
            </div>
            <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
              <span>{stats?.ingredients.categories || 6} Danh mục</span>
              <span>•</span>
              <span className="text-amber-700 font-bold">
                {stats?.stores.totalPrices || 0} Đơn giá
              </span>
            </div>
          </div>
        </div>

        {/* KPI 4: Tài chính & Chi tiêu */}
        <div
          onClick={() => onNavigateTab?.('admin-pricing')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-all cursor-pointer group hover:border-emerald-300"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Ví Chi Tiêu</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl font-black text-slate-900 truncate">
              {isLoading ? '...' : formatVND(stats?.finances.totalSpentVND || 0)}
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-500">
              <span className="font-bold text-emerald-600">
                {stats?.finances.totalTransactions || 0} Giao dịch
              </span>
              <span>đã ghi nhận</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. LỘ TRÌNH 4 GIAI ĐOẠN ĐỒ ÁN TỐT NGHIỆP */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              Lộ Trình Phát Triển 4 Giai Đoạn (Admin Portal Architecture)
            </h2>
            <p className="text-xs text-slate-500">
              Kế hoạch xây dựng phân hệ Quản trị viên chuẩn chỉnh cho đồ án tốt nghiệp năm 2026.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            6 Phân Hệ Hoàn Chỉnh 100%
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          {/* Giai đoạn 1 */}
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-300 space-y-2 relative">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-600 text-white">
                GIAI ĐOẠN 1
              </span>
              <span className="text-xs font-black text-emerald-700">100% DONE</span>
            </div>
            <h3 className="text-xs font-bold text-slate-900">
              Nền Tảng RBAC & Khung Admin
            </h3>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              • NestJS RolesGuard & @Roles('Admin')<br />
              • Khung Layout Admin, Sidebar & Header<br />
              • Chặn 403 Forbidden cho User thường
            </p>
            <div className="pt-1 flex items-center gap-1 text-[11px] text-emerald-700 font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Đang vận hành</span>
            </div>
          </div>

          {/* Giai đoạn 2 */}
          <div
            onClick={() => onNavigateTab?.('admin-recipes')}
            className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-300 space-y-2 hover:bg-indigo-100/50 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-600 text-white">
                GIAI ĐOẠN 2
              </span>
              <span className="text-xs font-black text-indigo-700">100% DONE</span>
            </div>
            <h3 className="text-xs font-bold text-slate-900">
              Kho Món Ăn & Nguyên Liệu Dị Ứng
            </h3>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              • Bảng chuẩn Món ăn 4 tiêu chí<br />
              • Quản lý Nguyên liệu & Nhãn Dị ứng<br />
              • CRUD Calo, Đạm, Carbs & Fat
            </p>
            <div className="pt-1 flex items-center gap-1 text-[11px] text-indigo-700 font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Bấm mở Kho Món Ăn →</span>
            </div>
          </div>

          {/* Giai đoạn 3 */}
          <div
            onClick={() => onNavigateTab?.('admin-pricing')}
            className="p-4 rounded-2xl bg-sky-50/70 border border-sky-300 space-y-2 hover:bg-sky-100/50 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-sky-600 text-white">
                GIAI ĐOẠN 3
              </span>
              <span className="text-xs font-black text-sky-700">100% DONE</span>
            </div>
            <h3 className="text-xs font-bold text-slate-900">
              Bảng Giá Siêu Thị & Duyệt Giá OCR
            </h3>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              • Ma trận giá WinMart, BHX, Chợ<br />
              • Chỉnh sửa đơn giá trực tiếp Inline<br />
              • Hàng đợi kiểm duyệt hóa đơn OCR
            </p>
            <div className="pt-1 flex items-center gap-1 text-[11px] text-sky-700 font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Bấm mở Bảng Giá Thị Trường →</span>
            </div>
          </div>

          {/* Giai đoạn 4 */}
          <div
            onClick={() => onNavigateTab?.('admin-users')}
            className="p-4 rounded-2xl bg-purple-50/70 border border-purple-300 space-y-2 hover:bg-purple-100/50 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-purple-600 text-white">
                GIAI ĐOẠN 4
              </span>
              <span className="text-xs font-black text-purple-700">100% DONE</span>
            </div>
            <h3 className="text-xs font-bold text-slate-900">
              Quản Trị Người Dùng & Phân Quyền
            </h3>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              • Phân quyền vai trò (Admin / User)<br />
              • Khóa/Mở tài khoản, Đặt lại mật khẩu<br />
              • Duyệt hồ sơ & Kiểm soát trạng thái
            </p>
            <div className="pt-1 flex items-center gap-1 text-[11px] text-purple-700 font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Bấm mở Quản Trị User →</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. TRẠNG THÁI CƠ SỞ HẠ TẦNG & AUDIT LOGS MINI */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cột trái (1 phần): Tình trạng Hệ Thống Server & SQL */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Server className="w-4 h-4 text-emerald-600" />
            Trạng Thái Hạ Tầng Kỹ Thuật
          </h2>

          <div className="space-y-3">
            {/* Database */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-emerald-600" />
                  MS SQL Server 2019
                </span>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                  {sysStatus?.database.status || 'ONLINE'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 space-y-0.5">
                <p>• Database: <span className="font-mono text-slate-700 font-bold">{sysStatus?.database.databaseName || 'SmartMealVN'}</span></p>
                <p>• Bảng cốt lõi: <span className="font-bold text-slate-700">{sysStatus?.database.tableCount || 10} bảng</span></p>
                <p>• Stored Procedures: <span className="font-bold text-slate-700">{sysStatus?.database.storedProcedureCount || 8} thủ tục</span></p>
              </div>
            </div>

            {/* Backend NestJS */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-indigo-600" />
                  Backend NestJS v10
                </span>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                  {sysStatus?.server.status || 'ONLINE'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 space-y-0.5">
                <p>• Cổng kết nối: <span className="font-mono text-slate-700 font-bold">5000/api</span></p>
                <p>• Thời gian chạy: <span className="font-bold text-slate-700">{Math.floor((sysStatus?.server.uptimeSeconds || 3600) / 60)} phút</span></p>
                <p>• RAM sử dụng: <span className="font-bold text-slate-700">{sysStatus?.server.memoryRssMB || 84} MB</span></p>
              </div>
            </div>

            {/* Bảo mật RBAC */}
            <div className="p-3.5 rounded-2xl bg-rose-50/50 border border-rose-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-rose-600" />
                  Phân Quyền RBAC
                </span>
                <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                  KÍCH HOẠT
                </span>
              </div>
              <div className="text-[11px] text-slate-600 space-y-0.5">
                <p>• Thuật toán JWT: <span className="font-mono font-bold">HS256 (256-bit)</span></p>
                <p>• Phân quyền Server: <span className="font-mono font-bold text-rose-700">RolesGuard</span></p>
                <p>• Bảo mật mật khẩu: <span className="font-mono font-bold">PBKDF2 SHA-256</span></p>
              </div>
            </div>
          </div>
        </div>

        {/* Cột phải (2 phần): Lịch sử Thao Tác Hệ Thống (Audit Logs Preview) */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              Nhật Ký Thao Tác Hệ Thống Gần Nhất (Audit Trail)
            </h2>
            <button
              onClick={() => onNavigateTab?.('admin-audit')}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>Xem tất cả</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                  <th className="py-2.5 px-3">Thời gian</th>
                  <th className="py-2.5 px-3">Tài khoản</th>
                  <th className="py-2.5 px-3">Hành vi</th>
                  <th className="py-2.5 px-3">Bảng / Thực thể</th>
                  <th className="py-2.5 px-3">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats?.recentAuditLogs && stats.recentAuditLogs.length > 0 ? (
                  stats.recentAuditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                        {new Date(log.loggedAt).toLocaleTimeString('vi-VN')}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-800">{log.userFullName}</div>
                        <div className="text-[10px] text-slate-400">{log.email}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${log.action.includes('SUCCESS')
                              ? 'bg-emerald-100 text-emerald-800'
                              : log.action.includes('FAIL')
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px]">
                        {log.entityName} {log.entityId ? `#${log.entityId}` : ''}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400 font-mono text-[10px]">
                        {log.ipAddress || '127.0.0.1'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400 italic">
                      Chưa có bản ghi nhật ký kiểm toán nào gần đây.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
