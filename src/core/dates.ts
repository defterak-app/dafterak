import type { DayKey } from './types';

export const DAY_NAMES = ['الحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
export const DAY_NAMES_FULL = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
export const MONTH_NAMES = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function dayKeyFromDate(d: Date): DayKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function dayKeyOf(ts: number): DayKey {
  return dayKeyFromDate(new Date(ts));
}

export function parseDayKey(day: DayKey): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function todayKey(now: number = Date.now()): DayKey {
  return dayKeyOf(now);
}

export function addDays(day: DayKey, delta: number): DayKey {
  const d = parseDayKey(day);
  d.setDate(d.getDate() + delta);
  return dayKeyFromDate(d);
}

export function addMonths(day: DayKey, delta: number): DayKey {
  const d = parseDayKey(day);
  const targetDay = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + delta);
  const daysInTarget = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(targetDay, daysInTarget));
  return dayKeyFromDate(d);
}

export function daysInMonth(day: DayKey): number {
  const d = parseDayKey(day);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export function startOfMonth(day: DayKey): DayKey {
  return `${day.slice(0, 7)}-01`;
}

export function endOfMonth(day: DayKey): DayKey {
  return `${day.slice(0, 7)}-${pad(daysInMonth(day))}`;
}

/** رقم اليوم في الأسبوع: 0 = الأحد. */
export function weekdayOf(day: DayKey): number {
  return parseDayKey(day).getDay();
}

/** أول يوم في أسبوع القبض اللي فيه التاريخ ده. */
export function weekStart(day: DayKey, settlementDay: number): DayKey {
  const wd = weekdayOf(day);
  const diff = (wd - ((settlementDay % 7) + 7) % 7 + 7) % 7;
  return addDays(day, -diff);
}

export function daysBetween(from: DayKey, to: DayKey): number {
  const a = parseDayKey(from).getTime();
  const b = parseDayKey(to).getTime();
  return Math.round((b - a) / 86400000);
}

export function rangeDays(from: DayKey, to: DayKey): DayKey[] {
  const out: DayKey[] = [];
  let cur = from;
  let guard = 0;
  while (cur <= to && guard < 1500) {
    out.push(cur);
    cur = addDays(cur, 1);
    guard++;
  }
  return out;
}

export function formatDayShort(day: DayKey, numerals: 'latin' | 'arabic' = 'latin'): string {
  const d = parseDayKey(day);
  const nums = (v: string) => (numerals === 'arabic' ? v.replace(/[0-9]/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]) : v);
  return `${nums(String(d.getDate()))} ${MONTH_NAMES[d.getMonth()]}`;
}

export function formatDayFull(day: DayKey, numerals: 'latin' | 'arabic' = 'latin'): string {
  const d = parseDayKey(day);
  const nums = (v: string) => (numerals === 'arabic' ? v.replace(/[0-9]/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]) : v);
  return `${DAY_NAMES_FULL[d.getDay()]} ${nums(String(d.getDate()))} ${MONTH_NAMES[d.getMonth()]} ${nums(String(d.getFullYear()))}`;
}

export function formatTime(ts: number, numerals: 'latin' | 'arabic' = 'latin'): string {
  const d = new Date(ts);
  let h = d.getHours();
  const suffix = h < 12 ? 'ص' : 'م';
  h = h % 12 || 12;
  const text = `${h}:${pad(d.getMinutes())} ${suffix}`;
  return numerals === 'arabic' ? text.replace(/[0-9]/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]) : text;
}

/** "النهاردة" / "امبارح" / التاريخ الكامل */
export function friendlyDay(day: DayKey, today: DayKey, numerals: 'latin' | 'arabic' = 'latin'): string {
  if (day === today) return 'النهاردة';
  if (day === addDays(today, -1)) return 'امبارح';
  if (day === addDays(today, 1)) return 'بكرة';
  return formatDayShort(day, numerals);
}

export function monthLabel(day: DayKey, numerals: 'latin' | 'arabic' = 'latin'): string {
  const d = parseDayKey(day);
  const year = numerals === 'arabic' ? String(d.getFullYear()).replace(/[0-9]/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]) : String(d.getFullYear());
  return `${MONTH_NAMES[d.getMonth()]} ${year}`;
}
