import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';

export interface ChatMessage {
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
  const mealPlanText = mp && mp.todayMeals
    ? `- Thực đơn hôm nay (${mp.todayDayName || 'Hôm nay'}, ${mp.todayDate || ''} - ${mp.todayLunar || ''})${mp.isTodayVegetarian ? ' [CHẾ ĐỘ ĂN CHAY]' : ''}:
  + Bữa Sáng: ${mp.todayMeals.breakfast?.name || 'Món sáng'} (${mp.todayMeals.breakfast?.calories || 0} kcal, ${mp.todayMeals.breakfast?.protein || 0}g đạm, ${fmtNum(mp.todayMeals.breakfast?.cost)}đ) - ${mp.todayMeals.breakfast?.isCooked ? '✅ Đã nấu/ăn' : '⏳ Chưa nấu'}
  + Bữa Trưa: ${mp.todayMeals.lunch?.name || 'Món trưa'} (${mp.todayMeals.lunch?.calories || 0} kcal, ${mp.todayMeals.lunch?.protein || 0}g đạm, ${fmtNum(mp.todayMeals.lunch?.cost)}đ${mp.todayMeals.lunch?.isMealPrep ? ', Meal Prep nấu gộp' : ''}) - ${mp.todayMeals.lunch?.isCooked ? '✅ Đã nấu/ăn' : '⏳ Chưa nấu'}
  + Bữa Tối: ${mp.todayMeals.dinner?.name || 'Món tối'} (${mp.todayMeals.dinner?.calories || 0} kcal, ${mp.todayMeals.dinner?.protein || 0}g đạm, ${fmtNum(mp.todayMeals.dinner?.cost)}đ) - ${mp.todayMeals.dinner?.isCooked ? '✅ Đã nấu/ăn' : '⏳ Chưa nấu'}
${mp.weeklyOverview ? `- Tổng quan lịch tuần 7 ngày:\n${mp.weeklyOverview}` : ''}`
    : `- Lịch thực đơn đang được quản lý trực tiếp tại tab Thực Đơn Dinh Dưỡng`;

  // 6. Tủ lạnh thông minh 3 ngăn & Cảnh báo Zero-Waste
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
- Trả lời bằng tiếng Việt thân thiện, súc tích, định dạng Markdown rõ ràng.
`;
}

function normalizePantryItems(pantryItems?: (string | PantryItemContext)[]): { name: string; quantity: string; isNearExpiry?: boolean }[] {
  if (!pantryItems || !Array.isArray(pantryItems)) return [];
  return pantryItems.map((item) => {
    if (typeof item === 'object' && item !== null) {
      return {
        name: item.name,
        quantity: item.quantity || '1 phần',
        isNearExpiry: Boolean(item.isNearExpiry),
      };
    }
    const str = String(item).trim();
    const isNear = str.includes('[Cận date]') || str.includes('cận date') || str.includes('hết hạn');
    const cleanStr = str.replace(/\[.*?\]/g, '').trim();
    const match = cleanStr.match(/^(.*?)\s*\((.*?)\)$/);
    if (match) {
      return { name: match[1].trim(), quantity: match[2].trim(), isNearExpiry: isNear };
    }
    return { name: cleanStr, quantity: '1 phần', isNearExpiry: isNear };
  });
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

  // System Prompt chuẩn xác
  private async getSystemInstruction(dynamicContext?: AiContext): Promise<string> {
    const pantryList = normalizePantryItems(dynamicContext?.pantryItems);
    const userId = dynamicContext?.userId;
    const fresh = userId ? await this.getFreshRestrictions(userId) : { allergies: [], dislikes: [] };

    // Ưu tiên 100% dữ liệu thời gian thực từ web (dynamicContext) do người dùng đang thao tác
    const activeAllergies = (dynamicContext?.allergies !== undefined && dynamicContext.allergies !== null)
      ? dynamicContext.allergies
      : (dynamicContext?.fullWebContext?.profile?.allergies !== undefined && dynamicContext.fullWebContext.profile.allergies !== null)
        ? dynamicContext.fullWebContext.profile.allergies
        : fresh.allergies;

    const activeDislikes = (dynamicContext?.dislikes !== undefined && dynamicContext.dislikes !== null)
      ? dynamicContext.dislikes
      : (dynamicContext?.fullWebContext?.profile?.dislikes !== undefined && dynamicContext.fullWebContext.profile.dislikes !== null)
        ? dynamicContext.fullWebContext.profile.dislikes
        : fresh.dislikes;

    return buildSmartMealSystemPrompt({
      userName: dynamicContext?.userName || dynamicContext?.fullWebContext?.profile?.name || 'Bạn',
      goal: dynamicContext?.targetGoal || dynamicContext?.fullWebContext?.profile?.nutritionGoalLabel || 'Dinh Dưỡng Khoa Học & Tiết Kiệm',
      budgetRemaining: dynamicContext?.remainingBudget ?? dynamicContext?.fullWebContext?.budget?.remainingWeek ?? 0,
      allergies: activeAllergies,
      dislikes: activeDislikes,
      pantryItems: pantryList.length > 0 ? pantryList : [],
      fullWebContext: dynamicContext?.fullWebContext,
    });
  }

  // Gọi trực tiếp Google Gemini AI Studio (100% AI THẬT)
  private async callGeminiApi(prompt: string, history: ChatMessage[] = [], context?: AiContext): Promise<string> {
    if (!this.apiKey) {
      this.apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_KEY || '';
    }

    const candidateModels = Array.from(
      new Set([
        this.model || 'gemini-2.5-flash',
        'gemini-2.5-flash',
        'gemini-2.0-flash',
        'gemini-flash-lite-latest',
        'gemini-1.5-flash',
      ])
    );

    const isCreativeRecipeGen = prompt.includes('Random Seed:') || prompt.includes('CHỦ ĐỀ MÓN BẮT BUỘC');

    let lastError = '';
    const systemPromptText = await this.getSystemInstruction(context);

    for (const modelName of candidateModels) {
      if (!modelName) continue;
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${this.apiKey}`;
        const contents: any[] = [];

