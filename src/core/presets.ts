import type {
  ExpenseType, IncomeModel, ProfileRules, Settings, VehicleKind,
} from './types';

export const VEHICLES: { kind: VehicleKind; label: string; hint: string }[] = [
  { kind: 'motorcycle', label: 'موتوسيكل', hint: 'أسرع في الزحمة' },
  { kind: 'car', label: 'عربية', hint: 'تكييف وشنطة' },
  { kind: 'bike', label: 'عجلة', hint: 'من غير بنزين' },
  { kind: 'walk', label: 'مشي', hint: 'دليفري قريب' },
];

export const MODELS: { model: IncomeModel; label: string; hint: string; example: string }[] = [
  {
    model: 'company_cash',
    label: 'كاش للشركة',
    hint: 'بتاخد الكاش من العميل وتسلمه للشركة، وليك مبلغ ثابت أو نسبة على كل أوردر',
    example: 'زي دليفري المطاعم',
  },
  {
    model: 'commission',
    label: 'رحلة بعمولة',
    hint: 'الرحلة بقيمة، والمنصة بتاخد نسبة منها، والكاش أو الكارت بيعدي عليك',
    example: 'زي تطبيقات النقل',
  },
  {
    model: 'direct',
    label: 'مبلغ مباشر',
    hint: 'اللي بتقبضه كله ليك، مفيش عمولة',
    example: 'شغل حر أو عميل مباشر',
  },
];

export const EXPENSE_TYPES: {
  type: ExpenseType;
  label: string;
  vehicles: VehicleKind[] | 'all';
  hint?: string;
}[] = [
  { type: 'fuel', label: 'بنزين', vehicles: ['car', 'motorcycle'], hint: 'اكتب اللترات لو عايز تحسب الاستهلاك' },
  { type: 'oil', label: 'زيت', vehicles: ['car', 'motorcycle'] },
  { type: 'maintenance', label: 'صيانة', vehicles: ['car', 'motorcycle', 'bike'] },
  { type: 'wash', label: 'غسيل', vehicles: ['car', 'motorcycle', 'bike'] },
  { type: 'parts', label: 'قطع غيار', vehicles: ['car', 'motorcycle', 'bike'] },
  { type: 'installment', label: 'قسط', vehicles: 'all' },
  { type: 'insurance', label: 'تأمين ورخصة', vehicles: ['car', 'motorcycle'] },
  { type: 'parking', label: 'باركينج وطرق', vehicles: ['car', 'motorcycle'] },
  { type: 'phone', label: 'موبايل ونت', vehicles: 'all' },
  { type: 'fines', label: 'مخالفات', vehicles: 'all' },
  { type: 'other', label: 'حاجة تانية', vehicles: 'all' },
];

export function expenseTypesFor(vehicle: VehicleKind) {
  return EXPENSE_TYPES.filter((e) => e.vehicles === 'all' || e.vehicles.includes(vehicle));
}

export function expenseLabel(type: ExpenseType): string {
  return EXPENSE_TYPES.find((e) => e.type === type)?.label ?? 'مصروف';
}

export const DEFAULT_FIELDS: ProfileRules['fields'] = {
  tips: true,
  waiting: false,
  bonus: true,
  roadFee: false,
  companyDiscount: false,
};

export const BASE_RULES: ProfileRules = {
  mode: 'fixed',
  fixedFee: 0,
  rateBp: 0,
  cashCeiling: 0,
  dailyGoal: 0,
  settlementDay: 0,
  fields: { ...DEFAULT_FIELDS },
};

export interface Preset {
  id: string;
  label: string;
  platform: string;
  vehicle: VehicleKind;
  model: IncomeModel;
  color: string;
  rules: ProfileRules;
}

/**
 * الـ presets دي قيم افتراضية بس، مش قواعد منصات.
 * كل رقم فيها المستخدم يقدر يغيّره من الإعدادات، والتطبيق مش بيفترض أي قاعدة رسمية.
 */
