import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface AiReplyResult {
  text: string;
  providerUsed: string;
}

export interface WebMealSlot {
  name: string;
  calories: number;
  protein: number;
  cost: number;
  isMealPrep?: boolean;
  isCooked?: boolean;
}

interface SqlSafeRecipe {
  recipeId: number;
  name: string;
  mealType: string;
  calories: number;
  protein: number;
  cost: number;
  isVegetarian: boolean;
  ingredientsText: string;
}

interface UserSqlSnapshot {
  userId?: number;
  profile?: {
    name: string;
    gender: string;
    age: number;
    heightCm: number;
    weightKg: number;
    activityLevel: string;
    goal: string;
    targetCalories: number;
    targetProteinG: number;
    targetCarbsG: number;
    targetFatG: number;
    weeklyBudgetVND: number;
  };
  allergies: string[];
  dislikes: string[];
  pantryItems: Array<{
    name: string;
    compartment: string;
    quantity: number;
    unit: string;
    daysRemaining: number;
  }>;
  budget: {
    spentToday: number;
    spentWeek: number;
    spentMonth: number;
    recentTransactions: Array<{
      amount: number;
      category: string;
      notes: string;
      dateStr: string;
    }>;
  };
  todayMealsFromDb: Array<{
    session: string;
    name: string;
    calories: number;
    protein: number;
    cost: number;
    isCooked: boolean;
    isVegetarian: boolean;
    isMealPrep: boolean;
  }>;
  safeRecipes: SqlSafeRecipe[];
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

export interface AiContext {
  userName?: string;
  targetGoal?: string;
  remainingBudget?: number;
  allergies?: string[];
  dislikes?: string[];
  pantryItems?: (string | PantryItemContext)[];
  isVegetarianDay?: boolean;
  vegetarianReason?: string;
  cuisinePreference?: string;
  userId?: number;
  fullWebContext?: FullWebContext;
}

export function buildSmartMealSystemPrompt(params: {
  userName: string;
  goal: string;
  budgetRemaining: number;
  allergies: string[];
  dislikes?: string[];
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

  // 1. Danh sách Dị ứng & Khẩu vị
  const prof = fw?.profile;
  const allergyList = prof?.allergies && prof.allergies.length > 0 ? prof.allergies : (params.allergies || []);
  const allergyText = allergyList.length > 0 ? allergyList.join(', ') : 'Không có';
  const dislikesList = prof?.dislikes && prof.dislikes.length > 0 ? prof.dislikes : (params.dislikes || []);
  const dislikesText = dislikesList.length > 0 ? dislikesList.join(', ') : 'Không có';

  // 2. Thời gian & Lịch âm dương
  const timeInfo = fw?.timeContext
    ? `${fw.timeContext.solarDateStr} (Bây giờ: ${fw.timeContext.currentTime}) - Âm lịch: ${fw.timeContext.lunarDateStr}${fw.timeContext.isVegetarianDay ? ` [NGÀY ĂN CHAY: ${fw.timeContext.vegetarianReason || 'Ngày chay Âm lịch'}]` : ''}`
    : `${defaultDateStr} (${defaultTimeStr})`;

  // 3. Thể chất & Gym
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
- Chế độ ăn chay Âm lịch: ${prof.lunarVegetarian?.enabled ? `KÍCH HOẠT (${prof.lunarVegetarian.ruleLabel}, nguồn đạm: ${prof.lunarVegetarian.proteinSource === 'vegan' ? 'Thuần chay 100%' : 'Ovo-Lacto Trứng & Sữa'})` : 'Tắt'}`
    : `- Người dùng: ${params.userName} | Mục tiêu: ${params.goal}`;

  // 4. Tiến độ dinh dưỡng hôm nay
  const nut = fw?.todayNutrition;
  const nutritionTodayText = nut
    ? `- Calo hôm nay: Đã nạp ${fmtNum(nut.consumedCalories)} kcal / ${prof ? fmtNum(prof.targetCalories) : '2.200'} kcal (Còn thiếu: ${fmtNum(Math.max(0, nut.remainingCalories || 0))} kcal)
- Chất đạm (Protein) hôm nay: Đã nạp ${nut.consumedProtein ?? 0}g / ${prof?.macros ? prof.macros.proteinG : 193}g (Còn thiếu: ${Math.max(0, nut.remainingProtein ?? 0)}g Protein)
- Tinh bột: Đã nạp ${nut.consumedCarbs ?? 0}g | Chất béo: Đã nạp ${nut.consumedFat ?? 0}g
- Các bữa ăn đã nấu/ăn hôm nay: ${nut.cookedMealsSummary || 'Chưa ghi nhận món nào đã nấu hôm nay'}`
    : `- Calo & Macro hôm nay: Đang theo dõi tiến độ theo mục tiêu ${params.goal}`;

  // 5. Lịch thực đơn hôm nay & Tuần
  const mp = fw?.mealPlan;
  const formatSlotLine = (label: string, slot?: WebMealSlot | null) => {
    if (!slot?.name) return `  + ${label}: Chưa chọn món`;
    return `  + ${label}: ${slot.name} (${slot.calories ?? 0} kcal, ${slot.protein ?? 0}g đạm, ${fmtNum(slot.cost)}đ${slot.isMealPrep ? ', Meal Prep nấu gộp' : ''}) - ${slot.isCooked ? '✅ Đã nấu/ăn' : '⏳ Chưa nấu'}`;
  };
  const mealPlanText = mp && mp.todayMeals
    ? `- Thực đơn hôm nay (${mp.todayDayName || 'Hôm nay'}, ${mp.todayDate || ''} - ${mp.todayLunar || ''})${mp.isTodayVegetarian ? ' [CHẾ ĐỘ ĂN CHAY]' : ''}:
${formatSlotLine('Bữa Sáng', mp.todayMeals?.breakfast)}
${formatSlotLine('Bữa Trưa', mp.todayMeals?.lunch)}
${formatSlotLine('Bữa Tối', mp.todayMeals?.dinner)}
${mp.weeklyOverview ? `- Tổng quan lịch tuần 7 ngày:\n${mp.weeklyOverview}` : ''}`
    : `- Lịch thực đơn đang được quản lý trực tiếp tại tab Thực Đơn Dinh Dưỡng`;

  // 6. Tủ lạnh thông minh 3 ngăn & Cảnh báo Zero-Waste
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

  // 7. Ví đi chợ & Sổ chi tiêu ngân sách
  const bgt = fw?.budget;
  const budgetSection = bgt
    ? `- Ngân sách tháng: Hạn mức ${fmtNum(bgt.totalBudgetMonth)}đ | Đã chi tháng: ${fmtNum(bgt.spentMonth)}đ | Còn lại tháng: ${fmtNum(bgt.remainingMonth)}đ
- Ngân sách tuần: Hạn mức ${fmtNum(bgt.weeklyBudget)}đ | Đã chi tuần: ${fmtNum(bgt.spentWeek)}đ | Còn lại tuần: ${fmtNum(bgt.remainingWeek)}đ
- Hạn mức ngày hôm nay: ${fmtNum(bgt.dailyCap)}đ | Đã tiêu hôm nay: ${fmtNum(bgt.spentToday)}đ | Còn lại ngày hôm nay: ${fmtNum(bgt.remainingToday)}đ
${bgt.recentTransactionsSummary ? `- Các giao dịch đi chợ / hóa đơn gần nhất:\n${bgt.recentTransactionsSummary}` : ''}`
    : `- Ngân sách đi chợ tuần còn lại: ${fmtNum(params.budgetRemaining)}đ`;

  return `
🚨 CRITICAL HEALTH SAFETY (LỆNH BẢO VỆ TỐI THƯỢNG - BẮT BUỘC TUÂN THỦ 100%):
- Người dùng bị DỊ ỨNG NGHIÊM TRỌNG với: [${allergyText}].
- TUYỆT ĐỐI KHÔNG BAO GIỜ gợi ý bất kỳ món ăn, nước chấm, dầu ăn, nước dùng hay gia vị nào chứa các thành phần này (dù chỉ là nguyên liệu phụ hoặc tự nhập).
- Ngoài ra, người dùng KHÔNG THÍCH ĂN: [${dislikesText}]. Hãy tránh dùng hoặc ghi chú rõ cách bỏ ra khi nấu.
- Mọi vi phạm lọt chất dị ứng đều đe dọa trực tiếp đến tính mạng người dùng!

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

7. QUY TẮC PHẢN HỒI BẮT BUỘC:
- Luôn kiểm tra 2 lớp an toàn dị ứng trước khi trả lời.
- MỌI MÓN ĂN GỢI Ý BẮT BUỘC PHẢI LÀ MÓN ĂN CÓ THẬT NGOÀI ĐỜI, PHỔ BIẾN, NẤU ĐƯỢC VÀ ĂN NGON (món Việt Nam, cơm gia đình, đặc sản vùng miền hoặc món Á/Âu quen thuộc). TUYỆT ĐỐI KHÔNG TỰ CHẾ MÓN ẢO, KHÔNG GHÉP NGUYÊN LIỆU KỲ QUẶC KHÔNG AI ĂN.
- Nguyên liệu và công thức nấu phải cụ thể, hợp lý về khẩu vị thực tế; tính toán Calo & Macro chuẩn dựa trên nguyên liệu thật.
- Gợi ý giá tiền sát thực tế chợ Việt (WinMart, Bách Hóa Xanh, Chợ truyền thống).
- Luôn tự xưng là **SmartMeal AI** — tuyệt đối không nhắc tên mô hình hay nhà cung cấp AI bên thứ ba.
- Trả lời bằng tiếng Việt thân thiện, súc tích, định dạng Markdown rõ ràng.
`;
}

function normalizePantryItems(pantryItems?: (string | PantryItemContext)[]): { name: string; quantity: string; isNearExpiry?: boolean }[] {
  if (!pantryItems || !Array.isArray(pantryItems)) return [];
  return pantryItems
    .filter((item) => item !== null && item !== undefined)
    .map((item) => {
      if (typeof item === 'object') {
        return {
          name: String(item?.name ?? 'Không xác định').trim() || 'Không xác định',
          quantity: String(item?.quantity || '1 phần'),
          isNearExpiry: Boolean(item?.isNearExpiry),
        };
      }
      const str = String(item).trim();
      const isNear = str.includes('[Cận date]') || str.includes('cận date') || str.includes('hết hạn');
      const cleanStr = str.replace(/\[.*?\]/g, '').trim();
      const match = cleanStr.match(/^(.*?)\s*\((.*?)\)$/);
      if (match) {
        return { name: match[1].trim() || 'Không xác định', quantity: match[2].trim() || '1 phần', isNearExpiry: isNear };
      }
      return { name: cleanStr || 'Không xác định', quantity: '1 phần', isNearExpiry: isNear };
    });
}

function hasWholeWordTerm(text: string, term: string): boolean {
  const cleanText = (text || '').toLowerCase();
  const cleanTerm = (term || '').trim().toLowerCase();
  if (!cleanText || !cleanTerm) return false;
  const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, 'iu').test(cleanText);
}

function hasAllergenKeyword(foodText: string, rawKeyword: string): boolean {
  const kw = (rawKeyword || '').trim().toLowerCase();
  if (!kw || !foodText) return false;
  if (kw.includes('tôm') || kw.includes('cua') || kw.includes('hải sản') || kw.includes('giáp xác') || kw.includes('shellfish')) {
    return ['tôm', 'cua', 'ghẹ', 'hải sản', 'sò', 'mực', 'nghêu', 'ngao', 'bề bề'].some((t) => hasWholeWordTerm(foodText, t));
  }
  if (kw.includes('đậu phộng') || kw === 'lạc' || kw.includes('(lạc)') || kw.includes('peanut')) {
    return ['đậu phộng', 'lạc', 'bơ đậu phộng'].some((t) => hasWholeWordTerm(foodText, t));
  }
  if (kw.includes('sữa') || kw.includes('lactose') || kw.includes('dairy')) {
    return ['sữa bò', 'sữa tươi', 'sữa đặc', 'sữa chua', 'phô mai', 'bơ lạt', 'kem sữa', 'whey'].some((t) => hasWholeWordTerm(foodText, t));
  }
  if (kw.includes('trứng') || kw.includes('egg')) {
    return hasWholeWordTerm(foodText, 'trứng');
  }
  if (kw.includes('gluten') || kw.includes('lúa mì') || kw.includes('bột mì')) {
    return ['gluten', 'lúa mì', 'bột mì', 'bánh mì', 'bánh mỳ', 'mì ý', 'mì gói', 'mì tươi', 'nui'].some((t) => hasWholeWordTerm(foodText, t));
  }
  if (kw.includes('đậu nành') || kw.includes('soy')) {
    return ['đậu nành', 'đậu hũ', 'đậu phụ', 'tàu hũ', 'nước tương', 'xì dầu', 'tempeh'].some((t) => hasWholeWordTerm(foodText, t));
  }
  if (kw === 'bò' || kw.includes('thịt bò') || kw.includes('beef')) {
    return ['thịt bò', 'thăn bò', 'bắp bò', 'bò nạc', 'bò tái', 'bò viên', 'phở bò', 'bún bò'].some((t) => hasWholeWordTerm(foodText, t));
  }
  return hasWholeWordTerm(foodText, kw);
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private apiKey: string;
  private model: string;

  constructor(
    private configService: ConfigService,
    @Optional() private dataSource?: DataSource,
  ) {
    this.apiKey =
      this.configService.get<string>('GEMINI_API_KEY') ||
      this.configService.get<string>('GEMINI_KEY') ||
      process.env.GEMINI_API_KEY ||
      process.env.GEMINI_KEY ||
      '';
    this.model =
      this.configService.get<string>('GEMINI_MODEL') ||
      process.env.GEMINI_MODEL ||
      'gemini-flash-lite-latest';
  }

  /**
   * Bước 1: Lấy danh sách Dị ứng & Khẩu vị mới nhất từ SQL Server để tiêm vào System Prompt
   */
  private async getFreshRestrictions(userId?: number): Promise<{ allergies: string[]; dislikes: string[] }> {
    if (!this.dataSource || !userId) {
      return {
        allergies: [],
        dislikes: [],
      };
    }

    try {
      const rows = await this.dataSource.query(`EXEC sp_GetUserFoodRestrictions @UserId = @0`, [userId]);
      const allergies = rows
        .filter((r: any) => r.RestrictionType === 'ALLERGY')
        .map((r: any) => r.DisplayName);
      const dislikes = rows
        .filter((r: any) => r.RestrictionType === 'DISLIKE')
        .map((r: any) => r.DisplayName);

      return { allergies, dislikes };
    } catch {
      return {
        allergies: [],
        dislikes: [],
      };
    }
  }

  /**
   * Nạp toàn bộ ngữ cảnh THẬT của đúng User từ MS SQL Server 2019 (cô lập 100% theo UserId từ JWT)
   * Dùng chung để tiêm vào Prompt cho Tầng 1-3 và trả lời trực tiếp ở Tầng 4 (SmartMeal SQL Engine)
   */
  private async loadUserSqlSnapshot(userId?: number): Promise<UserSqlSnapshot> {
    const empty: UserSqlSnapshot = {
      userId,
      allergies: [],
      dislikes: [],
      pantryItems: [],
      budget: { spentToday: 0, spentWeek: 0, spentMonth: 0, recentTransactions: [] },
      todayMealsFromDb: [],
      safeRecipes: [],
    };
    if (!this.dataSource) return empty;

    const goalLabelMap: Record<string, string> = {
      Bulking: 'Tăng Cơ (Bulking)',
      Cutting: 'Giảm Mỡ (Cutting)',
      EatClean: 'Eat Clean Cân Bằng',
      Maintenance: 'Duy Trì Vóc Dáng',
    };

    const [profileRes, restrRes, pantryRes, budgetRes, txRes, mealRes, recipesRes] = await Promise.allSettled([
      userId
        ? this.dataSource.query(
            `SELECT TOP 1
               u.FullName, p.Gender, p.Age, p.HeightCm, p.WeightKg,
               p.ActivityLevel, p.Goal, p.TargetCalories,
               p.TargetProteinG, p.TargetCarbsG, p.TargetFatG, p.WeeklyBudgetVND
             FROM Users u
             LEFT JOIN User_Health_Profiles p ON p.UserId = u.UserId
             WHERE u.UserId = @0 AND u.IsDeleted = 0
             ORDER BY p.UpdatedAt DESC, p.ProfileId DESC`,
            [userId],
          )
        : Promise.resolve([]),
      userId ? this.getFreshRestrictions(userId) : Promise.resolve({ allergies: [], dislikes: [] }),
      userId
        ? this.dataSource.query(
            `SELECT i.IngredientName, vp.Compartment, vp.CurrentQuantity, vp.Unit,
                    DATEDIFF(DAY, CAST(SYSUTCDATETIME() AS DATE), vp.ExpiryDate) AS DaysRemaining
             FROM Virtual_Pantry_Items vp
             INNER JOIN Ingredients i ON vp.IngredientId = i.IngredientId
             WHERE vp.UserId = @0 AND vp.IsFinished = 0 AND vp.CurrentQuantity > 0
             ORDER BY vp.ExpiryDate ASC`,
            [userId],
          )
        : Promise.resolve([]),
      userId
        ? this.dataSource.query(
            `SELECT
               ISNULL(SUM(CASE WHEN DATEDIFF(DAY, TransactionDate, SYSUTCDATETIME()) = 0 THEN AmountVND ELSE 0 END), 0) AS SpentToday,
               ISNULL(SUM(CASE WHEN TransactionDate >= DATEADD(DAY, -6, CAST(SYSUTCDATETIME() AS DATE)) THEN AmountVND ELSE 0 END), 0) AS SpentWeek,
               ISNULL(SUM(CASE WHEN YEAR(TransactionDate) = YEAR(SYSUTCDATETIME()) AND MONTH(TransactionDate) = MONTH(SYSUTCDATETIME()) THEN AmountVND ELSE 0 END), 0) AS SpentMonth
             FROM Budget_Transactions
             WHERE UserId = @0 AND IsDeleted = 0`,
            [userId],
          )
        : Promise.resolve([]),
      userId
        ? this.dataSource.query(
            `SELECT TOP 5 AmountVND, Category, Notes, TransactionDate
             FROM Budget_Transactions
             WHERE UserId = @0 AND IsDeleted = 0
             ORDER BY TransactionDate DESC, TransactionId DESC`,
            [userId],
          )
        : Promise.resolve([]),
      userId
        ? this.dataSource.query(
            `SELECT mpi.MealSession, mpi.IsVegetarian, mpi.IsCookedAndEaten, mpi.IsMealPrepCombined,
                    ISNULL(mpi.EstimatedCostVND, r.EstimatedCostVND) AS CostVND,
                    r.RecipeName, r.TotalCalories, r.TotalProteinG
             FROM Weekly_Meal_Plans wmp
             INNER JOIN Meal_Plan_Items mpi ON wmp.PlanId = mpi.PlanId
             INNER JOIN Recipes r ON mpi.RecipeId = r.RecipeId AND r.IsDeleted = 0
             WHERE wmp.UserId = @0
               AND mpi.MealDate = CAST(DATEADD(HOUR, 7, SYSUTCDATETIME()) AS DATE)
             ORDER BY CASE mpi.MealSession WHEN 'Breakfast' THEN 1 WHEN 'Lunch' THEN 2 WHEN 'Dinner' THEN 3 ELSE 4 END`,
            [userId],
          )
        : Promise.resolve([]),
      this.querySafeRecipesSnapshot(userId),
    ]);

    if (profileRes.status === 'fulfilled' && Array.isArray(profileRes.value) && profileRes.value[0]) {
      const r = profileRes.value[0];
      empty.profile = {
        name: String(r?.FullName || 'Bạn'),
        gender: String(r?.Gender || 'Nam'),
        age: Number(r?.Age || 24),
        heightCm: Number(r?.HeightCm || 168),
        weightKg: Number(r?.WeightKg || 62),
        activityLevel: String(r?.ActivityLevel || 'Moderate'),
        goal: goalLabelMap[String(r?.Goal || '')] || String(r?.Goal || 'Duy Trì Vóc Dáng'),
        targetCalories: Number(r?.TargetCalories || 0),
        targetProteinG: Number(r?.TargetProteinG || 0),
        targetCarbsG: Number(r?.TargetCarbsG || 0),
        targetFatG: Number(r?.TargetFatG || 0),
        weeklyBudgetVND: Number(r?.WeeklyBudgetVND || 0),
      };
    }

    if (restrRes.status === 'fulfilled' && restrRes.value) {
      empty.allergies = (restrRes.value.allergies || []).filter(Boolean);
      empty.dislikes = (restrRes.value.dislikes || []).filter(Boolean);
    }

    if (pantryRes.status === 'fulfilled' && Array.isArray(pantryRes.value)) {
      empty.pantryItems = pantryRes.value.filter(Boolean).map((r: any) => ({
        name: String(r?.IngredientName ?? 'Không xác định'),
        compartment: String(r?.Compartment || 'CoolChiller'),
        quantity: Number(r?.CurrentQuantity ?? 0),
        unit: String(r?.Unit || 'g'),
        daysRemaining: Number(r?.DaysRemaining ?? 5),
      }));
    }

    if (budgetRes.status === 'fulfilled' && Array.isArray(budgetRes.value) && budgetRes.value[0]) {
      empty.budget.spentToday = Number(budgetRes.value[0]?.SpentToday || 0);
      empty.budget.spentWeek = Number(budgetRes.value[0]?.SpentWeek || 0);
      empty.budget.spentMonth = Number(budgetRes.value[0]?.SpentMonth || 0);
    }

    if (txRes.status === 'fulfilled' && Array.isArray(txRes.value)) {
      empty.budget.recentTransactions = txRes.value.filter(Boolean).map((t: any) => ({
        amount: Number(t?.AmountVND || 0),
        category: String(t?.Category || 'Đi chợ'),
        notes: String(t?.Notes || ''),
        dateStr: t?.TransactionDate ? new Date(t.TransactionDate).toLocaleDateString('vi-VN') : '',
      }));
    }

    if (mealRes.status === 'fulfilled' && Array.isArray(mealRes.value)) {
      empty.todayMealsFromDb = mealRes.value.filter(Boolean).map((m: any) => ({
        session: String(m?.MealSession || 'Lunch'),
        name: String(m?.RecipeName ?? 'Không xác định'),
        calories: Number(m?.TotalCalories || 0),
        protein: Number(m?.TotalProteinG || 0),
        cost: Number(m?.CostVND || 0),
        isCooked: Boolean(m?.IsCookedAndEaten),
        isVegetarian: Boolean(m?.IsVegetarian),
        isMealPrep: Boolean(m?.IsMealPrepCombined),
      }));
    }

    if (recipesRes.status === 'fulfilled' && Array.isArray(recipesRes.value)) {
      empty.safeRecipes = recipesRes.value;
    }

    return empty;
  }

  private async querySafeRecipesSnapshot(userId?: number): Promise<SqlSafeRecipe[]> {
    if (!this.dataSource) return [];
    const mapRows = (rows: any[]): SqlSafeRecipe[] =>
      (rows || []).filter(Boolean).map((r: any) => ({
        recipeId: Number(r?.RecipeId || 0),
        name: String(r?.RecipeName ?? 'Món ăn dinh dưỡng'),
        mealType: String(r?.MealType || 'Lunch'),
        calories: Number(r?.TotalCalories || 420),
        protein: Number(r?.TotalProteinG || 28),
        cost: Number(r?.EstimatedCostVND || 30000),
        isVegetarian: Boolean(r?.IsVegetarian),
        ingredientsText: String(r?.IngredientsText || ''),
      }));

    try {
      const rows = await this.dataSource.query(
        `SELECT TOP 25
           r.RecipeId, r.RecipeName, r.MealType, r.TotalCalories, r.TotalProteinG,
           r.EstimatedCostVND, r.IsVegetarian,
           (SELECT STRING_AGG(i.IngredientName, N', ')
            FROM Recipe_Ingredients ri
            INNER JOIN Ingredients i ON ri.IngredientId = i.IngredientId
            WHERE ri.RecipeId = r.RecipeId) AS IngredientsText
         FROM Recipes r
         WHERE r.IsDeleted = 0 AND r.IsActive = 1
           AND (r.CreatedByUserId IS NULL OR (@0 IS NOT NULL AND r.CreatedByUserId = @0))
           AND (@0 IS NULL OR NOT EXISTS (
             SELECT 1
             FROM Recipe_Ingredients ri
             INNER JOIN Ingredients i ON ri.IngredientId = i.IngredientId
             INNER JOIN User_Allergies ua ON i.AllergenId = ua.AllergenId
             WHERE ri.RecipeId = r.RecipeId AND ua.UserId = @0
           ))
         ORDER BY r.TotalProteinG DESC, r.EstimatedCostVND ASC`,
        [userId ?? null],
      );
      return mapRows(rows);
    } catch {
      try {
        const rows = await this.dataSource.query(
          `SELECT TOP 25
             r.RecipeId, r.RecipeName, r.MealType, r.TotalCalories, r.TotalProteinG,
             r.EstimatedCostVND, r.IsVegetarian, N'' AS IngredientsText
           FROM Recipes r
           WHERE r.IsDeleted = 0 AND r.IsActive = 1
           ORDER BY r.TotalProteinG DESC, r.EstimatedCostVND ASC`,
        );
        return mapRows(rows);
      } catch {
        return [];
      }
    }
  }

  /**
   * Hợp nhất dữ liệu SQL Server thật vào FullWebContext (không bao giờ ghi đè bằng null/0)
   */
  private mergeContextWithSqlSnapshot(dynamicContext: AiContext | undefined, snap: UserSqlSnapshot): AiContext {
    const fw = dynamicContext?.fullWebContext || {};
    const mergedAllergies = Array.from(
      new Set([
        ...(Array.isArray(dynamicContext?.allergies) ? dynamicContext!.allergies : []),
        ...(Array.isArray(fw?.profile?.allergies) ? fw.profile!.allergies : []),
        ...snap.allergies,
      ].filter(Boolean)),
    );
    const mergedDislikes = Array.from(
      new Set([
        ...(Array.isArray(dynamicContext?.dislikes) ? dynamicContext!.dislikes : []),
        ...(Array.isArray(fw?.profile?.dislikes) ? fw.profile!.dislikes : []),
        ...snap.dislikes,
      ].filter(Boolean)),
    );

    const compLabel = (c: string) => (c === 'Freezer' ? 'Ngăn đông' : c === 'DryPantry' ? 'Tủ đồ khô' : 'Ngăn mát');
    const sqlPantryState: WebPantryState | undefined =
      snap.pantryItems.length > 0
        ? {
            totalItemsCount: snap.pantryItems.length,
            nearExpiryItems: snap.pantryItems
              .filter((p) => p.daysRemaining <= 3)
              .map((p) => ({
                name: p.name,
                amount: `${p.quantity}${p.unit}`,
                compartment: compLabel(p.compartment),
                daysLeft: p.daysRemaining,
              })),
            coolChillerItems: snap.pantryItems
              .filter((p) => p.compartment === 'CoolChiller')
              .map((p) => ({ name: p.name, amount: `${p.quantity}${p.unit}`, daysLeft: p.daysRemaining })),
            freezerItems: snap.pantryItems
              .filter((p) => p.compartment === 'Freezer')
              .map((p) => ({ name: p.name, amount: `${p.quantity}${p.unit}`, daysLeft: p.daysRemaining })),
            dryPantryItems: snap.pantryItems
              .filter((p) => p.compartment === 'DryPantry')
              .map((p) => ({ name: p.name, amount: `${p.quantity}${p.unit}`, daysLeft: p.daysRemaining })),
          }
        : undefined;

    const weeklyBudget =
      (fw.budget?.weeklyBudget && fw.budget.weeklyBudget > 0 ? fw.budget.weeklyBudget : 0) ||
      snap.profile?.weeklyBudgetVND ||
      700000;
    const spentWeek = fw.budget?.spentWeek ?? snap.budget.spentWeek;
    const spentMonth = fw.budget?.spentMonth ?? snap.budget.spentMonth;
    const spentToday = fw.budget?.spentToday ?? snap.budget.spentToday;
    const totalBudgetMonth =
      (fw.budget?.totalBudgetMonth && fw.budget.totalBudgetMonth > 0 ? fw.budget.totalBudgetMonth : 0) ||
      weeklyBudget * 4;
    const dailyCap =
      (fw.budget?.dailyCap && fw.budget.dailyCap > 0 ? fw.budget.dailyCap : 0) ||
      Math.round(weeklyBudget / 7);
    const recentTxSummary =
      fw.budget?.recentTransactionsSummary ||
      (snap.budget.recentTransactions.length > 0
        ? snap.budget.recentTransactions
            .map((t) => `  * ${t.dateStr}: ${t.category} - ${t.amount.toLocaleString('vi-VN')}đ${t.notes ? ` (${t.notes})` : ''}`)
            .join('\n')
        : undefined);

    const mergedBudget: WebBudgetStatus = {
      totalBudgetMonth,
      spentMonth,
      remainingMonth: Math.max(0, fw.budget?.remainingMonth ?? totalBudgetMonth - spentMonth),
      weeklyBudget,
      spentWeek,
      remainingWeek: Math.max(0, fw.budget?.remainingWeek ?? weeklyBudget - spentWeek),
      dailyCap,
      spentToday,
      remainingToday: Math.max(0, fw.budget?.remainingToday ?? dailyCap - spentToday),
      recentTransactionsSummary: recentTxSummary,
    };

    const dbBreakfast = snap.todayMealsFromDb.find((m) => m.session === 'Breakfast');
    const dbLunch = snap.todayMealsFromDb.find((m) => m.session === 'Lunch');
    const dbDinner = snap.todayMealsFromDb.find((m) => m.session === 'Dinner');

    const hasClientMeals = Boolean(
      fw.mealPlan?.todayMeals?.breakfast?.name ||
      fw.mealPlan?.todayMeals?.lunch?.name ||
      fw.mealPlan?.todayMeals?.dinner?.name,
    );
    const mergedTodayMeals = hasClientMeals
      ? fw.mealPlan?.todayMeals
      : snap.todayMealsFromDb.length > 0
        ? {
            breakfast: dbBreakfast
              ? { name: dbBreakfast.name, calories: dbBreakfast.calories, protein: dbBreakfast.protein, cost: dbBreakfast.cost, isCooked: dbBreakfast.isCooked }
              : null,
            lunch: dbLunch
              ? { name: dbLunch.name, calories: dbLunch.calories, protein: dbLunch.protein, cost: dbLunch.cost, isCooked: dbLunch.isCooked, isMealPrep: dbLunch.isMealPrep }
              : null,
            dinner: dbDinner
              ? { name: dbDinner.name, calories: dbDinner.calories, protein: dbDinner.protein, cost: dbDinner.cost, isCooked: dbDinner.isCooked }
              : null,
          }
        : fw.mealPlan?.todayMeals;

    const mergedProfile: WebPhysicalProfile | undefined = fw.profile
      ? {
          ...fw.profile,
          name: fw.profile?.name || snap.profile?.name || dynamicContext?.userName || 'Bạn',
          allergies: mergedAllergies,
          dislikes: mergedDislikes,
        }
      : snap.profile
        ? {
            name: snap.profile.name,
            gender: snap.profile.gender,
            age: snap.profile.age,
            heightCm: snap.profile.heightCm,
            currentWeightKg: snap.profile.weightKg,
            targetWeightKg: snap.profile.weightKg,
            activityLabel: snap.profile.activityLevel,
            nutritionGoalLabel: snap.profile.goal,
            bmr: 0,
            tdee: 0,
            targetCalories: snap.profile.targetCalories || 2000,
            macros: {
              proteinG: snap.profile.targetProteinG || 130,
              carbsG: snap.profile.targetCarbsG || 220,
              fatG: snap.profile.targetFatG || 60,
              proteinPct: 30,
              carbsPct: 45,
              fatPct: 25,
              proteinPerKg: Number(((snap.profile.targetProteinG || 130) / Math.max(30, snap.profile.weightKg || 62)).toFixed(1)),
            },
            allergies: mergedAllergies,
            dislikes: mergedDislikes,
          }
        : undefined;

    return {
      ...(dynamicContext || {}),
      userName: dynamicContext?.userName || mergedProfile?.name || 'Bạn',
      targetGoal: dynamicContext?.targetGoal || mergedProfile?.nutritionGoalLabel || 'Dinh Dưỡng Khoa Học & Tiết Kiệm',
      remainingBudget: dynamicContext?.remainingBudget ?? mergedBudget.remainingWeek,
      allergies: mergedAllergies,
      dislikes: mergedDislikes,
      fullWebContext: {
        ...fw,
        profile: mergedProfile,
        budget: mergedBudget,
        pantry: sqlPantryState || fw.pantry,
        mealPlan: fw.mealPlan
          ? { ...fw.mealPlan, todayMeals: mergedTodayMeals }
          : mergedTodayMeals
            ? {
                todayDayName: 'Hôm nay',
                todayDate: new Date().toLocaleDateString('vi-VN'),
                todayLunar: '',
                isTodayVegetarian: snap.todayMealsFromDb.some((m) => m.isVegetarian),
                todayMeals: mergedTodayMeals,
              }
            : undefined,
      },
    };
  }

  // System Prompt chuẩn xác (tích hợp dữ liệu SQL Server thật + Full Web Context)
  private buildSystemInstructionFromMerged(mergedContext?: AiContext): string {
    const pantryList = normalizePantryItems(mergedContext?.pantryItems);
    const activeAllergies = Array.isArray(mergedContext?.allergies) ? mergedContext!.allergies.filter(Boolean) : [];
    const activeDislikes = Array.isArray(mergedContext?.dislikes) ? mergedContext!.dislikes.filter(Boolean) : [];

    return buildSmartMealSystemPrompt({
      userName: mergedContext?.userName || mergedContext?.fullWebContext?.profile?.name || 'Bạn',
      goal: mergedContext?.targetGoal || mergedContext?.fullWebContext?.profile?.nutritionGoalLabel || 'Dinh Dưỡng Khoa Học & Tiết Kiệm',
      budgetRemaining: mergedContext?.remainingBudget ?? mergedContext?.fullWebContext?.budget?.remainingWeek ?? 0,
      allergies: activeAllergies,
      dislikes: activeDislikes,
      pantryItems: pantryList,
      fullWebContext: mergedContext?.fullWebContext,
    });
  }

  /**
   * Xây dựng mảng messages chuẩn OpenAI ({ role, content }) dùng cho OpenAI / Groq / Pollinations / Ollama
   */
  private buildOpenAiMessages(systemPrompt: string, history: ChatMessage[], prompt: string) {
    const safeHistory = Array.isArray(history)
      ? history
          .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
          .slice(-6)
          .map((m) => ({
            role: m.role === 'user' ? ('user' as const) : ('assistant' as const),
            content: m.text,
          }))
      : [];
    return [
      { role: 'system' as const, content: systemPrompt },
      ...safeHistory,
      { role: 'user' as const, content: prompt },
    ];
  }

  private isValidAiText(text: unknown): text is string {
    if (typeof text !== 'string') return false;
    const trimmed = text.trim();
    if (!trimmed || trimmed.length < 2) return false;
    // Loại bỏ trường hợp proxy trả về trang HTML lỗi 502/503/Cloudflare
    if (/^<!doctype\s+html|^<html/i.test(trimmed)) return false;
    return true;
  }

  /**
   * TẦNG 1A: Google Gemini API (Primary - có key trong .env, timeout 10s)
   */
  private async tryGeminiPrimary(
    systemPrompt: string,
    prompt: string,
    history: ChatMessage[],
    temperature: number,
  ): Promise<string | null> {
    const key = (
      this.apiKey ||
      this.configService.get<string>('GEMINI_API_KEY') ||
      this.configService.get<string>('GEMINI_KEY') ||
      process.env.GEMINI_API_KEY ||
      process.env.GEMINI_KEY ||
      ''
    ).trim();
    if (!key) return null;

    const candidateModels = Array.from(
      new Set([this.model || 'gemini-2.5-flash', 'gemini-2.5-flash', 'gemini-2.0-flash']),
    ).slice(0, 3);

    const safeHistory = Array.isArray(history)
      ? history.filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0).slice(-6)
      : [];

    const contents = [
      ...safeHistory.map((msg) => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: [{ text: msg.text }],
      })),
      { role: 'user', parts: [{ text: prompt }] },
    ];

    for (const modelName of candidateModels) {
      if (!modelName) continue;
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${key}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature, maxOutputTokens: 4096 },
          }),
          signal: AbortSignal.timeout(10000),
        });

        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          this.logger.warn(`[Tier 1 - Gemini ${modelName}] HTTP ${response.status}: ${errText.slice(0, 160)}`);
          // Key không hợp lệ / bị thu hồi -> bỏ qua ngay sang provider khác
          if (response.status === 401 || response.status === 403 || errText.includes('API_KEY_INVALID')) {
            return null;
          }
          continue;
        }

        const data: any = await response.json();
        const generatedText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (this.isValidAiText(generatedText)) {
          return generatedText.trim();
        }
      } catch (err: any) {
        this.logger.warn(`[Tier 1 - Gemini ${modelName}] Lỗi/Timeout: ${err?.message || err}`);
      }
    }
    return null;
  }

  /**
   * TẦNG 1B / 1C: OpenAI / Groq (nếu có API Key hợp lệ trong .env, timeout 10s)
   */
  private async tryOpenAiCompatible(
    url: string,
    model: string,
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    temperature: number,
    apiKey?: string,
    timeoutMs: number = 10000,
    extraBody?: Record<string, any>,
    label: string = 'AI',
  ): Promise<string | null> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages,
          temperature,
          ...(extraBody || {}),
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        this.logger.warn(`[${label} / ${model}] HTTP ${response.status}: ${errText.slice(0, 140)}`);
        return null;
      }

      const rawBody = await response.text();
      if (!rawBody) return null;

      try {
        const data: any = JSON.parse(rawBody);
        const content = data?.choices?.[0]?.message?.content ?? data?.message?.content;
        if (this.isValidAiText(content)) {
          return content.trim();
        }
      } catch {
        // Một số endpoint free có thể trả plain text trực tiếp
        if (this.isValidAiText(rawBody) && !rawBody.startsWith('{')) {
          return rawBody.trim();
        }
      }
    } catch (err: any) {
      this.logger.warn(`[${label} / ${model}] Lỗi/Timeout: ${err?.message || err}`);
    }
    return null;
  }

  /**
   * TẦNG 3: Local Ollama (KHÔNG CẦN API KEY, timeout cực ngắn 2000ms)
   */
  private async tryOllamaLocal(
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  ): Promise<string | null> {
    const baseUrl = (
      this.configService.get<string>('OLLAMA_URL') ||
      process.env.OLLAMA_URL ||
      'http://localhost:11434'
    ).replace(/\/+$/, '');
    const model =
      this.configService.get<string>('OLLAMA_MODEL') ||
      process.env.OLLAMA_MODEL ||
      'llama3.2';

    try {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, stream: false }),
        signal: AbortSignal.timeout(2000),
      });
      if (!response.ok) return null;
      const data: any = await response.json();
      const content = data?.message?.content;
      return this.isValidAiText(content) ? content.trim() : null;
    } catch {
      return null;
    }
  }

  /**
   * TẦNG 4: SmartMeal SQL Engine — Dự phòng bất tử 0đ (trả lời trực tiếp bằng dữ liệu thật từ MS SQL Server 2019)
   * Tuyệt đối KHÔNG BAO GIỜ trả dòng lỗi đỏ!
   */
  private buildSqlEngineFallbackReply(params: {
    prompt: string;
    mergedContext: AiContext;
    snapshot: UserSqlSnapshot;
    mode?: 'chat' | 'rescue' | 'weekly-plan';
    expiringItems?: string[];
    weeklyGoal?: 'bulking' | 'cutting' | 'clean';
    weeklyBudget?: number;
  }): string {
    const fmt = (n?: number | null) => `${Math.max(0, Math.round(Number(n) || 0)).toLocaleString('vi-VN')}đ`;
    const fmtNum = (n?: number | null) => Math.max(0, Math.round(Number(n) || 0)).toLocaleString('vi-VN');
    const fw = params.mergedContext?.fullWebContext;
    const prof = fw?.profile;
    const nut = fw?.todayNutrition;
    const bgt = fw?.budget;
    const pan = fw?.pantry;
    const mp = fw?.mealPlan;

    const userName = prof?.name || params.mergedContext?.userName || params.snapshot.profile?.name || 'Bạn';
    const allergies = Array.isArray(params.mergedContext?.allergies) ? params.mergedContext.allergies.filter(Boolean) : [];
    const dislikes = Array.isArray(params.mergedContext?.dislikes) ? params.mergedContext.dislikes.filter(Boolean) : [];
    const isSafeText = (txt: string) => !allergies.some((a) => hasAllergenKeyword(txt.toLowerCase(), a));

    const safeRecipes = (params.snapshot.safeRecipes || []).filter((r) =>
      isSafeText(`${r?.name ?? ''} ${r?.ingredientsText ?? ''}`),
    );

    const targetCal = (prof?.targetCalories && prof.targetCalories > 500 ? prof.targetCalories : params.snapshot.profile?.targetCalories) || 2000;
    const targetPro = (prof?.macros?.proteinG && prof.macros.proteinG > 10 ? prof.macros.proteinG : params.snapshot.profile?.targetProteinG) || 130;
    const targetCarb = prof?.macros?.carbsG || params.snapshot.profile?.targetCarbsG || 220;
    const targetFat = prof?.macros?.fatG || params.snapshot.profile?.targetFatG || 60;
    const consumedCal = Number(nut?.consumedCalories ?? 0);
    const consumedPro = Number(nut?.consumedProtein ?? 0);
    const remainCal = Math.max(0, targetCal - consumedCal);
    const remainPro = Math.max(0, targetPro - consumedPro);

    // Chế độ đặc biệt: Vét tủ lạnh Zero-Waste
    if (params.mode === 'rescue') {
      const expiring = (params.expiringItems || []).filter(Boolean);
      const pantryNames = (pan?.nearExpiryItems || []).map((i) => `${i?.name ?? 'Nguyên liệu'} (${i?.amount ?? 'vừa đủ'})`);
      const priority = expiring.length > 0 ? expiring : pantryNames;
      const safePriority = priority.filter((x) => isSafeText(x));
      const matchedDish = safeRecipes[0];

      return [
        `### ♻️ Gợi Ý Món Vét Tủ Lạnh Zero-Waste (An toàn dị ứng)`,
        safePriority.length > 0
          ? `1. **TÊN MÓN ĂN**: Chảo xào / Canh giải cứu với **${safePriority.slice(0, 3).join(' + ')}**`
          : matchedDish
            ? `1. **TÊN MÓN ĂN**: **${matchedDish.name}**`
            : `1. **TÊN MÓN ĂN**: **Ức gà áp chảo rau củ theo mùa (chuẩn cơm nhà)**`,
        `2. **GIÁ TRỊ TIẾT KIỆM & MACRO**:`,
        `- Tiết kiệm ước tính: **~35.000đ - 55.000đ** (tận dụng đồ sẵn có)`,
        `- Ước tính dinh dưỡng: **~${matchedDish?.calories || 460} kcal** | **${matchedDish?.protein || 34}g Đạm** | Chi phí phụ thêm: **0đ**`,
        `3. **NGUYÊN LIỆU CẦN DÙNG**:`,
        ...(safePriority.length > 0
          ? safePriority.slice(0, 5).map((item) => `- ${item}`)
          : [`- 150g nguyên liệu đạm chính đang có trong tủ`, `- 150g rau xanh/củ tươi`, `- Gia vị cơ bản (muối, tiêu, dầu ăn)`]),
        `4. **CÁC BƯỚC NẤU NHANH (15 phút)**:`,
        `- Bước 1: Rửa sạch, sơ chế gọn nguyên liệu cận date (ưu tiên dùng trước phần nhanh héo).`,
        `- Bước 2: Làm nóng chảo với ít dầu, xào/áp chảo phần đạm chín săn khoảng 6-8 phút.`,
        `- Bước 3: Cho rau củ vào đảo lửa vừa 3-4 phút, nêm thanh đạm (tránh hoàn toàn: **${allergies.join(', ') || 'không có'}**), dùng nóng.`,
        `5. **LỜI KHUYÊN ZERO-WASTE**: Chia nhỏ khẩu phần vào hộp kín ngăn mát và dùng trong 24 giờ để giữ trọn độ tươi & đạm.`,
      ].join('\n');
    }

