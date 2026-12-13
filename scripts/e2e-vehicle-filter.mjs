import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots4';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG',
  timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true,
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
await page.waitForTimeout(200);
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(200);
await page.locator('input[placeholder="مثال: 10 جنيه لكل أوردر"]').fill('10');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(900);

await page.getByRole('button', { name: 'الإعدادات', exact: true }).first().click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: /زوّد ملف شغل/ }).first().click();
await page.waitForTimeout(600);
await page.getByRole('button', { name: 'زوّد ملف شغل' }).last().click();
await page.waitForTimeout(500);

async function chips() {
  return page.evaluate(() => {
    const field = Array.from(document.querySelectorAll('.sheet .field')).find((el) =>
      el.textContent?.includes('المركبة'),
    );
    return Array.from(field?.querySelectorAll('.chip') ?? []).map((el) => el.textContent?.trim());
  });
}
console.log('DEFAULT (no platform) ->', JSON.stringify(await chips()));
await page.locator('.sheet input[placeholder="مثال: طلبات"]').fill('أوبر');
await page.waitForTimeout(300);
console.log('UBER ->', JSON.stringify(await chips()));
await page.screenshot({ path: `${OUT}/profile-uber-390.png` });
await page.locator('.sheet input[placeholder="مثال: طلبات"]').fill('طلبات');
await page.waitForTimeout(300);
console.log('TALABAT ->', JSON.stringify(await chips()));
await page.locator('.sheet input[placeholder="مثال: طلبات"]').fill('مطعم البركة');
await page.waitForTimeout(300);
console.log('LOCAL RESTAURANT ->', JSON.stringify(await chips()));
await page.locator('.sheet input[placeholder="مثال: طلبات"]').fill('شركة شحن');
await page.waitForTimeout(300);
console.log('COURIER ->', JSON.stringify(await chips()));
console.log('ERRORS', JSON.stringify(errors));
await browser.close();