export const PRESETS: Preset[] = [
  {
    id: 'uber-car',
    label: 'أوبر عربية',
    platform: 'أوبر',
    vehicle: 'car',
    model: 'commission',
    color: '#1F6FEB',
    rules: { ...BASE_RULES, mode: 'percent', rateBp: 2500, cashCeiling: 250000, dailyGoal: 60000 },
  },
  {
    id: 'uber-moto',
    label: 'أوبر موتوسيكل',
    platform: 'أوبر',
    vehicle: 'motorcycle',
    model: 'commission',
    color: '#1F6FEB',
    rules: { ...BASE_RULES, mode: 'percent', rateBp: 2500, cashCeiling: 200000, dailyGoal: 45000 },
  },
  {
    id: 'talabat-moto',
    label: 'طلبات موتوسيكل',
    platform: 'طلبات',
    vehicle: 'motorcycle',
    model: 'company_cash',
    color: '#F26A21',
    rules: { ...BASE_RULES, mode: 'fixed', fixedFee: 0, cashCeiling: 250000, dailyGoal: 40000 },
  },
  {
    id: 'talabat-bike',
    label: 'طلبات عجلة',
    platform: 'طلبات',
    vehicle: 'bike',
    model: 'company_cash',
    color: '#F26A21',
    rules: { ...BASE_RULES, mode: 'fixed', fixedFee: 0, cashCeiling: 150000, dailyGoal: 30000 },
  },
  {
    id: 'delivery-general',
    label: 'دليفري عام',
    platform: 'شركة توصيل',
    vehicle: 'motorcycle',
    model: 'company_cash',
    color: '#0F9D74',
    rules: { ...BASE_RULES, mode: 'fixed', fixedFee: 0, cashCeiling: 200000, dailyGoal: 35000 },
  },
  {
    id: 'freelance',
    label: 'شغل حر',
    platform: 'شغل حر',
    vehicle: 'motorcycle',
    model: 'direct',
    color: '#7C5CFF',
    rules: { ...BASE_RULES, mode: 'fixed', fixedFee: 0, cashCeiling: 0, dailyGoal: 0, fields: { ...DEFAULT_FIELDS, bonus: false } },
  },
];

export const PROFILE_COLORS = ['#0F9D74', '#1F6FEB', '#F26A21', '#7C5CFF', '#C2410C', '#0E7490', '#BE185D'];

export function defaultSettings(): Settings {
  return {
    id: 'app',
    theme: 'auto',
    numerals: 'latin',
    fontScale: 1,
    pinHash: null,
    pinSalt: null,
    onboarded: false,
    activeProfileId: null,
    lastBackupAt: null,
    backupReminderDays: 14,
    lastClosedDay: null,
    closedDays: [],
    schemaVersion: 1,
  };
}

/**
 * كل منصة ليها المركبات اللي بتشتغل بيها فعلاً.
 * المنصة غير المعروفة بتاخد الكل، لأن المستخدم هو اللي عارف شغله.
 */
const PLATFORM_VEHICLES: { match: RegExp; vehicles: VehicleKind[] }[] = [
  { match: /أوبر|uber/i, vehicles: ['car', 'motorcycle'] },
  {
    match: /طلبات|talabat|deliveroo|elmenus|breadfast|أوتلوب|otlob|مطعم|restaurant|food/i,
    vehicles: ['motorcycle', 'bike', 'walk'],
  },
  {
    match: /توصيل|دليفري|delivery|courier|شحن|بريد/i,
    vehicles: ['car', 'motorcycle', 'bike', 'walk'],
  },
];

export const ALL_VEHICLES: VehicleKind[] = ['car', 'motorcycle', 'bike', 'walk'];

export function vehiclesForPlatform(platform: string): VehicleKind[] {
  const name = (platform || '').trim();
  if (!name) return ALL_VEHICLES;
  const hit = PLATFORM_VEHICLES.find((row) => row.match.test(name));
  return hit ? hit.vehicles : ALL_VEHICLES;
}

export function vehiclesForPreset(preset: Preset | null | undefined): VehicleKind[] {
  if (!preset) return ALL_VEHICLES;
  return vehiclesForPlatform(preset.platform);
}

export function vehicleOptions(vehicles: VehicleKind[]) {
  return VEHICLES.filter((item) => vehicles.includes(item.kind));
}
