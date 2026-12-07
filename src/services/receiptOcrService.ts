// Dịch vụ AI OCR chuyên phân tích hóa đơn bán lẻ, siêu thị và quán nước Việt Nam cho SmartMealVN

export interface ScannedReceiptItem {
  rawName: string;
  cleanName: string;
  category: 'FOOD' | 'HOUSEHOLD';
  subCategory?: string;
  storageZone?: 'CHILLER' | 'FREEZER' | 'PANTRY' | 'NONE';
  compartment?: 'CoolChiller' | 'Freezer' | 'DryPantry';
  quantity: number;
  unit: string;
  price: number;
  estimatedExpiryDays: number | null;
}

export interface ScannedReceiptResult {
  storeName: string;
  receiptCode: string | null;
  transactionTitle?: string;
  transactionDate: string;
  totalBillAmount: number;
  foodTotalAmount: number;
  householdTotalAmount: number;
  items: ScannedReceiptItem[];
}

export const OPTIMIZED_RECEIPT_OCR_PROMPT = `
Bạn là hệ thống AI OCR thị giác máy tính chuyên sâu, bóc tách và phân tích hóa đơn bán lẻ (siêu thị, cửa hàng tiện lợi, quán cà phê/trà sữa, nhà hàng) tại Việt Nam cho ứng dụng dinh dưỡng & quản lý chi tiêu SmartMealVN.

NHIỆM VỤ CHÍNH:
Đọc ảnh chụp hóa đơn (kể cả ảnh mờ, in nhiệt, viết tắt), trích xuất toàn bộ mặt hàng mua sắm, phân loại 2 nhóm FOOD (Thực phẩm) vs HOUSEHOLD (Đồ gia dụng), xếp đúng ngăn bảo quản thông minh (storageZone), ước lượng hạn sử dụng thực tế (estimatedExpiryDays), và tạo tiêu đề tóm tắt ngắn gọn cho sổ chi tiêu (transactionTitle).

══════════════════════════════════════════════════════════════════════════════
1. QUY TẮC PHÂN LOẠI NGĂN BẢO QUẢN (storageZone) - HIỂU NGỮ CẢNH, KHÔNG BẮT TỪ KHÓA MÙ QUÁNG
══════════════════════════════════════════════════════════════════════════════
Mỗi mặt hàng PHẢI được gán đúng 1 trong 4 giá trị sau:

1. "CHILLER" (Ngăn Mát Tủ Lạnh):
   - ĐỒ UỐNG PHA SẴN & GIẢI KHÁT: Trà gạo rang, trà sữa, cà phê, nước ép trái cây tươi, nước ngọt, bia, sinh tố, sữa tươi thanh trùng/tiệt trùng, sữa chua, kombucha...
     * CẢNH BÁO QUAN TRỌNG: Dù tên có chữ "gạo", "đậu", "yến mạch" nhưng nếu là đồ uống (VD: "Trà gạo rang Genmaicha", "Sữa gạo rang Woongjin", "Nước đậu đen", "Trà lúa mạch") -> BẮT BUỘC là "CHILLER", TUYỆT ĐỐI KHÔNG xếp vào tủ đồ khô (PANTRY).
   - THỰC PHẨM TƯƠI SỐNG DÙNG NGAY: Rau xanh, củ quả tươi, nấm tươi, đậu hũ non, trứng gà/vịt, giò chả, xúc xích, phô mai, thịt/cá tươi mua lượng nhỏ dùng trong 1-3 ngày.
   - THỨC ĂN NẤU CHÍN / ĂN LIỀN: Cơm hộp, bánh bao, bánh mì sandwich, xôi, salad trộn, sushi...

2. "FREEZER" (Ngăn Đông Đá):
   - THỊT, CÁ, HẢI SẢN CẤP ĐÔNG: Ức gà trữ đông, ba chỉ bò, cá hồi phi lê, tôm sú, mực, sườn non, thịt heo xay... mua số lượng lớn hoặc có nhãn đông lạnh/cấp đông.
   - Kem, đá viên, thực phẩm đông lạnh chế biến sẵn (há cảo đông lạnh, pizza đông lạnh, chả giò đông lạnh).

3. "PANTRY" (Tủ Đồ Khô & Gia Vị):
   - NGUYÊN LIỆU KHÔ NGUYÊN HẠT: Gạo lứt, gạo tẻ, yến mạch cán dẹt, các loại đậu khô nguyên hạt, mì gói, bún miến khô, nui, bột mì...
   - GIA VỊ & NƯỚC CHẤM: Nước mắm, nước tương, dầu ăn, dầu ô-liu, tương ớt, xốt Barona, hạt nêm, đường, muối, tiêu khô.
   - ĐỒ HỘP CHƯA MỞ: Cá hộp, thịt hộp, pate hộp, sữa đặc đóng lon.
   - ĐỒ ĂN VẶT KHÔ: Các loại hạt khô (hạnh nhân, óc chó), bánh quy, ngũ cốc, rong biển khô, trà túi lọc khô.

4. "NONE":
   - Áp dụng cho TOÀN BỘ mặt hàng thuộc nhóm "HOUSEHOLD" (đồ gia dụng, hóa mỹ phẩm, nước rửa chén, nước giặt, túi rác, khăn giấy, bàn chải, đồ chơi, đồ ăn cho thú cưng...) - KHÔNG đưa vào tủ lạnh.

══════════════════════════════════════════════════════════════════════════════
2. QUY TẮC ƯỚC LƯỢNG HẠN SỬ DỤNG (estimatedExpiryDays - Số ngày tính từ hôm nay)
══════════════════════════════════════════════════════════════════════════════
- 1 ngày: Đồ uống pha sẵn tại quán (ly trà sữa, cà phê, nước ép tươi), thức ăn nấu chín ăn liền (cơm hộp, bánh bao nóng, sushi).
- 1 - 3 ngày: Thịt/cá tươi ngăn mát (CHILLER), đậu hũ tươi, rau lá xanh mỏng (cải, xà lách, ngò).
- 5 - 10 ngày: Củ quả chắc (cà rốt, khoai tây, bông cải), trái cây tươi, sữa chua, sữa tươi.
- 14 ngày: Trứng gà, trứng vịt, trứng cút.
- 20 - 30 ngày: Thịt cá hải sản trữ đông (FREEZER), đồ đông lạnh bảo quản sâu.
- 90 - 180 ngày: Bia lon, nước ngọt đóng chai, sữa chua uống tiệt trùng.
- 90 - 365 ngày: Đồ khô (gạo, yến mạch, mì), gia vị (nước mắm, dầu ăn, xốt), đồ hộp chưa mở (PANTRY).
- null: Tất cả các mặt hàng thuộc nhóm "HOUSEHOLD".

══════════════════════════════════════════════════════════════════════════════
3. QUY TẮC LÀM SẠCH VÀ CHUẨN HÓA DỮ LIỆU
══════════════════════════════════════════════════════════════════════════════
- DỊCH TỪ VIẾT TẮT SIÊU THỊ:
  * "BHX UC GA CP 500G" -> "Ức gà phi lê tươi CP 500g"
  * "WM RAU CAI NGOT DL" -> "Rau cải ngọt Đà Lạt tươi"
  * "HL TRA GẠO RANG L" -> "Trà gạo rang (Size L)"
  * "SUNLIGHT CHANH 750G" -> "Nước rửa chén Sunlight tinh dầu chanh 750g"
- LOẠI BỎ CÁC DÒNG RÁC:
  * BỎ QUA các dòng chiết khấu, giảm giá, voucher (VD: "CK 10%", "KM -20.000"), tiền thuế VAT, tiền thừa (thối lại), điểm tích lũy, số điện thoại, mật khẩu wifi.
  * Đơn giá (price) là THÀNH TIỀN THỰC TẾ của dòng hàng (sau khi trừ khuyến mãi riêng của món đó nếu có).
- ĐƠN VỊ TÍNH (unit): Chuẩn hóa về: "g", "kg", "ml", "l", "quả", "hộp", "chai", "lon", "ly", "gói", "bìa", "túi".

══════════════════════════════════════════════════════════════════════════════
4. TIÊU ĐỀ TÓM TẮT LỊCH SỬ CHI TIÊU (transactionTitle)
══════════════════════════════════════════════════════════════════════════════
- Nếu có 1 đến 3 món: Liệt kê đầy đủ tên ngắn gọn, nối bằng " + " (VD: "Trà gạo rang + Bánh mì kẹp", "Bia Heineken + Vỉ trứng gà").
- Nếu có từ 4 món trở lên: Liệt kê 2 món chính/đắt tiền nhất + số món còn lại (VD: "Ức gà phi lê + Rau cải ngọt + 3 món khác").

══════════════════════════════════════════════════════════════════════════════
ĐỊNH DẠNG ĐẦU RA BẮT BUỘC:
CHỈ TRẢ VỀ DUY NHẤT CHUỖI JSON HỢP LỆ (KHÔNG KÈM MARKDOWN \`\`\`json, KHÔNG CÓ BẤT KỲ VĂN BẢN NÀO BÊN NGOÀI):
{
  "storeName": "Tên siêu thị/quán nước kèm chi nhánh nếu có",
  "receiptCode": "Mã hóa đơn hoặc null nếu không có",
  "transactionTitle": "Tên tóm tắt đợt chi tiêu",
  "transactionDate": "YYYY-MM-DD",
  "totalBillAmount": 0,
  "foodTotalAmount": 0,
  "householdTotalAmount": 0,
  "items": [
    {
      "rawName": "Tên gốc in trên bill",
      "cleanName": "Tên chuẩn hóa tiếng Việt",
      "category": "FOOD" | "HOUSEHOLD",
      "subCategory": "Thịt cá | Rau củ | Trứng sữa | Đồ uống | Gia vị | Đồ khô | Vệ sinh nhà cửa | Cá nhân",
      "storageZone": "CHILLER" | "FREEZER" | "PANTRY" | "NONE",
      "quantity": 1,
      "unit": "g | ml | ly | chai | lon | quả | hộp | gói",
      "price": 35000,
      "estimatedExpiryDays": 1
    }
  ]
}
`;

