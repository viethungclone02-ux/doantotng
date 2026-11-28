import React, { useState, useEffect } from 'react';
import {
  adminService,
  AiConfigItem,
  AiUsageLogItem,
} from '../../services/adminService';
import {
  BrainCircuit,
  Sparkles,
  ShieldCheck,
  Clock,
  Activity,
  Save,
  RefreshCw,
  CheckCircle2,
  Sliders,
  FileCode,
  Zap
} from 'lucide-react';

const FALLBACK_AI_CONFIGS: AiConfigItem[] = [
  {
    ConfigId: 1,
    FeatureCode: 'CHAT_ASSISTANT',
    FeatureName: 'Trợ Lý AI Tư Vấn Dinh Dưỡng & Đi Chợ (Ctrl+K)',
    ModelName: 'gemini-2.5-flash',
    Temperature: 0.45,
    DailyQuotaPerUser: 50,
    StrictAllergenGuard: true,
    SystemPromptTemplate:
      'Bạn là SmartMeal AI - Cố vấn Dinh dưỡng Gym & Đi chợ thông minh. BẮT BUỘC kiểm tra 2 lớp dị ứng của người dùng trước khi gợi ý món ăn. Tính toán chính xác Calo, Protein và ưu tiên điểm bán rẻ nhất giữa Bách Hóa Xanh, WinMart+ và Chợ Dân Sinh.',
    IsEnabled: true,
    UpdatedAt: new Date().toISOString(),
  },
  {
    ConfigId: 2,
    FeatureCode: 'ZERO_WASTE_CHEF',
    FeatureName: 'Đầu Bếp AI Vét Tủ Lạnh Cận Date (Zero-Waste Engine)',
    ModelName: 'gemini-2.5-flash',
    Temperature: 0.35,
    DailyQuotaPerUser: 30,
    StrictAllergenGuard: true,
    SystemPromptTemplate:
      'Ưu tiên sử dụng 100% nguyên liệu sắp hết hạn (cận date <= 2 ngày) đang có trong Tủ Lạnh Thông Minh của người dùng để sáng tạo công thức nấu ăn ngon, đủ đạm, chi phí mua thêm bằng 0đ và tuyệt đối không chứa chất gây dị ứng.',
    IsEnabled: true,
    UpdatedAt: new Date().toISOString(),
  },
  {
    ConfigId: 3,
    FeatureCode: 'RECEIPT_OCR',
    FeatureName: 'Thị Giác Máy Tính AI Quét Hóa Đơn Siêu Thị (Vision OCR)',
    ModelName: 'gemini-2.5-flash',
    Temperature: 0.1,
    DailyQuotaPerUser: 20,
    StrictAllergenGuard: true,
    SystemPromptTemplate:
      'Trích xuất chính xác từng dòng mặt hàng từ ảnh chụp hóa đơn bán lẻ, dịch từ viết tắt siêu thị theo OCR_Dictionary, phân loại FOOD vs HOUSEHOLD, tự động gán ngăn bảo quản (CHILLER / FREEZER / PANTRY) và ước lượng hạn sử dụng.',
    IsEnabled: true,
    UpdatedAt: new Date().toISOString(),
  },
];