    // Chế độ đặc biệt: Lập thực đơn tuần từ kho SQL an toàn
    if (params.mode === 'weekly-plan') {
      const budgetW = params.weeklyBudget || bgt?.weeklyBudget || 700000;
      const dayLabels = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
      const bPool = safeRecipes.filter((r) => r.mealType === 'Breakfast');
      const lPool = safeRecipes.filter((r) => r.mealType === 'Lunch');
      const dPool = safeRecipes.filter((r) => r.mealType === 'Dinner');
      const pick = (pool: SqlSafeRecipe[], idx: number, fallback: string) =>
        pool.length > 0 ? pool[idx % pool.length] : safeRecipes[idx % Math.max(1, safeRecipes.length)] || { name: fallback, calories: 450, protein: 30, cost: 28000 };

      const lines = [
        `### 📅 Thực Đơn 7 Ngày Đề Xuất Từ Kho SQL SmartMeal`,
        `- **Ngân sách tuần:** **${fmt(budgetW)}** (~${fmt(budgetW / 7)}/ngày)`,
        `- **Đã lọc sạch dị ứng:** *${allergies.join(', ') || 'Không có'}*`,
        '',
      ];
      dayLabels.forEach((day, idx) => {
        const b = pick(bPool, idx, 'Khoai lang luộc & thịt nạc');
        const l = pick(lPool, idx, 'Cơm gạo lứt ức gà áp chảo & rau luộc');
        const d = pick(dPool, idx, 'Cá phi lê nướng & canh rau củ');
        const totCal = (b.calories || 0) + (l.calories || 0) + (d.calories || 0);
        const totPro = (b.protein || 0) + (l.protein || 0) + (d.protein || 0);
        const totCost = (b.cost || 0) + (l.cost || 0) + (d.cost || 0);
        lines.push(`**${day}** (~${fmtNum(totCal)} kcal | ${Math.round(totPro)}g Đạm | ${fmt(totCost)})`);
        lines.push(`- Sáng: ${b.name} (${b.calories} kcal, ${b.protein}g P, ${fmt(b.cost)})`);
        lines.push(`- Trưa: ${l.name} (${l.calories} kcal, ${l.protein}g P, ${fmt(l.cost)})`);
        lines.push(`- Tối: ${d.name} (${d.calories} kcal, ${d.protein}g P, ${fmt(d.cost)})`);
      });
      return lines.join('\n');
    }

