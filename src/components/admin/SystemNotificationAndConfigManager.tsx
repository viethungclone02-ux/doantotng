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
  const [notifications, setNotifications] = useState<SystemNotificationItem[]>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_admin_notifications');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [];
  });
  const [configs, setConfigs] = useState<SystemConfigItem[]>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_admin_configs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [];
  });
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
      if (res.notifications && res.notifications.length > 0) {
        setNotifications(res.notifications);
        try {
          localStorage.setItem('smartmeal_admin_notifications', JSON.stringify(res.notifications));
        } catch {}
      } else {
        try {
          const cached = localStorage.getItem('smartmeal_admin_notifications');
          if (cached) setNotifications(JSON.parse(cached));
        } catch {}
      }

      if (res.configs && res.configs.length > 0) {
        setConfigs(res.configs);
        try {
          localStorage.setItem('smartmeal_admin_configs', JSON.stringify(res.configs));
        } catch {}
        const editMap: Record<string, string> = {};
        res.configs.forEach((c) => {
          editMap[c.ConfigKey] = c.ConfigValue;
        });
        setConfigEdits(editMap);
      } else {
        try {
          const cached = localStorage.getItem('smartmeal_admin_configs');
          if (cached) {
            const parsed = JSON.parse(cached);
            setConfigs(parsed);
            const editMap: Record<string, string> = {};
            parsed.forEach((c: any) => {
              editMap[c.ConfigKey] = c.ConfigValue;
            });
            setConfigEdits(editMap);
          }
        } catch {}
      }
    } catch (e) {
      console.error(e);
      try {
        const cachedNotifs = localStorage.getItem('smartmeal_admin_notifications');
        if (cachedNotifs) setNotifications(JSON.parse(cachedNotifs));
        const cachedCfgs = localStorage.getItem('smartmeal_admin_configs');
        if (cachedCfgs) {
          const parsed = JSON.parse(cachedCfgs);
          setConfigs(parsed);
          const editMap: Record<string, string> = {};
          parsed.forEach((c: any) => { editMap[c.ConfigKey] = c.ConfigValue; });
          setConfigEdits(editMap);
        }
      } catch {}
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
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white flex items-center justify-center font-bold shadow-md shadow-emerald-500/20">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900 tracking-tight">
              Trung Tâm Thông Báo Người Dùng & Cấu Hình Tham Số Hệ Thống
            </h1>
            <p className="text-xs text-slate-500">
              Phát sóng thông báo trực tiếp tới Chuông Thông Báo (Bell) trên Header của User và tinh chỉnh hằng số nghiệp vụ.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'notifications'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BellRing className="w-3.5 h-3.5" />
            <span>Phát Sóng Thông Báo ({notifications.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('configs')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'configs'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Tham Số Nghiệp Vụ & Lịch Âm ({configs.length})</span>
          </button>
        </div>
      </div>

      {/* ===================== TAB 1: PHÁT SÓNG THÔNG BÁO TỚI CHUÔNG USER ===================== */}
      {activeTab === 'notifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form tạo thông báo */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-600" />
                Tạo Thông Báo Phát Sóng Mới
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Hiển thị tức thì khi người dùng bấm vào biểu tượng Chuông trên thanh Header
              </p>
            </div>

            <form onSubmit={handleCreateNotification} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tiêu đề thông báo *</label>
                <input
                  type="text"
                  required
                  value={notifForm.title}
                  onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })}
                  placeholder="VD: 📉 Giá Ức gà & Rau xanh tại Bách Hóa Xanh giảm 15%"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Phân loại</label>
                  <select
                    value={notifForm.notificationType}
                    onChange={(e) => setNotifForm({ ...notifForm, notificationType: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="PRICE_ALERT">📉 Biến động giá chợ</option>
                    <option value="VEGETARIAN_REMINDER">🌱 Lịch Chay & Sự kiện</option>
                    <option value="NUTRITION_TIP">💡 Mẹo Dinh dưỡng & AI</option>
                    <option value="SYSTEM">⚙️ Hệ thống & Bảo trì</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mức độ ưu tiên</label>
                  <select
                    value={notifForm.priorityLevel}
                    onChange={(e) => setNotifForm({ ...notifForm, priorityLevel: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                  >
                    <option value="NORMAL">Bình thường</option>
                    <option value="HIGH">Quan trọng (Nổi bật)</option>
                    <option value="URGENT">Khẩn cấp</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Nội dung chi tiết *</label>
                <textarea
                  rows={4}
                  required
                  value={notifForm.content}
                  onChange={(e) => setNotifForm({ ...notifForm, content: e.target.value })}
                  placeholder="Nhập nội dung thông báo gửi tới người dùng..."
                  className="w-full p-3 rounded-xl border border-slate-200 leading-relaxed"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Đang phát sóng...' : 'Phát Sóng Tới Toàn Bộ Người Dùng'}</span>
              </button>
            </form>
          </div>

          {/* Danh sách thông báo đã phát */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900">
                Danh Sách Thông Báo Đang Quản Lý ({notifications.length})
              </h3>
              <button
                onClick={loadData}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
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
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${tInfo.badge}`}>
                          {tInfo.label}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(n.CreatedAt).toLocaleDateString('vi-VN')}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleNotif(n.NotificationId, n.IsActive)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 cursor-pointer ${
                            n.IsActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-200 text-slate-600 border-slate-300'
                          }`}
                        >
                          {n.IsActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          <span>{n.IsActive ? 'Đang hiển thị' : 'Đang ẩn'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteNotif(n.NotificationId)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <h4 className="text-xs font-black text-slate-900">{n.Title}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">{n.Content}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 2: CẤU HÌNH THAM SỐ NGHIỆP VỤ & LỊCH ÂM ===================== */}
      {activeTab === 'configs' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Settings className="w-4 h-4 text-indigo-600" />
                Bảng Tham Số Nghiệp Vụ Toàn Hệ Thống (System_Configs)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Điều chỉnh ngưỡng cảnh báo cận date tủ lạnh, số ngày trữ đông, hệ số Protein Gym và thông điệp Lịch Vạn Niên.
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
                    <span className="font-bold text-slate-900 text-xs">{cfg.ConfigName}</span>
                    <span className="text-[10px] font-mono px-2 py-0.2 rounded bg-slate-100 text-slate-600">
                      {cfg.ConfigKey}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{cfg.Description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="text"
                    value={configEdits[cfg.ConfigKey] ?? cfg.ConfigValue}
                    onChange={(e) =>
                      setConfigEdits({ ...configEdits, [cfg.ConfigKey]: e.target.value })
                    }
                    className="w-full sm:w-64 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white font-bold text-xs text-slate-900"
                  />
                  {cfg.UnitLabel && (
                    <span className="text-xs text-slate-500 font-semibold whitespace-nowrap">
                      {cfg.UnitLabel}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleSaveConfig(cfg.ConfigKey)}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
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
