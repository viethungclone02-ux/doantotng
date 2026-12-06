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
      {/* 1. HEADER BANNER QUẢN TRỊ TỔNG QUAN */}
      <div className="no-dark-invert relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0F172A] via-slate-900 to-emerald-950 text-white p-6 sm:p-8 shadow-lg border border-slate-800">
        <div className="absolute -top-20 -right-20 w-80 h-80 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Trung tâm Quản trị Hệ thống
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                  isDbOnline
                    ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                    : 'bg-rose-500/20 border-rose-400/40 text-rose-300'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isDbOnline ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                {isLoading ? 'Đang kiểm tra kết nối...' : isDbOnline ? 'Cơ sở dữ liệu trực tuyến' : 'Mất kết nối dữ liệu'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Xin chào, {currentUser?.fullName || 'Quản Trị Viên'}
            </h1>

            <p className="text-sm text-slate-300 leading-relaxed">
              Theo dõi toàn bộ chỉ số vận hành, danh mục món ăn, đơn giá thị trường và nhật ký hoạt động của hệ thống theo thời gian thực.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-semibold transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Đang làm mới...' : 'Làm mới số liệu'}</span>
            </button>

            <button
              onClick={onSwitchToUserView}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-all cursor-pointer shadow-md shadow-emerald-950/40"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Mở trang Người dùng</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. CỤM 4 THẺ KPI TỔNG QUAN ĐỒNG BỘ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => onNavigateTab?.('admin-users')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Tài Khoản Người Dùng</span>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3.5">
            <div className="text-3xl font-black text-slate-900">
              {isLoading ? '...' : stats?.users.total || 0}
            </div>
            <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-500 font-medium">
              <span className="font-semibold text-emerald-700">
                {stats?.users.active || 0} Hoạt động
              </span>
              <span className="text-slate-300">•</span>
              <span>{stats?.users.admins || 1} Quản trị</span>
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigateTab?.('admin-recipes')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Kho Món Ăn</span>
            <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center group-hover:scale-105 transition-transform">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3.5">
            <div className="text-3xl font-black text-slate-900">
              {isLoading ? '...' : stats?.recipes.total || 0}
            </div>
            <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-500 font-medium">
              <span className="inline-flex items-center gap-1 text-slate-700 font-semibold">
                <Dumbbell className="w-3.5 h-3.5 text-teal-600" /> {stats?.recipes.gym || 0} Gym
              </span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <Leaf className="w-3.5 h-3.5" /> {stats?.recipes.vegetarian || 0} Chay
              </span>
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigateTab?.('admin-ingredients')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Nguyên Liệu Chuẩn</span>
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Carrot className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3.5">
            <div className="text-3xl font-black text-slate-900">
              {isLoading ? '...' : stats?.ingredients.total || 0}
            </div>
            <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-500 font-medium">
              <span>{stats?.ingredients.categories || 6} Nhóm</span>
              <span className="text-slate-300">•</span>
              <span className="text-amber-700 font-semibold">
                {stats?.stores.totalPrices || 0} Đơn giá chợ
              </span>
            </div>
          </div>
        </div>

        <div
          onClick={() => onNavigateTab?.('admin-pricing')}
          className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Tổng Chi Tiêu Ghi Nhận</span>
            <div className="w-11 h-11 rounded-xl bg-sky-50 text-sky-600 border border-sky-100 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3.5">
            <div className="text-2xl sm:text-3xl font-black text-slate-900 truncate">
              {isLoading ? '...' : formatVND(stats?.finances.totalSpentVND || 0)}
            </div>
            <div className="flex items-center gap-1.5 mt-1.5 text-xs text-slate-500 font-medium">
              <span className="font-semibold text-sky-700">
                {stats?.finances.totalTransactions || 0} giao dịch
              </span>
              <span>toàn hệ thống</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. TRẠNG THÁI VẬN HÀNH & NHẬT KÝ GẦN NHẤT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cột trái (4 cột): Tình trạng máy chủ */}
        <div className="lg:col-span-4 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Server className="w-4 h-4 text-emerald-600" />
              Trạng Thái Hạ Tầng
            </h2>
            <span className="text-xs font-mono text-slate-400">
              {sysStatus?.server.timestamp ? new Date(sysStatus.server.timestamp).toLocaleTimeString('vi-VN') : '--:--'}
            </span>
          </div>

          <div className="space-y-3">
            <div className={`p-4 rounded-xl border space-y-2 ${isDbOnline ? 'bg-slate-50/70 border-slate-200/80' : 'bg-rose-50/70 border-rose-200'}`}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Database className={`w-4 h-4 ${isDbOnline ? 'text-emerald-600' : 'text-rose-600'}`} />
                  Cơ sở dữ liệu SQL
                </span>
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${isDbOnline ? 'text-emerald-700 bg-emerald-100' : 'text-rose-700 bg-rose-100'}`}>
                  {isLoading ? 'ĐANG TẢI' : sysStatus?.database.status || 'OFFLINE'}
                </span>
              </div>
              <div className="text-xs text-slate-500 space-y-1">
                <p>Tên DB: <span className="font-mono text-slate-800 font-semibold">{sysStatus?.database.databaseName || 'Chưa kết nối'}</span></p>
                <p>Quy mô: <span className="font-semibold text-slate-700">{sysStatus?.database.tableCount ?? 0} bảng • {sysStatus?.database.storedProcedureCount ?? 0} thủ tục</span></p>
              </div>
            </div>

            <div className={`p-4 rounded-xl border space-y-2 ${isServerOnline ? 'bg-slate-50/70 border-slate-200/80' : 'bg-rose-50/70 border-rose-200'}`}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Server className={`w-4 h-4 ${isServerOnline ? 'text-emerald-600' : 'text-rose-600'}`} />
                  Máy chủ API Backend
                </span>
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${isServerOnline ? 'text-emerald-700 bg-emerald-100' : 'text-rose-700 bg-rose-100'}`}>
                  {isLoading ? 'ĐANG TẢI' : sysStatus?.server.status || 'OFFLINE'}
                </span>
              </div>
              <div className="text-xs text-slate-500 space-y-1">
                <p>Môi trường: <span className="font-mono text-slate-800 font-semibold">{sysStatus?.server.runtime || 'N/A'}</span></p>
                <p>Thời gian hoạt động: <span className="font-semibold text-slate-700">{isServerOnline ? `${Math.floor((sysStatus?.server.uptimeSeconds || 0) / 60)} phút` : 'Ngưng kết nối'}</span></p>
                <p>Bộ nhớ (RSS / Heap): <span className="font-semibold text-slate-700">{sysStatus?.server.memoryRssMB ?? 0} MB / {sysStatus?.server.memoryHeapUsedMB ?? 0} MB</span></p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-600" />
                  Cơ chế Bảo mật
                </span>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                  {sysStatus?.security.rbacEnabled ? 'ĐANG BẬT' : 'TẮT'}
                </span>
              </div>
              <div className="text-xs text-slate-500 space-y-1">
                <p>Xác thực Token: <span className="font-mono text-slate-800 font-semibold">{sysStatus?.security.jwtAlgorithm || 'HS256'}</span></p>
                <p>Băm mật khẩu: <span className="font-mono text-slate-800 font-semibold">PBKDF2 SHA-256</span></p>
              </div>
            </div>
          </div>
        </div>

        {/* Cột phải (8 cột): Nhật ký hoạt động gần nhất */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden flex flex-col">
          <div className="p-6 pb-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600" />
              Hoạt Động Hệ Thống Gần Nhất
            </h2>
            <button
              onClick={() => onNavigateTab?.('admin-audit')}
              className="text-xs sm:text-sm font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>Xem tất cả</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-500 text-[11px] uppercase font-bold tracking-wider">
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4">Tài khoản</th>
                  <th className="py-3 px-4">Thao tác</th>
                  <th className="py-3 px-4">Phân vùng</th>
                  <th className="py-3 px-4">Địa chỉ IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats?.recentAuditLogs && stats.recentAuditLogs.length > 0 ? (
                  stats.recentAuditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 text-slate-500 font-mono text-xs whitespace-nowrap">
                        {new Date(log.loggedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800 text-xs sm:text-sm">{log.userFullName}</div>
                        <div className="text-xs text-slate-400">{log.email}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                            log.action.includes('CREATE') || log.action.includes('SUCCESS') || log.action.includes('APPROVE')
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : log.action.includes('DELETE') || log.action.includes('LOCK') || log.action.includes('FAIL')
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-mono text-xs">
                        {log.entityName} {log.entityId ? `#${log.entityId}` : ''}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 font-mono text-xs">
                        {log.ipAddress || '127.0.0.1'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400 text-sm">
                      Chưa có hoạt động nào được ghi nhận.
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
