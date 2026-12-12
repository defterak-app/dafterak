import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots4';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const log = (...a) => console.log(...a);

for (const width of [390, 320]) {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({
      viewport: { width, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG',
      timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true,
      colorScheme: theme === 'dark' ? 'dark' : 'light',
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });

    // طلبات: لازم يظهر موتوسيكل/عجلة/مشي بس
    await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
    await page.waitForTimeout(350);
    const talabat = await page.locator('.card').filter({ hasText: 'المركبة' }).count();
    const labels = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.screen .card .tiny.muted')).map((el) => el.textContent?.trim()),
    );
    log(width, theme, 'TALABAT vehicles ->', JSON.stringify(labels));
    if (width === 390) await page.screenshot({ path: `${OUT}/talabat-${theme}-390.png` });
    if (width === 320) await page.screenshot({ path: `${OUT}/talabat-${theme}-320.png` });

    // رجوع واختيار أوبر: لازم عربية وموتوسيكل بس
    await page.getByRole('button', { name: 'رجوع' }).click();
    await page.waitForTimeout(350);
    await page.getByRole('button', { name: /أوبر عربية/ }).click();
    await page.waitForTimeout(350);
    const uber = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.screen .card .tiny.muted')).map((el) => el.textContent?.trim()),
    );
    log(width, theme, 'UBER vehicles ->', JSON.stringify(uber));
    if (width === 390) await page.screenshot({ path: `${OUT}/uber-${theme}-390.png` });

    // من الأول (هظبطه بنفسي): لازم الأربعة
    await page.getByRole('button', { name: 'رجوع' }).click();
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: /أنا هظبطه بنفسي/ }).click();
    await page.waitForTimeout(350);
    const custom = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.screen .card .tiny.muted')).map((el) => el.textContent?.trim()),
    );
    log(width, theme, 'CUSTOM vehicles ->', JSON.stringify(custom));
    if (width === 390) await page.screenshot({ path: `${OUT}/custom-${theme}-390.png` });

    log(width, theme, 'errors', JSON.stringify(errors), 'cards', talabat);
    await context.close();
  }
}
await browser.close();
