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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
        <div className="flex items-start gap-3.5">
          <span className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center font-bold shrink-0">
            <FileText className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Nhật Ký Hoạt Động Hệ Thống
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Truy vết lịch sử đăng nhập, phân quyền và mọi thay đổi dữ liệu trên toàn hệ thống.
            </p>
          </div>
        </div>

        <button
          onClick={loadData}
          className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer self-start sm:self-auto shrink-0"
          title="Làm mới lịch sử"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* 2. Thanh Tìm Kiếm & Bộ Lọc */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Tìm người dùng, email, hành động..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50/80 focus:bg-white border border-slate-200 text-sm focus:ring-2 focus:ring-emerald-500/15 focus:border-emerald-500 outline-none"
            />
          </div>

          <div>
            <select
              value={selectedEntity}
              onChange={(e) => {
                setSelectedEntity(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50/80 border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="ALL">Tất cả phân vùng</option>
              <option value="Users">Tài khoản (Users)</option>
              <option value="Recipes">Kho Món Ăn (Recipes)</option>
              <option value="Ingredients">Nguyên Liệu (Ingredients)</option>
              <option value="Allergens">Nhãn Dị Ứng (Allergens)</option>
              <option value="Allergen_Substitutions">Quy Tắc Đổi Món</option>
              <option value="Store_Prices">Đơn Giá Siêu Thị</option>
              <option value="System_Notifications">Thông Báo Hệ Thống</option>
              <option value="System_Configs">Tham Số Hệ Thống</option>
              <option value="Budget_Transactions">Giao Dịch Chi Tiêu</option>
            </select>
          </div>

          <div>
            <select
              value={selectedAction}
              onChange={(e) => {
                setSelectedAction(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50/80 border border-slate-200 text-sm font-semibold text-slate-700 outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="ALL">Tất cả thao tác</option>
              <option value="LOGIN_SUCCESS">Đăng nhập thành công</option>
              <option value="LOGIN_FAILED">Đăng nhập thất bại</option>
              <option value="CREATE">Tạo mới dữ liệu</option>
              <option value="UPDATE">Chỉnh sửa dữ liệu</option>
              <option value="UPDATE_PRICE">Cập nhật giá</option>
              <option value="DELETE">Xóa dữ liệu</option>
              <option value="USER_STATUS_CHANGE">Khóa / Mở tài khoản</option>
              <option value="RESET_PASSWORD">Cấp lại mật khẩu</option>
            </select>
          </div>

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
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50/80 border border-slate-200 text-sm text-slate-700 outline-none focus:border-emerald-500"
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50/80 border border-slate-200 text-sm text-slate-700 outline-none focus:border-emerald-500"
            />
          </label>
        </div>
        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <span>Lọc theo ngày áp dụng múi giờ Việt Nam (UTC+7).</span>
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
              className="font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      </div>

      {/* 3. Bảng Dữ Liệu Audit Logs */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-500 uppercase font-bold text-[11px] tracking-wider">
                <th className="py-3.5 px-4">Mã &amp; Thời Gian</th>
                <th className="py-3.5 px-3">Người Thao Tác</th>
                <th className="py-3.5 px-3">Thao Tác</th>
                <th className="py-3.5 px-3">Phân Vùng</th>
                <th className="py-3.5 px-4">Nội Dung Biến Động</th>
                <th className="py-3.5 px-3">Địa Chỉ IP</th>
                <th className="py-3.5 px-4 text-center">Chi Tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-slate-400 text-sm">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />
                    Đang tải lịch sử nhật ký...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-slate-400 text-sm">
                    Không tìm thấy bản ghi nhật ký nào phù hợp.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.LogId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-800">#{log.LogId}</div>
                      <div className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        {formatAuditDate(log.LoggedAt)}
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="font-bold text-slate-800">{log.UserFullName}</div>
                      <div className="text-xs text-slate-400 font-mono">{log.UserEmail}</div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-md text-xs font-bold border ${getActionBadgeColor(
                          log.Action
                        )}`}
                      >
                        {log.Action}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap font-mono text-xs">
                      <span className="font-bold text-slate-700">{log.EntityName}</span>
                      {log.EntityId && (
                        <span className="text-slate-400 ml-1">#{log.EntityId}</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 max-w-xs truncate text-xs text-slate-600">
                      {log.NewValues || log.OldValues || '—'}
                    </td>

                    <td className="py-3.5 px-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {log.IpAddress || '127.0.0.1'}
                    </td>

                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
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
        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-slate-500">
          <div>
            Hiển thị <strong className="text-slate-800">{logs.length}</strong> / <strong className="text-slate-800">{totalCount}</strong> bản ghi nhật ký
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Trước
            </button>
            <span className="px-2 font-bold text-slate-700">
              Trang {currentPage} / {totalPages || 1}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Sau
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
