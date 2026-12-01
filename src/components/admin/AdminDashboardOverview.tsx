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

  const isDbOnline = sysStatus?.database.connected === true && sysStatus?.database.status === 'ONLINE';
  const isServerOnline = sysStatus?.server.status === 'ONLINE';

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
                Trung Tâm Điều Hành Hệ Thống (RBAC)
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                  isDbOnline
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isDbOnline ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'}`}></span>
                {isLoading ? 'Đang kiểm tra SQL...' : isDbOnline ? 'MS SQL Server 2019 Online' : 'MS SQL Server Offline'}
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-white">
              Bảng Điều Khiển Quản Trị SmartMeal VN
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Xin chào, <span className="font-bold text-emerald-400">{currentUser?.fullName || 'Quản Trị Viên'}</span>! Toàn bộ số liệu dưới đây được truy vấn trực tiếp từ MS SQL Server 2019 theo thời gian thực. Mọi thay đổi của bạn sẽ đồng bộ tức thì sang giao diện người dùng.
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

      {/* 3. TRẠNG THÁI CƠ SỞ HẠ TẦNG THỰC TẾ & AUDIT LOGS GẦN NHẤT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cột trái (1 phần): Tình trạng Hệ Thống Server & SQL (Live Online/Offline) */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Server className="w-4 h-4 text-emerald-600" />
              Trạng Thái Hạ Tầng Kỹ Thuật
            </h2>
            <span className="text-[10px] font-mono text-slate-400">
              {sysStatus?.server.timestamp ? new Date(sysStatus.server.timestamp).toLocaleTimeString('vi-VN') : '--:--'}
            </span>
          </div>

          <div className="space-y-3">
            {/* Database */}
            <div className={`p-3.5 rounded-2xl border space-y-2 ${isDbOnline ? 'bg-slate-50 border-slate-200/80' : 'bg-rose-50/70 border-rose-300'}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Database className={`w-3.5 h-3.5 ${isDbOnline ? 'text-emerald-600' : 'text-rose-600'}`} />
                  MS SQL Server 2019
                </span>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${isDbOnline ? 'text-emerald-700 bg-emerald-100' : 'text-rose-700 bg-rose-100'}`}>
                  {isLoading ? 'ĐANG KIỂM TRA' : sysStatus?.database.status || 'OFFLINE'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 space-y-0.5">
                <p>• Database: <span className="font-mono text-slate-700 font-bold">{sysStatus?.database.databaseName || 'Chưa kết nối'}</span></p>
                <p>• Bảng dữ liệu: <span className="font-bold text-slate-700">{sysStatus?.database.tableCount ?? 0} bảng</span></p>
                <p>• Stored Procedures: <span className="font-bold text-slate-700">{sysStatus?.database.storedProcedureCount ?? 0} thủ tục</span></p>
              </div>
            </div>

            {/* Backend NestJS */}
            <div className={`p-3.5 rounded-2xl border space-y-2 ${isServerOnline ? 'bg-slate-50 border-slate-200/80' : 'bg-rose-50/70 border-rose-300'}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Server className={`w-3.5 h-3.5 ${isServerOnline ? 'text-indigo-600' : 'text-rose-600'}`} />
                  Backend NestJS v10
                </span>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${isServerOnline ? 'text-emerald-700 bg-emerald-100' : 'text-rose-700 bg-rose-100'}`}>
                  {isLoading ? 'ĐANG KIỂM TRA' : sysStatus?.server.status || 'OFFLINE'}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 space-y-0.5">
                <p>• Runtime: <span className="font-mono text-slate-700 font-bold">{sysStatus?.server.runtime || 'N/A'}</span></p>
                <p>• Thời gian chạy (Uptime): <span className="font-bold text-slate-700">{isServerOnline ? `${Math.floor((sysStatus?.server.uptimeSeconds || 0) / 60)} phút` : '0 phút (Ngưng kết nối)'}</span></p>
                <p>• RAM thực tế (RSS / Heap): <span className="font-bold text-slate-700">{sysStatus?.server.memoryRssMB ?? 0} MB / {sysStatus?.server.memoryHeapUsedMB ?? 0} MB</span></p>
              </div>
            </div>

            {/* Bảo mật RBAC */}
            <div className="p-3.5 rounded-2xl bg-rose-50/50 border border-rose-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-rose-600" />
                  Bảo Mật & Phân Quyền RBAC
                </span>
                <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                  {sysStatus?.security.rbacEnabled ? 'KÍCH HOẠT' : 'TẮT'}
                </span>
              </div>
              <div className="text-[11px] text-slate-600 space-y-0.5">
                <p>• Thuật toán JWT: <span className="font-mono font-bold">{sysStatus?.security.jwtAlgorithm || 'HS256'}</span></p>
                <p>• Chặn truy cập trái phép: <span className="font-mono font-bold text-rose-700">RolesGuard (@Roles)</span></p>
                <p>• Mã hóa mật khẩu: <span className="font-mono font-bold">PBKDF2 SHA-256</span></p>
              </div>
            </div>
          </div>
        </div>

        {/* Cột phải (2 phần): Lịch sử Thao Tác Hệ Thống Gần Nhất (Audit Trail thật từ SQL) */}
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
              <span>Xem toàn bộ nhật ký</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                  <th className="py-2.5 px-3">Thời gian</th>
                  <th className="py-2.5 px-3">Người thực hiện</th>
                  <th className="py-2.5 px-3">Hành vi</th>
                  <th className="py-2.5 px-3">Bảng / Đối tượng</th>
                  <th className="py-2.5 px-3">Địa chỉ IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats?.recentAuditLogs && stats.recentAuditLogs.length > 0 ? (
                  stats.recentAuditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                        {new Date(log.loggedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-800">{log.userFullName}</div>
                        <div className="text-[10px] text-slate-400">{log.email}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                            log.action.includes('CREATE') || log.action.includes('SUCCESS') || log.action.includes('APPROVE')
                              ? 'bg-emerald-100 text-emerald-800'
                              : log.action.includes('DELETE') || log.action.includes('LOCK') || log.action.includes('FAIL')
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-indigo-100 text-indigo-800'
                          }`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px]">
                        {log.entityName} {log.entityId ? `#${log.entityId}` : ''}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px]">
                        {log.ipAddress || '127.0.0.1'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 italic">
                      Chưa có bản ghi nhật ký kiểm toán nào trong SQL Server.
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