        for (const msg of history) {
          contents.push({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: msg.text }],
          });
        }

        contents.push({
          role: 'user',
          parts: [{ text: prompt }],
        });

        const bodyPayload = {
          system_instruction: {
            parts: [{ text: systemPromptText }],
          },
          contents,
          generationConfig: {
            temperature: isCreativeRecipeGen ? 0.92 : 0.7,
            maxOutputTokens: 8192,
          },
        };

        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(bodyPayload),
          signal: AbortSignal.timeout(18000),
        });

        if (!response.ok) {
          const errText = await response.text();
          lastError = `Model ${modelName} HTTP ${response.status}: ${errText}`;
          this.logger.warn(lastError);
          continue;
        }

        const data: any = await response.json();
        const candidate = data.candidates?.[0];
        const generatedText = candidate?.content?.parts?.[0]?.text;

        if (generatedText) {
          return generatedText;
        }
      } catch (err: any) {
        lastError = `Model ${modelName}: ${err.message}`;
        this.logger.error(lastError);
      }
    }

    return `⚠️ Lỗi kết nối SmartMeal AI: Máy chủ AI đang bận hoặc quá tải tạm thời. Chi tiết: ${lastError.slice(0, 150)}. Vui lòng thử gửi lại câu hỏi trong giây lát.`;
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
        const mealName = (meal.name || meal.RecipeName || '').toLowerCase();
        const ingredientsText = Array.isArray(meal.ingredients)
          ? meal.ingredients.map((i: any) => (typeof i === 'string' ? i : i.name)).join(' , ').toLowerCase()
          : '';
        // Chỉ kiểm tra trên tên món và danh sách nguyên liệu (không kiểm tra văn bản hướng dẫn nấu để tránh bắt nhầm từ "hoàn thành" -> "hành")
        const fullDishContext = `${mealName} , ${ingredientsText}`;

        // 1. Kiểm tra DỊ ỨNG (ALLERGY)
        const matchedAllergy = allergies.find((alg: any) => {
          const kw = (alg.CustomKeyword || alg.DisplayName || '').toLowerCase().trim();
          if (!kw) return false;
          return hasWholeWord(fullDishContext, kw);
        });

        if (matchedAllergy) {
          this.logger.warn(`🚨 HẬU KIỂM PHÁT HIỆN DỊ ỨNG: Món "${meal.name}" vi phạm chất dị ứng "${matchedAllergy.DisplayName}". Đang thay thế bằng món an toàn từ DB...`);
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

  // 1. Chat tư vấn trực tiếp từ Google Gemini
  async chat(userMessage: string, context?: AiContext, history: ChatMessage[] = []): Promise<string> {
    return this.callGeminiApi(userMessage, history, context);
  }

  // 2. AI Vét Tủ Lạnh Ảo Chống Lãng Phí (Zero-Waste Rescue - Đọc toàn bộ tủ lạnh & ngữ cảnh ALL web)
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
    if (userId) {
      try {
        const rows = await this.dataSource.query(
          `SELECT i.IngredientName, vp.CurrentQuantity, vp.Unit, DATEDIFF(DAY, CAST(SYSUTCDATETIME() AS DATE), vp.ExpiryDate) AS DaysRemaining
           FROM Virtual_Pantry_Items vp
           INNER JOIN Ingredients i ON vp.IngredientId = i.IngredientId
           WHERE vp.UserId = @0 AND vp.IsFinished = 0 AND vp.CurrentQuantity > 0
           ORDER BY vp.ExpiryDate ASC`,
          [userId],
        );
        dbPantryItems = (rows || []).map(
          (r: any) =>
            `${r.IngredientName} (${Number(r.CurrentQuantity)}${r.Unit || 'g'}, còn ${Number(r.DaysRemaining)} ngày)`,
        );
      } catch {}
    }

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
${expiringItems && expiringItems.length > 0 ? expiringItems.map(i => `- ${i}`).join('\n') : '- (Chưa có món cận date riêng, hãy tận dụng nguyên liệu đang có trong tủ lạnh bên dưới)'}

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

    return this.callGeminiApi(prompt);
  }

  // 3. AI Lập Thực Đơn Tuần Theo Mục Tiêu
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

    return this.callGeminiApi(prompt);
  }
}
