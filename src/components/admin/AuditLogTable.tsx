import React, { useState, useEffect, useRef } from 'react';
import {
  adminService,
  AuditLogItem,
} from '../../services/adminService';
import {
  FileText,
  Search,
  RefreshCw,
  Eye,
  ShieldAlert,
  ShieldCheck,
  Clock,
  ArrowUpDown,
  Filter,
  CheckCircle2,
  X,
  Database,
  User,
  AlertCircle
} from 'lucide-react';

export const AuditLogTable: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // 4 Tiêu chí chuẩn
  const [search, setSearch] = useState('');
  const [selectedEntity, setSelectedEntity] = useState('ALL');
  const [selectedAction, setSelectedAction] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);

  // Modal Chi Tiết Log
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const loadData = async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    try {
      const res = await adminService.getAuditLogs({
        search: search.trim() || undefined,
        entityName: selectedEntity !== 'ALL' ? selectedEntity : undefined,
        action: selectedAction !== 'ALL' ? selectedAction : undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page: currentPage,
        pageSize,
      });

      if (requestId !== requestIdRef.current) return;
      setLogs(res.data || []);
      setTotalCount(res.pagination?.totalCount || 0);
      setTotalPages(Math.max(1, res.pagination?.totalPages || 1));
    } catch (err) {
      if (requestId === requestIdRef.current) console.error(err);
    } finally {
      if (requestId === requestIdRef.current) setIsLoading(false);
    }
  };

  useEffect(() => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      loadData();
    }, search.trim() ? 350 : 0);
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, [search, selectedEntity, selectedAction, fromDate, toDate, currentPage, pageSize]);

  const formatAuditDate = (value?: string) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Không xác định';
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      dateStyle: 'short',
      timeStyle: 'medium',
    }).format(date);
  };

  const getActionBadgeColor = (action: string) => {
    if (action.includes('SUCCESS') || action.includes('CREATE')) {
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    }
    if (action.includes('DELETE') || action.includes('FAIL')) {
      return 'bg-rose-100 text-rose-800 border-rose-200';
    }
    if (action.includes('UPDATE') || action.includes('CHANGE')) {
      return 'bg-sky-100 text-sky-800 border-sky-200';
    }
    if (action.includes('PASSWORD')) {
      return 'bg-amber-100 text-amber-800 border-amber-200';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* 1. Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold">
              <FileText className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-lg font-black text-slate-900 tracking-tight">
                Nhật Ký Kiểm Toán Hệ Thống (Audit Logs)
              </h1>
              <p className="text-xs text-slate-500">
                Ghi nhận và truy vết 100% các thao tác thay đổi dữ liệu, đăng nhập và bảo mật trong MS SQL Server 2019.
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={loadData}
          className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors cursor-pointer self-start sm:self-auto"
          title="Làm mới lịch sử"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* 2. Thanh Tìm Kiếm & Bộ Lọc 4 Tiêu Chí */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Tìm kiếm */}
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Tìm theo người dùng, email hoặc hành động..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-hidden"
            />
          </div>

          {/* Lọc theo Bảng / Thực thể */}
          <div>
            <select
              value={selectedEntity}
              onChange={(e) => {
                setSelectedEntity(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 outline-hidden"
            >
              <option value="ALL">Tất cả bảng thực thể</option>
              <option value="Users">👤 Users (Tài khoản & Xác thực)</option>
              <option value="Recipes">🍳 Recipes (Kho Món Ăn)</option>
              <option value="Ingredients">🥕 Ingredients (Nguyên Liệu)</option>
              <option value="Allergens">⚠️ Allergens (Nhãn Dị Ứng)</option>
              <option value="Allergen_Substitutions">🔄 Allergen_Substitutions (Quy Tắc Đổi Món)</option>
              <option value="Store_Prices">🏪 Store_Prices (Đơn Giá Siêu Thị)</option>
              <option value="System_Notifications">🔔 System_Notifications (Thông Báo)</option>
              <option value="System_Configs">⚙️ System_Configs (Tham Số Hệ Thống)</option>
              <option value="Budget_Transactions">💰 Budget_Transactions (Chi Tiêu)</option>
            </select>
          </div>

          {/* Lọc theo Loại Hành động */}
          <div>
            <select
              value={selectedAction}
              onChange={(e) => {
                setSelectedAction(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 outline-hidden"
            >
              <option value="ALL">Tất cả loại hành vi</option>
              <option value="LOGIN_SUCCESS">🟢 LOGIN_SUCCESS (Đăng nhập thành công)</option>
              <option value="LOGIN_FAILED">🔴 LOGIN_FAILED (Đăng nhập thất bại)</option>
              <option value="CREATE">✨ CREATE (Tạo mới dữ liệu)</option>
              <option value="UPDATE">✏️ UPDATE (Chỉnh sửa dữ liệu)</option>
              <option value="UPDATE_PRICE">💵 UPDATE_PRICE (Cập nhật giá)</option>
              <option value="DELETE">🗑️ DELETE (Xóa dữ liệu)</option>
              <option value="USER_STATUS_CHANGE">🔒 USER_STATUS_CHANGE (Khóa/Mở)</option>
              <option value="RESET_PASSWORD">🔑 RESET_PASSWORD (Đặt lại mật khẩu)</option>
            </select>
          </div>

          {/* Lọc theo thời gian */}
          <label>
            <span className="sr-only">Từ ngày</span>
            <input
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={(e) => {
                setFromDate(e.target.value);
                setCurrentPage(1);
              }}
              title="Từ ngày (giờ Việt Nam)"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 outline-hidden"
            />
          </label>
          <label>
            <span className="sr-only">Đến ngày</span>
            <input
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={(e) => {
                setToDate(e.target.value);
                setCurrentPage(1);
              }}
              title="Đến ngày (giờ Việt Nam)"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 outline-hidden"
            />
          </label>
        </div>
        <div className="flex items-center justify-between gap-3 text-[11px] text-slate-500">
          <span>Lọc theo ngày sử dụng múi giờ Việt Nam (UTC+7).</span>
          {(search || selectedEntity !== 'ALL' || selectedAction !== 'ALL' || fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedEntity('ALL');
                setSelectedAction('ALL');
                setFromDate('');
                setToDate('');
                setCurrentPage(1);
              }}
              className="font-bold text-emerald-700 hover:text-emerald-900"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      </div>

      {/* 3. Bảng Dữ Liệu Audit Logs */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px] tracking-wider">
                <th className="py-3 px-4">Mã & Thời Gian</th>
                <th className="py-3 px-3">Người Thao Tác</th>
                <th className="py-3 px-3">Loại Hành Vi</th>
                <th className="py-3 px-3">Bảng Thực Thể</th>
                <th className="py-3 px-4">Tóm Tắt Biến Động</th>
                <th className="py-3 px-3">Địa Chỉ IP</th>
                <th className="py-3 px-3 text-center">Chi Tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
                    Đang nạp lịch sử nhật ký kiểm toán...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 italic">
                    Không tìm thấy bản ghi nhật ký nào thỏa mãn.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.LogId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-800">#{log.LogId}</div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatAuditDate(log.LoggedAt)}
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-800">{log.UserFullName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{log.UserEmail}</div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getActionBadgeColor(
                          log.Action
                        )}`}
                      >
                        {log.Action}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap font-mono">
                      <span className="font-bold text-slate-700">{log.EntityName}</span>
                      {log.EntityId && (
                        <span className="text-slate-400 text-[10px] ml-1">#{log.EntityId}</span>
                      )}
                    </td>

                    <td className="py-3 px-4 max-w-xs truncate text-[11px] text-slate-600">
                      {log.NewValues || log.OldValues || '—'}
                    </td>

                    <td className="py-3 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {log.IpAddress || '127.0.0.1'}
                    </td>

                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer"
                        title="Xem chi tiết log"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 4. Phân Trang Chuẩn */}
        <div className="p-4 border-t border-slate-200/80 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            Hiển thị <strong>{logs.length}</strong> / <strong>{totalCount}</strong> bản ghi nhật ký
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              ← Trước
            </button>
            <span className="px-3 py-1 font-bold text-slate-700">
              Trang {currentPage} / {totalPages || 1}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Sau →
            </button>
          </div>
        </div>
      </div>

      {/* MODAL CHI TIẾT NHẬT KÝ KIỂM TOÁN */}
      {selectedLog && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                Chi Tiết Nhật Ký Kiểm Toán #{selectedLog.LogId}
              </h3>
              <button
                onClick={() => setSelectedLog(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <p>• Thời gian: <strong>{formatAuditDate(selectedLog.LoggedAt)}</strong></p>
                <p>• Người thao tác: <strong>{selectedLog.UserFullName}</strong> ({selectedLog.UserEmail})</p>
                <p>• Hành vi: <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${getActionBadgeColor(selectedLog.Action)}`}>{selectedLog.Action}</span></p>
                <p>• Thực thể: <strong>{selectedLog.EntityName}</strong> {selectedLog.EntityId ? `(#${selectedLog.EntityId})` : ''}</p>
                <p>• Địa chỉ IP: <code className="font-mono text-slate-700">{selectedLog.IpAddress || '127.0.0.1'}</code></p>
              </div>

              {selectedLog.OldValues && (
                <div className="space-y-1">
                  <span className="font-bold text-slate-700">Dữ liệu trước thay đổi (OldValues):</span>
                  <div className="p-2.5 rounded-xl bg-slate-100 font-mono text-[11px] text-slate-600 overflow-x-auto max-h-32">
                    {selectedLog.OldValues}
                  </div>
                </div>
              )}

              {selectedLog.NewValues && (
                <div className="space-y-1">
                  <span className="font-bold text-emerald-700">Dữ liệu mới / Mô tả hành động (NewValues):</span>
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100 font-mono text-[11px] text-emerald-900 overflow-x-auto max-h-32">
                    {selectedLog.NewValues}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setSelectedLog(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