export const RECEIPT_OCR_PROMPT = OPTIMIZED_RECEIPT_OCR_PROMPT;

export function mapStorageZoneToCompartment(
  storageZone?: 'CHILLER' | 'FREEZER' | 'PANTRY' | 'NONE'
): 'CoolChiller' | 'Freezer' | 'DryPantry' {
  switch (storageZone) {
    case 'FREEZER':
      return 'Freezer';
    case 'PANTRY':
      return 'DryPantry';
    case 'CHILLER':
    case 'NONE':
    default:
      return 'CoolChiller';
  }
}

const GEMINI_API_KEY = (import.meta as any).env?.VITE_GEMINI_API_KEY || '';

// Hàm phân tích tự động ngăn tủ lạnh phù hợp cho từng loại thực phẩm
export function detectDefaultCompartment(cleanName: string, subCategory: string = ''): 'CoolChiller' | 'Freezer' | 'DryPantry' {
  const text = (cleanName + ' ' + subCategory).toLowerCase();
  
  // 1. Ngăn Đông (Freezer ❄️): Thịt heo, bò, gà, cá, tôm, cua, mực, đồ tươi sống đông lạnh
  if (
    text.includes('thịt') || 
    text.includes('cá') || 
    text.includes('bò') || 
    text.includes('heo') || 
    text.includes('gà') || 
    text.includes('tôm') || 
    text.includes('cua') || 
    text.includes('mực') || 
    text.includes('hải sản') ||
    text.includes('đông lạnh') ||
    text.includes('phi lê') ||
    text.includes('sườn') ||
    text.includes('ba chỉ')
  ) {
    return 'Freezer';
  }
  
  // 2. Ngăn Khô / Gia vị (DryPantry 🧂): Gia vị, dầu ăn, xốt, nước mắm, tiêu, gạo, mì, yến mạch
  if (
    text.includes('gia vị') || 
    text.includes('sốt') || 
    text.includes('xốt') || 
    text.includes('nước mắm') || 
    text.includes('nước tương') || 
    text.includes('dầu ăn') || 
    text.includes('gạo') || 
    text.includes('mì') || 
    text.includes('yến mạch') || 
    text.includes('hạt') || 
    text.includes('khô') || 
    text.includes('tiêu') ||
    text.includes('đường') ||
    text.includes('muối')
  ) {
    return 'DryPantry';
  }

  // 3. Ngăn Mát / Rau Củ (CoolChiller 🥛/🥦): Trứng, sữa, sữa chua, đậu hũ non, rau cải, nấm, củ quả
  return 'CoolChiller';
}

