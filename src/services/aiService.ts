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

export interface WebMealPlanState {
  todayDayName: string;
  todayDate: string;
  todayLunar: string;
  isTodayVegetarian: boolean;
  todayMeals?: {
    breakfast: { name: string; calories: number; protein: number; cost: number; isCooked?: boolean };
    lunch: { name: string; calories: number; protein: number; cost: number; isMealPrep?: boolean; isCooked?: boolean };
    dinner: { name: string; calories: number; protein: number; cost: number; isCooked?: boolean };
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
  const mealPlanText = mp && mp.todayMeals
    ? `- Thực đơn hôm nay (${mp.todayDayName || 'Hôm nay'}, ${mp.todayDate || ''} - ${mp.todayLunar || ''})${mp.isTodayVegetarian ? ' [CHẾ ĐỘ ĂN CHAY]' : ''}:
  + Bữa Sáng: ${mp.todayMeals.breakfast?.name || 'Món sáng'} (${mp.todayMeals.breakfast?.calories || 0} kcal, ${mp.todayMeals.breakfast?.protein || 0}g đạm, ${fmtNum(mp.todayMeals.breakfast?.cost)}đ) - ${mp.todayMeals.breakfast?.isCooked ? '✅ Đã nấu/ăn' : '⏳ Chưa nấu'}
  + Bữa Trưa: ${mp.todayMeals.lunch?.name || 'Món trưa'} (${mp.todayMeals.lunch?.calories || 0} kcal, ${mp.todayMeals.lunch?.protein || 0}g đạm, ${fmtNum(mp.todayMeals.lunch?.cost)}đ${mp.todayMeals.lunch?.isMealPrep ? ', Meal Prep nấu gộp' : ''}) - ${mp.todayMeals.lunch?.isCooked ? '✅ Đã nấu/ăn' : '⏳ Chưa nấu'}
  + Bữa Tối: ${mp.todayMeals.dinner?.name || 'Món tối'} (${mp.todayMeals.dinner?.calories || 0} kcal, ${mp.todayMeals.dinner?.protein || 0}g đạm, ${fmtNum(mp.todayMeals.dinner?.cost)}đ) - ${mp.todayMeals.dinner?.isCooked ? '✅ Đã nấu/ăn' : '⏳ Chưa nấu'}
${mp.weeklyOverview ? `- Tổng quan lịch tuần 7 ngày:\n${mp.weeklyOverview}` : ''}`
    : `- Lịch thực đơn đang được quản lý trực tiếp tại tab Thực Đơn Dinh Dưỡng`;

  // 5. Tủ lạnh thông minh 3 ngăn & Cảnh báo Zero-Waste
  const pan = fw?.pantry;
  let pantrySection = '';
  if (pan) {
    const nearList = pan.nearExpiryItems && pan.nearExpiryItems.length > 0
      ? pan.nearExpiryItems.map(i => `  * 🚨 [CẬN DATE còn ${i.daysLeft} ngày] ${i.name} (${i.amount})${i.compartment ? ` ở ${i.compartment}` : ''}`).join('\n')
      : '  (Hiện không có nguyên liệu nào cận date khẩn cấp)';
    const chillerList = pan.coolChillerItems && pan.coolChillerItems.length > 0
      ? pan.coolChillerItems.map(i => `  * ${i.name} (${i.amount}) - HSD: còn ${i.daysLeft} ngày`).join('\n')
      : '  (Ngăn mát trống)';
    const freezerList = pan.freezerItems && pan.freezerItems.length > 0
      ? pan.freezerItems.map(i => `  * ${i.name} (${i.amount}) - HSD: còn ${i.daysLeft} ngày`).join('\n')
      : '  (Ngăn đông trống)';
    const dryList = pan.dryPantryItems && pan.dryPantryItems.length > 0
      ? pan.dryPantryItems.map(i => `  * ${i.name} (${i.amount}) - HSD: còn ${i.daysLeft} ngày`).join('\n')
      : '  (Tủ đồ khô trống)';

    pantrySection = `- Tổng số nguyên liệu đang có trong tủ lạnh: ${pan.totalItemsCount} món
- NGUYÊN LIỆU CẬN DATE 1-2 NGÀY (ƯU TIÊN GIẢI CỨU ZERO-WASTE TIẾT KIỆM 0Đ):
${nearList}
- Ngăn mát (Cool Chiller):
${chillerList}
- Ngăn đông (Freezer):
${freezerList}
- Tủ đồ khô & Gia vị (Dry Pantry):
${dryList}`;
  } else {
    pantrySection = params.pantryItems && params.pantryItems.length > 0
      ? params.pantryItems.map(item => `- ${item.name} (${item.quantity})${item.isNearExpiry ? ' [Cận date]' : ''}`).join('\n')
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

4. PHONG CÁCH GIAO TIẾP:
- Thân thiện, tôn trọng, chuyên nghiệp và đầy thấu hiểu.
- Sử dụng Markdown rõ ràng: in đậm các con số quan trọng (**calo**, **protein**, **tiền chợ**), gạch đầu dòng mạch lạc.
- Khi người dùng hỏi chuyện ngoài lề hoặc chào hỏi xã giao, trả lời tự nhiên, ngắn gọn, súc tích.
`;
}

function normalizePantryItems(items?: (string | PantryItemContext)[]): PantryItemContext[] {
  if (!items || items.length === 0) return [];
  return items.map((it) => {
    if (typeof it === 'object' && it !== null && 'name' in it) {
      return {
        name: it.name,
        quantity: it.quantity || '1 phần',
        isNearExpiry: Boolean(it.isNearExpiry),
      };
    }
    const str = String(it);
    const isNear = str.includes('cận date') || str.includes('Cận date') || str.includes('[Cận date]');
    const cleanStr = str.replace(/\[cận date\]|\(cận date\)|cận date/gi, '').trim();
    const match = cleanStr.match(/^(.*?)\s*\((.*?)\)$/);
    if (match) {
      return { name: match[1].trim(), quantity: match[2].trim(), isNearExpiry: isNear };
    }
    return { name: cleanStr, quantity: '1 phần', isNearExpiry: isNear };
  });
}

/**
 * Gọi trực tiếp Google AI Studio (Gemini Flash Lite) nếu Backend NestJS chưa khởi động
 * Đảm bảo 100% sử dụng AI thật, tuân thủ đúng buildSmartMealSystemPrompt và loại bỏ hoàn toàn mock ảo.
 */
export const callDirectGemini = async (
  message: string,
  context?: AiContextPayload,
  history?: AiChatMessage[]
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

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${GEMINI_DIRECT_KEY}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 8192
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google AI Studio HTTP ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const reply = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!reply) {
    throw new Error('Google AI Studio không trả về nội dung phản hồi.');
  }
  return reply;
};

export const aiService = {
  // Gửi tin nhắn chat đến Gemini AI (Ưu tiên Backend NestJS -> Tự động fallback Direct Google Gemini Studio nếu Backend có sự cố)
  chat: async (message: string, context?: AiContextPayload, history?: AiChatMessage[]) => {
    try {
      const res = await fetchApi<{ success: boolean; reply: string }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message,
          context,
          history,
        }),
      });
      if (res && res.success && res.reply && !res.reply.includes('Chưa cấu hình GEMINI_API_KEY')) {
        return res;
      }
      throw new Error(res?.reply || 'Backend API returned error reply');
    } catch (backendError) {
      console.warn('Backend /ai/chat không phản hồi hoặc key lỗi, tự động kết nối trực tiếp Google AI Studio:', backendError);
      const directReply = await callDirectGemini(message, context, history);
      return { success: true, reply: directReply };
    }
  },

  // Yêu cầu AI sáng tạo món vét tủ lạnh chống lãng phí (Zero-Waste)
  rescueWaste: async (
    expiringItems: string[],
    remainingBudget?: number,
    options?: {
      customPrompt?: string;
      allergies?: string[];
      dislikes?: string[];
      goal?: string;
    }
  ) => {
    try {
      return await fetchApi<{ success: boolean; recipe: string }>('/ai/rescue-waste', {
        method: 'POST',
        body: JSON.stringify({
          expiringItems,
          remainingBudget,
          customPrompt: options?.customPrompt,
          allergies: options?.allergies,
          dislikes: options?.dislikes,
          goal: options?.goal,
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
      const prompt = `Bạn là Bếp trưởng Dinh dưỡng SmartMealVN.
Tôi có các đồ cận date trong tủ lạnh: ${expiringItems.length > 0 ? expiringItems.join(', ') : 'Thịt, rau củ có sẵn'}.
Ngân sách phụ thêm: ${remainingBudget ? remainingBudget.toLocaleString('vi-VN') + 'đ' : '0đ'}.
Mục tiêu dinh dưỡng: ${options?.goal || 'Chuẩn Gym giàu Protein'}.
${allergyConstraint}
${dislikeConstraint}
${customText}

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

  // Yêu cầu AI đổi một bữa ăn sang món mới kèm đầy đủ nguyên liệu & hướng dẫn nấu
  generateSingleMealSwap: async (params: {
    mealType: 'breakfast' | 'lunch' | 'dinner';
    isVegetarian: boolean;
    goal: string;
    budgetMax: number;
    allergies: string[];
    currentMealName?: string;
  }) => {
    const mealLabel = params.mealType === 'breakfast' ? 'Bữa Sáng' : params.mealType === 'lunch' ? 'Bữa Trưa' : 'Bữa Tối';
    const vegConstraint = params.isVegetarian
      ? '🌱 BẮT BUỘC 100% LÀ MÓN CHAY (VEGETARIAN) GIÀU ĐẠM THỰC VẬT: TUYỆT ĐỐI CẤM thịt, cá, tôm, mực, hải sản, nước mắm mặn. Nguồn đạm từ đậu hũ, nấm đùi gà/nấm hương, đậu gà, đậu cove, tempeh, yến mạch, hoặc trứng/sữa.'
      : 'Thực đơn mặn giàu protein chất lượng cao cho gymer (ức gà, cá, thịt bò nạc, trứng...).';
    const allergyConstraint = params.allergies && params.allergies.length > 0
      ? `🚫 TUYỆT ĐỐI CẤM CHẤT DỊ ỨNG SAU: ${params.allergies.join(', ')}`
      : 'Không có dị ứng đặc biệt.';

    const prompt = `Bạn là Chuyên gia Dinh dưỡng Thể hình và Đầu bếp Gym của SmartMealVN.
Hãy đổi sang 1 món ăn mới khác với món hiện tại ("${params.currentMealName || 'món cũ'}") cho ${mealLabel}.
YÊU CẦU:
1. ${vegConstraint}
2. ${allergyConstraint}
3. Mục tiêu thể hình: ${params.goal || 'Tăng cơ giảm mỡ'}
4. Ngân sách hợp lý sinh viên/dân văn phòng: dưới ${params.budgetMax ? params.budgetMax.toLocaleString('vi-VN') + 'đ' : '45.000đ'}.
5. Phải có ĐẦY ĐỦ danh sách nguyên liệu định lượng và CÁC BƯỚC NẤU CHI TIẾT từng bước (Bước 1, Bước 2, Bước 3...).

BẮT BUỘC TRẢ VỀ DUY NHẤT 1 ĐỐI TƯỢNG JSON (KHÔNG VIẾT CHỮ GIẢI THÍCH, KHÔNG BỌC TRONG MARKDOWN):
{
  "name": "Tên món ăn mới chuẩn Việt",
  "cuisineLabel": "🇻🇳 Việt Nam",
  "mealTypeLabel": "${mealLabel}",
  "calories": 480,
  "protein": 38,
  "carbs": 52,
  "fat": 12,
  "cost": 26000,
  "cookingTimeMinutes": 15,
  "difficulty": "Dễ",
  "bestStore": "Bách Hóa Xanh hoặc Chợ Dân Sinh",
  "isVegetarian": ${params.isVegetarian ? 'true' : 'false'},
  "ingredients": [
    { "name": "Tên nguyên liệu 1", "amount": "200", "unit": "g", "notes": "Sơ chế sạch" },
    { "name": "Tên nguyên liệu 2", "amount": "1", "unit": "bìa", "notes": "Cắt lát vừa ăn" }
  ],
  "instructions": "Bước 1: Sơ chế sạch sẽ các nguyên liệu...\\nBước 2: Cho nguyên liệu vào chảo áp chảo lửa vừa...\\nBước 3: Nêm nếm gia vị vừa ăn, dùng nóng kèm cơm lứt."
}`;

    try {
      let rawText = '';
      try {
        const res = await fetchApi<{ success: boolean; reply: string }>('/ai/chat', {
          method: 'POST',
          body: JSON.stringify({ message: prompt }),
        });
        if (res && res.success && res.reply && !res.reply.includes('Chưa cấu hình GEMINI_API_KEY')) {
          rawText = res.reply;
        } else {
          rawText = await callDirectGemini(prompt);
        }
      } catch {
        rawText = await callDirectGemini(prompt);
      }

      if (rawText) {
        const cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
        const start = cleaned.indexOf('{');
        const end = cleaned.lastIndexOf('}');
        if (start !== -1 && end !== -1) {
          const parsed = JSON.parse(cleaned.substring(start, end + 1));
          if (parsed && parsed.name) {
            return {
              name: parsed.name as string,
              cuisineLabel: (parsed.cuisineLabel || '🇻🇳 Việt Nam') as string,
              mealTypeLabel: (parsed.mealTypeLabel || mealLabel) as string,
              calories: Number(parsed.calories || 450),
              protein: Number(parsed.protein || 35),
              carbs: Number(parsed.carbs || 50),
              fat: Number(parsed.fat || 12),
              cost: Number(parsed.cost || 25000),
              cookingTimeMinutes: Number(parsed.cookingTimeMinutes || 15),
              difficulty: (parsed.difficulty || 'Dễ') as string,
              bestStore: (parsed.bestStore || (params.isVegetarian ? 'Chợ Dân Sinh' : 'Bách Hóa Xanh')) as string,
              isVegetarian: Boolean(parsed.isVegetarian ?? params.isVegetarian),
              allergenWarning: parsed.allergenWarning as string | undefined,
              ingredients: Array.isArray(parsed.ingredients) && parsed.ingredients.length > 0
                ? parsed.ingredients
                : [
                  { name: 'Nguyên liệu chính theo công thức', amount: 'Đủ 1 phần', unit: 'phần', notes: 'Sơ chế sạch trước khi nấu' },
                  { name: 'Gia vị chuẩn SmartMeal (tiêu, muối hồng, dầu olive)', amount: 'vừa đủ', unit: 'nhúm', notes: 'Gia giảm theo khẩu vị' },
                ],
              instructions: (parsed.instructions || 'Bước 1: Sơ chế nguyên liệu sạch sẽ.\\nBước 2: Chế biến theo phương pháp Clean/Gym trong 15 phút.\\nBước 3: Thưởng thức nóng.') as string,
            };
          }
        }
      }
    } catch (err) {
      console.warn('AI single meal swap generation encountered error, will use curated pool:', err);
    }
    return null;
  },
};
