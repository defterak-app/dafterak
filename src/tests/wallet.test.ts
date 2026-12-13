import { describe, expect, it } from 'vitest';
import { debtStatus, ledgerTotals, summarizeDay } from '../core/aggregations';
import { txnMath } from '../core/income';
import { cashModelForPlatform, PLATFORM_FACTS, platformFacts, PRESETS } from '../core/presets';
import type { Settlement } from '../core/types';
import { rule, txn } from './helpers';

const s = (over: Partial<Settlement>): Settlement => ({
  id: 's1', profileId: 'p1', kind: 'wallet_topup', amount: 10000, day: '2026-12-13', ts: 0,
  expectedDay: null, receivedAt: null, note: '', createdAt: 0, updatedAt: 0, deletedAt: null, ...over,
});

const walletRule = rule({ model: 'commission', cashModel: 'wallet', mode: 'percent', rateBp: 1000, fixedFee: 0 });

describe('نموذج المحفظة المقدّمة (إن درايف)', () => {
  it('الرسم بيتخصم من الرصيد، والكاش بيفضل معاه، ومفيش دين', () => {
    const math = txnMath({ gross: 10000, payment: 'cash', tip: 0, waiting: 0, bonus: 0, roadFee: 0, companyDiscount: 0, rule: walletRule });
    expect(math.cashDelta).toBe(10000);
    expect(math.walletDelta).toBe(-1000);
    expect(math.debtDelta).toBe(0);
    expect(math.companyCashDelta).toBe(0);
    expect(math.mine).toBe(9000);
  });

  it('الشحن بيطلع من الكاش ويدخل الرصيد', () => {
    const totals = ledgerTotals({
      txns: [txn({ gross: 10000, payment: 'cash', rule: walletRule })],
      expenses: [],
      settlements: [s({ amount: 5000, method: 'فوري' })],
    });
    expect(totals.walletBalance).toBe(4000);
    expect(totals.cashOnHand).toBe(5000);
    expect(totals.debtOwed).toBe(0);
  });

  it('رد الرسم بيرجع للرصيد ومش دخل جديد', () => {
    const totals = ledgerTotals({
      txns: [txn({ gross: 10000, payment: 'cash', rule: walletRule })],
      expenses: [],
      settlements: [s({ amount: 5000 }), s({ id: 'r1', kind: 'fee_refund', amount: 1000 })],
    });
    expect(totals.walletBalance).toBe(5000);
    const day = summarizeDay('2026-12-13', { txns: [txn({ gross: 10000, payment: 'cash', rule: walletRule })], expenses: [], deductions: [], settlements: [s({ id: 'r1', kind: 'fee_refund', amount: 1000 })], recurring: [] });
    expect(day.income).toBe(9000);
  });

  it('مفيش عدّاد ولا دين في نموذج المحفظة', () => {
    const status = debtStatus({ txns: [txn({ gross: 10000, payment: 'cash', rule: walletRule })], settlements: [], limit: 5000, today: '2026-12-13' });
    expect(status.owed).toBe(0);
    expect(status.dueDay).toBeNull();
  });

  it('إن درايف محفظة، ديدي وأوبر دين، وطلبات أمانة', () => {
    expect(cashModelForPlatform('إن درايف', 'commission')).toBe('wallet');
    expect(cashModelForPlatform('inDrive', 'commission')).toBe('wallet');
    expect(cashModelForPlatform('ديدي', 'commission')).toBe('debt');
    expect(cashModelForPlatform('أوبر', 'commission')).toBe('debt');
    expect(cashModelForPlatform('طلبات', 'company_cash')).toBe('custody');
  });

  it('كل presets متظبطة، وديدي من غير وعود', () => {
    for (const preset of PRESETS) {
      expect(preset.rules.cashModel).toBe(cashModelForPlatform(preset.platform, preset.model));
    }
    const didi = platformFacts('ديدي');
    expect(didi?.sendsNotice).toBe(false);
    expect(didi?.payMethods).toEqual([]);
    const indrive = platformFacts('إن درايف');
    expect(indrive?.minTopUp).toBe(4000);
    const uber = platformFacts('أوبر');
    expect(uber?.sendsNotice).toBe(true);
    expect(uber?.payMethods.length).toBeGreaterThan(0);
    expect(uber?.source).toContain('أوبر');
    for (const entry of PLATFORM_FACTS) {
      // اللي فيه معلومة لازم يبقى معاها مصدرها وتاريخها، واللي مفيهوش سايبينه فاضي
      if (entry.facts.payMethods.length || entry.facts.sendsNotice) {
        expect(entry.facts.checkedAt).toBeTruthy();
        expect(entry.facts.source).toBeTruthy();
      }
    }
  });
});

describe('الحوافز والبونص دخل زيادة مش عمولة أقل', () => {
  it('البونص بيتحسب دخل، والكاش بيزيد لما ينزل', () => {
    const day = summarizeDay('2026-12-13', {
      txns: [txn({ gross: 10000, payment: 'cash', rule: walletRule })],
      expenses: [], deductions: [], recurring: [],
      settlements: [s({ id: 'b1', kind: 'rebate', amount: 1500, receivedAt: 1 })],
    });
    expect(day.income).toBe(10500);
    const totals = ledgerTotals({
      txns: [txn({ gross: 10000, payment: 'cash', rule: walletRule })],
      expenses: [], settlements: [s({ id: 'b1', kind: 'rebate', amount: 1500, receivedAt: 1 })],
    });
    expect(totals.cashOnHand).toBe(11500);
  });

  it('البونص اللي لسه ماوصلش بيتحسب مستحق', () => {
    const totals = ledgerTotals({ txns: [], expenses: [], settlements: [s({ id: 'b1', kind: 'rebate', amount: 1500 })] });
    expect(totals.receivablePending).toBe(1500);
    expect(totals.cashOnHand).toBe(0);
  });
});