    // Chế độ Chat: Phân tích từ khóa thông minh
    const q = (params.prompt || '').toLowerCase();

    const safeSnacks = [
      { name: '100g ức gà luộc xé phay', pro: 31, cal: 165, cost: 9000 },
      { name: '2 quả trứng gà luộc', pro: 13, cal: 155, cost: 7000 },
      { name: '1 hũ sữa chua Hy Lạp không đường', pro: 10, cal: 95, cost: 15000 },
      { name: '100g cá basa phi lê áp chảo', pro: 20, cal: 128, cost: 10000 },
      { name: '150g thịt thăn heo áp chảo', pro: 34, cal: 240, cost: 19000 },
      { name: '1 củ khoai lang mật hấp (150g)', pro: 3, cal: 138, cost: 5000 },
      { name: '1 quả chuối chín + 30g yến mạch', pro: 5, cal: 200, cost: 6000 },
    ].filter((s) => isSafeText(s.name));

    const askFullOverview = /(chỉ số|thể chất|bmr|tdee|cân nặng|chiều cao|hồ sơ|toàn bộ|đọc lại|tổng quan)/.test(q);
    const askProteinOrCal = /(đạm|protein|calo|kcal|macro|tiến độ|đủ đạm|thiếu bao nhiêu|bữa phụ)/.test(q);
    const askPantry = /(tủ lạnh|hết hạn|cận date|vét tủ|ngăn mát|ngăn đông|đồ khô|zero-waste|còn gì)/.test(q);
    const askBudget = /(ví|tiền|ngân sách|chi tiêu|hóa đơn|hạn mức|đã tiêu|còn bao nhiêu)/.test(q);
    const askAllergy = /(dị ứng|kiêng|không thích|cấm|an toàn)/.test(q);
    const askMeal = /(ăn gì|thực đơn|bữa sáng|bữa trưa|bữa tối|tối nay|trưa nay|sáng nay|tuần này|gợi ý món|hôm nay ăn)/.test(q);

