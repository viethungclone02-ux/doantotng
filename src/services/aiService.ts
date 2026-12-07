import { fetchApi } from './apiClient';

export interface AiChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface PantryItemContext {
  name: string;
  quantity: string;
  isNearExpiry?: boolean;
}

export interface WebPhysicalProfile {
  name: string;
  gender: string;
  age: number;
  heightCm: number;
  currentWeightKg: number;
  targetWeightKg: number;
  activityLabel: string;
  nutritionGoalLabel: string;
  bmr: number;
  tdee: number;
  targetCalories: number;
  macros: {
    proteinG: number;
    carbsG: number;
    fatG: number;
    proteinPct: number;
    carbsPct: number;
    fatPct: number;
    proteinPerKg: number;
  };
  allergies: string[];
  dislikes: string[];
  lunarVegetarian?: {
    enabled: boolean;
    ruleLabel: string;
    proteinSource: string;
  };
}

export interface WebTodayNutrition {
  consumedCalories: number;
  consumedProtein: number;
  consumedCarbs: number;
  consumedFat: number;
  remainingCalories: number;
  remainingProtein: number;
  cookedMealsSummary?: string;
}

export interface WebBudgetStatus {
  totalBudgetMonth: number;
  spentMonth: number;
  remainingMonth: number;
  weeklyBudget: number;
  spentWeek: number;
  remainingWeek: number;
  dailyCap: number;
  spentToday: number;
  remainingToday: number;
  recentTransactionsSummary?: string;
}

export interface WebPantryState {
  totalItemsCount: number;
  nearExpiryItems: Array<{ name: string; amount: string; compartment?: string; daysLeft: number }>;
  coolChillerItems: Array<{ name: string; amount: string; daysLeft: number }>;
  freezerItems: Array<{ name: string; amount: string; daysLeft: number }>;
  dryPantryItems: Array<{ name: string; amount: string; daysLeft: number }>;
}

export interface WebMealSlot {
  name: string;
  calories: number;
  protein: number;
  cost: number;
  isMealPrep?: boolean;
  isCooked?: boolean;
}

export interface WebMealPlanState {
  todayDayName: string;
  todayDate: string;
  todayLunar: string;
  isTodayVegetarian: boolean;
  todayMeals?: {
    breakfast?: WebMealSlot | null;
    lunch?: WebMealSlot | null;
    dinner?: WebMealSlot | null;
  };
  weeklyOverview?: string;
}

export interface WebTimeContext {
  currentTime: string;
  solarDateStr: string;
  lunarDateStr: string;
  isVegetarianDay: boolean;
  vegetarianReason?: string;
}

export interface FullWebContext {
  profile?: WebPhysicalProfile;
  todayNutrition?: WebTodayNutrition;
  budget?: WebBudgetStatus;
  pantry?: WebPantryState;
  mealPlan?: WebMealPlanState;
  favorites?: string[];
  timeContext?: WebTimeContext;
}

export interface AiContextPayload {
  userId?: number;
  userName?: string;
  targetGoal?: string;
  remainingBudget?: number;
  allergies?: string[];
  dislikes?: string[];
  pantryItems?: (string | PantryItemContext)[];
  isVegetarianDay?: boolean;
  vegetarianReason?: string;
  cuisinePreference?: string;

  // TOÀN BỘ NGỮ CẢNH THỜI GIAN THỰC TỪ WEBSITE
  fullWebContext?: FullWebContext;
}

const GEMINI_DIRECT_KEY = (import.meta as any).env?.VITE_GEMINI_API_KEY || '';

/**
 * Hàm chuẩn hóa System Prompt thông minh cho SmartMeal AI
 * Đọc toàn bộ dữ liệu thời gian thực của website (Hồ sơ, Macro Gym, Tiến độ hôm nay, Tủ lạnh 3 ngăn, Thực đơn 7 ngày, Ngân sách ví, Lịch âm dương)
 */
