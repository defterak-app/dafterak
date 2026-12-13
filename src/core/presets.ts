import type {
  CashModel, ExpenseType, IncomeModel, Piasters, ProfileRules, Settings, VehicleKind,
} from './types';

export const VEHICLES: { kind: VehicleKind; label: string }[] = [
  { kind: 'motorcycle', label: 'موتوسيكل' },
  { kind: 'car', label: 'عربية' },
  { kind: 'bike', label: 'عجلة' },
  { kind: 'walk', label: 'مشي' },
];

export const MODELS: { model: IncomeModel; label: string }[] = [
  {
    model: 'company_cash',
    label: 'كاش للشركة',
  },
  {
    model: 'commission',
    label: 'رحلة بعمولة',
  },
  {
    model: 'direct',
    label: 'مبلغ مباشر',
  },
];

export const EXPENSE_TYPES: {
  type: ExpenseType;
  label: string;
  vehicles: VehicleKind[] | 'all';
}[] = [
  { type: 'fuel', label: 'بنزين', vehicles: ['car', 'motorcycle'] },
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
  cashModel: 'custody',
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
    rules: { ...BASE_RULES, cashModel: 'debt', mode: 'percent', rateBp: 2500, cashCeiling: 250000, dailyGoal: 60000 },
  },
  {
    id: 'uber-moto',
    label: 'أوبر موتوسيكل',
    platform: 'أوبر',
    vehicle: 'motorcycle',
    model: 'commission',
    color: '#1F6FEB',
    rules: { ...BASE_RULES, cashModel: 'debt', mode: 'percent', rateBp: 2500, cashCeiling: 200000, dailyGoal: 45000 },
  },
  {
    id: 'didi-car',
    label: 'ديدي عربية',
    platform: 'ديدي',
    vehicle: 'car',
    model: 'commission',
    color: '#F5A623',
    rules: { ...BASE_RULES, cashModel: 'debt', mode: 'percent', rateBp: 2000, cashCeiling: 0, dailyGoal: 55000 },
  },
  {
    id: 'indrive-car',
    label: 'إن درايف عربية',
    platform: 'إن درايف',
    vehicle: 'car',
    model: 'commission',
    color: '#22C55E',
    rules: { ...BASE_RULES, cashModel: 'wallet', mode: 'percent', rateBp: 1000, cashCeiling: 0, dailyGoal: 55000 },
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
/**
 * المنصات اللي بتحاسب بنظام «الكاش فلوسي وأنا اللي عليّ فلوس للمنصة».
 * أوبر وأمثالها: بياخد الأجرة كلها كاش، وبعدين عليه حق المنصة،
 * والكارت بيتخصم منه أوتوماتيك، ولو الحساب بقى بالسالب بيقف لحد ما يسدد.
 */
const PLATFORM_DEBT = /أوبر|uber|كريم|careem|ديدي|didi|سويڤل|swvl/i;
const PLATFORM_WALLET = /إن ?درايف|indrive|إن-درايف/i;

export function cashModelForPlatform(platform: string, model?: IncomeModel): CashModel {
  if (PLATFORM_WALLET.test(platform)) return 'wallet';
  if (PLATFORM_DEBT.test(platform)) return 'debt';
  if (model === 'commission') return 'debt';
  return 'custody';
}

/**
 * حقائق المنصة اللي بنعرضها: بتتغير، وكل واحدة ليها مصدرها وتاريخ التأكد منها.
 * أي حاجة مش منشورة من المنصة نفسها مش موجودة هنا — بنسيبها للمستخدم يكتبها.
 */
export interface PlatformFacts {
  /** المنصة بتبعت إشعار رسمي بالمبلغ والميعاد؟ */
  sendsNotice: boolean;
  /** طرق السداد اللي المنصة نفسها معلنة، لو معلنة. */
  payMethods: string[];
  /** الحد الأدنى للشحن في المحفظة، لو المنصة معلناه. */
  minTopUp: Piasters;
  /** من فين المعلومة واتأكدت امتى. */
  source: string;
  checkedAt: string;
}

export const PLATFORM_FACTS: { match: RegExp; facts: PlatformFacts }[] = [
  {
    match: /أوبر|uber/i,
    facts: {
      sendsNotice: true,
      payMethods: ['فوري (كود ٧٨٨)', 'ميزة', 'ڤودافون كاش'],
      minTopUp: 0,
      source: 'صفحة أوبر للسواقين في مصر',
      checkedAt: 'ديسمبر ٢٠٢٦',
    },
  },
  {
    match: /إن ?درايف|indrive/i,
    facts: {
      sendsNotice: false,
      payMethods: ['كاش أو فوري', 'كارت', 'محفظة ميزة', 'تحويل بنكي'],
      minTopUp: 4000,
      source: 'صفحة إن درايف للسواقين في مصر',
      checkedAt: 'ديسمبر ٢٠٢٦',
    },
  },
  {
    // دي دي مش منزّلة ميعاد ولا طرق سداد للسواقين في مصر، فمفيش حاجة بنقولها من عندنا
    match: /ديدي|didi/i,
    facts: {
      sendsNotice: false,
      payMethods: [],
      minTopUp: 0,
      source: '',
      checkedAt: '',
    },
  },
];

export function platformFacts(platform: string): PlatformFacts | null {
  return PLATFORM_FACTS.find((item) => item.match.test(platform))?.facts ?? null;
}

/** الاختيار اللي المستخدم بيفهمه من غير شرح: الكاش بتاع مين. */
export const CASH_MODELS: { value: CashModel; label: string }[] = [
  { value: 'custody', label: 'كاش الشركة معايا وأسلّمه' },
  { value: 'debt', label: 'فلوسي وأنا اللي عليّ للمنصة' },
  { value: 'wallet', label: 'بدفع من رصيد مقدّم' },
];

/**
 * الرقم ده رقم المستخدم نفسه، مش رقم من الشركة.
 * أوبر بتحدد المبلغ والميعاد في الإشعار اللي بتبعته، والشركات بتحدد سقفها بنفسها.
 */
export function ceilingLabel(cashModel: CashModel): string {
  if (cashModel === 'wallet') return '';
  return cashModel === 'debt' ? 'خط تحذيري أنا اللي محدده' : 'سقف الكاش اللي أنا محدده';
}

export function ceilingHint(cashModel: CashModel): string {
  if (cashModel === 'wallet') return 'الرسم بيتخصم من رصيد مقدّم، فمفيش سقف كاش ولا دين.';
  return cashModel === 'debt'
    ? 'ده رقمك انت، مش رقم المنصة. المنصة هي اللي بتبعتلك إشعار بالمبلغ اللي عليك وميعاد السداد.'
    : 'ده رقمك انت اللي بتحب تسلّم عنده، مش قاعدة من الشركة.';
}

/** هل المنصة دي بتاعت «عليّ فلوس»؟ */
export function isDebtPlatform(platform: string): boolean {
  return PLATFORM_DEBT.test(platform);
}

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
