import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots';
fs.mkdirSync(OUT, { recursive: true });

const base = process.env.BASE || 'http://localhost:4173';

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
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
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});
page.on('pageerror', (err) => errors.push(String(err)));

async function shot(name) {
  await page.waitForTimeout(320);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
  console.log('shot', name);
}

async function text(selector) {
  return (await page.locator(selector).first().innerText()).trim();
}

await page.goto(base, { waitUntil: 'networkidle' });
await shot('01-onboarding');

// اختيار بريسيت طلبات موتوسيكل
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
await page.waitForTimeout(250);
await shot('02-onboarding-vehicle');
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(250);

// تعبئة الأرقام: حقي في الأوردر 10 جنيه، سقف 2500، هدف 400
const inputs = page.locator('input.input');
await page.locator('input[placeholder="مثال: 10 جنيه لكل أوردر"]').fill('10');
await page.locator('input[placeholder="اختياري"]').nth(0).fill('2500');
await page.locator('input[placeholder="اختياري"]').nth(1).fill('400');
await shot('03-onboarding-numbers');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(700);
await shot('04-home-empty');

const homeCompany = await text('.hero-value');
console.log('company cash after onboarding:', homeCompany);

// أوردر كاش 120 جنيه
await page.getByRole('button', { name: 'أوردر جديد' }).click();
await page.waitForTimeout(300);
for (const digit of ['1', '2', '0']) {
  await page.locator('.keypad button', { hasText: new RegExp(`^${digit}$`) }).first().click();
}
await shot('05-entry-sheet');
await page.getByRole('button', { name: 'حفظ الأوردر' }).click();
await page.waitForTimeout(600);
await shot('06-home-one-order');

// أوردر كارت 85.50 مع بقشيش 5
await page.getByRole('button', { name: 'أوردر جديد' }).click();
await page.waitForTimeout(300);
for (const digit of ['8', '5', '.', '5', '0']) {
  await page.locator('.keypad button', { hasText: new RegExp(`^${digit === '.' ? '٫' : digit}$`) }).first().click();
}
await page.getByRole('tab', { name: 'كارت' }).click();
await page.getByRole('button', { name: /تفاصيل أكتر/ }).click();
await page.waitForTimeout(200);
await page.locator('input.input.num').first().fill('5');
await shot('07-entry-extras');
await page.getByRole('button', { name: 'حفظ الأوردر' }).click();
await page.waitForTimeout(600);
await shot('08-home-two-orders');

// مصروف بنزين 200
await page.getByRole('button', { name: 'مصروف' }).first().click();
await page.waitForTimeout(300);
await page.locator('.input-amount').fill('200');
await shot('09-expense-sheet');
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(600);

// خصم 25
await page.getByRole('button', { name: 'خصم' }).first().click();
await page.waitForTimeout(300);
await page.locator('.input-amount').fill('25');
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(600);

// تسليم كاش 300
await page.getByRole('button', { name: 'تسليم كاش' }).click();
await page.waitForTimeout(300);
await page.locator('.input-amount').fill('300');
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(700);
await shot('10-home-after-actions');

const numbers = await page.evaluate(() => {
  const stats = Array.from(document.querySelectorAll('.stat')).map((el) => el.innerText.replace(/\n/g, ' | '));
  return {
    hero: document.querySelector('.hero-value')?.textContent?.trim(),
    heroNote: document.querySelector('.hero-note')?.textContent?.trim(),
    stats,
    today: Array.from(document.querySelectorAll('.card')[1]?.querySelectorAll('.stat-value') ?? []).map((el) => el.textContent),
  };
});
console.log('NUMBERS', JSON.stringify(numbers, null, 2));

// إقفال اليوم
await page.getByRole('button', { name: 'اقفل اليوم' }).click();
await page.waitForTimeout(300);
await shot('11-close-day-sheet');
await page.getByRole('button', { name: 'اقفل اليوم' }).last().click();
await page.waitForTimeout(700);
await shot('12-home-closed');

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

// الوضع الداكن
await page.getByRole('tab', { name: 'داكن' }).click();
await page.waitForTimeout(400);
await shot('17-settings-dark');
await page.getByRole('button', { name: 'الرئيسية' }).click();
await page.waitForTimeout(600);
await shot('18-home-dark');

console.log('CONSOLE ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
