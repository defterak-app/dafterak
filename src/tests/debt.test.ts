import { describe, expect, it } from 'vitest';
import { debtStatus, ledgerTotals } from '../core/aggregations';
import { txnMath } from '../core/income';
import { cashModelForPlatform, PRESETS } from '../core/presets';
import type { Settlement } from '../core/types';
import { rule, txn } from './helpers';

const settlement = (over: Partial<Settlement>): Settlement => ({
  id: 's1',
  profileId: 'p1',
  kind: 'platform_payment',
  amount: 1000,
  day: '2026-12-13',
  ts: 0,
  expectedDay: null,
  receivedAt: null,
  note: '',
  createdAt: 0,
  updatedAt: 0,
  deletedAt: null,
  ...over,
});

const uberRule = rule({ model: 'commission', mode: 'percent', rateBp: 2500, fixedFee: 0 });

describe('أوبر: الكاش فلوسي وأنا اللي عليّ فلوس للمنصة', () => {
  it('أوردر كاش: الكاش كله معايا، وحق المنصة بقى عليّ', () => {
    const math = txnMath({ gross: 10000, payment: 'cash', tip: 0, waiting: 0, bonus: 0, roadFee: 0, companyDiscount: 0, rule: uberRule });
    expect(math.cashDelta).toBe(10000);
    expect(math.debtDelta).toBe(2500);
    expect(math.companyCashDelta).toBe(0);
    expect(math.mine).toBe(7500);
  });

  it('أوردر كارت: مفيش دين، وحقي مستحق عندهم', () => {
    const math = txnMath({ gross: 10000, payment: 'card', tip: 0, waiting: 0, bonus: 0, roadFee: 0, companyDiscount: 0, rule: uberRule });
    expect(math.cashDelta).toBe(0);
    expect(math.debtDelta).toBe(0);
    expect(math.receivableDelta).toBe(7500);
  });

  it('الأمانة ما زالت شغالة زي ما هي (طلبات)', () => {
    const math = txnMath({ gross: 10000, payment: 'cash', tip: 0, waiting: 0, bonus: 0, roadFee: 0, companyDiscount: 0, rule: rule({ fixedFee: 2000 }) });
    expect(math.companyCashDelta).toBe(8000);
    expect(math.debtDelta).toBe(0);
  });

  it('الحساب: كارت ناقص دين، والدفعة بتقلل اللي عليّ', () => {
    const txns = [
      txn({ id: 'a', gross: 10000, payment: 'cash', rule: uberRule }),
      txn({ id: 'b', gross: 10000, payment: 'card', rule: uberRule }),
    ];
    const before = ledgerTotals({ txns, expenses: [], settlements: [] });
    expect(before.debtOwed).toBe(2500);
    expect(before.receivablePending).toBe(7500);
    expect(before.platformBalance).toBe(5000);

    const after = ledgerTotals({ txns, expenses: [], settlements: [settlement({ amount: 2500 })] });
    expect(after.debtOwed).toBe(0);
    expect(after.cashOnHand).toBe(7500);
  });

  it('الحد اللي بيوقف الحساب: أول يوم عدّى الحد + ٣ أيام للسداد', () => {
    const txns = [
      txn({ id: 'a', day: '2026-12-10', gross: 10000, payment: 'cash', rule: uberRule }),
      txn({ id: 'b', day: '2026-12-12', gross: 20000, payment: 'cash', rule: uberRule }),
    ];
    const status = debtStatus({ txns, settlements: [], limit: 6000, today: '2026-12-13' });
    expect(status.owed).toBe(7500);
    expect(status.crossedDay).toBe('2026-12-12');
    expect(status.dueDay).toBe('2026-12-15');
    expect(status.daysLeft).toBe(2);
  });

  it('من غير حد: العدّاد يبدأ أول ما يبقى عليه أي حاجة', () => {
    const txns = [txn({ id: 'a', day: '2026-12-11', gross: 10000, payment: 'cash', rule: uberRule })];
    const status = debtStatus({ txns, settlements: [], limit: 0, today: '2026-12-11' });
    expect(status.crossedDay).toBe('2026-12-11');
    expect(status.daysLeft).toBe(3);
  });

  it('الدفعات بتقفل الحساب فمفيش عدّاد', () => {
    const txns = [txn({ id: 'a', day: '2026-12-11', gross: 10000, payment: 'cash', rule: uberRule })];
    const status = debtStatus({ txns, settlements: [settlement({ amount: 2500, day: '2026-12-11' })], limit: 0, today: '2026-12-13' });
    expect(status.owed).toBe(0);
    expect(status.crossedDay).toBeNull();
    expect(status.dueDay).toBeNull();
  });
});

describe('كل منصة بتاخد نموذجها', () => {
  it('أوبر وأمثالها دين، والباقي أمانة', () => {
    expect(cashModelForPlatform('أوبر', 'commission')).toBe('debt');
    expect(cashModelForPlatform('Uber', 'commission')).toBe('debt');
    expect(cashModelForPlatform('طلبات', 'company_cash')).toBe('custody');
    expect(cashModelForPlatform('شركة توصيل', 'company_cash')).toBe('custody');
    expect(cashModelForPlatform('شغل حر', 'direct')).toBe('custody');
  });

  it('كل الـ presets متظبطة على نموذجها', () => {
    for (const preset of PRESETS) {
      expect(preset.rules.cashModel).toBe(cashModelForPlatform(preset.platform, preset.model));
    }
  });
});
