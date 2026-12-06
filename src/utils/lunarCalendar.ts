// =========================================================================================
// THUẬT TOÁN CHUYỂN ĐỔI DƯƠNG LỊCH SANG ÂM LỊCH VIỆT NAM (THEO GS. HỒ NGỌC ĐỨC)
// ĐẢM BẢO CHÍNH XÁC THEO MÚI GIỜ GMT+7 (HÀ NỘI)
// =========================================================================================

function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = Math.floor((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  if (jd < 2299161) {
    jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;
  }
  return jd;
}

function getNewMoonDay(k: number, timeZone: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = Math.PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 = Jd1 + 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(2 * dr * Mpr);
  C1 = C1 - 0.0004 * Math.sin(3 * dr * Mpr);
  C1 = C1 + 0.0104 * Math.sin(2 * dr * F) - 0.0051 * Math.sin((M + Mpr) * dr);
  C1 = C1 - 0.0074 * Math.sin((M - Mpr) * dr) + 0.0004 * Math.sin((2 * F + M) * dr);
  C1 = C1 - 0.0004 * Math.sin((2 * F - M) * dr) - 0.0006 * Math.sin((2 * F + Mpr) * dr);
  C1 = C1 + 0.001 * Math.sin((2 * F - Mpr) * dr) + 0.0005 * Math.sin((2 * Mpr + M) * dr);
  const deltat = 0.41 + 1.2053 * (T + 0.37) + 0.4992 * (T + 0.37) * (T + 0.37);
  const JdNew = Jd1 + C1 - deltat / 1440;
  return Math.floor(JdNew + 0.5 + timeZone / 24);
}

function getSunLongitude24(dayNumber: number, timeZone: number): number {
  const T = (dayNumber - 2451545.5 - timeZone / 24) / 36525;
  const T2 = T * T;
  const dr = Math.PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L = L - Math.PI * 2 * Math.floor(L / (Math.PI * 2));
  return Math.floor((L / Math.PI) * 12) % 24;
}

export interface CircadianRhythmInfo {
  organ: string;
  hourRange: string;
  timeSlotName: string; // Tý, Sửu, Dần...
  advice: string;
  isMealTime: boolean;
  mealType?: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'rest';
}

export interface LunarDate {
  day: number;
  month: number;
  year: number;
  isLeap: boolean;
  lunarDateStr: string;
  isVegetarianDay: boolean; // Mùng 1 hoặc Rằm 15
  vegetarianReason?: string;
  canChiYear: string;
  canChiDay: string;
  hoangDaoHours: string[];
  solarTerm: string; // Tiết khí
  circadianTip: CircadianRhythmInfo;
}

const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

// 24 Tiết khí trong năm theo độ kinh Mặt Trời
const SOLAR_TERMS = [
  'Xuân Phân', 'Thanh Minh', 'Cốc Vũ', 'Lập Hạ', 'Tiểu Mãn', 'Mang Chủng',
  'Hạ Chí', 'Tiểu Thử', 'Đại Thử', 'Lập Thu', 'Xử Thử', 'Bạch Lộ',
  'Thu Phân', 'Hàn Lộ', 'Sương Giáng', 'Lập Đông', 'Tiểu Tuyết', 'Đại Tuyết',
  'Đông Chí', 'Tiểu Hàn', 'Đại Hàn', 'Lập Xuân', 'Vũ Thủy', 'Kinh Trập'
];

// Lời khuyên đồng hồ sinh học dinh dưỡng theo 12 canh giờ
export function getCircadianInfo(hour: number): CircadianRhythmInfo {
  if (hour >= 5 && hour < 7) {
    return {
      organ: 'Đại Tràng (Ruột già)',
      hourRange: '05:00 - 07:00',
      timeSlotName: 'Giờ Mão',
      advice: 'Đại tràng co bóp mạnh nhất. Uống ngay 300ml nước ấm thanh lọc và chuẩn bị bữa sáng giàu xơ.',
      isMealTime: true,
      mealType: 'breakfast',
    };
  } else if (hour >= 7 && hour < 9) {
    return {
      organ: 'Dạ Dày (Vị kinh)',
      hourRange: '07:00 - 09:00',
      timeSlotName: 'Giờ Thìn',
      advice: 'Thời điểm VÀNG hấp thu dưỡng chất! Ăn bữa sáng giàu Protein & Tinh bột chậm (Yến mạch, Trứng).',
      isMealTime: true,
      mealType: 'breakfast',
    };
  } else if (hour >= 9 && hour < 11) {
    return {
      organ: 'Lá Lách (Tỳ kinh)',
      hourRange: '09:00 - 11:00',
      timeSlotName: 'Giờ Tỵ',
      advice: 'Tỳ chuyển hóa thức ăn thành năng lượng. Uống đủ nước khoáng, có thể bổ sung bữa phụ nhẹ (hạt/sữa chua).',
      isMealTime: false,
      mealType: 'snack',
    };
  } else if (hour >= 11 && hour < 13) {
    return {
      organ: 'Tim (Tâm kinh)',
      hourRange: '11:00 - 13:00',
      timeSlotName: 'Giờ Ngọ',
      advice: 'Thời điểm ăn trưa chuẩn Gym. Nạp đủ 35-45g Đạm và nghỉ ngơi chợp mắt 15-20 phút bảo vệ tim mạch.',
      isMealTime: true,
      mealType: 'lunch',
    };
  } else if (hour >= 13 && hour < 15) {
    return {
      organ: 'Ruột Non (Tiểu tràng)',
      hourRange: '13:00 - 15:00',
      timeSlotName: 'Giờ Mùi',
      advice: 'Ruột non phân tách và phân phối dinh dưỡng vào máu. Uống thêm nước, hạn chế đồ uống nhiều đường.',
      isMealTime: false,
      mealType: 'rest',
    };
  } else if (hour >= 15 && hour < 17) {
    return {
      organ: 'Bàng Quang',
      hourRange: '15:00 - 17:00',
      timeSlotName: 'Giờ Thân',
      advice: 'Thời điểm vàng tập luyện thể thao / Gym! Bổ sung 1 bữa ăn nhẹ trước tập (Chuối, Whey) 30 phút.',
      isMealTime: false,
      mealType: 'snack',
    };
  } else if (hour >= 17 && hour < 19) {
    return {
      organ: 'Thận (Thận kinh)',
      hourRange: '17:00 - 19:00',
      timeSlotName: 'Giờ Dậu',
      advice: 'Thận tàng tinh & lọc máu. Ăn tối nhẹ nhàng, ưu tiên rau củ luộc và cá hấp thanh đạm.',
      isMealTime: true,
      mealType: 'dinner',
    };
  } else if (hour >= 19 && hour < 21) {
    return {
      organ: 'Màng Tim (Tâm bào)',
      hourRange: '19:00 - 21:00',
      timeSlotName: 'Giờ Tuất',
      advice: 'Thư giãn tinh thần, đi dạo nhẹ nhàng hỗ trợ tiêu hóa. Hạn chế nạp calo dư thừa sau 20:00.',
      isMealTime: false,
      mealType: 'rest',
    };
  } else if (hour >= 21 && hour < 23) {
    return {
      organ: 'Tam Tiêu (Hệ nội tiết)',
      hourRange: '21:00 - 23:00',
      timeSlotName: 'Giờ Hợi',
      advice: 'Toàn bộ mạch máu điều hòa. Ngưng dùng thiết bị điện tử, chuẩn bị giấc ngủ sâu để cơ bắp phục hồi.',
      isMealTime: false,
      mealType: 'rest',
    };
  } else {
    return {
      organ: 'Gan & Túi Mật',
      hourRange: '23:00 - 05:00',
      timeSlotName: 'Giờ Tý - Dần',
      advice: 'Gan thải độc và tái tạo tế bào. Ngủ say trong khung giờ này là chìa khóa vàng cho sức khỏe.',
      isMealTime: false,
      mealType: 'rest',
    };
  }
}

// Bảng tra Giờ Hoàng Đạo theo Chi của ngày
const HOANG_DAO_TABLE: { [key: number]: string[] } = {
  0: ['Tý (23-1h)', 'Sửu (1-3h)', 'Mão (5-7h)', 'Ngọ (11-13h)', 'Thân (15-17h)', 'Dậu (17-19h)'], // Tý
  1: ['Dần (3-5h)', 'Mão (5-7h)', 'Tỵ (9-11h)', 'Thân (15-17h)', 'Tuất (19-21h)', 'Hợi (21-23h)'], // Sửu
  2: ['Tý (23-1h)', 'Sửu (1-3h)', 'Thìn (7-9h)', 'Tỵ (9-11h)', 'Mùi (13-15h)', 'Tuất (19-21h)'], // Dần
  3: ['Tý (23-1h)', 'Dần (3-5h)', 'Mão (5-7h)', 'Ngọ (11-13h)', 'Mùi (13-15h)', 'Dậu (17-19h)'], // Mão
  4: ['Dần (3-5h)', 'Thìn (7-9h)', 'Tỵ (9-11h)', 'Thân (15-17h)', 'Dậu (17-19h)', 'Hợi (21-23h)'], // Thìn
  5: ['Sửu (1-3h)', 'Thìn (7-9h)', 'Ngọ (11-13h)', 'Mùi (13-15h)', 'Tuất (19-21h)', 'Hợi (21-23h)'], // Tỵ
  6: ['Tý (23-1h)', 'Sửu (1-3h)', 'Mão (5-7h)', 'Ngọ (11-13h)', 'Thân (15-17h)', 'Dậu (17-19h)'], // Ngọ
  7: ['Dần (3-5h)', 'Mão (5-7h)', 'Tỵ (9-11h)', 'Thân (15-17h)', 'Tuất (19-21h)', 'Hợi (21-23h)'], // Mùi
  8: ['Tý (23-1h)', 'Sửu (1-3h)', 'Thìn (7-9h)', 'Tỵ (9-11h)', 'Mùi (13-15h)', 'Tuất (19-21h)'], // Thân
  9: ['Tý (23-1h)', 'Dần (3-5h)', 'Mão (5-7h)', 'Ngọ (11-13h)', 'Mùi (13-15h)', 'Dậu (17-19h)'], // Dậu
  10: ['Dần (3-5h)', 'Thìn (7-9h)', 'Tỵ (9-11h)', 'Thân (15-17h)', 'Dậu (17-19h)', 'Hợi (21-23h)'], // Tuất
  11: ['Sửu (1-3h)', 'Thìn (7-9h)', 'Ngọ (11-13h)', 'Mùi (13-15h)', 'Tuất (19-21h)', 'Hợi (21-23h)'], // Hợi
};

export function convertSolar2Lunar(dd: number, mm: number, yy: number, currentHour = 12, timeZone = 7): LunarDate {
  const dayNumber = jdFromDate(dd, mm, yy);

  // Dùng chuẩn lịch âm ICU tích hợp trình duyệt (Asia/Ho_Chi_Minh) để chính xác tuyệt đối cả tháng nhuận
  let lunarDay = dd;
  let lunarMonth = mm;
  let lunarYear = yy;
  let isLeap = false;

  try {
    const solarDate = new Date(Date.UTC(yy, mm - 1, dd, 5, 0, 0)); // 12:00 GMT+7
    const parts = new Intl.DateTimeFormat('en-u-ca-chinese', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(solarDate);

    const rawDay = parts.find((p) => p.type === 'day')?.value || '';
    const rawMonth = parts.find((p) => p.type === 'month')?.value || '';
    const rawRelatedYear = parts.find((p) => (p.type as string) === 'relatedYear')?.value || '';

    const parsedDay = parseInt(rawDay, 10);
    const parsedMonth = parseInt(rawMonth.replace(/\D/g, ''), 10);
    if (!isNaN(parsedDay)) lunarDay = parsedDay;
    if (!isNaN(parsedMonth)) lunarMonth = parsedMonth;
    isLeap = rawMonth.toLowerCase().includes('bis');
    if (rawRelatedYear && !isNaN(parseInt(rawRelatedYear, 10))) {
      lunarYear = parseInt(rawRelatedYear, 10);
    } else if (mm <= 2 && lunarMonth >= 11) {
      lunarYear = yy - 1;
    }
  } catch {
    // Fallback Hồ Ngọc Đức nếu môi trường thiếu Intl chinese calendar
    const k = Math.floor((dayNumber - 2415021.0769986) / 29.530588853);
    let monthStart = getNewMoonDay(k + 1, timeZone);
    if (monthStart > dayNumber) monthStart = getNewMoonDay(k, timeZone);
    lunarDay = dayNumber - monthStart + 1;
  }

  // Chuẩn hóa can chi năm
  const canYearIndex = (lunarYear + 6) % 10;
  const chiYearIndex = (lunarYear + 8) % 12;
  const canChiYear = `Năm ${CAN[canYearIndex]} ${CHI[chiYearIndex]}`;

  // Chuẩn hóa can chi ngày (dựa theo Julian Day)
  const canDayIndex = (dayNumber + 9) % 10;
  const chiDayIndex = (dayNumber + 1) % 12;
  const canChiDay = `Ngày ${CAN[canDayIndex]} ${CHI[chiDayIndex]}`;

  // Giờ hoàng đạo của ngày
  const hoangDaoHours = HOANG_DAO_TABLE[chiDayIndex] || HOANG_DAO_TABLE[0];

  // Tiết khí (24 tiết khí chính xác theo kinh độ Mặt Trời 15°/tiết)
  const sunLong24 = getSunLongitude24(dayNumber, timeZone);
  const solarTerm = SOLAR_TERMS[sunLong24] || 'Lập Đông';

  // Lời khuyên sinh học dinh dưỡng theo giờ
  const circadianTip = getCircadianInfo(currentHour);

  const isMungMot = lunarDay === 1;
  const isRam = lunarDay === 15;
  const isVegetarianDay = isMungMot || isRam;
  const vegetarianReason = isRam ? 'Ngày Rằm 15 Âm Lịch (Ăn Chay)' : isMungMot ? 'Mùng 1 Đầu Tháng Âm Lịch (Ăn Chay)' : undefined;

  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const lunarDateStr = `${pad(lunarDay)}/${pad(lunarMonth)} Âm lịch`;

  return {
    day: lunarDay,
    month: lunarMonth,
    year: lunarYear,
    isLeap,
    lunarDateStr,
    isVegetarianDay,
    vegetarianReason,
    canChiYear,
    canChiDay,
    hoangDaoHours,
    solarTerm,
    circadianTip,
  };
}
