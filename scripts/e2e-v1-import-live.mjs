import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots6';
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG',
  timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true,
});
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

await page.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
await page.waitForTimeout(200);
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(200);
await page.locator('input[placeholder="مثال: 10 جنيه لكل أوردر"]').fill('10');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(900);

await page.locator('.tab', { hasText: 'الإعدادات' }).click();
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/01-settings-before.png` });

await page.locator('input[type="file"]').setInputFiles('/downloads/shots5/v1-export.json');
const dialog = page.locator('[role="alertdialog"]');
await dialog.waitFor({ state: 'visible', timeout: 8000 });
log('DIALOG TITLE:', await dialog.locator('.sheet-head').innerText());
log('DIALOG TEXT:', (await dialog.innerText()).replace(/\n+/g, ' | '));
await page.screenshot({ path: `${OUT}/02-v1-confirm.png` });

await dialog.getByRole('button', { name: 'رجّع النسخة' }).click();
await page.waitForTimeout(1600);
log('TOAST:', JSON.stringify((await page.locator('.toast').innerText().catch(() => '(none)')).trim()));

await page.locator('.tab', { hasText: 'الرئيسية' }).click();
await page.waitForTimeout(800);
log('HOME:', (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 500));
await page.screenshot({ path: `${OUT}/03-home-after.png` });

await page.locator('.tab', { hasText: 'السجل' }).click();
await page.waitForTimeout(800);
log('LOG:', (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 600));
await page.screenshot({ path: `${OUT}/04-log-after.png` });

await page.locator('.tab', { hasText: 'الإعدادات' }).click();
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/05-settings-after.png` });

log('ERRORS:', JSON.stringify(errors.slice(0, 5)));
await browser.close();
