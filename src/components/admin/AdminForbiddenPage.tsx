import React from 'react';
import { ShieldAlert, ArrowLeft, Lock, LogOut } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface AdminForbiddenPageProps {
  onBackHome?: () => void;
}

/**
 * Màn hình Chặn truy cập 403 Forbidden
 * Hiển thị khi tài khoản User thông thường cố tình truy cập vào URL/Tab của Quản Trị Viên
 */
export const AdminForbiddenPage: React.FC<AdminForbiddenPageProps> = ({ onBackHome }) => {
  const { currentUser, logoutUser } = useApp();

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-rose-200 shadow-xl shadow-rose-950/5 text-center space-y-6 animate-in zoom-in-95 duration-300">
        {/* Icon cảnh báo */}
        <div className="w-20 h-20 mx-auto rounded-3xl bg-rose-50 border-2 border-rose-100 flex items-center justify-center text-rose-600 shadow-inner">
          <ShieldAlert className="w-10 h-10 animate-bounce" style={{ animationDuration: '2s' }} />
        </div>

        {/* Thông điệp */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100/80 text-rose-800 text-xs font-bold uppercase tracking-wider">
            <Lock className="w-3.5 h-3.5 text-rose-600" />
            403 Forbidden • Quyền Hạn Bị Giới Hạn
          </div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">
            Truy Cập Khu Vực Quản Trị Bị Từ Chối!
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Tài khoản <span className="font-bold text-slate-800">{currentUser?.email}</span> mang vai trò{' '}
            <span className="font-bold text-rose-600 uppercase bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
              {currentUser?.role || 'User'}
            </span>
            . Bạn không có quyền truy cập vào phân hệ Quản trị viên (Admin Portal).
          </p>
        </div>

        {/* Giải thích kỹ thuật */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-left text-[11px] text-slate-500 space-y-1">
          <p className="font-bold text-slate-700">🔒 Cơ chế Bảo vệ RBAC Đa Tầng:</p>
          <p>• Backend NestJS: Bảo vệ bởi <code className="text-rose-600 bg-rose-50 px-1 py-0.2 rounded font-mono">RolesGuard</code> & <code className="text-rose-600 bg-rose-50 px-1 py-0.2 rounded font-mono">@Roles('Admin')</code>.</p>
          <p>• MS SQL Server: Cột <code className="text-slate-800 bg-slate-200 px-1 py-0.2 rounded font-mono">Users.Role = 'Admin'</code>.</p>
        </div>

        {/* Nút thao tác */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <button
            onClick={onBackHome}
            className="w-full flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay về Trang Người Dùng</span>
          </button>

          <button
            onClick={logoutUser}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
            title="Đăng xuất để đăng nhập bằng tài khoản Quản trị"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đổi tài khoản</span>
          </button>
        </div>
      </div>
    </div>
  );
};
