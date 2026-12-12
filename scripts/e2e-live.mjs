import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots';
fs.mkdirSync(OUT, { recursive: true });
const base = process.env.BASE || 'https://dafterak.pages.dev';

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'ar-EG',
  timezoneId: 'Africa/Cairo',
  hasTouch: true,
  isMobile: true,
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

const log = (...args) => console.log(...args);

async function top() {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
}
async function shot(name) {
  await top();
  await page.waitForTimeout(280);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log('shot', name);
}

async function keypad(amount) {
  for (const ch of String(amount)) {
    const label = ch === '.' ? '٫' : ch;
    await page.locator('.keypad button').filter({ hasText: new RegExp(`^${label.replace('.', '\\.')}$`) }).first().click();
  }
}

async function addOrder(amount, mode = 'cash', tip = null) {
  await page.getByRole('button', { name: 'أوردر جديد' }).click();
  await page.waitForTimeout(250);
  await keypad(amount);
  if (mode === 'card') await page.getByRole('tab', { name: 'كارت' }).click();
  if (tip) {
    await page.getByRole('button', { name: /تفاصيل أكتر/ }).click();
    await page.waitForTimeout(150);
    await page.locator('input.input.num').first().fill(String(tip));
  }
  await page.getByRole('button', { name: 'حفظ الأوردر' }).click();
  await page.waitForTimeout(450);
}

await page.goto(base, { waitUntil: 'networkidle' });
await shot('01-onboarding');

await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
await page.waitForTimeout(200);
await shot('02-vehicle-step');
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(200);
await page.locator('input[placeholder="مثال: 10 جنيه لكل أوردر"]').fill('10');
await page.locator('input[placeholder="اختياري"]').nth(0).fill('2500');
await page.locator('input[placeholder="اختياري"]').nth(1).fill('400');
await shot('03-numbers-step');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(800);
await shot('04-home-empty');

await addOrder('120');
await shot('05-first-order');

await addOrder('85.5', 'card', 5);
await addOrder('240');
await addOrder('60');
await addOrder('150', 'cash', 10);
await addOrder('95', 'card');
await shot('06-home-with-orders');

// مصروف بنزين 40
await page.getByRole('button', { name: 'مصروف' }).first().click();
await page.waitForTimeout(250);
await page.locator('.input-amount').fill('40');
await shot('07-expense-sheet');
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(500);

// خصم 5
await page.getByRole('button', { name: 'خصم' }).first().click();
await page.waitForTimeout(250);
await page.locator('.input-amount').fill('5');
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(500);

// تسليم كاش 200
await page.getByRole('button', { name: 'تسليم كاش' }).click();
await page.waitForTimeout(250);
await page.locator('.input-amount').fill('200');
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(700);
await shot('08-home-full');

const numbers = await page.evaluate(() => ({
  hero: document.querySelector('.hero-value')?.textContent?.trim(),
  note: document.querySelector('.hero-note')?.textContent?.trim(),
  stats: Array.from(document.querySelectorAll('.stat')).map((el) => el.innerText.replace(/\n/g, ' | ')),
  today: Array.from(document.querySelectorAll('.stat-value')).slice(0, 3).map((el) => el.textContent),
}));
log('NUMBERS', JSON.stringify(numbers));

// تعديل وحذف
await page.locator('.list-row .list-row-main').first().click();
await page.waitForTimeout(400);
await shot('09-edit-order');
await page.getByRole('button', { name: 'إلغاء' }).first().click();
await page.waitForTimeout(300);

// إقفال اليوم
await page.getByRole('button', { name: 'اقفل اليوم' }).click();
await page.waitForTimeout(300);
await shot('10-close-day');
await page.getByRole('button', { name: 'اقفل اليوم' }).last().click();
await page.waitForTimeout(700);
await shot('11-day-closed');

// وردية
await page.getByRole('button', { name: 'وردية' }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: 'ابدأ وردية' }).click();
await page.waitForTimeout(500);
await shot('12-shifts');
await page.getByRole('button', { name: 'رجوع' }).click();
await page.waitForTimeout(400);

// التقارير
await page.getByRole('button', { name: 'التقارير' }).click();
await page.waitForTimeout(700);
await shot('13-reports');

// المصاريف
await page.getByRole('button', { name: 'المصاريف' }).click();
await page.waitForTimeout(500);
await shot('14-expenses');

// السجل
await page.getByRole('button', { name: 'السجل' }).click();
await page.waitForTimeout(500);
await shot('15-history');

// الإعدادات
await page.getByRole('button', { name: 'الإعدادات' }).click();
await page.waitForTimeout(500);
await shot('16-settings');

// داكن
await page.getByRole('tab', { name: 'داكن' }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: 'الرئيسية' }).click();
await page.waitForTimeout(600);
await shot('17-home-dark');

// عربي أرقام
await page.getByRole('button', { name: 'الإعدادات' }).click();
await page.waitForTimeout(400);
await page.getByRole('tab', { name: '١٢٣' }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'الرئيسية' }).click();
await page.waitForTimeout(500);
await shot('18-home-arabic-digits');

log('CONSOLE ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
