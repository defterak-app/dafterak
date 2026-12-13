import type { NumeralStyle, Piasters } from './types';

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(input: string): string {
  return input.replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]);
}

/** 1250 -> "12.50" */
export function piastersToPlainString(p: Piasters): string {
  const neg = p < 0;
  const abs = Math.abs(Math.round(p));
  const pounds = Math.floor(abs / 100);
  const cents = abs % 100;
  return `${neg ? '-' : ''}${pounds}.${String(cents).padStart(2, '0')}`;
}

export function formatMoney(p: Piasters, numerals: NumeralStyle = 'latin', opts?: { cents?: boolean }): string {
  const showCents = opts?.cents ?? true;
  const neg = p < 0;
  const abs = Math.abs(Math.round(p));
  const pounds = Math.floor(abs / 100);
  const cents = abs % 100;
  const poundsStr = pounds.toLocaleString('en-US');
  const raw = showCents ? `${poundsStr}.${String(cents).padStart(2, '0')}` : poundsStr;
  // علامة السالب لازم تفضل على شمال الرقم حتى في سياق عربي من اليمين للشمال
  const withSign = neg ? `\u200E-${raw}` : raw;
  return numerals === 'arabic' ? toArabicDigits(withSign) : withSign;
}

/** مبلغ في جملة: السالب بيتقرأ بكلمة «ناقص» قبل الرقم، زي ما بنقولها */
export function formatMoneyLabel(p: Piasters, numerals: NumeralStyle = 'latin', opts?: { cents?: boolean }): string {
  if (p < 0) return `ناقص ${formatMoney(-p, numerals, opts)}`;
  return formatMoney(p, numerals, opts);
}

/** مبلغ مختصر للأرقام الكبيرة: 12,500 */
export function formatMoneyShort(p: Piasters, numerals: NumeralStyle = 'latin'): string {
  const pounds = Math.round(Math.abs(p) / 100);
  const sign = p < 0 ? '\u200E-' : '';
  const raw = `${sign}${pounds.toLocaleString('en-US')}`;
  return numerals === 'arabic' ? toArabicDigits(raw) : raw;
}

/** تحويل إدخال المستخدم لجنيهات إلى قروش. بيرجع null لو مش رقم صالح. */
export function parsePoundsToPiasters(input: string): Piasters | null {
  if (input == null) return null;
  let s = String(input).trim();
  if (!s) return null;
  // أرقام عربية إلى لاتينية
  s = s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
  s = s.replace(/[٫،]/g, '.').replace(/,/g, '');
  if (!/^\d*(\.\d{0,2})?$/.test(s)) return null;
  if (s === '' || s === '.') return null;
  const [intPart, fracPartRaw = ''] = s.split('.');
  const fracPart = (fracPartRaw + '00').slice(0, 2);
  const piasters = Number(intPart || '0') * 100 + Number(fracPart);
  if (!Number.isFinite(piasters) || piasters < 0) return null;
  return piasters;
}

export function formatPercent(bp: number, numerals: NumeralStyle = 'latin'): string {
  const value = bp / 100;
  const text = Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0$/, '');
  return `${numerals === 'arabic' ? toArabicDigits(text) : text}٪`;
}

/** 90 -> "ساعة ونص"، 45 -> "45 دقيقة" */
export function formatMinutes(minutes: number, numerals: NumeralStyle = 'latin'): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  const n = (v: string) => (numerals === 'arabic' ? toArabicDigits(v) : v);
  if (h === 0) return `${n(String(rest))} دقيقة`;
  if (rest === 0) return `${n(String(h))} ساعة`;
  return `${n(String(h))} س ${n(String(rest))} د`;
}

export function formatKm(km: number, numerals: NumeralStyle = 'latin'): string {
  const rounded = Math.round(km * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${numerals === 'arabic' ? toArabicDigits(text) : text} كم`;
}

export function clampMoney(p: Piasters): Piasters {
  return Math.max(0, Math.round(p || 0));
}
