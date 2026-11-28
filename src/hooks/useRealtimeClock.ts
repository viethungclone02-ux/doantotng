import { useState, useEffect } from 'react';
import { convertSolar2Lunar, LunarDate } from '../utils/lunarCalendar';

export interface RealtimeClockData {
  timeStr: string;        // E.g. "14:55:20"
  shortTimeStr: string;   // E.g. "14:55"
  solarDateStr: string;   // E.g. "Chủ Nhật, 15/11/2026"
  shortDateStr: string;   // E.g. "15/11"
  dayOfWeek: string;      // E.g. "Chủ Nhật"
  shortDayOfWeek: string; // E.g. "CN", "T2"
  formattedDate: string;  // E.g. "15/11/2026"
  lunar: LunarDate;
  rawDate: Date;
}

const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const SHORT_WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function useRealtimeClock(): RealtimeClockData {
  const [now, setNow] = useState<Date>(new Date());

  useEffect(() => {
    // Cập nhật từng giây theo thời gian thực
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const timeStr = `${hours}:${minutes}:${seconds}`;
  const shortTimeStr = `${hours}:${minutes}`;

  const dayOfWeek = WEEKDAYS[now.getDay()];
  const shortDayOfWeek = SHORT_WEEKDAYS[now.getDay()];
  const dd = now.getDate();
  const mm = now.getMonth() + 1;
  const yyyy = now.getFullYear();

  const shortDateStr = `${String(dd).padStart(2, '0')}/${String(mm).padStart(2, '0')}`;
  const formattedDate = `${shortDateStr}/${yyyy}`;
  const solarDateStr = `${dayOfWeek}, ${formattedDate}`;

  const lunar = convertSolar2Lunar(dd, mm, yyyy, now.getHours());

  return {
    timeStr,
    shortTimeStr,
    solarDateStr,
    shortDateStr,
    dayOfWeek,
    shortDayOfWeek,
    formattedDate,
    lunar,
    rawDate: now,
  };
}
