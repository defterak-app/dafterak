import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/audit';
const results = [];
const log = (label, ok, detail) => {
  results.push({ label, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | ${detail}`);
};
const num = (s) => Number(String(s).replace(/[^\d.-]/g, ''));

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG',
  timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true, acceptDownloads: true,
});
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));

const readHome = () => page.evaluate(() => {
  const stats = {};
  document.querySelectorAll('.stat').forEach((el) => {
    stats[el.querySelector('.stat-label')?.textContent?.trim() ?? ''] = el.querySelector('.stat-value')?.textContent?.trim() ?? '';
  });
  return { stats, hero: document.querySelector('.hero-value')?.textContent?.trim() ?? '', note: document.querySelector('.hero-note')?.textContent?.trim() ?? '' };
});

async function typeAmount(digits) {
  for (const d of digits) {
    await page.getByRole('button', { name: d, exact: true }).first().click();
    await page.waitForTimeout(45);
  }
}

await page.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
await page.waitForTimeout(250);
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(250);
await page.getByPlaceholder(/مثال: 10/).first().fill('10');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(900);

// أوردر بالقاعدة القديمة: 100 كاش، حقي 10
await page.locator('.fab').click();
await page.waitForTimeout(450);
await typeAmount('100');
await page.locator('.key-confirm').click();
await page.waitForTimeout(800);
const before = await readHome();
log('first order: company cash 90', num(before.hero) === 90, before.hero);

// أغيّر قاعدة الملف لـ 20 جنيه
await page.locator('.tab', { hasText: 'الإعدادات' }).click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).first().click();
await page.waitForTimeout(700);
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).last().click();
await page.waitForTimeout(700);
const feeInput = page.locator('.sheet input[inputmode="decimal"]').first();
await feeInput.fill('20');
await page.locator('.sheet').getByRole('button', { name: 'حفظ' }).last().click();
await page.waitForTimeout(1000);
const afterRuleChange = await page.locator('body').innerText();
log('rule change saved', /اتحفظت تعديلات الملف/.test(afterRuleChange), afterRuleChange.replace(/\n+/g, ' | ').slice(0, 90));

await page.getByRole('button', { name: 'رجوع' }).first().click();
await page.waitForTimeout(600);
await page.locator('.tab', { hasText: 'الرئيسية' }).click();
await page.waitForTimeout(700);
const afterOld = await readHome();
log('old order keeps its old rule (company cash still 90)', num(afterOld.hero) === 90, afterOld.hero);

// أوردر جديد بياخد القاعدة الجديدة: 100 كاش، حقي 20 -> كاش شركة 80، الإجمالي 170
await page.locator('.fab').click();
await page.waitForTimeout(450);
await typeAmount('100');
await page.locator('.key-confirm').click();
await page.waitForTimeout(800);
const afterNew = await readHome();
log('new order uses the new rule (170 company cash)', num(afterNew.hero) === 170, afterNew.hero);
log('his cut adds up (10 + 20 = 30)', num(afterNew.stats['اللي بتاعي']) === 30, afterNew.stats['اللي بتاعي']);
await page.screenshot({ path: `${OUT}/rule-change.png` });

// CSV: تصدير الملفين وفتحهم
await page.locator('.tab', { hasText: 'الإعدادات' }).click();
await page.waitForTimeout(500);
const downloads = [];
page.on('download', async (d) => {
  const path = `${OUT}/${d.suggestedFilename()}`;
  await d.saveAs(path);
  downloads.push(path);
});
await page.getByRole('button', { name: /تصدير CSV/ }).click();
await page.waitForTimeout(2500);
log('two CSV files exported', downloads.length === 2, downloads.map((p) => p.split('/').pop()).join(', '));

for (const path of downloads) {
  const raw = fs.readFileSync(path, 'utf8');
  const lines = raw.trim().split('\n');
  const header = lines[0];
  const isOrders = path.includes('orders');
  log(`csv ${path.split('/').pop()} has BOM (Excel Arabic)`, raw.charCodeAt(0) === 0xfeff, `first char U+${raw.charCodeAt(0).toString(16)}`);
  log(`csv ${path.split('/').pop()} header is Arabic and readable`, /[\u0600-\u06FF]/.test(header) && !/\uFFFD/.test(raw), header.slice(0, 80));
  log(`csv ${path.split('/').pop()} has ${isOrders ? 2 : 0} data rows`, lines.length - 1 === (isOrders ? 2 : 0), `${lines.length - 1} rows`);
  if (isOrders) {
    const cols = header.replace(/^\uFEFF/, '').split(',');
    const amountIndex = cols.indexOf('المبلغ');
    const amounts = lines.slice(1).map((line) => num(line.split(',')[amountIndex]));
    const total = amounts.reduce((a, b) => a + b, 0);
    log('csv order amounts add up to the screen (200)', total === 200, `${JSON.stringify(amounts)} total=${total}`);
  }
}
console.log('CSV PREVIEW:', fs.readFileSync(downloads[0], 'utf8').slice(0, 300).replace(/\n/g, ' | '));
log('no console errors', errors.length === 0, JSON.stringify(errors.slice(0, 2)));

await browser.close();
const fails = results.filter((r) => !r.ok);
console.log(`\nSUMMARY: ${results.length - fails.length}/${results.length} passed`);
if (fails.length) console.log('FAILED:', fails.map((f) => f.label).join(' ; '));