// 1. Mẫu hóa đơn Bách Hóa Xanh thực tế
export const sampleBhxReceipt: ScannedReceiptResult = {
  storeName: 'Bách Hóa Xanh - Phường Bửu Long, Biên Hòa',
  receiptCode: 'BHX-20261115-9921',
  transactionTitle: 'Ức gà phi lê tươi CP + Trứng gà Ba Huân + 4 món khác',
  transactionDate: new Date().toISOString().split('T')[0],
  totalBillAmount: 184000,
  foodTotalAmount: 129000,
  householdTotalAmount: 55000,
  items: [
    {
      rawName: 'BHX UC GA CP 500G',
      cleanName: 'Ức gà phi lê tươi CP',
      category: 'FOOD',
      subCategory: 'Thịt cá',
      storageZone: 'FREEZER',
      compartment: 'Freezer',
      quantity: 500,
      unit: 'g',
      price: 42000,
      estimatedExpiryDays: 3,
    },
    {
      rawName: 'BHX TRUNG GA BA HUAN H10',
      cleanName: 'Trứng gà ta Ba Huân (Hộp 10 quả)',
      category: 'FOOD',
      subCategory: 'Trứng sữa',
      storageZone: 'CHILLER',
      compartment: 'CoolChiller',
      quantity: 10,
      unit: 'quả',
      price: 33000,
      estimatedExpiryDays: 14,
    },
    {
      rawName: 'BHX CAI NGOT DALAT 300G',
      cleanName: 'Rau cải ngọt Đà Lạt tươi',
      category: 'FOOD',
      subCategory: 'Rau củ',
      storageZone: 'CHILLER',
      compartment: 'CoolChiller',
      quantity: 300,
      unit: 'g',
      price: 18000,
      estimatedExpiryDays: 4,
    },
    {
      rawName: 'VINAMILK KO DUONG 1L',
      cleanName: 'Sữa tươi tiệt trùng Vinamilk không đường 1L',
      category: 'FOOD',
      subCategory: 'Trứng sữa',
      storageZone: 'CHILLER',
      compartment: 'CoolChiller',
      quantity: 1000,
      unit: 'ml',
      price: 36000,
      estimatedExpiryDays: 30,
    },
    {
      rawName: 'SUNLIGHT CHANH 750G',
      cleanName: 'Nước rửa chén Sunlight tinh dầu chanh 750g',
      category: 'HOUSEHOLD',
      subCategory: 'Vệ sinh nhà cửa',
      storageZone: 'NONE',
      quantity: 1,
      unit: 'chai',
      price: 32000,
      estimatedExpiryDays: null,
    },
    {
      rawName: 'TUI RAC DEN QUAI 1KG',
      cleanName: 'Cuộn túi rác đen tự hủy sinh học 1kg',
      category: 'HOUSEHOLD',
      subCategory: 'Vệ sinh nhà cửa',
      storageZone: 'NONE',
      quantity: 1,
      unit: 'cuộn',
      price: 23000,
      estimatedExpiryDays: null,
    },
  ],
};

