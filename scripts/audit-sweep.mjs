import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/audit';
fs.mkdirSync(OUT, { recursive: true });
const BASE = 'https://dafterak.pages.dev';
const results = [];
const log = (label, ok, detail) => {
  results.push({ label, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | ${detail}`);
};

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });

async function fresh(width = 390, theme = 'light') {
  const ctx = await browser.newContext({
    viewport: { width, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG',
    timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true, colorScheme: theme,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.__errors = errors;
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  return { ctx, page };
}

async function typeAmount(page, digits) {
  for (const d of digits) {
    await page.getByRole('button', { name: d, exact: true }).first().click();
    await page.waitForTimeout(60);
  }
}

async function onboard(page, presetName, fee = '0') {
  await page.getByRole('button', { name: new RegExp(presetName) }).first().click();
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: 'كمل' }).click();
  await page.waitForTimeout(250);
  const feeInput = page.locator('input[placeholder="مثال: 10 جنيه لكل أوردر"]');
  if (await feeInput.count()) await feeInput.fill(fee);
  await page.getByRole('button', { name: 'يلا نبدأ' }).click();
  await page.waitForTimeout(900);
}

async function addOrder(page, digits, card = false) {
  await page.locator('.fab').click();
  await page.waitForTimeout(500);
  await typeAmount(page, digits);
  if (card) await page.getByRole('button', { name: 'كارت', exact: true }).first().click();
  await page.locator('.key-confirm').click();
  await page.waitForTimeout(700);
}

const text = (page) => page.locator('body').innerText();

// ---------- 1) أوبر: نموذج الدين ----------
{
  const { ctx, page } = await fresh();
  await onboard(page, 'أوبر عربية', '25');
  await addOrder(page, '100');
  await addOrder(page, '100');
  const home = (await text(page)).replace(/\n+/g, ' | ');
  log('uber hero shows debt 50', /عليّ لـأوبر/.test(home) && /50\.00/.test(home), home.slice(0, 220));
  await page.screenshot({ path: `${OUT}/uber-home.png` });

  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /الخصومات والمستحقات/ }).click();
  await page.waitForTimeout(600);
  const money = (await text(page)).replace(/\n+/g, ' | ');
  log('uber money screen shows what he owes', /عليّ لـأوبر/.test(money) && /50\.00/.test(money), money.slice(0, 240));
  log('uber money screen hides handover', !/تسليم كاش للشركة/.test(money), 'handover section');
  await page.screenshot({ path: `${OUT}/uber-money.png` });

  // سداد
  await page.getByRole('button', { name: /سجّل دفعة للمنصة/ }).click();
  await page.waitForTimeout(500);
  await page.locator('input.input-amount').fill('30');
  await page.locator('[role="dialog"] button.btn-primary, .sheet button.btn-primary').last().click();
  await page.waitForTimeout(800);
  const after = (await text(page)).replace(/\n+/g, ' | ');
  log('payment reduces the debt to 20', /20\.00/.test(after), after.slice(0, 200));
  await page.screenshot({ path: `${OUT}/uber-money-after-payment.png` });
  log('no console errors (uber)', page.__errors.length === 0, JSON.stringify(page.__errors.slice(0, 3)));
  await ctx.close();
}

// ---------- 2) طلبات: نموذج الأمانة ----------
{
  const { ctx, page } = await fresh();
  await onboard(page, 'طلبات موتوسيكل', '10');
  await addOrder(page, '100');
  const home = (await text(page)).replace(/\n+/g, ' | ');
  log('talabat hero shows company cash 90', /كاش الشركة اللي معايا/.test(home) && /90\.00/.test(home), home.slice(0, 200));
  await page.screenshot({ path: `${OUT}/talabat-home.png` });
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /الخصومات والمستحقات/ }).click();
  await page.waitForTimeout(600);
  const money = (await text(page)).replace(/\n+/g, ' | ');
  log('talabat money screen keeps handover', /تسليم كاش للشركة/.test(money), money.slice(0, 160));
  log('no console errors (talabat)', page.__errors.length === 0, JSON.stringify(page.__errors.slice(0, 3)));
  await ctx.close();
}

// (اتخطينا قسم الملفات المتعددة هنا — بيتجرب في سكربت تاني)

// ---------- 4) 320 + دارك ----------
{
  const { ctx, page } = await fresh(320, 'dark');
  await onboard(page, 'أوبر موتوسيكل', '25');
  await addOrder(page, '200');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/uber-320-dark.png` });
  const home = (await text(page)).replace(/\n+/g, ' | ');
  log('320 dark renders debt hero', /عليّ لـأوبر/.test(home) && /50\.00/.test(home), home.slice(0, 160));
  await ctx.close();
}

