import { addDays, dayKeyOf, daysBetween, daysInMonth, parseDayKey, rangeDays, startOfMonth, endOfMonth, weekStart } from './dates';
import { txnMath } from './income';
import type {
  DayKey, DaySummary, Deduction, Expense, LedgerTotals, PeriodSummary, Piasters,
  Profile, RecurringExpense, Settlement, Shift, Txn,
} from './types';

export const EMPTY_DAY = (day: DayKey): DaySummary => ({
  day,
  orders: 0,
  income: 0,
  tips: 0,
  bonus: 0,
  expenses: 0,
  deductions: 0,
  net: 0,
  cashIn: 0,
  companyCash: 0,
  receivable: 0,
  distanceKm: 0,
  minutes: 0,
});

/** المبلغ اليومي من مصروف متكرر في يوم معين. */
export function recurringDailyAmount(rec: RecurringExpense, day: DayKey): Piasters {
  if (!rec.active) return 0;
  if (day < rec.startDay) return 0;
  if (rec.endDay && day > rec.endDay) return 0;
  const dim = daysInMonth(day);
  return Math.round(rec.amount / dim);
}

/** مجموع المصاريف المتكررة المستحقة في نطاق أيام. */
export function recurringTotal(recs: RecurringExpense[], days: DayKey[]): Piasters {
  let total = 0;
  for (const rec of recs) {
    for (const day of days) total += recurringDailyAmount(rec, day);
  }
  return total;
}

export interface DayInput {
  txns: Txn[];
  expenses: Expense[];
  deductions: Deduction[];
  settlements: Settlement[];
  recurring: RecurringExpense[];
}

export function summarizeDay(day: DayKey, input: DayInput): DaySummary {
  const summary = EMPTY_DAY(day);
  for (const txn of input.txns) {
    if (txn.deletedAt || txn.day !== day) continue;
    const math = txnMath(txn);
    summary.orders += 1;
    summary.income += math.mine;
    summary.tips += txn.tip;
    summary.bonus += txn.bonus;
    summary.cashIn += math.cashDelta;
    summary.companyCash += math.companyCashDelta;
    summary.receivable += math.receivableDelta;
    summary.distanceKm += txn.distanceKm ?? 0;
    summary.minutes += txn.minutes ?? 0;
  }
  for (const expense of input.expenses) {
    if (expense.deletedAt || expense.day !== day) continue;
    summary.expenses += expense.amount;
  }
  for (const rec of input.recurring) {
    summary.expenses += recurringDailyAmount(rec, day);
  }
  for (const deduction of input.deductions) {
    if (deduction.deletedAt || deduction.day !== day) continue;
    summary.deductions += deduction.amount;
  }
  for (const s of input.settlements) {
    if (s.deletedAt) continue;
    if (s.kind === 'handover' && s.day === day) summary.companyCash -= s.amount;
    // الحافز أو البونص دخل زيادة، مش عمولة أقل
    if (s.kind === 'rebate' && s.day === day) summary.income += s.amount;
  }
  summary.net = summary.income - summary.expenses - summary.deductions;
  return summary;
}

