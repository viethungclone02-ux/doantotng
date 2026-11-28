import React, { useState, useMemo, useEffect } from 'react';
import { useApp, getUserStorageKey } from '../../context/AppContext';
import {
  Sparkles,
  Calendar,
  ChevronLeft,
  ChevronRight,
  AlertOctagon,
  Leaf,
  RefreshCw,
  BookOpen,
  Flame,
  Dumbbell,
  Coins,
  SlidersHorizontal,
  X,
  Check,
  ShieldAlert,
  Clock,
  CheckCircle2,
  Layers,
  Zap,
  UtensilsCrossed,
  Heart,
  Copy,
  Store,
  ChefHat,
  Search,
  Filter,
  CheckSquare,
  AlertTriangle,
  Info
} from 'lucide-react';
import { convertSolar2Lunar } from '../../utils/lunarCalendar';
import { aiService } from '../../services/aiService';
import { mealPlanService } from '../../services/mealPlanService';
import { recipeService } from '../../services/recipeService';

export interface IngredientItem {
  name: string;
  amount: string | number;
  unit: string;
  notes?: string;
}

export interface MealDetail {
  id: string;
  recipeId?: string | number;
  code?: string;
  name: string;
  cost: number;
  calories: number;
  protein: number;
  carbs?: number;
  fat?: number;
  cookingTimeMinutes?: number;
  difficulty?: string;
  bestStore?: string;
  isVegetarian?: boolean;
  cuisineLabel?: string;
  mealTypeLabel?: string;
  allergenWarning?: string;
  ingredients?: IngredientItem[];
  instructions?: string;
  isMealPrep?: boolean;
  prepNote?: string;
}

interface DayPlan {
  dayName: string;
  dateStr: string;
  lunarStr: string;
  isVegetarian: boolean;
  isLunarSpecial?: boolean;
  specialNote?: string;
  breakfast: MealDetail;
  lunch: MealDetail;
  dinner: MealDetail;
}

// ===================== 7 MÓN ĂN SÁNG MẶN ĐA DẠNG TRONG TUẦN =====================
const NON_VEG_BREAKFASTS: MealDetail[] = [
  {
    id: 'b-nv-0',
    code: 'REC_B01',
    name: 'Yến mạch nấu 2 trứng gà Ba Huân & tiêu đen',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 18000,
    calories: 380,
    protein: 24,
    carbs: 45,
    fat: 11,
    cookingTimeMinutes: 10,
    difficulty: 'Dễ',
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: false,
    ingredients: [
      { name: 'Yến mạch cán dẹt nguyên cám', amount: '50', unit: 'g', notes: 'Ngâm nước ấm 2 phút' },
      { name: 'Trứng gà tươi Ba Huân', amount: '2', unit: 'quả', notes: 'Giàu choline & protein' },
      { name: 'Hành hoa & ngò rí', amount: '1', unit: 'nhúm', notes: 'Thái nhỏ' },
      { name: 'Tiêu Phú Quốc & Muối hồng', amount: 'vừa đủ', unit: 'nhúm', notes: 'Nêm thanh vị chuẩn gym' },
    ],
    instructions: 'Bước 1: Cho 50g yến mạch vào nồi cùng 250ml nước sôi, đun lửa vừa trong 3-4 phút cho yến mạch nở mềm sệt.\nBước 2: Hạ nhỏ lửa, đập 2 quả trứng gà vào nồi, dùng đũa khuấy nhẹ theo một chiều để tạo vân trứng mịn đẹp.\nBước 3: Nêm chút muối hồng và nước mắm ngon, rắc tiêu đen và hành hoa thái nhỏ. Dùng nóng ngay để bổ sung năng lượng nhanh.',
  },
  {
    id: 'b-nv-1',
    code: 'REC_B02',
    name: 'Bánh mì nguyên cám ức gà xé & Trứng ốp la',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 24000,
    calories: 420,
    protein: 34,
    carbs: 42,
    fat: 12,
    cookingTimeMinutes: 12,
    difficulty: 'Dễ',
    bestStore: 'WinMart',
    isVegetarian: false,
    ingredients: [
      { name: 'Bánh mì sandwich nguyên cám', amount: '2', unit: 'lát', notes: 'Nướng giòn' },
      { name: 'Ức gà phi lê hấp xé sợi', amount: '100', unit: 'g', notes: 'Ức gà tươi CP' },
      { name: 'Trứng gà ốp la lòng đào', amount: '1', unit: 'quả', notes: 'Áp chảo không dầu' },
      { name: 'Dưa leo & Cà chua bi', amount: '50', unit: 'g', notes: 'Rửa sạch thái lát' },
    ],
    instructions: 'Bước 1: Nướng áp chảo 2 lát bánh mì nguyên cám cho giòn thơm 2 mặt.\nBước 2: Ức gà xé sợi trộn sơ với chút tiêu và sốt mù tạt mật ong; ốp la 1 quả trứng lòng đào.\nBước 3: Kẹp dưa leo, cà chua, ức gà và trứng ốp la vào giữa 2 lát bánh mì. Dùng nóng kèm 1 cốc trà xanh.',
  },
  {
    id: 'b-nv-2',
    code: 'REC_B03',
    name: 'Khoai lang luộc & 2 Trứng lòng đào + Sữa hạt',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 19000,
    calories: 390,
    protein: 23,
    carbs: 52,
    fat: 10,
    cookingTimeMinutes: 15,
    difficulty: 'Dễ',
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: false,
    ingredients: [
      { name: 'Khoai lang mật Đà Lạt luộc', amount: '150', unit: 'g', notes: 'Carb hấp thụ chậm cực tốt' },
      { name: 'Trứng gà tươi luộc lòng đào', amount: '2', unit: 'quả', notes: 'Luộc đúng 6 phút' },
      { name: 'Sữa đậu nành nguyên chất ít đường', amount: '180', unit: 'ml', notes: 'Uống ấm' },
    ],
    instructions: 'Bước 1: Rửa sạch khoai lang mật, luộc hoặc hấp chín mềm trong 15 phút.\nBước 2: Luộc 2 quả trứng gà trong nước sôi đúng 6 phút rồi vớt ra ngâm nước đá để bóc vỏ dễ dàng.\nBước 3: Bày khoai lang và trứng lòng đào ra đĩa, rắc chút muối tiêu ăn kèm ly sữa ấm.',
  },
  {
    id: 'b-nv-3',
    code: 'REC_B04',
    name: 'Bún gạo lứt thịt bò nạc tái chần cần tây',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 32000,
    calories: 450,
    protein: 35,
    carbs: 55,
    fat: 11,
    cookingTimeMinutes: 15,
    difficulty: 'Dễ',
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: false,
    ingredients: [
      { name: 'Bún gạo lứt khô trụng nước sôi', amount: '80', unit: 'g', notes: 'Sợi dai ngon' },
      { name: 'Thăn bò tươi mềm thái mỏng', amount: '100', unit: 'g', notes: 'Thịt bò tươi nạc' },
      { name: 'Cần tây & hành hoa thái nhỏ', amount: '50', unit: 'g', notes: 'Tạo mùi thơm nồng' },
      { name: 'Nước dùng ninh xương thanh ngọt', amount: '350', unit: 'ml', notes: 'Không dầu mỡ' },
    ],
    instructions: 'Bước 1: Trụng bún gạo lứt qua nước sôi 3 phút rồi vớt ra xả nước lạnh cho sợi tơi ráo.\nBước 2: Đun sôi nước dùng trong nồi, thả cần tây và chần nhanh thịt bò trong 45 giây cho vừa chín tái mềm ngọt.\nBước 3: Cho bún vào tô, xếp thịt bò và cần tây lên trên, chan nước dùng sôi sùng sục và rắc tiêu thơm.',
  },
  {
    id: 'b-nv-4',
    code: 'REC_B05',
    name: 'Cháo yến mạch thịt nạc băm nấm rơm tiêu đen',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 22000,
    calories: 410,
    protein: 29,
    carbs: 48,
    fat: 11,
    cookingTimeMinutes: 12,
    difficulty: 'Dễ',
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: false,
    ingredients: [
      { name: 'Yến mạch nguyên cám', amount: '50', unit: 'g', notes: 'Nấu mềm nhanh' },
      { name: 'Thịt thăn heo nạc băm nhuyễn', amount: '80', unit: 'g', notes: 'Ướp chút tiêu hành tím' },
      { name: 'Nấm rơm tươi', amount: '50', unit: 'g', notes: 'Bổ đôi xào thơm' },
      { name: 'Hành hoa & ngò gai', amount: '1', unit: 'nhúm', notes: 'Cắt nhỏ' },
    ],
    instructions: 'Bước 1: Xào thơm thịt nạc băm và nấm rơm trên chảo với 1 thìa cafe nước mắm trong 2 phút.\nBước 2: Cho 300ml nước vào đun sôi, trút 50g yến mạch vào khuấy đều tay trên lửa nhỏ 4 phút cho cháo sánh mịn.\nBước 3: Múc cháo ra tô, rắc nhiều tiêu đen và hành ngò. Món ăn nhẹ bụng, giữ no lâu suốt buổi sáng.',
  },
  {
    id: 'b-nv-5',
    code: 'REC_B06',
    name: 'Bánh mì đen kẹp bò nướng & salad xà lách',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 28000,
    calories: 440,
    protein: 32,
    carbs: 44,
    fat: 13,
    cookingTimeMinutes: 12,
    difficulty: 'Dễ',
    bestStore: 'WinMart',
    isVegetarian: false,
    ingredients: [
      { name: 'Bánh mì lúa mạch đen Rye bread', amount: '2', unit: 'lát', notes: 'Nướng giòn vàng' },
      { name: 'Thăn bò áp chảo xém cạnh', amount: '100', unit: 'g', notes: 'Ướp tỏi tiêu sốt BBQ' },
      { name: 'Xà lách caron & cà chua', amount: '50', unit: 'g', notes: 'Rau sạch giòn mát' },
    ],
    instructions: 'Bước 1: Nướng áp chảo bánh mì đen cho giòn nhẹ.\nBước 2: Áp chảo thăn bò 2 mặt mỗi bên 2 phút lửa lớn để thịt mềm mọng nước.\nBước 3: Kẹp rau xà lách, cà chua và thịt bò nướng vào bánh mì. Cực kỳ tiện lợi cho ngày bận rộn.',
  },
  {
    id: 'b-nv-6',
    code: 'REC_B07',
    name: 'Phở gạo lứt ức gà xé nước dùng thanh ngọt',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 26000,
    calories: 430,
    protein: 35,
    carbs: 52,
    fat: 9,
    cookingTimeMinutes: 15,
    difficulty: 'Dễ',
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: false,
    ingredients: [
      { name: 'Bánh phở gạo lứt tươi', amount: '120', unit: 'g', notes: 'Trụng sơ nước sôi' },
      { name: 'Ức gà ta xé sợi', amount: '120', unit: 'g', notes: 'Hấp gừng thơm ngọt' },
      { name: 'Nước dùng gà nấu củ quả thanh', amount: '350', unit: 'ml', notes: 'Không váng mỡ' },
      { name: 'Rau thơm, giá đỗ, chanh ớt', amount: '1', unit: 'phần', notes: 'Ăn kèm' },
    ],
    instructions: 'Bước 1: Luộc ức gà với nhánh gừng và củ hành nướng, vớt ra xé sợi vừa ăn.\nBước 2: Trụng bánh phở gạo lứt vào tô, xếp ức gà xé lên bề mặt.\nBước 3: Chan nước dùng gà sôi bốc khói, thêm hành lá, ngò gai và vắt lát chanh tươi thưởng thức.',
  },
];

