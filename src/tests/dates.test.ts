import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, daysInMonth, endOfMonth, startOfMonth, weekStart, weekdayOf } from '../core/dates';

describe('التواريخ', () => {
  it('بيضيف أيام عبر حدود الشهر والسنة', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('سنة كبيسة', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('بداية ونهاية الشهر', () => {
    expect(startOfMonth('2026-12-13')).toBe('2026-12-01');
    expect(endOfMonth('2026-12-13')).toBe('2026-12-31');
    expect(daysInMonth('2026-02-10')).toBe(28);
  });

  it('أسبوع القبض بيبدأ من اليوم المحدد', () => {
    // 2026-12-13 حد
    expect(weekdayOf('2026-12-13')).toBe(0);
    expect(weekStart('2026-12-15', 0)).toBe('2026-12-13');
    expect(weekStart('2026-12-15', 6)).toBe('2026-12-12');
  });

  it('فرق الأيام', () => {
    expect(daysBetween('2026-12-01', '2026-12-31')).toBe(30);
  });

  it('شهر بحادي وتلاتين مش بيضيع اليوم', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
  });
});