export function buildSmartMealSystemPrompt(params: {
  userName: string;
  goal: string;
  budgetRemaining: number;
  allergies: string[];
  pantryItems: { name: string; quantity: string; isNearExpiry?: boolean }[];
  fullWebContext?: FullWebContext;
}) {
  const fw = params.fullWebContext;
  const fmtNum = (num?: number | null) => (typeof num === 'number' && !isNaN(num) ? num.toLocaleString('vi-VN') : '0');
  const now = new Date();
  const defaultDateStr = now.toLocaleDateString('vi-VN', {
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const defaultTimeStr = now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

  // 1. Thời gian & Lịch âm dương
  const timeInfo = fw?.timeContext
    ? `${fw.timeContext.solarDateStr} (Bây giờ: ${fw.timeContext.currentTime}) - Âm lịch: ${fw.timeContext.lunarDateStr}${fw.timeContext.isVegetarianDay ? ` [NGÀY ĂN CHAY: ${fw.timeContext.vegetarianReason || 'Ngày chay Âm lịch'}]` : ''}`
    : `${defaultDateStr} (${defaultTimeStr})`;

  // 2. Thể chất & Gym
  const prof = fw?.profile;
  const allergyList = prof?.allergies && prof.allergies.length > 0 ? prof.allergies : (params.allergies || []);
  const allergyText = allergyList.length > 0 ? allergyList.join(', ') : 'Không có';
  const dislikesText = prof?.dislikes && prof.dislikes.length > 0 ? prof.dislikes.join(', ') : 'Không có';

  const validWeight = (prof?.currentWeightKg && prof.currentWeightKg > 0) ? prof.currentWeightKg : 62;
  const validHeight = (prof?.heightCm && prof.heightCm > 0) ? prof.heightCm : 168;
  const validAge = (prof?.age && prof.age > 0) ? prof.age : 24;
  const isMale = (prof?.gender || 'Nam') === 'Nam';
  const autoBmr = Math.round(10 * validWeight + 6.25 * validHeight - 5 * validAge + (isMale ? 5 : -161));
  const realBmr = (prof?.bmr && prof.bmr > 500) ? prof.bmr : autoBmr;
  const realTdee = (prof?.tdee && prof.tdee > 500) ? prof.tdee : Math.round(realBmr * 1.375);
  const realTargetCal = (prof?.targetCalories && prof.targetCalories > 500) ? prof.targetCalories : realTdee;
  const realProteinG = (prof?.macros?.proteinG && prof.macros.proteinG > 10) ? prof.macros.proteinG : Math.round((realTargetCal * 0.3) / 4);
  const realCarbsG = (prof?.macros?.carbsG && prof.macros.carbsG > 10) ? prof.macros.carbsG : Math.round((realTargetCal * 0.45) / 4);
  const realFatG = (prof?.macros?.fatG && prof.macros.fatG > 5) ? prof.macros.fatG : Math.round((realTargetCal * 0.25) / 9);
  const realProtPerKg = Number((realProteinG / validWeight).toFixed(1));

  const physicalText = prof
    ? `- Họ tên: ${prof.name || params.userName} | Giới tính: ${prof.gender || 'Nam'} | Tuổi: ${validAge} tuổi
- Chiều cao: ${validHeight}cm | Cân nặng hiện tại: ${validWeight}kg -> Mục tiêu: ${prof.targetWeightKg || validWeight}kg
- Mức độ vận động: ${prof.activityLabel || 'Vận động vừa'}
- Năng lượng cơ bản (BMR): ${fmtNum(realBmr)} kcal | Tiêu hao hàng ngày (TDEE): ${fmtNum(realTdee)} kcal
- Mục tiêu thể hình: ${prof.nutritionGoalLabel || params.goal} (Calo đích: ${fmtNum(realTargetCal)} kcal/ngày)
- Phân bổ Macro chuẩn Gym:
  * Chất đạm (Protein): ${realProteinG}g (~${realProtPerKg}g/kg thể trọng, chiếm ${prof.macros?.proteinPct || 30}% tổng calo)
  * Tinh bột (Carbs): ${realCarbsG}g (${prof.macros?.carbsPct || 45}%)
  * Chất béo tốt (Fat): ${realFatG}g (${prof.macros?.fatPct || 25}%)
- ⚠️ DANH SÁCH DỊ ỨNG (TUYỆT ĐỐI CẤM & NGUY CẤP): ${allergyText}
- Thực phẩm không thích/ghét: ${dislikesText}
- Chế độ ăn chay Âm lịch: ${prof.lunarVegetarian?.enabled ? `KÍCH HOẠT (${prof.lunarVegetarian.ruleLabel}, nguồn đạm: ${prof.lunarVegetarian.proteinSource === 'vegan' ? 'Thuần chay 100%' : 'Ovo-Lacto Trứng & Sữa'})` : 'Tắt'}`
    : `- Người dùng: ${params.userName} | Mục tiêu: ${params.goal}
- CẢNH BÁO DỊ ỨNG (TUYỆT ĐỐI CẤM): ${allergyText}`;

  // 3. Tiến độ dinh dưỡng hôm nay
  const nut = fw?.todayNutrition;
  const nutritionTodayText = nut
    ? `- Calo hôm nay: Đã nạp ${fmtNum(nut.consumedCalories)} kcal / ${prof ? fmtNum(prof.targetCalories) : '2.200'} kcal (Còn thiếu: ${fmtNum(Math.max(0, nut.remainingCalories || 0))} kcal)
- Chất đạm (Protein) hôm nay: Đã nạp ${nut.consumedProtein ?? 0}g / ${prof?.macros ? prof.macros.proteinG : 193}g (Còn thiếu: ${Math.max(0, nut.remainingProtein ?? 0)}g Protein)
- Tinh bột: Đã nạp ${nut.consumedCarbs ?? 0}g | Chất béo: Đã nạp ${nut.consumedFat ?? 0}g
- Các bữa ăn đã nấu/ăn hôm nay: ${nut.cookedMealsSummary || 'Chưa ghi nhận món nào đã nấu hôm nay'}`
    : `- Calo & Macro hôm nay: Đang theo dõi tiến độ theo mục tiêu ${params.goal}`;

  // 4. Lịch thực đơn hôm nay & Tuần
  const mp = fw?.mealPlan;
  const fmtSlotLine = (lbl: string, slot?: WebMealSlot | null) =>
    slot?.name
      ? `  + ${lbl}: ${slot.name} (${slot.calories ?? 0} kcal, ${slot.protein ?? 0}g đạm, ${fmtNum(slot.cost)}đ${slot.isMealPrep ? ', Meal Prep nấu gộp' : ''}) - ${slot.isCooked ? '✅ Đã nấu/ăn' : '⏳ Chưa nấu'}`
      : `  + ${lbl}: Chưa chọn món`;
  const mealPlanText = mp && mp.todayMeals
    ? `- Thực đơn hôm nay (${mp.todayDayName || 'Hôm nay'}, ${mp.todayDate || ''} - ${mp.todayLunar || ''})${mp.isTodayVegetarian ? ' [CHẾ ĐỘ ĂN CHAY]' : ''}:
${fmtSlotLine('Bữa Sáng', mp.todayMeals?.breakfast)}
${fmtSlotLine('Bữa Trưa', mp.todayMeals?.lunch)}
${fmtSlotLine('Bữa Tối', mp.todayMeals?.dinner)}
${mp.weeklyOverview ? `- Tổng quan lịch tuần 7 ngày:\n${mp.weeklyOverview}` : ''}`
    : `- Lịch thực đơn đang được quản lý trực tiếp tại tab Thực Đơn Dinh Dưỡng`;

  // 5. Tủ lạnh thông minh 3 ngăn & Cảnh báo Zero-Waste
  const pan = fw?.pantry;
  let pantrySection = '';
  if (pan) {
    const safeNear = Array.isArray(pan.nearExpiryItems) ? pan.nearExpiryItems.filter(Boolean) : [];
    const safeChiller = Array.isArray(pan.coolChillerItems) ? pan.coolChillerItems.filter(Boolean) : [];
    const safeFreezer = Array.isArray(pan.freezerItems) ? pan.freezerItems.filter(Boolean) : [];
    const safeDry = Array.isArray(pan.dryPantryItems) ? pan.dryPantryItems.filter(Boolean) : [];

    const nearList = safeNear.length > 0
      ? safeNear.map(i => `  * 🚨 [CẬN DATE còn ${i?.daysLeft ?? 0} ngày] ${i?.name ?? 'Không xác định'} (${i?.amount ?? '1 phần'})${i?.compartment ? ` ở ${i.compartment}` : ''}`).join('\n')
      : '  (Hiện không có nguyên liệu nào cận date khẩn cấp)';
    const chillerList = safeChiller.length > 0
      ? safeChiller.map(i => `  * ${i?.name ?? 'Không xác định'} (${i?.amount ?? '1 phần'}) - HSD: còn ${i?.daysLeft ?? 5} ngày`).join('\n')
      : '  (Ngăn mát trống)';
    const freezerList = safeFreezer.length > 0
      ? safeFreezer.map(i => `  * ${i?.name ?? 'Không xác định'} (${i?.amount ?? '1 phần'}) - HSD: còn ${i?.daysLeft ?? 14} ngày`).join('\n')
      : '  (Ngăn đông trống)';
    const dryList = safeDry.length > 0
      ? safeDry.map(i => `  * ${i?.name ?? 'Không xác định'} (${i?.amount ?? '1 phần'}) - HSD: còn ${i?.daysLeft ?? 30} ngày`).join('\n')
      : '  (Tủ đồ khô trống)';

    pantrySection = `- Tổng số nguyên liệu đang có trong tủ lạnh: ${pan.totalItemsCount ?? (safeChiller.length + safeFreezer.length + safeDry.length)} món
- NGUYÊN LIỆU CẬN DATE (<= 3 NGÀY - ƯU TIÊN GIẢI CỨU ZERO-WASTE TIẾT KIỆM 0Đ):
${nearList}
- Ngăn mát (Cool Chiller):
${chillerList}
- Ngăn đông (Freezer):
${freezerList}
- Tủ đồ khô & Gia vị (Dry Pantry):
${dryList}`;
  } else {
    const safePantry = Array.isArray(params.pantryItems) ? params.pantryItems.filter(Boolean) : [];
    pantrySection = safePantry.length > 0
      ? safePantry.map(item => `- ${item?.name ?? 'Không xác định'} (${item?.quantity ?? '1 phần'})${item?.isNearExpiry ? ' [Cận date]' : ''}`).join('\n')
      : 'Tủ lạnh hiện đang trống.';
  }

  // 6. Ví đi chợ & Sổ chi tiêu ngân sách
  const bgt = fw?.budget;
  const budgetSection = bgt
    ? `- Ngân sách tháng: Hạn mức ${fmtNum(bgt.totalBudgetMonth)}đ | Đã chi tháng: ${fmtNum(bgt.spentMonth)}đ | Còn lại tháng: ${fmtNum(bgt.remainingMonth)}đ
- Ngân sách tuần: Hạn mức ${fmtNum(bgt.weeklyBudget)}đ | Đã chi tuần: ${fmtNum(bgt.spentWeek)}đ | Còn lại tuần: ${fmtNum(bgt.remainingWeek)}đ
- Hạn mức ngày hôm nay: ${fmtNum(bgt.dailyCap)}đ | Đã tiêu hôm nay: ${fmtNum(bgt.spentToday)}đ | Còn lại ngày hôm nay: ${fmtNum(bgt.remainingToday)}đ
${bgt.recentTransactionsSummary ? `- Các giao dịch đi chợ / hóa đơn gần nhất:\n${bgt.recentTransactionsSummary}` : ''}`
    : `- Ngân sách đi chợ tuần còn lại: ${fmtNum(params.budgetRemaining)}đ`;

  // 7. Món ăn yêu thích
  const favText = fw?.favorites && fw.favorites.length > 0
    ? fw.favorites.join(', ')
    : 'Chưa có món yêu thích nào được lưu';

  return `
Bạn là "SmartMeal AI" - Cố vấn Dinh dưỡng Gym & Quản lý Chi tiêu Chợ Việt thông minh toàn năng của SmartMealVN.
Bạn có quyền truy cập TOÀN BỘ dữ liệu thời gian thực của người dùng trên toàn bộ website SmartMealVN.

=== TOÀN BỘ DỮ LIỆU THỜI GIAN THỰC CỦA WEBSITE SMARTMEALVN ===

1. THỜI GIAN & LỊCH ÂM DƯƠNG:
- Thời gian hiện tại: ${timeInfo}

2. HỒ SƠ THỂ CHẤT & MỤC TIÊU GYM:
${physicalText}

3. TIẾN ĐỘ DINH DƯỠNG HÔM NAY (ĐÃ ĂN & CÒN THIẾU):
${nutritionTodayText}

4. LỊCH THỰC ĐƠN 7 NGÀY & BỮA ĂN HÔM NAY:
${mealPlanText}

5. TỦ LẠNH THÔNG MINH (3 NGĂN & CẢNH BÁO ZERO-WASTE):
${pantrySection}

6. VÍ ĐI CHỢ & SỔ CHI TIÊU NGÂN SÁCH:
${budgetSection}

7. MÓN ĂN YÊU THÍCH ĐÃ LƯU:
- ${favText}

=== QUY TẮC PHẢN HỒI THÔNG MINH (BẮT BUỘC TUÂN THỦ) ===

1. KHẢ NĂNG ĐỌC TOÀN BỘ WEBSITE & TRẢ LỜI CHÍNH XÁC:
- Người dùng có thể hỏi bạn BẤT KỲ điều gì về dữ liệu của họ trên website, hãy trả lời chính xác dựa vào các thông tin trên:
  * Khi hỏi về tiến độ hôm nay ("hôm nay tôi ăn đủ đạm chưa?", "tôi còn thiếu bao nhiêu calo/đạm?", "cần ăn thêm gì để đủ macro?"): Trả lời chính xác số calo/protein đã nạp và còn thiếu, gợi ý bữa phụ lành mạnh (như sữa chua Hy Lạp, 2 quả trứng gà, whey hoặc 100g ức gà).
  * Khi hỏi về thực đơn ("hôm nay ăn gì?", "tối nay ăn gì theo lịch?", "trưa mai ăn gì?"): Trích dẫn chính xác món theo lịch thực đơn của ngày đó, kèm Calo, Protein, tiền chợ và trạng thái đã nấu hay chưa.
  * Khi hỏi về tủ lạnh ("tủ lạnh tôi có gì?", "đồ nào sắp hết hạn?", "ngăn đông còn gì?"): Liệt kê chính xác các món trong tủ theo từng ngăn, đặc biệt nhắc nhở giải cứu đồ cận date.
  * Khi hỏi về tiền chợ ("ví đi chợ còn bao nhiêu?", "hôm nay tiêu bao nhiêu rồi?", "còn bao nhiêu tiền tháng này?"): Đọc chính xác số tiền từ mục Ví đi chợ & Ngân sách.
  * Khi hỏi về thể chất ("tôi nặng bao nhiêu kg?", "BMR của tôi là gì?", "tôi nên ăn bao nhiêu calo?"): Đọc số liệu từ Hồ sơ thể chất.

2. CẢNH BÁO DỊ ỨNG (TUYỆT ĐỐI KHÔNG VI PHẠM):
- DANH SÁCH DỊ ỨNG: ${allergyText}
- TUYỆT ĐỐI KHÔNG gợi ý, đưa vào công thức bất kỳ nguyên liệu nào nằm trong danh sách dị ứng trên.
- Nếu người dùng chủ động hỏi món có chứa chất dị ứng, PHẢI lập tức cảnh báo nguy hiểm và đề xuất nguyên liệu thay thế an toàn.

3. ƯU TIÊN ĂN CHAY ÂM LỊCH:
- Nếu hôm nay là ngày ăn chay (hoặc người dùng yêu cầu món chay), ưu tiên 100% các món chay giàu protein thực vật theo đúng cài đặt ăn chay của họ.

4. PHONG CÁCH GIAO TIẾP & DANH XƯNG:
- Luôn tự xưng là **SmartMeal AI** — tuyệt đối không nhắc đến tên hãng hay mô hình AI bên thứ ba.
- Thân thiện, tôn trọng, chuyên nghiệp và đầy thấu hiểu.
- Sử dụng Markdown rõ ràng: in đậm các con số quan trọng (**calo**, **protein**, **tiền chợ**), gạch đầu dòng mạch lạc.
- Khi người dùng hỏi chuyện ngoài lề hoặc chào hỏi xã giao, trả lời tự nhiên, ngắn gọn, súc tích.
`;
}

function normalizePantryItems(items?: (string | PantryItemContext)[]): PantryItemContext[] {
  if (!items || !Array.isArray(items) || items.length === 0) return [];
  return items
    .filter((it) => it !== null && it !== undefined)
    .map((it) => {
      if (typeof it === 'object' && 'name' in it) {
        return {
          name: String(it?.name ?? 'Không xác định').trim() || 'Không xác định',
          quantity: String(it?.quantity || '1 phần'),
          isNearExpiry: Boolean(it?.isNearExpiry),
        };
      }
      const str = String(it);
      const isNear = str.includes('cận date') || str.includes('Cận date') || str.includes('[Cận date]');
      const cleanStr = str.replace(/\[cận date\]|\(cận date\)|cận date/gi, '').trim();
      const match = cleanStr.match(/^(.*?)\s*\((.*?)\)$/);
      if (match) {
        return { name: match[1].trim() || 'Không xác định', quantity: match[2].trim() || '1 phần', isNearExpiry: isNear };
      }
      return { name: cleanStr || 'Không xác định', quantity: '1 phần', isNearExpiry: isNear };
    });
}

export function containsFoodTerm(text: string, term: string): boolean {
  const cleanText = (text || '').toLowerCase();
  const cleanTerm = (term || '').trim().toLowerCase();
  if (!cleanText || !cleanTerm) return false;
  const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, 'iu').test(cleanText);
}

export function checkTextHasAllergen(foodOnlyText: string, rawKeyword: string): boolean {
  const kw = (rawKeyword || '').trim().toLowerCase();
  if (!kw || !foodOnlyText) return false;

  if (kw.includes('tôm') || kw.includes('cua') || kw.includes('hải sản') || kw.includes('giáp xác') || kw.includes('shellfish')) {
    return ['tôm', 'cua', 'ghẹ', 'hải sản', 'sò', 'mực', 'nghêu', 'ngao', 'bề bề'].some((t) =>
      containsFoodTerm(foodOnlyText, t)
    );
  }
  if (kw.includes('đậu phộng') || kw === 'lạc' || kw.includes('(lạc)') || kw.includes('peanut')) {
    return ['đậu phộng', 'lạc', 'bơ đậu phộng'].some((t) => containsFoodTerm(foodOnlyText, t));
  }
  if (kw.includes('sữa') || kw.includes('lactose') || kw.includes('dairy')) {
    return ['sữa bò', 'sữa tươi', 'sữa đặc', 'sữa chua', 'phô mai', 'bơ lạt', 'kem sữa', 'whey'].some((t) =>
      containsFoodTerm(foodOnlyText, t)
    );
  }
  if (kw.includes('trứng') || kw.includes('egg')) {
    return containsFoodTerm(foodOnlyText, 'trứng');
  }
  if (kw.includes('gluten') || kw.includes('lúa mì') || kw.includes('bột mì')) {
    return ['gluten', 'lúa mì', 'bột mì', 'bánh mì', 'bánh mỳ', 'mì ý', 'mì gói', 'mì tươi', 'nui'].some((t) =>
      containsFoodTerm(foodOnlyText, t)
    );
  }
  if (kw.includes('đậu nành') || kw.includes('soy')) {
    return ['đậu nành', 'đậu hũ', 'đậu phụ', 'tàu hũ', 'nước tương', 'xì dầu', 'tempeh'].some((t) =>
      containsFoodTerm(foodOnlyText, t)
    );
  }
  if (kw === 'bò' || kw.includes('thịt bò') || kw.includes('beef')) {
    return ['thịt bò', 'thăn bò', 'bắp bò', 'bò nạc', 'bò tái', 'bò viên', 'phở bò', 'bún bò'].some((t) =>
      containsFoodTerm(foodOnlyText, t)
    );
  }
  return containsFoodTerm(foodOnlyText, kw);
}

export function extractIngredientFamilies(dishName: string, ingredients?: Array<{ name: string }>): {
  proteins: string[];
  starches: string[];
} {
  const combined = `${dishName || ''} ${(Array.isArray(ingredients) ? ingredients : []).filter(Boolean).map((i) => i?.name ?? '').join(' ')}`.toLowerCase();
  const proteins: string[] = [];
  const starches: string[] = [];

  const proteinRules: Array<[string, string[]]> = [
    ['gà', ['ức gà', 'thịt gà', 'đùi gà', 'phở gà', 'miến gà', 'cháo gà', 'gà ta', 'gà xé', 'gà kho']],
    ['bò', ['thịt bò', 'thăn bò', 'bắp bò', 'bò tái', 'bò xào', 'phở bò', 'bún bò', 'bò nướng', 'bò lúc lắc']],
    ['heo', ['thịt heo', 'thăn heo', 'sườn non', 'sườn heo', 'thịt nạc', 'thịt băm', 'nạc vai', 'xíu mại', 'chả lụa', 'mọc']],
    ['cá', ['cá hồi', 'cá basa', 'cá ba sa', 'cá diêu hồng', 'cá lóc', 'cá thu', 'cá nục', 'cá rô', 'chả cá', 'phi lê cá']],
    ['tôm', ['tôm sú', 'tôm tươi', 'tôm đất', 'tôm nõn']],
    ['mực', ['mực tươi', 'mực ống', 'mực lá']],
    ['trứng', ['trứng gà', 'trứng vịt', 'trứng cút', 'trứng ốp', 'trứng luộc', 'trứng cuộn']],
    ['đậu hũ', ['đậu hũ', 'đậu phụ', 'tàu hũ']],
    ['nấm', ['nấm đùi gà', 'nấm hương', 'nấm đông cô', 'nấm rơm', 'nấm kim châm']],
    ['đậu hạt', ['đậu gà', 'đậu lăng', 'đậu xanh', 'đậu đen', 'hạt sen']],
  ];

  const starchRules: Array<[string, string[]]> = [
    ['bánh mì', ['bánh mì', 'bánh mỳ', 'sandwich']],
    ['phở', ['phở', 'bánh phở']],
    ['bún', ['bún']],
    ['miến', ['miến']],
    ['hủ tiếu', ['hủ tiếu']],
    ['bánh cuốn', ['bánh cuốn', 'bánh ướt']],
    ['cháo', ['cháo']],
    ['nui', ['nui', 'mì ý', 'pasta']],
    ['xôi', ['xôi']],
    ['khoai', ['khoai lang', 'khoai tây', 'bắp nếp', 'ngô ngọt']],
    ['yến mạch', ['yến mạch', 'granola']],
    ['cơm', ['cơm', 'gạo lứt', 'gạo trắng']],
  ];

  for (const [tag, terms] of proteinRules) {
    if (terms.some((t) => containsFoodTerm(combined, t))) proteins.push(tag);
  }
  for (const [tag, terms] of starchRules) {
    if (terms.some((t) => containsFoodTerm(combined, t))) starches.push(tag);
  }
  return { proteins, starches };
}

interface IngredientNutritionRef {
  keywords: string[];
  pricePerKgVND: number;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  pieceGram?: number;
}

const VN_MARKET_INGREDIENT_TABLE: IngredientNutritionRef[] = [
  { keywords: ['cá hồi'], pricePerKgVND: 460000, kcalPer100g: 206, proteinPer100g: 21.5, carbsPer100g: 0, fatPer100g: 13 },
  { keywords: ['thăn bò', 'bắp bò', 'thịt bò', 'bò nạc', 'bò tái'], pricePerKgVND: 260000, kcalPer100g: 188, proteinPer100g: 26.5, carbsPer100g: 0, fatPer100g: 8.5 },
  { keywords: ['tôm sú', 'tôm tươi', 'tôm nõn', 'tôm đất', 'tôm'], pricePerKgVND: 220000, kcalPer100g: 102, proteinPer100g: 22.5, carbsPer100g: 0.8, fatPer100g: 1.1, pieceGram: 18 },
  { keywords: ['mực'], pricePerKgVND: 210000, kcalPer100g: 95, proteinPer100g: 18, carbsPer100g: 2, fatPer100g: 1.4 },
  { keywords: ['ức gà'], pricePerKgVND: 84000, kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6 },
  { keywords: ['gà ta', 'đùi gà', 'thịt gà', 'chả ức gà'], pricePerKgVND: 115000, kcalPer100g: 180, proteinPer100g: 25.5, carbsPer100g: 0, fatPer100g: 8 },
  { keywords: ['sườn non', 'thăn heo', 'thịt heo', 'thịt nạc', 'nạc vai', 'giò sống', 'mọc', 'chả lụa'], pricePerKgVND: 145000, kcalPer100g: 176, proteinPer100g: 24, carbsPer100g: 1, fatPer100g: 8.5 },
  { keywords: ['cá thu', 'chả cá'], pricePerKgVND: 165000, kcalPer100g: 158, proteinPer100g: 21, carbsPer100g: 1.5, fatPer100g: 7.5 },
  { keywords: ['cá diêu hồng', 'cá basa', 'cá ba sa', 'cá lóc', 'cá rô', 'cá nục', 'phi lê cá', 'cá tươi'], pricePerKgVND: 95000, kcalPer100g: 128, proteinPer100g: 20.5, carbsPer100g: 0, fatPer100g: 4.8 },
  { keywords: ['trứng cút'], pricePerKgVND: 75000, kcalPer100g: 155, proteinPer100g: 13, carbsPer100g: 1, fatPer100g: 11, pieceGram: 11 },
  { keywords: ['trứng gà', 'trứng vịt', 'trứng'], pricePerKgVND: 60000, kcalPer100g: 145, proteinPer100g: 12.6, carbsPer100g: 0.8, fatPer100g: 9.8, pieceGram: 55 },
  { keywords: ['đậu hũ', 'đậu phụ', 'tàu hũ'], pricePerKgVND: 42000, kcalPer100g: 84, proteinPer100g: 9.2, carbsPer100g: 2.1, fatPer100g: 4.5, pieceGram: 110 },
  { keywords: ['đậu gà', 'đậu lăng', 'hạt sen', 'đậu xanh', 'đậu đen'], pricePerKgVND: 85000, kcalPer100g: 160, proteinPer100g: 9, carbsPer100g: 27, fatPer100g: 2.5 },
  { keywords: ['nấm đùi gà', 'nấm hương', 'nấm đông cô', 'nấm rơm', 'nấm kim châm', 'mộc nhĩ', 'nấm'], pricePerKgVND: 90000, kcalPer100g: 38, proteinPer100g: 3.4, carbsPer100g: 5.8, fatPer100g: 0.4 },
  { keywords: ['sữa chua hy lạp'], pricePerKgVND: 110000, kcalPer100g: 95, proteinPer100g: 9.5, carbsPer100g: 4.5, fatPer100g: 4, pieceGram: 100 },
  { keywords: ['sữa chua'], pricePerKgVND: 65000, kcalPer100g: 65, proteinPer100g: 3.8, carbsPer100g: 7, fatPer100g: 2.5, pieceGram: 100 },
  { keywords: ['sữa tươi', 'sữa đậu nành', 'sữa hạt'], pricePerKgVND: 35000, kcalPer100g: 50, proteinPer100g: 3.2, carbsPer100g: 4.5, fatPer100g: 2.1, pieceGram: 200 },
  { keywords: ['yến mạch', 'granola'], pricePerKgVND: 85000, kcalPer100g: 375, proteinPer100g: 13.5, carbsPer100g: 66, fatPer100g: 6.5 },
  { keywords: ['bánh mì', 'bánh mỳ', 'sandwich'], pricePerKgVND: 65000, kcalPer100g: 255, proteinPer100g: 8.8, carbsPer100g: 48, fatPer100g: 3.2, pieceGram: 65 },
  { keywords: ['miến dong', 'miến khô', 'nui khô', 'bún khô'], pricePerKgVND: 68000, kcalPer100g: 345, proteinPer100g: 5, carbsPer100g: 80, fatPer100g: 0.6 },
  { keywords: ['bánh phở', 'phở tươi', 'bún tươi', 'bún', 'hủ tiếu', 'bánh cuốn', 'bánh ướt', 'miến', 'nui'], pricePerKgVND: 26000, kcalPer100g: 118, proteinPer100g: 2.8, carbsPer100g: 26, fatPer100g: 0.4, pieceGram: 150 },
  { keywords: ['cơm', 'xôi'], pricePerKgVND: 24000, kcalPer100g: 134, proteinPer100g: 2.8, carbsPer100g: 29, fatPer100g: 0.4, pieceGram: 140 },
  { keywords: ['gạo lứt', 'gạo'], pricePerKgVND: 32000, kcalPer100g: 350, proteinPer100g: 7.5, carbsPer100g: 76, fatPer100g: 2 },
  { keywords: ['khoai lang', 'khoai tây', 'bắp', 'ngô'], pricePerKgVND: 28000, kcalPer100g: 92, proteinPer100g: 1.8, carbsPer100g: 21, fatPer100g: 0.2, pieceGram: 150 },
  { keywords: ['bơ sáp', 'quả bơ'], pricePerKgVND: 55000, kcalPer100g: 160, proteinPer100g: 2, carbsPer100g: 8.5, fatPer100g: 14.5, pieceGram: 100 },
  { keywords: ['chuối', 'táo', 'cam', 'trái cây'], pricePerKgVND: 32000, kcalPer100g: 75, proteinPer100g: 1.1, carbsPer100g: 18, fatPer100g: 0.3, pieceGram: 110 },
  { keywords: ['măng tây'], pricePerKgVND: 95000, kcalPer100g: 24, proteinPer100g: 2.4, carbsPer100g: 4, fatPer100g: 0.2 },
  { keywords: ['dầu oliu', 'dầu ô liu', 'dầu mè', 'dầu ăn'], pricePerKgVND: 130000, kcalPer100g: 520, proteinPer100g: 0, carbsPer100g: 0, fatPer100g: 58, pieceGram: 8 },
  { keywords: ['nước dùng', 'xương'], pricePerKgVND: 14000, kcalPer100g: 14, proteinPer100g: 2.2, carbsPer100g: 0.5, fatPer100g: 0.4, pieceGram: 300 },
];

export function calibrateDishNutritionAndMarketCost<
  T extends {
    name: string;
    cost: number;
    calories: number;
    protein: number;
    carbs?: number;
    fat?: number;
    ingredients?: Array<{ name: string; amount: string | number; unit: string; notes?: string }>;
  }
>(dish: T, liveStorePricePerKg?: Record<string, number>): T {
  const ings = dish.ingredients;
  if (!ings || ings.length === 0) return dish;

  let totalCost = 2000;
  let totalP = 0;
  let totalC = 0;
  let totalF = 0;

  for (const ing of ings) {
    if (!ing) continue;
    const ingLower = String(ing?.name ?? '').toLowerCase();
    const rawAmt = Number(String(ing.amount).replace(/[^\d.]/g, '')) || 1;
    const u = (ing.unit || 'g').toLowerCase().trim();

    if (
      ['gia vị', 'muối', 'tiêu', 'nước mắm', 'nước tương', 'hạt nêm', 'gừng', 'sả', 'ớt', 'chanh'].some((s) =>
        ingLower.includes(s)
      ) &&
      !ingLower.includes('dầu')
    ) {
      totalCost += 1000;
      totalC += 1;
      continue;
    }

    const matchedRef = VN_MARKET_INGREDIENT_TABLE.find((ref) =>
      ref.keywords.some((k) => ingLower.includes(k))
    );

    let grams = rawAmt;
    if (u === 'kg' || u === 'l' || u === 'lít') grams = rawAmt * 1000;
    else if (u === 'g' || u === 'gram' || u === 'ml') grams = rawAmt;
    else if (u === 'lát') grams = rawAmt * 32;
    else if (u === 'ổ') grams = rawAmt * 65;
    else if (u === 'quả' || u === 'trái') grams = rawAmt * (matchedRef?.pieceGram || 55);
    else if (u === 'bìa' || u === 'miếng') grams = rawAmt * (matchedRef?.pieceGram || 110);
    else if (u === 'chén' || u === 'bát' || u === 'tô') grams = rawAmt * 140;
    else if (u === 'vắt' || u === 'phần' || u === 'gói' || u === 'hộp') grams = rawAmt * (matchedRef?.pieceGram || 130);
    else if (u === 'muỗng' || u === 'thìa') grams = rawAmt * 10;
    else if (rawAmt <= 10) grams = rawAmt * (matchedRef?.pieceGram || 60);

    let effectiveRef = matchedRef;
    if (
      effectiveRef &&
      effectiveRef.kcalPer100g >= 330 &&
      grams >= 130 &&
      ['miến', 'nui', 'gạo', 'bún'].some((w) => ingLower.includes(w))
    ) {
      effectiveRef = {
        ...effectiveRef,
        pricePerKgVND: 28000,
        kcalPer100g: 125,
        proteinPer100g: 2.8,
        carbsPer100g: 27,
        fatPer100g: 0.5,
      };
    }

    const ref = effectiveRef || {
      keywords: [],
      pricePerKgVND: 35000,
      kcalPer100g: 30,
      proteinPer100g: 2,
      carbsPer100g: 5.5,
      fatPer100g: 0.3,
    };

    let unitPricePerKg = ref.pricePerKgVND;
    if (liveStorePricePerKg) {
      const liveHitKey = Object.keys(liveStorePricePerKg).find(
        (k) => ingLower.includes(k) || k.includes(ingLower)
      );
      if (liveHitKey && liveStorePricePerKg[liveHitKey] >= 10000) {
        unitPricePerKg = liveStorePricePerKg[liveHitKey];
      }
    }

    const factor = Math.min(4.5, Math.max(0.05, grams / 100));
    totalCost += (grams / 1000) * unitPricePerKg;
    totalP += factor * ref.proteinPer100g;
    totalC += factor * ref.carbsPer100g;
    totalF += factor * ref.fatPer100g;
  }

  if (totalF < 5) totalF += 3.5;

  const finalProtein = Math.max(14, Math.min(68, Math.round(totalP)));
  const finalCarbs = Math.max(15, Math.min(95, Math.round(totalC)));
  const finalFat = Math.max(5, Math.min(32, Math.round(totalF)));
  const finalCalories = Math.round(finalProtein * 4 + finalCarbs * 4 + finalFat * 9);
  const finalCost = Math.max(12000, Math.min(125000, Math.round(totalCost / 1000) * 1000));

  return {
    ...dish,
    cost: finalCost,
    calories: finalCalories,
    protein: finalProtein,
    carbs: finalCarbs,
    fat: finalFat,
  };
}

/**
 * Gọi trực tiếp Google AI Studio nếu Backend NestJS chưa khởi động
 */
export const callDirectGemini = async (
  message: string,
  context?: AiContextPayload,
  history?: AiChatMessage[],
  temperature: number = 0.85
): Promise<string> => {
  const pantryList = normalizePantryItems(context?.pantryItems);

  const systemPrompt = buildSmartMealSystemPrompt({
    userName: context?.userName || 'Bạn',
    goal: context?.targetGoal || 'Cân Bằng Dinh Dưỡng Khỏe Mạnh',
    budgetRemaining: context?.remainingBudget ?? 0,
    allergies: context?.allergies || [],
    pantryItems: pantryList.length > 0 ? pantryList : [],
    fullWebContext: context?.fullWebContext,
  });

  const contents: any[] = [];
  if (history && history.length > 0) {
    for (const h of history) {
      contents.push({
        role: h.role === 'user' ? 'user' : 'model',
        parts: [{ text: h.text }]
      });
    }
  }
  contents.push({
    role: 'user',
    parts: [{ text: message }]
  });

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-lite-latest'];
  let lastErr = '';

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_DIRECT_KEY}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature,
            maxOutputTokens: 8192
          }
        })
      });

      if (!res.ok) {
        const errText = await res.text();
        lastErr = `SmartMeal AI HTTP ${res.status}: ${errText}`;
        continue;
      }

      const data = await res.json();
      const reply = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (reply) return reply;
    } catch (e: any) {
      lastErr = e?.message || String(e);
    }
  }

  throw new Error(lastErr || 'SmartMeal AI không trả về nội dung phản hồi.');
};

