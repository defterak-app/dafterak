import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots3';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });

for (const width of [320, 390]) {
  const context = await browser.newContext({
    viewport: { width, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG',
    timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'كمل' }).click();
  await page.waitForTimeout(200);
  await page.locator('input[placeholder="مثال: 10 جنيه لكل أوردر"]').fill('10');
  await page.getByRole('button', { name: 'يلا نبدأ' }).click();
  await page.waitForTimeout(900);

  // داكن
  await page.getByRole('button', { name: 'الإعدادات', exact: true }).click();
  await page.waitForTimeout(400);
  await page.getByRole('tab', { name: 'داكن' }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'الرئيسية', exact: true }).click();
  await page.waitForTimeout(500);

  const box = await page.evaluate(() => {
    const fab = document.querySelector('.fab')?.getBoundingClientRect();
    const bar = document.querySelector('.tabbar-inner')?.getBoundingClientRect();
    return {
      fab: fab && { top: Math.round(fab.top), bottom: Math.round(fab.bottom), left: Math.round(fab.left), right: Math.round(fab.right), height: Math.round(fab.height) },
      bar: bar && { top: Math.round(bar.top), bottom: Math.round(bar.bottom) },
      overlap: Boolean(fab && bar && fab.bottom > bar.top),
      vh: window.innerHeight,
    };
  });
  console.log(width, JSON.stringify(box));
  await page.screenshot({ path: `${OUT}/dark-${width}.png` });
  await context.close();
}
await browser.close();
