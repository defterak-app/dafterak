import { describe, expect, it } from 'vitest';
import { formatMoney, formatPercent, parsePoundsToPiasters, piastersToPlainString } from '../core/money';

describe('تحويل المبالغ', () => {
  it('بيقرا الجنيهات ويحولها قروش', () => {
    expect(parsePoundsToPiasters('12')).toBe(1200);
    expect(parsePoundsToPiasters('12.5')).toBe(1250);
    expect(parsePoundsToPiasters('12.50')).toBe(1250);
    expect(parsePoundsToPiasters('0.75')).toBe(75);
  });

  it('بيقرا الأرقام العربية', () => {
    expect(parsePoundsToPiasters('١٥')).toBe(1500);
  });

  it('بيرفض المدخلات الغلط', () => {
    expect(parsePoundsToPiasters('')).toBeNull();
    expect(parsePoundsToPiasters('abc')).toBeNull();
    expect(parsePoundsToPiasters('-5')).toBeNull();
    expect(parsePoundsToPiasters('1.234')).toBeNull();
  });

  it('بيقص لأقرب قرشين مش بيضيع فلوس', () => {
    expect(parsePoundsToPiasters('1.999')).toBeNull();
    expect(parsePoundsToPiasters('1.99')).toBe(199);
  });

  it('بيطبع المبلغ بالقروش', () => {
    expect(piastersToPlainString(1250)).toBe('12.50');
    expect(piastersToPlainString(5)).toBe('0.05');
    expect(piastersToPlainString(0)).toBe('0.00');
  });

  it('بيطبع بفواصل الآلاف', () => {
    expect(formatMoney(123456789)).toBe('1,234,567.89');
    expect(formatMoney(123456789, 'latin', { cents: false })).toBe('1,234,567');
  });

  it('بيطبع بالأرقام العربية', () => {
    expect(formatMoney(1250, 'arabic')).toBe('١٢.٥٠');
  });

  it('بيطبع النسبة', () => {
    expect(formatPercent(2500)).toBe('25٪');
    expect(formatPercent(1750)).toBe('17.5٪');
  });

  it('المبالغ السالبة بتطلع بإشارة سالب على شمال الرقم', () => {
    // \u200E قبل السالب عشان الإشارة تفضل على الشمال في نص عربي
    expect(formatMoney(-1250)).toBe('\u200E-12.50');
  });
});
