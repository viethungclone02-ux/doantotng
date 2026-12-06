import React from 'react';
import { ShieldAlert, ArrowLeft, Lock, LogOut } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface AdminForbiddenPageProps {
  onBackHome?: () => void;
}

export const AdminForbiddenPage: React.FC<AdminForbiddenPageProps> = ({ onBackHome }) => {
  const { currentUser, logoutUser } = useApp();

  return (
    <div className="min-h-[82vh] flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-3xl p-8 sm:p-10 border border-slate-200/90 shadow-xl text-center space-y-6 animate-in zoom-in-95 duration-300">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold uppercase tracking-wider">
            <Lock className="w-3.5 h-3.5" />
            403 • Giới hạn quyền truy cập
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">
            Khu vực dành riêng cho Quản trị viên
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Tài khoản <span className="font-bold text-slate-800">{currentUser?.email}</span> hiện có vai trò{' '}
            <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
              {currentUser?.role || 'User'}
            </span>{' '}
            nên không có quyền mở trang quản trị hệ thống.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <button
            onClick={onBackHome}
            className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay về Trang Người dùng</span>
          </button>

          <button
            onClick={logoutUser}
            className="w-full sm:w-auto px-5 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm transition-all cursor-pointer flex items-center justify-center gap-2 shrink-0"
            title="Đăng xuất để đăng nhập bằng tài khoản Quản trị"
          >
            <LogOut className="w-4 h-4" />
            <span>Đổi tài khoản</span>
          </button>
        </div>
      </div>
    </div>
  );
};
