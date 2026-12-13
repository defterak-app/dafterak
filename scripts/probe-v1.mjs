import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots5';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ar-EG', hasTouch: true, isMobile: true, acceptDownloads: true });
const page = await ctx.newPage();
await page.goto('https://benzinek.pages.dev', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);

const snap = async (label) => {
  const info = await page.evaluate(() => {
    const vis = (el) => Boolean(el && el.offsetParent !== null);
    const ids = ['btn-start-day', 'btn-add-order', 'btn-add-deduction', 'btn-handover', 'btn-end-day', 'btn-export', 'sheet-order', 'o-collected', 'o-earn', 'o-tip', 'd-amount', 'h-amount', 'e-other', 'e-km', 'btn-save-order', 'btn-confirm-endday'];
    const out = {};
    for (const id of ids) { const el = document.getElementById(id); out[id] = el ? (vis(el) ? 'visible' : 'hidden') : 'missing'; }
    return out;
  });
  console.log(label, JSON.stringify(info));
};
await snap('initial');
await page.locator('#btn-start-day').evaluate((el) => el.click());
await page.waitForTimeout(700);
await snap('after start');
await page.locator('#btn-add-order').evaluate((el) => el.click());
await page.waitForTimeout(700);
await snap('after add order');
await page.screenshot({ path: `${OUT}/v1-order-sheet.png` });
console.log('TEXT:', (await page.evaluate(() => document.body.innerText)).slice(0, 500).replace(/\n/g, ' | '));
await browser.close();