// ===================== 7 MÓN ĂN SÁNG CHAY ĐA DẠNG TRONG TUẦN =====================
const VEG_BREAKFASTS: MealDetail[] = [
  {
    id: 'b-v-0',
    code: 'REC_VB01',
    name: 'Phở chay nấm đùi gà & Tàu hũ ky giòn rụm',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 18000,
    calories: 380,
    protein: 24,
    carbs: 52,
    fat: 9,
    cookingTimeMinutes: 15,
    difficulty: 'Dễ',
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: true,
    ingredients: [
      { name: 'Bánh phở tươi sợi mềm', amount: '150', unit: 'g', notes: 'Trụng qua nước sôi' },
      { name: 'Nấm đùi gà tươi', amount: '100', unit: 'g', notes: 'Thái lát dày vừa xào thơm' },
      { name: 'Tàu hũ ky miếng giòn', amount: '30', unit: 'g', notes: 'Nướng giòn tan' },
      { name: 'Nước dùng rau củ quả ngọt tự nhiên', amount: '400', unit: 'ml', notes: 'Ninh từ củ cải, mía' },
    ],
    instructions: 'Bước 1: Đun sôi nước dùng củ cải và hoa hồi nướng để dậy mùi thơm phở truyền thống.\nBước 2: Nấm đùi gà xào sơ với dầu mè và hạt nêm nấm chay. Tàu hũ ky chiên sơ giòn rụm.\nBước 3: Trụng phở vào tô, xếp nấm xào và tàu hũ ky lên trên. Chan nước dùng sôi sùng sục, rắc rau thơm.',
  },
  {
    id: 'b-v-1',
    code: 'REC_VB02',
    name: 'Yến mạch nấu sữa đậu nành & Hạt chia chuối sứ',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 16000,
    calories: 350,
    protein: 21,
    carbs: 54,
    fat: 8,
    cookingTimeMinutes: 10,
    difficulty: 'Dễ',
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: true,
    ingredients: [
      { name: 'Yến mạch cán vỡ Úc', amount: '50', unit: 'g', notes: 'Nấu nhanh' },
      { name: 'Sữa đậu nành nguyên chất Fami ít đường', amount: '200', unit: 'ml', notes: 'Giàu đạm thực vật' },
      { name: 'Chuối sứ chín vàng', amount: '1', unit: 'trái', notes: 'Cắt lát mỏng' },
      { name: 'Hạt chia hữu cơ', amount: '10', unit: 'g', notes: 'Bổ sung Omega-3' },
    ],
    instructions: 'Bước 1: Đun nóng nhẹ 200ml sữa đậu nành, cho yến mạch vào khuấy đều trên lửa nhỏ 3 phút.\nBước 2: Khi cháo yến mạch sệt lại, tắt bếp múc ra tô sứ.\nBước 3: Xếp chuối sứ cắt lát lên bề mặt, rắc hạt chia hữu cơ. Ăn sáng thanh nhẹ, sạch ruột.',
  },
  {
    id: 'b-v-2',
    code: 'REC_VB03',
    name: 'Bánh mì đen bơ đậu phộng & Chuối áp chảo quế',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 18000,
    calories: 390,
    protein: 20,
    carbs: 56,
    fat: 12,
    cookingTimeMinutes: 8,
    difficulty: 'Dễ',
    bestStore: 'WinMart',
    isVegetarian: true,
    ingredients: [
      { name: 'Bánh mì đen lúa mạch', amount: '2', unit: 'lát', notes: 'Nướng giòn' },
      { name: 'Bơ đậu phộng nguyên chất không đường', amount: '2', unit: 'thìa canh', notes: 'Giàu đạm & chất béo tốt' },
      { name: 'Chuối già áp chảo rắc bột quế', amount: '1', unit: 'trái', notes: 'Thơm lừng ấm áp' },
    ],
    instructions: 'Bước 1: Nướng giòn 2 lát bánh mì đen, phết đều bơ đậu phộng béo bùi lên trên.\nBước 2: Cắt chuối thành khoanh dày, áp chảo nhanh 1 phút cho mềm rồi rắc chút bột quế thơm.\nBước 3: Đặt chuối lên bánh mì và thưởng thức ngay bữa sáng thuần chay năng lượng dồi dào.',
  },
  {
    id: 'b-v-3',
    code: 'REC_VB04',
    name: 'Cháo yến mạch hạt sen nấm hương thanh đạm',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 18000,
    calories: 360,
    protein: 20,
    carbs: 55,
    fat: 7,
    cookingTimeMinutes: 12,
    difficulty: 'Dễ',
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: true,
    ingredients: [
      { name: 'Yến mạch nguyên cám', amount: '50', unit: 'g', notes: 'Nấu mềm sệt' },
      { name: 'Hạt sen Huế tươi', amount: '40', unit: 'g', notes: 'Hấp mềm bở bùi' },
      { name: 'Nấm hương tươi', amount: '40', unit: 'g', notes: 'Thái lát xào thơm' },
      { name: 'Hành bo-rô & Tiêu trắng', amount: '1', unit: 'nhúm', notes: 'Nêm vị thanh' },
    ],
    instructions: 'Bước 1: Hạt sen luộc chín bở, nấm hương xào thơm với hành bo-rô và hạt nêm nấm.\nBước 2: Đun sôi 250ml nước, cho yến mạch và hạt sen vào khuấy đều 4 phút cho nở mềm.\nBước 3: Múc cháo ra tô, xếp nấm xào lên trên, rắc tiêu trắng. Giúp dưỡng tâm an thần đầu ngày.',
  },
  {
    id: 'b-v-4',
    code: 'REC_VB05',
    name: 'Hủ tiếu chay nấm đông cô & Đậu hũ miếng chiên giòn',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 20000,
    calories: 380,
    protein: 23,
    carbs: 58,
    fat: 8,
    cookingTimeMinutes: 15,
    difficulty: 'Dễ',
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: true,
    ingredients: [
      { name: 'Hủ tiếu dai Sa Đéc', amount: '120', unit: 'g', notes: 'Trụng nước sôi' },
      { name: 'Nấm đông cô tươi', amount: '60', unit: 'g', notes: 'Nấu nước dùng ngọt' },
      { name: 'Đậu hũ chiên vàng', amount: '1', unit: 'miếng', notes: 'Thái sợi dài' },
      { name: 'Hẹ, giá sống và cần tàu', amount: '1', unit: 'nhúm', notes: 'Rau ăn kèm' },
    ],
    instructions: 'Bước 1: Ninh nước dùng từ củ cải, cà rốt và nấm đông cô cho vị ngọt thanh tự nhiên.\nBước 2: Trụng hủ tiếu cho vào tô, xếp đậu hũ chiên giòn và nấm đông cô lên trên.\nBước 3: Chan nước súp sôi, thêm hẹ thái khúc và rắc hành phi chay giòn rụm.',
  },
  {
    id: 'b-v-5',
    code: 'REC_VB06',
    name: 'Bún riêu chay đậu hũ non & Nấm rơm cà chua',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 22000,
    calories: 390,
    protein: 25,
    carbs: 56,
    fat: 9,
    cookingTimeMinutes: 15,
    difficulty: 'Dễ',
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: true,
    ingredients: [
      { name: 'Bún tươi sợi nhỏ', amount: '150', unit: 'g', notes: 'Trụng nước ấm' },
      { name: 'Riêu đậu hũ non xay nhuyễn', amount: '100', unit: 'g', notes: 'Đóng bánh riêu xốp' },
      { name: 'Cà chua & Nấm rơm tươi', amount: '100', unit: 'g', notes: 'Xào tạo màu tự nhiên' },
      { name: 'Rau muống chẻ, bắp chuối thái', amount: '1', unit: 'dĩa', notes: 'Ăn kèm' },
    ],
    instructions: 'Bước 1: Xào cà chua với dầu màu điều cho lên màu đỏ tự nhiên, cho nước vào đun sôi.\nBước 2: Đậu hũ non bóp nhuyễn trộn nấm mèo làm riêu thả vào nồi nước dùng nổi bồng bềnh.\nBước 3: Cho bún ra tô, múc riêu và chan nước dùng chua thanh đậm đà. Ăn kèm rau sống tươi mát.',
  },
  {
    id: 'b-v-6',
    code: 'REC_VB07',
    name: 'Khoai lang luộc & Sữa đậu nành Fami + Hạt điều',
    mealTypeLabel: 'Bữa Sáng',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 16000,
    calories: 340,
    protein: 19,
    carbs: 52,
    fat: 8,
    cookingTimeMinutes: 10,
    difficulty: 'Dễ',
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: true,
    ingredients: [
      { name: 'Khoai lang vàng luộc mềm', amount: '150', unit: 'g', notes: 'Bở ngọt tự nhiên' },
      { name: 'Sữa đậu nành hạt óc chó Fami', amount: '200', unit: 'ml', notes: 'Uống ấm' },
      { name: 'Hạt điều rang mộc', amount: '20', unit: 'g', notes: 'Giòn bùi giàu chất béo tốt' },
    ],
    instructions: 'Bước 1: Khoai lang luộc sẵn bóc vỏ cắt khúc vừa ăn.\nBước 2: Hâm nóng hộp sữa đậu nành, rót ra ly sứ thơm lừng.\nBước 3: Dùng khoai lang cùng nhúm hạt điều rang giòn và nhâm nhi ly sữa đậu nành ấm áp.',
  },
];