/** الرصيد الكلي لحد آخر يوم في النطاق (شامل الأيام اللي قبله). */
export function ledgerTotals(input: {
  txns: Txn[];
  expenses: Expense[];
  settlements: Settlement[];
  upToDay?: DayKey;
}): LedgerTotals {
  let cashOnHand = 0;
  let companyOwed = 0;
  let debtOwed = 0;
  let receivablePending = 0;
  let walletBalance = 0;

  for (const txn of input.txns) {
    if (txn.deletedAt) continue;
    if (input.upToDay && txn.day > input.upToDay) continue;
    const math = txnMath(txn);
    cashOnHand += math.cashDelta;
    companyOwed += math.companyCashDelta;
    debtOwed += math.debtDelta;
    walletBalance += math.walletDelta;
    receivablePending += math.receivableDelta;
  }
  for (const expense of input.expenses) {
    if (expense.deletedAt) continue;
    if (input.upToDay && expense.day > input.upToDay) continue;
    cashOnHand -= expense.amount;
  }
  for (const s of input.settlements) {
    if (s.deletedAt) continue;
    if (input.upToDay && s.day > input.upToDay) continue;
    if (s.kind === 'handover') {
      cashOnHand -= s.amount;
      companyOwed -= s.amount;
    } else if (s.kind === 'platform_payment') {
      cashOnHand -= s.amount;
      debtOwed -= s.amount;
    } else if (s.kind === 'wallet_topup') {
      // شحن الرصيد: الفلوس خرجت من إيده وراحت للمحفظة
      cashOnHand -= s.amount;
      walletBalance += s.amount;
    } else if (s.kind === 'fee_refund') {
      // رد رسم: رجع للرصيد، ومش دخل جديد
      walletBalance += s.amount;
    } else if (s.kind === 'debt_notice') {
      // إشعار رسمي: مش حركة فلوس، بس بيحدد الميعاد
      continue;
    } else if (s.kind === 'rebate') {
      // حافز أو بونص: دخل زيادة، مش عمولة أقل
      if (s.receivedAt != null) cashOnHand += s.amount;
      else receivablePending += s.amount;
    } else if (s.receivedAt != null) {
      cashOnHand += s.amount;
      receivablePending -= s.amount;
    }
  }
  // مستحقات الكارت اللي لسه معلقة بتظهر كرصيد على المنصة
  const pendingFromSettlements = input.settlements
    .filter((s) => !s.deletedAt && s.kind === 'receivable' && s.receivedAt == null)
    .reduce((sum, s) => sum + s.amount, 0);
  receivablePending = Math.max(receivablePending, pendingFromSettlements);

  const company = Math.max(0, companyOwed);
  const debt = Math.max(0, debtOwed);
  return {
    cashOnHand,
    walletBalance,
    companyOwed: company,
    debtOwed: debt,
    myCash: cashOnHand - company,
    receivablePending,
    platformBalance: receivablePending - debt,
  };
}

/**
 * فلوسه هو، بتعريف واحد في كل الشاشات:
 * الكاش اللي في إيده + رصيد المحفظة + اللي لسه عندهم − كاش الشركة اللي معاه − اللي عليه للمنصات.
 */
export function hisMoney(totals: LedgerTotals): Piasters {
  return totals.cashOnHand + totals.walletBalance + totals.receivablePending - totals.companyOwed - totals.debtOwed;
}

export interface DebtStatus {
  /** اللي عليّ للمنصة دلوقتي. */
  owed: Piasters;
  /** كارت لسه عندهم مقابل اللي عليّ: موجب = ليّ، سالب = عليّ. */
  balance: Piasters;
  /** الحد اللي بيوقف الحساب، 0 = من غير حد. */
  limit: Piasters;
  /** أول يوم الحساب عدّى خط التحذير اللي هو محدده. */
  crossedDay: DayKey | null;
  /** وقت آخر إشعار رسمي سجّله من المنصة، لو سجّل. */
  noticeAt: number | null;
  /** الحد الأدنى اللي المنصة قبلته في الإشعار. */
  noticeMinimum: Piasters | null;
  /** آخر يوم للسداد: ٣ أيام من الإشعار نفسه، مش من رقم حسبناه. */
  dueDay: DayKey | null;
  /** فاضل كام يوم من الإشعار. */
  daysLeft: number | null;
}

/**
 * حالة الحساب مع منصة «عليّ فلوس»: الكارت بيتخصم من حق المنصة أوتوماتيك،
 * واللي فاضل بيبقى عليّ. الميعاد الرسمي بيبدأ من الإشعار اللي المنصة بتبعته
 * (بنستخدم آخر إشعار سجّله المستخدم)، ومش من رقم بنحسبه إحنا.
 */