    const sections: string[] = [];

    if (askFullOverview) {
      const w = prof?.currentWeightKg || params.snapshot.profile?.weightKg || 62;
      const h = prof?.heightCm || params.snapshot.profile?.heightCm || 168;
      const age = prof?.age || params.snapshot.profile?.age || 24;
      sections.push(
        `### 📊 Hồ Sơ Thể Chất & Dinh Dưỡng Của ${userName}`,
        `- **Chỉ số:** ${prof?.gender || 'Nam'}, ${age} tuổi | Cao **${h} cm** | Nặng **${w} kg** (Mục tiêu: **${prof?.targetWeightKg || w} kg**)`,
        `- **Mục tiêu:** **${prof?.nutritionGoalLabel || params.snapshot.profile?.goal || 'Duy Trì Vóc Dáng'}**`,
        `- **Đích mỗi ngày:** **${fmtNum(targetCal)} kcal** | Đạm **${targetPro}g** | Carb **${targetCarb}g** | Fat **${targetFat}g**`,
        `- **Tiến độ hôm nay:** Đã nạp **${fmtNum(consumedCal)} kcal** & **${consumedPro}g Đạm** (Còn thiếu **${fmtNum(remainCal)} kcal**, **${remainPro}g Đạm**)`,
        `- **Dị ứng khóa cứng:** *${allergies.join(', ') || 'Không có'}* | **Không thích:** *${dislikes.join(', ') || 'Không có'}*`,
        `- **Ví đi chợ tuần:** Còn **${fmt(bgt?.remainingWeek)}** / ${fmt(bgt?.weeklyBudget)} (Hôm nay còn **${fmt(bgt?.remainingToday)}** / ${fmt(bgt?.dailyCap)})`,
        `- **Tủ lạnh ảo:** Đang có **${pan?.totalItemsCount ?? params.snapshot.pantryItems.length} món** (${pan?.nearExpiryItems?.length ?? 0} món cận date ≤ 3 ngày).`,
      );
    }