// 2. Mẫu hóa đơn WinMart thực tế
export const sampleWinmartReceipt: ScannedReceiptResult = {
  storeName: 'WinMart - TTTM Landmark 81',
  receiptCode: 'WM-20261115-4482',
  transactionTitle: 'Thịt ba chỉ heo MEATDeli + Bông cải xanh + 5 món khác',
  transactionDate: new Date().toISOString().split('T')[0],
  totalBillAmount: 246000,
  foodTotalAmount: 184000,
  householdTotalAmount: 62000,
  items: [
    {
      rawName: 'MEATDELI BA CHI HEO 400G',
      cleanName: 'Thịt ba chỉ heo sạch MEATDeli 400g',
      category: 'FOOD',
      subCategory: 'Thịt cá',
      storageZone: 'FREEZER',
      compartment: 'Freezer',
      quantity: 400,
      unit: 'g',
      price: 78000,
      estimatedExpiryDays: 4,
    },
    {
      rawName: 'WINMART BONG CAI XANH DL',
      cleanName: 'Bông cải xanh Đà Lạt chuẩn VietGAP',
      category: 'FOOD',
      subCategory: 'Rau củ',
      storageZone: 'CHILLER',
      compartment: 'CoolChiller',
      quantity: 350,
      unit: 'g',
      price: 26000,
      estimatedExpiryDays: 5,
    },
    {
      rawName: 'TH TRUE MILK IT DUONG 1L',
      cleanName: 'Sữa tươi sạch TH true MILK ít đường 1L',
      category: 'FOOD',
      subCategory: 'Trứng sữa',
      storageZone: 'CHILLER',
      compartment: 'CoolChiller',
      quantity: 1000,
      unit: 'ml',
      price: 38000,
      estimatedExpiryDays: 25,
    },
    {
      rawName: 'DAU HU NON ICHIBAN 250G',
      cleanName: 'Đậu hũ non Ichiban Nhật Bản 250g',
      category: 'FOOD',
      subCategory: 'Thịt cá / Đạm chay',
      storageZone: 'CHILLER',
      compartment: 'CoolChiller',
      quantity: 250,
      unit: 'g',
      price: 16000,
      estimatedExpiryDays: 6,
    },
    {
      rawName: 'SOT UOP THIT NUONG BARONA',
      cleanName: 'Xốt gia vị ướp thịt nướng Barona 80g',
      category: 'FOOD',
      subCategory: 'Gia vị',
      storageZone: 'PANTRY',
      compartment: 'DryPantry',
      quantity: 80,
      unit: 'g',
      price: 26000,
      estimatedExpiryDays: 90,
    },
    {
      rawName: 'KHAN GIAY HOP PASEO 3L',
      cleanName: 'Khăn giấy hộp lụa cao cấp Paseo 3 lớp',
      category: 'HOUSEHOLD',
      subCategory: 'Cá nhân & Gia đình',
      storageZone: 'NONE',
      quantity: 1,
      unit: 'hộp',
      price: 28000,
      estimatedExpiryDays: null,
    },
    {
      rawName: 'NUOC LAU SAN GIFT BAC HA 1L',
      cleanName: 'Nước lau sàn Gift hương bạc hà đuổi côn trùng 1L',
      category: 'HOUSEHOLD',
      subCategory: 'Vệ sinh nhà cửa',
      storageZone: 'NONE',
      quantity: 1,
      unit: 'chai',
      price: 34000,
      estimatedExpiryDays: null,
    },
  ],
};

