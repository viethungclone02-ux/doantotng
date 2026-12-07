import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, 
  Upload, 
  Receipt, 
  Sparkles, 
  X, 
  CheckCircle2, 
  AlertTriangle, 
  Refrigerator, 
  Wallet, 
  RefreshCw, 
  FileText, 
  Trash2,
  SwitchCamera,
  Store,
  Layers,
  ArrowRight,
  Check,
  MapPin,
  Calendar,
  DollarSign,
  PackageCheck
} from 'lucide-react';
import { 
  ScannedReceiptResult, 
  ScannedReceiptItem, 
  scanReceiptImageWithGemini, 
  fileToBase64, 
  sampleBhxReceipt,
  sampleWinmartReceipt,
  sampleCoopReceipt
} from '../../services/receiptOcrService';
import { useApp } from '../../context/AppContext';
import { pantryService } from '../../services/pantryService';

interface ReceiptScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessSync?: (result: ScannedReceiptResult) => void;
}

export const ReceiptScannerModal: React.FC<ReceiptScannerModalProps> = ({
  isOpen,
  onClose,
  onSuccessSync,
}) => {
  const { currentUser, formatVND } = useApp();

  const [activeTab, setActiveTab] = useState<'upload' | 'camera'>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanStage, setScanStage] = useState<string>('');
  const [scanResult, setScanResult] = useState<ScannedReceiptResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncSuccessModal, setSyncSuccessModal] = useState<any | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Dừng camera khi đóng modal hoặc đổi tab
  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setIsCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen || activeTab !== 'camera') {
      stopCamera();
    }
  }, [isOpen, activeTab]);

  // Khởi động Camera chụp hóa đơn
  const startCamera = async () => {
    setErrorMsg(null);
    stopCamera();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsCameraActive(true);
    } catch (err: any) {
      console.warn('Lỗi mở camera:', err);
      setErrorMsg('Không thể mở camera. Vui lòng cấp quyền máy ảnh trên trình duyệt hoặc dùng tính năng Tải ảnh.');
      setIsCameraActive(false);
    }
  };

  // Chụp hóa đơn trực tiếp từ luồng Camera
  const handleCaptureFromCamera = async () => {
    if (!videoRef.current) return;

    try {
      const video = videoRef.current;
      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      const base64Data = dataUrl.split(',')[1];

      setPreviewUrl(dataUrl);
      stopCamera();
      await processImageWithGemini(base64Data, 'image/jpeg');
    } catch (err: any) {
      setErrorMsg('Không thể chụp ảnh hóa đơn: ' + err.message);
    }
  };

  // Xử lý khi người dùng chọn file ảnh hóa đơn từ máy
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    const objUrl = URL.createObjectURL(file);
    setPreviewUrl(objUrl);
    setErrorMsg(null);
    setScanResult(null);

    try {
      const { data, mimeType } = await fileToBase64(file);
      await processImageWithGemini(data, mimeType);
    } catch (err: any) {
      setErrorMsg('Lỗi xử lý file ảnh: ' + err.message);
    }
  };

  // Gửi ảnh Base64 cho Gemini AI OCR chuyên đọc hóa đơn
  const processImageWithGemini = async (base64Data: string, mimeType: string) => {
    setIsScanning(true);
    setErrorMsg(null);
    setScanResult(null);

    try {
      setScanStage('Đang đọc từng dòng chữ in trên hóa đơn siêu thị...');
      await new Promise((r) => setTimeout(r, 600));

      setScanStage('Đang dịch các từ viết tắt siêu thị (BHX UC GA -> Ức gà phi lê CP)...');
      await new Promise((r) => setTimeout(r, 700));

      setScanStage('Đang tính hạn sử dụng và phân tách FOOD (Tủ lạnh) & HOUSEHOLD (Ví chợ)...');
      const result = await scanReceiptImageWithGemini(base64Data, mimeType);

      setScanResult(result);
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi khi quét hóa đơn. Vui lòng chụp rõ nét hơn.');
    } finally {
      setIsScanning(false);
      setScanStage('');
    }
  };

  // Nạp nhanh hóa đơn mẫu (Bách Hóa Xanh, WinMart, Co.opmart)
  const handleLoadSample = (sampleType: 'bhx' | 'winmart' | 'coop') => {
    setErrorMsg(null);
    setIsScanning(true);
    const target = sampleType === 'bhx' ? sampleBhxReceipt : sampleType === 'winmart' ? sampleWinmartReceipt : sampleCoopReceipt;
    setScanStage(`Đang phân tích hóa đơn mẫu ${target.storeName}...`);
    setTimeout(() => {
      setScanResult(target);
      setIsScanning(false);
      setScanStage('');
    }, 600);
  };

  // Xóa một món khỏi kết quả quét nếu người dùng không muốn cất
  const handleRemoveItem = (index: number) => {
    if (!scanResult) return;
    const newItems = [...scanResult.items];
    const removed = newItems.splice(index, 1)[0];
    
    const foodTotal = newItems
      .filter((it) => it.category === 'FOOD')
      .reduce((s, it) => s + it.price, 0);
    const householdTotal = newItems
      .filter((it) => it.category === 'HOUSEHOLD')
      .reduce((s, it) => s + it.price, 0);

    setScanResult({
      ...scanResult,
      items: newItems,
      foodTotalAmount: foodTotal,
      householdTotalAmount: householdTotal,
      totalBillAmount: foodTotal + householdTotal,
    });
  };

  // Cập nhật ngăn tủ lạnh cho từng món
  const handleUpdateItemCompartment = (index: number, compartment: 'CoolChiller' | 'Freezer' | 'DryPantry') => {
    if (!scanResult) return;
    const newItems = [...scanResult.items];
    newItems[index] = { ...newItems[index], compartment };
    setScanResult({ ...scanResult, items: newItems });
  };

  // Cập nhật số lượng
  const handleUpdateItemQuantity = (index: number, quantity: number) => {
    if (!scanResult) return;
    const newItems = [...scanResult.items];
    newItems[index] = { ...newItems[index], quantity: Math.max(1, quantity) };
    setScanResult({ ...scanResult, items: newItems });
  };

  // Cập nhật đơn vị
  const handleUpdateItemUnit = (index: number, unit: string) => {
    if (!scanResult) return;
    const newItems = [...scanResult.items];
    newItems[index] = { ...newItems[index], unit };
    setScanResult({ ...scanResult, items: newItems });
  };

  // Cập nhật số ngày hạn sử dụng
  const handleUpdateItemExpiry = (index: number, days: number) => {
    if (!scanResult) return;
    const newItems = [...scanResult.items];
    newItems[index] = { ...newItems[index], estimatedExpiryDays: Math.max(1, days) };
    setScanResult({ ...scanResult, items: newItems });
  };

  // Cập nhật tên/địa chỉ siêu thị
  const handleUpdateStoreName = (storeName: string) => {
    if (!scanResult) return;
    setScanResult({ ...scanResult, storeName });
  };

  // Cập nhật tiêu đề tóm tắt đợt chi tiêu
  const handleUpdateTransactionTitle = (transactionTitle: string) => {
    if (!scanResult) return;
    setScanResult({ ...scanResult, transactionTitle });
  };

  // Danh sách Thực phẩm và Đồ gia dụng
  const foodItems = scanResult?.items.filter((item) => item.category === 'FOOD') || [];
  const householdItems = scanResult?.items.filter((item) => item.category === 'HOUSEHOLD') || [];

  // Xác nhận lưu vào Tủ Lạnh Ảo, Cập nhật Bản Đồ Giá Store_Prices và Ghi Sổ Chi Tiêu
  const handleConfirmSync = async () => {
    if (!scanResult) return;
    setIsSyncing(true);

    setErrorMsg(null);
    try {
      const payload = {
        userId: currentUser?.userId,
        storeName: scanResult.storeName,
        receiptCode: scanResult.receiptCode,
        transactionTitle: scanResult.transactionTitle,
        transactionDate: scanResult.transactionDate,
        totalBillAmount: scanResult.totalBillAmount,
        foodTotalAmount: scanResult.foodTotalAmount,
        householdTotalAmount: scanResult.householdTotalAmount,
        foodItems: foodItems.map((f) => ({
          cleanName: f.cleanName,
          rawName: f.rawName,
          category: 'FOOD' as const,
          subCategory: f.subCategory,
          compartment: f.compartment || 'CoolChiller',
          quantity: Number(f.quantity) || 1,
          unit: f.unit || 'g',
          price: Number(f.price) || 0,
          estimatedExpiryDays: Number(f.estimatedExpiryDays) || 5,
        })),
        householdItems: householdItems.map((h) => ({
          cleanName: h.cleanName,
          rawName: h.rawName,
          category: 'HOUSEHOLD' as const,
          subCategory: h.subCategory,
          quantity: Number(h.quantity) || 1,
          unit: h.unit || 'cái',
          price: Number(h.price) || 0,
        })),
      };

      // 1. Đồng bộ trực tiếp lên Backend SQL Server (Virtual_Pantry_Items + Store_Prices + Budget_Transactions)
      const res = await pantryService.syncReceipt(payload);
      if (!res || !res.success) {
        throw new Error(res?.message || 'Đồng bộ hóa đơn thất bại.');
      }

      // 2. Phát sự kiện để AppContext, Tủ lạnh, So sánh giá và Sổ chi tiêu đồng bộ tức thì từ SQL Server
      window.dispatchEvent(new CustomEvent('smartmeal_receipt_synced', { detail: res.data }));

      // 3. Kích hoạt callback onSuccessSync
      onSuccessSync?.(scanResult);

      setSyncSuccessModal({
        pantryCount: res.data?.pantryItemsSaved ?? foodItems.length,
        pricesUpdated: res.data?.storePricesUpdated ?? foodItems.length,
        householdCount: householdItems.length,
        storeName: res.data?.storeName || scanResult.storeName,
        totalBill: res.data?.totalBillAmount ?? scanResult.totalBillAmount,
        foodTotal: scanResult.foodTotalAmount,
        householdTotal: scanResult.householdTotalAmount,
        message: res.message || 'Đồng bộ dữ liệu hóa đơn thành công!',
      });
    } catch (err: any) {
      console.error('Lỗi khi đồng bộ hóa đơn lên Backend:', err);
      setErrorMsg(
        err?.message ||
          'Không thể đồng bộ hóa đơn vào cơ sở dữ liệu. Vui lòng kiểm tra Backend API đang chạy và thử lại.'
      );
    } finally {
      setIsSyncing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
      <div className="bg-white w-full max-w-4xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] my-auto animate-in zoom-in-95 duration-200">
        
        {/* HEADER MODAL */}
        <div className="px-6 py-4.5 bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center text-white backdrop-blur-xs shadow-inner">
              <Receipt className="w-5 h-5 text-indigo-100" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-sm sm:text-base tracking-tight">
                  Quét Hóa Đơn Siêu Thị Tự Động (Gemini Vision OCR)
                </h3>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white/20 text-white border border-white/30">
                  Bill Scanner
                </span>
              </div>
              <p className="text-xs text-indigo-100 mt-0.5">
                Chuyên đọc hóa đơn giấy • Dịch tên viết tắt • Tách bạch <strong className="text-emerald-200">FOOD (Vào Tủ Lạnh)</strong> vs <strong className="text-amber-200">HOUSEHOLD (Chỉ Trừ Ví)</strong>
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="w-9 h-9 rounded-xl hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* NỘI DUNG CHÍNH CUỘN ĐƯỢC */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto flex-1 text-xs">

          {/* TAB CHUYỂN ĐỔI: TẢI ẢNH HÓA ĐƠN VS CHỤP CAMERA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-3 gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setActiveTab('upload');
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all cursor-pointer ${
                  activeTab === 'upload'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Upload className="w-4 h-4" />
                <span>1. Tải Ảnh Hóa Đơn Lên</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('camera');
                  startCamera();
                }}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold transition-all cursor-pointer ${
                  activeTab === 'camera'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Camera className="w-4 h-4" />
                <span>2. Chụp Hóa Đơn Bằng Camera</span>
              </button>
            </div>

            {/* MẪU HÓA ĐƠN 1-CLICK DÙNG ĐỂ DEMO */}
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">Thử hóa đơn mẫu:</span>
              <button
                type="button"
                onClick={() => handleLoadSample('bhx')}
                disabled={isScanning}
                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors whitespace-nowrap cursor-pointer"
              >
                Bách Hóa Xanh
              </button>
              <button
                type="button"
                onClick={() => handleLoadSample('winmart')}
                disabled={isScanning}
                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 transition-colors whitespace-nowrap cursor-pointer"
              >
                WinMart
              </button>
              <button
                type="button"
                onClick={() => handleLoadSample('coop')}
                disabled={isScanning}
                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 transition-colors whitespace-nowrap cursor-pointer"
              >
                Co.opmart
              </button>
            </div>
          </div>

          {/* TAB 1: TẢI ẢNH HÓA ĐƠN */}
          {activeTab === 'upload' && (
            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-indigo-200 hover:border-indigo-500 bg-indigo-50/30 hover:bg-indigo-50/70 rounded-3xl p-8 text-center cursor-pointer transition-all group"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*"
                  className="hidden"
                />

                <div className="w-14 h-14 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform shadow-xs">
                  <FileText className="w-7 h-7" />
                </div>

                <h4 className="text-sm font-bold text-slate-800">
                  📸 Chụp hoặc tải ảnh Hóa đơn Siêu thị / Phiếu tính tiền lên đây
                </h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                  Hỗ trợ toàn bộ hóa đơn in nhiệt hoặc hóa đơn VAT của <strong>WinMart, Bách Hóa Xanh, Co.opmart, Big C (GO!)</strong>. AI tự động đọc tên, định lượng và giá tiền.
                </p>

                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={isScanning}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    Chọn file ảnh hóa đơn từ máy...
                  </button>
                </div>
              </div>

              {previewUrl && (
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img src={previewUrl} alt="Preview" className="w-12 h-14 object-cover rounded-xl border border-slate-200 shadow-2xs" />
                    <div>
                      <p className="font-bold text-slate-800 text-xs">Ảnh hóa đơn đang phân tích</p>
                      <p className="text-[11px] text-slate-500">{selectedFile ? selectedFile.name : 'Ảnh hóa đơn siêu thị'}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setPreviewUrl(null);
                      setSelectedFile(null);
                      setScanResult(null);
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                    title="Xóa ảnh"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CAMERA CHỤP HÓA ĐƠN TRỰC TIẾP */}
          {activeTab === 'camera' && (
            <div className="space-y-4">
              <div className="relative bg-slate-900 rounded-3xl overflow-hidden aspect-video sm:aspect-4/3 flex items-center justify-center border-2 border-indigo-400 shadow-xl max-h-[400px] mx-auto">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />

                {/* Khung căn chỉnh khổ giấy hóa đơn dọc chuẩn siêu thị */}
                <div className="absolute inset-x-12 sm:inset-x-28 inset-y-6 border-2 border-dashed border-emerald-400/90 rounded-2xl pointer-events-none flex flex-col justify-between p-3.5 bg-emerald-950/10 backdrop-blur-2xs">
                  <div className="flex justify-between">
                    <span className="w-5 h-5 border-t-4 border-l-4 border-emerald-400 rounded-tl-sm"></span>
                    <span className="w-5 h-5 border-t-4 border-r-4 border-emerald-400 rounded-tr-sm"></span>
                  </div>
                  <div className="text-center">
                    <span className="bg-slate-900/85 text-emerald-300 font-bold px-3 py-1.5 rounded-full text-[10px] border border-emerald-500/40 tracking-wider shadow-lg">
                      CĂN CHỈNH TỜ HÓA ĐƠN VÀO KHUNG VÀ GIỮ THẲNG
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="w-5 h-5 border-b-4 border-l-4 border-emerald-400 rounded-bl-sm"></span>
                    <span className="w-5 h-5 border-b-4 border-r-4 border-emerald-400 rounded-br-sm"></span>
                  </div>
                </div>

                {/* Đường laser quét tài liệu dọc hóa đơn */}
                <div className="absolute inset-x-12 sm:inset-x-28 top-8 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_16px_#34d399] animate-pulse pointer-events-none"></div>

                {/* Nút bấm điều khiển camera trên khung hình */}
                <div className="absolute bottom-4 inset-x-4 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleCaptureFromCamera}
                    disabled={isScanning || !isCameraActive}
                    className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold text-xs shadow-lg shadow-emerald-500/30 flex items-center gap-2 cursor-pointer disabled:opacity-50 active:scale-98"
                  >
                    <Camera className="w-4 h-4" />
                    <span>📸 Chụp Hóa Đơn & Đọc AI Ngay</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
                      setTimeout(startCamera, 100);
                    }}
                    className="p-2.5 rounded-2xl bg-white/20 hover:bg-white/30 text-white backdrop-blur-md transition-colors cursor-pointer"
                    title="Đổi camera trước/sau"
                  >
                    <SwitchCamera className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {!isCameraActive && (
                <div className="text-center py-2">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-white font-bold text-xs hover:bg-slate-900"
                  >
                    🎥 Bật lại Camera Chụp Hóa Đơn
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TRẠNG THÁI AI ĐANG BÓC TÁCH KÝ TỰ HÓA ĐƠN */}
          {isScanning && (
            <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-50 via-purple-50 to-violet-50 border border-indigo-200 text-center space-y-3 animate-in fade-in duration-200">
              <RefreshCw className="w-8 h-8 text-indigo-600 mx-auto animate-spin" />
              <div>
                <p className="font-bold text-indigo-950 text-sm">
                  SmartMeal Gemini AI OCR Đang Phân Tích Hóa Đơn Siêu Thị...
                </p>
                <p className="text-xs text-indigo-700 font-medium mt-1">
                  {scanStage || 'Đang xử lý dữ liệu...'}
                </p>
              </div>
            </div>
          )}

          {/* LỖI NẾU CÓ */}
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* KẾT QUẢ PHÂN TÁCH BẰNG AI: FOOD VS HOUSEHOLD */}
          {scanResult && !isScanning && (
            <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
              
              {/* Thẻ tóm tắt thông tin hóa đơn & Siêu thị */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-[260px]">
                  <div className="flex items-center gap-2">
                    <Store className="w-4 h-4 text-indigo-600 shrink-0" />
                    <input
                      type="text"
                      value={scanResult.storeName}
                      onChange={(e) => handleUpdateStoreName(e.target.value)}
                      className="font-black text-slate-900 text-sm bg-white border border-slate-300 rounded-lg px-2 py-0.5 w-full max-w-md focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                      title="Bấm để sửa tên/địa chỉ siêu thị nếu cần"
                    />
                    <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md shrink-0">
                      Hóa đơn hợp lệ
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-[11px] text-slate-500 pl-6">
                    <span>Ngày in bill: <strong className="text-slate-700">{scanResult.transactionDate}</strong></span>
                    {scanResult.receiptCode && (
                      <span>Mã bill: <strong className="text-slate-700">{scanResult.receiptCode}</strong></span>
                    )}
                  </div>
                  {scanResult.transactionTitle && (
                    <div className="flex items-center gap-2 pl-6 pt-1">
                      <span className="text-[10px] font-bold text-slate-500 whitespace-nowrap">🏷️ Tóm tắt chi tiêu:</span>
                      <input
                        type="text"
                        value={scanResult.transactionTitle}
                        onChange={(e) => handleUpdateTransactionTitle(e.target.value)}
                        className="font-bold text-slate-800 text-xs bg-white border border-slate-300 rounded-md px-2 py-0.5 w-full focus:ring-1 focus:ring-indigo-500 focus:outline-hidden"
                        title="Tiêu đề hiển thị trong Sổ chi tiêu"
                      />
                    </div>
                  )}
                </div>

                <div className="text-right">
                  <span className="text-[11px] text-slate-500 block">Tổng thanh toán:</span>
                  <span className="text-lg font-black text-indigo-700">{formatVND(scanResult.totalBillAmount)}</span>
                </div>
              </div>

              {/* BANNER BẢN ĐỒ GIÁ THỰC TẾ (CROWDSOURCED PRICE MAP) */}
              <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-emerald-50 border border-indigo-200 rounded-2xl p-3.5 flex items-start gap-3 shadow-2xs">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                  <Store className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-indigo-950 text-xs">
                      🗺️ Cập Nhật Tự Động "Bản Đồ Giá Thực Tế" (Store_Prices):
                    </span>
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                      Live Crowdsourcing
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Hệ thống sẽ cập nhật ngay các đơn giá mới nhất hôm nay tại <strong className="text-indigo-800 font-bold">{scanResult.storeName}</strong> vào cơ sở dữ liệu. Nhờ bạn quét hóa đơn, ứng dụng luôn biết chính xác hôm nay mua ức gà hay trứng ở <strong>Bách Hóa Xanh</strong> hay <strong>WinMart</strong> đang rẻ hơn mà Admin không phải đi từng siêu thị sửa giá bằng tay!
                  </p>
                </div>
              </div>

              {/* BỐ CỤC 2 CỘT TÁCH BẠCH HOÀN TOÀN: FOOD VS HOUSEHOLD */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* ===================== CỘT 1: THỰC PHẨM (FOOD -> CẤT VÀO TỦ LẠNH ẢO) ===================== */}
                <div className="rounded-2xl border-2 border-emerald-300/80 bg-emerald-50/40 p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-emerald-200/80 pb-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-500 text-white flex items-center justify-center font-bold shadow-xs">
                        <Refrigerator className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-emerald-950 text-xs">
                          1. Thực Phẩm (Cất vào Tủ Lạnh Ảo)
                        </h4>
                        <p className="text-[10px] text-emerald-700 font-medium">
                          Tự động chia ngăn & tính HSD • Bạn có thể chỉnh lại ngăn tùy ý
                        </p>
                      </div>
                    </div>

                    <span className="text-xs font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-lg border border-emerald-200">
                      {foodItems.length} món • {formatVND(scanResult.foodTotalAmount)}
                    </span>
                  </div>

                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {foodItems.map((item, idx) => (
                      <div key={idx} className="bg-white p-3.5 rounded-2xl border border-emerald-200 shadow-2xs space-y-2.5 hover:shadow-xs transition-shadow">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-slate-900 text-xs truncate">{item.cleanName}</p>
                            <p className="text-[10px] text-slate-400 italic truncate">Bill: {item.rawName}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-black text-emerald-700 text-xs bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                              {formatVND(item.price)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const realIdx = scanResult.items.indexOf(item);
                                if (realIdx >= 0) handleRemoveItem(realIdx);
                              }}
                              className="text-slate-300 hover:text-rose-500 transition-colors p-1"
                              title="Bỏ món này khỏi tủ lạnh"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* TÙY CHỈNH NGĂN TỦ LẠNH & SỐ LƯỢNG & HẠN DÙNG */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1.5 border-t border-slate-100">
                          {/* Bộ chọn ngăn tủ lạnh */}
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 block mb-1">
                              Ngăn Tủ Lạnh:
                            </label>
                            <select
                              value={item.compartment || 'CoolChiller'}
                              onChange={(e) => {
                                const realIdx = scanResult.items.indexOf(item);
                                if (realIdx >= 0) {
                                  handleUpdateItemCompartment(realIdx, e.target.value as any);
                                }
                              }}
                              className="w-full bg-slate-50 border border-emerald-300 rounded-xl px-2 py-1.5 font-bold text-slate-800 text-[11px] focus:ring-2 focus:ring-emerald-500 focus:outline-hidden cursor-pointer"
                            >
                              <option value="Freezer">❄️ Ngăn Đông (Thịt cá, đồ đông)</option>
                              <option value="CoolChiller">🥛 Ngăn Mát (Trứng sữa, đồ tươi)</option>
                              <option value="DryPantry">🧂 Ngăn Đồ Khô (Gia vị, gạo, mì)</option>
                            </select>
                          </div>

                          {/* Số lượng, đơn vị và Hạn dùng */}
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 block mb-1">
                              Định lượng & Hạn dùng:
                            </label>
                            <div className="flex items-center gap-1.5">
                              <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden bg-slate-50 px-2 py-1 flex-1">
                                <input
                                  type="number"
                                  min="1"
                                  value={item.quantity}
                                  onChange={(e) => {
                                    const realIdx = scanResult.items.indexOf(item);
                                    if (realIdx >= 0) {
                                      handleUpdateItemQuantity(realIdx, Number(e.target.value));
                                    }
                                  }}
                                  className="w-12 bg-transparent font-bold text-slate-800 text-xs focus:outline-hidden"
                                />
                                <span className="text-[10px] text-slate-500 font-medium">{item.unit}</span>
                              </div>

                              <div className="flex items-center gap-1 border border-amber-200 bg-amber-50 rounded-xl px-2 py-1 shrink-0">
                                <span className="text-[10px]">⏳</span>
                                <input
                                  type="number"
                                  min="1"
                                  max="365"
                                  value={item.estimatedExpiryDays || 3}
                                  onChange={(e) => {
                                    const realIdx = scanResult.items.indexOf(item);
                                    if (realIdx >= 0) {
                                      handleUpdateItemExpiry(realIdx, Number(e.target.value));
                                    }
                                  }}
                                  className="w-8 bg-transparent font-bold text-amber-900 text-xs focus:outline-hidden text-center"
                                />
                                <span className="text-[10px] text-amber-800 font-bold">ngày</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[10px] pt-1 text-slate-400">
                          <span className="text-emerald-700 font-semibold flex items-center gap-1">
                            <span>🗺️</span> Đơn giá thị trường: {formatVND(item.price)}/{item.unit}
                          </span>
                          <span className="font-medium text-slate-500">
                            {item.subCategory}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* ===================== CỘT 2: ĐỒ GIA DỤNG (HOUSEHOLD -> CHỈ TRỪ VÍ NGÂN SÁCH) ===================== */}
                <div className="rounded-2xl border-2 border-amber-300/80 bg-amber-50/40 p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-amber-200/80 pb-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold shadow-xs">
                        <Wallet className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-amber-950 text-xs">
                          2. Đồ Gia Dụng & Sản Phẩm Tiêu Dùng
                        </h4>
                        <p className="text-[10px] text-amber-700 font-medium">
                          Hóa mỹ phẩm, vệ sinh • Đã lọc riêng, chỉ ghi vào Sổ chi tiêu
                        </p>
                      </div>
                    </div>

                    <span className="text-xs font-black bg-amber-100 text-amber-800 px-2 py-0.5 rounded-lg border border-amber-200">
                      {householdItems.length} món • {formatVND(scanResult.householdTotalAmount)}
                    </span>
                  </div>

                  {householdItems.length === 0 ? (
                    <div className="text-center py-12 text-slate-400 italic text-xs">
                      Không có mặt hàng gia dụng trong hóa đơn này.
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                      {householdItems.map((item, idx) => (
                        <div key={idx} className="bg-white/90 p-3.5 rounded-2xl border border-amber-100 shadow-2xs space-y-2 opacity-95 relative group">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-bold text-slate-900 text-xs">{item.cleanName}</p>
                              <p className="text-[10px] text-slate-400 line-through italic">{item.rawName}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-black text-amber-800 text-xs shrink-0">
                                {formatVND(item.price)}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const realIdx = scanResult.items.indexOf(item);
                                  if (realIdx >= 0) handleRemoveItem(realIdx);
                                }}
                                className="text-slate-300 hover:text-rose-500 transition-colors p-0.5"
                                title="Bỏ món này"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[10px] pt-1.5 border-t border-slate-50 text-slate-500">
                            <span className="bg-amber-100/70 text-amber-900 px-2 py-0.5 rounded-md font-medium">
                              {item.subCategory}
                            </span>
                            <span className="text-rose-600 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                              🚫 Không cất tủ lạnh • Ghi Sổ chi tiêu
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>

              {/* NÚT BẤM XÁC NHẬN CHÍNH */}
              <button
                type="button"
                onClick={handleConfirmSync}
                disabled={isSyncing}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-700 hover:to-indigo-700 text-white font-black text-xs sm:text-sm shadow-xl shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-99 disabled:opacity-50"
              >
                {isSyncing ? (
                  <>
                    <RefreshCw className="w-5 h-5 text-emerald-200 animate-spin" />
                    <span>Đang lưu hóa đơn &amp; cập nhật sổ chi tiêu...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-200" />
                    <span>
                      ✅ Xác Nhận: Cất {foodItems.length} Thực Phẩm Vào Tủ Lạnh & Cập Nhật Giá Siêu Thị & Trừ {formatVND(scanResult.totalBillAmount)} Vào Sổ Chi Tiêu
                    </span>
                  </>
                )}
              </button>

            </div>
          )}

        </div>

        {/* MODAL THÔNG BÁO HOÀN THÀNH XUẤT SẮC */}
        {syncSuccessModal && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-lg w-full shadow-2xl border border-emerald-200 text-center space-y-4 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/30">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  🎉 ĐỒNG BỘ HÓA ĐƠN THÀNH CÔNG!
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Cơ sở dữ liệu SmartMealVN đã được cập nhật toàn diện
                </p>
              </div>

              <div className="bg-slate-50 rounded-2xl p-4 text-left space-y-2.5 border border-slate-200 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-slate-500">Siêu thị / Chi nhánh:</span>
                  <span className="font-bold text-slate-900">{syncSuccessModal.storeName}</span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-slate-500">🥦 Tủ Lạnh Ảo:</span>
                  <span className="font-bold text-emerald-700">+{syncSuccessModal.pantryCount} thực phẩm (Đã gắn ngăn & HSD)</span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-slate-500">🗺️ Bản Đồ Giá (Store_Prices):</span>
                  <span className="font-bold text-indigo-700">
                    Đã cập nhật {syncSuccessModal.pricesUpdated ?? syncSuccessModal.pantryCount} đơn giá hôm nay
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-slate-500">🧻 Đồ tiêu dùng (Lọc riêng):</span>
                  <span className="font-bold text-amber-700">{syncSuccessModal.householdCount} món ({formatVND(syncSuccessModal.householdTotal)})</span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-slate-700 font-bold">💰 Sổ chi tiêu tháng:</span>
                  <span className="font-black text-rose-700">-{formatVND(syncSuccessModal.totalBill)}</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setSyncSuccessModal(null);
                    setScanResult(null);
                    setPreviewUrl(null);
                    setSelectedFile(null);
                    onClose();
                  }}
                  className="sm:w-1/3 py-3 rounded-2xl border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-sm transition-colors cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSyncSuccessModal(null);
                    setScanResult(null);
                    setPreviewUrl(null);
                    setSelectedFile(null);
                    onClose();
                    window.dispatchEvent(
                      new CustomEvent('smartmeal_navigate_tab', { detail: 'virtual-pantry' })
                    );
                  }}
                  className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-sm shadow-md transition-all cursor-pointer"
                >
                  Tuyệt Vời, Đóng &amp; Xem Tủ Lạnh!
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
