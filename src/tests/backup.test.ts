import { describe, expect, it } from 'vitest';
import { buildBackup, expensesToCsv, parseBackup, txnsToCsv } from '../core/backup';
import type { BackupData } from '../core/backup';
import { defaultSettings } from '../core/presets';
import { expense, profile, txn } from './helpers';

const data = (): BackupData => ({
  profiles: [profile()],
  txns: [txn()],
  expenses: [expense()],
  recurring: [],
  deductions: [],
  settlements: [],
  shifts: [],
  vehicles: [],
  maintenance: [],
  settings: [defaultSettings()],
});

describe('النسخ الاحتياطي', () => {
  it('بيرجع ملف صالح ويقراه تاني', () => {
    const file = buildBackup(data(), 1765600000000);
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.ok).toBe(true);
    expect(parsed.counts?.txns).toBe(1);
  });

  it('بيرفض ملف مش JSON', () => {
    const parsed = parseBackup('مش ملف');
    expect(parsed.ok).toBe(false);
    expect(parsed.error).toContain('JSON');
  });

  it('بيرفض ملف مش بتاع دفترك', () => {
    const parsed = parseBackup(JSON.stringify({ app: 'other', data: {} }));
    expect(parsed.ok).toBe(false);
  });

  it('بيرفض نسخة من غير ملفات شغل', () => {
    const broken = { ...buildBackup(data()), data: { ...data(), profiles: [] } };
    expect(parseBackup(JSON.stringify(broken)).ok).toBe(false);
  });

  it('بيرفض نسخة ناقصة جزء', () => {
    const broken = { ...buildBackup(data()), data: { ...data(), txns: undefined } };
    expect(parseBackup(JSON.stringify(broken)).ok).toBe(false);
  });

  it('CSV بيتحمل بالعربي وبيفصل الأعمدة صح', () => {
    const csv = txnsToCsv([txn({ note: 'ملاحظة, بفاصلة' })], [profile()]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"ملاحظة, بفاصلة"');
    expect(csv.split('\r\n')[0]).toContain('التاريخ');
  });

  it('CSV للمصاريف فيه النوع والمبلغ', () => {
    const csv = expensesToCsv([expense({ amount: 1550 })], [], () => 'بنزين');
    expect(csv).toContain('15.50');
    expect(csv).toContain('بنزين');
  });
});
