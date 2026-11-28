import React, { useState, useEffect, useMemo } from 'react';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import { recipeService } from '../../services/recipeService';
import {
  Utensils,
  Flame,
  Dumbbell,
  Coins,
  ShieldAlert,
  Store,
  Leaf,
  CheckCircle2,
  RefreshCw,
  ChefHat,
  X,
  Clock,
  Sparkles,
  Copy,
  Check,
  BookOpen,
  Heart,
  CalendarPlus,
  AlertTriangle,
  Search,
  LayoutGrid,
  List,
  Plus,
  Minus,
  Play,
  Pause,
  RotateCcw,
  Refrigerator,
  ShoppingCart,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Wheat,
  Droplets,
  ShieldCheck,
  BellRing,
  Filter
} from 'lucide-react';

export interface RecipeIngredientItem {
  name: string;
  amount: number | string;
  unit: string;
  notes?: string;
}

export interface UserRecipeItem {
  id: string;
  code: string;
  name: string;
  description: string;
  cuisine: string;
  cuisineLabel: string;
  mealType: string;
  mealTypeLabel: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  cost: number;
  bestStore: string;
  isVegetarian: boolean;
  allergenWarning?: string;
  cookingTimeMinutes: number;
  difficulty: string;
  instructions: string;
  ingredients: RecipeIngredientItem[];
}

const CUISINE_LABELS: Record<string, string> = {
  Vietnam: '🇻🇳 Việt Nam',
  Japan: '🇯🇵 Nhật Bản',
  Korea: '🇰🇷 Hàn Quốc',
  Mediterranean: '🇮🇹 Địa Trung Hải',
  Western: '🇺🇸 Âu - Mỹ',
  Thai: '🇹🇭 Thái Lan',
  Mexico: '🇲🇽 Mexico',
};

const DIFFICULTY_LABELS: Record<string, string> = {
  Easy: 'Dễ nấu',
  Medium: 'Trung bình',
  Hard: 'Cầu kỳ',
  'Dễ': 'Dễ nấu',
  'Trung bình': 'Trung bình',
  'Khó': 'Cầu kỳ',
};

// Kho công thức dự phòng phong phú khi chưa kết nối API
const FALLBACK_USER_RECIPES: UserRecipeItem[] = [
  {
    id: '1',
    code: 'REC001',
    name: 'Ức Gà Áp Chảo Sốt Tiêu Đen & Cơm Gạo Lứt',
    description: 'Món ăn chuẩn Gym kinh điển: ức gà mềm mọng không khô, giàu đạm nạc kết hợp tinh bột hấp thu chậm từ gạo lứt và chất xơ từ bông cải xanh.',
    cuisine: 'Vietnam',
    cuisineLabel: '🇻🇳 Việt Nam',
    mealType: 'Lunch',
    mealTypeLabel: 'Bữa Trưa',
    calories: 480,
    protein: 42,
    carbs: 52,
    fat: 9,
    cost: 38000,
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: false,
    cookingTimeMinutes: 20,
    difficulty: 'Dễ nấu',
    instructions:
      'Bước 1: Ức gà rửa sạch với nước muối loãng, thấm khô rồi khứa nhẹ bề mặt. Ướp với 1 thìa nước tương, tiêu đen xay, tỏi băm và 1 thìa dầu oliu trong 10 phút.\nBước 2: Bông cải xanh cắt miếng vừa ăn, chần qua nước sôi có chút muối trong 2 phút rồi vớt ra ngâm nước mát để giữ độ giòn xanh.\nBước 3: Làm nóng chảo chống dính ở lửa vừa, áp chảo ức gà mỗi mặt 4-5 phút đến khi vàng xém cạnh và chín mềm bên trong.\nBước 4: Thái lát ức gà, xếp lên đĩa cùng cơm gạo lứt nóng và bông cải xanh, rưới thêm sốt tiêu đen và thưởng thức.',
    ingredients: [
      { name: 'Ức gà phi lê tươi CP', amount: 200, unit: 'g', notes: 'Lọc bỏ mỡ thừa, khứa nhẹ' },
      { name: 'Gạo lứt huyết rồng', amount: 80, unit: 'g', notes: 'Nấu chín mềm' },
      { name: 'Bông cải xanh (Súp lơ)', amount: 120, unit: 'g', notes: 'Cắt miếng vừa ăn' },
      { name: 'Dầu oliu nguyên chất', amount: 5, unit: 'ml', notes: 'Áp chảo chống dính' },
      { name: 'Tiêu đen xay & Tỏi băm', amount: 10, unit: 'g', notes: 'Làm sốt ướp thơm' },
    ],
  },
  {
    id: '2',
    code: 'REC002',
    name: 'Cá Hồi Áp Chảo Măng Tây & Khoai Lang Mật',
    description: 'Nguồn Omega-3 và Protein tinh khiết từ cá hồi Na Uy kết hợp khoai lang mật nướng thơm bùi, giúp phục hồi cơ bắp và tốt cho tim mạch.',
    cuisine: 'Western',
    cuisineLabel: '🇺🇸 Âu - Mỹ',
    mealType: 'Dinner',
    mealTypeLabel: 'Bữa Tối',
    calories: 510,
    protein: 36,
    carbs: 44,
    fat: 18,
    cost: 68000,
    bestStore: 'WinMart+',
    isVegetarian: false,
    cookingTimeMinutes: 18,
    difficulty: 'Dễ nấu',
    instructions:
      'Bước 1: Cá hồi thấm khô bằng giấy ăn, rắc chút muối hồng và tiêu đen lên hai mặt. Khoai lang mật rửa sạch, cắt khoanh dày 1.5cm rồi hấp chín.\nBước 2: Măng tây bỏ phần gốc già, rửa sạch để ráo.\nBước 3: Áp chảo phần da cá hồi xuống trước ở lửa vừa trong 4 phút cho da giòn rụm, sau đó lật mặt áp thêm 3 phút cho cá chín hồng bên trong.\nBước 4: Dùng chính chảo đó đảo nhanh măng tây với 1 tép tỏi đập dập trong 2 phút. Bày cá hồi, khoai lang và măng tây ra đĩa, vắt thêm chút cốt chanh vàng.',
    ingredients: [
      { name: 'Cá hồi phi lê tươi', amount: 160, unit: 'g', notes: 'Giữ nguyên da để áp chảo giòn' },
      { name: 'Khoai lang mật Đà Lạt', amount: 150, unit: 'g', notes: 'Hấp hoặc nướng' },
      { name: 'Măng tây xanh non', amount: 100, unit: 'g', notes: 'Cắt bỏ gốc già' },
      { name: 'Chanh vàng & Muối hồng', amount: 15, unit: 'g', notes: 'Khử tanh, tăng vị thanh' },
    ],
  },
  {
    id: '3',
    code: 'REC003',
    name: 'Đậu Hũ Non Sốt Nấm Đông Cô & Cải Thìa (Thuần Chay)',
    description: 'Món chay thanh đạm nhưng giàu đạm thực vật từ đậu hũ non và nấm đông cô tươi, ít calo, cực kỳ nhẹ bụng cho bữa tối hoặc ngày ăn chay.',
    cuisine: 'Vietnam',
    cuisineLabel: '🇻🇳 Việt Nam',
    mealType: 'Dinner',
    mealTypeLabel: 'Bữa Tối',
    calories: 320,
    protein: 22,
    carbs: 34,
    fat: 10,
    cost: 28000,
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: true,
    cookingTimeMinutes: 15,
    difficulty: 'Dễ nấu',
    instructions:
      'Bước 1: Đậu hũ non cắt khối vuông vừa ăn. Nấm đông cô tươi ngâm rửa sạch, khứa chữ thập trên mũ nấm. Cải thìa chẻ đôi, rửa sạch.\nBước 2: Chần cải thìa trong nước sôi 1 phút rồi xếp viền quanh đĩa.\nBước 3: Phi thơm hành boa-rô với 1 thìa dầu thực vật, cho nấm đông cô vào xào săn cùng 1.5 thìa dầu hào chay và nước tương.\nBước 4: Thả nhẹ đậu hũ non vào om nhỏ lửa 4 phút cho thấm vị, pha 1 thìa bột năng với nước lọc rưới vào tạo độ sánh bóng rồi trút lên đĩa cải thìa.',
    ingredients: [
      { name: 'Đậu hũ non hộp', amount: 250, unit: 'g', notes: 'Cắt khối vuông nhẹ tay' },
      { name: 'Nấm đông cô tươi', amount: 100, unit: 'g', notes: 'Cắt bỏ chân nấm' },
      { name: 'Cải thìa tươi xanh', amount: 150, unit: 'g', notes: 'Chần sơ giữ màu xanh' },
      { name: 'Dầu hào chay & Nước tương', amount: 20, unit: 'ml', notes: 'Nêm vừa ăn' },
    ],
  },
  {
    id: '4',
    code: 'REC004',
    name: 'Gỏi Cuốn Tôm Thịt Sốt Bơ Đậu Phộng Healthy',
    description: 'Món cuốn thanh mát đặc trưng Việt Nam được biến tấu với bánh tráng gạo lứt, nhiều rau xanh, tôm tươi và thịt nạc giàu protein.',
    cuisine: 'Vietnam',
    cuisineLabel: '🇻🇳 Việt Nam',
    mealType: 'Lunch',
    mealTypeLabel: 'Bữa Trưa',
    calories: 410,
    protein: 34,
    carbs: 46,
    fat: 11,
    cost: 42000,
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: false,
    allergenWarning: 'Tôm, Đậu phộng',
    cookingTimeMinutes: 20,
    difficulty: 'Dễ nấu',
    instructions:
      'Bước 1: Rau xà lách, rau thơm ngâm rửa sạch, vẩy ráo nước. Hẹ lá rửa sạch cắt khúc.\nBước 2: Đun sôi nước với lát gừng, luộc chín tôm sú và thịt heo nạc trong 8 phút, vớt ra ngâm nước đá lạnh để tôm giòn đỏ đẹp.\nBước 3: Tôm bóc vỏ chẻ đôi, thịt thái lát mỏng. Pha sốt chấm: 2 thìa bơ đậu phộng + 1 thìa tương đen + nước ấm khuấy sánh mịn.\nBước 4: Làm mềm bánh tráng gạo lứt, xếp rau sống, bún tươi, thịt và tôm vào cuộn chặt tay. Chấm cùng sốt bơ đậu phộng.',
    ingredients: [
      { name: 'Tôm sú tươi', amount: 120, unit: 'g', notes: 'Luộc chín bóc vỏ' },
      { name: 'Thịt heo thăn nạc', amount: 80, unit: 'g', notes: 'Luộc chín thái mỏng' },
      { name: 'Bánh tráng gạo lứt', amount: 6, unit: 'lát', notes: 'Thấm nhẹ nước ấm' },
      { name: 'Bún tươi & Rau sống tổng hợp', amount: 180, unit: 'g', notes: 'Xà lách, húng quế, hẹ lá' },
      { name: 'Bơ đậu phộng nguyên chất', amount: 25, unit: 'g', notes: 'Pha sốt chấm' },
    ],
  },
  {
    id: '5',
    code: 'REC005',
    name: 'Yến Mạch Ngâm Sữa Chua Hy Lạp & Trái Cây (Overnight Oats)',
    description: 'Bữa sáng chuẩn Healthy không cần nấu nướng: giàu chất xơ hòa tan Beta-Glucan, lợi khuẩn Probiotics và đạm từ sữa chua Hy Lạp.',
    cuisine: 'Western',
    cuisineLabel: '🇺🇸 Âu - Mỹ',
    mealType: 'Breakfast',
    mealTypeLabel: 'Bữa Sáng',
    calories: 360,
    protein: 24,
    carbs: 48,
    fat: 8,
    cost: 32000,
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: true,
    cookingTimeMinutes: 5,
    difficulty: 'Dễ nấu',
    instructions:
      'Bước 1: Cho yến mạch cán dẹt và hạt chia vào hũ thủy tinh, rót sữa tươi không đường hoặc sữa hạt vào khuấy đều.\nBước 2: Thêm sữa chua Hy Lạp đặc lên trên, trộn nhẹ tay để tạo độ kem sánh mịn.\nBước 3: Đậy kín nắp để ngăn mát tủ lạnh ít nhất 2 giờ (hoặc để qua đêm). Khi ăn cắt chuối chín, dâu tây hoặc việt quất lên mặt và thưởng thức lạnh.',
    ingredients: [
      { name: 'Yến mạch cán dẹt (Rolled Oats)', amount: 60, unit: 'g', notes: 'Chọn loại cán dẹt nguyên cám' },
      { name: 'Sữa chua Hy Lạp không đường', amount: 120, unit: 'g', notes: 'Giàu đạm gấp đôi sữa chua thường' },
      { name: 'Chuối chín & Quả mọng', amount: 100, unit: 'g', notes: 'Cắt lát trang trí tạo ngọt tự nhiên' },
      { name: 'Hạt chia & Hạnh nhân lát', amount: 15, unit: 'g', notes: 'Bổ sung Omega-3' },
    ],
  },
  {
    id: '6',
    code: 'REC006',
    name: 'Cơm Trộn Hàn Quốc Bibimbap Bò Thăn & Trứng Lòng Đào',
    description: 'Sự cân bằng hoàn hảo giữa 5 sắc màu rau củ, thịt bò thăn nạc giàu sắt và kẽm cùng trứng ốp la lòng đào béo ngậy.',
    cuisine: 'Korea',
    cuisineLabel: '🇰🇷 Hàn Quốc',
    mealType: 'Lunch',
    mealTypeLabel: 'Bữa Trưa',
    calories: 520,
    protein: 38,
    carbs: 58,
    fat: 14,
    cost: 49000,
    bestStore: 'WinMart+',
    isVegetarian: false,
    cookingTimeMinutes: 25,
    difficulty: 'Trung bình',
    instructions:
      'Bước 1: Thịt bò thăn thái mỏng, ướp với 1 thìa nước tương, dầu mè, tỏi băm trong 10 phút rồi xào nhanh trên lửa lớn 2 phút.\nBước 2: Cà rốt, bí ngòi thái sợi, giá đỗ và cải bó xôi chần chín tới rồi trộn nhẹ với chút muối và dầu mè.\nBước 3: Ốp la 1 quả trứng gà trên chảo chống dính để giữ lòng đào béo mịn.\nBước 4: Cho cơm gạo lứt vào tô, xếp đều các loại rau củ và thịt bò xung quanh, đặt trứng lòng đào ở giữa, thêm 1 thìa tương ớt Gochujang giảm đường rồi trộn đều.',
    ingredients: [
      { name: 'Thịt bò thăn nội', amount: 140, unit: 'g', notes: 'Thái lát mỏng, xào lửa lớn' },
      { name: 'Trứng gà tươi', amount: 1, unit: 'quả', notes: 'Ốp la lòng đào' },
      { name: 'Cơm gạo lứt dẻo', amount: 120, unit: 'g', notes: 'Cơm nóng' },
      { name: 'Cải bó xôi, Cà rốt, Giá đỗ, Nấm', amount: 160, unit: 'g', notes: 'Chần sơ từng loại' },
      { name: 'Tương ớt Hàn Quốc Gochujang', amount: 15, unit: 'g', notes: 'Pha thêm chút nước lọc và dầu mè' },
    ],
  },
];

