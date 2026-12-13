import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, locale:'ar-EG', timezoneId:'Africa/Cairo', hasTouch:true, isMobile:true });
const page = await ctx.newPage();
await page.goto('https://dafterak.pages.dev', { waitUntil:'networkidle' });
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
await page.waitForTimeout(250);
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(250);
await page.getByPlaceholder(/مثال: 10/).first().fill('10');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(900);
for (const d of ['1','0','0']) { await page.getByRole('button', { name: d, exact:true }).first().click(); }
await page.locator('.key-confirm').click();
await page.waitForTimeout(800);
for (const d of ['5','0']) { await page.getByRole('button', { name: d, exact:true }).first().click(); }
await page.locator('.fab').click().catch(()=>{});
console.log('--- opened?');