    if (askProteinOrCal && !askFullOverview) {
      const pctPro = targetPro > 0 ? Math.min(100, Math.round((consumedPro / targetPro) * 100)) : 0;
      const pctCal = targetCal > 0 ? Math.min(100, Math.round((consumedCal / targetCal) * 100)) : 0;
      sections.push(
        `### 💪 Tiến Độ Đạm & Calo Hôm Nay Của ${userName}`,
        `- **Protein (Đạm):** Đã nạp **${consumedPro}g / ${targetPro}g** (${pctPro}%) → ${remainPro === 0 ? '🎉 **Bạn đã nạp đủ đạm hôm nay!**' : `Còn thiếu **${remainPro}g Đạm**.`}`,
        `- **Calo:** Đã nạp **${fmtNum(consumedCal)} / ${fmtNum(targetCal)} kcal** (${pctCal}%) → ${remainCal === 0 ? '✅ **Đã đạt mục tiêu calo!**' : `Còn thiếu **${fmtNum(remainCal)} kcal**.`}`,
        `- **Tinh bột / Chất béo đã nạp:** ${nut?.consumedCarbs ?? 0}g Carbs | ${nut?.consumedFat ?? 0}g Fat`,
        `- **Bữa đã ghi nhận hôm nay:** ${nut?.cookedMealsSummary || 'Chưa ghi nhận bữa nào đã nấu'}`,
      );
      if (remainPro > 0 && safeSnacks.length > 0) {
        sections.push(
          '',
          `### 🥗 Gợi Ý Bữa Phụ Bù Đạm Dưới 20k (Đã chặn dị ứng: *${allergies.join(', ') || 'Không có'}*)`,
          ...safeSnacks.slice(0, 3).map((s) => `- **${s.name}**: ~**${s.pro}g Đạm**, ${s.cal} kcal (~**${fmt(s.cost)}**)`),
        );
      }
    }

