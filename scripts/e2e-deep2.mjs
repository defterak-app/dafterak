import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots2';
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
  acceptDownloads: true,
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

const log = (...a) => console.log(...a);
async function shot(name) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  log('shot', name);
}
async function keypad(amount) {
  for (const ch of String(amount)) {
    const label = ch === '.' ? '٫' : ch;
    await page.locator('.keypad button').filter({ hasText: new RegExp(`^${label.replace('.', '\\.')}$`) }).first().click();
  }
}
async function addOrder(amount, mode = 'cash') {
  await page.getByRole('button', { name: 'أوردر جديد' }).click();
  await page.waitForTimeout(250);
  await keypad(amount);
  if (mode === 'card') await page.getByRole('tab', { name: 'كارت' }).click();
  await page.getByRole('button', { name: 'حفظ الأوردر' }).click();
  await page.waitForTimeout(450);
}

await page.goto(base, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
await page.waitForTimeout(250);
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(250);
await page.locator('input[placeholder="مثال: 10 جنيه لكل أوردر"]').fill('10');
await page.locator('input[placeholder="اختياري"]').nth(1).fill('400');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(800);

await addOrder('120');
await addOrder('90', 'card');

// 2) المركبة والصيانة
await page.getByRole('button', { name: /المركبة والصيانة/ }).click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: /عدّل العداد/ }).click();
await page.waitForTimeout(400);
await page.locator('.sheet .input-amount').fill('12500');
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(600);
await page.getByRole('button', { name: /تذكير صيانة/ }).click();
await page.waitForTimeout(400);
await page.locator('.sheet .input.num').fill('14500');
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(700);
await shot('12-vehicle');
await page.getByRole('button', { name: 'رجوع' }).click();
await page.waitForTimeout(500);

// 3) مستحقات وخصومات
await page.getByRole('button', { name: 'الإعدادات', exact: true }).first().click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: /الخصومات والمستحقات/ }).click();
await page.waitForTimeout(600);
await shot('13-money-empty');
await page.getByRole('button', { name: /سجّل مستحق جديد/ }).click();
await page.waitForTimeout(400);
await page.locator('.input-amount').fill('100');
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(700);
await page.getByRole('button', { name: 'استلمتها' }).first().click();
await page.waitForTimeout(700);
await page.getByRole('button', { name: /سجّل خصم/ }).click();
await page.waitForTimeout(400);
await page.locator('.input-amount').fill('15');
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(700);
await shot('14-money');
await page.getByRole('button', { name: 'رجوع' }).click();
await page.waitForTimeout(500);

// 4) مصروف متكرر
await page.getByRole('button', { name: 'المصاريف', exact: true }).first().click();
await page.waitForTimeout(500);
await page.getByRole('tab', { name: 'متكررة شهريًا' }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: /مصروف متكرر جديد/ }).click();
await page.waitForTimeout(400);
await page.locator('.input-amount').fill('900');
await page.locator('.sheet label.row input[type="checkbox"]').check();
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(800);
await shot('15-recurring');

// 5) كشف الحساب كصورة
await page.getByRole('button', { name: 'التقارير', exact: true }).first().click();
await page.waitForTimeout(800);
const downloadPromise = page.waitForEvent('download', { timeout: 20000 }).catch(() => null);
await page.getByRole('button', { name: /شارك الكشف كصورة/ }).click();
const download = await downloadPromise;
if (download) {
  const target = `${OUT}/statement.png`;
  await download.saveAs(target);
  log('STATEMENT', download.suggestedFilename(), fs.statSync(target).size, 'bytes');
} else {
  log('STATEMENT download did not fire');
}
await page.waitForTimeout(800);
await shot('16-reports');

log('CONSOLE ERRORS', JSON.stringify(errors));
await browser.close();
