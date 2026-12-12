import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots3';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG',
  timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true, acceptDownloads: true,
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const log = (...a) => console.log(...a);

await page.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
await page.waitForTimeout(200);
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(200);
await page.locator('input[placeholder="مثال: 10 جنيه لكل أوردر"]').fill('10');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(900);

// أوردر واحد صغير: 20 جنيه → كسبي 10
await page.getByRole('button', { name: 'أوردر جديد' }).click();
await page.waitForTimeout(250);
for (const d of ['2', '0']) await page.locator('.keypad button').filter({ hasText: new RegExp(`^${d}$`) }).first().click();
await page.getByRole('button', { name: 'حفظ الأوردر' }).click();
await page.waitForTimeout(500);

// مصروف متكرر 900 في الشهر → اليوم يبقى خسارة
await page.getByRole('button', { name: 'مصروف' }).first().click();
await page.waitForTimeout(300);
await page.locator('.input-amount').fill('900');
await page.locator('.sheet label.row input[type="checkbox"]').check();
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(700);

// كشف الحساب لفترة كل أيامها خسارة
await page.getByRole('button', { name: 'التقارير', exact: true }).first().click();
await page.waitForTimeout(800);
const dl = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
await page.getByRole('button', { name: /شارك الكشف كصورة/ }).click();
const download = await dl;
if (download) {
  await download.saveAs(`${OUT}/statement-negative.png`);
  log('STATEMENT', fs.statSync(`${OUT}/statement-negative.png`).size, 'bytes');
}
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/reports-negative.png` });
log('REPORTS SHOT ok');

// الرئيسية بالوضع الداكن 390
await page.getByRole('button', { name: 'الإعدادات', exact: true }).first().click();
await page.waitForTimeout(400);
await page.getByRole('tab', { name: 'داكن' }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'الرئيسية', exact: true }).first().click();
await page.waitForTimeout(7200);
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/home-dark-390.png` });
const box = await page.evaluate(() => {
  const fab = document.querySelector('.fab')?.getBoundingClientRect();
  const bar = document.querySelector('.tabbar-inner')?.getBoundingClientRect();
  return { fabBottom: fab && Math.round(fab.bottom), barTop: bar && Math.round(bar.top), overlap: Boolean(fab && bar && fab.bottom > bar.top) };
});
log('FAB', JSON.stringify(box));
log('CONSOLE ERRORS', JSON.stringify(errors));
await browser.close();