export function debtStatus(input: {
  txns: Txn[];
  settlements: Settlement[];
  limit: Piasters;
  today: DayKey;
}): DebtStatus {
  const byDay = new Map<DayKey, Piasters>();
  const bump = (day: DayKey, amount: Piasters) => byDay.set(day, (byDay.get(day) ?? 0) + amount);
  for (const txn of input.txns) {
    if (txn.deletedAt) continue;
    const math = txnMath(txn);
    bump(txn.day, math.receivableDelta - math.debtDelta);
  }
  for (const s of input.settlements) {
    if (s.deletedAt) continue;
    if (s.kind === 'platform_payment') bump(s.day, s.amount);
    else if (s.kind === 'receivable' && s.receivedAt != null) bump(s.day, -s.amount);
  }
  const days = [...byDay.keys()].sort();
  let running = 0;
  let crossedDay: DayKey | null = null;
  for (const day of days) {
    running += byDay.get(day) ?? 0;
    if (crossedDay) continue;
    if (running < 0 && input.limit > 0 && -running >= input.limit) crossedDay = day;
  }

  const notices = input.settlements
    .filter((s) => !s.deletedAt && s.kind === 'debt_notice')
    .sort((a, b) => b.ts - a.ts);
  const notice = notices[0] ?? null;
  const noticeDay = notice ? dayKeyOf(notice.ts) : null;
  const dueDay = noticeDay ? addDays(noticeDay, 3) : null;
  return {
    owed: Math.max(0, -running),
    balance: running,
    limit: input.limit,
    crossedDay,
    noticeAt: notice ? notice.ts : null,
    noticeMinimum: notice?.minimum ?? null,
    dueDay,
    daysLeft: dueDay ? daysBetween(input.today, dueDay) : null,
  };
}

export function summarizePeriod(
  from: DayKey,
  to: DayKey,
  input: DayInput,
  shifts: Shift[] = [],
): PeriodSummary {
  const days = rangeDays(from, to);
  const daySet = new Set(days);
  let orders = 0;
  let income = 0;
  let tips = 0;
  let bonus = 0;
  let expenses = 0;
  let deductions = 0;
  let distanceKm = 0;
  let txnMinutes = 0;

  for (const txn of input.txns) {
    if (txn.deletedAt || !daySet.has(txn.day)) continue;
    const math = txnMath(txn);
    orders += 1;
    income += math.mine;
    tips += txn.tip;
    bonus += txn.bonus;
    distanceKm += txn.distanceKm ?? 0;
    txnMinutes += txn.minutes ?? 0;
  }
  for (const expense of input.expenses) {
    if (expense.deletedAt || !daySet.has(expense.day)) continue;
    expenses += expense.amount;
  }
  for (const deduction of input.deductions) {
    if (deduction.deletedAt || !daySet.has(deduction.day)) continue;
    deductions += deduction.amount;
  }
  for (const s of input.settlements) {
    if (s.deletedAt || s.kind !== 'rebate' || !daySet.has(s.day)) continue;
    income += s.amount;
  }
  expenses += recurringTotal(input.recurring, days);

  const nowTs = Date.now();
  const shiftMinutes = shifts
    .filter((s) => !s.deletedAt && daySet.has(dayKeySafe(s.startAt)))
    .reduce((sum, s) => sum + Math.max(0, ((s.endAt ?? nowTs) - s.startAt) / 60000), 0);

  // لو مفيش ورديات مسجلة، نستخدم دقايق الأوردرات كتقدير
  const minutes = shiftMinutes > 0 ? shiftMinutes : txnMinutes;
  const net = income - expenses - deductions;

  return {
    from,
    to,
    days: days.length,
    orders,
    income,
    tips,
    bonus,
    expenses,
    deductions,
    net,
    distanceKm,
    minutes,
    perHour: minutes > 0 ? Math.round(net / (minutes / 60)) : 0,
    perKm: distanceKm > 0 ? Math.round(net / distanceKm) : 0,
    perOrder: orders > 0 ? Math.round(net / orders) : 0,
    expenseRatio: income > 0 ? Math.min(1, Math.max(0, expenses / income)) : 0,
  };
}