/**
 * Dự phòng Cloud AI miễn phí (Pollinations Text API - KHÔNG CẦN API KEY) khi Backend NestJS offline
 */
async function callDirectPollinations(
  message: string,
  context?: AiContextPayload,
  history?: AiChatMessage[],
  temperature: number = 0.7
): Promise<{ reply: string; providerUsed: string } | null> {
  const pantryList = normalizePantryItems(context?.pantryItems);
  const systemPrompt = buildSmartMealSystemPrompt({
    userName: context?.userName || context?.fullWebContext?.profile?.name || 'Bạn',
    goal: context?.targetGoal || context?.fullWebContext?.profile?.nutritionGoalLabel || 'Cân Bằng Dinh Dưỡng Khỏe Mạnh',
    budgetRemaining: context?.remainingBudget ?? context?.fullWebContext?.budget?.remainingWeek ?? 0,
    allergies: context?.allergies || context?.fullWebContext?.profile?.allergies || [],
    pantryItems: pantryList,
    fullWebContext: context?.fullWebContext,
  });

  const safeHistory = (Array.isArray(history) ? history : [])
    .filter((h) => h && typeof h.text === 'string' && h.text.trim().length > 0)
    .slice(-6)
    .map((h) => ({
      role: h.role === 'user' ? 'user' : 'assistant',
      content: h.text,
    }));

  const models: Array<{ model: string; label: string }> = [
    { model: 'openai', label: 'SmartMeal AI' },
    { model: 'mistral', label: 'SmartMeal AI' },
  ];

  for (const item of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const res = await fetch('https://text.pollinations.ai/openai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: item.model,
          messages: [
            { role: 'system', content: systemPrompt },
            ...safeHistory,
            { role: 'user', content: message },
          ],
          temperature,
          private: true,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const raw = await res.text();
      if (!raw || /^<!doctype\s+html|^<html/i.test(raw.trim())) continue;
      try {
        const data = JSON.parse(raw);
        const content = data?.choices?.[0]?.message?.content;
        if (typeof content === 'string' && content.trim().length > 1) {
          return { reply: content.trim(), providerUsed: item.label };
        }
      } catch {
        if (raw.trim().length > 1 && !raw.trim().startsWith('{')) {
          return { reply: raw.trim(), providerUsed: item.label };
        }
      }
    } catch {}
  }
  return null;
}