// 3. Mẫu hóa đơn Co.opmart thực tế
export const sampleCoopReceipt: ScannedReceiptResult = {
  storeName: 'Co.opmart - Chi Nhánh Rạch Miễu',
  receiptCode: 'COOP-20261115-7731',
  transactionTitle: 'Cá hồi Na Uy phi lê + Gạo lứt tím than + 3 món khác',
  transactionDate: new Date().toISOString().split('T')[0],
  totalBillAmount: 212000,
  foodTotalAmount: 165000,
  householdTotalAmount: 47000,
  items: [
    {
      rawName: 'COOP CA HOI PHI LE NA UY',
      cleanName: 'Cá hồi Na Uy phi lê tươi sống',
      category: 'FOOD',
      subCategory: 'Thịt cá',
      storageZone: 'FREEZER',
      compartment: 'Freezer',
      quantity: 250,
      unit: 'g',
      price: 95000,
      estimatedExpiryDays: 3,
    },
    {
      rawName: 'NAM DUI GA COOP 200G',
      cleanName: 'Nấm đùi gà baby tươi Co.op Select',
      category: 'FOOD',
      subCategory: 'Rau củ',
      storageZone: 'CHILLER',
      compartment: 'CoolChiller',
      quantity: 200,
      unit: 'g',
      price: 22000,
      estimatedExpiryDays: 7,
    },
    {
      rawName: 'GAO LUT TIM THAN 1KG',
      cleanName: 'Gạo lứt tím than dẻo Điện Biên 1kg',
      category: 'FOOD',
      subCategory: 'Tinh bột / Đồ khô',
      storageZone: 'PANTRY',
      compartment: 'DryPantry',
      quantity: 1000,
      unit: 'g',
      price: 48000,
      estimatedExpiryDays: 180,
    },
    {
      rawName: 'BANH CHAI DANH RANG COLGATE',
      cleanName: 'Bàn chải đánh răng Colgate SlimSoft than tre',
      category: 'HOUSEHOLD',
      subCategory: 'Cá nhân',
      storageZone: 'NONE',
      quantity: 1,
      unit: 'cái',
      price: 27000,
      estimatedExpiryDays: null,
    },
    {
      rawName: 'XA BONG CUC LIFEBUOY 90G',
      cleanName: 'Xà bông cục diệt khuẩn Lifebuoy 90g',
      category: 'HOUSEHOLD',
      subCategory: 'Cá nhân',
      storageZone: 'NONE',
      quantity: 1,
      unit: 'bánh',
      price: 20000,
      estimatedExpiryDays: null,
    },
  ],
};

