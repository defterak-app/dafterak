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
async function readNums() {
  return page.evaluate(() => ({
    hero: document.querySelector('.hero-value')?.textContent?.trim(),
    note: document.querySelector('.hero-note')?.textContent?.trim(),
    stats: Array.from(document.querySelectorAll('.stat')).map((el) => el.innerText.replace(/\n/g, ' | ')),
  }));
}

await page.goto(base, { waitUntil: 'networkidle' });

// 1) نموذج العمولة: أوبر عربية 25%
await page.getByRole('button', { name: /أوبر عربية/ }).click();
await page.waitForTimeout(250);
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(250);
await page.locator('input[placeholder="مثال: 25"]').fill('25');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(800);

// أوردر كارت 100 جنيه، وأوردر كاش 200 جنيه
await addOrder('100', 'card');
await addOrder('200');
log('COMMISSION', JSON.stringify(await readNums()));
await shot('01-commission-home');

// 2) ملف شغل تاني بنموذج المبلغ المباشر
await page.getByRole('button', { name: 'الإعدادات' }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: /زوّد ملف شغل/ }).first().click();
await page.waitForTimeout(700);
await page.getByRole('button', { name: 'زوّد ملف شغل' }).last().click();
await page.waitForTimeout(500);
await page.locator('input[placeholder="مثال: طلبات موتوسيكل"]').fill('شغل حر');
await page.getByRole('button', { name: 'مبلغ مباشر' }).click();
await page.waitForTimeout(200);
await shot('02-new-profile');
await page.getByRole('button', { name: 'حفظ' }).click();
await page.waitForTimeout(700);
await page.getByRole('button', { name: 'رجوع' }).click();
await page.waitForTimeout(400);
await shot('03-settings-profiles');

// التبديل للملف التاني وإضافة أوردر مباشر
await page.getByRole('button', { name: 'الرئيسية' }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: 'شغل حر' }).first().click();
await page.waitForTimeout(400);
await addOrder('150');
log('DIRECT', JSON.stringify(await readNums()));
await shot('04-direct-home');

// 3) قفل PIN
await page.getByRole('button', { name: 'الإعدادات' }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: /اقفل التطبيق برقم سري|تغيير الرقم السري/ }).click();
await page.waitForTimeout(400);
const pinInput = page.locator('.sheet input[type="password"]');
await pinInput.fill('1234');
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(500);
await shot('05-pin-set');

await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(900);
await shot('06-after-reload');

// إدخال رقم غلط بعدين صح
await page.locator('.keypad button').filter({ hasText: /^9$/ }).first().click();
await page.locator('.keypad button').filter({ hasText: /^9$/ }).first().click();
await page.locator('.keypad button').filter({ hasText: /^9$/ }).first().click();
await page.locator('.keypad button').filter({ hasText: /^9$/ }).first().click();
await page.waitForTimeout(600);
const wrong = await page.locator('.lock-error').innerText().catch(() => '');
log('WRONG PIN MESSAGE', JSON.stringify(wrong.trim()));
for (const d of ['1', '2', '3', '4']) {
  await page.locator('.keypad button').filter({ hasText: new RegExp(`^${d}$`) }).first().click();
}
await page.waitForTimeout(900);
const unlocked = await page.locator('.hero-value').count();
log('UNLOCKED', unlocked > 0);
await shot('07-unlocked');

log('CONSOLE ERRORS', JSON.stringify(errors));
await browser.close();
