/** كل المبالغ في التطبيق بالقروش (أعداد صحيحة). 1 جنيه = 100 قرش. */
export type Piasters = number;

/** مفتاح اليوم بصيغة YYYY-MM-DD بالتوقيت المحلي للجهاز. */
export type DayKey = string;

export type VehicleKind = 'car' | 'motorcycle' | 'bike' | 'walk';

/** نماذج الدخل الثلاثة. */
export type IncomeModel = 'company_cash' | 'commission' | 'direct';

export type PaymentKind = 'cash' | 'card';

/**
 * مين صاحب الكاش اللي في إيد السواق.
 * - أمانة (custody): كاش الشركة معاه وهو اللي بيسلّمه، زي دليفري المطاعم.
 * - عليه فلوس (debt): الكاش فلوسه، وهو اللي عليه حق المنصة، زي أوبر.
 */
export type CashModel = 'custody' | 'debt' | 'wallet';

/** طريقة حساب نصيب المنصة من الأوردر. */
export type CutMode = 'fixed' | 'percent';

export interface CutRule {
  mode: CutMode;
  /** مبلغ ثابت لكل أوردر بالقروش (يُستخدم مع mode = fixed). */
  fixedFee: Piasters;
  /** نسبة المنصة بنقاط الأساس: 2500 = 25٪. */
  rateBp: number;
}

export interface ProfileFields {
  tips: boolean;
  waiting: boolean;
  bonus: boolean;
  roadFee: boolean;
  companyDiscount: boolean;
}

export interface ProfileRules extends CutRule {
  /** مين صاحب الكاش اللي في إيده — بيغيّر معنى الحد اللي تحت. */
  cashModel: CashModel;
  /**
   * الحد: في نموذج الأمانة هو أقصى كاش شركة معاه،
   * وفي نموذج الدين هو أقصى مبلغ عليه قبل ما الحساب يقف. 0 = من غير حد.
   */
  cashCeiling: Piasters;
  /** هدف الدخل اليومي بالقروش، 0 = بدون هدف. */
  dailyGoal: Piasters;
  /** يوم القبض/التسوية: 0 = الأحد ... 6 = السبت. */
  settlementDay: number;
  fields: ProfileFields;
}