function dayKeySafe(ts: number): DayKey {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export interface ProfileComparison {
  profile: Profile;
  summary: PeriodSummary;
  /** صافي الربح لكل ساعة عمل. */
  netPerHour: Piasters;
  /** صافي الربح لكل أوردر. */
  netPerOrder: Piasters;
  share: number;
}

export function compareProfiles(
  profiles: Profile[],
  from: DayKey,
  to: DayKey,
  input: DayInput,
  shifts: Shift[],
): ProfileComparison[] {
  const rows: ProfileComparison[] = [];
  let totalNet = 0;
  for (const profile of profiles) {
    const scoped: DayInput = {
      txns: input.txns.filter((t) => t.profileId === profile.id),
      expenses: input.expenses.filter((e) => e.profileId === profile.id || e.profileId === null),
      deductions: input.deductions.filter((d) => d.profileId === profile.id),
      settlements: input.settlements.filter((s) => s.profileId === profile.id),
      recurring: input.recurring.filter((r) => r.profileId === profile.id || r.profileId === null),
    };
    const profileShifts = shifts.filter((s) => s.profileId === profile.id);
    const summary = summarizePeriod(from, to, scoped, profileShifts);
    totalNet += Math.max(0, summary.net);
    rows.push({
      profile,
      summary,
      netPerHour: summary.perHour,
      netPerOrder: summary.perOrder,
      share: 0,
    });
  }
  for (const row of rows) row.share = totalNet > 0 ? Math.max(0, row.summary.net) / totalNet : 0;
  return rows.sort((a, b) => b.summary.net - a.summary.net);
}

/** أحسن وأضعف يوم في النطاق. */
export function bestAndWorstDays(days: DaySummary[]): { best: DaySummary | null; worst: DaySummary | null } {
  const active = days.filter((d) => d.orders > 0);
  if (!active.length) return { best: null, worst: null };
  const sorted = [...active].sort((a, b) => b.net - a.net);
  return { best: sorted[0], worst: sorted[sorted.length - 1] };
}

/** جمل بسيطة بدل أرقام بس. */
export function insights(days: DaySummary[], numerals: 'latin' | 'arabic'): string[] {
  const out: string[] = [];
  const active = days.filter((d) => d.orders > 0);
  if (active.length < 3) return out;
  const { best, worst } = bestAndWorstDays(active);
  if (best && worst && best.day !== worst.day && best.net > 0) {
    const names = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
    const weekdayTotals = new Map<number, { net: number; count: number }>();
    for (const d of active) {
      const wd = parseDayKey(d.day).getDay();
      const cur = weekdayTotals.get(wd) ?? { net: 0, count: 0 };
      cur.net += d.net;
      cur.count += 1;
      weekdayTotals.set(wd, cur);
    }
    let bestWd = -1;
    let bestAvg = -Infinity;
    for (const [wd, v] of weekdayTotals) {
      const avg = v.net / v.count;
      if (avg > bestAvg) {
        bestAvg = avg;
        bestWd = wd;
      }
    }
    if (bestWd >= 0 && weekdayTotals.size >= 2) {
      out.push(`${names[bestWd]} أحسن يوم عندك في المتوسط.`);
    }
  }
  const totalIncome = active.reduce((s, d) => s + d.income, 0);
  const totalExpenses = active.reduce((s, d) => s + d.expenses, 0);
  if (totalIncome > 0 && totalExpenses / totalIncome > 0.35) {
    out.push('المصاريف بتاخد نسبة كبيرة من دخلك. بص على البنزين والصيانة.');
  }
  const zeroDays = days.filter((d) => d.orders === 0).length;
  if (zeroDays > days.length * 0.4) {
    out.push('فيه أيام كتير من غير شغل مسجل. سجّل يومك عشان الأرقام تبقى حقيقية.');
  }
  void numerals;
  return out.slice(0, 3);
}

export function weekRange(day: DayKey, settlementDay: number): { from: DayKey; to: DayKey } {
  const from = weekStart(day, settlementDay);
  return { from, to: addDays(from, 6) };
}

export function monthRange(day: DayKey): { from: DayKey; to: DayKey } {
  return { from: startOfMonth(day), to: endOfMonth(day) };
}

export function periodDayCount(from: DayKey, to: DayKey): number {
  return daysBetween(from, to) + 1;
}