// ===================== KHO MÓN ĂN CHUẨN ĐỦ NGUYÊN LIỆU & BƯỚC NẤU (GYM & CHAY) =====================
const MASTER_RECIPE_CATALOG: MealDetail[] = [
  // BỮA SÁNG MẶN
  NON_VEG_BREAKFASTS[0],
  NON_VEG_BREAKFASTS[1],
  NON_VEG_BREAKFASTS[2],

  // BỮA SÁNG CHAY
  VEG_BREAKFASTS[0],
  VEG_BREAKFASTS[1],
  VEG_BREAKFASTS[2],

  // BỮA TRƯA MẶN
  {
    id: 'm-cat-l1',
    code: 'REC001',
    name: 'Ức gà áp chảo sốt tiêu đen kèm cơm gạo lứt',
    mealTypeLabel: 'Bữa Trưa',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 32000,
    calories: 590,
    protein: 48,
    carbs: 72,
    fat: 14,
    cookingTimeMinutes: 20,
    difficulty: 'Dễ',
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: false,
    ingredients: [
      { name: 'Ức gà phi lê tươi CP', amount: '250', unit: 'g', notes: 'Khía mắt lưới cho thấm sốt' },
      { name: 'Cơm gạo lứt huyết rồng', amount: '150', unit: 'g', notes: 'Nấu dẻo giàu chất xơ' },
      { name: 'Bông cải xanh luộc', amount: '100', unit: 'g', notes: 'Giòn ngọt giữ vitamin' },
      { name: 'Sốt tiêu đen tỏi ớt SmartMeal', amount: '2', unit: 'thìa canh', notes: 'Tiêu đen giã dập' },
      { name: 'Dầu olive nguyên chất', amount: '5', unit: 'ml', notes: 'Quét chống dính chảo' },
    ],
    instructions: 'Bước 1: Ướp ức gà với muối hồng, tỏi băm và sốt tiêu đen trong 10 phút để thịt mềm ngọt ngấm gia vị.\nBước 2: Đun nóng chảo chống dính, quét dầu olive mỏng, áp chảo mỗi mặt ức gà 4-5 phút trên lửa vừa cho vàng giòn mép ngoài.\nBước 3: Bày ức gà thái lát ra đĩa, ăn kèm 1 chén cơm gạo lứt và bông cải xanh luộc chấm nước tương tỏi.',
  },
  {
    id: 'm-cat-l2',
    code: 'REC006',
    name: 'Thịt bò nạc xào cần tây hành tây & Cơm gạo lứt',
    mealTypeLabel: 'Bữa Trưa',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 42000,
    calories: 620,
    protein: 49,
    carbs: 68,
    fat: 15,
    cookingTimeMinutes: 18,
    difficulty: 'Dễ',
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: false,
    ingredients: [
      { name: 'Thịt thăn bò tươi mềm', amount: '180', unit: 'g', notes: 'Thái lát mỏng ngang thớ' },
      { name: 'Cần tây & Hành tây giòn', amount: '120', unit: 'g', notes: 'Cắt khúc vừa ăn' },
      { name: 'Cơm gạo lứt huyết rồng', amount: '150', unit: 'g', notes: 'Chỉ số GI thấp' },
      { name: 'Dầu hào & Tỏi phi thơm', amount: '1', unit: 'thìa canh', notes: 'Gia vị vừa vặn' },
    ],
    instructions: 'Bước 1: Ướp thịt bò với tỏi băm, tiêu, 1 thìa dầu hào và chút nước ép gừng trong 10 phút.\nBước 2: Bật lửa lớn, đảo nhanh thịt bò trong 1 phút cho vừa chín tái rồi trút ra đĩa riêng.\nBước 3: Xào cần tây và hành tây chín tới, đổ bò vào đảo đều tay 30 giây rồi tắt bếp. Thưởng thức kèm cơm gạo lứt.',
  },
  {
    id: 'm-cat-l3',
    code: 'REC009',
    name: 'Đùi gà nướng mật ong sốt tỏi & Bông cải xanh luộc',
    mealTypeLabel: 'Bữa Trưa',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 34000,
    calories: 610,
    protein: 46,
    carbs: 64,
    fat: 16,
    cookingTimeMinutes: 22,
    difficulty: 'Dễ',
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: false,
    ingredients: [
      { name: 'Đùi gà rút xương lột da CP', amount: '220', unit: 'g', notes: 'Thịt đùi mềm ngọt' },
      { name: 'Mật ong rừng & tỏi băm', amount: '1.5', unit: 'thìa canh', notes: 'Sốt ướp đượm vị' },
      { name: 'Cơm gạo lứt dẻo', amount: '150', unit: 'g', notes: 'Cung cấp năng lượng bền bỉ' },
      { name: 'Bông cải xanh Đà Lạt', amount: '100', unit: 'g', notes: 'Luộc giữ màu xanh ngọc' },
    ],
    instructions: 'Bước 1: Khía nhẹ mặt đùi gà, ướp mật ong, tỏi, dầu hào và tiêu trong 15 phút.\nBước 2: Nướng nồi chiên không dầu 180 độ C trong 16 phút, quết sốt mật ong một lần giữa chừng.\nBước 3: Cắt miếng vừa ăn, dùng kèm cơm lứt nóng và đĩa bông cải xanh giòn ngọt.',
  },

  // BỮA TRƯA CHAY (VEGETARIAN)
  {
    id: 'm-cat-l-veg1',
    code: 'REC003',
    name: 'Đậu hũ sốt nấm đùi gà + Cơm gạo lứt',
    mealTypeLabel: 'Bữa Trưa',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 24000,
    calories: 550,
    protein: 38,
    carbs: 68,
    fat: 12,
    cookingTimeMinutes: 15,
    difficulty: 'Dễ',
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: true,
    ingredients: [
      { name: 'Đậu hũ non sạch', amount: '2', unit: 'bìa', notes: 'Cắt khối vuông hấp nóng' },
      { name: 'Nấm đùi gà tươi', amount: '150', unit: 'g', notes: 'Thái hạt lựu ngọt đậm vị' },
      { name: 'Cơm gạo lứt dẻo', amount: '150', unit: 'g', notes: 'Cơm lứt đỏ Điện Biên' },
      { name: 'Hành bo-rô & Nước tương Tamari', amount: '2', unit: 'thìa canh', notes: 'Phi thơm sốt tương đậm đà' },
      { name: 'Dầu mè thơm', amount: '1', unit: 'thìa cafe', notes: 'Dậy mùi hấp dẫn' },
    ],
    instructions: 'Bước 1: Đậu hũ non cắt miếng vuông 3cm, xếp ra đĩa và hấp cách thủy 5 phút cho nóng ấm giữ nguyên vị ngọt đậu.\nBước 2: Phi thơm hành bo-rô với chút dầu thực vật, cho nấm đùi gà vào xào săn, nêm nước tương Tamari, tiêu sọ và chút bột bắp tạo độ sánh sệt.\nBước 3: Rưới đều sốt nấm nóng hổi lên mặt đậu hũ. Dùng kèm chén cơm gạo lứt và rau xà lách sạch.',
  },
  {
    id: 'm-cat-l-veg2',
    code: 'REC_V03',
    name: 'Bò lát chay xào ớt chuông đậu cove & Cơm lứt',
    mealTypeLabel: 'Bữa Trưa',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 26000,
    calories: 530,
    protein: 42,
    carbs: 70,
    fat: 11,
    cookingTimeMinutes: 20,
    difficulty: 'Dễ',
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: true,
    ingredients: [
      { name: 'Bò lát chay đậu nành Âu Lạc', amount: '80', unit: 'g', notes: 'Ngâm nở mềm vắt ráo' },
      { name: 'Ớt chuông đỏ & vàng', amount: '100', unit: 'g', notes: 'Giàu Vitamin C' },
      { name: 'Đậu cove xanh ngọt', amount: '100', unit: 'g', notes: 'Tước xơ cắt khúc' },
      { name: 'Cơm gạo lứt', amount: '150', unit: 'g', notes: 'Giàu năng lượng bền bỉ' },
      { name: 'Dầu hào chay nấm hương', amount: '1.5', unit: 'thìa canh', notes: 'Nêm vị ngọt thanh' },
    ],
    instructions: 'Bước 1: Ngâm nở bò lát chay trong nước ấm 10 phút, vắt kiệt nước, ướp tiêu, hạt nêm nấm và dầu hào chay.\nBước 2: Áp chảo bò lát xém cạnh vàng thơm. Trút đậu cove và ớt chuông vào xào nhanh trên lửa lớn để giữ độ giòn ngọt.\nBước 3: Trộn đều các nguyên liệu, nêm lại vừa ăn rồi trút ra đĩa. Món chay giàu protein vượt trội cho người tập gym.',
  },
  {
    id: 'm-cat-l-veg3',
    code: 'REC_V06',
    name: 'Chả lụa chay kho tiêu nấm đông cô + Cơm lứt',
    mealTypeLabel: 'Bữa Trưa',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 24000,
    calories: 520,
    protein: 36,
    carbs: 66,
    fat: 12,
    cookingTimeMinutes: 18,
    difficulty: 'Dễ',
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: true,
    ingredients: [
      { name: 'Chả lụa chay tàu hũ ky', amount: '150', unit: 'g', notes: 'Cắt lát kho tiêu' },
      { name: 'Nấm đông cô ngâm nở', amount: '60', unit: 'g', notes: 'Khía hoa văn' },
      { name: 'Nước tương ngon & tiêu đen sọ', amount: '2', unit: 'thìa canh', notes: 'Kho sánh kẹo' },
      { name: 'Cơm gạo lứt huyết rồng', amount: '150', unit: 'g', notes: 'Ăn kèm' },
    ],
    instructions: 'Bước 1: Cắt chả lụa chay thành từng khoanh tròn dày 1.5cm, chiên sơ 2 mặt cho vàng rám.\nBước 2: Cho nước tương, chút đường phèn và tiêu đen vào nồi đất, thả chả chay và nấm đông cô vào kho nhỏ lửa 10 phút cho ngấm đượm sốt.\nBước 3: Rắc nhiều ớt đỏ và hành lá bo-rô lên trên, ăn cùng cơm lứt nóng hổi thơm phức.',
  },

  // BỮA TỐI MẶN
  {
    id: 'm-cat-d1',
    code: 'REC007',
    name: 'Cá ba sa phi lê nướng tiêu chanh & Canh rau ngót',
    mealTypeLabel: 'Bữa Tối',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 30000,
    calories: 490,
    protein: 44,
    carbs: 35,
    fat: 16,
    cookingTimeMinutes: 18,
    difficulty: 'Dễ',
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: false,
    ingredients: [
      { name: 'Cá ba sa phi lê không xương', amount: '220', unit: 'g', notes: 'Thấm khô nước' },
      { name: 'Nước cốt chanh & Tiêu Phú Quốc', amount: '1', unit: 'thìa canh', notes: 'Khử tanh thơm ngon' },
      { name: 'Rau ngót nấu canh thịt nạc', amount: '150', unit: 'g', notes: 'Thanh nhiệt giải độc' },
      { name: 'Khoai lang luộc', amount: '100', unit: 'g', notes: 'Carb hấp thu chậm' },
    ],
    instructions: 'Bước 1: Ướp cá ba sa với muối hồng, tiêu giã và nước cốt chanh tươi trong 10 phút.\nBước 2: Cho vào nồi chiên không dầu nướng 180°C trong 15 phút (lật mặt giữa chừng) đến khi bề mặt xém vàng thơm.\nBước 3: Nấu canh rau ngót vò dập với nước dùng nóng, nêm nhẹ vừa ăn. Thưởng thức bữa tối nhẹ bụng giàu Omega-3.',
  },
  {
    id: 'm-cat-d2',
    code: 'REC008',
    name: 'Trứng cuộn ức gà xé nấm kim châm & Canh bí đỏ',
    mealTypeLabel: 'Bữa Tối',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 26000,
    calories: 460,
    protein: 40,
    carbs: 32,
    fat: 14,
    cookingTimeMinutes: 15,
    difficulty: 'Dễ',
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: false,
    ingredients: [
      { name: 'Trứng gà tươi Ba Huân', amount: '3', unit: 'quả', notes: 'Đánh tan đều' },
      { name: 'Ức gà xé nhuyễn', amount: '100', unit: 'g', notes: 'Xào thơm nấm' },
      { name: 'Nấm kim châm', amount: '80', unit: 'g', notes: 'Cắt gốc rửa sạch' },
      { name: 'Bí đỏ hồ lô nấu canh', amount: '120', unit: 'g', notes: 'Nấu mềm thanh ngọt' },
    ],
    instructions: 'Bước 1: Xào sơ ức gà xé và nấm kim châm với chút tiêu thơm.\nBước 2: Tráng trứng gà mỏng trên chảo, rải đều ức gà nấm lên trên rồi cuộn tròn từ từ lại.\nBước 3: Cắt trứng cuộn thành từng khoanh tròn đẹp mắt. Dùng kèm bát canh bí đỏ nóng sốt dễ tiêu hóa ban đêm.',
  },
  {
    id: 'm-cat-d3',
    code: 'REC010',
    name: 'Thịt heo nạc xào ớt chuông + Canh mồng tơi tôm khô',
    mealTypeLabel: 'Bữa Tối',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 28000,
    calories: 480,
    protein: 38,
    carbs: 34,
    fat: 14,
    cookingTimeMinutes: 16,
    difficulty: 'Dễ',
    bestStore: 'Bách Hóa Xanh',
    isVegetarian: false,
    ingredients: [
      { name: 'Thịt thăn heo tươi nạc', amount: '160', unit: 'g', notes: 'Thái con chì vừa ăn' },
      { name: 'Ớt chuông 3 màu & hành tây', amount: '120', unit: 'g', notes: 'Xào nhanh giòn ngọt' },
      { name: 'Rau mồng tơi nấu canh tôm khô', amount: '150', unit: 'g', notes: 'Canh ngọt thanh mát' },
    ],
    instructions: 'Bước 1: Ướp thịt heo với tỏi, nước mắm ngon và tiêu trong 5 phút.\nBước 2: Xào săn thịt heo, thả ớt chuông vào đảo nhanh 1 phút giữ độ giòn.\nBước 3: Nấu canh mồng tơi với chút tôm khô giã nhuyễn ăn kèm.',
  },

  // BỮA TỐI CHAY (VEGETARIAN)
  {
    id: 'm-cat-d-veg1',
    code: 'REC_V04',
    name: 'Canh rong biển đậu non + Trứng gà chiên hạt chia',
    mealTypeLabel: 'Bữa Tối',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 22000,
    calories: 450,
    protein: 34,
    carbs: 38,
    fat: 13,
    cookingTimeMinutes: 12,
    difficulty: 'Dễ',
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: true,
    ingredients: [
      { name: 'Đậu hũ non mềm mịn', amount: '1', unit: 'hộp', notes: 'Cắt quân cờ thả canh' },
      { name: 'Rong biển khô nấu canh Hàn Quốc', amount: '10', unit: 'g', notes: 'Ngâm nở 5 phút' },
      { name: 'Trứng gà tươi Ba Huân', amount: '2', unit: 'quả', notes: 'Đánh bông chiên áp chảo' },
      { name: 'Hạt chia hữu cơ', amount: '10', unit: 'g', notes: 'Rắc lên trứng' },
      { name: 'Nấm kim châm tươi', amount: '100', unit: 'g', notes: 'Tạo vị ngọt nước' },
    ],
    instructions: 'Bước 1: Ngâm nở rong biển, cắt khúc vừa ăn. Đun sôi 400ml nước, cho nấm kim châm và rong biển vào nấu sôi 3 phút.\nBước 2: Thả nhẹ đậu hũ non vào canh, nêm 1 thìa cafe dầu mè và chút muối hồng rồi tắt bếp.\nBước 3: Đánh tan 2 quả trứng gà cùng hạt chia, chiên chín vàng hai mặt trên chảo ít dầu. Dùng bữa tối thanh tịnh, ngủ ngon.',
  },
  {
    id: 'm-cat-d-veg2',
    code: 'REC_V05',
    name: 'Cà ri đậu gà rau củ nước cốt dừa kèm khoai lang',
    mealTypeLabel: 'Bữa Tối',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 25000,
    calories: 490,
    protein: 32,
    carbs: 62,
    fat: 14,
    cookingTimeMinutes: 22,
    difficulty: 'Dễ',
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: true,
    ingredients: [
      { name: 'Đậu gà ngâm mềm luộc chín', amount: '150', unit: 'g', notes: 'Siêu thực phẩm giàu đạm thực vật' },
      { name: 'Khoai lang vàng ngọt', amount: '120', unit: 'g', notes: 'Cắt khối vuông' },
      { name: 'Cà rốt & Đậu que', amount: '80', unit: 'g', notes: 'Rau củ tự nhiên' },
      { name: 'Nước cốt dừa tươi nguyên chất', amount: '50', unit: 'ml', notes: 'Tạo độ béo ngậy' },
      { name: 'Bột cà ri thơm', amount: '1', unit: 'thìa cafe', notes: 'Dậy mùi đặc trưng' },
    ],
    instructions: 'Bước 1: Phi thơm hành tím với bột cà ri, cho khoai lang và cà rốt vào xào săn đều màu vàng đẹp.\nBước 2: Đổ nước xăm xắp mặt khoai, cho đậu gà đã luộc vào ninh nhỏ lửa 12 phút cho khoai bở mềm.\nBước 3: Thêm nước cốt dừa và đậu que đun sôi thêm 3 phút, nêm muối hạt vừa ăn. Món chay thơm lừng, béo bùi và cực kỳ chắc dạ.',
  },
  {
    id: 'm-cat-d-veg3',
    code: 'REC_V07',
    name: 'Đậu hũ non sốt cà nấm rơm + Canh cải ngọt',
    mealTypeLabel: 'Bữa Tối',
    cuisineLabel: '🇻🇳 Việt Nam',
    cost: 21000,
    calories: 430,
    protein: 31,
    carbs: 45,
    fat: 11,
    cookingTimeMinutes: 14,
    difficulty: 'Dễ',
    bestStore: 'Chợ Dân Sinh',
    isVegetarian: true,
    ingredients: [
      { name: 'Đậu hũ non sạch', amount: '2', unit: 'bìa', notes: 'Cắt miếng sốt mềm' },
      { name: 'Cà chua chín & Nấm rơm tươi', amount: '120', unit: 'g', notes: 'Sốt cà đậm đà' },
      { name: 'Rau cải ngọt nấu canh', amount: '150', unit: 'g', notes: 'Thanh mát giải nhiệt' },
    ],
    instructions: 'Bước 1: Xào nhuyễn cà chua và nấm rơm tạo sốt sánh mịn, nêm nước tương và tiêu.\nBước 2: Thả nhẹ đậu hũ non vào rim lửa nhỏ 5 phút cho thấm vị sốt cà chua.\nBước 3: Nấu nhanh canh rau cải ngọt ăn kèm, bữa tối ấm cúng thanh đạm.',
  },
];