export interface Profile {
  id: string;
  name: string;
  /** اسم المنصة كما كتبه المستخدم، مثال: أوبر، طلبات، شغل حر. */
  platform: string;
  vehicle: VehicleKind;
  model: IncomeModel;
  color: string;
  rules: ProfileRules;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

/**
 * لقطة قواعد الدخل وقت تسجيل الأوردر.
 * بنحفظها مع الأوردر عشان تغيير النسبة أو المبلغ بعد كده
 * ميعيدش كتابة حساب أوردرات قديمة.
 */
export interface TxnRuleSnapshot extends CutRule {
  model: IncomeModel;
  /** نموذج الكاش وقت تسجيل الأوردر — بيحدد الفلوس دي بتتحسب إزاي. */
  cashModel?: CashModel;
}

export interface Txn {
  id: string;
  profileId: string;
  ts: number;
  day: DayKey;
  /** اللي دفعه العميل قبل أي خصم. */
  gross: Piasters;
  payment: PaymentKind;
  tip: Piasters;
  waiting: Piasters;
  /** حوافز المنصة: بتتحسب لي، بس مش كاش في إيدي. */
  bonus: Piasters;
  /** رسوم طريق أو باركينج دفعتها من جيبي. */
  roadFee: Piasters;
  /** خصم الشركة على الأوردر نفسه. */
  companyDiscount: Piasters;
  distanceKm: number | null;
  minutes: number | null;
  note: string;
  shiftId: string | null;
  rule: TxnRuleSnapshot;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export type ExpenseType =
  | 'fuel'
  | 'oil'
  | 'maintenance'
  | 'wash'
  | 'parts'
  | 'installment'
  | 'insurance'
  | 'parking'
  | 'phone'
  | 'fines'
  | 'other';

export interface Expense {
  id: string;
  profileId: string | null;
  type: ExpenseType;
  amount: Piasters;
  ts: number;
  day: DayKey;
  note: string;
  /** لترات البنزين، لو المصروف بنزين. */
  liters: number | null;
  /** قراءة العداد وقت المصروف، لو موجودة. */
  odometerKm: number | null;
  /** صورة الإيصال كـ data URL محفوظة على الجهاز فقط. */
  receipt: string | null;
  /** لو المصروف اتولد من مصروف متكرر. */
  recurringId: string | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface RecurringExpense {
  id: string;
  profileId: string | null;
  type: ExpenseType;
  amount: Piasters;
  /** يوم الشهر 1..28. */
  dayOfMonth: number;
  startDay: DayKey;
  endDay: DayKey | null;
  note: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Deduction {
  id: string;
  profileId: string;
  amount: Piasters;
  reason: string;
  day: DayKey;
  ts: number;
  proof: string | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

/**
 * حركة فلوس مع الشركة أو المنصة:
 * - handover: تسليم كاش الشركة.
 * - receivable: مستحقات لسه ماوصلتش (كارت).
 * - platform_payment: دفعة سددتها للمنصة (نموذج الدين).
 * - wallet_topup: شحن رصيد مقدّم (نموذج المحفظة).
 * - fee_refund: رد رسم اتخصم من الرصيد (رحلة مااتمتش).
 * - debt_notice: إشعار رسمي من المنصة بالمبلغ اللي عليك وميعاده.
 * - rebate: حافز أو بونص نزل لي، مش عمولة أقل.
 */
export type SettlementKind =
  | 'handover'
  | 'receivable'
  | 'platform_payment'
  | 'wallet_topup'
  | 'fee_refund'
  | 'debt_notice'
  | 'rebate';

export interface Settlement {
  id: string;
  profileId: string;
  kind: SettlementKind;
  amount: Piasters;
  day: DayKey;
  ts: number;
  /** تاريخ التسوية المتوقع للمستحقات. */
  expectedDay: DayKey | null;
  /** وقت الاستلام الفعلي، null يعني لسه معلّق. */
  receivedAt: number | null;
  /** طريقة الشحن في المحفظة: كاش/فوري، كارت، محفظة ميزة، تحويل بنكي. */
  method?: string;
  /** الحد الأدنى اللي المنصة سمحت بيه في إشعارها (نموذج الدين). */
  minimum?: Piasters;
  note: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface Shift {
  id: string;
  profileId: string;
  startAt: number;
  endAt: number | null;
  note: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface Vehicle {
  id: string;
  profileId: string;
  kind: VehicleKind;
  name: string;
  odometerKm: number;
  createdAt: number;
  updatedAt: number;
}

export type MaintenanceKind = 'oil' | 'tires' | 'brakes' | 'license' | 'chain' | 'other';

export interface Maintenance {
  id: string;
  vehicleId: string;
  profileId: string;
  kind: MaintenanceKind;
  /** تذكير بالكيلومتر. */
  dueKm: number | null;
  /** تذكير بالتاريخ. */
  dueDay: DayKey | null;
  lastDoneKm: number | null;
  lastDoneDay: DayKey | null;
  note: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
}

export type ThemeMode = 'light' | 'dark' | 'auto';
export type NumeralStyle = 'latin' | 'arabic';

export interface Settings {
  id: 'app';
  theme: ThemeMode;
  numerals: NumeralStyle;
  fontScale: number;
  pinHash: string | null;
  pinSalt: string | null;
  onboarded: boolean;
  activeProfileId: string | null;
  lastBackupAt: number | null;
  backupReminderDays: number;
  /** آخر يوم تم إقفاله. */
  lastClosedDay: DayKey | null;
  /** هل الأيام المقفولة بتتقفل واحد واحد. */
  closedDays: DayKey[];
  schemaVersion: number;
}

export type ScreenName =
  | 'home'
  | 'history'
  | 'expenses'
  | 'reports'
  | 'settings'
  | 'shifts'
  | 'vehicle'
  | 'deductions'
  | 'profiles';

export interface DaySummary {
  day: DayKey;
  orders: number;
  /** كسبي أنا من الأوردرات، شامل البقشيش والحوافز. */
  income: Piasters;
  tips: Piasters;
  bonus: Piasters;
  expenses: Piasters;
  deductions: Piasters;
  net: Piasters;
  /** كاش دخل إيدي اليوم. */
  cashIn: Piasters;
  /** نصيب المنصة من كاش اليوم. */
  companyCash: Piasters;
  receivable: Piasters;
  distanceKm: number;
  minutes: number;
}

export interface PeriodSummary {
  from: DayKey;
  to: DayKey;
  days: number;
  orders: number;
  income: Piasters;
  tips: Piasters;
  bonus: Piasters;
  expenses: Piasters;
  deductions: Piasters;
  net: Piasters;
  distanceKm: number;
  minutes: number;
  /** ربح الساعة بالقروش. */
  perHour: number;
  /** ربح الكيلو بالقروش. */
  perKm: number;
  /** متوسط صافي الأوردر بالقروش. */
  perOrder: number;
  /** نسبة المصاريف من الدخل 0..1. */
  expenseRatio: number;
}

export interface LedgerTotals {
  cashOnHand: Piasters;
  /** رصيد المحفظة المقدّمة (نموذج المحفظة). */
  walletBalance: Piasters;
  /** كاش الشركة اللي معايا وأنا مسؤول عنه (نموذج الأمانة). */
  companyOwed: Piasters;
  /** اللي عليا للمنصة من أوردرات الكاش (نموذج الدين). */
  debtOwed: Piasters;
  myCash: Piasters;
  receivablePending: Piasters;
  /** حسابي مع المنصة: موجب = ليّ عندهم، سالب = عليّ لهم. */
  platformBalance: Piasters;
}