// ---------- 5) قفل PIN + نسخة احتياطية ----------
{
  const { ctx, page } = await fresh();
  await onboard(page, 'طلبات موتوسيكل', '10');
  await addOrder(page, '100');
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /اقفل التطبيق برقم سري/ }).click();
  await page.waitForTimeout(500);
  await page.locator('input[type="password"]').fill('1234');
  await page.getByRole('button', { name: 'كمل' }).click();
  await page.waitForTimeout(600);
  await page.locator('input[type="password"]').fill('1234');
  await page.getByRole('button', { name: 'كمل' }).click();
  await page.waitForTimeout(700);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  const locked = (await text(page)).replace(/\n+/g, ' | ');
  log('PIN lock holds after reload', /دفترك مقفول/.test(locked), locked.slice(0, 120));
  await page.screenshot({ path: `${OUT}/pin-lock.png` });
  await page.getByRole('button', { name: '1', exact: true }).click();
  await page.getByRole('button', { name: '2', exact: true }).click();
  await page.getByRole('button', { name: '3', exact: true }).click();
  await page.getByRole('button', { name: '4', exact: true }).click();
  await page.waitForTimeout(1200);
  const unlocked = (await text(page)).replace(/\n+/g, ' | ');
  log('PIN unlocks with the right code', !/دفترك مقفول/.test(unlocked), unlocked.slice(0, 120));

  // نسخة احتياطية: تصدير ثم استيراد
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(500);
  const dl = page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await page.getByRole('button', { name: /تصدير نسخة كاملة/ }).click();
  const file = await dl;
  if (file) {
    const path = `${OUT}/backup.json`;
    await file.saveAs(path);
    const parsed = JSON.parse(fs.readFileSync(path, 'utf8'));
    log('backup exports with data', parsed.data.txns.length === 1, `${parsed.data.txns.length} txns, ${parsed.data.profiles.length} profiles`);
    await page.locator('input[type="file"]').setInputFiles(path);
    await page.waitForTimeout(700);
    const dialog = page.locator('[role="alertdialog"]');
    if (await dialog.count()) await dialog.getByRole('button', { name: /رجّع النسخة/ }).click();
    await page.waitForTimeout(1200);
    await page.locator('.tab', { hasText: 'الرئيسية' }).click();
    await page.waitForTimeout(600);
    const restored = (await text(page)).replace(/\n+/g, ' | ');
    log('restore brings the numbers back', /90\.00/.test(restored), restored.slice(0, 160));
  } else {
    log('backup exports with data', false, 'no download event');
  }
  log('no console errors (pin/backup)', page.__errors.length === 0, JSON.stringify(page.__errors.slice(0, 3)));
  await ctx.close();
}

// ---------- 6) يوم بخسارة + إقفال + تقارير ----------
{
  const { ctx, page } = await fresh();
  await onboard(page, 'طلبات موتوسيكل', '10');
  await addOrder(page, '50');
  // مصروف أكبر من الدخل
  await page.getByRole('button', { name: 'مصروف', exact: true }).click();
  await page.waitForTimeout(500);
  await page.locator('input.input-amount').fill('200');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await page.waitForTimeout(800);
  const home = (await text(page)).replace(/\n+/g, ' | ');
  log('loss day reads ناقص', /صافي اليوم/.test(home) && /ناقص/.test(home), home.slice(0, 220));
  await page.screenshot({ path: `${OUT}/loss-day.png` });
  await page.getByRole('button', { name: 'اقفل اليوم' }).click();
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'اقفل اليوم' }).last().click();
  await page.waitForTimeout(900);
  const closed = (await text(page)).replace(/\n+/g, ' | ');
  log('day closes and says so', /مقفول ومحفوظ|مقفول ومأرشف/.test(closed), closed.slice(0, 200));
  await page.locator('.tab', { hasText: 'التقارير' }).click();
  await page.waitForTimeout(800);
  const reports = (await text(page)).replace(/\n+/g, ' | ');
  log('reports show a loss period', /صافي الربح/.test(reports), reports.slice(0, 200));
  await page.screenshot({ path: `${OUT}/reports-loss.png` });
  log('no console errors (loss day)', page.__errors.length === 0, JSON.stringify(page.__errors.slice(0, 3)));
  await ctx.close();
}

await browser.close();
const fails = results.filter((r) => !r.ok);
console.log(`\nSUMMARY: ${results.length - fails.length}/${results.length} passed`);
if (fails.length) console.log('FAILED:', fails.map((f) => f.label).join(' ; '));
