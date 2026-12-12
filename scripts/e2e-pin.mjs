import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots2';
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
const shot = async (n) => { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(250); await page.screenshot({ path: `${OUT}/${n}.png` }); log('shot', n); };

await page.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
await page.waitForTimeout(200);
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(200);
await page.locator('input[placeholder="مثال: 10 جنيه لكل أوردر"]').fill('10');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(900);

await page.getByRole('button', { name: 'الإعدادات' }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: /اقفل التطبيق برقم سري/ }).click();
await page.waitForTimeout(400);
await page.locator('.sheet input[type="password"]').fill('1234');
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(400);
await page.locator('.sheet input[type="password"]').fill('1234');
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(700);
log('PIN SAVED', await page.evaluate(async () => {
  const db = await new Promise((resolve) => {
    const req = indexedDB.open('dafterak');
    req.onsuccess = () => resolve(req.result);
  });
  const tx = db.transaction('settings', 'readonly');
  const store = tx.objectStore('settings');
  const row = await new Promise((resolve) => { const r = store.get('app'); r.onsuccess = () => resolve(r.result); });
  return Boolean(row && row.pinHash);
}));

await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
log('LOCKED AFTER RELOAD', (await page.locator('.lock-dots').count()) > 0);
await shot('20-lock');
for (const d of ['9', '9', '9', '9']) await page.locator('.keypad button').filter({ hasText: new RegExp(`^${d}$`) }).first().click();
await page.waitForTimeout(600);
log('WRONG PIN MSG', JSON.stringify((await page.locator('.lock-error').innerText()).trim()));
await shot('21-lock-wrong');
for (const d of ['1', '2', '3', '4']) await page.locator('.keypad button').filter({ hasText: new RegExp(`^${d}$`) }).first().click();
await page.waitForTimeout(900);
log('UNLOCKED', (await page.locator('.hero-value').count()) > 0);
await shot('22-unlocked');
log('CONSOLE ERRORS', JSON.stringify(errors));
await browser.close();
