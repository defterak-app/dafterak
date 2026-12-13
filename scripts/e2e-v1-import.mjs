import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots5';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const log = (...a) => console.log(...a);

const v1ctx = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG',
  timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true, acceptDownloads: true,
});
const v1 = await v1ctx.newPage();
await v1.goto('https://benzinek.pages.dev', { waitUntil: 'networkidle' });
await v1.waitForTimeout(600);

const click = (sel) => v1.locator(sel).evaluate((el) => el.click());
const fillIfVisible = async (sel, value) => {
  if (await v1.locator(sel).isVisible()) await v1.locator(sel).fill(String(value));
};

await click('#btn-start-day');
await v1.waitForTimeout(600);

async function order(collected, earn, tip, card = false) {
  await click('#btn-add-order');
  await v1.waitForTimeout(500);
  await fillIfVisible('#o-collected', collected);
  await fillIfVisible('#o-earn', earn);
  if (tip) await fillIfVisible('#o-tip', tip);
  if (card) await v1.locator('[data-pay="card"]').evaluate((el) => el.click());
  await v1.waitForTimeout(150);
  await click('#btn-save-order');
  await v1.waitForTimeout(500);
}

await order(120, 10, 5);
await order(200, 15, 0, true);
await order(80, 8, 0);

await click('#btn-add-deduction');
await v1.waitForTimeout(500);
await fillIfVisible('#d-amount', 7);
await fillIfVisible('#d-reason', 'تأخير');
await click('#btn-save-deduction');
await v1.waitForTimeout(500);

await click('#btn-handover');
await v1.waitForTimeout(500);
await fillIfVisible('#h-amount', 100);
await click('#btn-save-handover');
await v1.waitForTimeout(500);

await click('#btn-end-day');
await v1.waitForTimeout(700);
await fillIfVisible('#e-other', 40);
await fillIfVisible('#e-km', 60);
await click('#btn-confirm-endday');
await v1.waitForTimeout(800);

log('V1 TEXT:', (await v1.evaluate(() => document.body.innerText)).slice(0, 300).replace(/\n+/g, ' | '));
await v1.screenshot({ path: `${OUT}/v1-filled.png` });

const dl = v1.waitForEvent('download', { timeout: 15000 }).catch(() => null);
await click('#btn-export');
const file = await dl;
if (!file) {
  log('V1 EXPORT FAILED');
} else {
  const target = `${OUT}/v1-export.json`;
  await file.saveAs(target);
  const raw = fs.readFileSync(target, 'utf8');
  const parsed = JSON.parse(raw);
  log('V1 EXPORT', file.suggestedFilename(), raw.length, 'bytes');
  log('V1 KEYS:', JSON.stringify(Object.keys(parsed)));
  log('V1 SETTINGS:', JSON.stringify(parsed.settings));
  log('V1 TYPES:', JSON.stringify(parsed.events.map((e) => e.type)));
  log('V1 EVENTS:', JSON.stringify(parsed.events.slice(0, 4)));
}

/* v2: محاولة استيراد الملف */
const v2ctx = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG',
  timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true,
});
const v2 = await v2ctx.newPage();
await v2.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });
await v2.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
await v2.waitForTimeout(200);
await v2.getByRole('button', { name: 'كمل' }).click();
await v2.waitForTimeout(200);
await v2.locator('input[placeholder="مثال: 10 جنيه لكل أوردر"]').fill('10');
await v2.getByRole('button', { name: 'يلا نبدأ' }).click();
await v2.waitForTimeout(900);
await v2.getByRole('button', { name: 'الإعدادات', exact: true }).first().click();
await v2.waitForTimeout(600);

if (fs.existsSync(`${OUT}/v1-export.json`)) {
  await v2.locator('input[type="file"]').setInputFiles(`${OUT}/v1-export.json`);
  await v2.waitForTimeout(1500);
  const toast = await v2.locator('.toast').innerText().catch(() => '(no toast)');
  log('V2 IMPORT TOAST:', JSON.stringify(toast.trim()));
  await v2.screenshot({ path: `${OUT}/v2-import-result.png` });
}
await browser.close();
