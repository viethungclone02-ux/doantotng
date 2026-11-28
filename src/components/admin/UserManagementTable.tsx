import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  adminService,
  AdminUserItem,
} from '../../services/adminService';
import {
  Users,
  Search,
  RefreshCw,
  Lock,
  Unlock,
  KeyRound,
  Eye,
  ShieldCheck,
  CheckCircle2,
  X,
  AlertTriangle,
  UserX,
  Shield,
  Clock,
  Phone,
  Mail,
  Calendar,
  Sparkles,
  Plus,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Copy,
  Check,
  Flame,
  Dumbbell,
  HeartPulse,
  DollarSign,
  AlertCircle,
  Apple,
  Filter
} from 'lucide-react';

export const UserManagementTable: React.FC = () => {
  const { currentUser, formatVND } = useApp();
  const currentAdminId = currentUser?.userId || (currentUser as any)?.id;

  // Dữ liệu người dùng & Loading
  const [users, setUsers] = useState<AdminUserItem[]>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_admin_users_cache');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [];
  });
  const [isLoading, setIsLoading] = useState(true);

  // 4 Tiêu chí điều khiển chuẩn: Tìm kiếm, Lọc, Sắp xếp, Phân trang
  const [search, setSearch] = useState('');
  const [selectedRole, setSelectedRole] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [sortBy, setSortBy] = useState<'UserId' | 'FullName' | 'Email' | 'Role' | 'Status' | 'CreatedAt'>('UserId');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Modal 1: Xem chi tiết tài khoản & Hồ sơ dinh dưỡng Read-only
  const [viewingUser, setViewingUser] = useState<AdminUserItem | null>(null);

  // Modal 2: Xác nhận Khóa/Mở khóa & Nâng/Hạ quyền (Kèm nhập Lý do)
  const [actionModal, setActionModal] = useState<{
    user: AdminUserItem;
    action: 'lock' | 'unlock' | 'make-admin' | 'make-user';
    reason: string;
  } | null>(null);

  // Modal 3: Đổi / Cấp lại mật khẩu (Có sinh ngẫu nhiên + Copy + Lý do)
  const [passwordModal, setPasswordModal] = useState<{
    user: AdminUserItem;
    newPassword: string;
    reason: string;
    copied: boolean;
  } | null>(null);

  // Modal 4: Tạo tài khoản mới (+ Tạo tài khoản mới)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    role: 'User' as 'User' | 'Admin',
    copied: false,
  });

  const [isProcessing, setIsProcessing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Hàm sinh mật khẩu ngẫu nhiên an toàn
  const generateRandomPassword = () => {
    const uppercase = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lowercase = 'abcdefghijkmnpqrstuvwxyz';
    const numbers = '23456789';
    const specials = '@#$%';
    const all = uppercase + lowercase + numbers + specials;
    let pwd = '';
    pwd += uppercase[Math.floor(Math.random() * uppercase.length)];
    pwd += lowercase[Math.floor(Math.random() * lowercase.length)];
    pwd += numbers[Math.floor(Math.random() * numbers.length)];
    pwd += specials[Math.floor(Math.random() * specials.length)];
    for (let i = 4; i < 10; i++) {
      pwd += all[Math.floor(Math.random() * all.length)];
    }
    return pwd;
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Tải dữ liệu người dùng từ Backend API
  const loadData = async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getUsers({
        search: search.trim() || undefined,
        role: selectedRole !== 'ALL' ? selectedRole : undefined,
        status: selectedStatus !== 'ALL' ? selectedStatus : undefined,
        sortBy,
        sortOrder,
        page: currentPage,
        pageSize,
      });

      if (res.data && res.data.length > 0) {
        setUsers(res.data);
        try {
          localStorage.setItem('smartmeal_admin_users_cache', JSON.stringify(res.data));
        } catch {}
      } else {
        try {
          const cached = localStorage.getItem('smartmeal_admin_users_cache');
          if (cached) setUsers(JSON.parse(cached));
          else setUsers([]);
        } catch {
          setUsers([]);
        }
      }
      setTotalCount(res.pagination?.totalCount || res.data?.length || 0);
      setTotalPages(res.pagination?.totalPages || 1);
    } catch (err) {
      console.error('Lỗi khi nạp danh sách người dùng:', err);
      try {
        const cached = localStorage.getItem('smartmeal_admin_users_cache');
        if (cached) setUsers(JSON.parse(cached));
      } catch {}
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, selectedRole, selectedStatus, sortBy, sortOrder, currentPage, pageSize]);

  // Xử lý đổi cột sắp xếp
  const handleSortChange = (column: 'UserId' | 'FullName' | 'Email' | 'Role' | 'Status' | 'CreatedAt') => {
    if (sortBy === column) {
      setSortOrder((prev) => (prev === 'ASC' ? 'DESC' : 'ASC'));
    } else {
      setSortBy(column);
      setSortOrder('ASC');
    }
    setCurrentPage(1);
  };

  // Tính toán các chỉ số KPI nhanh
  const stats = useMemo(() => {
    const active = users.filter((u) => u.Status === 'Active').length;
    const locked = users.filter((u) => u.Status === 'Locked').length;
    const admins = users.filter((u) => u.Role === 'Admin').length;
    return { active, locked, admins };
  }, [users]);

  // Thực thi thao tác Khóa / Mở khóa / Phân quyền
  const handleExecuteAction = async () => {
    if (!actionModal) return;
    const { user, action, reason } = actionModal;

    // Chặn an toàn tầng frontend: Chống tự khóa hoặc tự hạ quyền
    if (user.UserId === currentAdminId && (action === 'lock' || action === 'make-user')) {
      alert('Bảo mật hệ thống: Bạn không thể tự khóa tài khoản hoặc tự hạ quyền của chính mình!');
      return;
    }

    setIsProcessing(true);
    try {
      if (action === 'lock') {
        const res = await adminService.updateUserStatus(user.UserId, 'Locked', reason.trim() || 'Quản trị viên khóa tài khoản');
        showToast(`🔒 ${res.message || `Đã khóa tài khoản [${user.Email}]`}`);
      } else if (action === 'unlock') {
        const res = await adminService.updateUserStatus(user.UserId, 'Active', reason.trim() || 'Quản trị viên mở khóa tài khoản');
        showToast(`✅ ${res.message || `Đã kích hoạt tài khoản [${user.Email}]`}`);
      } else if (action === 'make-admin') {
        const res = await adminService.updateUserRole(user.UserId, 'Admin', reason.trim() || 'Nâng cấp quyền Quản Trị Viên');
        showToast(`🛡️ ${res.message || `Đã nâng quyền Quản Trị Viên cho [${user.Email}]`}`);
      } else if (action === 'make-user') {
        const res = await adminService.updateUserRole(user.UserId, 'User', reason.trim() || 'Chuyển về Người Dùng tiêu chuẩn');
        showToast(`👤 ${res.message || `Đã chuyển [${user.Email}] về quyền User`}`);
      }

      setActionModal(null);
      if (viewingUser && viewingUser.UserId === user.UserId) {
        setViewingUser(null);
      }
      loadData();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi thực hiện thao tác quản trị.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Thực thi Đặt lại mật khẩu
  const handleExecuteResetPassword = async () => {
    if (!passwordModal) return;
    const { user, newPassword, reason } = passwordModal;

    if (!newPassword || newPassword.trim().length < 6) {
      alert('Mật khẩu mới phải có ít nhất 6 ký tự!');
      return;
    }

    setIsProcessing(true);
    try {
      const res = await adminService.resetUserPassword(
        user.UserId,
        newPassword.trim(),
        reason.trim() || 'Quản trị viên cấp lại mật khẩu tạm thời'
      );
      showToast(`🔑 Đã cấp lại mật khẩu thành công cho [${user.Email}]!`);
      setPasswordModal(null);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi đặt lại mật khẩu.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Thực thi Tạo tài khoản mới
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.email.trim() || !createForm.fullName.trim()) {
      alert('Vui lòng điền đầy đủ Họ tên và Email!');
      return;
    }

    setIsProcessing(true);
    try {
      const res = await adminService.createUser({
        fullName: createForm.fullName.trim(),
        email: createForm.email.trim(),
        phoneNumber: createForm.phoneNumber.trim() || undefined,
        password: createForm.password.trim() || undefined,
        role: createForm.role,
      });

      showToast(`✨ Tạo tài khoản [${createForm.email}] thành công!`);
      setIsCreateModalOpen(false);
      setCreateForm({
        fullName: '',
        email: '',
        phoneNumber: '',
        password: '',
        role: 'User',
        copied: false,
      });
      loadData();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi tạo tài khoản người dùng');
    } finally {
      setIsProcessing(false);
    }
  };

  // Helper tính chỉ số BMI
  const calculateBMI = (heightCm?: number, weightKg?: number) => {
    if (!heightCm || !weightKg || heightCm <= 0) return null;
    const heightM = heightCm / 100;
    const bmi = weightKg / (heightM * heightM);
    return bmi.toFixed(1);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Toast thông báo nổi */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-slate-900 text-white shadow-2xl flex items-center gap-2.5 animate-in slide-in-from-bottom duration-200 text-xs font-bold border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Header Toolbar với Nút Tạo Tài Khoản Mới */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center font-bold shadow-md shadow-purple-500/20">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              Quản Trị Người Dùng & Phân Quyền
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                RBAC Access Control
              </span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Phân quyền vai trò, quản lý tài khoản, cấp lại mật khẩu và bảo vệ an toàn hệ thống có Audit Log.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {/* Nút Tạo tài khoản mới */}
          <button
            onClick={() => {
              const autoPwd = generateRandomPassword();
              setCreateForm({
                fullName: '',
                email: '',
                phoneNumber: '',
                password: autoPwd,
                role: 'User',
                copied: false,
              });
              setIsCreateModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-bold shadow-md shadow-purple-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tạo tài khoản mới</span>
          </button>

          {/* Nút Nạp lại */}
          <button
            onClick={loadData}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-all cursor-pointer disabled:opacity-50"
            title="Làm mới danh sách người dùng"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-purple-600' : ''}`} />
            <span>{isLoading ? 'Đang nạp...' : 'Nạp lại'}</span>
          </button>
        </div>
      </div>

      {/* 2. Thẻ Tóm Tắt KPIs Nhanh */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5 uppercase tracking-wider">
            <Users className="w-3.5 h-3.5 text-purple-600" />
            Tổng tài khoản
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">{totalCount}</div>
          <div className="text-[10px] text-slate-400">Đã đăng ký trong hệ thống</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1.5 uppercase tracking-wider">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Đang hoạt động
          </div>
          <div className="text-2xl font-black text-emerald-700 tracking-tight">{stats.active}</div>
          <div className="text-[10px] text-emerald-600/80">Tài khoản có quyền truy cập</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-purple-700 flex items-center gap-1.5 uppercase tracking-wider">
            <Shield className="w-3.5 h-3.5 text-purple-600" />
            Quản trị viên (Admin)
          </div>
          <div className="text-2xl font-black text-purple-700 tracking-tight">{stats.admins}</div>
          <div className="text-[10px] text-purple-600/80">Toàn quyền quản trị hệ thống</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-rose-700 flex items-center gap-1.5 uppercase tracking-wider">
            <Lock className="w-3.5 h-3.5 text-rose-600" />
            Bị tạm khóa
          </div>
          <div className="text-2xl font-black text-rose-700 tracking-tight">{stats.locked}</div>
          <div className="text-[10px] text-rose-600/80">Tài khoản bị hạn chế đăng nhập</div>
        </div>
      </div>

      {/* 3. Thanh Tìm Kiếm, 2 Dropdown Lọc & Dropdown Sắp Xếp Chuẩn */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          {/* Ô Tìm kiếm (Search) */}
          <div className="relative sm:col-span-5">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Tìm theo họ tên, email hoặc số điện thoại..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-hidden font-medium text-slate-800"
            />
          </div>

          {/* Dropdown Lọc 1: Vai trò */}
          <div className="sm:col-span-2">
            <select
              value={selectedRole}
              onChange={(e) => {
                setSelectedRole(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-hidden cursor-pointer"
            >
              <option value="ALL">Tất cả vai trò</option>
              <option value="User">👤 Người Dùng (User)</option>
              <option value="Admin">🛡️ Quản Trị Viên (Admin)</option>
            </select>
          </div>

          {/* Dropdown Lọc 2: Trạng thái */}
          <div className="sm:col-span-2">
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-hidden cursor-pointer"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="Active">🟢 Hoạt động (Active)</option>
              <option value="Locked">🔴 Bị tạm khóa (Locked)</option>
              <option value="Suspended">🟡 Chờ duyệt (Suspended)</option>
            </select>
          </div>

          {/* Dropdown Sắp xếp */}
          <div className="sm:col-span-3">
            <select
              value={`${sortBy}-${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split('-');
                setSortBy(sb as any);
                setSortOrder(so as any);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-hidden cursor-pointer"
            >
              <option value="UserId-DESC">Mới tạo nhất (ID giảm)</option>
              <option value="UserId-ASC">Cũ nhất trước (ID tăng)</option>
              <option value="FullName-ASC">Họ tên A → Z</option>
              <option value="FullName-DESC">Họ tên Z → A</option>
              <option value="Role-ASC">Vai trò (Admin trước)</option>
              <option value="Status-ASC">Trạng thái hoạt động</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. Bảng Dữ Liệu Quản Trị Người Dùng */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px] tracking-wider select-none">
                <th
                  onClick={() => handleSortChange('UserId')}
                  className="py-3 px-4 cursor-pointer hover:bg-slate-100/80 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Mã & Tài Khoản Người Dùng</span>
                    {sortBy === 'UserId' ? (
                      sortOrder === 'ASC' ? <ArrowUp className="w-3 h-3 text-purple-600" /> : <ArrowDown className="w-3 h-3 text-purple-600" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-slate-300" />
                    )}
                  </div>
                </th>
                <th
                  onClick={() => handleSortChange('Role')}
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100/80 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Phân Quyền Vai Trò</span>
                    {sortBy === 'Role' ? (
                      sortOrder === 'ASC' ? <ArrowUp className="w-3 h-3 text-purple-600" /> : <ArrowDown className="w-3 h-3 text-purple-600" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-slate-300" />
                    )}
                  </div>
                </th>
                <th
                  onClick={() => handleSortChange('Status')}
                  className="py-3 px-3 text-center cursor-pointer hover:bg-slate-100/80 transition-colors"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>Trạng Thái</span>
                    {sortBy === 'Status' ? (
                      sortOrder === 'ASC' ? <ArrowUp className="w-3 h-3 text-purple-600" /> : <ArrowDown className="w-3 h-3 text-purple-600" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-slate-300" />
                    )}
                  </div>
                </th>
                <th
                  onClick={() => handleSortChange('CreatedAt')}
                  className="py-3 px-3 cursor-pointer hover:bg-slate-100/80 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Thời Gian Đăng Ký</span>
                    {sortBy === 'CreatedAt' ? (
                      sortOrder === 'ASC' ? <ArrowUp className="w-3 h-3 text-purple-600" /> : <ArrowDown className="w-3 h-3 text-purple-600" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-slate-300" />
                    )}
                  </div>
                </th>
                <th className="py-3 px-4 text-center">Thao Tác Quản Trị</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-purple-600" />
                    Đang nạp danh sách người dùng...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400 italic">
                    Không tìm thấy người dùng nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isCurrentAdmin = u.UserId === currentAdminId;
                  const isAdmin = u.Role === 'Admin';
                  const isActive = u.Status === 'Active';

                  return (
                    <tr
                      key={u.UserId}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isCurrentAdmin ? 'bg-purple-50/30' : ''
                      }`}
                    >
                      {/* 1. Mã & Tài Khoản */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl font-black flex items-center justify-center text-xs shrink-0 shadow-2xs ${
                              isAdmin
                                ? 'bg-gradient-to-br from-purple-600 to-indigo-600 text-white'
                                : 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white'
                            }`}
                          >
                            {u.FullName ? u.FullName.slice(0, 1).toUpperCase() : 'U'}
                          </div>
                          <div className="space-y-0.5">
                            <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs">{u.FullName}</span>
                              <span className="text-[10px] font-mono text-slate-400 font-normal">
                                #{u.UserId}
                              </span>
                              {isCurrentAdmin && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-purple-100 text-purple-800 border border-purple-300">
                                  Tài khoản của bạn
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
                              <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{u.Email}</span>
                            </div>
                            {u.PhoneNumber ? (
                              <div className="text-[10px] text-slate-400 flex items-center gap-1">
                                <Phone className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                <span>{u.PhoneNumber}</span>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </td>

                      {/* 2. Phân Quyền Vai Trò (RBAC) */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold border shadow-2xs ${
                              isAdmin
                                ? 'bg-purple-50 text-purple-800 border-purple-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            <Shield className="w-3 h-3" />
                            {isAdmin ? 'Quản Trị Viên (Admin)' : 'Người Dùng (User)'}
                          </span>

                          {/* BẢO VỆ TÀI KHOẢN ĐANG ĐĂNG NHẬP: Ẩn nút hạ quyền nếu là chính mình */}
                          {isCurrentAdmin ? (
                            <span className="text-[10px] text-slate-400 italic font-medium">
                              (Đang đăng nhập)
                            </span>
                          ) : (
                            <button
                              onClick={() =>
                                setActionModal({
                                  user: u,
                                  action: isAdmin ? 'make-user' : 'make-admin',
                                  reason: '',
                                })
                              }
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-all cursor-pointer ${
                                isAdmin
                                  ? 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                                  : 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200'
                              }`}
                              title={isAdmin ? 'Hạ quyền người dùng' : 'Nâng cấp quyền Admin'}
                            >
                              {isAdmin ? 'Hạ quyền User' : 'Nâng Admin'}
                            </button>
                          )}
                        </div>
                      </td>

                      {/* 3. Trạng Thái Hoạt Động */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex flex-col items-center gap-1">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isActive ? 'bg-emerald-600' : 'bg-rose-600'
                              }`}
                            />
                            {isActive ? 'Đang hoạt động' : 'Bị tạm khóa'}
                          </span>

                          {!isActive && !isCurrentAdmin && (
                            <button
                              onClick={() =>
                                setActionModal({
                                  user: u,
                                  action: 'unlock',
                                  reason: 'Duyệt kích hoạt lại tài khoản',
                                })
                              }
                              className="text-[9px] font-bold text-emerald-600 hover:text-emerald-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                            >
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              Duyệt & Kích hoạt
                            </button>
                          )}
                        </div>
                      </td>

                      {/* 4. Thời Gian Đăng Ký */}
                      <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-slate-800 flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {new Date(u.CreatedAt).toLocaleDateString('vi-VN')}
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5 text-slate-400" />
                            {new Date(u.CreatedAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </div>
                      </td>

                      {/* 5. Thao Tác Quản Trị */}
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* 1. Xem chi tiết tài khoản & hồ sơ dinh dưỡng */}
                          <button
                            onClick={() => setViewingUser(u)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-purple-600 hover:bg-purple-50 transition-colors cursor-pointer"
                            title="Xem chi tiết tài khoản & hồ sơ dinh dưỡng"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* 2. Đặt lại mật khẩu */}
                          <button
                            onClick={() => {
                              const autoPwd = generateRandomPassword();
                              setPasswordModal({
                                user: u,
                                newPassword: autoPwd,
                                reason: '',
                                copied: false,
                              });
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
                            title="Đổi / Cấp lại mật khẩu"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>

                          {/* 3. Khóa / Mở khóa tài khoản (Chống tự khóa chính mình) */}
                          {isCurrentAdmin ? (
                            <span
                              className="p-1.5 rounded-lg text-slate-300 cursor-not-allowed"
                              title="Bạn không thể tự khóa tài khoản của chính mình"
                            >
                              <Lock className="w-4 h-4" />
                            </span>
                          ) : isActive ? (
                            <button
                              onClick={() =>
                                setActionModal({
                                  user: u,
                                  action: 'lock',
                                  reason: '',
                                })
                              }
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Khóa tài khoản"
                            >
                              <Lock className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              onClick={() =>
                                setActionModal({
                                  user: u,
                                  action: 'unlock',
                                  reason: '',
                                })
                              }
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer"
                              title="Mở khóa tài khoản"
                            >
                              <Unlock className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 5. Phân Trang Chuẩn [10, 20, 50, Tất cả] */}
        <div className="p-4 border-t border-slate-200/80 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>
              Hiển thị <strong>{users.length}</strong> / <strong>{totalCount}</strong> tài khoản người dùng
            </span>
            <span className="text-slate-300">•</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 outline-hidden cursor-pointer"
            >
              <option value={10}>10 dòng / trang</option>
              <option value={20}>20 dòng / trang</option>
              <option value={50}>50 dòng / trang</option>
              <option value={0}>Tất cả ({totalCount} dòng)</option>
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1 || pageSize === 0}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              ← Trước
            </button>
            <span className="px-3 py-1 font-bold text-slate-700">
              {pageSize === 0 ? 'Tất cả' : `Trang ${currentPage} / ${totalPages || 1}`}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages || pageSize === 0}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Sau →
            </button>
          </div>
        </div>
      </div>

      {/* ===================== MODAL 1: CHI TIẾT TÀI KHOẢN & HỒ SƠ DINH DƯỠNG (READ-ONLY) ===================== */}
      {viewingUser && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            {/* Header Modal */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 leading-tight">
                    Hồ Sơ Quản Trị & Dinh Dưỡng #{viewingUser.UserId}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Thông tin định danh và hồ sơ thể chất (Read-only)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setViewingUser(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Nội dung chi tiết */}
            <div className="space-y-4 text-xs">
              {/* Thẻ định danh tài khoản */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white font-black text-base flex items-center justify-center shadow-md">
                    {viewingUser.FullName ? viewingUser.FullName.slice(0, 1).toUpperCase() : 'U'}
                  </div>
                  <div className="space-y-0.5">
                    <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      {viewingUser.FullName}
                      {viewingUser.UserId === currentAdminId && (
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                          Tài khoản của bạn
                        </span>
                      )}
                    </h4>
                    <p className="text-slate-500 font-mono text-xs">{viewingUser.Email}</p>
                    <p className="text-slate-400 text-[11px]">
                      SĐT: {viewingUser.PhoneNumber || 'Chưa cung cấp'} • Ngày tạo: {new Date(viewingUser.CreatedAt).toLocaleDateString('vi-VN')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                      viewingUser.Role === 'Admin'
                        ? 'bg-purple-100 text-purple-800 border-purple-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {viewingUser.Role === 'Admin' ? '🛡️ Quản Trị Viên' : '👤 Người Dùng'}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                      viewingUser.Status === 'Active'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        : 'bg-rose-100 text-rose-800 border-rose-200'
                    }`}
                  >
                    {viewingUser.Status === 'Active' ? '🟢 Hoạt động' : '🔴 Bị khóa'}
                  </span>
                </div>
              </div>

              {/* Tóm tắt Hồ sơ Thể chất & Dinh dưỡng (Read-only) */}
              <div className="space-y-2.5">
                <h5 className="font-bold text-slate-800 text-xs flex items-center gap-1.5 uppercase tracking-wide">
                  <HeartPulse className="w-4 h-4 text-emerald-600" />
                  Hồ Sơ Thể Chất & Dinh Dưỡng Cá Nhân (Read-Only)
                </h5>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-semibold">Mục tiêu</span>
                    <span className="font-bold text-slate-800">
                      {viewingUser.Goal === 'Gym'
                        ? 'Tăng cơ (Gym Clean)'
                        : viewingUser.Goal === 'LoseWeight'
                        ? 'Giảm cân'
                        : viewingUser.Goal === 'GainWeight'
                        ? 'Tăng cân'
                        : 'Duy trì sức khỏe'}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-semibold">Chiều cao & Cân nặng</span>
                    <span className="font-bold text-slate-800">
                      {viewingUser.HeightCm ? `${viewingUser.HeightCm} cm` : '--'} / {viewingUser.WeightKg ? `${viewingUser.WeightKg} kg` : '--'}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-semibold">Chỉ số BMI</span>
                    <span className="font-bold text-emerald-700">
                      {calculateBMI(viewingUser.HeightCm, viewingUser.WeightKg)
                        ? `${calculateBMI(viewingUser.HeightCm, viewingUser.WeightKg)} kg/m²`
                        : 'Chưa có'}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[10px] text-slate-400 block font-semibold">Ngân sách tuần</span>
                    <span className="font-bold text-purple-700">
                      {viewingUser.WeeklyBudgetVND ? formatVND(viewingUser.WeeklyBudgetVND) : '500.000 đ'}
                    </span>
                  </div>
                </div>

                {/* Macro Dinh dưỡng */}
                <div className="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-200 grid grid-cols-4 gap-2 text-center">
                  <div>
                    <span className="text-[10px] text-emerald-700 font-semibold block flex items-center justify-center gap-1">
                      <Flame className="w-3 h-3" /> Năng lượng
                    </span>
                    <span className="text-sm font-black text-emerald-950">
                      {viewingUser.TargetCalories || 2000} <span className="text-[10px] font-normal">kcal</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-indigo-700 font-semibold block flex items-center justify-center gap-1">
                      <Dumbbell className="w-3 h-3" /> Chất Đạm
                    </span>
                    <span className="text-sm font-black text-indigo-950">
                      {viewingUser.TargetProteinG || 120} <span className="text-[10px] font-normal">g</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-amber-700 font-semibold block flex items-center justify-center gap-1">
                      <Apple className="w-3 h-3" /> Carbs
                    </span>
                    <span className="text-sm font-black text-amber-950">
                      {viewingUser.TargetCarbsG || 250} <span className="text-[10px] font-normal">g</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-rose-700 font-semibold block flex items-center justify-center gap-1">
                      Chất Béo
                    </span>
                    <span className="text-sm font-black text-rose-950">
                      {viewingUser.TargetFatG || 55} <span className="text-[10px] font-normal">g</span>
                    </span>
                  </div>
                </div>

                {/* Dị ứng & Ăn chay */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 text-rose-500" />
                      Dị Ứng Đang Bật
                    </span>
                    {viewingUser.AllergiesList ? (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {viewingUser.AllergiesList.split(', ').map((alg, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 font-semibold text-[10px]"
                          >
                            ⚠️ {alg}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-500 italic text-[11px]">Không ghi nhận dị ứng thực phẩm.</p>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                      <Apple className="w-3 h-3 text-emerald-600" />
                      Ăn Chay & Kiêng Kỵ
                    </span>
                    <p className="text-slate-700 font-semibold text-[11px]">
                      Ăn chay Âm lịch:{' '}
                      <span className="font-bold text-emerald-700">
                        {viewingUser.AutoLunarVegetarian ? `Có (${viewingUser.VegetarianSchedule || 'Nhị trai'})` : 'Không'}
                      </span>
                    </p>
                    {viewingUser.DislikedIngredients && (
                      <p className="text-[10px] text-slate-500">
                        Kiêng kỵ: <strong className="text-slate-700">{viewingUser.DislikedIngredients}</strong>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Các nút thao tác nhanh trong modal */}
              <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                {viewingUser.UserId !== currentAdminId && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const action = viewingUser.Role === 'Admin' ? 'make-user' : 'make-admin';
                        setActionModal({ user: viewingUser, action, reason: '' });
                      }}
                      className="flex-1 py-2 px-3 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800 font-bold text-xs transition-colors cursor-pointer"
                    >
                      {viewingUser.Role === 'Admin' ? 'Hạ Quyền User' : 'Nâng Cấp Admin'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const action = viewingUser.Status === 'Active' ? 'lock' : 'unlock';
                        setActionModal({ user: viewingUser, action, reason: '' });
                      }}
                      className={`flex-1 py-2 px-3 rounded-xl border font-bold text-xs transition-colors cursor-pointer ${
                        viewingUser.Status === 'Active'
                          ? 'border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800'
                          : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {viewingUser.Status === 'Active' ? 'Khóa Tài Khoản' : 'Mở Khóa Tài Khoản'}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const autoPwd = generateRandomPassword();
                    setPasswordModal({
                      user: viewingUser,
                      newPassword: autoPwd,
                      reason: '',
                      copied: false,
                    });
                  }}
                  className="py-2 px-3 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs transition-colors cursor-pointer"
                >
                  Cấp Lại Mật Khẩu
                </button>
              </div>
            </div>

            <button
              onClick={() => setViewingUser(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 cursor-pointer shadow-md transition-all active:scale-95"
            >
              Đóng Cửa Sổ
            </button>
          </div>
        </div>
      )}

      {/* ===================== MODAL 2: XÁC NHẬN KHÓA / MỞ KHÓA / PHÂN QUYỀN (CÓ NHẬP LÝ DO) ===================== */}
      {actionModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-200">
            <div
              className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center shadow-sm ${
                actionModal.action === 'lock'
                  ? 'bg-rose-50 text-rose-600'
                  : actionModal.action === 'unlock'
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-purple-50 text-purple-600'
              }`}
            >
              {actionModal.action === 'lock' && <Lock className="w-6 h-6" />}
              {actionModal.action === 'unlock' && <Unlock className="w-6 h-6" />}
              {actionModal.action === 'make-admin' && <ShieldCheck className="w-6 h-6" />}
              {actionModal.action === 'make-user' && <UserX className="w-6 h-6" />}
            </div>

            <div className="text-center">
              <h3 className="text-base font-black text-slate-900">
                {actionModal.action === 'lock' && 'Xác Nhận Khóa Tài Khoản?'}
                {actionModal.action === 'unlock' && 'Xác Nhận Mở Khóa Tài Khoản?'}
                {actionModal.action === 'make-admin' && 'Nâng Cấp Quyền Quản Trị Viên (Admin)?'}
                {actionModal.action === 'make-user' && 'Chuyển Về Người Dùng Tiêu Chuẩn (User)?'}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Tài khoản: <strong className="text-slate-800">{actionModal.user.Email}</strong>
              </p>
            </div>

            {/* Ô nhập Lý Do Thao Tác Bắt Buộc */}
            <div className="space-y-1.5 text-left">
              <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                <span>Lý do thao tác (Ghi nhận Audit Log)</span>
                <span className="text-[10px] text-purple-600 font-semibold">* Khuyến nghị</span>
              </label>
              <textarea
                value={actionModal.reason}
                onChange={(e) => setActionModal({ ...actionModal, reason: e.target.value })}
                placeholder={
                  actionModal.action === 'lock'
                    ? 'Ví dụ: Tài khoản vi phạm điều khoản sử dụng hoặc yêu cầu từ người dùng...'
                    : actionModal.action === 'unlock'
                    ? 'Ví dụ: Đã xác thực thành công danh tính người dùng...'
                    : 'Ví dụ: Bổ sung nhân sự quản trị cơ sở dữ liệu...'
                }
                rows={3}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-hidden font-medium text-slate-800 resize-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setActionModal(null)}
                className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleExecuteAction}
                disabled={isProcessing}
                className={`w-full py-2.5 rounded-xl text-white font-bold text-xs shadow-md cursor-pointer disabled:opacity-50 transition-all active:scale-95 ${
                  actionModal.action === 'lock'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : actionModal.action === 'unlock'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-purple-600 hover:bg-purple-700'
                }`}
              >
                {isProcessing ? 'Đang xử lý...' : 'Xác Nhận'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL 3: ĐỔI / CẤP LẠI MẬT KHẨU (SINH NGẪU NHIÊN + COPY) ===================== */}
      {passwordModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 leading-tight">
                    Cấp Lại Mật Khẩu
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Tài khoản: {passwordModal.user.Email}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setPasswordModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              {/* Ô mật khẩu mới + Nút Sinh ngẫu nhiên + Nút Copy */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700">Mật khẩu mới</label>
                  <button
                    type="button"
                    onClick={() => {
                      const autoPwd = generateRandomPassword();
                      setPasswordModal({ ...passwordModal, newPassword: autoPwd, copied: false });
                    }}
                    className="text-[11px] font-bold text-purple-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" /> Sinh ngẫu nhiên
                  </button>
                </div>

                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={passwordModal.newPassword}
                    onChange={(e) =>
                      setPasswordModal({ ...passwordModal, newPassword: e.target.value, copied: false })
                    }
                    placeholder="Nhập ít nhất 6 ký tự..."
                    className="w-full pl-3 pr-20 py-2.5 rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs font-bold text-slate-900 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(passwordModal.newPassword);
                      setPasswordModal({ ...passwordModal, copied: true });
                      setTimeout(() => {
                        setPasswordModal((prev) => (prev ? { ...prev, copied: false } : null));
                      }, 2000);
                    }}
                    className="absolute right-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-[10px] flex items-center gap-1 shadow-2xs cursor-pointer"
                  >
                    {passwordModal.copied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="text-emerald-600">Đã chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Sao chép</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Ô nhập lý do cấp lại */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700">Lý do cấp lại (Audit Log)</label>
                <textarea
                  value={passwordModal.reason}
                  onChange={(e) => setPasswordModal({ ...passwordModal, reason: e.target.value })}
                  placeholder="Ví dụ: Người dùng quên mật khẩu và yêu cầu cấp lại qua hotline..."
                  rows={2}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-hidden font-medium text-slate-800 resize-none"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] leading-relaxed">
                🛡️ <strong>Bảo mật:</strong> Mật khẩu sẽ được mã hóa chuẩn PBKDF2/SHA-256 trước khi lưu xuống SQL Server 2019. Nhật ký Audit Log sẽ không lưu plain-text mật khẩu.
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setPasswordModal(null)}
                className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleExecuteResetPassword}
                disabled={isProcessing}
                className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-md cursor-pointer disabled:opacity-50 transition-all active:scale-95"
              >
                {isProcessing ? 'Đang lưu...' : 'Lưu Mật Khẩu'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL 4: TẠO TÀI KHOẢN MỚI (+ TẠO TÀI KHOẢN MỚI) ===================== */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 leading-tight">
                    Tạo Tài Khoản Người Dùng Mới
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Khởi tạo tài khoản trực tiếp trên MS SQL Server 2019
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3.5 text-xs">
              {/* Họ và tên */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Họ và tên *</label>
                <input
                  type="text"
                  required
                  value={createForm.fullName}
                  onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                  placeholder="Ví dụ: Nguyễn Văn Minh"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-hidden"
                />
              </div>

              {/* Email & Số điện thoại */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Địa chỉ Email *</label>
                  <input
                    type="email"
                    required
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    placeholder="user@smartmeal.vn"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-hidden"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Số điện thoại</label>
                  <input
                    type="tel"
                    value={createForm.phoneNumber}
                    onChange={(e) => setCreateForm({ ...createForm, phoneNumber: e.target.value })}
                    placeholder="0912 345 678"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-hidden"
                  />
                </div>
              </div>

              {/* Mật khẩu khởi tạo + Sinh ngẫu nhiên */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700">Mật khẩu khởi tạo *</label>
                  <button
                    type="button"
                    onClick={() => {
                      const autoPwd = generateRandomPassword();
                      setCreateForm({ ...createForm, password: autoPwd, copied: false });
                    }}
                    className="text-[11px] font-bold text-purple-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" /> Sinh ngẫu nhiên
                  </button>
                </div>

                <div className="relative flex items-center">
                  <input
                    type="text"
                    required
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value, copied: false })}
                    placeholder="Nhập mật khẩu..."
                    className="w-full pl-3 pr-20 py-2.5 rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs font-bold text-slate-900 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(createForm.password);
                      setCreateForm({ ...createForm, copied: true });
                      setTimeout(() => setCreateForm((prev) => ({ ...prev, copied: false })), 2000);
                    }}
                    className="absolute right-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-[10px] flex items-center gap-1 shadow-2xs cursor-pointer"
                  >
                    {createForm.copied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="text-emerald-600">Đã chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Sao chép</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Phân quyền vai trò */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Phân quyền vai trò ban đầu</label>
                <div className="grid grid-cols-2 gap-2">
                  <label
                    className={`p-3 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                      createForm.role === 'User'
                        ? 'border-purple-500 bg-purple-50/50 text-purple-900 font-bold'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="newRole"
                      checked={createForm.role === 'User'}
                      onChange={() => setCreateForm({ ...createForm, role: 'User' })}
                      className="text-purple-600"
                    />
                    <div>
                      <div className="text-xs">👤 Người Dùng (User)</div>
                      <div className="text-[10px] text-slate-400">Xem và lên thực đơn cá nhân</div>
                    </div>
                  </label>

                  <label
                    className={`p-3 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                      createForm.role === 'Admin'
                        ? 'border-purple-500 bg-purple-50/50 text-purple-900 font-bold'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="newRole"
                      checked={createForm.role === 'Admin'}
                      onChange={() => setCreateForm({ ...createForm, role: 'Admin' })}
                      className="text-purple-600"
                    />
                    <div>
                      <div className="text-xs">🛡️ Quản Trị Viên (Admin)</div>
                      <div className="text-[10px] text-slate-400">Toàn quyền truy cập /admin</div>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs shadow-md shadow-purple-500/20 cursor-pointer disabled:opacity-50 transition-all active:scale-95"
                >
                  {isProcessing ? 'Đang tạo...' : 'Tạo Tài Khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
