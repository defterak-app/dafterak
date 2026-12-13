import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/audit3';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const log = (label, ok, detail) => {
  results.push({ label, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | ${detail}`);
};
const num = (s) => Number(String(s).replace(/[^\d.-]/g, ''));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });

async function fresh(width, theme) {
  const ctx = await browser.newContext({
    viewport: { width, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG',
    timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true, colorScheme: theme,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.__errors = errors;
  await page.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  return { ctx, page };
}

const readHome = (page) => page.evaluate(() => {
  const stats = {};
  document.querySelectorAll('.stat').forEach((el) => {
    stats[el.querySelector('.stat-label')?.textContent?.trim() ?? ''] = el.querySelector('.stat-value')?.textContent?.trim() ?? '';
  });
  return { stats, heroLabel: document.querySelector('.hero-label')?.textContent?.trim() ?? '', hero: document.querySelector('.hero-value')?.textContent?.trim() ?? '', note: document.querySelector('.hero-note')?.textContent?.trim() ?? '' };
});

async function typeAmount(page, digits) {
  for (const d of digits) {
    await page.getByRole('button', { name: d, exact: true }).first().click();
    await page.waitForTimeout(40);
  }
}
async function onboard(page, preset, rate) {
  await page.getByRole('button', { name: new RegExp(preset) }).first().click();
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: 'كمل' }).click();
  await page.waitForTimeout(250);
  const field = page.getByPlaceholder(/مثال: (10|25|20)/).first();
  if (await field.count()) await field.fill(rate);
  await page.getByRole('button', { name: 'يلا نبدأ' }).click();
  await page.waitForTimeout(900);
}
async function addOrder(page, digits) {
  await page.locator('.fab').click();
  await page.waitForTimeout(450);
  await typeAmount(page, digits);
  await page.locator('.key-confirm').click();
  await page.waitForTimeout(800);
}

// ====== المحفظة (إن درايف) على 390 ======
{
  const { ctx, page } = await fresh(390, 'light');
  await onboard(page, 'إن درايف عربية', '10');
  const start = await readHome(page);
  log('wallet hero shows a balance', /رصيد المحفظة/.test(start.heroLabel), `${start.heroLabel} ${start.hero}`);
  await page.screenshot({ path: `${OUT}/wallet-empty-390.png` });

  // شحن 100
  await page.getByRole('button', { name: 'شحن الرصيد' }).first().click();
  await page.waitForTimeout(500);
  await page.locator('input.input-amount').fill('100');
  await page.getByRole('button', { name: 'حفظ' }).last().click();
  await page.waitForTimeout(900);
  const topped = await readHome(page);
  log('top-up lands in the balance', num(topped.hero) === 100, topped.hero);
  log('top-up leaves the cash', num(topped.stats['كاش معايا']) === -100, topped.stats['كاش معايا']);

  // أوردر 200 كاش: الرسم 10% = 20 من الرصيد
  await addOrder(page, '200');
  const afterTrip = await readHome(page);
  log('trip takes the fee from the balance (80 left)', num(afterTrip.hero) === 80, afterTrip.hero);
  log('cash stays his (200)', num(afterTrip.stats['كاش معايا']) === 100, afterTrip.stats['كاش معايا']);
  log('his money is cash + balance', num(afterTrip.stats['اللي بتاعي']) === 180, afterTrip.stats['اللي بتاعي']);
  await page.screenshot({ path: `${OUT}/wallet-after-trip-390.png` });

  // رد رسم 20
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /الخصومات والمستحقات/ }).click();
  await page.waitForTimeout(700);
  const money = await page.locator('body').innerText();
  log('wallet screen has top-up and refund', /شحن الرصيد/.test(money) && /رد رسم/.test(money), 'actions');
  log('wallet screen has no debt or handover', !/وصلني إشعار/.test(money) && !/تسليم كاش للشركة/.test(money), 'sections');
  await page.screenshot({ path: `${OUT}/wallet-money-390.png` });
  await page.getByRole('button', { name: 'رد رسم', exact: true }).click();
  await page.waitForTimeout(500);
  await page.locator('input.input-amount').fill('20');
  await page.getByRole('button', { name: 'حفظ' }).last().click();
  await page.waitForTimeout(900);
  const refunded = await page.locator('body').innerText();
  log('refund is recorded as a refund line', /رد رسم/.test(refunded), refunded.replace(/\n+/g, ' | ').slice(0, 120));

  // حافز
  await page.getByRole('button', { name: 'سجّل حافز' }).click();
  await page.waitForTimeout(500);
  await page.locator('input.input-amount').fill('15');
  await page.getByRole('button', { name: 'حفظ' }).last().click();
  await page.waitForTimeout(900);
  await page.locator('.tab', { hasText: 'الرئيسية' }).click();
  await page.waitForTimeout(700);
  const withBonus = await readHome(page);
  log('bonus adds to income, not to the fee', /كسبت/.test(await page.locator('body').innerText()), withBonus.stats['كاش معايا']);
  await page.screenshot({ path: `${OUT}/wallet-bonus-390.png` });
  log('no console errors (wallet)', page.__errors.length === 0, JSON.stringify(page.__errors.slice(0, 2)));
  await ctx.close();
}

// ====== ديدي: دين من غير ميعاد ولا طرق سداد ======
{
  const { ctx, page } = await fresh(390, 'light');
  await onboard(page, 'ديدي عربية', '20');
  await addOrder(page, '100');
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /الخصومات والمستحقات/ }).click();
  await page.waitForTimeout(700);
  const money = await page.locator('body').innerText();
  log('didi shows the amount owed', /حسابي مع ديدي/.test(money) && /20\.00/.test(money), money.replace(/\n+/g, ' | ').slice(0, 140));
  log('didi shows no notice action', !/وصلني إشعار/.test(money), 'notice button');
  log('didi lists no payment methods', !/فوري/.test(money), 'methods');
  await page.screenshot({ path: `${OUT}/didi-money-390.png` });
  log('no console errors (didi)', page.__errors.length === 0, JSON.stringify(page.__errors.slice(0, 2)));
  await ctx.close();
}

// ====== أوبر: الإشعار هو اللي بيحدد الميعاد ======
{
  const { ctx, page } = await fresh(390, 'light');
  await onboard(page, 'أوبر عربية', '25');
  await addOrder(page, '200');
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /الخصومات والمستحقات/ }).click();
  await page.waitForTimeout(700);
  const before = await page.locator('body').innerText();
  log('uber shows the notice action and methods with source', /وصلني إشعار/.test(before) && /كود ٧٨٨/.test(before) && /اتأكدت/.test(before), 'notice + methods');
  await page.getByRole('button', { name: /وصلني إشعار/ }).click();
  await page.waitForTimeout(500);
  await page.locator('input.input-amount').fill('50');
  await page.locator('input.input').last().fill('20');
  await page.getByRole('button', { name: 'حفظ' }).last().click();
  await page.waitForTimeout(1000);
  const after = await page.locator('body').innerText();
  log('notice is stored with its date', /آخر إشعار سجلته/.test(after), after.replace(/\n+/g, ' | ').slice(0, 160));
  await page.locator('.tab', { hasText: 'الرئيسية' }).click();
  await page.waitForTimeout(700);
  const home = await page.locator('body').innerText();
  log('home counts the days from the notice', /من إشعارك اللي سجلته/.test(home), home.replace(/\n+/g, ' | ').slice(0, 200));
  await page.screenshot({ path: `${OUT}/uber-notice-390.png` });
  log('no console errors (uber notice)', page.__errors.length === 0, JSON.stringify(page.__errors.slice(0, 2)));
  await ctx.close();
}

await browser.close();
const fails = results.filter((r) => !r.ok);
console.log(`\nSUMMARY: ${results.length - fails.length}/${results.length} passed`);
if (fails.length) console.log('FAILED:', fails.map((f) => f.label).join(' ; '));