export const AiGovernanceCenter: React.FC = () => {
  const [configs, setConfigs] = useState<AiConfigItem[]>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_admin_ai_configs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return FALLBACK_AI_CONFIGS;
  });
  const [logs, setLogs] = useState<AiUsageLogItem[]>([]);
  const [stats, setStats] = useState({
    totalCalls: 4,
    totalTokens: 2620,
    avgResponseMs: 840,
    safetySwaps: 1,
  });
  const [selectedCode, setSelectedCode] = useState<string>('CHAT_ASSISTANT');
  const [editingConfig, setEditingConfig] = useState<AiConfigItem>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_admin_ai_configs');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed[0];
      }
    } catch {}
    return FALLBACK_AI_CONFIGS[0];
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadData = async () => {
    setIsLoading(true);
    try {
      const res = await adminService.getAiGovernanceData();
      if (res.configs && res.configs.length > 0) {
        setConfigs(res.configs);
        try {
          localStorage.setItem('smartmeal_admin_ai_configs', JSON.stringify(res.configs));
        } catch {}
        const found = res.configs.find((c) => c.FeatureCode === selectedCode) || res.configs[0];
        setEditingConfig(found);
      }
      if (res.logs) setLogs(res.logs);
      if (res.stats) setStats(res.stats);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSelectFeature = (cfg: AiConfigItem) => {
    setSelectedCode(cfg.FeatureCode);
    setEditingConfig({ ...cfg });
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await adminService.updateAiConfig({
        featureCode: editingConfig.FeatureCode,
        modelName: editingConfig.ModelName,
        temperature: Number(editingConfig.Temperature),
        dailyQuotaPerUser: Number(editingConfig.DailyQuotaPerUser),
        strictAllergenGuard: Boolean(editingConfig.StrictAllergenGuard),
        systemPromptTemplate: editingConfig.SystemPromptTemplate,
        isEnabled: Boolean(editingConfig.IsEnabled),
      });

      const updatedConfigs = configs.map((c) =>
        c.FeatureCode === editingConfig.FeatureCode ? { ...c, ...editingConfig } : c
      );
      setConfigs(updatedConfigs);
      try {
        localStorage.setItem('smartmeal_admin_ai_configs', JSON.stringify(updatedConfigs));
      } catch {}

      showToast(res.message || 'Đã lưu cấu hình AI & System Prompt vào SQL Server!');
      await loadData();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi lưu cấu hình AI');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-2xl bg-slate-900 text-white shadow-2xl flex items-center gap-2.5 text-xs font-bold border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center font-bold shadow-md shadow-indigo-500/20">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              Trung Tâm Giám Sát & Cấu Hình Trợ Lý AI
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                Gemini AI Governance
              </span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Quản lý System Prompt, hạn mức Quota/User, lớp khóa an toàn dị ứng và truy vết lịch sử gọi AI.
            </p>
          </div>
        </div>

        <button
          onClick={loadData}
          disabled={isLoading}
          className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-indigo-600' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {/* 2. 4 KPIs Giám sát AI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-indigo-700 flex items-center gap-1.5 uppercase">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            Tổng Lượt Gọi AI
          </div>
          <div className="text-2xl font-black text-slate-900">{stats.totalCalls} lượt</div>
          <div className="text-[10px] text-slate-400">Chat, Vét tủ & Quét bill OCR</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-violet-700 flex items-center gap-1.5 uppercase">
            <Zap className="w-3.5 h-3.5 text-violet-600" />
            Tổng Token Tiêu Thụ
          </div>
          <div className="text-2xl font-black text-violet-700">{stats.totalTokens.toLocaleString('vi-VN')}</div>
          <div className="text-[10px] text-slate-400">Model chuẩn: gemini-2.5-flash</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-sky-700 flex items-center gap-1.5 uppercase">
            <Clock className="w-3.5 h-3.5 text-sky-600" />
            Tốc Độ Phản Hồi TB
          </div>
          <div className="text-2xl font-black text-sky-700">{stats.avgResponseMs} ms</div>
          <div className="text-[10px] text-slate-400">Độ trễ thấp thời gian thực</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-2xs space-y-1">
          <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1.5 uppercase">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Chặn Dị Ứng Tự Động
          </div>
          <div className="text-2xl font-black text-emerald-700">{stats.safetySwaps} phiên</div>
          <div className="text-[10px] text-emerald-600/80">Bảo vệ an toàn y khoa 100%</div>
        </div>
      </div>

      {/* 3. Cấu hình 3 Luồng AI & System Prompt */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Cột trái: Danh sách 3 Engine AI */}
        <div className="lg:col-span-4 space-y-3">
          {configs.map((cfg) => {
            const isSelected = cfg.FeatureCode === editingConfig.FeatureCode;
            return (
              <div
                key={cfg.FeatureCode}
                onClick={() => handleSelectFeature(cfg)}
                className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                  isSelected
                    ? 'bg-indigo-50/70 border-indigo-400 shadow-sm'
                    : 'bg-white border-slate-200/90 hover:border-indigo-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                    {cfg.FeatureCode}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      cfg.IsEnabled
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {cfg.IsEnabled ? '🟢 Đang bật' : '⚪ Tạm tắt'}
                  </span>
                </div>
                <h3 className="text-xs font-black text-slate-900">{cfg.FeatureName}</h3>
                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                  <span>Model: <strong className="text-slate-700">{cfg.ModelName}</strong></span>
                  <span>Quota: <strong className="text-indigo-700">{cfg.DailyQuotaPerUser} lượt/ngày</strong></span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Cột phải: Form chỉnh sửa System Prompt & Tham số AI */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 sm:p-6">
          <form onSubmit={handleSaveConfig} className="space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-black text-slate-900">
                  Cấu Hình Chi Tiết: {editingConfig.FeatureName}
                </h3>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingConfig.IsEnabled)}
                  onChange={(e) => setEditingConfig({ ...editingConfig, IsEnabled: e.target.checked })}
                  className="w-4 h-4 rounded text-emerald-600"
                />
                <span className="font-bold text-slate-700">Kích hoạt tính năng</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Phiên bản Model Gemini</label>
                <select
                  value={editingConfig.ModelName}
                  onChange={(e) => setEditingConfig({ ...editingConfig, ModelName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-mono font-bold"
                >
                  <option value="gemini-2.5-flash">gemini-2.5-flash (Tốc độ cao)</option>
                  <option value="gemini-2.5-pro">gemini-2.5-pro (Suy luận sâu)</option>
                  <option value="gemini-2.0-flash">gemini-2.0-flash (Tiết kiệm)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Độ sáng tạo (Temperature)</label>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  max="1"
                  value={editingConfig.Temperature}
                  onChange={(e) => setEditingConfig({ ...editingConfig, Temperature: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Giới hạn lượt gọi / User / Ngày</label>
                <input
                  type="number"
                  min="1"
                  max="500"
                  value={editingConfig.DailyQuotaPerUser}
                  onChange={(e) => setEditingConfig({ ...editingConfig, DailyQuotaPerUser: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold text-indigo-700"
                />
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <div className="font-bold text-emerald-950">Lớp Khóa Bảo Vệ Dị Ứng Kép (Strict Allergen Guard)</div>
                  <div className="text-[11px] text-emerald-700">
                    Bắt buộc kiểm tra đối chiếu bảng User_Allergies trước và sau khi AI sinh thực đơn.
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(editingConfig.StrictAllergenGuard)}
                onChange={(e) => setEditingConfig({ ...editingConfig, StrictAllergenGuard: e.target.checked })}
                className="w-4 h-4 rounded text-emerald-600 cursor-pointer"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <FileCode className="w-4 h-4 text-indigo-600" />
                System Prompt Gốc (Chỉ thị hệ thống cho AI)
              </label>
              <textarea
                rows={5}
                value={editingConfig.SystemPromptTemplate}
                onChange={(e) => setEditingConfig({ ...editingConfig, SystemPromptTemplate: e.target.value })}
                className="w-full p-3.5 rounded-2xl border border-slate-200 bg-slate-50 font-mono text-xs leading-relaxed text-slate-800 focus:bg-white focus:border-indigo-500 outline-hidden"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-xs shadow-md flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Đang lưu...' : 'Lưu Cấu Hình AI & System Prompt'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* 4. Nhật ký sử dụng AI */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-600" />
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
              Nhật Ký Truy Vấn AI Thời Gian Thực (AI Usage Logs)
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">{logs.length} phiên gần nhất</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                <th className="py-3 px-4">Thời Gian</th>
                <th className="py-3 px-3">Người Dùng</th>
                <th className="py-3 px-3">Luồng AI</th>
                <th className="py-3 px-4">Tóm Tắt Yêu Cầu & Kiểm Soát</th>
                <th className="py-3 px-3 text-right">Tokens / Tốc Độ</th>
                <th className="py-3 px-3 text-center">Trạng Thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.AiLogId} className="hover:bg-slate-50/80">
                  <td className="py-3 px-4 whitespace-nowrap text-slate-500 font-mono text-[11px]">
                    {new Date(log.CreatedAt).toLocaleString('vi-VN')}
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-slate-800">{log.UserFullName}</div>
                    <div className="text-[10px] text-slate-400">{log.UserEmail}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-mono font-bold text-[10px]">
                      {log.FeatureCode}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-700 max-w-md">
                    {log.PromptSummary}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-[11px] text-slate-600">
                    <strong>{log.TokensUsed}</strong> tok • {log.ResponseTimeMs}ms
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        log.SafetyBlocked || log.Status === 'SAFETY_SWAP'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {log.SafetyBlocked || log.Status === 'SAFETY_SWAP' ? '🛡️ Khử dị ứng' : '✅ Thành công'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
