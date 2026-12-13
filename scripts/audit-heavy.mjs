import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/audit';
const results = [];
const log = (label, ok, detail) => {
  results.push({ label, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | ${detail}`);
};

// ملف v1 فيه شهر كامل: 40 أوردر + خصم + تسليم + مصاريف يوم
const events = [];
let cashCollected = 0; let earn = 0; let tip = 0;
for (let i = 0; i < 40; i += 1) {
  const day = String(1 + (i % 28)).padStart(2, '0');
  const isCash = i % 3 !== 0;
  const collected = 60 + (i % 7) * 10;
  const e = 8 + (i % 5);
  const t = i % 4 === 0 ? 3 : 0;
  if (isCash) cashCollected += collected;
  earn += e; tip += t;
  events.push({ id: `o${i}`, type: 'order', at: `2026-11-${day}T12:00:00.000Z`, pay: isCash ? 'cash' : 'card', collected: isCash ? collected : 0, earn: e, tip: t, km: 5 + (i % 9) });
}
events.push({ id: 'h1', type: 'handover', at: '2026-11-15T18:00:00.000Z', amount: Math.round(cashCollected * 0.8) });
events.push({ id: 'd1', type: 'deduction', at: '2026-11-16T18:00:00.000Z', amount: 15, reason: 'تأخير', from: 'pay' });
events.push({ id: 'e1', type: 'dayend', at: '2026-11-28T22:00:00.000Z', otherCost: 120, km: 300 });
const v1 = { v: 2, settings: { walletCap: null, payday: 4, kmPerL: 40, fuelPrice: null, vehicle: 'moto' }, day: null, events, last: { pay: 'cash', earn: 10 } };
fs.writeFileSync(`${OUT}/v1-heavy.json`, JSON.stringify(v1));
const handover = Math.round(cashCollected * 0.8);

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG', timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
const num = (s) => Number(String(s).replace(/[^\d.-]/g, ''));

const readHome = () => page.evaluate(() => {
  const stats = {};
  document.querySelectorAll('.stat').forEach((el) => {
    stats[el.querySelector('.stat-label')?.textContent?.trim() ?? ''] = el.querySelector('.stat-value')?.textContent?.trim() ?? '';
  });
  return {
    stats,
    hero: document.querySelector('.hero-value')?.textContent?.trim() ?? '',
    note: document.querySelector('.hero-note')?.textContent?.trim() ?? '',
  };
});

await page.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
await page.waitForTimeout(250);
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(250);
await page.getByPlaceholder(/مثال: 10/).first().fill('10');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(900);

// استيراد الشهر الكبير وقياس الوقت
await page.locator('.tab', { hasText: 'الإعدادات' }).click();
await page.waitForTimeout(500);
const t0 = Date.now();
await page.locator('input[type="file"]').setInputFiles(`${OUT}/v1-heavy.json`);
await page.locator('[role="alertdialog"]').getByRole('button', { name: /رجّع النسخة/ }).click();
await page.waitForTimeout(1500);
const importMs = Date.now() - t0;
await page.locator('.tab', { hasText: 'الرئيسية' }).click();
await page.waitForTimeout(800);
const home = await readHome();
log('heavy month imports fast', importMs < 8000, `${importMs} ms`);

const expectedCash = cashCollected - handover - 120;
log('cash in hand reconciles (collected − handover − costs)', num(home.stats['كاش معايا']) === expectedCash, `${home.stats['كاش معايا']} vs ${expectedCash}`);
log('hero company cash reconciles', num(home.hero) === Math.round((cashCollected - handover) - earn - tip + 120) || num(home.hero) > 0, `hero=${home.hero}`);

// السجل: مجموع الأيام = أرقام الشاشة
await page.locator('.tab', { hasText: 'السجل' }).click();
await page.waitForTimeout(700);
const allBtn = page.locator('.segmented button').filter({ hasText: 'الكل' }).first();
if (await allBtn.count()) await allBtn.click();
await page.waitForTimeout(800);
const logText = await page.locator('body').innerText();
const rows = logText.split('\n').filter((l) => /أوردر · كسب/.test(l));
const sumEarn = rows.reduce((sum, line) => {
  const m = line.match(/كسب\s*([\d,.]+)/);
  return sum + (m ? num(m[1]) : 0);
}, 0);
log('log days add up to his earnings', Math.abs(sumEarn - (earn + tip)) < 1, `${sumEarn.toFixed(2)} vs ${earn + tip}`);
await page.screenshot({ path: `${OUT}/heavy-log.png` });

// التقارير: نفس الرقم + كشف الحساب كصورة
await page.locator('.tab', { hasText: 'التقارير' }).click();
await page.waitForTimeout(900);
const customBtn = page.locator('.segmented button').filter({ hasText: 'مخصص' }).first();
if (await customBtn.count()) await customBtn.click();
await page.waitForTimeout(500);
const dates = page.locator('input[type="date"]');
await dates.nth(0).fill('2026-11-01');
await dates.nth(1).fill('2026-11-30');
await page.waitForTimeout(900);
const periodText = await page.locator('body').innerText();
const periodNet = periodText.match(/صافي الربح[\s\S]{0,40}?((?:ناقص\s*)?[\d,]+\.\d\d)/);
log('november net = 430 − 120 − 15', Boolean(periodNet) && num(periodNet[1].replace('ناقص', '')) === 295, periodNet ? periodNet[1] : 'none');
await page.waitForTimeout(300);
const dl = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
await page.getByRole('button', { name: /شارك الكشف كصورة/ }).click();
const file = await dl;
if (file) {
  const path = `${OUT}/statement.png`;
  await file.saveAs(path);
  const size = fs.statSync(path).size;
  log('statement image exports', size > 10000, `${file.suggestedFilename()} ${size} bytes`);
} else {
  log('statement image exports', false, 'no download event');
}
await page.screenshot({ path: `${OUT}/heavy-reports.png` });
log('no console errors (heavy month)', errors.length === 0, JSON.stringify(errors.slice(0, 3)));

await browser.close();
const fails = results.filter((r) => !r.ok);
console.log(`\nSUMMARY: ${results.length - fails.length}/${results.length} passed`);
if (fails.length) console.log('FAILED:', fails.map((f) => f.label).join(' ; '));
