import { describe, expect, it } from 'vitest';
import { cutFromRule, txnMath } from '../core/income';
import { rule, txn } from './helpers';

describe('نموذج كاش للشركة', () => {
  it('كاش: العميل دفع 100، وليّ 5، الباقي للشركة', () => {
    const math = txnMath(txn({ gross: 10000, payment: 'cash', rule: rule({ fixedFee: 500 }) }));
    expect(math.platformCut).toBe(9500);
    expect(math.mine).toBe(500);
    expect(math.cashDelta).toBe(10000);
    expect(math.companyCashDelta).toBe(9500);
    expect(math.receivableDelta).toBe(0);
  });

  it('كارت: الشركة بتحصّل من العميل، والمستحق ليّ هو حقي بس', () => {
    const math = txnMath(txn({ gross: 10000, payment: 'card', rule: rule({ fixedFee: 500 }) }));
    expect(math.mine).toBe(500);
    expect(math.cashDelta).toBe(0);
    expect(math.companyCashDelta).toBe(0);
    expect(math.receivableDelta).toBe(500);
  });

  it('بقشيش كاش على أوردر كارت بيدخل الكاش', () => {
    const math = txnMath(txn({ gross: 10000, payment: 'card', tip: 1000, rule: rule({ fixedFee: 500 }) }));
    expect(math.mine).toBe(1500);
    expect(math.cashDelta).toBe(1000);
    expect(math.receivableDelta).toBe(500);
  });

  it('حافز المنصة بيزيد كسبي من غير كاش', () => {
    const math = txnMath(txn({ gross: 10000, payment: 'cash', bonus: 2000, rule: rule({ fixedFee: 500 }) }));
    expect(math.mine).toBe(2500);
    expect(math.cashDelta).toBe(10000);
    expect(math.companyCashDelta).toBe(9500);
  });

  it('رسوم طريق بتتخصم من كسبي ومن الكاش', () => {
    const math = txnMath(txn({ gross: 10000, payment: 'cash', roadFee: 1500, rule: rule({ fixedFee: 500 }) }));
    expect(math.mine).toBe(-1000);
    expect(math.cashDelta).toBe(8500);
  });

  it('خصم الشركة بيتحسب ضمن نصيبها من الكاش', () => {
    const math = txnMath(txn({ gross: 10000, payment: 'cash', companyDiscount: 1000, rule: rule({ fixedFee: 500 }) }));
    expect(math.platformCut).toBe(10500);
    expect(math.mine).toBe(-500);
    // الكاش اللي معايا هو السقف، مش أكتر من اللي اتحصل
    expect(math.companyCashDelta).toBe(10000);
  });
});

describe('نموذج الرحلة بعمولة', () => {
  it('25٪ من 100 جنيه = 25 جنيه', () => {
    const math = txnMath(txn({ gross: 10000, payment: 'card', rule: rule({ model: 'commission', mode: 'percent', rateBp: 2500, fixedFee: 0 }) }));
    expect(math.platformCut).toBe(2500);
    expect(math.mine).toBe(7500);
    expect(math.receivableDelta).toBe(7500);
  });

  it('كاش مع عمولة: الكاش كله معايا، والعمولة بقت عليّ للمنصة', () => {
    const math = txnMath(txn({ gross: 10000, payment: 'cash', rule: rule({ model: 'commission', mode: 'percent', rateBp: 2000, fixedFee: 0 }) }));
    expect(math.mine).toBe(8000);
    expect(math.cashDelta).toBe(10000);
    expect(math.companyCashDelta).toBe(0);
    expect(math.debtDelta).toBe(2000);
    expect(math.receivableDelta).toBe(0);
  });

  it('النسبة بتقرّب لأقرب قرش ومش بتطلع كسور', () => {
    const math = txnMath(txn({ gross: 3333, payment: 'card', rule: rule({ model: 'commission', mode: 'percent', rateBp: 1750, fixedFee: 0 }) }));
    expect(Number.isInteger(math.platformCut)).toBe(true);
    expect(math.platformCut).toBe(583);
    expect(math.mine).toBe(2750);
  });
});

describe('نموذج المبلغ المباشر', () => {
  it('مفيش أي عمولة ولا نصيب شركة', () => {
    const math = txnMath(txn({ gross: 20000, payment: 'cash', rule: rule({ model: 'direct', fixedFee: 9999, rateBp: 5000 }) }));
    expect(math.platformCut).toBe(0);
    expect(math.mine).toBe(20000);
    expect(math.cashDelta).toBe(20000);
    expect(math.companyCashDelta).toBe(0);
  });

  it('مبلغ مباشر كارت: كله مستحق على المنصة', () => {
    const math = txnMath(txn({ gross: 20000, payment: 'card', rule: rule({ model: 'direct' }) }));
    expect(math.receivableDelta).toBe(20000);
  });
});

describe('الحالات الحدية', () => {
  it('أوردر بصفر مبلغ مش بيكسر الحساب', () => {
    const math = txnMath(txn({ gross: 0, payment: 'cash' }));
    expect(math.mine).toBe(0);
    expect(math.platformCut).toBe(0);
  });

  it('مبالغ سالبة بتتصفّر ومبتقلبش الحساب', () => {
    const math = txnMath(txn({ gross: -5000, tip: -1000, rule: rule({ fixedFee: 500 }) }));
    expect(math.mine).toBe(0);
    expect(math.cashDelta).toBe(0);
  });

  it('حقي في الأوردر مش بيعدي قيمة الأوردر', () => {
    const math = txnMath(txn({ gross: 300, payment: 'cash', rule: rule({ fixedFee: 1000 }) }));
    expect(math.platformCut).toBe(0);
    expect(math.mine).toBe(300);
  });

  it('نسبة أكبر من 100٪ بتتقص عند 100٪', () => {
    expect(cutFromRule({ mode: 'percent', fixedFee: 0, rateBp: 15000 }, 10000)).toBe(10000);
  });

  it('كل الأرقام بتبقى أعداد صحيحة', () => {
    for (const gross of [1, 7, 999, 12345, 99999]) {
      for (const bp of [1, 999, 2500, 3333]) {
        const cut = cutFromRule({ mode: 'percent', fixedFee: 0, rateBp: bp }, gross);
        expect(Number.isInteger(cut)).toBe(true);
      }
    }
  });
});