export const RecipeDetailView: React.FC = () => {
  const { userProfile, currentUser, pantrySummary, todayNutrition, markMealCooked, formatVND } = useApp();

  // Danh sách món ăn từ Database
  const [recipes, setRecipes] = useState<UserRecipeItem[]>(FALLBACK_USER_RECIPES);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncedDB, setIsSyncedDB] = useState<boolean>(false);

  // Bộ lọc & Tìm kiếm thân thiện với người dùng
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeMealType, setActiveMealType] = useState<string>('ALL'); // ALL, Breakfast, Lunch, Dinner
  const [activeCuisine, setActiveCuisine] = useState<string>('ALL');
  const [activeQuickFilter, setActiveQuickFilter] = useState<'ALL' | 'VEG' | 'HIGH_PROTEIN' | 'BUDGET' | 'FAV'>('ALL');
  const [hideAllergens, setHideAllergens] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'PROTEIN_DESC' | 'CALORIES_ASC' | 'COST_ASC' | 'TIME_ASC' | 'NAME_ASC'>('PROTEIN_DESC');
  const [viewMode, setViewMode] = useState<'GRID' | 'TABLE'>('GRID');

  // Phân trang
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(9); // 9, 12, 24, 0 (Tất cả)

  // Món ăn đang mở xem chi tiết (Modal / Drawer)
  const [selectedRecipe, setSelectedRecipe] = useState<UserRecipeItem | null>(null);
  const [substitutedRecipe, setSubstitutedRecipe] = useState<UserRecipeItem | null>(null);
  const [servings, setServings] = useState<number>(1);
  const [checkedIngredients, setCheckedIngredients] = useState<Record<string, boolean>>({});
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});

  // Đồng hồ bấm giờ nấu ăn trong Modal chi tiết
  const [timerSeconds, setTimerSeconds] = useState<number>(300); // Mặc định 5 phút
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [isTimerFinished, setIsTimerFinished] = useState<boolean>(false);

  // Lưu món yêu thích theo UserID (Tài khoản mới mặc định là 0 món yêu thích)
  const favStorageKey = getUserStorageKey(currentUser?.userId, 'favorite_recipes');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(favStorageKey);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  // Toast phản hồi
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Đồng bộ lại danh sách yêu thích khi đổi User (Reset sạch theo từng tài khoản)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(favStorageKey);
      setFavorites(saved ? JSON.parse(saved) : []);
    } catch {
      setFavorites([]);
    }
  }, [favStorageKey]);

  const toggleFavorite = (codeOrId: string, name: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setFavorites((prev) => {
      const exists = prev.includes(codeOrId);
      const next = exists ? prev.filter((item) => item !== codeOrId) : [...prev, codeOrId];
      try {
        localStorage.setItem(favStorageKey, JSON.stringify(next));
      } catch {}
      showToast(exists ? `Đã bỏ "${name}" khỏi Sổ tay yêu thích` : `❤️ Đã lưu "${name}" vào Sổ tay món yêu thích!`);
      return next;
    });
  };

  // Sinh danh sách nguyên liệu thông minh nếu món từ DB chưa có chi tiết nguyên liệu
  const buildFallbackIngredientsForDish = (name: string, isVeg: boolean, protein: number, carbs: number): RecipeIngredientItem[] => {
    const lower = name.toLowerCase();
    const list: RecipeIngredientItem[] = [];

    if (lower.includes('ức gà') || lower.includes('gà')) {
      list.push({ name: 'Ức gà phi lê tươi', amount: Math.max(150, Math.round(protein * 4.5)), unit: 'g', notes: 'Thái lát hoặc áp chảo' });
    } else if (lower.includes('cá hồi')) {
      list.push({ name: 'Cá hồi phi lê tươi', amount: 160, unit: 'g', notes: 'Thấm khô, áp chảo không dầu' });
    } else if (lower.includes('cá')) {
      list.push({ name: 'Phi lê cá tươi', amount: 180, unit: 'g', notes: 'Khử tanh với gừng sả' });
    } else if (lower.includes('bò')) {
      list.push({ name: 'Thịt bò thăn nạc', amount: 150, unit: 'g', notes: 'Thái mỏng vừa ăn' });
    } else if (lower.includes('tôm') || lower.includes('hải sản')) {
      list.push({ name: 'Tôm sú tươi bóc nõn', amount: 150, unit: 'g', notes: 'Rửa sạch, rút chỉ lưng' });
    } else if (lower.includes('heo') || lower.includes('lợn') || lower.includes('thịt')) {
      list.push({ name: 'Thịt heo thăn nạc', amount: 150, unit: 'g', notes: 'Cắt miếng vừa ăn' });
    } else if (lower.includes('đậu hũ') || lower.includes('chay') || isVeg) {
      list.push({ name: 'Đậu hũ non & Nấm tươi', amount: 220, unit: 'g', notes: 'Cắt khối vuông vừa ăn' });
    } else if (lower.includes('trứng')) {
      list.push({ name: 'Trứng gà tươi', amount: 2, unit: 'quả', notes: 'Giàu đạm chuẩn sinh học' });
    } else {
      list.push({ name: isVeg ? 'Đạm thực vật & Nấm hương' : 'Đạm nạc tươi chuẩn Gym', amount: 160, unit: 'g', notes: 'Sơ chế sạch' });
    }

    if (lower.includes('cơm') || lower.includes('gạo lứt')) {
      list.push({ name: 'Cơm gạo lứt dẻo', amount: Math.max(100, Math.round(carbs * 2.2)), unit: 'g', notes: 'Tinh bột hấp thu chậm' });
    } else if (lower.includes('bún') || lower.includes('phở') || lower.includes('mì') || lower.includes('miến')) {
      list.push({ name: 'Bún / Mì gạo lứt nguyên cám', amount: 120, unit: 'g', notes: 'Trần sơ qua nước sôi' });
    } else if (lower.includes('khoai lang')) {
      list.push({ name: 'Khoai lang mật', amount: 150, unit: 'g', notes: 'Hấp hoặc nướng chín' });
    } else if (lower.includes('yến mạch')) {
      list.push({ name: 'Yến mạch cán dẹt nguyên cám', amount: 65, unit: 'g', notes: 'Giàu chất xơ Beta-Glucan' });
    }

    list.push(
      { name: 'Rau xanh & Củ quả tươi theo mùa', amount: 150, unit: 'g', notes: 'Bổ sung vitamin & chất xơ' },
      { name: 'Dầu oliu, muối hồng & gia vị tự nhiên', amount: 10, unit: 'g', notes: 'Nêm thanh đạm ít muối' }
    );

    return list;
  };

  // Tải danh sách món ăn từ Backend API (Stored Procedure sp_Get_Recipes_Paged)
  const fetchRecipes = async () => {
    setIsLoading(true);
    try {
      const response = await recipeService.getRecipes({ pageSize: 'All' });
      if (response && response.success && Array.isArray(response.data) && response.data.length > 0) {
        const mapped: UserRecipeItem[] = response.data.map((item: any, idx: number) => {
          const mealType = item.MealType || 'Lunch';
          const mealTypeLabel =
            mealType === 'Breakfast' ? 'Bữa Sáng' : mealType === 'Lunch' ? 'Bữa Trưa' : 'Bữa Tối';
          const cuisine = item.Cuisine || 'Vietnam';
          const calories = Number(item.TotalCalories || 420);
          const protein = Number(item.TotalProteinG || 30);
          const carbs = Number(item.TotalCarbsG || Math.max(25, Math.round((calories - protein * 4) * 0.55 / 4)));
          const fat = Number(item.TotalFatG || Math.max(8, Math.round((calories - protein * 4 - carbs * 4) / 9)));
          const isVeg = Boolean(item.IsVegetarian);

          let parsedIngredients: RecipeIngredientItem[] = [];
          if (item.IngredientsJson) {
            try {
              const raw = JSON.parse(item.IngredientsJson);
              if (Array.isArray(raw) && raw.length > 0) {
                parsedIngredients = raw.map((r: any) => ({
                  name: r.name || r.IngredientName || 'Nguyên liệu',
                  amount: r.amount ?? r.Amount ?? 100,
                  unit: r.unit || r.Unit || 'g',
                  notes: r.notes || r.Notes || '',
                }));
              }
            } catch {}
          }

          if (parsedIngredients.length === 0) {
            parsedIngredients = buildFallbackIngredientsForDish(item.RecipeName || '', isVeg, protein, carbs);
          }

          const rawDiff = item.Difficulty || 'Easy';

          return {
            id: String(item.RecipeId || idx + 1),
            code: item.RecipeCode || `REC00${idx + 1}`,
            name: item.RecipeName || 'Món ăn dinh dưỡng SmartMeal',
            description:
              item.Description ||
              `Công thức ${CUISINE_LABELS[cuisine] || 'Việt Nam'} cân bằng dinh dưỡng với ${calories} kcal và ${protein}g Protein chất lượng cao.`,
            cuisine,
            cuisineLabel: CUISINE_LABELS[cuisine] || '🇻🇳 Việt Nam',
            mealType,
            mealTypeLabel,
            calories,
            protein,
            carbs,
            fat,
            cost: Number(item.EstimatedCostVND || 40000),
            bestStore: item.BestStore || (isVeg ? 'Chợ Dân Sinh' : 'Bách Hóa Xanh'),
            isVegetarian: isVeg,
            allergenWarning: item.AllergenWarning || undefined,
            cookingTimeMinutes: Number(item.CookingTimeMinutes || 20),
            difficulty: DIFFICULTY_LABELS[rawDiff] || rawDiff,
            instructions:
              item.CookingInstructions ||
              'Bước 1: Sơ chế sạch các nguyên liệu tươi, để ráo nước.\nBước 2: Ướp nguyên liệu đạm với gia vị thanh đạm trong 10 phút.\nBước 3: Chế biến ở lửa vừa từ 12-15 phút cho nguyên liệu chín tới, giữ trọn độ ngọt và dưỡng chất.\nBước 4: Trình bày ra đĩa, dùng nóng để đạt hiệu quả hấp thu dinh dưỡng tốt nhất.',
            ingredients: parsedIngredients,
          };
        });

        setRecipes(mapped);
        setIsSyncedDB(true);
      } else {
        setRecipes(FALLBACK_USER_RECIPES);
        setIsSyncedDB(false);
      }
    } catch {
      setRecipes(FALLBACK_USER_RECIPES);
      setIsSyncedDB(false);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchRecipes();
  }, []);

  // Logic đếm ngược đồng hồ bấm giờ nấu ăn
  useEffect(() => {
    let timer: any = null;
    if (isTimerRunning && timerSeconds > 0) {
      timer = setInterval(() => {
        setTimerSeconds((prev) => prev - 1);
      }, 1000);
    } else if (timerSeconds === 0 && isTimerRunning) {
      setIsTimerRunning(false);
      setIsTimerFinished(true);
      showToast('🔔 Hết giờ bấm giờ nấu ăn! Hãy kiểm tra món ăn trên bếp ngay nhé!');
    }
    return () => clearInterval(timer);
  }, [isTimerRunning, timerSeconds]);

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Kiểm tra món ăn có trùng dị ứng của User không
  const checkUserAllergy = (recipe: UserRecipeItem) => {
    const restrictions = userProfile?.foodRestrictions || [];
    const allergies = userProfile?.allergies || [];
    const keywords: string[] = [];

    restrictions.forEach((r) => {
      if (r.restrictionType === 'ALLERGY') {
        if (r.customKeyword) keywords.push(r.customKeyword);
        if (r.displayName && !keywords.includes(r.displayName)) keywords.push(r.displayName);
      }
    });
    allergies.forEach((a) => {
      if (!keywords.includes(a)) keywords.push(a);
    });

    if (keywords.length === 0) return { isAllergic: false, matchedAllergen: '' };

    const fullText = `${recipe.name} ${recipe.allergenWarning || ''} ${recipe.ingredients
      .map((i) => i.name)
      .join(' ')}`.toLowerCase();

    for (const kw of keywords) {
      const lower = kw.toLowerCase();
      let hit = false;
      if (lower.includes('tôm') || lower.includes('cua') || lower.includes('hải sản')) {
        hit = ['tôm', 'cua', 'hải sản', 'mực', 'nghêu', 'sò'].some((t) => fullText.includes(t));
      } else if (lower.includes('đậu phộng') || lower.includes('lạc')) {
        hit = ['đậu phộng', 'lạc', 'peanut'].some((t) => fullText.includes(t));
      } else if (lower.includes('sữa') || lower.includes('lactose')) {
        hit = ['sữa bò', 'sữa tươi', 'lactose', 'phô mai', 'kem'].some((t) => fullText.includes(t));
      } else if (lower.includes('trứng')) {
        hit = fullText.includes('trứng');
      } else if (lower.includes('gluten') || lower.includes('lúa mì')) {
        hit = ['gluten', 'lúa mì', 'bột mì', 'mì ý'].some((t) => fullText.includes(t));
      } else {
        hit = fullText.includes(lower);
      }
      if (hit) return { isAllergic: true, matchedAllergen: kw };
    }

    return { isAllergic: false, matchedAllergen: '' };
  };

  // Kiểm tra khẩu vị không thích (Dislike) - Tìm toàn bộ nguyên liệu dính phải
  const checkUserDislike = (recipe: UserRecipeItem) => {
    const restrictions = userProfile?.foodRestrictions || [];
    const dislikes = userProfile?.dislikes || [];
    const keywords: string[] = [];

    restrictions.forEach((r) => {
      if (r.restrictionType === 'DISLIKE') {
        if (r.customKeyword && !keywords.includes(r.customKeyword)) keywords.push(r.customKeyword);
        if (r.displayName && !keywords.includes(r.displayName)) keywords.push(r.displayName);
      }
    });
    dislikes.forEach((d) => {
      if (!keywords.includes(d)) keywords.push(d);
    });

    if (keywords.length === 0) return { hasDislike: false, matchedDislike: '', matchedDislikes: [] };

    const fullText = `${recipe.name} ${recipe.ingredients.map((i) => i.name).join(' ')} ${recipe.instructions}`.toLowerCase();
    const matched: string[] = [];
    for (const dis of keywords) {
      if (fullText.includes(dis.toLowerCase())) {
        matched.push(dis);
      }
    }
    return {
      hasDislike: matched.length > 0,
      matchedDislike: matched.join(', '),
      matchedDislikes: matched,
    };
  };

  // Kiểm tra 1 nguyên liệu cụ thể có phải chất gây dị ứng không
  const isIngredientAllergic = (ingName: string, allergen: string) => {
    if (!allergen) return false;
    const lowerAlg = allergen.toLowerCase();
    const lowerIng = ingName.toLowerCase();
    if (lowerAlg.includes('tôm') || lowerAlg.includes('hải sản')) {
      return ['tôm', 'cua', 'hải sản', 'mực', 'nghêu'].some((t) => lowerIng.includes(t));
    }
    if (lowerAlg.includes('đậu phộng') || lowerAlg.includes('lạc')) {
      return ['đậu phộng', 'lạc'].some((t) => lowerIng.includes(t));
    }
    if (lowerAlg.includes('sữa') || lowerAlg.includes('lactose')) {
      return ['sữa', 'phô mai', 'bơ'].some((t) => lowerIng.includes(t));
    }
    if (lowerAlg.includes('trứng')) return lowerIng.includes('trứng');
    return lowerIng.includes(lowerAlg);
  };

  // Kiểm tra nguyên liệu đã có sẵn trong Tủ Lạnh Thông Minh của User chưa
  const checkInUserPantry = (ingName: string) => {
    const pantryItems = pantrySummary?.items || [];
    const lowerIng = ingName.toLowerCase();
    return pantryItems.some((p) => {
      const pLower = p.name.toLowerCase();
      return lowerIng.includes(pLower) || pLower.includes(lowerIng);
    });
  };

  // Hoán đổi nguyên liệu dị ứng sang nguyên liệu an toàn
  const handleSwapSafeIngredients = (recipe: UserRecipeItem, allergen: string) => {
    const lowerAlg = allergen.toLowerCase();
    const safeIngredients = recipe.ingredients.map((ing) => {
      if (isIngredientAllergic(ing.name, allergen)) {
        if (lowerAlg.includes('tôm') || lowerAlg.includes('hải sản')) {
          return { ...ing, name: 'Ức gà phi lê tươi CP (Thay thế an toàn)', notes: 'Đổi từ hải sản để khử dị ứng' };
        }
        if (lowerAlg.includes('đậu phộng') || lowerAlg.includes('lạc')) {
          return { ...ing, name: 'Sốt mè rang & Hạt điều (Thay thế an toàn)', notes: 'Đổi từ đậu phộng' };
        }
        if (lowerAlg.includes('sữa') || lowerAlg.includes('lactose')) {
          return { ...ing, name: 'Sữa hạt hạnh nhân không đường', notes: 'Không chứa Lactose' };
        }
        if (lowerAlg.includes('trứng')) {
          return { ...ing, name: 'Đậu hũ non giàu đạm thực vật', notes: 'Thay thế trứng an toàn' };
        }
        return { ...ing, name: 'Ức gà / Đậu hũ non an toàn', notes: 'Đã thay thế chất gây dị ứng' };
      }
      return ing;
    });

    setSubstitutedRecipe({
      ...recipe,
      name: `${recipe.name} (Bản An Toàn Khử Dị Ứng)`,
      allergenWarning: undefined,
      ingredients: safeIngredients,
    });
    showToast(`✨ Đã tự động thay thế nguyên liệu dị ứng [${allergen}] sang nguyên liệu an toàn!`);
  };

  // Mở modal chi tiết món ăn
  const openRecipeDetail = (recipe: UserRecipeItem) => {
    setSelectedRecipe(recipe);
    setSubstitutedRecipe(null);
    setServings(1);
    setCheckedIngredients({});
    setCompletedSteps({});
    setIsTimerRunning(false);
    setIsTimerFinished(false);
    setTimerSeconds(Math.min(30, Math.max(5, recipe.cookingTimeMinutes || 15)) * 60);
  };

  // Copy công thức
  const handleCopyRecipe = (recipe: UserRecipeItem) => {
    const ingLines = recipe.ingredients
      .map((i) => {
        const scaledAmount = typeof i.amount === 'number' ? Math.round(i.amount * servings * 10) / 10 : i.amount;
        return `• ${i.name}: ${scaledAmount} ${i.unit}${i.notes ? ` (${i.notes})` : ''}`;
      })
      .join('\n');

    const content = [
      `🍽️ MÓN ĂN: ${recipe.name} (${recipe.cuisineLabel} - ${recipe.mealTypeLabel})`,
      `⚡ Dinh dưỡng (1 phần): ${recipe.calories} kcal | Đạm: ${recipe.protein}g | Tinh bột: ${recipe.carbs}g | Chất béo: ${recipe.fat}g`,
      `💰 Chi phí dự kiến (${servings} người): ${formatVND(recipe.cost * servings)} (Gợi ý mua tại: ${recipe.bestStore})`,
      `⏱️ Thời gian nấu: ${recipe.cookingTimeMinutes} phút | Độ khó: ${recipe.difficulty}`,
      `\n🥗 NGUYÊN LIỆU (${servings} KHẨU PHẦN):`,
      ingLines,
      `\n👨‍🍳 CÁCH NẤU CHI TIẾT:`,
      recipe.instructions,
    ].join('\n');

    navigator.clipboard.writeText(content);
    showToast(`📋 Đã sao chép đầy đủ nguyên liệu & cách nấu món "${recipe.name}"!`);
  };

  // Tính toán danh sách món ăn sau khi lọc và sắp xếp
  const filteredRecipes = useMemo(() => {
    return recipes
      .filter((r) => {
        // 1. Tìm kiếm từ khóa (Tên món, nguyên liệu, khu vực)
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const inName = r.name.toLowerCase().includes(q);
          const inDesc = r.description.toLowerCase().includes(q);
          const inIng = r.ingredients.some((i) => i.name.toLowerCase().includes(q));
          const inCuisine = r.cuisineLabel.toLowerCase().includes(q);
          if (!inName && !inDesc && !inIng && !inCuisine) return false;
        }

        // 2. Lọc bữa ăn
        if (activeMealType !== 'ALL' && r.mealType !== activeMealType) return false;

        // 3. Lọc ẩm thực
        if (activeCuisine !== 'ALL' && r.cuisine !== activeCuisine) return false;

        // 4. Lọc nhanh theo nhu cầu User
        if (activeQuickFilter === 'VEG' && !r.isVegetarian) return false;
        if (activeQuickFilter === 'HIGH_PROTEIN' && r.protein < 30) return false;
        if (activeQuickFilter === 'BUDGET' && r.cost > 40000) return false;
        if (activeQuickFilter === 'FAV' && !favorites.includes(r.code || r.id)) return false;

        // 5. Ẩn món chứa dị ứng của User
        if (hideAllergens && checkUserAllergy(r).isAllergic) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'PROTEIN_DESC') return b.protein - a.protein;
        if (sortBy === 'CALORIES_ASC') return a.calories - b.calories;
        if (sortBy === 'COST_ASC') return a.cost - b.cost;
        if (sortBy === 'TIME_ASC') return a.cookingTimeMinutes - b.cookingTimeMinutes;
        return a.name.localeCompare(b.name, 'vi');
      });
  }, [recipes, searchQuery, activeMealType, activeCuisine, activeQuickFilter, hideAllergens, sortBy, favorites, userProfile]);

  // Phân trang
  const totalItems = filteredRecipes.length;
  const effectivePageSize = pageSize === 0 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectivePageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedRecipes = useMemo(() => {
    if (pageSize === 0) return filteredRecipes;
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredRecipes.slice(start, start + pageSize);
  }, [filteredRecipes, safeCurrentPage, pageSize]);

  // Các con số thống kê nhanh cho User
  const summaryStats = useMemo(() => {
    const total = recipes.length;
    const safeCount = recipes.filter((r) => !checkUserAllergy(r).isAllergic).length;
    const highProteinCount = recipes.filter((r) => r.protein >= 30).length;
    const favCount = recipes.filter((r) => favorites.includes(r.code || r.id)).length;
    return { total, safeCount, highProteinCount, favCount };
  }, [recipes, favorites, userProfile]);

  // Tính % tỷ lệ Macro (Protein - Carbs - Fat) theo Calo
  const getMacroPercentages = (protein: number, carbs: number, fat: number) => {
    const pCal = protein * 4;
    const cCal = carbs * 4;
    const fCal = fat * 9;
    const total = Math.max(1, pCal + cCal + fCal);
    const pPct = Math.round((pCal / total) * 100);
    const cPct = Math.round((cCal / total) * 100);
    const fPct = Math.max(0, 100 - pPct - cPct);
    return { pPct, cPct, fPct };
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Toast thông báo */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 border border-slate-700 animate-in slide-in-from-bottom-4 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs font-bold">{toastMessage}</span>
        </div>
      )}

      {/* ===================== 1. BANNER & THỐNG KÊ CÁ NHÂN HÓA CHO NGƯỜI DÙNG ===================== */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/20">
              <BookOpen className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                  Kho Món Ăn & Công Thức Dinh Dưỡng
                </h1>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  {isSyncedDB ? 'Trực tuyến từ hệ thống' : 'Sổ tay đa quốc gia'}
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed max-w-3xl">
                Tra cứu chi tiết <strong>thông tin món ăn, thành phần chất dinh dưỡng (Calo, Đạm, Tinh bột, Chất béo), định lượng nguyên liệu</strong> và <strong>hướng dẫn cách nấu từng bước</strong> phù hợp với mục tiêu thể chất của bạn.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start lg:self-center shrink-0">
            {/* Nút bật/tắt lọc an toàn dị ứng cá nhân */}
            <button
              type="button"
              onClick={() => {
                setHideAllergens((prev) => !prev);
                setCurrentPage(1);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                hideAllergens
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-800 border-emerald-200'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{hideAllergens ? 'Đang ẩn món dị ứng' : 'Ẩn món chứa dị ứng'}</span>
            </button>

            <button
              type="button"
              onClick={fetchRecipes}
              disabled={isLoading}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-all cursor-pointer"
              title="Làm mới kho món ăn"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
            </button>
          </div>
        </div>

        {/* 4 Thẻ Tóm Tắt Dành Cho Người Dùng */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div
            onClick={() => {
              setActiveQuickFilter('ALL');
              setCurrentPage(1);
            }}
            className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
              activeQuickFilter === 'ALL'
                ? 'bg-emerald-50/70 border-emerald-300 shadow-2xs'
                : 'bg-slate-50/70 border-slate-200/80 hover:bg-slate-100/60'
            }`}
          >
            <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
              <Utensils className="w-3.5 h-3.5 text-emerald-600" />
              Tổng Công Thức Món
            </div>
            <div className="text-xl font-black text-slate-900 mt-0.5">{summaryStats.total} món</div>
            <div className="text-[10px] text-slate-400">Đầy đủ nguyên liệu & cách nấu</div>
          </div>

          <div
            onClick={() => {
              setHideAllergens(true);
              setCurrentPage(1);
            }}
            className="p-3.5 rounded-2xl bg-slate-50/70 border border-slate-200/80 hover:bg-emerald-50/40 transition-all cursor-pointer"
          >
            <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              An Toàn Với Hồ Sơ Bạn
            </div>
            <div className="text-xl font-black text-emerald-700 mt-0.5">{summaryStats.safeCount} món</div>
            <div className="text-[10px] text-emerald-600/80">Không chứa chất gây dị ứng</div>
          </div>

          <div
            onClick={() => {
              setActiveQuickFilter(activeQuickFilter === 'HIGH_PROTEIN' ? 'ALL' : 'HIGH_PROTEIN');
              setCurrentPage(1);
            }}
            className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
              activeQuickFilter === 'HIGH_PROTEIN'
                ? 'bg-indigo-50 border-indigo-300 shadow-2xs'
                : 'bg-slate-50/70 border-slate-200/80 hover:bg-indigo-50/40'
            }`}
          >
            <div className="text-[11px] font-bold text-indigo-700 flex items-center gap-1.5">
              <Dumbbell className="w-3.5 h-3.5 text-indigo-600" />
              Giàu Đạm (≥ 30g Protein)
            </div>
            <div className="text-xl font-black text-indigo-700 mt-0.5">{summaryStats.highProteinCount} món</div>
            <div className="text-[10px] text-indigo-600/80">Tối ưu tăng cơ & săn chắc</div>
          </div>

          <div
            onClick={() => {
              setActiveQuickFilter(activeQuickFilter === 'FAV' ? 'ALL' : 'FAV');
              setCurrentPage(1);
            }}
            className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
              activeQuickFilter === 'FAV'
                ? 'bg-rose-50 border-rose-300 shadow-2xs'
                : 'bg-slate-50/70 border-slate-200/80 hover:bg-rose-50/40'
            }`}
          >
            <div className="text-[11px] font-bold text-rose-700 flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
              Sổ Tay Món Yêu Thích
            </div>
            <div className="text-xl font-black text-rose-700 mt-0.5">{summaryStats.favCount} món</div>
            <div className="text-[10px] text-rose-600/80">Bấm để lọc món đã thả tim</div>
          </div>
        </div>
      </div>

      {/* ===================== 2. THANH TÌM KIẾM, BỘ LỌC BỮA ĂN & CHẾ ĐỘ XEM ===================== */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-4 sm:p-5 space-y-4">
        {/* Hàng 1: Ô tìm kiếm + Lọc Quốc Gia + Sắp xếp + Nút đổi Grid/Table */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Ô tìm kiếm */}
          <div className="relative md:col-span-5">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Tìm tên món hoặc nguyên liệu (VD: ức gà, cá hồi, đậu hũ, yến mạch...)"
              className="w-full pl-10 pr-8 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-hidden transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Dropdown Khu vực Ẩm thực */}
          <div className="md:col-span-3">
            <select
              value={activeCuisine}
              onChange={(e) => {
                setActiveCuisine(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-hidden cursor-pointer focus:border-emerald-500"
            >
              <option value="ALL">🌍 Tất cả nền ẩm thực</option>
              <option value="Vietnam">🇻🇳 Ẩm thực Việt Nam</option>
              <option value="Japan">🇯🇵 Ẩm thực Nhật Bản</option>
              <option value="Korea">🇰🇷 Ẩm thực Hàn Quốc</option>
              <option value="Mediterranean">🇮🇹 Ý & Địa Trung Hải</option>
              <option value="Western">🇺🇸 Ẩm thực Âu - Mỹ</option>
              <option value="Thai">🇹🇭 Ẩm thực Thái Lan</option>
              <option value="Mexico">🇲🇽 Ẩm thực Mexico</option>
            </select>
          </div>

          {/* Dropdown Sắp xếp */}
          <div className="md:col-span-3">
            <div className="relative flex items-center">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as any);
                  setCurrentPage(1);
                }}
                className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-hidden cursor-pointer focus:border-emerald-500"
              >
                <option value="PROTEIN_DESC">💪 Chất Đạm: Cao → Thấp</option>
                <option value="CALORIES_ASC">🔥 Calo: Thấp → Cao (Giảm cân)</option>
                <option value="COST_ASC">💰 Giá tiền: Tiết kiệm nhất</option>
                <option value="TIME_ASC">⏱️ Thời gian nấu: Nhanh nhất</option>
                <option value="NAME_ASC">🔤 Tên món: A → Z</option>
              </select>
            </div>
          </div>

          {/* Chuyển đổi Dạng Thẻ (Grid) / Dạng Bảng (Table) */}
          <div className="md:col-span-1 flex items-center justify-end">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('GRID')}
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                  viewMode === 'GRID'
                    ? 'bg-white text-emerald-700 shadow-2xs font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Xem dạng Thẻ món ăn trực quan"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('TABLE')}
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                  viewMode === 'TABLE'
                    ? 'bg-white text-emerald-700 shadow-2xs font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Xem dạng Bảng so sánh dinh dưỡng"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Hàng 2: Các nút lọc nhanh theo Bữa Ăn & Chế độ dinh dưỡng */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          {/* Tabs Bữa ăn */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: '🍽️ Tất cả bữa' },
              { id: 'Breakfast', label: '🌅 Bữa Sáng' },
              { id: 'Lunch', label: '☀️ Bữa Trưa' },
              { id: 'Dinner', label: '🌙 Bữa Tối' },
            ].map((meal) => (
              <button
                key={meal.id}
                type="button"
                onClick={() => {
                  setActiveMealType(meal.id);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeMealType === meal.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                }`}
              >
                {meal.label}
              </button>
            ))}
          </div>

          {/* Chips Chế độ dinh dưỡng */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: 'Tất cả chế độ' },
              { id: 'VEG', label: '🌱 Thuần Chay' },
              { id: 'HIGH_PROTEIN', label: '💪 Cao Đạm (≥30g)' },
              { id: 'BUDGET', label: '💰 Dưới 40.000đ' },
              { id: 'FAV', label: `❤️ Yêu thích (${summaryStats.favCount})` },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setActiveQuickFilter(chip.id as any);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                  activeQuickFilter === chip.id
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-800 shadow-2xs'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ===================== 3. HIỂN THỊ DANH SÁCH MÓN ĂN (DẠNG THẺ GRID HOẶC DẠNG BẢNG) ===================== */}
      {isLoading ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
          <RefreshCw className="w-7 h-7 animate-spin text-emerald-600 mx-auto" />
          <p className="text-xs font-semibold text-slate-500">Đang tải kho món ăn và công thức dinh dưỡng...</p>
        </div>
      ) : paginatedRecipes.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Filter className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-800">Không tìm thấy món ăn nào phù hợp</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Hãy thử xóa từ khóa tìm kiếm hoặc chuyển bộ lọc bữa ăn / nền ẩm thực về "Tất cả".
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setActiveMealType('ALL');
              setActiveCuisine('ALL');
              setActiveQuickFilter('ALL');
              setHideAllergens(false);
              setCurrentPage(1);
            }}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all cursor-pointer"
          >
            Đặt lại toàn bộ bộ lọc
          </button>
        </div>
      ) : viewMode === 'GRID' ? (
        /* ==================== CHẾ ĐỘ 1: DẠNG THẺ MÓN ĂN TRỰC QUAN (GRID CARDS) ==================== */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {paginatedRecipes.map((recipe) => {
            const isFav = favorites.includes(recipe.code || recipe.id);
            const allergyCheck = checkUserAllergy(recipe);
            const dislikeCheck = checkUserDislike(recipe);
            const macros = getMacroPercentages(recipe.protein, recipe.carbs, recipe.fat);
            const isCookedToday = todayNutrition?.cookedMealIds?.includes(recipe.id);

            return (
              <div
                key={recipe.id}
                onClick={() => openRecipeDetail(recipe)}
                className={`bg-white rounded-3xl border transition-all duration-200 flex flex-col justify-between overflow-hidden group cursor-pointer hover:shadow-lg hover:-translate-y-0.5 ${
                  allergyCheck.isAllergic
                    ? 'border-rose-300 bg-rose-50/10'
                    : 'border-slate-200/90 hover:border-emerald-300'
                }`}
              >
                {/* Phần đầu thẻ */}
                <div className="p-5 space-y-3.5">
                  {/* Dòng 1: Badges Ẩm thực, Bữa ăn, Chay & Nút Yêu thích */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700">
                        {recipe.cuisineLabel}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-lg border ${
                          recipe.mealType === 'Breakfast'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : recipe.mealType === 'Lunch'
                            ? 'bg-sky-50 text-sky-800 border-sky-200'
                            : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        }`}
                      >
                        {recipe.mealTypeLabel}
                      </span>
                      {recipe.isVegetarian && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-0.5">
                          <Leaf className="w-3 h-3" /> Chay
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => toggleFavorite(recipe.code || recipe.id, recipe.name, e)}
                      className={`p-2 rounded-xl border transition-all cursor-pointer ${
                        isFav
                          ? 'bg-rose-50 border-rose-200 text-rose-500'
                          : 'bg-slate-50 border-slate-200/80 text-slate-400 hover:text-rose-500 hover:bg-rose-50/50'
                      }`}
                      title={isFav ? 'Bỏ khỏi Sổ tay yêu thích' : 'Lưu vào Sổ tay yêu thích'}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                    </button>
                  </div>

                  {/* Dòng 2: Tên món ăn & Mô tả ngắn */}
                  <div>
                    <h3 className="text-base font-black text-slate-900 group-hover:text-emerald-700 transition-colors leading-snug line-clamp-2">
                      {recipe.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                      {recipe.description}
                    </p>
                  </div>

                  {/* Cảnh báo dị ứng hoặc khẩu vị (nếu có) */}
                  {allergyCheck.isAllergic ? (
                    <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-[11px] font-bold flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>⛔ Chặn dị ứng: Có [{allergyCheck.matchedAllergen}] trùng dị ứng của bạn</span>
                    </div>
                  ) : dislikeCheck.hasDislike ? (
                    <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>⚠️ Cảnh báo: Có {dislikeCheck.matchedDislike}</span>
                    </div>
                  ) : null}

                  {/* Dòng 3: Bảng 4 chỉ số Dinh Dưỡng & Calo (Calories, Protein, Carbs, Fat) */}
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                    <div className="grid grid-cols-4 gap-1.5 text-center">
                      <div className="bg-white p-2 rounded-xl border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 font-bold block">Calo</span>
                        <span className="text-xs font-black text-amber-600 flex items-center justify-center gap-0.5 mt-0.5">
                          <Flame className="w-3 h-3" />
                          {recipe.calories}
                        </span>
                      </div>
                      <div className="bg-white p-2 rounded-xl border border-emerald-200/80">
                        <span className="text-[10px] text-emerald-700 font-bold block">Chất Đạm</span>
                        <span className="text-xs font-black text-emerald-700 block mt-0.5">
                          {recipe.protein}g
                        </span>
                      </div>
                      <div className="bg-white p-2 rounded-xl border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 font-bold block">Tinh Bột</span>
                        <span className="text-xs font-black text-slate-700 block mt-0.5">
                          {recipe.carbs}g
                        </span>
                      </div>
                      <div className="bg-white p-2 rounded-xl border border-slate-200/70">
                        <span className="text-[10px] text-slate-400 font-bold block">Chất Béo</span>
                        <span className="text-xs font-black text-slate-700 block mt-0.5">
                          {recipe.fat}g
                        </span>
                      </div>
                    </div>

                    {/* Thanh tỷ lệ Macro trực quan */}
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden flex">
                        <div
                          style={{ width: `${macros.pPct}%` }}
                          className="bg-emerald-500 h-full"
                          title={`Đạm: ${macros.pPct}%`}
                        />
                        <div
                          style={{ width: `${macros.cPct}%` }}
                          className="bg-amber-400 h-full"
                          title={`Tinh bột: ${macros.cPct}%`}
                        />
                        <div
                          style={{ width: `${macros.fPct}%` }}
                          className="bg-indigo-400 h-full"
                          title={`Chất béo: ${macros.fPct}%`}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium">
                        <span className="text-emerald-700 font-bold">● Đạm {macros.pPct}%</span>
                        <span className="text-amber-700">● Carb {macros.cPct}%</span>
                        <span className="text-indigo-700">● Béo {macros.fPct}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Dòng 4: Xem nhanh nguyên liệu chính ngay trên thẻ */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                      <span>🥗 Nguyên liệu chính ({recipe.ingredients.length} món):</span>
                      <span className="text-slate-400 font-normal flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {recipe.cookingTimeMinutes} phút • {recipe.difficulty}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {recipe.ingredients.slice(0, 3).map((ing, iIdx) => (
                        <span
                          key={iIdx}
                          className="text-[11px] px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-medium truncate max-w-[180px]"
                        >
                          {ing.name} ({ing.amount}
                          {ing.unit})
                        </span>
                      ))}
                      {recipe.ingredients.length > 3 && (
                        <span className="text-[11px] px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 font-bold">
                          +{recipe.ingredients.length - 3} nguyên liệu nữa
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer Thẻ: Giá tiền & Nút Xem Chi Tiết Nguyên Liệu & Cách Nấu */}
                <div className="px-5 py-3.5 bg-slate-50/90 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
                      <Store className="w-3 h-3 text-emerald-600" />
                      {recipe.bestStore}
                    </div>
                    <div className="text-sm font-black text-slate-900">
                      {formatVND(recipe.cost)}
                      <span className="text-[10px] font-normal text-slate-500"> / phần</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isCookedToday && (
                      <span className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        ✓ Đã ăn
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openRecipeDetail(recipe);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <ChefHat className="w-3.5 h-3.5" />
                      <span>Nguyên Liệu & Cách Nấu</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ==================== CHẾ ĐỘ 2: DẠNG BẢNG SO SÁNH DINH DƯỠNG (TABLE VIEW) ==================== */
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px] tracking-wider">
                  <th className="py-3.5 px-4">Món Ăn & Nguyên Liệu Chính</th>
                  <th className="py-3.5 px-3">Ẩm Thực & Bữa</th>
                  <th className="py-3.5 px-3 text-center">Năng Lượng (Calo)</th>
                  <th className="py-3.5 px-3 text-center">Đạm • Carb • Béo</th>
                  <th className="py-3.5 px-3">Thời Gian & Giá</th>
                  <th className="py-3.5 px-4 text-center">Xem Chi Tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRecipes.map((recipe) => {
                  const isFav = favorites.includes(recipe.code || recipe.id);
                  const allergyCheck = checkUserAllergy(recipe);
                  const dislikeCheck = checkUserDislike(recipe);

                  return (
                    <tr
                      key={recipe.id}
                      onClick={() => openRecipeDetail(recipe)}
                      className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4 max-w-md">
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            onClick={(e) => toggleFavorite(recipe.code || recipe.id, recipe.name, e)}
                            className="mt-0.5 p-1 rounded-lg hover:bg-rose-50 text-slate-400"
                          >
                            <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                          </button>
                          <div className="space-y-1">
                            <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                              <span>{recipe.name}</span>
                              {recipe.isVegetarian && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
                                  🌱 Chay
                                </span>
                              )}
                              {allergyCheck.isAllergic && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 border border-rose-200">
                                  ⛔ Dị ứng: {allergyCheck.matchedAllergen}
                                </span>
                              )}
                              {dislikeCheck.hasDislike && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                  ⚠️ Cảnh báo: Có {dislikeCheck.matchedDislike}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate max-w-sm">
                              Nguyên liệu: {recipe.ingredients.map((i) => i.name).join(', ')}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="space-y-1">
                          <span className="block font-semibold text-slate-700">{recipe.cuisineLabel}</span>
                          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {recipe.mealTypeLabel}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-black text-amber-600 bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-200/70">
                          <Flame className="w-3.5 h-3.5" />
                          {recipe.calories} kcal
                        </span>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 text-[11px]">
                          <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                            {recipe.protein}g Đạm
                          </span>
                          <span className="font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg">
                            {recipe.carbs}g Carb
                          </span>
                          <span className="font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg">
                            {recipe.fat}g Béo
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-black text-slate-900">{formatVND(recipe.cost)}</div>
                        <div className="text-[10px] text-slate-400">
                          {recipe.cookingTimeMinutes} phút • {recipe.bestStore}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openRecipeDetail(recipe);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ChefHat className="w-3.5 h-3.5" />
                          <span>Cách Nấu</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================== 4. THANH PHÂN TRANG ===================== */}
      <div className="bg-white rounded-2xl border border-slate-200/80 px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span>
            Đang hiển thị <strong>{paginatedRecipes.length}</strong> / <strong>{totalItems}</strong> món ăn
          </span>
          <span className="text-slate-300">•</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-700 outline-hidden cursor-pointer"
          >
            <option value={9}>9 món / trang</option>
            <option value={12}>12 món / trang</option>
            <option value={24}>24 món / trang</option>
            <option value={0}>Hiển thị tất cả ({totalItems})</option>
          </select>
        </div>

        {pageSize !== 0 && totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safeCurrentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`w-7 h-7 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  page === safeCurrentPage
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {page}
              </button>
            ))}
            <button
              type="button"
              disabled={safeCurrentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* ===================== 5. MODAL XEM CHI TIẾT MÓN ĂN, DINH DƯỠNG, NGUYÊN LIỆU & CÁCH NẤU ===================== */}
      {selectedRecipe &&
        (() => {
          const displayRecipe = substitutedRecipe || selectedRecipe;
          const allergyCheck = substitutedRecipe
            ? { isAllergic: false, matchedAllergen: '' }
            : checkUserAllergy(selectedRecipe);
          const dislikeCheck = checkUserDislike(displayRecipe);
          const isFav = favorites.includes(displayRecipe.code || displayRecipe.id);
          const macros = getMacroPercentages(displayRecipe.protein, displayRecipe.carbs, displayRecipe.fat);

          // Tính chỉ số theo số người ăn (servings)
          const totalCaloriesScaled = displayRecipe.calories * servings;
          const totalProteinScaled = displayRecipe.protein * servings;
          const totalCarbsScaled = displayRecipe.carbs * servings;
          const totalFatScaled = displayRecipe.fat * servings;
          const totalCostScaled = displayRecipe.cost * servings;

          // So sánh với mục tiêu ngày của User
          const userDailyCal = userProfile?.targetCalories || userProfile?.tdee || 2000;
          const userDailyPro = userProfile?.macros?.proteinG || 120;
          const calPctOfDaily = Math.round((displayRecipe.calories / userDailyCal) * 100);
          const proPctOfDaily = Math.round((displayRecipe.protein / userDailyPro) * 100);

          // Tách các bước nấu ăn
          const instructionSteps = displayRecipe.instructions
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);

          return (
            <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
              <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
                {/* HEADER MODAL */}
                <div className="p-5 sm:p-6 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700 text-white flex items-start justify-between gap-4 shrink-0">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold bg-white/20 px-2.5 py-0.5 rounded-lg">
                        {displayRecipe.cuisineLabel}
                      </span>
                      <span className="text-xs font-bold bg-white/20 px-2.5 py-0.5 rounded-lg">
                        {displayRecipe.mealTypeLabel}
                      </span>
                      <span className="text-xs font-semibold bg-white/15 px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> {displayRecipe.cookingTimeMinutes} phút
                      </span>
                      <span className="text-xs font-semibold bg-white/15 px-2.5 py-0.5 rounded-lg">
                        Độ khó: {displayRecipe.difficulty}
                      </span>
                      {displayRecipe.isVegetarian && (
                        <span className="text-xs font-black px-2.5 py-0.5 rounded-lg bg-emerald-300 text-emerald-950">
                          🌱 Món Thuần Chay
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-white leading-tight">
                      {displayRecipe.name}
                    </h2>
                    <p className="text-xs text-emerald-100 leading-relaxed max-w-2xl">
                      {displayRecipe.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleFavorite(displayRecipe.code || displayRecipe.id, displayRecipe.name)}
                      className={`p-2.5 rounded-xl transition-all cursor-pointer ${
                        isFav ? 'bg-rose-500 text-white shadow-sm' : 'bg-white/15 hover:bg-white/25 text-white'
                      }`}
                      title={isFav ? 'Bỏ yêu thích' : 'Lưu vào yêu thích'}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-white' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRecipe(null);
                        setSubstitutedRecipe(null);
                        setIsTimerRunning(false);
                      }}
                      className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* BODY MODAL (CUỘN MƯỢT) */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-slate-50/70">
                  {/* 1. CẢNH BÁO DỊ ỨNG & ĐỔI NGUYÊN LIỆU AN TOÀN (NẾU CÓ) */}
                  {allergyCheck.isAllergic && (
                    <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-500 text-rose-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
                          <ShieldAlert className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="font-black text-sm text-rose-950">
                            ⛔ Cảnh báo Dị ứng: Món ăn này có chứa [{allergyCheck.matchedAllergen}]!
                          </h4>
                          <p className="text-xs text-rose-800 mt-0.5 leading-relaxed">
                            Nguyên liệu này trùng với hồ sơ dị ứng cá nhân của bạn. Bạn có thể bấm nút bên cạnh để hệ thống tự động đổi sang nguyên liệu thay thế an toàn.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSwapSafeIngredients(selectedRecipe, allergyCheck.matchedAllergen)}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span>🔄 Đổi nguyên liệu an toàn</span>
                      </button>
                    </div>
                  )}

                  {substitutedRecipe && (
                    <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-400 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                        <div>
                          <h4 className="font-black text-xs sm:text-sm text-emerald-950">
                            ✅ Đã thay thế nguyên liệu gây dị ứng sang phiên bản an toàn!
                          </h4>
                          <p className="text-xs text-emerald-800">
                            Đảm bảo giữ nguyên lượng Protein và an toàn tuyệt đối cho sức khỏe của bạn.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSubstitutedRecipe(null)}
                        className="px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-bold hover:bg-emerald-100 cursor-pointer shrink-0"
                      >
                        Xem lại công thức gốc
                      </button>
                    </div>
                  )}

                  {dislikeCheck.hasDislike && (
                    <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        ⚠️ <strong>Lưu ý khẩu vị:</strong> Công thức có <strong>[{dislikeCheck.matchedDislike}]</strong> nằm trong mục bạn không thích ăn. Bạn có thể gia giảm hoặc bỏ qua khi sơ chế.
                      </span>
                    </div>
                  )}

                  {/* 2. BẢNG PHÂN TÍCH CHẤT DINH DƯỠNG & CALO CHI TIẾT */}
                  <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4 shadow-2xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                          <Flame className="w-4 h-4 text-amber-500" />
                          Thông Tin Chất Dinh Dưỡng & Năng Lượng (Nutrition Facts)
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Định lượng tính cho <strong>1 phần ăn tiêu chuẩn</strong> (và tổng {servings} người ăn đang chọn)
                        </p>
                      </div>
                      <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                        Đáp ứng {calPctOfDaily}% Calo & {proPctOfDaily}% Đạm mục tiêu ngày của bạn
                      </span>
                    </div>

                    {/* 4 Ô Macro Lớn */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200/80 space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold text-amber-800">
                          <span className="flex items-center gap-1">
                            <Flame className="w-3.5 h-3.5 text-amber-500" /> Năng Lượng
                          </span>
                          <span className="text-[10px] bg-amber-100 px-1.5 py-0.2 rounded text-amber-900">
                            {calPctOfDaily}% TDEE
                          </span>
                        </div>
                        <div className="text-xl font-black text-slate-900">
                          {displayRecipe.calories} <span className="text-xs font-semibold text-slate-500">kcal</span>
                        </div>
                        {servings > 1 && (
                          <div className="text-[10px] text-amber-700 font-semibold">
                            Tổng {servings} phần: {totalCaloriesScaled} kcal
                          </div>
                        )}
                      </div>

                      <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                          <span className="flex items-center gap-1">
                            <Dumbbell className="w-3.5 h-3.5 text-emerald-600" /> Chất Đạm
                          </span>
                          <span className="text-[10px] bg-emerald-100 px-1.5 py-0.2 rounded text-emerald-900">
                            {macros.pPct}% Calo
                          </span>
                        </div>
                        <div className="text-xl font-black text-emerald-700">
                          {displayRecipe.protein}g <span className="text-xs font-semibold text-slate-500">Protein</span>
                        </div>
                        {servings > 1 && (
                          <div className="text-[10px] text-emerald-700 font-semibold">
                            Tổng {servings} phần: {totalProteinScaled}g
                          </div>
                        )}
                      </div>

                      <div className="p-3.5 rounded-2xl bg-sky-50/60 border border-sky-200/80 space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold text-sky-800">
                          <span className="flex items-center gap-1">
                            <Wheat className="w-3.5 h-3.5 text-sky-600" /> Tinh Bột
                          </span>
                          <span className="text-[10px] bg-sky-100 px-1.5 py-0.2 rounded text-sky-900">
                            {macros.cPct}% Calo
                          </span>
                        </div>
                        <div className="text-xl font-black text-slate-900">
                          {displayRecipe.carbs}g <span className="text-xs font-semibold text-slate-500">Carbs</span>
                        </div>
                        {servings > 1 && (
                          <div className="text-[10px] text-sky-700 font-semibold">
                            Tổng {servings} phần: {totalCarbsScaled}g
                          </div>
                        )}
                      </div>

                      <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-200/80 space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold text-indigo-800">
                          <span className="flex items-center gap-1">
                            <Droplets className="w-3.5 h-3.5 text-indigo-600" /> Chất Béo
                          </span>
                          <span className="text-[10px] bg-indigo-100 px-1.5 py-0.2 rounded text-indigo-900">
                            {macros.fPct}% Calo
                          </span>
                        </div>
                        <div className="text-xl font-black text-slate-900">
                          {displayRecipe.fat}g <span className="text-xs font-semibold text-slate-500">Lipid</span>
                        </div>
                        {servings > 1 && (
                          <div className="text-[10px] text-indigo-700 font-semibold">
                            Tổng {servings} phần: {totalFatScaled}g
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Thanh cấu trúc tỷ lệ Macro */}
                    <div className="space-y-1.5">
                      <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                        <div style={{ width: `${macros.pPct}%` }} className="bg-emerald-500 h-full" />
                        <div style={{ width: `${macros.cPct}%` }} className="bg-sky-400 h-full" />
                        <div style={{ width: `${macros.fPct}%` }} className="bg-indigo-400 h-full" />
                      </div>
                      <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-600">
                        <span className="font-bold text-emerald-700">
                          ● Chất Đạm (Protein): {macros.pPct}% ({displayRecipe.protein * 4} kcal)
                        </span>
                        <span className="font-bold text-sky-700">
                          ● Tinh Bột (Carbs): {macros.cPct}% ({displayRecipe.carbs * 4} kcal)
                        </span>
                        <span className="font-bold text-indigo-700">
                          ● Chất Béo (Fat): {macros.fPct}% ({displayRecipe.fat * 9} kcal)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 3. HAI CỘT: NGUYÊN LIỆU CẦN CHUẨN BỊ (TRÁI) & HƯỚNG DẪN CÁCH NẤU (PHẢI) */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* CỘT TRÁI (5/12): DANH SÁCH NGUYÊN LIỆU & TÍNH KHẨU PHẦN */}
                    <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4 shadow-2xs">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div>
                          <h4 className="font-black text-sm text-slate-900 flex items-center gap-1.5">
                            <Utensils className="w-4 h-4 text-emerald-600" />
                            Nguyên Liệu ({displayRecipe.ingredients.length})
                          </h4>
                          <p className="text-[11px] text-slate-500">Tự động nhân theo số khẩu phần</p>
                        </div>

                        {/* Bộ tăng giảm số người ăn */}
                        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                          <button
                            type="button"
                            onClick={() => setServings((s) => Math.max(1, s - 1))}
                            className="w-6 h-6 rounded-lg bg-white shadow-2xs flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-black text-slate-800 px-1.5">
                            {servings} phần
                          </span>
                          <button
                            type="button"
                            onClick={() => setServings((s) => Math.min(10, s + 1))}
                            className="w-6 h-6 rounded-lg bg-white shadow-2xs flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Danh sách từng nguyên liệu */}
                      <div className="space-y-2">
                        {displayRecipe.ingredients.map((ing, idx) => {
                          const key = `ing-${idx}`;
                          const isChecked = !!checkedIngredients[key];
                          const isAllergicIng =
                            !substitutedRecipe &&
                            allergyCheck.isAllergic &&
                            isIngredientAllergic(ing.name, allergyCheck.matchedAllergen);
                          const inFridge = checkInUserPantry(ing.name);
                          const scaledAmount =
                            typeof ing.amount === 'number'
                              ? Math.round(ing.amount * servings * 10) / 10
                              : ing.amount;

                          return (
                            <div
                              key={idx}
                              onClick={() =>
                                setCheckedIngredients((prev) => ({ ...prev, [key]: !prev[key] }))
                              }
                              className={`p-3 rounded-xl border transition-all cursor-pointer select-none flex items-start justify-between gap-2.5 ${
                                isAllergicIng
                                  ? 'bg-rose-50 border-rose-300'
                                  : isChecked
                                  ? 'bg-slate-50 border-slate-200 opacity-75'
                                  : 'bg-white border-slate-200/80 hover:border-emerald-300'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <div
                                  className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 border ${
                                    isChecked
                                      ? 'bg-emerald-600 border-emerald-600 text-white'
                                      : 'border-slate-300 bg-white'
                                  }`}
                                >
                                  {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                                </div>
                                <div className="min-w-0">
                                  <div
                                    className={`text-xs font-bold ${
                                      isAllergicIng
                                        ? 'text-rose-900'
                                        : isChecked
                                        ? 'line-through text-slate-400'
                                        : 'text-slate-800'
                                    }`}
                                  >
                                    {ing.name}
                                  </div>
                                  {ing.notes && (
                                    <div className="text-[11px] text-slate-400 italic mt-0.5">
                                      {ing.notes}
                                    </div>
                                  )}
                                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                    {inFridge ? (
                                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 flex items-center gap-0.5">
                                        <Refrigerator className="w-2.5 h-2.5" /> Có trong tủ lạnh
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded flex items-center gap-0.5">
                                        <ShoppingCart className="w-2.5 h-2.5" /> Mua tại {displayRecipe.bestStore}
                                      </span>
                                    )}
                                    {isAllergicIng && (
                                      <span className="text-[10px] font-bold text-rose-800 bg-rose-200 px-1.5 py-0.2 rounded">
                                        ⛔ Gây dị ứng
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/70 shrink-0">
                                {scaledAmount} {ing.unit}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Hộp tổng kết chi phí nguyên liệu */}
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-600">
                            Chi phí ước tính ({servings} phần):
                          </span>
                          <span className="text-base font-black text-emerald-700">
                            {formatVND(totalCostScaled)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>Điểm mua tối ưu giá:</span>
                          <span className="font-bold text-slate-800 flex items-center gap-1">
                            <Store className="w-3 h-3 text-emerald-600" /> {displayRecipe.bestStore}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* CỘT PHẢI (7/12): CÁC BƯỚC CÁCH NẤU CHI TIẾT & ĐỒNG HỒ BẤM GIỜ */}
                    <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4 shadow-2xs">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div>
                          <h4 className="font-black text-sm text-slate-900 flex items-center gap-1.5">
                            <ChefHat className="w-4 h-4 text-indigo-600" />
                            Hướng Dẫn Cách Nấu Từng Bước ({instructionSteps.length} bước)
                          </h4>
                          <p className="text-[11px] text-slate-500">
                            Bấm vào từng bước để đánh dấu hoàn thành trong khi nấu
                          </p>
                        </div>
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
                          ⏱️ {displayRecipe.cookingTimeMinutes} phút
                        </span>
                      </div>

                      {/* Thanh Đồng Hồ Bấm Giờ Nấu Ăn Tiện Lợi */}
                      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-indigo-50/80 via-white to-emerald-50/60 border border-indigo-200/80 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
                              isTimerFinished
                                ? 'bg-rose-600 text-white animate-bounce'
                                : isTimerRunning
                                ? 'bg-indigo-600 text-white animate-pulse'
                                : 'bg-indigo-100 text-indigo-700'
                            }`}
                          >
                            {isTimerFinished ? <BellRing className="w-5 h-5" /> : <Clock className="w-5 h-5" />}
                          </div>
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              Đồng hồ bấm giờ canh bếp
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-lg font-black font-mono ${
                                  isTimerFinished ? 'text-rose-600' : 'text-slate-900'
                                }`}
                              >
                                {formatTimer(timerSeconds)}
                              </span>
                              <div className="flex items-center gap-1">
                                {[3, 5, 10, 15].map((m) => (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => {
                                      setIsTimerRunning(false);
                                      setIsTimerFinished(false);
                                      setTimerSeconds(m * 60);
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-indigo-100 text-[10px] font-bold text-slate-600 hover:text-indigo-700 cursor-pointer"
                                  >
                                    {m}p
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setIsTimerRunning((r) => !r);
                              if (isTimerFinished) setIsTimerFinished(false);
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1 cursor-pointer ${
                              isTimerRunning ? 'bg-amber-500 hover:bg-amber-600' : 'bg-indigo-600 hover:bg-indigo-700'
                            }`}
                          >
                            {isTimerRunning ? (
                              <>
                                <Pause className="w-3.5 h-3.5" /> Tạm dừng
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5" /> Bấm giờ
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsTimerRunning(false);
                              setIsTimerFinished(false);
                              setTimerSeconds((displayRecipe.cookingTimeMinutes || 15) * 60);
                            }}
                            className="p-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
                            title="Đặt lại đồng hồ"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Danh sách các bước chế biến */}
                      <div className="space-y-3">
                        {instructionSteps.map((stepText, sIdx) => {
                          const cleaned = stepText.replace(/^(Bước\s*\d+\s*[:.-]?\s*|\d+\s*[.:-]\s*)/i, '');
                          const isStepDone = !!completedSteps[sIdx];

                          return (
                            <div
                              key={sIdx}
                              onClick={() =>
                                setCompletedSteps((prev) => ({ ...prev, [sIdx]: !prev[sIdx] }))
                              }
                              className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                                isStepDone
                                  ? 'bg-emerald-50/50 border-emerald-200 text-slate-500'
                                  : 'bg-slate-50/70 border-slate-200/80 hover:border-indigo-300 hover:bg-white'
                              }`}
                            >
                              <div
                                className={`w-7 h-7 rounded-xl font-black text-xs flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                  isStepDone
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-indigo-600 text-white'
                                }`}
                              >
                                {isStepDone ? <Check className="w-4 h-4" /> : sIdx + 1}
                              </div>
                              <div className="flex-1 text-xs leading-relaxed">
                                <div className="font-bold text-slate-900 mb-0.5">
                                  Bước {sIdx + 1}
                                  {isStepDone && (
                                    <span className="ml-2 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
                                      ✓ Hoàn thành
                                    </span>
                                  )}
                                </div>
                                <p className={isStepDone ? 'line-through text-slate-400' : 'text-slate-700'}>
                                  {cleaned}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Mẹo dinh dưỡng */}
                      <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-950 flex items-start gap-2.5">
                        <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div className="leading-relaxed">
                          <strong>Mẹo giữ trọn chất dinh dưỡng:</strong> Chế biến ở lửa vừa, hạn chế dùng nhiều dầu mỡ và ưu tiên dùng nguyên liệu tươi sẵn có trong <strong>Tủ Lạnh Thông Minh</strong> để tiết kiệm tối đa chi phí đi chợ.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* FOOTER MODAL: CÁC NÚT THAO TÁC DÀNH CHO USER */}
                <div className="p-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyRecipe(displayRecipe)}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Sao chép công thức</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(displayRecipe.code || displayRecipe.id, displayRecipe.name)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
                        isFav
                          ? 'bg-rose-50 border-rose-200 text-rose-700'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                      <span>{isFav ? 'Đã lưu yêu thích' : 'Lưu yêu thích'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Nút Ghi nhận đã nấu & ăn món này hôm nay (+Calo & Đạm vào Dashboard) */}
                    {!allergyCheck.isAllergic ? (
                      <button
                        type="button"
                        onClick={() => {
                          markMealCooked({
                            id: displayRecipe.id,
                            name: displayRecipe.name,
                            calories: displayRecipe.calories,
                            protein: displayRecipe.protein,
                            carbs: displayRecipe.carbs,
                            fat: displayRecipe.fat,
                            cost: displayRecipe.cost,
                          });
                          showToast(
                            `🍳 Đã ghi nhận nấu món "${displayRecipe.name}" (+${displayRecipe.calories} kcal, +${displayRecipe.protein}g Đạm vào tiến độ hôm nay)!`
                          );
                        }}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer active:scale-95 transition-all"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Ghi Nhận Đã Nấu Món Này (+{displayRecipe.calories} kcal)</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="px-4 py-2 rounded-xl bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-not-allowed"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Hãy đổi nguyên liệu dị ứng trước khi nấu</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRecipe(null);
                        setSubstitutedRecipe(null);
                        setIsTimerRunning(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
};
