import React, { useState, useRef, useEffect } from 'react';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import { 
  Sparkles, 
  X, 
  Send, 
  Bot, 
  User, 
  Utensils, 
  Coins, 
  ShieldAlert, 
  ArrowRight,
  RefreshCw,
  Trash2,
  Copy,
  Check,
  BrainCircuit,
  Flame,
  ChefHat,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { 
  aiService, 
  AiChatMessage,
  FullWebContext,
  WebPhysicalProfile,
  WebTodayNutrition,
  WebBudgetStatus,
  WebPantryState,
  WebMealPlanState,
  WebMealSlot,
  WebTimeContext,
  buildOfflineSmartMealReply
} from '../../services/aiService';
import { useRealtimeClock } from '../../hooks/useRealtimeClock';

interface AiAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface DisplayMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  time: string;
  providerUsed?: string;
}

const getProviderBadgeStyle = (provider?: string) => {
  const p = (provider || '').toLowerCase();
  if (p.includes('gemini') || p.includes('openai') || p.includes('groq')) {
    return 'bg-indigo-50 text-indigo-700 border-indigo-200/80';
  }
  if (p.includes('pollinations')) {
    return 'bg-sky-50 text-sky-700 border-sky-200/80';
  }
  if (p.includes('ollama')) {
    return 'bg-violet-50 text-violet-700 border-violet-200/80';
  }
  return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
};