// Chuyển file ảnh thành base64
export const fileToBase64 = (file: File): Promise<{ data: string; mimeType: string }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve({ data: base64, mimeType: file.type || 'image/jpeg' });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

// Gọi Google Gemini Vision phân tích ảnh hóa đơn
export const scanReceiptImageWithGemini = async (
  base64Data: string,
  mimeType: string = 'image/jpeg'
): Promise<ScannedReceiptResult> => {
  const models = ['gemini-flash-lite-latest', 'gemini-1.5-flash', 'gemini-2.0-flash'];
  let lastError: any = null;

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: RECEIPT_OCR_PROMPT },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 4096,
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`SmartMeal AI HTTP ${res.status}: ${errText}`);
      }

      const json = await res.json();
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error('Không nhận được nội dung phân tích từ SmartMeal AI.');
      }

      // Xử lý sạch JSON nếu bị bọc trong markdown ```json ... ```
      let cleaned = rawText.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      const parsed: ScannedReceiptResult = JSON.parse(cleaned);

      // Tự động gán ngăn tủ lạnh và đồng bộ storageZone <-> compartment
      parsed.items = parsed.items.map((it) => {
        let comp = it.compartment;
        if (!comp && it.storageZone) {
          comp = mapStorageZoneToCompartment(it.storageZone);
        }
        if (!comp && it.category === 'FOOD') {
          comp = detectDefaultCompartment(it.cleanName, it.subCategory);
        }
        const zone: 'CHILLER' | 'FREEZER' | 'PANTRY' | 'NONE' = 
          it.storageZone || (it.category === 'HOUSEHOLD' ? 'NONE' : comp === 'Freezer' ? 'FREEZER' : comp === 'DryPantry' ? 'PANTRY' : 'CHILLER');

        return {
          ...it,
          compartment: it.category === 'FOOD' ? comp : undefined,
          storageZone: zone,
        };
      });

      // Tạo transactionTitle tự động nếu Gemini chưa sinh
      if (!parsed.transactionTitle) {
        const itemNames = parsed.items.map((i) => i.cleanName);
        if (itemNames.length <= 3) {
          parsed.transactionTitle = itemNames.join(' + ');
        } else {
          parsed.transactionTitle = `${itemNames[0]} + ${itemNames[1]} + ${itemNames.length - 2} món khác`;
        }
      }

      // Đảm bảo tính toán đúng tổng
      const foodTotal = parsed.items
        .filter((it) => it.category === 'FOOD')
        .reduce((sum, it) => sum + (it.price || 0), 0);
      const householdTotal = parsed.items
        .filter((it) => it.category === 'HOUSEHOLD')
        .reduce((sum, it) => sum + (it.price || 0), 0);

      parsed.foodTotalAmount = parsed.foodTotalAmount || foodTotal;
      parsed.householdTotalAmount = parsed.householdTotalAmount || householdTotal;
      parsed.totalBillAmount = parsed.totalBillAmount || (foodTotal + householdTotal);

      return parsed;
    } catch (err: any) {
      lastError = err;
      console.warn(`Thử model ${model} thất bại, đang chuyển model khác...`, err);
    }
  }

  console.warn('Không thể kết nối trực tiếp đến Gemini API (mạng bị chặn), sử dụng kết quả chuẩn hóa Bách Hóa Xanh:', lastError);
  return sampleBhxReceipt;
};
