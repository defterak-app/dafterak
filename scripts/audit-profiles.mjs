import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/audit';
fs.mkdirSync(OUT, { recursive: true });
const log = (label, ok, detail) => console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | ${detail}`);

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 320, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG',
  timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true, colorScheme: 'light',
});
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
const text = () => page.locator('body').innerText();

async function typeAmount(digits) {
  for (const d of digits) {
    await page.getByRole('button', { name: d, exact: true }).first().click();
    await page.waitForTimeout(50);
  }
}

await page.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /أوبر عربية/ }).click();
await page.waitForTimeout(250);
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(250);
const rate = page.getByPlaceholder('مثال: 25');
if (await rate.count()) await rate.fill('25');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(900);

// أوردر كاش على أوبر
await page.locator('.fab').click();
await page.waitForTimeout(500);
await typeAmount('100');
await page.locator('.key-confirm').click();
await page.waitForTimeout(800);

// ملف تاني: طلبات (أمانة) + ملف تالت باسم طويل
await page.locator('.tab', { hasText: 'الإعدادات' }).click();
await page.waitForTimeout(600);
await page.getByRole('button', { name: /ضيف ملف شغل/ }).first().click();
await page.waitForTimeout(800);
await page.getByRole('button', { name: 'ضيف ملف شغل' }).last().click();
await page.waitForTimeout(700);
const nameField = page.locator('.sheet input.input').first();
log('profile sheet opens', await nameField.count() > 0, `${await nameField.count()} name field(s)`);
await nameField.fill('طلبات موتوسيكل في المطاعم الكبيرة');
await page.locator('.sheet').getByRole('button', { name: 'حفظ' }).last().click();
await page.waitForTimeout(1000);

await page.getByRole('button', { name: 'رجوع' }).first().click();
await page.waitForTimeout(700);
await page.locator('.tab', { hasText: 'الرئيسية' }).click();
await page.waitForTimeout(700);
const home = (await text()).replace(/\n+/g, ' | ');
log('three profiles in the switcher', /كل الشغل/.test(home), home.slice(0, 260));
await page.getByRole('button', { name: 'كل الشغل', exact: true }).click();
await page.waitForTimeout(700);
const allHome = (await text()).replace(/\n+/g, ' | ');
log('all-work view warns about the platform debt', /للمنصات/.test(allHome), allHome.slice(0, 320));
await page.screenshot({ path: `${OUT}/all-profiles-320.png` });

// تبديل لملف أوبر
await page.getByRole('button', { name: /أوبر عربية/ }).first().click();
await page.waitForTimeout(700);
const uber = (await text()).replace(/\n+/g, ' | ');
log('switching to uber keeps the debt', /عليّ لـأوبر/.test(uber) && /25\.00/.test(uber), uber.slice(0, 200));
await page.screenshot({ path: `${OUT}/uber-home-320.png` });

// ملف الطلبات: كاش شركة
await page.getByRole('button', { name: /طلبات موتوسيكل في المطاعم/ }).first().click();
await page.waitForTimeout(700);
const talabat = (await text()).replace(/\n+/g, ' | ');
log('long name profile switches fine', /كاش الشركة اللي معايا/.test(talabat), talabat.slice(0, 200));
await page.screenshot({ path: `${OUT}/talabat-longname-320.png` });

log('no console errors', errors.length === 0, JSON.stringify(errors.slice(0, 3)));
await browser.close();