export const AiAssistantModal: React.FC<AiAssistantModalProps> = ({ isOpen, onClose }) => {
  const { userProfile, budget, pantrySummary, todayNutrition, formatVND, currentUser } = useApp();
  const { solarDateStr, lunar } = useRealtimeClock();
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeProvider, setActiveProvider] = useState<string>('SmartMeal Live');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Key lưu trữ cô lập tuyệt đối theo UserID
  const chatHistoryKey = getUserStorageKey(currentUser?.userId, 'ai_chat_history');
  const pantryStorageKey = getUserStorageKey(currentUser?.userId, 'virtual_pantry_items');
  const mealPlanStorageKey = getUserStorageKey(currentUser?.userId, 'current_meal_plan');
  const favStorageKey = getUserStorageKey(currentUser?.userId, 'favorite_recipes');

  // Hàm trích xuất toàn bộ dữ liệu thời gian thực của website SmartMealVN
  const gatherFullWebContext = (): FullWebContext => {
    // 1. Hồ sơ thể chất & Macro (Đảm bảo an toàn không bao giờ xuất hiện 0 hoặc 5 kcal)
    const validWeight = (userProfile.currentWeightKg && userProfile.currentWeightKg > 0) ? userProfile.currentWeightKg : 62;
    const validHeight = (userProfile.heightCm && userProfile.heightCm > 0) ? userProfile.heightCm : 168;
    const validAge = (userProfile.age && userProfile.age > 0) ? userProfile.age : 24;
    const isMale = userProfile.gender === 'Nam';
    const autoBmr = Math.round(10 * validWeight + 6.25 * validHeight - 5 * validAge + (isMale ? 5 : -161));
    const realBmr = (userProfile.bmr && userProfile.bmr > 500) ? userProfile.bmr : autoBmr;
    const realTdee = (userProfile.tdee && userProfile.tdee > 500) ? userProfile.tdee : Math.round(realBmr * (userProfile.activityLevel || 1.375));
    const realTargetCal = (userProfile.targetCalories && userProfile.targetCalories > 500) ? userProfile.targetCalories : realTdee;
    const realProteinG = (userProfile.macros?.proteinG && userProfile.macros.proteinG > 10) ? userProfile.macros.proteinG : Math.round((realTargetCal * 0.3) / 4);
    const realCarbsG = (userProfile.macros?.carbsG && userProfile.macros.carbsG > 10) ? userProfile.macros.carbsG : Math.round((realTargetCal * 0.45) / 4);
    const realFatG = (userProfile.macros?.fatG && userProfile.macros.fatG > 5) ? userProfile.macros.fatG : Math.round((realTargetCal * 0.25) / 9);

    const profile: WebPhysicalProfile = {
      name: userProfile?.name ?? 'Bạn',
      gender: userProfile?.gender ?? 'Nam',
      age: validAge,
      heightCm: validHeight,
      currentWeightKg: validWeight,
      targetWeightKg: userProfile?.targetWeightKg || validWeight,
      activityLabel: userProfile?.activityLabel || 'Vận động vừa',
      nutritionGoalLabel: userProfile?.nutritionGoalLabel || 'Duy Trì Vóc Dáng',
      bmr: realBmr,
      tdee: realTdee,
      targetCalories: realTargetCal,
      macros: {
        proteinG: realProteinG,
        carbsG: realCarbsG,
        fatG: realFatG,
        proteinPct: userProfile?.macros?.proteinPct || 30,
        carbsPct: userProfile?.macros?.carbsPct || 45,
        fatPct: userProfile?.macros?.fatPct || 25,
        proteinPerKg: Number((realProteinG / validWeight).toFixed(1)),
      },
      allergies: Array.isArray(userProfile?.allergies) ? userProfile.allergies.filter(Boolean) : [],
      dislikes: Array.isArray(userProfile?.dislikes) ? userProfile.dislikes.filter(Boolean) : [],
      lunarVegetarian: userProfile?.lunarVegetarian,
    };

    // 2. Tiến độ dinh dưỡng hôm nay
    const consumedCal = Number(todayNutrition?.consumedCalories ?? 0);
    const consumedPro = Number(todayNutrition?.consumedProtein ?? 0);
    const remainingCalories = Math.max(0, realTargetCal - consumedCal);
    const remainingProtein = Math.max(0, realProteinG - consumedPro);

    // 3. Tủ lạnh 3 ngăn & Cận date
    let rawPantryItems: any[] = [];
    try {
      const saved = localStorage.getItem(pantryStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) rawPantryItems = parsed;
      }
    } catch {}

    const nearExpiryItems: Array<{ name: string; amount: string; compartment?: string; daysLeft: number }> = [];
    const coolChillerItems: Array<{ name: string; amount: string; daysLeft: number }> = [];
    const freezerItems: Array<{ name: string; amount: string; daysLeft: number }> = [];
    const dryPantryItems: Array<{ name: string; amount: string; daysLeft: number }> = [];

    if (rawPantryItems.length > 0) {
      rawPantryItems.filter(Boolean).forEach((item) => {
        const daysLeft = Number(item?.daysLeft ?? 3);
        const itemObj = {
          name: String(item?.name ?? 'Không xác định'),
          amount: `${item?.currentAmount ?? 1} ${item?.unit || 'phần'}`,
          daysLeft,
        };
        const compLabel = item?.compartment === 'ngan_dong' ? 'Ngăn đông' : item?.compartment === 'do_kho' ? 'Tủ đồ khô' : 'Ngăn mát';
        
        if (daysLeft <= 3 || item?.status === 'danger' || item?.status === 'warning') {
          nearExpiryItems.push({ ...itemObj, compartment: compLabel });
        }
        if (item?.compartment === 'ngan_dong') {
          freezerItems.push(itemObj);
        } else if (item?.compartment === 'do_kho') {
          dryPantryItems.push(itemObj);
        } else {
          coolChillerItems.push(itemObj);
        }
      });
    } else {
      (Array.isArray(pantrySummary?.items) ? pantrySummary.items : []).filter(Boolean).forEach((item) => {
        const it = { name: String(item?.name ?? 'Không xác định'), amount: item?.amount || '1 phần', daysLeft: item?.isNearExpiry ? 1 : 5 };
        if (item?.isNearExpiry) nearExpiryItems.push(it);
        coolChillerItems.push(it);
      });
    }

    const pantry: WebPantryState = {
      totalItemsCount: rawPantryItems.filter(Boolean).length || coolChillerItems.length,
      nearExpiryItems,
      coolChillerItems,
      freezerItems,
      dryPantryItems,
    };

    // 4. Lịch thực đơn 7 ngày & Bữa ăn hôm nay (An toàn tuyệt đối khi bữa ăn = null / chưa chọn món)
    let rawMealPlan: any[] = [];
    try {
      const saved = localStorage.getItem(mealPlanStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) rawMealPlan = parsed;
      }
    } catch {}

    const cookedIds = Array.isArray(todayNutrition?.cookedMealIds) ? todayNutrition.cookedMealIds : [];
    const mapSlot = (slot: any): WebMealSlot | null => {
      if (!slot || typeof slot !== 'object' || !slot?.name) return null;
      return {
        name: String(slot?.name ?? 'Không xác định'),
        calories: Number(slot?.calories ?? 0),
        protein: Number(slot?.protein ?? 0),
        cost: Number(slot?.cost ?? 0),
        isMealPrep: Boolean(slot?.isMealPrep),
        isCooked: Boolean(slot?.id && cookedIds.includes(slot.id)),
      };
    };

    const dayIndex = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;
    const todayPlan = rawMealPlan[dayIndex] || null;

    const todayMeals = todayPlan
      ? {
          breakfast: mapSlot(todayPlan?.breakfast),
          lunch: mapSlot(todayPlan?.lunch),
          dinner: mapSlot(todayPlan?.dinner),
        }
      : undefined;

    const weeklyOverview = rawMealPlan.length === 7
      ? rawMealPlan
          .filter(Boolean)
          .map((d: any) =>
            `- ${d?.dayName ?? 'Ngày'} (${d?.dateStr ?? ''}${d?.isVegetarian ? ' - Chay' : ''}): Sáng: ${d?.breakfast?.name ?? 'Chưa chọn'} | Trưa: ${d?.lunch?.name ?? 'Chưa chọn'} | Tối: ${d?.dinner?.name ?? 'Chưa chọn'}`
          )
          .join('\n')
      : undefined;

    const cookedMealsSummary = todayMeals
      ? [
          todayMeals.breakfast?.isCooked ? `Sáng: ${todayMeals.breakfast?.name ?? 'Không xác định'}` : null,
          todayMeals.lunch?.isCooked ? `Trưa: ${todayMeals.lunch?.name ?? 'Không xác định'}` : null,
          todayMeals.dinner?.isCooked ? `Tối: ${todayMeals.dinner?.name ?? 'Không xác định'}` : null,
        ].filter(Boolean).join(', ') || 'Chưa ghi nhận bữa nào đã nấu'
      : 'Chưa có thông tin';

    const todayNutritionPayload: WebTodayNutrition = {
      consumedCalories: consumedCal,
      consumedProtein: consumedPro,
      consumedCarbs: Number(todayNutrition?.consumedCarbs ?? 0),
      consumedFat: Number(todayNutrition?.consumedFat ?? 0),
      remainingCalories,
      remainingProtein,
      cookedMealsSummary,
    };

    const mealPlan: WebMealPlanState = {
      todayDayName: todayPlan?.dayName || 'Hôm nay',
      todayDate: todayPlan?.dateStr || solarDateStr,
      todayLunar: todayPlan?.lunarStr || lunar.lunarDateStr,
      isTodayVegetarian: todayPlan ? Boolean(todayPlan?.isVegetarian) : lunar.isVegetarianDay,
      todayMeals,
      weeklyOverview,
    };

    // 5. Ngân sách & Giao dịch
    const remainingMonth = Math.max(0, budget.totalBudgetMonth - budget.spentMonth);
    const remainingToday = Math.max(0, budget.dailyCap - budget.spentToday);

    const budgetPayload: WebBudgetStatus = {
      totalBudgetMonth: budget.totalBudgetMonth,
      spentMonth: budget.spentMonth,
      remainingMonth,
      weeklyBudget: budget.weeklyBudget,
      spentWeek: budget.spentWeek,
      remainingWeek: budget.remainingWeek,
      dailyCap: budget.dailyCap,
      spentToday: budget.spentToday,
      remainingToday,
    };

    // 6. Món yêu thích
    let favoriteRecipes: string[] = [];
    try {
      const savedFavs = localStorage.getItem(favStorageKey);
      if (savedFavs) favoriteRecipes = JSON.parse(savedFavs);
    } catch {}

    // 7. Thời gian thực
    const timeContext: WebTimeContext = {
      currentTime: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      solarDateStr,
      lunarDateStr: lunar.lunarDateStr,
      isVegetarianDay: lunar.isVegetarianDay,
      vegetarianReason: lunar.vegetarianReason,
    };

    return {
      profile,
      todayNutrition: todayNutritionPayload,
      budget: budgetPayload,
      pantry,
      mealPlan,
      favorites: favoriteRecipes,
      timeContext,
    };
  };

  const [messages, setMessages] = useState<DisplayMessage[]>(() => {
    try {
      const saved = localStorage.getItem(chatHistoryKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [];
  });

  // Tự động lưu lịch sử hội thoại với AI vào LocalStorage theo chatHistoryKey cô lập
  useEffect(() => {
    if (messages.length > 0) {
      try {
        localStorage.setItem(chatHistoryKey, JSON.stringify(messages));
      } catch {}
    }
  }, [messages, chatHistoryKey]);

  // Hàm sinh tin nhắn chào mừng đọc dữ liệu thời gian thực mới nhất 100% của website
  const buildWelcomeMessage = (
    prof: typeof userProfile,
    nut: typeof todayNutrition,
    bgt: typeof budget,
    pan: typeof pantrySummary
  ): DisplayMessage => {
    const safeName = String(prof?.name || currentUser?.fullName || 'Bạn').trim() || 'Bạn';
    const shortName = safeName.split(/\s+/).slice(-1)[0] || safeName;
    const validCal = (prof?.targetCalories && prof.targetCalories > 500) ? prof.targetCalories : 2000;
    const validProt = (prof?.macros?.proteinG && prof.macros.proteinG > 10) ? prof.macros.proteinG : 150;
    const consumedCal = Number(nut?.consumedCalories ?? 0);
    const consumedPro = Number(nut?.consumedProtein ?? 0);
    const remainingCalories = Math.max(0, validCal - consumedCal);
    const remainingProtein = Math.max(0, validProt - consumedPro);
    const safeAllergies = Array.isArray(prof?.allergies) ? prof.allergies.filter(Boolean) : [];
    const safeNear = Array.isArray(pan?.nearExpireItems) ? pan.nearExpireItems.filter(Boolean) : [];
    const pantryText = safeNear.length > 0
      ? safeNear.join('*, *')
      : 'Tủ lạnh đầy đủ & an toàn';

    return {
      id: `welcome-${currentUser?.userId || 'guest'}`,
      sender: 'ai',
      text: `Xin chào ${safeName}! Tôi là **SmartMeal AI** 🤖\n\nTôi vừa đọc và đồng bộ toàn bộ dữ liệu thời gian thực mới nhất từ website của bạn:\n• **Mục tiêu thể chất:** ${prof?.nutritionGoalLabel || 'Duy Trì Vóc Dáng'} (${validCal.toLocaleString('vi-VN')} kcal/ngày, ${validProt}g Đạm)\n• **Tiến độ hôm nay:** Đã nạp **${consumedCal} kcal** & **${consumedPro}g Protein** (Còn thiếu ${remainingProtein}g Đạm, ${remainingCalories} kcal)\n• **Ví đi chợ còn lại:** **${formatVND(bgt?.remainingWeek ?? 0)}** (Hạn mức ngày: ${formatVND(bgt?.dailyCap ?? 0)})\n• **Cảnh báo dị ứng (Khóa cứng 100%):** Đang kích hoạt chặn *${safeAllergies.join(', ') || 'Không có'}*\n• **Tủ lạnh hiện có (Ưu tiên Zero-Waste):** *${pantryText}*\n• **Lịch hôm nay:** ${solarDateStr} (Tức ${lunar.lunarDateStr})${lunar.isVegetarianDay ? `\n🌱 *Hôm nay là ${lunar.vegetarianReason} — Bạn có muốn ưu tiên món chay giàu đạm thực vật không?*` : ''}\n\nChào bạn ${shortName}! Bạn muốn tôi giải đáp câu hỏi nào về thực đơn, tủ lạnh, tiến độ đạm hôm nay hay chi tiêu ví?`,
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      providerUsed: 'SmartMeal SQL Engine',
    };
  };

  // Đồng bộ lại lịch sử hoặc reset tin nhắn chào mừng khi đổi tài khoản User
  useEffect(() => {
    try {
      const saved = localStorage.getItem(chatHistoryKey);
      const welcome = buildWelcomeMessage(userProfile, todayNutrition, budget, pantrySummary);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Luôn cập nhật lại tin nhắn chào mừng đầu tiên với số liệu mới nhất
          const filtered: DisplayMessage[] = parsed
            .filter((m: any) => m && typeof m === 'object' && typeof m.id === 'string' && !m.id.startsWith('welcome-') && m.id !== 'welcome-msg')
            .map((m: any): DisplayMessage => ({
              id: String(m.id),
              sender: m.sender === 'user' ? 'user' : 'ai',
              text: typeof m.text === 'string' ? m.text : String(m.content ?? ''),
              time: String(m.time || ''),
              providerUsed: typeof m.providerUsed === 'string' ? m.providerUsed : undefined,
            }))
            .filter((m) => m.text.trim().length > 0);
          const lastAi = [...filtered].reverse().find((m) => m.sender === 'ai' && m.providerUsed);
          setActiveProvider(lastAi?.providerUsed || 'SmartMeal Live');
          setMessages([welcome, ...filtered]);
          return;
        }
      }
      setActiveProvider('SmartMeal Live');
      setMessages([welcome]);
      localStorage.setItem(chatHistoryKey, JSON.stringify([welcome]));
    } catch {}
  }, [chatHistoryKey, currentUser?.userId]);

  // Lắng nghe các sự kiện cập nhật dữ liệu từ người dùng để cập nhật ngữ cảnh AI tức thì
  useEffect(() => {
    const handleSync = () => {
      setMessages((prev) => {
        const welcome = buildWelcomeMessage(userProfile, todayNutrition, budget, pantrySummary);
        const withoutWelcome = prev.filter((m) => !m.id.startsWith('welcome-') && m.id !== 'welcome-msg');
        const updated = [welcome, ...withoutWelcome];
        try {
          localStorage.setItem(chatHistoryKey, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    };

    window.addEventListener('smartmeal_user_data_updated', handleSync);
    window.addEventListener('smartmeal_budget_updated', handleSync);
    window.addEventListener('smartmeal_pantry_updated', handleSync);
    window.addEventListener('smartmeal_receipt_synced', handleSync);
    window.addEventListener('smartmeal_mealplan_updated', handleSync);
    return () => {
      window.removeEventListener('smartmeal_user_data_updated', handleSync);
      window.removeEventListener('smartmeal_budget_updated', handleSync);
      window.removeEventListener('smartmeal_pantry_updated', handleSync);
      window.removeEventListener('smartmeal_receipt_synced', handleSync);
      window.removeEventListener('smartmeal_mealplan_updated', handleSync);
    };
  }, [userProfile, todayNutrition, budget, pantrySummary, solarDateStr, lunar, chatHistoryKey]);

  // Khi người dùng mở Modal AI, cập nhật lại số liệu tươi mới nhất vào tin nhắn chào mừng
  useEffect(() => {
    if (isOpen) {
      setMessages((prev) => {
        const welcome = buildWelcomeMessage(userProfile, todayNutrition, budget, pantrySummary);
        const withoutWelcome = prev.filter((m) => !m.id.startsWith('welcome-') && m.id !== 'welcome-msg');
        return [welcome, ...withoutWelcome];
      });
    }
  }, [isOpen]);

  const quickPrompts = [
    'Đọc lại toàn bộ chỉ số thể chất, dinh dưỡng và tài chính',
    'Hôm nay tôi đã ăn đủ đạm chưa? Còn thiếu bao nhiêu?',
    'Tối nay ăn gì theo lịch thực đơn hôm nay?',
    'Tủ lạnh tôi còn gì sắp hết hạn cần nấu gấp?',
    'Ví đi chợ hôm nay và tuần này còn bao nhiêu tiền?',
    'Gợi ý bữa phụ healthy dưới 20k bù đủ lượng đạm thiếu',
  ];

  // Tự động cuộn xuống cuối khi có tin nhắn mới
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  if (!isOpen) return null;

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClearHistory = () => {
    const welcome = buildWelcomeMessage(userProfile, todayNutrition, budget, pantrySummary);
    setMessages([welcome]);
    try {
      localStorage.setItem(chatHistoryKey, JSON.stringify([welcome]));
    } catch {}
  };

  const handleSend = async (textToSend?: string) => {
    const rawText = typeof textToSend === 'string' ? textToSend : inputMessage;
    const text = String(rawText ?? '').trim();
    if (!text || isLoading) return;

    const currentTime = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const userMsgId = `user-${Date.now()}`;
    const aiMsgId = `ai-${Date.now() + 1}`;

    // 1. Thêm tin nhắn của User
    const newMessages: DisplayMessage[] = [
      ...messages,
      { id: userMsgId, sender: 'user', text, time: currentTime },
    ];
    setMessages(newMessages);
    setInputMessage('');
    setIsLoading(true);

    let fullContext: FullWebContext | undefined;
    try {
      // Chuẩn bị lịch sử trò chuyện thực tế (loại bỏ tin nhắn chào mừng cũ)
      const history: AiChatMessage[] = messages
        .filter((m) => m && typeof m.id === 'string' && !m.id.startsWith('welcome-') && m.id !== 'welcome-msg' && m.id !== 'msg-reset')
        .slice(-6)
        .map((m): AiChatMessage => ({
          role: m.sender === 'user' ? 'user' : 'model',
          text: String(m?.text ?? ''),
        }))
        .filter((m) => m.text.trim().length > 0);

      // Chuẩn bị danh sách nguyên liệu tủ lạnh an toàn (không lỗi null?.name)
      const safePantryItems = Array.isArray(pantrySummary?.items) ? pantrySummary.items.filter(Boolean) : [];
      const safeNearItems = Array.isArray(pantrySummary?.nearExpireItems) ? pantrySummary.nearExpireItems.filter(Boolean) : [];
      const pantryForAi = safePantryItems.length > 0
        ? safePantryItems.map((it) => ({
            name: String(it?.name ?? 'Không xác định'),
            quantity: it?.amount || '1 phần',
            isNearExpiry: Boolean(it?.isNearExpiry),
          }))
        : safeNearItems.length > 0
        ? safeNearItems.map((name) => ({
            name: String(name ?? 'Không xác định'),
            quantity: '1 phần',
            isNearExpiry: true,
          }))
        : [];

      // 2. Thu thập TOÀN BỘ dữ liệu thời gian thực của website SmartMealVN
      fullContext = gatherFullWebContext();

      // Gọi SmartMeal AI Auto-Fallback 4 tầng (Gemini/OpenAI/Groq -> Pollinations Free -> Ollama -> SmartMeal SQL Engine)
      const targetCalVal = Number(userProfile?.targetCalories || fullContext?.profile?.targetCalories || 2000);
      const targetProVal = Number(userProfile?.macros?.proteinG || fullContext?.profile?.macros?.proteinG || 130);
      const response = await aiService.chat(
        text,
        {
          userId: currentUser?.userId,
          userName: userProfile?.name || currentUser?.fullName || 'Bạn',
          targetGoal: `${userProfile?.nutritionGoalLabel || 'Duy Trì Vóc Dáng'} (${targetCalVal.toLocaleString('vi-VN')} kcal/ngày, ${targetProVal}g Đạm)`,
          remainingBudget: Number(budget?.remainingWeek ?? 0),
          allergies: Array.isArray(userProfile?.allergies) ? userProfile.allergies.filter(Boolean) : [],
          dislikes: Array.isArray(userProfile?.dislikes) ? userProfile.dislikes.filter(Boolean) : [],
          pantryItems: pantryForAi,
          isVegetarianDay: Boolean(lunar?.isVegetarianDay),
          vegetarianReason: lunar?.vegetarianReason,
          cuisinePreference: 'Món Việt, Nhật Bản, Hàn Quốc, Địa Trung Hải',
          fullWebContext: fullContext,
        },
        history
      );

      const replyText = response?.reply || (response as any)?.data?.reply || buildOfflineSmartMealReply(text, { fullWebContext: fullContext });
      const usedProvider = response?.providerUsed || (response as any)?.data?.providerUsed || 'SmartMeal SQL Engine';
      setActiveProvider(usedProvider);

      setMessages((prev) => [
        ...prev,
        { id: aiMsgId, sender: 'ai', text: replyText, time: currentTime, providerUsed: usedProvider },
      ]);
    } catch (err: any) {
      console.warn('SmartMeal AI fallback to local engine:', err);
      const safeReply = buildOfflineSmartMealReply(text, {
        userName: userProfile?.name || currentUser?.fullName || 'Bạn',
        remainingBudget: Number(budget?.remainingWeek ?? 0),
        allergies: Array.isArray(userProfile?.allergies) ? userProfile.allergies.filter(Boolean) : [],
        fullWebContext: fullContext,
      });
      setActiveProvider('SmartMeal SQL Engine');
      setMessages((prev) => [
        ...prev,
        {
          id: aiMsgId,
          sender: 'ai',
          text: safeReply,
          time: currentTime,
          providerUsed: 'SmartMeal SQL Engine',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  // Thay thế **in đậm** và *in nghiêng*
  const renderBoldSpans = (str: string) => {
    const parts = str.split(/(\*\*.*?\*\*|\*.*?\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="font-bold text-slate-900">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return <em key={i} className="italic text-emerald-700 font-medium">{part.slice(1, -1)}</em>;
      }
      return part;
    });
  };

  // Helper render text có định dạng markdown hoàn chỉnh (Hỗ trợ Bảng Markdown Table, Headings, Lists, HR)
  const renderFormattedText = (text: string) => {
    const lines = text.split('\n');
    const elements: React.ReactNode[] = [];
    let i = 0;

    const isTableLine = (lineStr: string) => {
      const trimmed = lineStr.trim();
      return trimmed.startsWith('|') && trimmed.endsWith('|') && (trimmed.match(/\|/g) || []).length >= 2;
    };

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      // 1. Nhận diện khối BẢNG MARKDOWN TABLE
      if (isTableLine(line)) {
        const tableLines: string[] = [];
        while (i < lines.length && isTableLine(lines[i])) {
          tableLines.push(lines[i].trim());
          i++;
        }

        if (tableLines.length >= 2) {
          // Dòng 0: Header
          const headerCells = tableLines[0]
            .split('|')
            .map((c) => c.trim())
            .filter((c, idx, arr) => idx > 0 && idx < arr.length - 1);

          // Dòng 1 thường là |:---|:---| (phân cách) -> Bỏ qua nếu có gạch nối
          const dataStartIdx = tableLines[1].includes('---') ? 2 : 1;
          const rows = tableLines.slice(dataStartIdx).map((rowStr) =>
            rowStr
              .split('|')
              .map((c) => c.trim())
              .filter((c, idx, arr) => idx > 0 && idx < arr.length - 1)
          );

          elements.push(
            <div key={`table-${i}`} className="overflow-x-auto my-3 rounded-2xl border border-slate-200 shadow-2xs bg-white">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-200/80 text-emerald-950 font-black">
                    {headerCells.map((h, hIdx) => (
                      <th key={hIdx} className="p-2.5 sm:px-3.5 whitespace-nowrap text-[11px] uppercase tracking-wider">
                        {renderBoldSpans(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {rows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-slate-50 transition-colors">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="p-2 sm:px-3.5 whitespace-nowrap text-slate-700">
                          {renderBoldSpans(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
          continue;
        }
      }

      // 2. Đường kẻ ngang phân cách ---
      if (trimmed === '---' || trimmed === '***') {
        elements.push(<hr key={`hr-${i}`} className="border-t border-slate-200 my-3" />);
        i++;
        continue;
      }

      // 3. Tiêu đề ### hoặc ##
      if (trimmed.startsWith('### ') || trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
        elements.push(
          <h4 key={`h-${i}`} className="font-bold text-sm text-indigo-950 mt-3 mb-1 flex items-center gap-1.5">
            <ChefHat className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{trimmed.replace(/^#+\s*/, '')}</span>
          </h4>
        );
        i++;
        continue;
      }

      // 4. Gạch đầu dòng Bullet Point
      if (trimmed.startsWith('- ') || trimmed.startsWith('• ') || trimmed.startsWith('* ')) {
        const content = trimmed.substring(2);
        elements.push(
          <div key={`li-${i}`} className="flex items-start gap-1.5 pl-2 my-0.5">
            <span className="text-emerald-500 font-bold">•</span>
            <span>{renderBoldSpans(content)}</span>
          </div>
        );
        i++;
        continue;
      }

      // 5. Danh sách số thứ tự 1. 2.
      if (/^\d+\.\s/.test(trimmed)) {
        elements.push(
          <div key={`num-${i}`} className="pl-1 my-0.5 font-semibold text-slate-800">
            {renderBoldSpans(trimmed)}
          </div>
        );
        i++;
        continue;
      }

      // 6. Dòng trống
      if (trimmed === '') {
        elements.push(<div key={`empty-${i}`} className="h-1.5"></div>);
        i++;
        continue;
      }

      // 7. Văn bản thường
      elements.push(
        <p key={`p-${i}`} className="text-slate-700 leading-relaxed">
          {renderBoldSpans(line)}
        </p>
      );
      i++;
    }

    return <div className="space-y-1 text-xs">{elements}</div>;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className={`bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden flex flex-col transition-all duration-300 animate-in zoom-in-95 ${
          isMaximized 
            ? 'w-full max-w-6xl h-[95vh]' 
            : 'w-full max-w-3xl lg:max-w-4xl h-[680px] max-h-[92vh]'
        }`}
      >
        
        {/* Header Modal với Gradient AI */}
        <div className="p-4 bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-xs shadow-inner">
              <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm">SmartMeal AI Studio</h3>
                <span
                  className="inline-flex items-center gap-1 text-[10px] bg-emerald-500/25 text-emerald-100 border border-emerald-400/30 px-2 py-0.5 rounded-full font-mono font-bold"
                  title="Tầng AI đang phản hồi (Auto-Fallback 4 tầng)"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                  {activeProvider}
                </span>
              </div>
              <p className="text-[11px] text-indigo-100 mt-0.5">
                Cố vấn Dinh dưỡng Gym • Quản lý Giá chợ Việt • Zero-Waste
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {/* Nút Làm mới & Đồng bộ ngữ cảnh website */}
            <button
              onClick={() => {
                const welcome = buildWelcomeMessage(userProfile, todayNutrition, budget, pantrySummary);
                const withoutWelcome = messages.filter((m) => !m.id.startsWith('welcome-') && m.id !== 'welcome-msg');
                const updated = [welcome, ...withoutWelcome];
                setMessages(updated);
                try {
                  localStorage.setItem(chatHistoryKey, JSON.stringify(updated));
                } catch {}
              }}
              className="p-2 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
              title="Đọc lại dữ liệu thời gian thực mới nhất từ website"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            {/* Nút Phóng to / Thu nhỏ Modal */}
            <button
              onClick={() => setIsMaximized((prev) => !prev)}
              className="p-2 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
              title={isMaximized ? 'Thu nhỏ cửa sổ' : 'Phóng to toàn màn hình'}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {/* Nút Làm mới lịch sử */}
            <button
              onClick={handleClearHistory}
              className="p-2 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
              title="Làm mới cuộc trò chuyện"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            {/* Nút Đóng */}
            <button 
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
              title="Đóng cửa sổ"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Khung chat messages */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4 bg-slate-50/70">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 sm:gap-3 group ${
                msg.sender === 'user' ? 'flex-row-reverse' : ''
              }`}
            >
              {/* Avatar */}
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                  msg.sender === 'user'
                    ? 'bg-emerald-600 text-white font-bold text-xs'
                    : 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white'
                }`}
              >
                {msg.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              {/* Bong bóng tin nhắn (Mở rộng toàn bộ chiều rộng cho AI để bảng không bị co dúm) */}
              <div
                className={`rounded-2xl p-4 shadow-xs relative transition-all min-w-0 ${
                  msg.sender === 'user'
                    ? 'bg-emerald-600 text-white rounded-tr-none max-w-[85%] sm:max-w-[75%]'
                    : 'bg-white border border-slate-200/90 text-slate-800 rounded-tl-none w-full max-w-full sm:max-w-[95%]'
                }`}
              >
                {msg.sender === 'user' ? (
                  <p
                    className="text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words font-medium text-white"
                    style={{ color: '#ffffff' }}
                  >
                    {msg?.text ?? (msg as any)?.content ?? ''}
                  </p>
                ) : (
                  renderFormattedText(String(msg?.text ?? (msg as any)?.content ?? ''))
                )}

                <div
                  className={`flex items-center justify-between gap-2 mt-2 pt-1.5 border-t text-[10px] ${
                    msg.sender === 'user' ? 'border-white/20' : 'border-black/5'
                  }`}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={msg.sender === 'user' ? 'text-emerald-50' : 'text-slate-400'}>
                      {msg.time}
                    </span>
                    {msg.sender === 'ai' && msg.providerUsed && (
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9px] font-semibold tracking-tight ${getProviderBadgeStyle(msg.providerUsed)}`}
                      >
                        <Sparkles className="w-2.5 h-2.5 opacity-80" />
                        {msg.providerUsed}
                      </span>
                    )}
                  </div>

                  {msg.sender === 'ai' && (
                    <button
                      onClick={() => handleCopy(msg.id, String(msg?.text ?? (msg as any)?.content ?? ''))}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-indigo-600 flex items-center gap-1 cursor-pointer shrink-0"
                      title="Sao chép nội dung"
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-600 font-bold">Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Sao chép</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          {/* Indicator khi AI đang suy nghĩ */}
          {isLoading && (
            <div className="flex items-start gap-3 animate-in fade-in duration-200">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                <BrainCircuit className="w-4 h-4 animate-spin" />
              </div>
              <div className="bg-white border border-indigo-100 rounded-2xl rounded-tl-none p-3.5 shadow-xs flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '0ms' }}></span>
                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                  <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '300ms' }}></span>
                </div>
                <span className="text-xs text-indigo-700 font-medium">SmartMeal AI đang tính toán dinh dưỡng & giá chợ...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Gợi ý câu hỏi nhanh (Quick Prompts) - Ẩn thanh cuộn xấu xí bằng no-scrollbar */}
        <div className="px-3 sm:px-4 py-2 bg-white border-t border-slate-100 flex items-center gap-2 overflow-x-auto text-[11px] no-scrollbar shrink-0">
          <span className="text-slate-400 font-bold shrink-0 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-indigo-500" /> Gợi ý:
          </span>
          {quickPrompts.map((prompt, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(prompt)}
              disabled={isLoading}
              className="shrink-0 px-3 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 transition-colors border border-slate-200/60 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input box */}
        <div className="p-3 bg-white border-t border-slate-200/80 flex items-center gap-2 shrink-0">
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Hỏi AI: Ví dụ: Tối nay ăn gì dưới 35k đủ 45g đạm..."
            disabled={isLoading}
            className="flex-1 px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 focus:bg-white transition-all disabled:opacity-60"
          />
          <button
            onClick={() => handleSend()}
            disabled={!inputMessage.trim() || isLoading}
            className="w-10 h-10 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed hover:shadow-md transition-all shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

      </div>
    </div>
  );
};