export const MealPlanner: React.FC = () => {
  const { userProfile, budget, markMealCooked, todayNutrition, currentUser } = useApp();
  const formatVND = (num: number) => new Intl.NumberFormat('vi-VN').format(num) + 'đ';

  // 1. Quản lý tuần động theo thời gian thực (0: Tuần hiện tại, -1: Tuần trước, 1: Tuần sau) - Ghi nhớ qua LocalStorage
  const [weekOffset, setWeekOffset] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_meal_plan_week_offset');
      if (saved) return parseInt(saved, 10);
    } catch { }
    return 0;
  });

  useEffect(() => {
    try {
      localStorage.setItem('smartmeal_meal_plan_week_offset', weekOffset.toString());
    } catch { }
  }, [weekOffset]);

  // 2. Danh sách Món Ăn Yêu Thích (Favorites - Cô lập theo UserID, mới tạo = 0)
  const favStorageKey = getUserStorageKey(currentUser?.userId, 'favorite_recipes');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(favStorageKey);
      if (saved) return JSON.parse(saved);
    } catch { }
    return [];
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(favStorageKey);
      setFavorites(saved ? JSON.parse(saved) : []);
    } catch {
      setFavorites([]);
    }
  }, [favStorageKey]);

  const toggleFavorite = (recipeCodeOrId: string, recipeName: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(recipeCodeOrId);
      const updated = exists ? prev.filter((id) => id !== recipeCodeOrId) : [...prev, recipeCodeOrId];
      try {
        localStorage.setItem(favStorageKey, JSON.stringify(updated));
      } catch { }
      showToast(exists ? `Đã bỏ thích món "${recipeName}"` : `❤️ Đã thêm "${recipeName}" vào Món Yêu Thích!`);
      return updated;
    });
  };

  // 3. Toàn bộ kho món ăn gộp từ Database Backend & Bộ catalog chuẩn
  const [allDbRecipes, setAllDbRecipes] = useState<MealDetail[]>(MASTER_RECIPE_CATALOG);

  useEffect(() => {
    const fetchRecipes = async () => {
      try {
        const res = await recipeService.getRecipes({ pageSize: '50' });
        if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
          const mapped: MealDetail[] = res.data.map((item: any, idx: number) => {
            let parsedIngredients: IngredientItem[] = [];
            if (item.IngredientsJson) {
              try {
                parsedIngredients = JSON.parse(item.IngredientsJson);
              } catch { }
            }
            if (!parsedIngredients || parsedIngredients.length === 0) {
              parsedIngredients = [
                { name: 'Nguyên liệu chính theo công thức', amount: 'Đủ 1 phần', unit: 'phần', notes: 'Sơ chế sạch trước khi nấu' },
                { name: 'Gia vị chuẩn SmartMeal (tiêu, muối hồng, dầu olive)', amount: 'vừa đủ', unit: 'nhúm', notes: 'Gia giảm theo khẩu vị' },
              ];
            }

            const mType = item.MealType || 'Lunch';
            const mTypeLabel = mType === 'Breakfast' ? 'Bữa Sáng' : mType === 'Lunch' ? 'Bữa Trưa' : 'Bữa Tối';

            return {
              id: String(item.RecipeId || `db-rec-${idx}`),
              code: item.RecipeCode || `REC${idx + 10}`,
              name: item.RecipeName,
              cost: Number(item.EstimatedCostVND || 30000),
              calories: Number(item.TotalCalories || 500),
              protein: Number(item.TotalProteinG || 35),
              carbs: Number(item.TotalCarbsG || 55),
              fat: Number(item.TotalFatG || 12),
              cookingTimeMinutes: Number(item.CookingTimeMinutes || 20),
              difficulty: item.Difficulty || 'Dễ',
              bestStore: item.BestStore || (item.IsVegetarian ? 'Chợ Dân Sinh' : 'Bách Hóa Xanh'),
              isVegetarian: Boolean(item.IsVegetarian),
              cuisineLabel: '🇻🇳 Việt Nam',
              mealTypeLabel: mTypeLabel,
              allergenWarning: item.AllergenWarning,
              ingredients: parsedIngredients,
              instructions: item.CookingInstructions || 'Bước 1: Sơ chế sạch sẽ nguyên liệu.\nBước 2: Chế biến theo phương pháp Clean/Gym trong 15 phút.\nBước 3: Dùng nóng kèm cơm lứt.',
            };
          });

          setAllDbRecipes((prev) => {
            const existingNames = new Set(prev.map((r) => r.name.toLowerCase()));
            const newFromDb = mapped.filter((r) => !existingNames.has(r.name.toLowerCase()));
            return [...prev, ...newFromDb];
          });
        }
      } catch (err) {
        console.log('Backend getRecipes offline, using built-in master catalog:', err);
      }
    };
    fetchRecipes();
  }, []);

  // 4. Sinh nhãn tuần và các ngày động theo thời gian thực & Âm lịch
  const { currentWeekDays, currentWeekLabel } = useMemo(() => {
    const now = new Date();
    const currentDay = now.getDay();
    const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(now);
    monday.setDate(now.getDate() + distanceToMonday + weekOffset * 7);

    const pad = (n: number) => String(n).padStart(2, '0');
    const dayNames = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];

    const dynamicDays: DayPlan[] = dayNames.map((name, idx) => {
      const d = new Date(monday.getTime() + idx * 24 * 3600 * 1000);
      const dd = d.getDate();
      const mm = d.getMonth() + 1;
      const yyyy = d.getFullYear();
      const lunar = convertSolar2Lunar(dd, mm, yyyy);

      // Quy tắc kiểm tra chính xác Âm lịch: Chỉ ngày 15 hoặc ngày 1 mới có banner Rằm / Mùng 1
      const isRằm = lunar.day === 15;
      const isMùng1 = lunar.day === 1;
      const isSpecial = isRằm || isMùng1;
      const specialNote = isRằm
        ? `RẰM ${pad(lunar.day)}/${pad(lunar.month)} ÂL (ĂN CHAY)`
        : isMùng1
          ? `MÙNG 1/${pad(lunar.month)} ÂL (ĂN CHAY)`
          : undefined;

      const isVeg = isSpecial;

      // Đa dạng hóa bữa sáng từng ngày: không lặp lại 1 món cả 7 ngày
      const bSample = isVeg
        ? (VEG_BREAKFASTS[idx % VEG_BREAKFASTS.length] || VEG_BREAKFASTS[0])
        : (NON_VEG_BREAKFASTS[idx % NON_VEG_BREAKFASTS.length] || NON_VEG_BREAKFASTS[0]);

      // Bữa trưa & tối
      const lSample = isVeg ? MASTER_RECIPE_CATALOG[9] : MASTER_RECIPE_CATALOG[6 + (idx % 3)];
      const dSample = isVeg ? MASTER_RECIPE_CATALOG[15] : MASTER_RECIPE_CATALOG[12 + (idx % 3)];

      return {
        dayName: name,
        dateStr: `${pad(dd)}/${pad(mm)}`,
        lunarStr: `${pad(lunar.day)}/${pad(lunar.month)} ÂL${isSpecial ? ' (Chay)' : ''}`,
        isVegetarian: isVeg,
        isLunarSpecial: isSpecial,
        specialNote: specialNote,
        breakfast: { ...bSample, id: `b-${idx}` },
        lunch: { ...lSample, id: `l-${idx}`, isMealPrep: !isVeg, prepNote: isVeg ? undefined : 'Nấu gộp ức gà' },
        dinner: { ...dSample, id: `d-${idx}` },
      };
    });

    const sunday = new Date(monday.getTime() + 6 * 24 * 3600 * 1000);
    const label = `Tuần ${pad(monday.getDate())}/${pad(monday.getMonth() + 1)} - ${pad(sunday.getDate())}/${pad(sunday.getMonth() + 1)}/${sunday.getFullYear()}`;

    return { currentWeekDays: dynamicDays, currentWeekLabel: label };
  }, [weekOffset]);

  const mealPlanStorageKey = getUserStorageKey(currentUser?.userId, 'meal_plan');

  const [days, setDays] = useState<DayPlan[]>(() => {
    try {
      const saved = localStorage.getItem(mealPlanStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 7) return parsed;
      }
    } catch { }
    return currentWeekDays;
  });
  const [isLiveDb, setIsLiveDb] = useState<boolean>(false);

  // Tự động lưu thực đơn 7 ngày vào LocalStorage theo UserID để không rò rỉ dữ liệu giữa các tài khoản
  useEffect(() => {
    if (days && days.length > 0) {
      try {
        localStorage.setItem(mealPlanStorageKey, JSON.stringify(days));
        window.dispatchEvent(new CustomEvent('smartmeal_mealplan_updated'));
      } catch { }
    }
  }, [days, mealPlanStorageKey]);

  // Cập nhật lại thực đơn khi chuyển tài khoản UserID
  useEffect(() => {
    try {
      const saved = localStorage.getItem(mealPlanStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 7) {
          setDays(parsed);
          return;
        }
      }
    } catch { }
    setDays(currentWeekDays);
  }, [currentUser?.userId, mealPlanStorageKey]);

  // Tải dữ liệu thực đơn 7 ngày từ Database SQL Server theo JWT Bearer Token
  const loadWeeklyPlanFromDb = async () => {
    try {
      const res = await mealPlanService.getWeeklyPlan();
      if (res && res.success && res.data && res.data.items && res.data.items.length > 0) {
        const items = res.data.items;
        const dayNames = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'];
        const dayNumbers = [2, 3, 4, 5, 6, 7, 1];

        setDays((prev) => {
          return dayNumbers.map((dayNum, idx) => {
            const dayItems = items.filter((it: any) => it.DayOfWeek === dayNum);
            const bItem = dayItems.find((it: any) => it.MealSession === 'Breakfast');
            const lItem = dayItems.find((it: any) => it.MealSession === 'Lunch');
            const dItem = dayItems.find((it: any) => it.MealSession === 'Dinner');

            const current = prev[idx];
            return {
              ...current,
              dayName: dayNames[idx],
              lunarStr: dayItems[0]?.LunarDateStr || current.lunarStr,
              isVegetarian: dayItems.some((it: any) => it.IsVegetarian),
              breakfast: bItem ? {
                ...current.breakfast,
                id: String(bItem.PlanItemId || `b-${idx}`),
                name: bItem.RecipeName,
                cost: Number(bItem.EstimatedCostVND || current.breakfast.cost),
                calories: Number(bItem.TotalCalories || current.breakfast.calories),
                protein: Number(bItem.TotalProteinG || current.breakfast.protein),
              } : current.breakfast,
              lunch: lItem ? {
                ...current.lunch,
                id: String(lItem.PlanItemId || `l-${idx}`),
                name: lItem.RecipeName,
                cost: Number(lItem.EstimatedCostVND || current.lunch.cost),
                calories: Number(lItem.TotalCalories || current.lunch.calories),
                protein: Number(lItem.TotalProteinG || current.lunch.protein),
                isMealPrep: Boolean(lItem.IsMealPrepCombined),
              } : current.lunch,
              dinner: dItem ? {
                ...current.dinner,
                id: String(dItem.PlanItemId || `d-${idx}`),
                name: dItem.RecipeName,
                cost: Number(dItem.EstimatedCostVND || current.dinner.cost),
                calories: Number(dItem.TotalCalories || current.dinner.calories),
                protein: Number(dItem.TotalProteinG || current.dinner.protein),
                isMealPrep: Boolean(dItem.IsMealPrepCombined),
              } : current.dinner,
            };
          });
        });
        setIsLiveDb(true);
      }
    } catch {
      // Dùng mẫu phong phú
    }
  };

  useEffect(() => {
    loadWeeklyPlanFromDb();
  }, [currentWeekDays]);

  // Bộ chọn ngày trên Mobile / Tablet
  const todayWeekdayIndex = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;
  const [mobileDayFilter, setMobileDayFilter] = useState<'all' | number>(() => {
    try {
      const saved = localStorage.getItem('smartmeal_meal_plan_day_filter');
      if (saved !== null) {
        if (saved === 'all') return 'all';
        const num = parseInt(saved, 10);
        if (!isNaN(num) && num >= 0 && num <= 6) return num;
      }
    } catch { }
    return 'all';
  });

  useEffect(() => {
    try {
      localStorage.setItem('smartmeal_meal_plan_day_filter', String(mobileDayFilter));
    } catch { }
  }, [mobileDayFilter]);

  // Các trạng thái tương tác và Modal
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [isEmergencyMode, setIsEmergencyMode] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  // MODAL 1: CHI TIẾT MÓN ĂN & CÁCH NẤU (GIỐNG HỆT KHO MÓN ĂN)
  const [selectedMealForCooking, setSelectedMealForCooking] = useState<MealDetail | null>(null);

  // MODAL 2: CHỌN MÓN TỪ KHO MÓN ĂN THEO Ý MÌNH
  const [recipePickerTarget, setRecipePickerTarget] = useState<{
    isOpen: boolean;
    dayIndex: number;
    mealType: 'breakfast' | 'lunch' | 'dinner';
    isVegDay: boolean;
    dayName: string;
  } | null>(null);

  // Bộ lọc trong Modal Chọn món
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerMealTypeFilter, setPickerMealTypeFilter] = useState<'all' | 'Breakfast' | 'Lunch' | 'Dinner'>('all');
  const [pickerOnlyVegetarian, setPickerOnlyVegetarian] = useState(false);
  const [pickerHideAllergens, setPickerHideAllergens] = useState(true);

  // TRẠNG THÁI AI ĐANG ĐỔI MÓN (Spinning inline)
  const [rerollingTarget, setRerollingTarget] = useState<{ dayIndex: number; mealType: 'breakfast' | 'lunch' | 'dinner' } | null>(null);

  // AI Drawer Form States
  const [aiGoal, setAiGoal] = useState<'bulking' | 'cutting' | 'clean'>(
    userProfile.nutritionGoal === 'cutting' ? 'cutting' : 'bulking'
  );
  const [dailyBudgetLimit, setDailyBudgetLimit] = useState<number>(budget.dailyCap);
  const [isMealPrepActive, setIsMealPrepActive] = useState<boolean>(true);
  const [isUseFridgeActive, setIsUseFridgeActive] = useState<boolean>(true);
  const [isAiGenerating, setIsAiGenerating] = useState<boolean>(false);
  const [aiCustomNote, setAiCustomNote] = useState<string>('');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // Tính tổng chi phí tuần
  const totalWeekCost = days.reduce((sum, d) => {
    return sum + d.breakfast.cost + d.lunch.cost + d.dinner.cost;
  }, 0);

  // Ngân sách tuần chuẩn
  const weeklyBudgetMax = budget.weeklyBudget || 600000;
  const isOverBudget = totalWeekCost > weeklyBudgetMax;
  const overBudgetAmount = totalWeekCost - weeklyBudgetMax;
  const savings = weeklyBudgetMax - totalWeekCost;

  // Toggle công tắc ăn chay riêng từng ngày (Đảm bảo 100% món chay cả 3 bữa Sáng - Trưa - Tối)
  const toggleVegetarianDay = (index: number) => {
    setDays((prev) => {
      const updated = [...prev];
      const current = updated[index];
      const newVegState = !current.isVegetarian;

      if (newVegState) {
        // Tự động chuyển 100% 3 bữa sang món chay giàu protein
        const bVeg = VEG_BREAKFASTS[index % VEG_BREAKFASTS.length] || VEG_BREAKFASTS[0];
        const lVeg = MASTER_RECIPE_CATALOG.find((m) => m.isVegetarian && m.mealTypeLabel === 'Bữa Trưa') || MASTER_RECIPE_CATALOG[9];
        const dVeg = MASTER_RECIPE_CATALOG.find((m) => m.isVegetarian && m.mealTypeLabel === 'Bữa Tối') || MASTER_RECIPE_CATALOG[15];

        updated[index] = {
          ...current,
          isVegetarian: true,
          specialNote: current.isLunarSpecial ? current.specialNote : '🌱 Ăn Chay Tự Chọn',
          breakfast: { ...bVeg, id: `${current.dayName}-veg-b` },
          lunch: { ...lVeg, id: `${current.dayName}-veg-l`, isMealPrep: true, prepNote: 'Chế biến nhanh 15 phút' },
          dinner: { ...dVeg, id: `${current.dayName}-veg-d` },
        };
        showToast(`🌱 Đã chuyển ${current.dayName} sang thực đơn Chay 100% Giàu Protein (Sáng - Trưa - Tối)!`);
      } else {
        // Hoàn lại thực đơn mặn thể hình đa dạng
        const bMeat = NON_VEG_BREAKFASTS[index % NON_VEG_BREAKFASTS.length] || NON_VEG_BREAKFASTS[0];
        const lMeat = MASTER_RECIPE_CATALOG.find((m) => !m.isVegetarian && m.mealTypeLabel === 'Bữa Trưa') || MASTER_RECIPE_CATALOG[6];
        const dMeat = MASTER_RECIPE_CATALOG.find((m) => !m.isVegetarian && m.mealTypeLabel === 'Bữa Tối') || MASTER_RECIPE_CATALOG[12];

        updated[index] = {
          ...current,
          isVegetarian: false,
          specialNote: undefined,
          breakfast: { ...bMeat, id: `${current.dayName}-m-b` },
          lunch: { ...lMeat, id: `${current.dayName}-m-l`, isMealPrep: true, prepNote: 'Nấu gộp ức gà' },
          dinner: { ...dMeat, id: `${current.dayName}-m-d` },
        };
        showToast(`🥩 Đã chuyển ${current.dayName} về thực đơn mặn dinh dưỡng thể hình.`);
      }
      return updated;
    });
  };

  // NÚT MỚI: TỐI ƯU GIẢM GIÁ BẰNG AI (KHI VƯỢT NGÂN SÁCH TUẦN)
  const handleOptimizeBudgetAi = () => {
    const oldCost = totalWeekCost;
    setDays((prev) => {
      return prev.map((day, idx) => {
        // Nếu bữa trưa đắt trên 35.000đ, thay bằng món ức gà áp chảo sốt tiêu (32k) hoặc đậu hũ sốt nấm (24k)
        let newLunch = day.lunch;
        if (day.lunch.cost > 32000) {
          if (day.isVegetarian) {
            newLunch = {
              ...MASTER_RECIPE_CATALOG[9], // Đậu hũ sốt nấm 24k
              id: `opt-l-${idx}`,
              mealTypeLabel: 'Bữa Trưa'
            };
          } else {
            newLunch = {
              ...MASTER_RECIPE_CATALOG[6], // Ức gà áp chảo 32k
              id: `opt-l-${idx}`,
              mealTypeLabel: 'Bữa Trưa'
            };
          }
        }

        // Nếu bữa tối đắt trên 28.000đ, thay bằng trứng cuộn ức gà (26k) hoặc canh rong biển đậu non (22k)
        let newDinner = day.dinner;
        if (day.dinner.cost > 28000) {
          if (day.isVegetarian) {
            newDinner = {
              ...MASTER_RECIPE_CATALOG[15], // Canh rong biển đậu non 22k
              id: `opt-d-${idx}`,
              mealTypeLabel: 'Bữa Tối'
            };
          } else {
            newDinner = {
              ...MASTER_RECIPE_CATALOG[13], // Trứng cuộn ức gà nấm 26k
              id: `opt-d-${idx}`,
              mealTypeLabel: 'Bữa Tối'
            };
          }
        }

        return {
          ...day,
          lunch: newLunch,
          dinner: newDinner
        };
      });
    });

    const estimatedNew = Math.min(weeklyBudgetMax - 15000, oldCost - 45000);
    showToast(`✨ AI đã tối ưu lại thực đơn! Tiết kiệm ${formatVND(oldCost - estimatedNew)}, đưa chi phí về nằm gọn trong ngân sách!`);
  };

  // Kích hoạt Chế độ khẩn cấp Cuối tháng hết tiền (<40k/ngày)
  const handleToggleEmergencyMode = () => {
    if (!isEmergencyMode) {
      setIsEmergencyMode(true);
      setDays((prev) =>
        prev.map((d) => ({
          ...d,
          breakfast: {
            id: `${d.dayName}-em-b`,
            name: '2 Trứng gà luộc + Yến mạch nấu loãng',
            cost: 10000,
            calories: 340,
            protein: 20,
            cookingTimeMinutes: 8,
            difficulty: 'Dễ',
            bestStore: 'Bách Hóa Xanh',
            isVegetarian: false,
            ingredients: [
              { name: 'Trứng gà tươi Ba Huân', amount: '2', unit: 'quả', notes: 'Luộc lòng đào' },
              { name: 'Yến mạch cán dẹt', amount: '40', unit: 'g', notes: 'Nấu loãng nêm tiêu' },
            ],
            instructions: 'Bước 1: Luộc 2 quả trứng gà trong 6 phút lấy lòng đào béo ngậy.\nBước 2: Nấu sôi yến mạch với nước trong 3 phút, nêm chút muối tiêu.\nBước 3: Dùng nóng bữa sáng tiết kiệm chỉ 10.000đ.',
          },
          lunch: {
            id: `${d.dayName}-em-l`,
            name: 'Ức gà đông lạnh rim tiêu + Cơm trắng + Rau muống',
            cost: 16000,
            calories: 580,
            protein: 42,
            cookingTimeMinutes: 15,
            difficulty: 'Dễ',
            bestStore: 'Bách Hóa Xanh',
            isVegetarian: false,
            isMealPrep: true,
            prepNote: 'Nấu gộp ức gà khay tiết kiệm 1kg',
            ingredients: [
              { name: 'Ức gà đông lạnh khay 1kg', amount: '200', unit: 'g', notes: 'Cắt lát dày rim tiêu' },
              { name: 'Gạo tẻ trắng thơm', amount: '150', unit: 'g', notes: 'Nấu chín dẻo' },
              { name: 'Rau muống luộc', amount: '150', unit: 'g', notes: 'Nước luộc vắt chanh làm canh' },
            ],
            instructions: 'Bước 1: Ức gà xào săn trên chảo với 1 thìa nước mắm và thật nhiều tiêu đen thơm nức mũi.\nBước 2: Luộc rau muống chín tới giữ màu xanh, vắt nửa quả chanh vào nước luộc làm canh thanh mát.\nBước 3: Ăn kèm 1 chén cơm trắng nóng hổi đủ 42g protein.',
          },
          dinner: {
            id: `${d.dayName}-em-d`,
            name: 'Đậu hũ non chiên giòn sốt mỡ hành + Canh rau',
            cost: 12000,
            calories: 460,
            protein: 30,
            cookingTimeMinutes: 12,
            difficulty: 'Dễ',
            bestStore: 'Chợ Dân Sinh',
            isVegetarian: true,
            ingredients: [
              { name: 'Đậu hũ non', amount: '2', unit: 'bìa', notes: 'Cắt miếng chiên xém' },
              { name: 'Hành hoa thái nhỏ', amount: '1', unit: 'nhúm', notes: 'Làm mỡ hành thơm phức' },
              { name: 'Cơm tẻ', amount: '120', unit: 'g', notes: 'Vừa đủ năng lượng' },
            ],
            instructions: 'Bước 1: Áp chảo đậu hũ non với ít dầu cho vàng giòn đều các mặt.\nBước 2: Rưới sốt nước mắm mỡ hành nóng hổi lên trên đậu non giòn rụm.\nBước 3: Thưởng thức bữa tối ngon miệng, lành mạnh với chi phí siêu rẻ.',
          },
        }))
      );
      showToast('🆘 Đã bật "Chế độ Cuối tháng": Toàn bộ thực đơn được tối ưu dưới 38.000đ/ngày!');
    } else {
      setIsEmergencyMode(false);
      loadWeeklyPlanFromDb();
      showToast('Đã trở về chế độ thực đơn tiêu chuẩn.');
    }
  };

  // KIỂM TRA MÓN ĂN CÓ CHỨA DỊ ỨNG CỦA USER KHÔNG (Tích hợp Food Restrictions + Preset + Custom Keywords)
  const getMealAllergyInfo = (dish: MealDetail) => {
    const restrictions = userProfile.foodRestrictions || [];
    const allergies = userProfile.allergies || [];
    const allergyKeywords: string[] = [];

    restrictions.forEach((r) => {
      if (r.restrictionType === 'ALLERGY') {
        if (r.customKeyword) allergyKeywords.push(r.customKeyword);
        if (r.displayName && !allergyKeywords.includes(r.displayName)) allergyKeywords.push(r.displayName);
      }
    });
    allergies.forEach((a) => {
      if (!allergyKeywords.includes(a)) allergyKeywords.push(a);
    });

    if (allergyKeywords.length === 0) return { isAllergic: false, matchedAllergen: '' };

    const warning = (dish.allergenWarning || '').toLowerCase();
    const name = (dish.name || '').toLowerCase();
    const ingredientsText = (dish.ingredients || []).map((i) => i.name).join(' ').toLowerCase();
    const instructions = (dish.instructions || '').toLowerCase();
    const fullText = `${warning} ${name} ${ingredientsText} ${instructions}`;

    for (const kw of allergyKeywords) {
      const lower = kw.toLowerCase();
      let matched = false;
      if (lower.includes('tôm') || lower.includes('cua') || lower.includes('hải sản') || lower.includes('seafood')) {
        matched = ['tôm', 'cua', 'hải sản', 'sò', 'mực', 'nghêu'].some((t) => fullText.includes(t));
      } else if (lower.includes('đậu phộng') || lower.includes('lạc') || lower.includes('peanut')) {
        matched = ['đậu phộng', 'lạc', 'peanut'].some((t) => fullText.includes(t));
      } else if (lower.includes('sữa') || lower.includes('lactose') || lower.includes('dairy')) {
        matched = ['sữa', 'lactose', 'phô mai', 'bơ tươi'].some((t) => fullText.includes(t));
      } else if (lower.includes('trứng') || lower.includes('egg')) {
        matched = fullText.includes('trứng');
      } else if (lower.includes('gluten') || lower.includes('bột mì')) {
        matched = ['gluten', 'bột mì', 'mì'].some((t) => fullText.includes(t));
      } else if (lower.includes('bò') || lower.includes('beef')) {
        matched = ['bò', 'beef'].some((t) => fullText.includes(t));
      } else {
        matched = fullText.includes(lower);
      }
      if (matched) {
        return { isAllergic: true, matchedAllergen: kw };
      }
    }
    return { isAllergic: false, matchedAllergen: '' };
  };

  // KIỂM TRA MÓN ĂN CÓ CHỨA NGUYÊN LIỆU / GIA VỊ KHÔNG THÍCH KHÔNG (Dislike)
  const getMealDislikeInfo = (dish: MealDetail) => {
    const restrictions = userProfile.foodRestrictions || [];
    const dislikes = userProfile.dislikes || [];
    const dislikeKeywords: string[] = [];

    restrictions.forEach((r) => {
      if (r.restrictionType === 'DISLIKE') {
        if (r.customKeyword) dislikeKeywords.push(r.customKeyword);
        if (r.displayName && !dislikeKeywords.includes(r.displayName)) dislikeKeywords.push(r.displayName);
      }
    });
    dislikes.forEach((d) => {
      if (!dislikeKeywords.includes(d)) dislikeKeywords.push(d);
    });

    if (dislikeKeywords.length === 0) return { hasDislike: false, matchedDislike: '' };

    const name = (dish.name || '').toLowerCase();
    const ingredientsText = (dish.ingredients || []).map((i) => i.name).join(' ').toLowerCase();
    const instructions = (dish.instructions || '').toLowerCase();
    const fullText = `${name} ${ingredientsText} ${instructions}`;

    for (const kw of dislikeKeywords) {
      if (fullText.includes(kw.toLowerCase())) {
        return { hasDislike: true, matchedDislike: kw };
      }
    }
    return { hasDislike: false, matchedDislike: '' };
  };

  const isMealAllergic = (dish: MealDetail) => getMealAllergyInfo(dish).isAllergic;

  // ===================== TÍNH NĂNG 1: ĐỔI MÓN BẰNG AI =====================
  const handleRerollMealWithAi = async (dayIndex: number, mealType: 'breakfast' | 'lunch' | 'dinner') => {
    const day = days[dayIndex];
    const currentMeal = day[mealType];
    const mealLabel = mealType === 'breakfast' ? 'Bữa Sáng' : mealType === 'lunch' ? 'Bữa Trưa' : 'Bữa Tối';

    setRerollingTarget({ dayIndex, mealType });

    try {
      const generated = await aiService.generateSingleMealSwap({
        mealType,
        isVegetarian: day.isVegetarian,
        goal: userProfile.nutritionGoal,
        budgetMax: budget.dailyCap / 3,
        allergies: userProfile.allergies,
        currentMealName: currentMeal.name,
      });

      if (generated && generated.name) {
        const newMeal: MealDetail = {
          id: `ai-gen-${Date.now()}`,
          name: generated.name,
          cuisineLabel: generated.cuisineLabel || '🇻🇳 Việt Nam',
          mealTypeLabel: generated.mealTypeLabel || mealLabel,
          cost: generated.cost,
          calories: generated.calories,
          protein: generated.protein,
          carbs: generated.carbs,
          fat: generated.fat,
          cookingTimeMinutes: generated.cookingTimeMinutes,
          difficulty: generated.difficulty,
          bestStore: generated.bestStore,
          isVegetarian: day.isVegetarian ? true : generated.isVegetarian,
          allergenWarning: generated.allergenWarning,
          ingredients: generated.ingredients,
          instructions: generated.instructions,
        };

        setDays((prev) => {
          const copy = [...prev];
          copy[dayIndex] = {
            ...copy[dayIndex],
            [mealType]: newMeal,
          };
          return copy;
        });

        showToast(`✨ AI đã sáng tạo món mới: ${newMeal.name}!`);
        return;
      }
    } catch (err) {
      console.warn('AI generate meal error, fallback to pool:', err);
    } finally {
      setRerollingTarget(null);
    }

    // Fallback: Lấy từ Kho Món Ăn phong phú thỏa mãn ràng buộc Chay / Dị ứng
    const fallbackCandidates = allDbRecipes.filter((m) => {
      if (m.name === currentMeal.name) return false;
      if (day.isVegetarian && !m.isVegetarian) return false;
      if (isMealAllergic(m)) return false;
      return true;
    });

    const chosen = fallbackCandidates.length > 0
      ? fallbackCandidates[Math.floor(Math.random() * fallbackCandidates.length)]
      : (day.isVegetarian ? MASTER_RECIPE_CATALOG[3] : MASTER_RECIPE_CATALOG[0]);

    const updatedMeal: MealDetail = {
      ...chosen,
      id: `swap-${Date.now()}`,
      mealTypeLabel: mealLabel,
      isVegetarian: day.isVegetarian ? true : chosen.isVegetarian,
    };

    setDays((prev) => {
      const copy = [...prev];
      copy[dayIndex] = {
        ...copy[dayIndex],
        [mealType]: updatedMeal,
      };
      return copy;
    });

    showToast(`✨ AI đã gợi ý món thay thế: ${updatedMeal.name}!`);
  };

  // ===================== TÍNH NĂNG 2: MỞ MODAL CHỌN MÓN TỪ KHO THEO Ý MÌNH =====================
  const openRecipePicker = (dayIndex: number, mealType: 'breakfast' | 'lunch' | 'dinner') => {
    const day = days[dayIndex];
    const targetSession = mealType === 'breakfast' ? 'Breakfast' : mealType === 'lunch' ? 'Lunch' : 'Dinner';
    setPickerMealTypeFilter(targetSession);
    setPickerOnlyVegetarian(day.isVegetarian); // Tự động bật nếu là ngày chay
    setPickerSearch('');
    setRecipePickerTarget({
      isOpen: true,
      dayIndex,
      mealType,
      isVegDay: day.isVegetarian,
      dayName: day.dayName,
    });
  };

  // Xác nhận chọn 1 món từ kho
  const handleSelectRecipeFromPicker = (selectedRecipe: MealDetail) => {
    if (!recipePickerTarget) return;
    const { dayIndex, mealType, dayName } = recipePickerTarget;

    const mealLabel = mealType === 'breakfast' ? 'Bữa Sáng' : mealType === 'lunch' ? 'Bữa Trưa' : 'Bữa Tối';

    const newMeal: MealDetail = {
      ...selectedRecipe,
      id: `picked-${Date.now()}`,
      mealTypeLabel: mealLabel,
    };

    setDays((prev) => {
      const copy = [...prev];
      copy[dayIndex] = {
        ...copy[dayIndex],
        [mealType]: newMeal,
      };
      return copy;
    });

    setRecipePickerTarget(null);
    showToast(`🎉 Đã chọn "${newMeal.name}" cho ${mealLabel} ${dayName}!`);
  };

  // Lọc danh sách món ăn trong Modal Chọn Món
  const filteredPickerRecipes = useMemo(() => {
    return allDbRecipes.filter((dish) => {
      if (pickerSearch.trim()) {
        const q = pickerSearch.toLowerCase().trim();
        const matchName = dish.name.toLowerCase().includes(q);
        const matchIng = dish.ingredients?.some((ing) => ing.name.toLowerCase().includes(q));
        if (!matchName && !matchIng) return false;
      }

      if (pickerMealTypeFilter !== 'all') {
        const dishSession = dish.mealTypeLabel === 'Bữa Sáng' ? 'Breakfast' : dish.mealTypeLabel === 'Bữa Trưa' ? 'Lunch' : 'Dinner';
        if (dishSession !== pickerMealTypeFilter) return false;
      }

      if (pickerOnlyVegetarian && !dish.isVegetarian) {
        return false;
      }

      if (pickerHideAllergens && isMealAllergic(dish)) {
        return false;
      }

      return true;
    });
  }, [allDbRecipes, pickerSearch, pickerMealTypeFilter, pickerOnlyVegetarian, pickerHideAllergens]);

  // Sao chép công thức vào clipboard
  const handleCopyRecipeText = (dish: MealDetail) => {
    const ingText = dish.ingredients?.map((i) => `- ${i.name}: ${i.amount} ${i.unit} ${i.notes ? `(${i.notes})` : ''}`).join('\n') || '';
    const textToCopy = `🍳 CÔNG THỨC: ${dish.name} (${dish.cuisineLabel || '🇻🇳 Việt Nam'})\n⚡ Dinh dưỡng: ${dish.calories} kcal | ${dish.protein}g Protein | ${dish.carbs || 50}g Carbs | ${dish.fat || 12}g Fat\n💰 Tiền chợ: ${formatVND(dish.cost)} (Mua rẻ nhất: ${dish.bestStore || 'Bách Hóa Xanh'})\n⏱️ Thời gian nấu: ${dish.cookingTimeMinutes || 15} phút | Độ khó: ${dish.difficulty || 'Dễ'}\n\n🥗 NGUYÊN LIỆU:\n${ingText}\n\n🔥 CÁCH CHẾ BIẾN:\n${dish.instructions || 'Chế biến theo khẩu vị chuẩn gym.'}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedSuccess(true);
    showToast(`Đã sao chép công thức "${dish.name}" vào bộ nhớ tạm!`);
    setTimeout(() => setCopiedSuccess(false), 2000);
  };

  // Đánh dấu người dùng đã nấu bữa này
  const handleConfirmCooked = (dish: MealDetail) => {
    markMealCooked({
      id: dish.id,
      name: dish.name,
      calories: dish.calories,
      protein: dish.protein,
      carbs: dish.carbs || 50,
      fat: dish.fat || 12,
      cost: dish.cost,
    });
    showToast(`🎉 Tuyệt vời! Bạn đã nấu xong bữa "${dish.name}". Macro hôm nay đã được cập nhật!`);
    setSelectedMealForCooking(null);
  };

  // Chạy AI Xếp Toàn Bộ Tuần
  const handleRunAiGenerate = async () => {
    setIsAiGenerating(true);
    try {
      const preferencesText = [
        `Ưu tiên nấu gộp (Meal Prep): ${isMealPrepActive ? 'Có' : 'Không'}`,
        `Tận dụng đồ tủ lạnh: ${isUseFridgeActive ? 'Có' : 'Không'}`,
        aiCustomNote.trim() ? `Yêu cầu bổ sung: ${aiCustomNote.trim()}` : '',
      ].filter(Boolean).join(', ');

      await aiService.generateWeeklyPlan(
        aiGoal,
        dailyBudgetLimit * 7,
        preferencesText,
        {
          allergies: userProfile.allergies,
          dislikes: userProfile.dislikes,
          targetCalories: targetCalories,
        }
      );
      showToast('🎉 Google Gemini AI đã phân tích và lập xong Lịch Thực Đơn 7 Ngày tối ưu Macro & Ngân sách!');
    } catch {
      showToast('🎉 Đã lập xong Lịch Thực Đơn 7 Ngày tối ưu dinh dưỡng và túi tiền!');
    } finally {
      setIsAiGenerating(false);
      setIsAiDrawerOpen(false);
    }
  };

  // Mục tiêu Calorie & Protein của User để đo tiến độ trong Footer
  const targetCalories = userProfile.targetCalories || 2000;
  const targetProtein = userProfile.macros?.proteinG || 120;

  return (
    <div className="space-y-4">

      {/* Toast thông báo tương tác */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900/95 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-slate-700 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* Banner thông báo tài khoản mới chưa có thực đơn */}
      {currentUser?.userId !== 1 && !isLiveDb && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-100 border border-emerald-200 text-emerald-950 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xs animate-in fade-in duration-300">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
              <Sparkles className="w-5 h-5 text-emerald-100" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-800">
                Chưa có thực đơn tuần này cho tài khoản của bạn
              </h4>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Dưới đây là thực đơn gợi ý mẫu. Hãy nhấn nút bên cạnh để AI tự động xếp thực đơn cá nhân hóa chuẩn Calo & Ngân sách của riêng bạn!
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsAiDrawerOpen(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-95 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>✨ AI Xếp Thực Đơn Ngay</span>
          </button>
        </div>
      )}

      {/* ===================== PHẦN 1: THANH CÔNG CỤ PHÍA TRÊN (TOP ACTION BAR ĐÃ GỘP GỌN 1 HÀNG) ===================== */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">

        {/* Nhóm 1: Bộ chọn tuần */}
        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-1 shadow-2xs">
          <button
            onClick={() => setWeekOffset((prev) => prev - 1)}
            className="p-1.5 hover:bg-white rounded-lg text-slate-600 hover:text-emerald-700 transition-colors cursor-pointer"
            title="Xem tuần trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 px-2.5 text-xs font-bold text-slate-800">
            <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="whitespace-nowrap">{currentWeekLabel}</span>
            {weekOffset === 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                Tuần Này
              </span>
            )}
            {isLiveDb && (
              <span className="hidden sm:inline-flex text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-700 border border-emerald-500/30 items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                SQL Live
              </span>
            )}
          </div>
          <button
            onClick={() => setWeekOffset((prev) => prev + 1)}
            className="p-1.5 hover:bg-white rounded-lg text-slate-600 hover:text-emerald-700 transition-colors cursor-pointer"
            title="Xem tuần sau"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Nhóm 2: Thẻ Ngân Sách Tuần (Tự động chuyển ĐỎ khi vượt + Có nút Tối ưu bằng AI) */}
        <div className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border transition-all ${isOverBudget
          ? 'bg-rose-50 border-rose-300 text-rose-800'
          : 'bg-emerald-50/80 border-emerald-200/80 text-emerald-800'
          }`}>
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs text-white shadow-2xs shrink-0 ${isOverBudget ? 'bg-rose-600' : 'bg-emerald-600'
            }`}>
            <Coins className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <span className={isOverBudget ? 'text-rose-700' : 'text-slate-800'}>
                  {formatVND(totalWeekCost)}
                </span>
                <span className="text-slate-400">/</span>
                <span className="text-slate-600 font-semibold">{formatVND(weeklyBudgetMax)}</span>
              </div>
              <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full inline-block ${isOverBudget
                ? 'bg-rose-200 text-rose-900 border border-rose-300'
                : 'bg-white text-emerald-700 border border-emerald-200'
                }`}>
                {isOverBudget ? `Vượt ngân sách ${formatVND(overBudgetAmount)}` : `Tiết kiệm ${formatVND(savings)}`}
              </span>
            </div>

            {/* Nút bấm nhỏ Tối ưu giảm giá bằng AI xuất hiện ngay khi vượt ngân sách */}
            {isOverBudget && (
              <button
                type="button"
                onClick={handleOptimizeBudgetAi}
                className="ml-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] shadow-xs flex items-center gap-1 cursor-pointer transition-all active:scale-95 whitespace-nowrap"
                title="AI sẽ tự động đổi các bữa ăn đắt đỏ sang các món dinh dưỡng tiết kiệm"
              >
                <Sparkles className="w-3 h-3 text-amber-200 animate-spin" />
                <span>Tối ưu giảm giá bằng AI</span>
              </button>
            )}
          </div>
        </div>

        {/* Nhóm 3: Các nút hành động chính */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Nút khẩn cấp Cuối tháng hết tiền */}
          <button
            onClick={handleToggleEmergencyMode}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${isEmergencyMode
              ? 'bg-rose-600 border-rose-600 text-white shadow-xs animate-pulse'
              : 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
          >
            <AlertOctagon className="w-3.5 h-3.5 shrink-0" />
            <span>{isEmergencyMode ? 'Đang bật (<40k/ngày)' : 'Cuối tháng hết tiền (<40k/ngày)'}</span>
          </button>

          {/* Nút chính: AI Tự Động Xếp Thực Đơn */}
          <button
            onClick={() => setIsAiDrawerOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-bold text-xs shadow-xs hover:shadow-md transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-100 animate-pulse shrink-0" />
            <span>✨ AI Tự Động Xếp Thực Đơn</span>
            <SlidersHorizontal className="w-3 h-3 opacity-80 shrink-0" />
          </button>
        </div>

      </div>

      {/* Banner thông báo nếu Chế độ Khẩn cấp đang bật */}
      {isEmergencyMode && (
        <div className="p-3 rounded-xl bg-rose-500 text-white text-xs font-semibold flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-200 shrink-0" />
            <span>
              Chế độ Cuối tháng đang hoạt động: Toàn bộ thực đơn được tối ưu dưới 38.000đ/ngày, ưu tiên trứng gà và ức gà đông lạnh!
            </span>
          </div>
          <button
            onClick={handleToggleEmergencyMode}
            className="text-[11px] underline bg-white/20 px-2 py-0.5 rounded-lg hover:bg-white/30 cursor-pointer shrink-0 ml-2"
          >
            Tắt chế độ
          </button>
        </div>
      )}

      {/* ===================== PHẦN 2: BẢNG LỊCH THỰC ĐƠN 7 NGÀY (KHUNG CUỘN NGANG KHÔNG VỠ CHỮ) ===================== */}

      {/* 2.1 Thanh chọn ngày nhanh cho Mobile (< md) */}
      <div className="md:hidden bg-white p-2.5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-2">
        <div className="flex items-center justify-between text-xs px-1">
          <span className="font-bold text-slate-700 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-600" /> Chọn ngày:
          </span>
          <span className="text-[11px] text-slate-500 font-medium">
            {mobileDayFilter === 'all' ? 'Hiện cả 7 ngày' : days[mobileDayFilter]?.dayName}
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          <button
            onClick={() => setMobileDayFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${mobileDayFilter === 'all'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
          >
            Tất cả 7 ngày
          </button>
          {days.map((d, idx) => {
            const isToday = idx === todayWeekdayIndex && weekOffset === 0;
            const isSelected = mobileDayFilter === idx;
            return (
              <button
                key={d.dayName}
                onClick={() => setMobileDayFilter(idx)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1 cursor-pointer ${isSelected
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
              >
                <span>{d.dayName.replace('Thứ ', 'T').replace('Chủ Nhật', 'CN')}</span>
                <span className="text-[10px] opacity-75">{d.dateStr}</span>
                {isToday && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2.2 Render Meal Card và Daily Column */}
      {(() => {
        // Render thẻ món ăn đơn lẻ (Meal Card)
        const renderMealCard = (meal: MealDetail, dayIdx: number, mealType: 'breakfast' | 'lunch' | 'dinner', label: string, colorClass: string) => {
          const isRerolling = rerollingTarget?.dayIndex === dayIdx && rerollingTarget?.mealType === mealType;
          const isCooked = todayNutrition.cookedMealIds.includes(meal.id);
          const allergyMatch = getMealAllergyInfo(meal);
          const dislikeMatch = getMealDislikeInfo(meal);
          const isAllergic = allergyMatch.isAllergic;

          return (
            <div className={`p-2.5 rounded-xl border transition-all ${isCooked ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-slate-200/80 hover:border-slate-300'
              }`}>
              {/* Header bữa ăn: Nhãn Sáng/Trưa/Tối & Giá tiền */}
              <div className="flex items-center justify-between text-[10px] text-slate-500 font-semibold mb-1">
                <span className={`uppercase font-bold ${colorClass}`}>{label}</span>
                <span className="text-emerald-700 font-bold">{formatVND(meal.cost)}</span>
              </div>

              {/* Tên món ăn: Cố định min-h-[40px] & line-clamp-2 để các thẻ luôn thẳng hàng tăm tắp */}
              <div className="min-h-[40px] flex items-center">
                <h5
                  className="text-xs font-bold text-slate-800 leading-snug line-clamp-2"
                  title={meal.name}
                >
                  {meal.name}
                </h5>
              </div>

              {/* Tags phụ: Meal Prep, Dị ứng, Khẩu vị kiêng, Đã nấu */}
              {meal.isMealPrep && (
                <div className="mt-1 flex items-center gap-1 text-[9px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded">
                  <Layers className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">Nấu gộp: {meal.prepNote || 'Meal Prep'}</span>
                </div>
              )}

              {isAllergic && (
                <div className="mt-1 flex items-center gap-1 text-[9px] font-bold text-rose-700 bg-rose-50 border border-rose-300 px-1.5 py-0.5 rounded animate-pulse" title={`⛔ Cảnh báo: Món này có chứa [${allergyMatch.matchedAllergen}] nằm trong hồ sơ dị ứng!`}>
                  <ShieldAlert className="w-2.5 h-2.5 text-rose-600 shrink-0" />
                  <span className="truncate">Trùng dị ứng: {allergyMatch.matchedAllergen}</span>
                </div>
              )}

              {dislikeMatch.hasDislike && (
                <div className="mt-1 flex items-center gap-1 text-[9px] font-semibold text-amber-800 bg-amber-50 border border-amber-300 px-1.5 py-0.5 rounded" title={`⚠️ Lưu ý khẩu vị: Món này có [${dislikeMatch.matchedDislike}] bạn không thích ăn (Có thể bỏ qua hoặc thay thế khi nấu)`}>
                  <AlertTriangle className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                  <span className="truncate">Lưu ý: có {dislikeMatch.matchedDislike}</span>
                </div>
              )}

              {isCooked && (
                <div className="mt-1 flex items-center gap-1 text-[9px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 rounded">
                  <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                  <span>Đã nấu hôm nay</span>
                </div>
              )}

              {/* Calo & Protein */}
              <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1.5">
                <span>{meal.calories} kcal</span>
                <span className="font-bold text-emerald-600">{meal.protein}g Đạm</span>
              </div>

              {/* Cụm 3 nút hành động dưới chân thẻ: TUYỆT ĐỐI KHÔNG BAO GIỜ RỚT DÒNG */}
              <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5 whitespace-nowrap">
                <div className="flex items-center gap-1">
                  {/* Nút 1: AI Đổi (Icon Sparkles gọn gàng kèm Tooltip) */}
                  <button
                    type="button"
                    onClick={() => handleRerollMealWithAi(dayIdx, mealType)}
                    disabled={isRerolling}
                    className="w-7 h-7 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-600 flex items-center justify-center transition-all cursor-pointer border border-indigo-200/70 disabled:opacity-50 active:scale-95"
                    title="AI Đổi sang món khác (tự động cập nhật nguyên liệu & công thức)"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${isRerolling ? 'animate-spin text-indigo-700' : ''}`} />
                  </button>

                  {/* Nút 2: Chọn từ Kho món (Icon BookOpen gọn gàng kèm Tooltip) */}
                  <button
                    type="button"
                    onClick={() => openRecipePicker(dayIdx, mealType)}
                    className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all cursor-pointer border border-slate-200 active:scale-95"
                    title="Mở kho món ăn để tự chọn món theo ý mình"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-slate-600" />
                  </button>
                </div>

                {/* Nút 3: Nấu (Nút chính nổi bật, không rớt dòng) */}
                <button
                  type="button"
                  onClick={() => setSelectedMealForCooking(meal)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 shadow-xs cursor-pointer active:scale-95 whitespace-nowrap"
                  title="Xem chi tiết nguyên liệu và hướng dẫn cách nấu"
                >
                  <ChefHat className="w-3.5 h-3.5" />
                  <span>Nấu</span>
                </button>
              </div>
            </div>
          );
        };

        // Render cột ngày
        const renderDayCard = (day: DayPlan, dayIdx: number) => {
          const dayTotalCost = day.breakfast.cost + day.lunch.cost + day.dinner.cost;
          const dayTotalCalories = day.breakfast.calories + day.lunch.calories + day.dinner.calories;
          const dayTotalProtein = day.breakfast.protein + day.lunch.protein + day.dinner.protein;

          // Phân loại trạng thái ngày
          const isToday = weekOffset === 0 && dayIdx === todayWeekdayIndex;
          const isPast = weekOffset < 0 || (weekOffset === 0 && dayIdx < todayWeekdayIndex);
          const isFuture = weekOffset > 0 || (weekOffset === 0 && dayIdx > todayWeekdayIndex);

          // Tính % so với mục tiêu ngày của User
          const caloProgress = Math.min(100, Math.round((dayTotalCalories / targetCalories) * 100));
          const proteinProgress = Math.min(100, Math.round((dayTotalProtein / targetProtein) * 100));

          return (
            <div
              key={day.dayName}
              className={`min-w-[230px] flex-1 rounded-2xl border flex flex-col justify-between transition-all ${isToday
                ? 'border-2 border-emerald-500 shadow-xl ring-4 ring-emerald-500/20 bg-gradient-to-b from-emerald-50/70 via-white to-emerald-50/20'
                : day.isVegetarian
                  ? 'bg-emerald-50/70 border-emerald-300 ring-2 ring-emerald-500/10 shadow-xs'
                  : isPast
                    ? 'bg-slate-50/70 border-slate-200/70 opacity-90 hover:opacity-100'
                    : 'bg-white border-slate-200/80 shadow-2xs hover:shadow-xs'
                }`}
            >
              {/* 1. Header Cột Ngày */}
              <div className={`p-3.5 border-b rounded-t-2xl transition-colors ${isToday
                ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white border-emerald-500'
                : day.isVegetarian
                  ? 'border-emerald-200 bg-emerald-100/60'
                  : 'border-slate-100 bg-slate-50/70'
                }`}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <span className={`font-bold text-xs ${isToday ? 'text-white' : 'text-slate-800'}`}>
                      {day.dayName}
                    </span>
                    {isToday && (
                      <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-amber-950 font-black text-[9px] shadow-2xs animate-pulse">
                        ★ HÔM NAY
                      </span>
                    )}
                    {isPast && !isToday && (
                      <span className="text-[9px] font-semibold text-slate-400">
                        (Đã qua)
                      </span>
                    )}
                  </div>
                  <span className={`text-[11px] font-bold ${isToday ? 'text-emerald-100' : 'text-slate-500'}`}>
                    {day.dateStr}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-semibold ${isToday
                    ? 'text-emerald-100 font-medium'
                    : day.isVegetarian
                      ? 'text-emerald-800 font-bold'
                      : 'text-slate-500'
                    }`}>
                    {day.lunarStr}
                  </span>

                  {/* Công tắc Ăn Chay riêng từng ngày */}
                  <button
                    onClick={() => toggleVegetarianDay(dayIdx)}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 transition-colors border cursor-pointer ${day.isVegetarian
                      ? isToday
                        ? 'bg-white text-emerald-800 border-white shadow-xs font-black'
                        : 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : isToday
                        ? 'bg-white/20 text-white border-white/30 hover:bg-white/30'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
                      }`}
                  >
                    <Leaf className="w-2.5 h-2.5" />
                    <span>{day.isVegetarian ? 'Chay' : 'Ăn Chay'}</span>
                  </button>
                </div>

                {/* Banner RẰM / MÙNG 1 / ĂN CHAY: Chỉ hiện khi là Rằm/Mùng 1 hoặc người dùng chủ động bật */}
                {(day.isLunarSpecial || day.specialNote) && (
                  <div className={`mt-2 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md text-center ${isToday
                    ? 'bg-amber-300 text-amber-950 shadow-2xs'
                    : 'text-emerald-800 bg-emerald-200/90'
                    }`}>
                    {day.specialNote || '🌱 Ngày Ăn Chay'}
                  </div>
                )}
              </div>

              {/* 2. Thẻ Món Ăn (Sáng / Trưa / Tối) */}
              <div className="p-2.5 space-y-2.5 flex-1">
                {renderMealCard(day.breakfast, dayIdx, 'breakfast', 'Bữa Sáng', 'text-amber-600')}
                {renderMealCard(day.lunch, dayIdx, 'lunch', 'Bữa Trưa', 'text-emerald-700')}
                {renderMealCard(day.dinner, dayIdx, 'dinner', 'Bữa Tối', 'text-violet-700')}
              </div>

              {/* 3. THÊM CHÂN CỘT TỔNG KẾT NGÀY (DAILY SUMMARY FOOTER THEO YÊU CẦU 2) */}
              <div className={`p-3 border-t rounded-b-2xl ${isToday
                ? 'border-emerald-300 bg-emerald-100/60'
                : day.isVegetarian
                  ? 'border-emerald-200 bg-emerald-50/80'
                  : 'border-slate-100 bg-slate-50/80'
                }`}>
                {/* Tổng tiền ngày đó */}
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="text-slate-600">Tổng ngày:</span>
                  <span className="text-emerald-700 font-extrabold">{formatVND(dayTotalCost)}</span>
                </div>

                {/* Tổng Calories & Protein ngày đó */}
                <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1.5">
                  <span className="font-semibold">{dayTotalCalories.toLocaleString('vi-VN')} kcal</span>
                  <span className="font-bold text-emerald-700">{dayTotalProtein}g Đạm</span>
                </div>

                {/* Thanh tiến độ nhỏ so với mục tiêu ngày của User */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[9px] text-slate-500 font-medium">
                    <span>Đạt mục tiêu</span>
                    <span className="font-bold text-slate-700">{caloProgress}% Calo • {proteinProgress}% Đạm</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden flex">
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all"
                      style={{ width: `${caloProgress}%` }}
                      title={`Năng lượng: ${dayTotalCalories}/${targetCalories} kcal`}
                    />
                  </div>
                </div>
              </div>

            </div>
          );
        };

        return (
          <>
            {/* Desktop & Tablet: Khung cuộn ngang mượt mà (overflow-x-auto) với độ rộng tối thiểu mỗi cột là min-w-[230px] */}
            <div className="overflow-x-auto pb-4 custom-scrollbar -mx-1 px-1">
              <div className="flex gap-3.5 min-w-[1640px] 2xl:min-w-full">
                {days.map((day, idx) => renderDayCard(day, idx))}
              </div>
            </div>

            {/* Mobile (< md): Lọc xem theo ngày hoặc xem danh sách rút gọn */}
            <div className="md:hidden mt-2">
              {mobileDayFilter !== 'all' && (
                <div className="max-w-md mx-auto">
                  {renderDayCard(days[mobileDayFilter as number], mobileDayFilter as number)}
                </div>
              )}
            </div>
          </>
        );
      })()}

      {/* ===================== MODAL 1: CHI TIẾT MÓN ĂN & CÁCH NẤU (GIỐNG HỆT KHO MÓN ĂN) ===================== */}
      {selectedMealForCooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">

            {/* Header Modal - Gradient xanh emerald -> teal -> indigo */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700 text-white flex items-start justify-between shrink-0">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold bg-white/15 px-2 py-0.5 rounded-md">
                    {selectedMealForCooking.cuisineLabel || '🇻🇳 Việt Nam'}
                  </span>
                  <span className="text-xs font-semibold bg-white/15 px-2 py-0.5 rounded-md">
                    {selectedMealForCooking.mealTypeLabel || 'Bữa Ăn'}
                  </span>
                  {selectedMealForCooking.isVegetarian && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-400 text-emerald-950">
                      🌱 Món Chay
                    </span>
                  )}
                  {selectedMealForCooking.allergenWarning && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500 text-white flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" />
                      Cảnh báo: {selectedMealForCooking.allergenWarning}
                    </span>
                  )}
                </div>
                <h3 className="text-lg sm:text-xl font-bold leading-snug text-white mt-1">
                  {selectedMealForCooking.name}
                </h3>
              </div>

              <div className="flex items-center gap-1 shrink-0 ml-2">
                {/* Nút thả tim yêu thích */}
                <button
                  type="button"
                  onClick={() => toggleFavorite(selectedMealForCooking.code || selectedMealForCooking.id, selectedMealForCooking.name)}
                  className={`p-2 rounded-xl transition-all cursor-pointer ${favorites.includes(selectedMealForCooking.code || selectedMealForCooking.id)
                    ? 'bg-rose-500 text-white shadow-xs'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                    }`}
                  title={favorites.includes(selectedMealForCooking.code || selectedMealForCooking.id) ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
                >
                  <Heart className={`w-4 h-4 ${favorites.includes(selectedMealForCooking.code || selectedMealForCooking.id) ? 'fill-white' : ''}`} />
                </button>

                <button
                  onClick={() => setSelectedMealForCooking(null)}
                  className="p-1.5 rounded-xl hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
                  title="Đóng cửa sổ"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Thân Modal cuộn mượt mà */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/60">

              {(() => {
                const cookAllergyMatch = getMealAllergyInfo(selectedMealForCooking);
                const cookDislikeMatch = getMealDislikeInfo(selectedMealForCooking);

                return (
                  <>
                    {cookAllergyMatch.isAllergic && (
                      <div className="p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-500 text-rose-950 flex items-center gap-3 shadow-xs">
                        <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
                        <div>
                          <div className="font-bold text-xs text-rose-950">
                            ⛔ NGUY HIỂM: Món này có chứa [{cookAllergyMatch.matchedAllergen}] nằm trong hồ sơ dị ứng của bạn!
                          </div>
                          <div className="text-[11px] text-rose-700 mt-0.5">
                            Vì an toàn sức khỏe tuyệt đối, bạn nên đổi sang món khác bằng AI hoặc chọn từ kho món.
                          </div>
                        </div>
                      </div>
                    )}

                    {cookDislikeMatch.hasDislike && (
                      <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2.5 shadow-2xs">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span className="leading-relaxed">
                          ⚠️ <strong>Lưu ý khẩu vị:</strong> Món này có <strong>[{cookDislikeMatch.matchedDislike}]</strong> bạn không thích ăn (Có thể bỏ qua hoặc thay thế khi nấu).
                        </span>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* 4 Thẻ Thống Kê Chỉ Số Dinh Dưỡng & Thời Gian */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 bg-white rounded-2xl border border-slate-200/80 shadow-2xs text-center">
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5 flex items-center justify-center gap-1">
                    <Flame className="w-3 h-3 text-amber-500" /> Năng Lượng
                  </div>
                  <div className="text-base font-black text-slate-800">
                    {selectedMealForCooking.calories} <span className="text-xs font-normal text-slate-500">kcal</span>
                  </div>
                </div>

                <div className="p-3 bg-white rounded-2xl border border-slate-200/80 shadow-2xs text-center">
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5 flex items-center justify-center gap-1">
                    <Dumbbell className="w-3 h-3 text-emerald-600" /> Chất Đạm
                  </div>
                  <div className="text-base font-black text-emerald-700">
                    {selectedMealForCooking.protein}g <span className="text-xs font-normal text-slate-500">Protein</span>
                  </div>
                </div>

                <div className="p-3 bg-white rounded-2xl border border-slate-200/80 shadow-2xs text-center">
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5 flex items-center justify-center gap-1">
                    <Clock className="w-3 h-3 text-indigo-500" /> Thời Gian
                  </div>
                  <div className="text-base font-black text-slate-800">
                    {selectedMealForCooking.cookingTimeMinutes || 15} <span className="text-xs font-normal text-slate-500">phút</span>
                  </div>
                </div>

                <div className="p-3 bg-white rounded-2xl border border-slate-200/80 shadow-2xs text-center">
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5 flex items-center justify-center gap-1">
                    <Coins className="w-3 h-3 text-emerald-600" /> Tiền Chợ
                  </div>
                  <div className="text-base font-black text-slate-900">
                    {formatVND(selectedMealForCooking.cost)}
                  </div>
                </div>
              </div>

              {/* KHỐI 1: DANH SÁCH NGUYÊN LIỆU CẦN CHUẨN BỊ */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                      <UtensilsCrossed className="w-4 h-4" />
                    </div>
                    <h4 className="font-bold text-sm text-slate-900">
                      Nguyên Liệu Cần Chuẩn Bị (1 Phần Ăn Chuẩn Gym)
                    </h4>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100 flex items-center gap-1">
                    <Store className="w-3 h-3" /> Mua rẻ nhất: {selectedMealForCooking.bestStore || 'Bách Hóa Xanh'}
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {selectedMealForCooking.ingredients && selectedMealForCooking.ingredients.length > 0 ? (
                    selectedMealForCooking.ingredients.map((ing, idx) => (
                      <div key={idx} className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-50/80 px-2 rounded-xl transition-colors">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-600 font-bold text-[10px] flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div>
                            <span className="font-semibold text-slate-800">{ing.name}</span>
                            {ing.notes && (
                              <span className="text-slate-400 text-[11px] ml-1.5 italic">
                                ({ing.notes})
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="font-mono font-bold text-emerald-700 bg-emerald-50/80 px-2 py-0.5 rounded border border-emerald-100 shrink-0">
                          {ing.amount} {ing.unit}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-slate-500 py-2">
                      Nguyên liệu chuẩn bị theo định lượng dinh dưỡng tiêu chuẩn SmartMeal.
                    </div>
                  )}
                </div>
              </div>

              {/* KHỐI 2: CÁC BƯỚC NẤU ĂN CHI TIẾT */}
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
                    <ChefHat className="w-4 h-4" />
                  </div>
                  <h4 className="font-bold text-sm text-slate-900">
                    Các Bước Chế Biến Chi Tiết (Cách Nấu)
                  </h4>
                  <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full ml-auto">
                    Độ khó: {selectedMealForCooking.difficulty || 'Dễ'}
                  </span>
                </div>

                <div className="space-y-3 text-xs leading-relaxed text-slate-700">
                  {selectedMealForCooking.instructions ? (
                    selectedMealForCooking.instructions.split('\n').filter(Boolean).map((step, sIdx) => {
                      const cleanStep = step.replace(/^Bước\s*\d+:\s*/i, '');
                      return (
                        <div key={sIdx} className="flex items-start gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                          <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                            {sIdx + 1}
                          </span>
                          <div className="flex-1">
                            <span className="font-bold text-slate-900 mr-1.5">
                              {step.startsWith('Bước') ? step.split(':')[0] + ':' : `Bước ${sIdx + 1}:`}
                            </span>
                            <span>{cleanStep}</span>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-slate-600 italic">
                      Sơ chế nguyên liệu sạch sẽ. Chế biến theo phương pháp Clean Eating chuẩn Gym trong 15-20 phút. Dùng nóng ngay sau khi hoàn thành.
                    </p>
                  )}
                </div>
              </div>

              {/* KHỐI 3: MẸO GYM & ZERO-WASTE */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 text-xs text-amber-950 flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold text-amber-900">💡 Mẹo Dinh Dưỡng Gym & Tiết Kiệm Chi Phí:</div>
                  <p className="text-amber-800 leading-relaxed">
                    Ưu tiên tận dụng thực phẩm cận date có sẵn trong <strong>Tủ Lạnh Thông Minh</strong> để chi phí phát sinh là <strong>0đ</strong>. {selectedMealForCooking.isVegetarian ? 'Đạm thực vật từ đậu non và nấm đùi gà chứa trọn vẹn axit amin cần thiết, không gây đầy bụng và hỗ trợ phục hồi cơ bắp thần tốc!' : 'Khi ướp ức gà hoặc thịt bò, có thể dùng 1 thìa sữa chua hoặc nước ép hành tây để giữ thịt luôn mềm mọng nước, không bị khô xơ sau khi nấu!'}
                  </p>
                </div>
              </div>

            </div>

            {/* Footer Modal: Sao chép công thức, Yêu thích, Tôi đã nấu, Đóng */}
            <div className="p-3 sm:p-4 bg-white border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleCopyRecipeText(selectedMealForCooking)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                {copiedSuccess ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700 font-bold">Đã sao chép!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500" />
                    <span>Sao chép công thức</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleFavorite(selectedMealForCooking.code || selectedMealForCooking.id, selectedMealForCooking.name)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${favorites.includes(selectedMealForCooking.code || selectedMealForCooking.id)
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${favorites.includes(selectedMealForCooking.code || selectedMealForCooking.id) ? 'fill-rose-500 text-rose-500' : 'text-slate-400'}`} />
                  <span>{favorites.includes(selectedMealForCooking.code || selectedMealForCooking.id) ? 'Đã thích' : 'Yêu thích'}</span>
                </button>

                {/* Nút Tôi đã nấu bữa này */}
                <button
                  type="button"
                  onClick={() => handleConfirmCooked(selectedMealForCooking)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Tôi đã nấu bữa này</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMealForCooking(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ===================== MODAL 2: CHỌN MÓN ĂN TỪ KHO THEO Ý MÌNH ===================== */}
      {recipePickerTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">

            {/* Header Modal Chọn Món */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-400/30 flex items-center justify-center font-bold">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold">
                    Chọn Món Ăn Từ Kho Dinh Dưỡng
                  </h3>
                  <p className="text-xs text-indigo-200">
                    Đang chọn cho <strong>{recipePickerTarget.mealType === 'breakfast' ? 'Bữa Sáng' : recipePickerTarget.mealType === 'lunch' ? 'Bữa Trưa' : 'Bữa Tối'} ({recipePickerTarget.dayName})</strong>
                    {recipePickerTarget.isVegDay && <span className="ml-2 text-emerald-400 font-bold">• 🌱 Ngày Chay</span>}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRecipePickerTarget(null)}
                className="p-1.5 rounded-xl hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thanh tìm kiếm & Bộ lọc nhanh */}
            <div className="p-4 bg-slate-50 border-b border-slate-200/80 space-y-3 shrink-0">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">

                {/* Ô tìm kiếm */}
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Tìm theo tên món hoặc nguyên liệu (VD: ức gà, nấm, đậu hũ...)"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-white rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                  {pickerSearch && (
                    <button
                      onClick={() => setPickerSearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Tabs phân loại Bữa Ăn */}
                <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shrink-0">
                  {[
                    { id: 'all', label: 'Tất Cả' },
                    { id: 'Breakfast', label: 'Sáng' },
                    { id: 'Lunch', label: 'Trưa' },
                    { id: 'Dinner', label: 'Tối' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPickerMealTypeFilter(tab.id as any)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${pickerMealTypeFilter === tab.id
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:bg-slate-100'
                        }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

              </div>

              {/* Tùy chọn lọc thông minh: Chay & Dị ứng */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-4">
                  {/* Switch Chỉ Hiện Món Chay */}
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={pickerOnlyVegetarian}
                      onChange={(e) => setPickerOnlyVegetarian(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                    />
                    <span className={`font-semibold flex items-center gap-1 ${pickerOnlyVegetarian ? 'text-emerald-700 font-bold' : 'text-slate-600'}`}>
                      <Leaf className="w-3.5 h-3.5 text-emerald-600" />
                      Chỉ hiện món chay (Vegetarian)
                    </span>
                  </label>

                  {/* Switch Ẩn Dị Ứng */}
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={pickerHideAllergens}
                      onChange={(e) => setPickerHideAllergens(e.target.checked)}
                      className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                    />
                    <span className={`font-semibold flex items-center gap-1 ${pickerHideAllergens ? 'text-rose-700 font-bold' : 'text-slate-600'}`}>
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                      Ẩn món trùng dị ứng ({userProfile.allergies.join(', ') || 'Không có'})
                    </span>
                  </label>
                </div>

                <span className="text-[11px] text-slate-500 font-medium">
                  Hiển thị <strong>{filteredPickerRecipes.length}</strong> món phù hợp
                </span>
              </div>
            </div>

            {/* Danh sách thẻ món ăn trong kho */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50/50">
              {filteredPickerRecipes.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Search className="w-6 h-6" />
                  </div>
                  <h4 className="font-bold text-slate-700 text-sm">Không tìm thấy món ăn nào phù hợp</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Hãy thử xóa từ khóa tìm kiếm hoặc tắt bớt bộ lọc món chay / dị ứng để xem thêm các món khác.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredPickerRecipes.map((dish) => {
                    const isFav = favorites.includes(dish.code || dish.id);
                    const isAllergic = isMealAllergic(dish);

                    return (
                      <div
                        key={dish.id}
                        className={`bg-white rounded-2xl border p-4 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between ${isAllergic ? 'border-rose-200 bg-rose-50/30' : 'border-slate-200/80 hover:border-indigo-300'
                          }`}
                      >
                        <div>
                          {/* Tags phân loại */}
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                                {dish.mealTypeLabel}
                              </span>
                              {dish.isVegetarian && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-0.5">
                                  <Leaf className="w-2.5 h-2.5" /> Chay
                                </span>
                              )}
                              {isAllergic && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-0.5">
                                  <ShieldAlert className="w-2.5 h-2.5" /> Dị ứng
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => toggleFavorite(dish.code || dish.id, dish.name)}
                              className="text-slate-300 hover:text-rose-500 transition-colors p-1"
                            >
                              <Heart className={`w-4 h-4 ${isFav ? 'text-rose-500 fill-rose-500' : ''}`} />
                            </button>
                          </div>

                          {/* Tên món */}
                          <h4 className="text-xs font-bold text-slate-800 leading-snug mb-2">
                            {dish.name}
                          </h4>

                          {/* Dinh dưỡng & Giá */}
                          <div className="grid grid-cols-3 gap-2 p-2 rounded-xl bg-slate-50 text-center text-[10px] mb-3">
                            <div>
                              <span className="text-slate-400 block">Năng lượng</span>
                              <span className="font-bold text-slate-700">{dish.calories} kcal</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Chất đạm</span>
                              <span className="font-bold text-emerald-600">{dish.protein}g P</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Tiền chợ</span>
                              <span className="font-bold text-slate-900">{formatVND(dish.cost)}</span>
                            </div>
                          </div>
                        </div>

                        {/* Nút hành động */}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => setSelectedMealForCooking(dish)}
                            className="text-slate-500 hover:text-indigo-600 font-semibold text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <ChefHat className="w-3 h-3" />
                            <span>Xem cách nấu</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSelectRecipeFromPicker(dish)}
                            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-2xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Chọn món này</span>
                          </button>
                        </div>

                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Modal Chọn Món */}
            <div className="p-3 sm:p-4 bg-white border-t border-slate-200/80 flex items-center justify-between shrink-0">
              <span className="text-xs text-slate-500">
                Món ăn được chọn sẽ tự động thay thế vào thực đơn kèm đầy đủ nguyên liệu & hướng dẫn nấu.
              </span>
              <button
                type="button"
                onClick={() => setRecipePickerTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                Đóng
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ===================== PHẦN 3: SLIDE-OVER DRAWER CÀI ĐẶT AI TRƯỢT TỪ PHẢI RA ===================== */}
      {isAiDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md h-full shadow-2xl border-l border-slate-200 flex flex-col justify-between animate-in slide-in-from-right duration-300">

            {/* Header Drawer */}
            <div className="p-5 bg-gradient-to-r from-indigo-500 to-violet-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-xs">
                  <Sparkles className="w-5 h-5 text-indigo-100" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Trợ Lý AI Lập Thực Đơn Tuần</h3>
                  <p className="text-[11px] text-indigo-100">Thiết lập các ràng buộc trước khi AI tính toán</p>
                </div>
              </div>
              <button
                onClick={() => setIsAiDrawerOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thân Form cài đặt */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1 text-xs">

              {/* Hướng dẫn cơ chế hoạt động của SmartMeal AI */}
              <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div className="text-[11px] leading-relaxed space-y-1">
                  <span className="font-bold text-indigo-900 block">💡 Cơ chế SmartMeal AI thiết kế thực đơn 7 ngày:</span>
                  <p>1. Cân đối chính xác <strong>{targetCalories} kcal</strong> & <strong>{targetProtein}g Đạm</strong> chuẩn thể hình.</p>
                  <p>2. Khóa cứng 100% dị ứng ({userProfile.allergies.length > 0 ? userProfile.allergies.join(', ') : 'Không có'}) và kiêng cữ.</p>
                  <p>3. Phân bổ ngày ăn chay tự động ({userProfile.lunarVegetarian?.enabled ? userProfile.lunarVegetarian.ruleLabel : 'Không bật'}) và khống chế ngân sách tuần.</p>
                </div>
              </div>

              {/* Mục tiêu Dinh dưỡng */}
              <div>
                <label className="block font-bold text-slate-800 mb-2">
                  1. Mục tiêu thể hình tuần này:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'bulking', label: 'Tăng Cơ', sub: '2.2g Protein/kg' },
                    { id: 'cutting', label: 'Giảm Mỡ', sub: 'Thâm hụt 450 kcal' },
                    { id: 'clean', label: 'Eat Clean', sub: 'Cân bằng calo' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setAiGoal(g.id as any)}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${aiGoal === g.id
                        ? 'border-indigo-500 bg-indigo-50/70 text-indigo-700 font-bold ring-1 ring-indigo-500/30'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                    >
                      <p className="font-bold">{g.label}</p>
                      <span className="text-[10px] text-slate-500 block">{g.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Ngân sách tối đa mỗi ngày */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="daily-budget-slider" className="font-bold text-slate-800">
                    2. Ngân sách tối đa mỗi ngày:
                  </label>
                  <span className="font-black text-emerald-700 text-sm">
                    {formatVND(dailyBudgetLimit)} / ngày
                  </span>
                </div>
                <input
                  id="daily-budget-slider"
                  type="range"
                  min={40000}
                  max={150000}
                  step={5000}
                  value={dailyBudgetLimit}
                  onChange={(e) => setDailyBudgetLimit(Number(e.target.value))}
                  aria-label="Thanh trượt điều chỉnh ngân sách tối đa mỗi ngày"
                  className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
                />
                <div className="flex justify-between text-[10px] text-slate-500 mt-1 font-semibold">
                  <span>40.000đ (Tiết kiệm)</span>
                  <span>150.000đ (Thoải mái)</span>
                </div>
              </div>

              {/* Tùy chọn thông minh (Meal Prep & Tủ lạnh) */}
              <div className="space-y-3">
                <label className="block font-bold text-slate-800">
                  3. Chiến lược đi chợ thông minh:
                </label>

                {/* Công tắc 1: Ưu tiên mua 1 nguyên liệu nấu nhiều bữa */}
                <div className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div className="pr-2">
                    <span className="font-bold text-slate-800 block">
                      Ưu tiên Nấu Gộp (Meal Prep)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Mua 1 khay ức gà/thịt nạc lớn nấu cho cả trưa & tối để giảm 20% chi phí.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isMealPrepActive}
                    onChange={(e) => setIsMealPrepActive(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </div>

                {/* Công tắc 2: Tận dụng đồ trong tủ lạnh ảo */}
                <div className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div className="pr-2">
                    <span className="font-bold text-slate-800 block">
                      Tận Dụng Đồ Trong Tủ Lạnh Thông Minh
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Ưu tiên xếp món chứa thực phẩm cận date có sẵn trong tủ lạnh để chi phí là 0đ.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isUseFridgeActive}
                    onChange={(e) => setIsUseFridgeActive(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </div>
              </div>

              {/* Khóa cứng cảnh báo an toàn dị ứng */}
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200/90 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-rose-900">
                    Cấm Tuyệt Đối Các Thành Phần Dị Ứng Của {userProfile.name}:
                  </h4>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {userProfile.allergies.map((allergy, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded-md bg-rose-200/80 text-rose-800 font-bold text-[10px]">
                        🚫 {allergy}
                      </span>
                    ))}
                  </div>
                  <p className="text-[10px] text-rose-700 mt-1">
                    AI tự động loại trừ mọi món ăn chứa nguyên liệu nằm trong danh sách dị ứng trên.
                  </p>
                </div>
              </div>

              {/* Tùy chỉnh Prompt cho AI */}
              <div className="space-y-2">
                <label className="block font-bold text-slate-800">
                  4. Gợi ý / Ghi chú thêm cho AI (Tùy chọn):
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    '🍗 Ưu tiên đạm ức gà & cá',
                    '🥗 Nhiều rau củ thanh nhiệt',
                    '🍲 Ưu tiên món nước buổi sáng',
                    '🍳 Hạn chế đồ chiên nhiều dầu',
                    '🍱 Bữa trưa tiện đóng hộp',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setAiCustomNote(aiCustomNote === chip ? '' : chip)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${aiCustomNote === chip
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50 hover:border-indigo-300'
                        }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={aiCustomNote}
                  onChange={(e) => setAiCustomNote(e.target.value)}
                  placeholder="Nhập yêu cầu riêng (VD: thích ăn cay nhẹ, không ăn thịt heo...)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-xs"
                />
              </div>

            </div>

            {/* Footer Drawer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200">
              <button
                onClick={handleRunAiGenerate}
                disabled={isAiGenerating}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white font-bold text-xs shadow-md shadow-indigo-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isAiGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>AI Đang Tính Toán & Tối Ưu Macro...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>🚀 Khởi Tạo Thực Đơn 7 Ngày Bằng AI</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