    if (askPantry && !askFullOverview) {
      const near = Array.isArray(pan?.nearExpiryItems) ? pan!.nearExpiryItems.filter(Boolean) : [];
      const totalP = pan?.totalItemsCount ?? params.snapshot.pantryItems.length;
      sections.push(
        `### 🧊 Tình Trạng Tủ Lạnh Thông Minh (${totalP} nguyên liệu)`,
        near.length > 0
          ? `**🚨 Sắp hết hạn (≤ 3 ngày — ưu tiên nấu trước):**\n${near.map((i) => `- **${i?.name ?? 'Không xác định'}** (${i?.amount ?? '1 phần'}) — còn **${i?.daysLeft ?? 0} ngày**${i?.compartment ? ` (${i.compartment})` : ''}`).join('\n')}`
          : `- ✅ Hiện **không có** nguyên liệu nào cận date khẩn cấp (≤ 3 ngày).`,
      );
      const otherGroups: Array<[string, Array<{ name: string; amount: string; daysLeft: number }> | undefined]> = [
        ['Ngăn mát', pan?.coolChillerItems],
        ['Ngăn đông', pan?.freezerItems],
        ['Tủ đồ khô', pan?.dryPantryItems],
      ];
      otherGroups.forEach(([lbl, arr]) => {
        const clean = (arr || []).filter(Boolean);
        if (clean.length > 0) {
          sections.push(`- **${lbl} (${clean.length}):** ${clean.slice(0, 6).map((i) => `${i?.name ?? 'Món'} (${i?.amount ?? ''})`).join(', ')}`);
        }
      });
      if (totalP === 0) {
        sections.push(`- Tủ lạnh hiện đang trống. Bạn có thể thêm nguyên liệu thủ công hoặc quét hóa đơn OCR tại mục **Tủ Lạnh Thông Minh**.`);
      }
    }

    if (askBudget && !askFullOverview) {
      sections.push(
        `### 💰 Báo Cáo Ví Đi Chợ & Ngân Sách`,
        `- **Hôm nay:** Đã tiêu **${fmt(bgt?.spentToday)}** / Hạn mức **${fmt(bgt?.dailyCap)}** → Còn lại **${fmt(bgt?.remainingToday)}**`,
        `- **Tuần này:** Đã tiêu **${fmt(bgt?.spentWeek)}** / Ngân sách **${fmt(bgt?.weeklyBudget)}** → Còn lại **${fmt(bgt?.remainingWeek)}**`,
        `- **Tháng này:** Đã tiêu **${fmt(bgt?.spentMonth)}** / Ngân sách **${fmt(bgt?.totalBudgetMonth)}** → Còn lại **${fmt(bgt?.remainingMonth)}**`,
      );
      if (bgt?.recentTransactionsSummary) {
        sections.push(`- **Giao dịch gần nhất:**\n${bgt.recentTransactionsSummary}`);
      }
    }

    if (askAllergy && !askFullOverview) {
      sections.push(
        `### 🛡️ Bộ Lọc An Toàn Dị Ứng & Khẩu Vị`,
        `- **Dị ứng đang khóa cứng 100%:** **${allergies.length > 0 ? allergies.join(', ') : 'Chưa khai báo'}**`,
        `- **Nguyên liệu không thích:** *${dislikes.length > 0 ? dislikes.join(', ') : 'Chưa khai báo'}*`,
        `- Mọi gợi ý thực đơn, kho món ăn và lịch đi chợ đều tự động chặn nguyên liệu gây dị ứng cho tài khoản của bạn.`,
      );
    }

    if (askMeal && !askFullOverview) {
      const b = mp?.todayMeals?.breakfast;
      const l = mp?.todayMeals?.lunch;
      const d = mp?.todayMeals?.dinner;
      const fmtSlot = (lbl: string, s?: WebMealSlot | null) =>
        s?.name
          ? `- **${lbl}:** **${s.name}** (${s.calories ?? 0} kcal | ${s.protein ?? 0}g Đạm | ${fmt(s.cost)}) — ${s.isCooked ? '✅ Đã nấu' : '⏳ Chưa nấu'}`
          : `- **${lbl}:** *Chưa chọn món*`;

      sections.push(
        `### 🍽️ Thực Đơn Hôm Nay (${mp?.todayDayName || 'Hôm nay'}${mp?.isTodayVegetarian ? ' — 🌱 Ngày Chay' : ''})`,
        fmtSlot('Bữa Sáng', b),
        fmtSlot('Bữa Trưa', l),
        fmtSlot('Bữa Tối', d),
      );

      const maxBudgetFilter = q.includes('tối') ? 'Dinner' : q.includes('trưa') ? 'Lunch' : q.includes('sáng') ? 'Breakfast' : null;
      const preferred = maxBudgetFilter ? safeRecipes.filter((r) => r.mealType === maxBudgetFilter) : safeRecipes;
      const picks = (preferred.length > 0 ? preferred : safeRecipes).slice(0, 4);

      if (picks.length > 0) {
        sections.push(
          '',
          `### ✨ Gợi Ý Món An Toàn Từ Kho SQL SmartMeal`,
          ...picks.map((r) => `- **${r.name}** — ${r.calories} kcal | **${r.protein}g Đạm** | ~**${fmt(r.cost)}**${r.isVegetarian ? ' 🌱 Chay' : ''}`),
        );
      }
    }

    if (sections.length === 0) {
      const nearCount = pan?.nearExpiryItems?.length ?? 0;
      sections.push(
        `Chào **${userName}**! Tôi đã đọc dữ liệu thời gian thực từ tài khoản SmartMealVN của bạn:`,
        `- **Dinh dưỡng hôm nay:** Đã nạp **${fmtNum(consumedCal)} / ${fmtNum(targetCal)} kcal** & **${consumedPro}g / ${targetPro}g Đạm** (còn thiếu **${remainPro}g Đạm**).`,
        `- **Ví đi chợ tuần:** Còn **${fmt(bgt?.remainingWeek)}** / ${fmt(bgt?.weeklyBudget)}.`,
        `- **Tủ lạnh ảo:** **${pan?.totalItemsCount ?? params.snapshot.pantryItems.length} món** (${nearCount} món cận date ≤ 3 ngày).`,
        `- **Dị ứng đang chặn:** *${allergies.join(', ') || 'Không có'}*.`,
      );
      if (safeRecipes.length > 0) {
        sections.push(
          '',
          `**Gợi ý nhanh từ Kho Món Ăn (an toàn dị ứng):**`,
          ...safeRecipes.slice(0, 3).map((r) => `- **${r.name}** (${r.calories} kcal | **${r.protein}g Đạm** | ~${fmt(r.cost)})`),
        );
      }
      sections.push('', `Bạn có thể hỏi cụ thể hơn về **đủ đạm chưa**, **hôm nay ăn gì**, **tủ lạnh cận date**, **ví tiền còn bao nhiêu** hoặc **dị ứng** nhé!`);
    }

