import { describe, expect, it } from 'vitest';
import {
  compareProfiles, ledgerTotals, recurringDailyAmount, recurringTotal, summarizeDay, summarizePeriod,
} from '../core/aggregations';
import type { DayInput } from '../core/aggregations';
import type { RecurringExpense, Settlement, Shift } from '../core/types';
import { expense, profile, rule, txn } from './helpers';

const emptyInput = (): DayInput => ({ txns: [], expenses: [], deductions: [], settlements: [], recurring: [] });

describe('ملخص اليوم', () => {
  it('يوم فاضي بيرجع أصفار مش NaN', () => {
    const day = summarizeDay('2026-12-13', emptyInput());
    expect(day.orders).toBe(0);
    expect(day.income).toBe(0);
    expect(day.net).toBe(0);
    expect(day.expenses).toBe(0);
  });

  it('يوم فيه أوردرات ومصروف وخصم', () => {
    const input: DayInput = {
      ...emptyInput(),
      txns: [
        txn({ id: 'a', gross: 10000, payment: 'cash' }),
        txn({ id: 'b', gross: 5000, payment: 'card' }),
      ],
      expenses: [expense({ amount: 3000 })],
      deductions: [{ id: 'd1', profileId: 'p1', amount: 500, reason: 'تأخير', day: '2026-12-13', ts: 0, proof: null, createdAt: 0, updatedAt: 0, deletedAt: null }],
    };
    const day = summarizeDay('2026-12-13', input);
    expect(day.orders).toBe(2);
    expect(day.income).toBe(1000);
    expect(day.cashIn).toBe(10000);
    expect(day.companyCash).toBe(9500);
    expect(day.receivable).toBe(500);
    expect(day.expenses).toBe(3000);
    expect(day.deductions).toBe(500);
    expect(day.net).toBe(1000 - 3000 - 500);
  });

  it('الأوردرات المحذوفة مش بتتحسب', () => {
    const input: DayInput = { ...emptyInput(), txns: [txn({ deletedAt: 123 })] };
    expect(summarizeDay('2026-12-13', input).orders).toBe(0);
  });

  it('تعديل بأثر رجعي: الأوردر بيتنقل لليوم الجديد', () => {
    const moved = txn({ ts: new Date(2026, 11, 12, 12).getTime(), day: '2026-12-12' });
    const input: DayInput = { ...emptyInput(), txns: [moved] };
    expect(summarizeDay('2026-12-13', input).orders).toBe(0);
    expect(summarizeDay('2026-12-12', input).orders).toBe(1);
  });

  it('تسليم كاش بيقلل اللي عليّ للشركة', () => {
    const handover: Settlement = {
      id: 's1', profileId: 'p1', kind: 'handover', amount: 9500, day: '2026-12-13', ts: 0,
      expectedDay: null, receivedAt: 1, note: '', createdAt: 0, updatedAt: 0, deletedAt: null,
    };
    const input: DayInput = { ...emptyInput(), txns: [txn({ gross: 10000 })], settlements: [handover] };
    const day = summarizeDay('2026-12-13', input);
    expect(day.companyCash).toBe(0);
  });
});

describe('أرصدة الكاش والمستحقات', () => {
  it('الكاش معايا = كاش الأوردرات - المصاريف - التسليمات', () => {
    const handover: Settlement = {
      id: 's1', profileId: 'p1', kind: 'handover', amount: 4000, day: '2026-12-13', ts: 0,
      expectedDay: null, receivedAt: 1, note: '', createdAt: 0, updatedAt: 0, deletedAt: null,
    };
    const totals = ledgerTotals({
      txns: [txn({ gross: 10000 }), txn({ id: 'b', gross: 5000, payment: 'card' })],
      expenses: [expense({ amount: 2000 })],
      settlements: [handover],
    });
    expect(totals.cashOnHand).toBe(10000 - 2000 - 4000);
    expect(totals.companyOwed).toBe(9500 - 4000);
    expect(totals.receivablePending).toBe(500);
  });

  it('الكاش اللي للشركة مش بيبقى سالب', () => {
    const handover: Settlement = {
      id: 's1', profileId: 'p1', kind: 'handover', amount: 12000, day: '2026-12-13', ts: 0,
      expectedDay: null, receivedAt: 1, note: '', createdAt: 0, updatedAt: 0, deletedAt: null,
    };
    const totals = ledgerTotals({ txns: [txn({ gross: 10000 })], expenses: [], settlements: [handover] });
    expect(totals.companyOwed).toBe(0);
  });

  it('استلام المستحق بيقلل المعلق ويزود الكاش', () => {
    const received: Settlement = {
      id: 's1', profileId: 'p1', kind: 'receivable', amount: 500, day: '2026-12-13', ts: 0,
      expectedDay: '2026-12-15', receivedAt: 1, note: '', createdAt: 0, updatedAt: 0, deletedAt: null,
    };
    const totals = ledgerTotals({
      txns: [txn({ gross: 5000, payment: 'card' })],
      expenses: [],
      settlements: [received],
    });
    expect(totals.receivablePending).toBe(0);
    expect(totals.cashOnHand).toBe(500);
  });

  it('المستحق المعلق لسه مش كاش', () => {
    const pending: Settlement = {
      id: 's1', profileId: 'p1', kind: 'receivable', amount: 500, day: '2026-12-13', ts: 0,
      expectedDay: '2026-12-15', receivedAt: null, note: '', createdAt: 0, updatedAt: 0, deletedAt: null,
    };
    const totals = ledgerTotals({ txns: [], expenses: [], settlements: [pending] });
    expect(totals.cashOnHand).toBe(0);
    expect(totals.receivablePending).toBe(500);
  });
});

