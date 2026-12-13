import { describe, expect, it } from 'vitest';
import { ledgerTotals } from '../core/aggregations';
import { rule, txn } from './helpers';

describe('ملفين شغل مع بعض: أمانة + دين', () => {
  const custody = txn({ id: 'c1', profileId: 'p1', gross: 10000, payment: 'cash', rule: rule({ model: 'company_cash', fixedFee: 2000 }) });
  const uberCash = txn({ id: 'u1', profileId: 'p2', gross: 10000, payment: 'cash', rule: rule({ model: 'commission', mode: 'percent', rateBp: 2500, fixedFee: 0 }) });
  const uberCard = txn({ id: 'u2', profileId: 'p2', gross: 10000, payment: 'card', rule: rule({ model: 'commission', mode: 'percent', rateBp: 2500, fixedFee: 0 }) });

  it('كل رقم بيرجع لمصدره من غير ما يتلخبط', () => {
    const totals = ledgerTotals({ txns: [custody, uberCash, uberCard], expenses: [], settlements: [] });
    expect(totals.companyOwed).toBe(8000);
    expect(totals.debtOwed).toBe(2500);
    expect(totals.receivablePending).toBe(7500);
    expect(totals.platformBalance).toBe(5000);
    // الكاش اللي في إيده: 100 أمانة + 100 أوبر كاش
    expect(totals.cashOnHand).toBe(20000);
    // فلوسه هو: الكاش ناقص كاش الشركة (الدين بيتحسب في الشاشة، مش هنا)
    expect(totals.myCash).toBe(12000);
  });

  it('الحذف الناعم بيخرج الأوردر من كل الحسابات', () => {
    const totals = ledgerTotals({ txns: [{ ...uberCash, deletedAt: 1 }, custody, uberCard], expenses: [], settlements: [] });
    expect(totals.debtOwed).toBe(0);
    expect(totals.cashOnHand).toBe(10000);
  });
});