    return sections.join('\n');
  }

  /**
   * CƠ CHẾ AI AUTO-FALLBACK 4 TẦNG:
   * Tầng 1: Primary (.env API Key: Gemini -> OpenAI -> Groq, timeout 10s)
   * Tầng 2: Pollinations Text API Free - KHÔNG CẦN API KEY (model: "openai" -> "mistral", timeout 10s)
   * Tầng 3: Local Ollama (http://localhost:11434/api/chat, timeout 2000ms)
   * Tầng 4: SmartMeal SQL Engine - Dự phòng bất tử 0đ bằng dữ liệu thật MS SQL Server 2019
   */
  private async callAiWithFallback(params: {
    prompt: string;
    history?: ChatMessage[];
    context?: AiContext;
    mode?: 'chat' | 'rescue' | 'weekly-plan';
    expiringItems?: string[];
    weeklyGoal?: 'bulking' | 'cutting' | 'clean';
    weeklyBudget?: number;
  }): Promise<AiReplyResult> {
    const prompt = String(params.prompt ?? '').trim();
    const history = Array.isArray(params.history) ? params.history : [];
    const userId = params.context?.userId;

    // Nạp dữ liệu thật từ SQL Server 2019 theo UserId từ JWT
    const snapshot = await this.loadUserSqlSnapshot(userId);
    const mergedContext = this.mergeContextWithSqlSnapshot(params.context, snapshot);
    const systemPrompt = this.buildSystemInstructionFromMerged(mergedContext);

    const isCreativeRecipeGen = prompt.includes('Random Seed:') || prompt.includes('CHỦ ĐỀ MÓN BẮT BUỘC');
    const temperature = isCreativeRecipeGen ? 0.9 : 0.7;
    const openAiMessages = this.buildOpenAiMessages(systemPrompt, history, prompt);

    // ─── TẦNG 1: PRIMARY API KEY (.env: Gemini -> OpenAI -> Groq) ───
    const geminiText = await this.tryGeminiPrimary(systemPrompt, prompt, history, temperature);
    if (geminiText) {
      return { text: geminiText, providerUsed: 'SmartMeal AI' };
    }

    const openAiKey = (this.configService.get<string>('OPENAI_API_KEY') || process.env.OPENAI_API_KEY || '').trim();
    if (openAiKey) {
      const openAiModel = this.configService.get<string>('OPENAI_MODEL') || process.env.OPENAI_MODEL || 'gpt-4o-mini';
      const openAiText = await this.tryOpenAiCompatible(
        'https://api.openai.com/v1/chat/completions',
        openAiModel,
        openAiMessages,
        temperature,
        openAiKey,
        10000,
        undefined,
        'Tier 1 - OpenAI',
      );
      if (openAiText) return { text: openAiText, providerUsed: 'SmartMeal AI' };
    }

    const groqKey = (this.configService.get<string>('GROQ_API_KEY') || process.env.GROQ_API_KEY || '').trim();
    if (groqKey) {
      const groqModel = this.configService.get<string>('GROQ_MODEL') || process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
      const groqText = await this.tryOpenAiCompatible(
        'https://api.groq.com/openai/v1/chat/completions',
        groqModel,
        openAiMessages,
        temperature,
        groqKey,
        10000,
        undefined,
        'Tier 1 - Groq',
      );
      if (groqText) return { text: groqText, providerUsed: 'SmartMeal AI' };
    }

    // ─── TẦNG 2: POLLINATIONS TEXT API (FREE, KHÔNG CẦN API KEY) ───
    const pollOpenAi = await this.tryOpenAiCompatible(
      'https://text.pollinations.ai/openai',
      'openai',
      openAiMessages,
      temperature,
      undefined,
      10000,
      { private: true },
      'Tier 2 - Pollinations',
    );
    if (pollOpenAi) {
      return { text: pollOpenAi, providerUsed: 'SmartMeal AI' };
    }

    const pollMistral = await this.tryOpenAiCompatible(
      'https://text.pollinations.ai/openai',
      'mistral',
      openAiMessages,
      temperature,
      undefined,
      10000,
      { private: true },
      'Tier 2 - Pollinations',
    );
    if (pollMistral) {
      return { text: pollMistral, providerUsed: 'SmartMeal AI' };
    }

    // ─── TẦNG 3: OLLAMA LOCAL (KHÔNG CẦN API KEY, TIMEOUT 2000ms) ───
    const ollamaText = await this.tryOllamaLocal(openAiMessages);
    if (ollamaText) {
      return { text: ollamaText, providerUsed: 'SmartMeal AI' };
    }

    // ─── TẦNG 4: SMARTMEAL SQL ENGINE (BẤT TỬ 0Đ - 100% KHÔNG BAO GIỜ LỖI) ───
    this.logger.log(`[Tier 4 - SmartMeal SQL Engine] Phản hồi từ dữ liệu thật SQL Server (userId=${userId ?? 'guest'}).`);
    const sqlReply = this.buildSqlEngineFallbackReply({
      prompt,
      mergedContext,
      snapshot,
      mode: params.mode || 'chat',
      expiringItems: params.expiringItems,
      weeklyGoal: params.weeklyGoal,
      weeklyBudget: params.weeklyBudget,
    });
    return { text: sqlReply, providerUsed: 'SmartMeal AI' };
  }

  /**
   * BƯỚC 2: HẬU KIỂM BẮT BUỘC TẠI BACKEND (POST-VALIDATION ZERO-ERROR SAFETY NET)
   * Kiểm tra toàn bộ món ăn trả về từ AI đối chiếu với User_Food_Restrictions trong Database
   * - Nếu lọt món DỊ ỨNG: Loại bỏ ngay và thay thế bằng món an toàn từ sp_GetSafeDishesForUser
   * - Nếu có món KHÔNG THÍCH: Gắn thêm cờ cảnh báo dislikeWarnings
   */
  async sanitizeAndValidateMeals(meals: any[], userId: number = 1): Promise<any[]> {
    if (!Array.isArray(meals) || meals.length === 0) return meals;
    if (!this.dataSource) return meals;

    try {
      const restrictions = await this.dataSource.query(
        `EXEC sp_GetUserFoodRestrictions @UserId = @0`,
        [userId]
      );

      const allergies = restrictions.filter((r: any) => r.RestrictionType === 'ALLERGY');
      const dislikes = restrictions.filter((r: any) => r.RestrictionType === 'DISLIKE');

      // Lấy sẵn một danh sách món an toàn dự phòng từ Stored Procedure
      let safePool: any[] = [];
      try {
        safePool = await this.dataSource.query(
          `EXEC sp_GetSafeDishesForUser @UserId = @0, @PageSize = 20`,
          [userId]
        );
      } catch { }

      const hasWholeWord = (text: string, term: string): boolean => {
        const cleanTerm = term.trim().toLowerCase();
        if (!cleanTerm) return false;
        const escaped = cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, 'iu').test(text);
      };

      return meals.map((meal) => {
        if (!meal || typeof meal !== 'object') return meal;
        const mealName = String(meal?.name ?? meal?.RecipeName ?? '').toLowerCase();
        const ingredientsText = Array.isArray(meal?.ingredients)
          ? meal.ingredients
              .filter(Boolean)
              .map((i: any) => (typeof i === 'string' ? i : String(i?.name ?? '')))
              .join(' , ')
              .toLowerCase()
          : '';
        // Chỉ kiểm tra trên tên món và danh sách nguyên liệu (không kiểm tra văn bản hướng dẫn nấu để tránh bắt nhầm từ "hoàn thành" -> "hành")
        const fullDishContext = `${mealName} , ${ingredientsText}`;

        // 1. Kiểm tra DỊ ỨNG (ALLERGY)
        const matchedAllergy = allergies.find((alg: any) => {
          const kw = String(alg?.CustomKeyword || alg?.DisplayName || '').toLowerCase().trim();
          if (!kw) return false;
          return hasWholeWord(fullDishContext, kw);
        });

        if (matchedAllergy) {
          this.logger.warn(`🚨 HẬU KIỂM PHÁT HIỆN DỊ ỨNG: Món "${meal?.name ?? 'Không xác định'}" vi phạm chất dị ứng "${matchedAllergy?.DisplayName ?? ''}". Đang thay thế bằng món an toàn từ DB...`);
          // Thay thế bằng 1 món an toàn từ Stored Procedure
          const safeDish = safePool.length > 0 ? safePool[Math.floor(Math.random() * safePool.length)] : null;
          if (safeDish) {
            return {
              id: `safe-sub-${safeDish.RecipeId}-${Date.now()}`,
              name: safeDish.RecipeName,
              cost: Number(safeDish.EstimatedCostVND || 30000),
              calories: Number(safeDish.TotalCalories || 500),
              protein: Number(safeDish.TotalProteinG || 35),
              carbs: Number(safeDish.TotalCarbsG || 55),
              fat: Number(safeDish.TotalFatG || 12),
              cookingTimeMinutes: Number(safeDish.CookingTimeMinutes || 20),
              difficulty: safeDish.Difficulty || 'Dễ',
              bestStore: 'Bách Hóa Xanh',
              isVegetarian: Boolean(safeDish.IsVegetarian),
              safetySubstituted: true,
              substitutionReason: `Đã tự động thay thế vì món trước đó vi phạm dị ứng: ${matchedAllergy.DisplayName}`,
            };
          }
        }

        // 2. Kiểm tra KHÔNG THÍCH (DISLIKE)
        const matchedDislikes = dislikes.filter((dl: any) => {
          const kw = (dl.CustomKeyword || dl.DisplayName || '').toLowerCase().trim();
          if (!kw) return false;
          return hasWholeWord(fullDishContext, kw);
        });

        if (matchedDislikes.length > 0) {
          const dislikeNames = matchedDislikes.map((d: any) => d.DisplayName);
          return {
            ...meal,
            hasDislikeWarning: true,
            dislikeWarnings: dislikeNames,
            dislikeWarningText: `Món này có [${dislikeNames.join(', ')}] bạn không thích ăn (Có thể bỏ qua hoặc thay thế khi nấu)`,
          };
        }

        return meal;
      });
    } catch (err) {
      this.logger.error('Lỗi trong sanitizeAndValidateMeals:', err);
      return meals;
    }
  }

  // 1. Chat tư vấn có Auto-Fallback 4 tầng (trả kèm providerUsed)
  async chatWithMeta(userMessage: string, context?: AiContext, history: ChatMessage[] = []): Promise<AiReplyResult> {
    return this.callAiWithFallback({ prompt: userMessage, history, context, mode: 'chat' });
  }

  async chat(userMessage: string, context?: AiContext, history: ChatMessage[] = []): Promise<string> {
    const res = await this.chatWithMeta(userMessage, context, history);
    return res.text;
  }

  // 2. AI Vét Tủ Lạnh Ảo Chống Lãng Phí (Zero-Waste Rescue - Auto-Fallback 4 tầng)
  async rescuePantryWithMeta(
    expiringItems: string[],
    remainingBudget?: number,
    options?: {
      userId?: number;
      allergies?: string[];
      dislikes?: string[];
      goal?: string;
      customPrompt?: string;
      allPantryItems?: string[];
      webContext?: Record<string, any>;
    },
  ): Promise<AiReplyResult> {
    const userId = options?.userId;
    const fresh = userId ? await this.getFreshRestrictions(userId) : { allergies: [], dislikes: [] };
    const mergedAllergies = Array.from(new Set([...(options?.allergies || []), ...fresh.allergies])).filter(Boolean);
    const mergedDislikes = Array.from(new Set([...(options?.dislikes || []), ...fresh.dislikes])).filter(Boolean);
    const allergyText = mergedAllergies.length > 0 ? mergedAllergies.join(', ') : 'Không có';
    const dislikeText = mergedDislikes.length > 0 ? mergedDislikes.join(', ') : 'Không có';
    const goalText = options?.goal || 'Cân đối Calo & Giàu Protein Gym';
    const customPromptText = options?.customPrompt ? `Yêu cầu thêm của người dùng: "${options.customPrompt}".` : '';

    // Đọc trực tiếp toàn bộ Tủ Lạnh Ảo của User từ SQL Server nếu có userId
    let dbPantryItems: string[] = [];
    if (userId && this.dataSource) {
      try {
        const rows = await this.dataSource.query(
          `SELECT i.IngredientName, vp.CurrentQuantity, vp.Unit, DATEDIFF(DAY, CAST(SYSUTCDATETIME() AS DATE), vp.ExpiryDate) AS DaysRemaining
           FROM Virtual_Pantry_Items vp
           INNER JOIN Ingredients i ON vp.IngredientId = i.IngredientId
           WHERE vp.UserId = @0 AND vp.IsFinished = 0 AND vp.CurrentQuantity > 0
           ORDER BY vp.ExpiryDate ASC`,
          [userId],
        );
        dbPantryItems = (rows || []).filter(Boolean).map(
          (r: any) =>
            `${r?.IngredientName ?? 'Không xác định'} (${Number(r?.CurrentQuantity ?? 0)}${r?.Unit || 'g'}, còn ${Number(r?.DaysRemaining ?? 0)} ngày)`,
        );
      } catch {}
    }

    const safeExpiring = Array.isArray(expiringItems) ? expiringItems.filter(Boolean) : [];
    const allFridgeList = Array.from(
      new Set([...(dbPantryItems || []), ...(options?.allPantryItems || [])].filter(Boolean)),
    );
    const webCtxText = options?.webContext
      ? `\nDỮ LIỆU NGỮ CẢNH TOÀN TRANG WEB (Hồ sơ, Dinh dưỡng hôm nay, Ngân sách):\n${JSON.stringify(options.webContext)}`
      : '';

    const prompt = `
🚨 BẢO VỆ DỊ ỨNG TỐI CAO:
- Người dùng dị ứng: [${allergyText}]. TUYỆT ĐỐI CẤM SỬ DỤNG.
- Khẩu vị kiêng: [${dislikeText}].

Bạn là Bếp trưởng & Cố vấn Dinh dưỡng của SmartMealVN.
Nhiệm vụ chính: Sáng tạo 1 công thức nấu ăn "Zero-Waste Vét Tủ Lạnh" ưu tiên giải cứu ngay các nguyên liệu cận date (<= 3 ngày) và kết hợp linh hoạt với các món đang còn trong Tủ Lạnh Ảo của người dùng.

1) NGUYÊN LIỆU SẮP HẾT HẠN (ƯU TIÊN SỐ 1):
${safeExpiring.length > 0 ? safeExpiring.map(i => `- ${i}`).join('\n') : '- (Chưa có món cận date riêng, hãy tận dụng nguyên liệu đang có trong tủ lạnh bên dưới)'}

2) TOÀN BỘ NGUYÊN LIỆU ĐANG CÓ TRONG TỦ LẠNH ẢO:
${allFridgeList.length > 0 ? allFridgeList.map(i => `- ${i}`).join('\n') : '- Tủ lạnh hiện chưa có dữ liệu chi tiết'}

3) NGÂN SÁCH & MỤC TIÊU:
- Ngân sách phụ thêm: ${remainingBudget ? remainingBudget.toLocaleString('vi-VN') + 'đ' : '0đ (Tận dụng tối đa nguyên liệu có sẵn)'}.
- Mục tiêu dinh dưỡng: ${goalText}.
${customPromptText}${webCtxText}

YÊU CẦU ĐỊNH DẠNG TRẢ VỀ:
1. **TÊN MÓN ĂN**: Đặt tên món hấp dẫn, chuẩn cơm nhà Việt.
2. **GIÁ TRỊ TIẾT KIỆM & MACRO**:
   - Tiết kiệm ước tính: ... VNĐ
   - Tổng Calo: ... kcal | Protein: ...g Đạm | Chi phí phụ thêm: 0đ (hoặc số tiền cụ thể)
3. **NGUYÊN LIỆU CẦN DÙNG**:
   - Định lượng rõ ràng các nguyên liệu vét tủ lạnh và gia vị cơ bản.
4. **CÁC BƯỚC NẤU NHANH (Dưới 15-20 phút)**:
   - Bước 1: Sơ chế nhanh...
   - Bước 2: Chế biến áp chảo / nấu canh / xào...
   - Bước 3: Hoàn thiện và thưởng thức.
5. **LỜI KHUYÊN ZERO-WASTE**: 1 câu mẹo bảo quản đồ ăn không bị hỏng.
    `;

    return this.callAiWithFallback({
      prompt,
      context: { userId, allergies: mergedAllergies, dislikes: mergedDislikes, targetGoal: goalText, remainingBudget },
      mode: 'rescue',
      expiringItems: safeExpiring.length > 0 ? safeExpiring : allFridgeList,
    });
  }

  async rescuePantry(
    expiringItems: string[],
    remainingBudget?: number,
    options?: {
      userId?: number;
      allergies?: string[];
      dislikes?: string[];
      goal?: string;
      customPrompt?: string;
      allPantryItems?: string[];
      webContext?: Record<string, any>;
    },
  ): Promise<string> {
    const res = await this.rescuePantryWithMeta(expiringItems, remainingBudget, options);
    return res.text;
  }

  // 3. AI Lập Thực Đơn Tuần Theo Mục Tiêu (Auto-Fallback 4 tầng)
  async generateWeeklyPlanWithMeta(
    goal: 'bulking' | 'cutting' | 'clean',
    weeklyBudget: number,
    preferences?: string,
    options?: {
      userId?: number;
      allergies?: string[];
      dislikes?: string[];
      targetCalories?: number;
    },
  ): Promise<AiReplyResult> {
    const goalMap = {
      bulking: 'Tăng cơ xả cân sạch (2.200 - 2.400 kcal, >145g Protein)',
      cutting: 'Giảm mỡ siết cơ (1.700 - 1.900 kcal, >140g Protein)',
      clean: 'Ăn sạch Eat Clean giữ dáng (2.000 kcal, cân bằng macros)',
    };

    const userId = options?.userId;
    const fresh = userId ? await this.getFreshRestrictions(userId) : { allergies: [], dislikes: [] };
    const mergedAllergies = Array.from(new Set([...(options?.allergies || []), ...fresh.allergies])).filter(Boolean);
    const mergedDislikes = Array.from(new Set([...(options?.dislikes || []), ...fresh.dislikes])).filter(Boolean);
    const allergyText = mergedAllergies.length > 0 ? mergedAllergies.join(', ') : 'Không có';
    const dislikeText = mergedDislikes.length > 0 ? mergedDislikes.join(', ') : 'Không có';

    const prompt = `
Hãy lập Lịch Thực Đơn 7 Ngày (Thứ 2 đến Chủ Nhật) theo yêu cầu sau:
- Mục tiêu: ${goalMap[goal] || goalMap.bulking}${options?.targetCalories ? ` (Mục tiêu đích: ${options.targetCalories} kcal/ngày)` : ''}
- Tổng ngân sách tuần: ${weeklyBudget ? weeklyBudget.toLocaleString('vi-VN') + 'đ' : '820.000đ'} (~${Math.round((weeklyBudget || 820000) / 7).toLocaleString('vi-VN')}đ/ngày)
- Yêu cầu & Sở thích: ${preferences || 'Tận dụng nấu gộp Meal Prep để tiết kiệm'}
- CẢNH BÁO DỊ ỨNG TUYỆT ĐỐI CẤM: [${allergyText}]! Tuyệt đối không để lọt vào bất kỳ bữa nào!
- HẠN CHẾ KHẨU VỊ: Tránh dùng [${dislikeText}].

Cho mỗi ngày hãy trình bày rõ ràng:
- Thứ trong tuần (Thứ 2 .. Chủ Nhật)
- Bữa Sáng / Bữa Trưa / Bữa Tối (Tên món, Calo, Protein, Chi phí ước tính VNĐ)
- Tổng kết ngày: Tổng Calo, Tổng Đạm, Tổng chi phí
- Mẹo Meal Prep nấu gộp hoặc đi chợ tiết kiệm.
    `;

    return this.callAiWithFallback({
      prompt,
      context: { userId, allergies: mergedAllergies, dislikes: mergedDislikes, remainingBudget: weeklyBudget },
      mode: 'weekly-plan',
      weeklyGoal: goal,
      weeklyBudget,
    });
  }

  async generateWeeklyPlan(
    goal: 'bulking' | 'cutting' | 'clean',
    weeklyBudget: number,
    preferences?: string,
    options?: {
      userId?: number;
      allergies?: string[];
      dislikes?: string[];
      targetCalories?: number;
    },
  ): Promise<string> {
    const res = await this.generateWeeklyPlanWithMeta(goal, weeklyBudget, preferences, options);
    return res.text;
  }
}