describe('المصاريف المتكررة', () => {
  const rec: RecurringExpense = {
    id: 'r1', profileId: null, type: 'installment', amount: 300000, dayOfMonth: 1,
    startDay: '2026-12-01', endDay: null, note: 'قسط', active: true, createdAt: 0, updatedAt: 0,
  };

  it('القسط الشهري بيتوزع على أيام الشهر', () => {
    // ديسمبر 31 يوم: 3000 جنيه / 31
    expect(recurringDailyAmount(rec, '2026-12-01')).toBe(Math.round(300000 / 31));
  });

  it('قبل بداية القسط مفيش حساب', () => {
    expect(recurringDailyAmount(rec, '2026-11-30')).toBe(0);
  });

  it('بعد نهاية القسط مفيش حساب', () => {
    expect(recurringDailyAmount({ ...rec, endDay: '2026-12-15' }, '2026-12-16')).toBe(0);
  });

  it('الشهر الكامل بيرجع المبلغ كله تقريبًا', () => {
    const total = recurringTotal([rec], Array.from({ length: 31 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`));
    expect(Math.abs(total - 300000)).toBeLessThanOrEqual(31);
  });

  it('المصروف المتكرر بيدخل في مصاريف اليوم', () => {
    const input: DayInput = { ...emptyInput(), recurring: [rec] };
    expect(summarizeDay('2026-12-05', input).expenses).toBe(Math.round(300000 / 31));
  });
});

describe('ملخص الفترة والمؤشرات', () => {
  const input: DayInput = {
    ...emptyInput(),
    txns: [
      txn({ id: 'a', gross: 10000, payment: 'cash', distanceKm: 10 }),
      txn({ id: 'b', gross: 10000, payment: 'cash', day: '2026-12-14', ts: new Date(2026, 11, 14).getTime(), distanceKm: 10 }),
    ],
    expenses: [expense({ amount: 4000 })],
  };
  const shifts: Shift[] = [{
    id: 'sh1', profileId: 'p1', startAt: new Date(2026, 11, 13, 8).getTime(),
    endAt: new Date(2026, 11, 13, 12).getTime(), note: '', createdAt: 0, updatedAt: 0, deletedAt: null,
  }];

  it('بيجمع الدخل والمصاريف على الفترة', () => {
    const p = summarizePeriod('2026-12-13', '2026-12-14', input, shifts);
    expect(p.orders).toBe(2);
    expect(p.income).toBe(1000);
    expect(p.expenses).toBe(4000);
    expect(p.net).toBe(-3000);
    expect(p.days).toBe(2);
  });

  it('ربح الساعة على ساعات الوردية', () => {
    const p = summarizePeriod('2026-12-13', '2026-12-14', input, shifts);
    expect(p.minutes).toBe(240);
    expect(p.perHour).toBe(Math.round(-3000 / 4));
  });

  it('ربح الكيلو على المسافة', () => {
    const p = summarizePeriod('2026-12-13', '2026-12-14', input, shifts);
    expect(p.perKm).toBe(Math.round(-3000 / 20));
  });

  it('فترة من غير شغل: المؤشرات أصفار مش قسمة على صفر', () => {
    const p = summarizePeriod('2026-12-20', '2026-12-21', emptyInput());
    expect(p.perHour).toBe(0);
    expect(p.perKm).toBe(0);
    expect(p.perOrder).toBe(0);
    expect(p.expenseRatio).toBe(0);
  });

  it('نسبة المصاريف من الدخل محدودة بين 0 و 1', () => {
    const p = summarizePeriod('2026-12-13', '2026-12-14', input, shifts);
    expect(p.expenseRatio).toBeGreaterThanOrEqual(0);
    expect(p.expenseRatio).toBeLessThanOrEqual(1);
  });
});

describe('مقارنة ملفات الشغل', () => {
  it('بيرتب الملفات بالربح وبيوزع النسبة', () => {
    const a = profile({ id: 'p1', name: 'أوبر' });
    const b = profile({ id: 'p2', name: 'طلبات', model: 'direct', rules: { ...a.rules, fixedFee: 0 } });
    const input: DayInput = {
      ...emptyInput(),
      txns: [
        txn({ id: 't1', profileId: 'p1', gross: 10000, payment: 'cash' }),
        txn({ id: 't2', profileId: 'p2', gross: 10000, payment: 'cash', rule: rule({ model: 'direct', fixedFee: 0 }) }),
      ],
    };
    const rows = compareProfiles([a, b], '2026-12-13', '2026-12-13', input, []);
    expect(rows[0].profile.id).toBe('p2');
    expect(rows[0].summary.net).toBe(10000);
    expect(Math.round(rows[0].share * 100)).toBe(95);
  });
});