/**
 * Dự phòng bất tử phía Client khi cả Backend NestJS lẫn mạng đều ngoại tuyến (0% lỗi đỏ)
 */
export function buildOfflineSmartMealReply(message: string, context?: AiContextPayload): string {
  const fmt = (n?: number | null) => `${Math.max(0, Math.round(Number(n) || 0)).toLocaleString('vi-VN')}đ`;
  const fmtNum = (n?: number | null) => Math.max(0, Math.round(Number(n) || 0)).toLocaleString('vi-VN');
  const fw = context?.fullWebContext;
  const prof = fw?.profile;
  const nut = fw?.todayNutrition;
  const bgt = fw?.budget;
  const pan = fw?.pantry;
  const mp = fw?.mealPlan;

  const name = prof?.name || context?.userName || 'Bạn';
  const allergies = (prof?.allergies || context?.allergies || []).filter(Boolean);
  const targetCal = (prof?.targetCalories && prof.targetCalories > 500) ? prof.targetCalories : 2000;
  const targetPro = (prof?.macros?.proteinG && prof.macros.proteinG > 10) ? prof.macros.proteinG : 130;
  const consumedCal = Number(nut?.consumedCalories ?? 0);
  const consumedPro = Number(nut?.consumedProtein ?? 0);
  const remainCal = Math.max(0, targetCal - consumedCal);
  const remainPro = Math.max(0, targetPro - consumedPro);
  const q = String(message || '').toLowerCase();

  if (/(đạm|protein|calo|kcal|macro|tiến độ|thiếu|bữa phụ)/.test(q)) {
    const isSafe = (s: string) => !allergies.some((a) => checkTextHasAllergen(s.toLowerCase(), a));
    const snacks = [
      '- **100g ức gà luộc xé phay**: ~31g Đạm, 165 kcal (~9.000đ)',
      '- **2 quả trứng gà luộc**: ~13g Đạm, 155 kcal (~7.000đ)',
      '- **1 hũ sữa chua Hy Lạp không đường**: ~10g Đạm, 95 kcal (~15.000đ)',
      '- **100g cá basa phi lê áp chảo**: ~20g Đạm, 128 kcal (~10.000đ)',
    ].filter(isSafe);
    return [
      `### 💪 Tiến Độ Dinh Dưỡng Hôm Nay (${name})`,
      `- **Đạm (Protein):** Đã nạp **${consumedPro}g / ${targetPro}g** → ${remainPro === 0 ? '🎉 Đã đủ đạm!' : `Còn thiếu **${remainPro}g Đạm**.`}`,
      `- **Calo:** Đã nạp **${fmtNum(consumedCal)} / ${fmtNum(targetCal)} kcal** → ${remainCal === 0 ? '✅ Đã đạt mục tiêu!' : `Còn thiếu **${fmtNum(remainCal)} kcal**.`}`,
      ...(remainPro > 0 && snacks.length > 0 ? ['', `**Gợi ý bữa phụ an toàn dị ứng:**`, ...snacks.slice(0, 3)] : []),
    ].join('\n');
  }

  if (/(tủ lạnh|hết hạn|cận date|vét tủ|ngăn mát|ngăn đông)/.test(q)) {
    const near = (pan?.nearExpiryItems || []).filter(Boolean);
    return [
      `### 🧊 Tủ Lạnh Thông Minh (${pan?.totalItemsCount ?? 0} món)`,
      near.length > 0
        ? near.map((i) => `- 🚨 **${i?.name ?? 'Không xác định'}** (${i?.amount ?? '1 phần'}) — còn **${i?.daysLeft ?? 0} ngày**`).join('\n')
        : `- ✅ Hiện không có nguyên liệu nào cận date khẩn cấp.`,
    ].join('\n');
  }

  if (/(ví|tiền|ngân sách|chi tiêu|hạn mức)/.test(q)) {
    return [
      `### 💰 Ví Đi Chợ & Ngân Sách`,
      `- **Hôm nay:** Còn **${fmt(bgt?.remainingToday)}** / ${fmt(bgt?.dailyCap)} (đã tiêu ${fmt(bgt?.spentToday)})`,
      `- **Tuần này:** Còn **${fmt(bgt?.remainingWeek)}** / ${fmt(bgt?.weeklyBudget)} (đã tiêu ${fmt(bgt?.spentWeek)})`,
      `- **Tháng này:** Còn **${fmt(bgt?.remainingMonth)}** / ${fmt(bgt?.totalBudgetMonth)}`,
    ].join('\n');
  }

  if (/(ăn gì|thực đơn|tối nay|trưa nay|sáng nay|bữa)/.test(q)) {
    const fmtSlot = (lbl: string, s?: WebMealSlot | null) =>
      s?.name ? `- **${lbl}:** **${s.name}** (${s.calories ?? 0} kcal | ${s.protein ?? 0}g Đạm | ${fmt(s.cost)})` : `- **${lbl}:** *Chưa chọn món*`;
    return [
      `### 🍽️ Thực Đơn Hôm Nay`,
      fmtSlot('Bữa Sáng', mp?.todayMeals?.breakfast),
      fmtSlot('Bữa Trưa', mp?.todayMeals?.lunch),
      fmtSlot('Bữa Tối', mp?.todayMeals?.dinner),
    ].join('\n');
  }

  return [
    `Chào **${name}**! Dưới đây là số liệu mới nhất trên tài khoản của bạn:`,
    `- **Mục tiêu:** **${prof?.nutritionGoalLabel || 'Duy Trì Vóc Dáng'}** (${fmtNum(targetCal)} kcal | ${targetPro}g Đạm)`,
    `- **Hôm nay:** Đã nạp **${fmtNum(consumedCal)} kcal** & **${consumedPro}g Đạm** (thiếu **${remainPro}g Đạm**)`,
    `- **Ví đi chợ tuần:** Còn **${fmt(bgt?.remainingWeek ?? context?.remainingBudget)}**`,
    `- **Tủ lạnh:** **${pan?.totalItemsCount ?? 0} món** (${pan?.nearExpiryItems?.length ?? 0} cận date)`,
    `- **Dị ứng khóa cứng:** *${allergies.join(', ') || 'Không có'}*`,
  ].join('\n');
}

