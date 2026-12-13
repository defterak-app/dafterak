import { describe, expect, it } from 'vitest';
import { ledgerTotals, summarizeDay } from '../core/aggregations';
import { parseBackup } from '../core/backup';
import { convertV1Backup, isV1Backup } from '../core/importV1';
import type { V1Backup } from '../core/importV1';

/** ملف بنفس شكل تصدير النسخة القديمة (بالجنيه). */
const v1File = (): V1Backup => ({
  v: 2,
  settings: { walletCap: null, payday: 4, kmPerL: 40, fuelPrice: null, vehicle: 'moto' },
  day: null,
  events: [
    { id: 'o1', type: 'order', at: '2026-12-13T04:20:09.748Z', pay: 'cash', collected: 120, earn: 10, tip: 5, km: null },
    { id: 'o2', type: 'order', at: '2026-12-13T04:20:10.937Z', pay: 'card', collected: 0, earn: 15, tip: 0, km: null },
    { id: 'o3', type: 'order', at: '2026-12-13T04:20:12.111Z', pay: 'card', collected: 0, earn: 8, tip: 0, km: null },
    { id: 'd1', type: 'deduction', at: '2026-12-13T04:20:13.137Z', amount: 7, reason: 'تأخير', from: 'pay' },
    { id: 'h1', type: 'handover', at: '2026-12-13T04:20:14.155Z', amount: 100 },
    { id: 'e1', type: 'dayend', at: '2026-12-13T04:20:15.387Z', otherCost: 40, km: 60 },
  ],
  last: { pay: 'card', earn: 8 },
});

describe('استيراد نسخة النسخة القديمة', () => {
  it('بيعرف ملف v1 ويرفض أي حاجة تانية', () => {
    expect(isV1Backup(v1File())).toBe(true);
    expect(isV1Backup({ app: 'dafterak', data: {} })).toBe(false);
    expect(isV1Backup({ hello: 'world' })).toBe(false);
    expect(isV1Backup(null)).toBe(false);
  });

  it('parseBackup بيقبل ملف v1 بدل ما يرميه', () => {
    const result = parseBackup(JSON.stringify(v1File()));
    expect(result.ok).toBe(true);
    expect(result.v1Report?.orders).toBe(3);
    expect(result.v1Report?.deductions).toBe(1);
    expect(result.v1Report?.handovers).toBe(1);
    expect(result.backup?.data.txns).toHaveLength(3);
    expect(result.backup?.data.profiles[0].name).toBe('دفتر قديم');
  });

  it('بيعرف إن الملف مش نسخة', () => {
    expect(parseBackup('{"x":1}').ok).toBe(false);
    expect(parseBackup('مش JSON').ok).toBe(false);
  });

  it('الفلوس بالجنيه بتتحول لقروش من غير كسور', () => {
    const { data } = convertV1Backup(v1File());
    const cash = data.txns.find((t) => t.payment === 'cash')!;
    expect(cash.gross).toBe(12000);
    expect(cash.rule.fixedFee).toBe(1500); // كسب 10 + بقشيش 5
    expect(data.expenses[0].amount).toBe(4000);
    expect(data.deductions[0].amount).toBe(700);
  });

  it('الكاش اللي في إيده وحقه عند الشركة زي ما كانوا في v1', () => {
    const { data } = convertV1Backup(v1File());
    const totals = ledgerTotals({ txns: data.txns, expenses: data.expenses, settlements: data.settlements });
    // 120 اتحصّل − 100 تسليم − 40 مصاريف اليوم = −20 (v1 كان بيعرض 20 لأنه مكان بيحسب المصاريف)
    expect(totals.cashOnHand).toBe(-2000);
    // v1: كاش الشركة معاك = 20، بس v2 بيفصل نصيبه (15) فبيفضل 5
    expect(totals.companyOwed).toBe(500);
    expect(totals.myCash).toBe(-2500); // −20 كاش − 5 كاش الشركة
    // v1: حقه عند الشركة = 10+5+15+8 − 7 = 31، وفي v2 الكارت لوحده = 23
    // (حق أوردر الكاش بقى في إيده، والخصم بيتحسب على الربح)
    expect(totals.receivablePending).toBe(2300);
  });

  it('ربح اليوم زي v1 بالظبط (−9)', () => {
    const { data } = convertV1Backup(v1File());
    const day = summarizeDay('2026-12-13', {
      txns: data.txns, expenses: data.expenses, deductions: data.deductions,
      settlements: data.settlements, recurring: [],
    });
    expect(day.orders).toBe(3);
    expect(day.income).toBe(3800); // 10 + 5 + 15 + 8
    expect(day.expenses).toBe(4000);
    expect(day.deductions).toBe(700);
    expect(day.net).toBe(-900);
  });

  it('خصم اتاخد من الكاش بيقلل الكاش زي v1', () => {
    const file = v1File();
    file.events = [
      { id: 'o1', type: 'order', at: '2026-12-13T10:00:00.000Z', pay: 'cash', collected: 100, earn: 20, tip: 0 },
      { id: 'd1', type: 'deduction', at: '2026-12-13T11:00:00.000Z', amount: 10, reason: 'تأخير', from: 'cash' },
    ];
    const { data, report } = convertV1Backup(file);
    const totals = ledgerTotals({ txns: data.txns, expenses: data.expenses, settlements: data.settlements });
    expect(totals.cashOnHand).toBe(9000); // 100 − 10
    expect(report.cashDeductions).toBe(1);
  });

  it('الاستلام من الشركة (payout) بيقلل حقه عندهم', () => {
    const file = v1File();
    file.events = [
      { id: 'o2', type: 'order', at: '2026-12-13T10:00:00.000Z', pay: 'card', collected: 0, earn: 50, tip: 0 },
      { id: 'p1', type: 'payout', at: '2026-12-13T12:00:00.000Z', amount: 20 },
    ];
    const { data } = convertV1Backup(file);
    const totals = ledgerTotals({ txns: data.txns, expenses: data.expenses, settlements: data.settlements });
    expect(totals.receivablePending).toBe(3000);
    expect(totals.cashOnHand).toBe(2000);
  });

  it('ملف فاضي ما بيكسرش حاجة', () => {
    const { data, report } = convertV1Backup({ v: 2, events: [] });
    expect(report.orders).toBe(0);
    expect(data.txns).toHaveLength(0);
    expect(data.profiles).toHaveLength(1);
  });

  it('بيقول إيه اللي اترمى من v1', () => {
    const file = v1File();
    file.day = { id: 'day1', startedAt: '2026-12-13T04:00:00.000Z' };
    const { report } = convertV1Backup(file);
    const dropped = report.dropped.join(' ');
    expect(dropped).toContain('سعر اللتر');
    expect(dropped).toContain('حالة اليوم المفتوح');
    expect(report.notes.length).toBeGreaterThan(0);
  });
});
