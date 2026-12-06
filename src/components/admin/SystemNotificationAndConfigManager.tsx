import React, { useState, useEffect } from 'react';
import {
  adminService,
  SystemNotificationItem,
  SystemConfigItem,
} from '../../services/adminService';
import {
  BellRing,
  Settings,
  Plus,
  Trash2,
  Save,
  RefreshCw,
  CheckCircle2,
  Send,
  Sliders,
  Eye,
  EyeOff
} from 'lucide-react';

export const SystemNotificationAndConfigManager: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'notifications' | 'configs'>('notifications');
  const [notifications, setNotifications] = useState<SystemNotificationItem[]>([]);
  const [configs, setConfigs] = useState<SystemConfigItem[]>([]);
  const [configEdits, setConfigEdits] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [notifForm, setNotifForm] = useState({
    title: '',
    content: '',
    notificationType: 'PRICE_ALERT',
    targetAudience: 'ALL',
    priorityLevel: 'NORMAL',
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadData = async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getNotificationsAndConfigs();
      setNotifications(Array.isArray(res.notifications) ? res.notifications : []);
      const cfgList = Array.isArray(res.configs) ? res.configs : [];
      setConfigs(cfgList);
      const editMap: Record<string, string> = {};
      cfgList.forEach((c) => {
        editMap[c.ConfigKey] = c.ConfigValue;
      });
      setConfigEdits(editMap);
    } catch (e) {
      console.error('Lỗi tải thông báo & cấu hình từ SQL:', e);
      setNotifications([]);
      setConfigs([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifForm.title.trim() || !notifForm.content.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await adminService.createNotification(notifForm);
      showToast(res.message || 'Đã phát sóng thông báo tới Chuông thông báo của User!');
      setNotifForm({
        title: '',
        content: '',
        notificationType: 'PRICE_ALERT',
        targetAudience: 'ALL',
        priorityLevel: 'NORMAL',
      });
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi tạo thông báo');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleNotif = async (id: number, currentActive: boolean) => {
    try {
      await adminService.toggleNotification(id, !currentActive);
      showToast(!currentActive ? 'Đã bật hiển thị thông báo trên Header User!' : 'Đã tạm ẩn thông báo!');
      await loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDeleteNotif = async (id: number) => {
    try {
      await adminService.deleteNotification(id);
      showToast('Đã xóa thông báo hệ thống!');
      await loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleSaveConfig = async (configKey: string) => {
    const val = configEdits[configKey];
    if (val === undefined) return;
    try {
      const res = await adminService.updateSystemConfig({
        configKey,
        configValue: val,
      });
      showToast(res.message || `Đã cập nhật tham số [${configKey}] thành công!`);
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi lưu cấu hình');
    }
  };

  const typeLabelMap: Record<string, { label: string; badge: string }> = {
    PRICE_ALERT: { label: '📉 Biến động giá chợ', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
    VEGETARIAN_REMINDER: { label: '🌱 Lịch Chay & Sự kiện', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
    NUTRITION_TIP: { label: '💡 Mẹo Dinh dưỡng & AI', badge: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
    SYSTEM: { label: '⚙️ Hệ thống & Bảo trì', badge: 'bg-slate-200 text-slate-800 border-slate-300' },
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-slate-900 text-white shadow-2xl flex items-center gap-2.5 text-xs font-bold border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Header & Tab Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center font-bold shrink-0">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Thông Báo Người Dùng &amp; Tham Số Hệ Thống
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Phát sóng thông báo trực tiếp tới chuông thông báo của người dùng và điều chỉnh hằng số nghiệp vụ.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1.5 rounded-2xl border border-slate-200/80 self-start lg:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'notifications'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BellRing className="w-4 h-4 text-emerald-600" />
            <span>Thông Báo ({notifications.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('configs')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'configs'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-4 h-4 text-teal-600" />
            <span>Tham Số Hệ Thống ({configs.length})</span>
          </button>
        </div>
      </div>

      {/* ===================== TAB 1: PHÁT SÓNG THÔNG BÁO TỚI CHUÔNG USER ===================== */}
      {activeTab === 'notifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form tạo thông báo */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 space-y-4">
            <div className="border-b border-slate-100 pb-3.5">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-600" />
                Tạo Thông Báo Phát Sóng Mới
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Hiển thị tức thì trên biểu tượng chuông thông báo của người dùng.
              </p>
            </div>

            <form onSubmit={handleCreateNotification} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tiêu đề thông báo *</label>
                <input
                  type="text"
                  required
                  value={notifForm.title}
                  onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })}
                  placeholder="VD: Giá Ức gà & Rau xanh tại Bách Hóa Xanh giảm 15%"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Phân loại</label>
                  <select
                    value={notifForm.notificationType}
                    onChange={(e) => setNotifForm({ ...notifForm, notificationType: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold outline-none"
                  >
                    <option value="PRICE_ALERT">Biến động giá chợ</option>
                    <option value="VEGETARIAN_REMINDER">Lịch Chay &amp; Sự kiện</option>
                    <option value="NUTRITION_TIP">Mẹo Dinh dưỡng &amp; AI</option>
                    <option value="SYSTEM">Hệ thống &amp; Bảo trì</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Mức độ ưu tiên</label>
                  <select
                    value={notifForm.priorityLevel}
                    onChange={(e) => setNotifForm({ ...notifForm, priorityLevel: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold outline-none"
                  >
                    <option value="NORMAL">Bình thường</option>
                    <option value="HIGH">Quan trọng</option>
                    <option value="URGENT">Khẩn cấp</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Nội dung chi tiết *</label>
                <textarea
                  rows={4}
                  required
                  value={notifForm.content}
                  onChange={(e) => setNotifForm({ ...notifForm, content: e.target.value })}
                  placeholder="Nhập nội dung thông báo gửi tới người dùng..."
                  className="w-full p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white leading-relaxed outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{isSubmitting ? 'Đang phát sóng...' : 'Phát Sóng Tới Người Dùng'}</span>
              </button>
            </form>
          </div>

          {/* Danh sách thông báo đã phát */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <h3 className="text-base font-extrabold text-slate-900">
                Danh Sách Thông Báo Đang Quản Lý ({notifications.length})
              </h3>
              <button
                onClick={loadData}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
              </button>
            </div>

            <div className="space-y-3">
              {notifications.map((n) => {
                const tInfo = typeLabelMap[n.NotificationType] || typeLabelMap.SYSTEM;
                return (
                  <div
                    key={n.NotificationId}
                    className={`p-4 rounded-2xl border transition-all space-y-2 ${
                      n.IsActive
                        ? 'bg-slate-50/70 border-slate-200/90'
                        : 'bg-slate-100/50 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold px-2.5 py-0.5 rounded-md border ${tInfo.badge}`}>
                          {tInfo.label}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">
                          {new Date(n.CreatedAt).toLocaleDateString('vi-VN')}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleNotif(n.NotificationId, n.IsActive)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
                            n.IsActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-200 text-slate-600 border-slate-300'
                          }`}
                        >
                          {n.IsActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          <span>{n.IsActive ? 'Đang hiển thị' : 'Đang ẩn'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteNotif(n.NotificationId)}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <h4 className="text-sm font-bold text-slate-900">{n.Title}</h4>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{n.Content}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 2: CẤU HÌNH THAM SỐ NGHIỆP VỤ & LỊCH ÂM ===================== */}
      {activeTab === 'configs' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Settings className="w-4 h-4 text-emerald-600" />
                Tham Số Nghiệp Vụ Toàn Hệ Thống
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Điều chỉnh ngưỡng cảnh báo cận date tủ lạnh, số ngày bảo quản, hệ số Protein Gym và thông điệp Lịch Vạn Niên.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {configs.map((cfg) => (
              <div
                key={cfg.ConfigKey}
                className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-xl">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{cfg.ConfigName}</span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      {cfg.ConfigKey}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500">{cfg.Description}</p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <input
                    type="text"
                    value={configEdits[cfg.ConfigKey] ?? cfg.ConfigValue}
                    onChange={(e) =>
                      setConfigEdits({ ...configEdits, [cfg.ConfigKey]: e.target.value })
                    }
                    className="w-full sm:w-64 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white font-bold text-sm text-slate-900 outline-none focus:border-emerald-500"
                  />
                  {cfg.UnitLabel && (
                    <span className="text-xs sm:text-sm text-slate-500 font-semibold whitespace-nowrap">
                      {cfg.UnitLabel}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSaveConfig(cfg.ConfigKey)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  >
                    <Save className="w-4 h-4" />
                    <span>Lưu</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