export const aiService = {
  // Gửi tin nhắn chat: Ưu tiên Backend NestJS (có Auto-Fallback 4 tầng SQL) -> Fallback Client Direct Gemini / Pollinations / Local Engine
  chat: async (
    message: string,
    context?: AiContextPayload,
    history?: AiChatMessage[]
  ): Promise<{ success: boolean; reply: string; providerUsed: string }> => {
    try {
      const res = await fetchApi<{ success: boolean; reply: string; providerUsed?: string }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message,
          context,
          history,
        }),
      });
      if (res && res.success && res.reply && !res.reply.includes('Chưa cấu hình GEMINI_API_KEY')) {
        return {
          success: true,
          reply: res.reply,
          providerUsed: 'SmartMeal AI',
        };
      }
    } catch (backendError) {
      console.warn('Backend /ai/chat tạm không phản hồi, kích hoạt fallback dự phòng phía Client:', backendError);
    }

    if (GEMINI_DIRECT_KEY) {
      try {
        const directReply = await callDirectGemini(message, context, history);
        return { success: true, reply: directReply, providerUsed: 'SmartMeal AI' };
      } catch {}
    }

    const poll = await callDirectPollinations(message, context, history);
    if (poll) {
      return { success: true, reply: poll.reply, providerUsed: 'SmartMeal AI' };
    }

    return {
      success: true,
      reply: buildOfflineSmartMealReply(message, context),
      providerUsed: 'SmartMeal AI',
    };
  },

  // Yêu cầu AI sáng tạo món vét tủ lạnh chống lãng phí (Zero-Waste - đọc tủ lạnh & toàn bộ ngữ cảnh web)
  rescueWaste: async (
    expiringItems: string[],
    remainingBudget?: number,
    options?: {
      customPrompt?: string;
      allergies?: string[];
      dislikes?: string[];
      goal?: string;
      allPantryItems?: string[];
      webContext?: Record<string, any>;
    }
  ) => {
    try {
      return await fetchApi<{ success: boolean; recipe: string }>('/ai/rescue-waste', {
        method: 'POST',
        body: JSON.stringify({
          expiringItems,
          allPantryItems: options?.allPantryItems,
          remainingBudget,
          customPrompt: options?.customPrompt,
          allergies: options?.allergies,
          dislikes: options?.dislikes,
          goal: options?.goal,
          webContext: options?.webContext,
        }),
      });
    } catch {
      const allergyConstraint = options?.allergies && options.allergies.length > 0
        ? `🚨 TUYỆT ĐỐI CẤM DỊ ỨNG: Không dùng [${options.allergies.join(', ')}].`
        : 'Không có dị ứng đặc biệt.';
      const dislikeConstraint = options?.dislikes && options.dislikes.length > 0
        ? `Tránh khẩu vị kiêng: [${options.dislikes.join(', ')}].`
        : '';
      const customText = options?.customPrompt ? `Yêu cầu thêm: "${options.customPrompt}".` : '';
      const allFridge = options?.allPantryItems?.length
        ? `\nToàn bộ tủ lạnh hiện có: ${options.allPantryItems.join(', ')}.`
        : '';
      const webCtx = options?.webContext
        ? `\nNgữ cảnh toàn trang web: ${JSON.stringify(options.webContext)}`
        : '';
      const prompt = `Bạn là Bếp trưởng Dinh dưỡng SmartMealVN.
Tôi có các đồ cận date (<= 3 ngày) trong tủ lạnh: ${expiringItems.length > 0 ? expiringItems.join(', ') : 'Thịt, rau củ có sẵn'}.${allFridge}
Ngân sách phụ thêm: ${remainingBudget ? remainingBudget.toLocaleString('vi-VN') + 'đ' : '0đ'}.
Mục tiêu dinh dưỡng: ${options?.goal || 'Chuẩn Gym giàu Protein'}.
${allergyConstraint}
${dislikeConstraint}
${customText}${webCtx}

Hãy tạo 1 món ăn ngon, tiết kiệm 0đ, ghi rõ Tên món, Tổng Calo, Protein, Định lượng nguyên liệu và Hướng dẫn nấu 3 bước dưới 15 phút.`;
      const directReply = await callDirectGemini(prompt);
      return { success: true, recipe: directReply };
    }
  },

  // Yêu cầu AI lập thực đơn 7 ngày
  generateWeeklyPlan: async (
    goal: 'bulking' | 'cutting' | 'clean',
    weeklyBudget: number,
    preferences?: string,
    options?: {
      allergies?: string[];
      dislikes?: string[];
      targetCalories?: number;
    }
  ) => {
    try {
      return await fetchApi<{ success: boolean; plan: string }>('/ai/weekly-plan', {
        method: 'POST',
        body: JSON.stringify({
          goal,
          weeklyBudget,
          preferences,
          allergies: options?.allergies,
          dislikes: options?.dislikes,
          targetCalories: options?.targetCalories,
        }),
      });
    } catch {
      const allergyConstraint = options?.allergies && options.allergies.length > 0
        ? `🚨 TUYỆT ĐỐI CẤM DỊ ỨNG: [${options.allergies.join(', ')}]`
        : 'Không có dị ứng đặc biệt.';
      const dislikeConstraint = options?.dislikes && options.dislikes.length > 0
        ? `Tránh: [${options.dislikes.join(', ')}].`
        : '';
      const prompt = `Lập lịch thực đơn 7 ngày cho mục tiêu ${goal}${options?.targetCalories ? ` (${options.targetCalories} kcal/ngày)` : ''}, tổng ngân sách ${weeklyBudget.toLocaleString('vi-VN')}đ, yêu cầu: ${preferences || 'chuẩn gym'}.
${allergyConstraint}
${dislikeConstraint}
Cho mỗi ngày hãy trình bày: Thứ trong tuần, Bữa Sáng/Trưa/Tối (Kèm Calo, Protein, Chi phí VNĐ), Tổng kết ngày và Mẹo đi chợ tiết kiệm.`;
      const directReply = await callDirectGemini(prompt);
      return { success: true, plan: directReply };
    }
  },

  // Yêu cầu AI đổi một bữa ăn sang món mới NGẪU NHIÊN, ĂN NGON THỰC TẾ, KHÔNG LẶP NGUYÊN LIỆU, ĐỌC FULL WEB CONTEXT & TÍNH ĐÚNG GIÁ CHỢ + MACRO
  generateSingleMealSwap: async (params: {
    mealType: 'breakfast' | 'lunch' | 'dinner';
    isVegetarian: boolean;
    goal: string;
    budgetMax: number;
    allergies: string[];
    dislikes?: string[];
    currentMealName?: string;
    excludedMealNames?: string[];
    forbiddenProteins?: string[];
    forbiddenStarches?: string[];
    liveStorePricePerKg?: Record<string, number>;
    context?: AiContextPayload;
  }) => {
    const mealLabel = params.mealType === 'breakfast' ? 'Bữa Sáng' : params.mealType === 'lunch' ? 'Bữa Trưa' : 'Bữa Tối';
    const currentFamilies = extractIngredientFamilies(params.currentMealName || '');

    const blockedProteins = Array.from(
      new Set([...(params.forbiddenProteins || []), ...currentFamilies.proteins])
    );
    const blockedStarches = Array.from(
      new Set([...(params.forbiddenStarches || []), ...currentFamilies.starches])
    );

    const breakfastThemesMeat = [
      { protein: 'gà', starch: 'phở', desc: 'Phở gà ta xé phay nước dùng thanh trong thơm gừng nướng' },
      { protein: 'heo', starch: 'bún', desc: 'Bún mọc sườn non nấm hương dọc mùng thanh ngọt' },
      { protein: 'heo', starch: 'hủ tiếu', desc: 'Hủ tiếu Nam Vang thịt thăn nạc & trứng cút nước trong' },
      { protein: 'gà', starch: 'miến', desc: 'Miến dong gà xé măng tươi / nấm đông cô ấm bụng' },
      { protein: 'heo', starch: 'bánh cuốn', desc: 'Bánh cuốn nóng nhân thịt nạc mộc nhĩ ăn kèm chả lụa' },
      { protein: 'cá', starch: 'cháo', desc: 'Cháo cá lóc phi lê đậu xanh rau đắng / giá đỗ ngọt lành' },
      { protein: 'trứng', starch: 'khoai', desc: 'Khoai lang mật hấp mềm + 2 Trứng gà lòng đào & sữa hạt' },
      { protein: 'cá', starch: 'bún', desc: 'Bún cá rô phi lê / Bún chả cá Nha Trang nấu cà chua dứa thơm' },
      { protein: 'heo', starch: 'nui', desc: 'Nui nấu thịt thăn băm cà rốt & củ cải trắng ngọt tự nhiên' },
      { protein: 'bò', starch: 'phở', desc: 'Phở bò thăn tái chần gừng tươi nước dùng thanh ít béo' },
      { protein: 'trứng', starch: 'yến mạch', desc: 'Cháo yến mạch nấu thịt băm / trứng gà nấm rơm nhanh gọn' },
      { protein: 'gà', starch: 'xôi', desc: 'Xôi đậu xanh hạt sen ăn kèm thịt gà xé phay dưa góp' },
      { protein: 'tôm', starch: 'hủ tiếu', desc: 'Hủ tiếu tôm tươi thịt nạc giá hẹ thanh mát' },
      { protein: 'trứng', starch: 'bánh mì', desc: 'Bánh mì giòn kẹp trứng tráng rau củ hoặc xíu mại nạc sốt cà' },
    ];

    const breakfastThemesVeg = [
      { protein: 'đậu hũ', starch: 'bún', desc: 'Bún riêu chay đậu hũ non cà chua & nấm rơm thanh mát' },
      { protein: 'nấm', starch: 'phở', desc: 'Phở chay nấm đùi gà & tàu hũ ky nước dùng rau củ ngọt tự nhiên' },
      { protein: 'đậu hạt', starch: 'cháo', desc: 'Cháo hạt sen đậu xanh nấm hương ấm bụng giàu đạm thực vật' },
      { protein: 'đậu hạt', starch: 'khoai', desc: 'Khoai lang mật hấp & Sữa đậu nành ấm kèm hạt hạnh nhân' },
      { protein: 'nấm', starch: 'miến', desc: 'Miến dong nấu nấm đông cô, đậu hũ non và cải ngọt' },
      { protein: 'đậu hạt', starch: 'yến mạch', desc: 'Yến mạch nấu sữa hạt chuối chín & hạt chia bổ dưỡng' },
      { protein: 'nấm', starch: 'bánh cuốn', desc: 'Bánh cuốn chay nhân nấm hương mộc nhĩ đậu xanh kèm chả chay' },
      { protein: 'đậu hũ', starch: 'hủ tiếu', desc: 'Hủ tiếu chay thập cẩm đậu hũ, nấm kim châm và bắp non' },
      { protein: 'đậu hạt', starch: 'xôi', desc: 'Xôi bắp đậu xanh vừng rang thơm bùi ăn kèm sữa hạt' },
      { protein: 'nấm', starch: 'nui', desc: 'Nui rau củ nấu nấm đùi gà, cà rốt và bông cải xanh' },
    ];

    const lunchDinnerThemesMeat = [
      { protein: 'cá', starch: 'cơm', desc: 'Cá diêu hồng / Cá basa kho tộ đậm đà + Canh cải ngọt + Cơm trắng' },
      { protein: 'gà', starch: 'cơm', desc: 'Thịt gà kho gừng sả ít dầu + Canh bí đao thanh mát + Cơm nóng' },
      { protein: 'bò', starch: 'bún', desc: 'Bún trộn thịt bò thăn xào sả ớt, dưa leo & rau sống thanh mát' },
      { protein: 'heo', starch: 'cơm', desc: 'Thịt thăn heo rim tiêu mặn ngọt + Canh rau ngót nấu thịt + Cơm trắng' },
      { protein: 'cá', starch: 'bún', desc: 'Bún cá thu / cá lóc hấp cuốn rau sống hoặc Canh chua cá kèm bún tươi' },
      { protein: 'tôm', starch: 'miến', desc: 'Miến dong xào tôm tươi, nấm hương, cà rốt và cải thìa giòn ngọt' },
      { protein: 'đậu hũ', starch: 'cơm', desc: 'Đậu hũ nhồi thịt nạc sốt cà chua tươi + Canh mồng tơi + Cơm nóng' },
      { protein: 'bò', starch: 'khoai', desc: 'Thăn bò lúc lắc ớt chuông bông cải xanh ăn kèm khoai lang áp chảo' },
      { protein: 'gà', starch: 'phở', desc: 'Phở trộn ức gà áp chảo xé sợi, đu đủ bào & nước sốt chanh tỏi thanh nhẹ' },
      { protein: 'cá', starch: 'khoai', desc: 'Phi lê cá hồi / cá chẽm áp chảo chanh bơ ăn kèm măng tây & khoai nghiền' },
      { protein: 'trứng', starch: 'cơm', desc: 'Trứng cuộn thịt băm nấm mộc nhĩ + Canh bí đỏ thịt nạc + Cơm nóng' },
      { protein: 'heo', starch: 'bún', desc: 'Bún thịt thăn nướng sả thơm lừng kèm rau thơm, đồ chua thanh vị' },
      { protein: 'mực', starch: 'cơm', desc: 'Mực tươi xào cần tây dứa chín giòn ngọt + Canh cải thảo + Cơm nóng' },
    ];

    const lunchDinnerThemesVeg = [
      { protein: 'đậu hũ', starch: 'cơm', desc: 'Đậu hũ sốt cà chua nấm rơm + Canh rau ngót nấu nấm + Cơm nóng' },
      { protein: 'nấm', starch: 'bún', desc: 'Bún trộn nấm đùi gà nướng sả ớt, đậu hũ giòn & rau thơm' },
      { protein: 'đậu hạt', starch: 'khoai', desc: 'Cà ri đậu gà khoai lang cà rốt nấu sữa hạt thơm béo nhẹ' },
      { protein: 'nấm', starch: 'miến', desc: 'Miến dong xào nấm đông cô, cải thìa, bắp non & tàu hũ ky' },
      { protein: 'đậu hũ', starch: 'phở', desc: 'Phở cuốn chay nhân đậu hũ áp chảo, nấm kim châm, bơ sáp & xà lách' },
      { protein: 'đậu hạt', starch: 'cơm', desc: 'Đậu gà sốt chua ngọt ớt chuông + Canh rong biển đậu hũ non + Cơm' },
      { protein: 'nấm', starch: 'nui', desc: 'Nui xào sốt cà chua nấm hương, đậu Hà Lan & bông cải xanh' },
    ];

    const rawThemePool = params.mealType === 'breakfast'
      ? (params.isVegetarian ? breakfastThemesVeg : breakfastThemesMeat)
      : (params.isVegetarian ? lunchDinnerThemesVeg : lunchDinnerThemesMeat);

    const allergySafeThemes = rawThemePool.filter(
      (t) => !(params.allergies || []).some((alg) => checkTextHasAllergen(`${t.protein} ${t.starch} ${t.desc}`, alg))
    );
    const baseThemes = allergySafeThemes.length > 0 ? allergySafeThemes : rawThemePool;

    let diverseThemes = baseThemes.filter(
      (t) => !blockedProteins.includes(t.protein) && !blockedStarches.includes(t.starch)
    );
    if (diverseThemes.length === 0) {
      diverseThemes = baseThemes.filter(
        (t) => !currentFamilies.starches.includes(t.starch) && !currentFamilies.proteins.includes(t.protein)
      );
    }
    if (diverseThemes.length === 0) {
      diverseThemes = baseThemes.filter((t) => !currentFamilies.starches.includes(t.starch));
    }
    const finalThemes = diverseThemes.length > 0 ? diverseThemes : baseThemes;
    const chosenTheme = finalThemes[Math.floor(Math.random() * finalThemes.length)];

    const allExcluded = Array.from(
      new Set([params.currentMealName, ...(params.excludedMealNames || [])].filter(Boolean))
    );

    const pantryItemsList = params.context?.fullWebContext?.pantry
      ? [
          ...(params.context.fullWebContext.pantry.nearExpiryItems || []).map((i) => `${i.name} (${i.amount} - cận date)`),
          ...(params.context.fullWebContext.pantry.coolChillerItems || []).map((i) => `${i.name} (${i.amount})`),
          ...(params.context.fullWebContext.pantry.freezerItems || []).map((i) => `${i.name} (${i.amount})`),
        ].slice(0, 8)
      : [];

    const vegConstraint = params.isVegetarian
      ? '🌱 BẮT BUỘC 100% MÓN CHAY: Tuyệt đối KHÔNG dùng thịt, cá, hải sản, nước mắm mặn.'
      : 'Món ăn thực tế, quen thuộc, dễ nấu hàng ngày của người Việt (hài hòa vị ngon cơm nhà & dinh dưỡng lành mạnh, KHÔNG lạm dụng chữ "gạo lứt" hay "bánh mì đen").';
    const allergyConstraint = params.allergies && params.allergies.length > 0
      ? `🚫 CẤM TUYỆT ĐỐI CHẤT DỊ ỨNG SAU (kể cả trong rau nêm, hành ngò, gia vị phụ): [${params.allergies.join(', ')}]. Không được đưa bất kỳ nguyên liệu nào chứa chất này vào danh sách ingredients!`
      : 'Không có dị ứng.';
    const dislikeConstraint = params.dislikes && params.dislikes.length > 0
      ? `⚠️ Không dùng nguyên liệu người dùng không thích: [${params.dislikes.join(', ')}].`
      : '';
    const noRepeatIngredientsText =
      blockedProteins.length > 0 || blockedStarches.length > 0
        ? `🚫 CẤM LẶP NGUYÊN LIỆU CHÍNH ĐÃ ĂN TRONG NGÀY / VỪA ĐỔI: KHÔNG dùng đạm chính [${blockedProteins.join(', ') || 'không'}] và KHÔNG dùng tinh bột chính [${blockedStarches.join(', ') || 'không'}]. Hãy bám sát chủ đề "${chosenTheme.desc}"!`
        : '';
    const pantryHint = pantryItemsList.length > 0
      ? `💡 Tủ lạnh người dùng đang có: [${pantryItemsList.join(', ')}] — có thể kết hợp tự nhiên nếu hợp với chủ đề và không vi phạm lệnh cấm lặp.`
      : '';

    const prompt = `Bạn là Đầu bếp Gia đình Việt & Chuyên gia Dinh dưỡng của SmartMealVN (Random Seed: ${Date.now()}-${Math.random().toString(36).slice(2, 8)}).
Hãy sáng tạo 1 món ăn THỰC TẾ, NGON MIỆNG, DỄ NẤU cho ${mealLabel} theo đúng gợi ý chủ đề sau:
🎯 GỢI Ý CHỦ ĐỀ BẮT BUỘC LẦN NÀY: ${chosenTheme.desc}

RÀNG BUỘC BẮT BUỘC:
1. ${vegConstraint}
2. ${allergyConstraint}
${dislikeConstraint ? `3. ${dislikeConstraint}` : ''}
4. ${noRepeatIngredientsText}
5. TUYỆT ĐỐI KHÔNG TRÙNG với các món đã có: [${allExcluded.slice(-14).join(' | ')}].
6. ${pantryHint}
7. Định lượng từng nguyên liệu phải thực tế cho đúng 1 người ăn (ví dụ: thịt/cá 120-160g, bún/phở/cơm 130-160g, trứng 1-2 quả, rau củ 100-140g) để hệ thống tính chính xác giá chợ Việt Nam & Calo/Macro.

CHỈ TRẢ VỀ DUY NHẤT 1 JSON OBJECT HỢP LỆ (KHÔNG MARKDOWN, KHÔNG GIẢI THÍCH):
{
  "name": "Tên món ăn tự nhiên, hấp dẫn",
  "description": "Mô tả ngắn 1-2 câu về hương vị và dinh dưỡng của món",
  "cuisineLabel": "🇻🇳 Việt Nam",
  "mealTypeLabel": "${mealLabel}",
  "calories": 450,
  "protein": 34,
  "carbs": 48,
  "fat": 11,
  "cost": 28000,
  "cookingTimeMinutes": 18,
  "difficulty": "Dễ nấu",
  "bestStore": "${params.isVegetarian ? 'Chợ Dân Sinh' : 'Bách Hóa Xanh'}",
  "isVegetarian": ${params.isVegetarian ? 'true' : 'false'},
  "ingredients": [
    { "name": "Nguyên liệu đạm chính", "amount": "140", "unit": "g", "notes": "Sơ chế sạch" },
    { "name": "Nguyên liệu tinh bột", "amount": "140", "unit": "g", "notes": "Vừa đủ 1 khẩu phần" },
    { "name": "Rau củ tươi đi kèm", "amount": "120", "unit": "g", "notes": "Rửa sạch thái vừa ăn" },
    { "name": "Gia vị tự nhiên (dầu ăn, tiêu, muối/nước mắm)", "amount": "10", "unit": "g", "notes": "Nêm vừa miệng" }
  ],
  "instructions": "Bước 1: Sơ chế nguyên liệu...\\nBước 2: Chế biến phần đạm...\\nBước 3: Kết hợp rau củ & tinh bột...\\nBước 4: Bày ra tô/đĩa và thưởng thức nóng."
}`;

    try {
      let rawText = '';
      try {
        const res = await fetchApi<{ success: boolean; reply: string }>('/ai/chat', {
          method: 'POST',
          body: JSON.stringify({
            message: prompt,
            context: params.context,
          }),
        });
        if (
          res &&
          res.success &&
          res.reply &&
          !res.reply.includes('Chưa cấu hình GEMINI_API_KEY') &&
          !res.reply.includes('⚠️ Lỗi kết nối')
        ) {
          rawText = res.reply;
        } else {
          rawText = await callDirectGemini(prompt, params.context, undefined, 0.92);
        }
      } catch {
        rawText = await callDirectGemini(prompt, params.context, undefined, 0.92);
      }

      if (rawText) {
        const cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
        const start = cleaned.indexOf('{');
        const end = cleaned.lastIndexOf('}');
        if (start !== -1 && end !== -1) {
          const parsed = JSON.parse(cleaned.substring(start, end + 1));
          if (parsed && parsed.name) {
            const newName = String(parsed.name).trim();
            const newNameLower = newName.toLowerCase();

            const allBlockedTerms = [...(params.allergies || []), ...(params.dislikes || [])];
            const nameHasAllergy = (params.allergies || []).some((alg) => checkTextHasAllergen(newNameLower, alg));

            let rawIngredients: Array<{ name: string; amount: string; unit: string; notes?: string }> =
              Array.isArray(parsed.ingredients) && parsed.ingredients.length > 0
                ? parsed.ingredients.map((ing: any) => ({
                    name: String(ing.name || 'Nguyên liệu').trim(),
                    amount: String(ing.amount ?? '100'),
                    unit: String(ing.unit || 'g').trim(),
                    notes: ing.notes ? String(ing.notes) : '',
                  }))
                : [];

            if (allBlockedTerms.length > 0 && rawIngredients.length > 1) {
              rawIngredients = rawIngredients.filter(
                (ing, idx) =>
                  idx === 0 || !allBlockedTerms.some((term) => checkTextHasAllergen(ing.name.toLowerCase(), term))
              );
            }

            const stillHasAllergy = (params.allergies || []).some((alg) =>
              checkTextHasAllergen(`${newName} ${rawIngredients.map((i) => i.name).join(' ')}`.toLowerCase(), alg)
            );
            const isDuplicate = allExcluded.some((ex) => ex && ex.toLowerCase().trim() === newNameLower);
            const genFamilies = extractIngredientFamilies(newName, rawIngredients);
            const repeatedCurrentStarch =
              currentFamilies.starches.length > 0 &&
              genFamilies.starches.some((s) => currentFamilies.starches.includes(s));

            if (!nameHasAllergy && !stillHasAllergy && !isDuplicate && !repeatedCurrentStarch) {
              const calibrated = calibrateDishNutritionAndMarketCost(
                {
                  name: newName,
                  description: (parsed.description || '') as string,
                  cuisineLabel: (parsed.cuisineLabel || '🇻🇳 Việt Nam') as string,
                  mealTypeLabel: (parsed.mealTypeLabel || mealLabel) as string,
                  calories: Number(parsed.calories || 450),
                  protein: Number(parsed.protein || 34),
                  carbs: Number(parsed.carbs || 48),
                  fat: Number(parsed.fat || 11),
                  cost: Number(parsed.cost || 28000),
                  cookingTimeMinutes: Number(parsed.cookingTimeMinutes || 18),
                  difficulty: (parsed.difficulty || 'Dễ nấu') as string,
                  bestStore: (parsed.bestStore || (params.isVegetarian ? 'Chợ Dân Sinh' : 'Bách Hóa Xanh')) as string,
                  isVegetarian: Boolean(parsed.isVegetarian ?? params.isVegetarian),
                  allergenWarning: undefined as string | undefined,
                  ingredients: rawIngredients,
                  instructions: (parsed.instructions ||
                    'Bước 1: Sơ chế sạch nguyên liệu.\nBước 2: Chế biến phần đạm chín tới.\nBước 3: Kết hợp rau củ & tinh bột.\nBước 4: Dùng nóng.') as string,
                },
                params.liveStorePricePerKg
              );

              return {
                ...calibrated,
                description:
                  calibrated.description ||
                  `Món ngon thực tế cho ${mealLabel}, cung cấp ${calibrated.calories} kcal & ${calibrated.protein}g Đạm với chi phí đi chợ ~${calibrated.cost.toLocaleString('vi-VN')}đ.`,
              };
            }
          }
        }
      }
    } catch (err) {
      console.warn('AI single meal swap generation encountered error, will use curated diverse pool:', err);
    }
    return null;
  },

  // Yêu cầu AI chi tiết hóa hoặc biến tấu công thức nấu ăn cho 1 món bất kỳ ngay trong Modal Nấu
  generateDetailedRecipeForDish: async (params: {
    dishName: string;
    mealTypeLabel?: string;
    isVegetarian?: boolean;
    calories?: number;
    protein?: number;
    allergies?: string[];
    customNote?: string;
    context?: AiContextPayload;
  }) => {
    const allergyText = params.allergies && params.allergies.length > 0
      ? `🚫 TUYỆT ĐỐI KHÔNG DÙNG NGUYÊN LIỆU DỊ ỨNG: ${params.allergies.join(', ')}.`
      : '';
    const prompt = `Bạn là Đầu bếp Dinh dưỡng Thể hình SmartMealVN.
Hãy viết CÔNG THỨC NẤU ĂN CHI TIẾT chuẩn định lượng cho món: "${params.dishName}" (${params.mealTypeLabel || 'Bữa ăn'}, ${params.isVegetarian ? 'Món Chay' : 'Món Mặn'}, ~${params.calories || 480} kcal, ${params.protein || 36}g Protein).
${allergyText}
${params.customNote ? `Yêu cầu điều chỉnh thêm: ${params.customNote}` : ''}

BẮT BUỘC TRẢ VỀ DUY NHẤT 1 JSON OBJECT (KHÔNG MARKDOWN, KHÔNG GIẢI THÍCH):
{
  "description": "Mô tả hấp dẫn 1-2 câu về hương vị và lợi ích dinh dưỡng thể hình của món ăn",
  "cookingTimeMinutes": 18,
  "difficulty": "Dễ nấu",
  "bestStore": "${params.isVegetarian ? 'Chợ Dân Sinh' : 'Bách Hóa Xanh'}",
  "carbs": 50,
  "fat": 12,
  "ingredients": [
    { "name": "Nguyên liệu 1", "amount": "150", "unit": "g", "notes": "Hướng dẫn sơ chế nhanh" },
    { "name": "Nguyên liệu 2", "amount": "140", "unit": "g", "notes": "Hướng dẫn sơ chế nhanh" },
    { "name": "Nguyên liệu 3", "amount": "110", "unit": "g", "notes": "Tinh bột / Rau củ đi kèm" },
    { "name": "Gia vị tự nhiên", "amount": "10", "unit": "g", "notes": "Nêm vừa miệng" }
  ],
  "instructions": "Bước 1: Sơ chế và ướp nguyên liệu chi tiết...\\nBước 2: Kỹ thuật canh lửa và chế biến...\\nBước 3: Kết hợp các thành phần và nêm nếm...\\nBước 4: Trình bày ra đĩa và thưởng thức nóng."
}`;

    try {
      let rawText = '';
      try {
        const res = await fetchApi<{ success: boolean; reply: string }>('/ai/chat', {
          method: 'POST',
          body: JSON.stringify({ message: prompt, context: params.context }),
        });
        if (res && res.success && res.reply && !res.reply.includes('Chưa cấu hình GEMINI_API_KEY') && !res.reply.includes('⚠️ Lỗi kết nối')) {
          rawText = res.reply;
        } else {
          rawText = await callDirectGemini(prompt, params.context);
        }
      } catch {
        rawText = await callDirectGemini(prompt, params.context);
      }

      if (rawText) {
        const cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
        const start = cleaned.indexOf('{');
        const end = cleaned.lastIndexOf('}');
        if (start !== -1 && end !== -1) {
          return JSON.parse(cleaned.substring(start, end + 1));
        }
      }
    } catch (e) {
      console.warn('generateDetailedRecipeForDish error:', e);
    }
    return null;
  },
};
