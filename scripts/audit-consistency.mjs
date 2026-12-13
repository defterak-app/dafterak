import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/audit';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const log = (label, ok, detail) => {
  results.push({ label, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${label} | ${detail}`);
};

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

const num = (s) => Number(String(s).replace(/[^\d.-]/g, ''));

async function readHome(page) {
  return page.evaluate(() => {
    const stats = {};
    document.querySelectorAll('.stat').forEach((el) => {
      const label = el.querySelector('.stat-label')?.textContent?.trim() ?? '';
      const value = el.querySelector('.stat-value')?.textContent?.trim() ?? '';
      stats[label] = value;
    });
    const heroLabel = document.querySelector('.hero-label')?.textContent?.trim() ?? '';
    const heroValue = document.querySelector('.hero-value')?.textContent?.trim() ?? '';
    const heroNote = document.querySelector('.hero-note')?.textContent?.trim() ?? '';
    const today = Array.from(document.querySelectorAll('.stat-value')).map((n) => n.textContent?.trim());
    return { stats, heroLabel, heroValue, heroNote, today };
  });
}

async function typeAmount(page, digits) {
  for (const d of digits) {
    await page.getByRole('button', { name: d, exact: true }).first().click();
    await page.waitForTimeout(40);
  }
}

async function onboard(page, presetName, rate) {
  await page.getByRole('button', { name: new RegExp(presetName) }).first().click();
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: 'كمل' }).click();
  await page.waitForTimeout(250);
  const field = page.getByPlaceholder(/مثال: (10|25)/).first();
  if (await field.count()) await field.fill(rate);
  await page.getByRole('button', { name: 'يلا نبدأ' }).click();
  await page.waitForTimeout(900);
}

async function addOrder(page, digits) {
  await page.locator('.fab').click();
  await page.waitForTimeout(450);
  await typeAmount(page, digits);
  await page.locator('.key-confirm').click();
  await page.waitForTimeout(700);
}

// ============ A) تناقض «اللي بتاعي» في شاشة كل الشغل ============
for (const [width, theme] of [[390, 'light'], [320, 'dark']]) {
  const { ctx, page } = await fresh(width, theme);
  await onboard(page, 'أوبر عربية', '25');
  await addOrder(page, '100');
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: /ضيف ملف شغل/ }).first().click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'ضيف ملف شغل' }).last().click();
  await page.waitForTimeout(700);
  await page.locator('.sheet input.input').first().fill('طلبات');
  await page.locator('.sheet').getByRole('button', { name: 'حفظ' }).last().click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'رجوع' }).first().click();
  await page.waitForTimeout(600);
  await page.locator('.tab', { hasText: 'الرئيسية' }).click();
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'كل الشغل', exact: true }).click();
  await page.waitForTimeout(700);

  const home = await readHome(page);
  const noteMyCash = num((home.heroNote.match(/اللي بتاعي\s*([^·]+)/) ?? [])[1] ?? 'NaN');
  const statMyCash = num(home.stats['اللي بتاعي'] ?? 'NaN');
  const noteCash = num((home.heroNote.match(/الكاش كله\s*([^·]+)/) ?? [])[1] ?? 'NaN');
  const statCash = num(home.stats['كاش معايا'] ?? 'NaN');
  log(`all-work ${width}/${theme}: «اللي بتاعي» agrees (note vs card)`, noteMyCash === statMyCash, `note=${noteMyCash} card=${statMyCash}`);
  log(`all-work ${width}/${theme}: cash agrees (note vs card)`, noteCash === statCash, `note=${noteCash} card=${statCash}`);
  log(`all-work ${width}/${theme}: his money nets the 25 debt`, statMyCash === 75, `card=${statMyCash}`);
  await page.screenshot({ path: `${OUT}/allwork-${width}-${theme}.png` });

  // ملف أوبر لوحده: اللي بتاعي = الكاش − الدين
  await page.getByRole('button', { name: /أوبر عربية/ }).first().click();
  await page.waitForTimeout(700);
  const uberHome = await readHome(page);
  log(`uber ${width}/${theme}: hero owed = 25`, num(uberHome.heroValue) === 25, uberHome.heroValue);
  log(`uber ${width}/${theme}: his money = 100 − 25`, num(uberHome.stats['اللي بتاعي']) === 75, uberHome.stats['اللي بتاعي']);

  // ملف الطلبات: أمانة، مفيش دين
  await page.getByRole('button', { name: /طلبات/ }).first().click();
  await page.waitForTimeout(700);
  const talabatHome = await readHome(page);
  log(`talabat ${width}/${theme}: no debt shown`, !/عليّ/.test(talabatHome.heroLabel), talabatHome.heroLabel);

  // المال: مستحقات الشاشة = 0 ومفيش تناقض
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /الخصومات والمستحقات/ }).click();
  await page.waitForTimeout(600);
  const moneyText = await page.locator('body').innerText();
  log(`talabat ${width}/${theme}: money screen has handover, no debt card`, /تسليم كاش للشركة/.test(moneyText) && !/عليّ لـ/.test(moneyText), 'sections');
  log(`no console errors ${width}/${theme}`, page.__errors.length === 0, JSON.stringify(page.__errors.slice(0, 2)));
  await ctx.close();
}

// ============ B) تعديل وحذف أوردر في نص اليوم ============
{
  const { ctx, page } = await fresh(390, 'light');
  await onboard(page, 'طلبات موتوسيكل', '10');
  await addOrder(page, '100');
  await addOrder(page, '50');
  const before = await readHome(page);
  log('two orders give 150 cash, 20 his', num(before.stats['كاش معايا']) === 150 && num(before.stats['اللي بتاعي']) === 20, `${before.stats['كاش معايا']} / ${before.stats['اللي بتاعي']}`);

  // تعديل أول أوردر من 100 لـ 200
  await page.locator('.list-row').first().click();
  await page.waitForTimeout(700);
  const sheetText = await page.locator('.sheet').innerText();
  log('order opens for editing', /تعديل الأوردر/.test(sheetText), sheetText.slice(0, 60));
  for (let i = 0; i < 8; i += 1) {
    await page.locator('.key-action').first().click();
    await page.waitForTimeout(40);
  }
  await typeAmount(page, '200');
  await page.locator('.key-confirm').click();
  await page.waitForTimeout(800);
  const edited = await readHome(page);
  // الأوردر الأخير (50) بقى 200: الكاش 100 + 200، ونصيبه 10 + 10
  log('edit changes the totals (300 cash, 20 his)', num(edited.stats['كاش معايا']) === 300 && num(edited.stats['اللي بتاعي']) === 20, `${edited.stats['كاش معايا']} / ${edited.stats['اللي بتاعي']}`);

  // حذف أوردر
  await page.locator('.icon-btn.is-danger, [aria-label="حذف الأوردر"]').first().click();
  await page.waitForTimeout(500);
  const confirm = page.locator('[role="alertdialog"]');
  if (await confirm.count()) await confirm.getByRole('button', { name: /احذف|امسح/ }).first().click();
  await page.waitForTimeout(900);
  const deleted = await readHome(page);
  log('delete removes it from the totals', num(deleted.stats['كاش معايا']) === 100, deleted.stats['كاش معايا']);
  await page.screenshot({ path: `${OUT}/after-edit-delete.png` });
  log('no console errors (edit/delete)', page.__errors.length === 0, JSON.stringify(page.__errors.slice(0, 2)));
  await ctx.close();
}

// ============ C) أرشفة ملف واسترجاعه ============
{
  const { ctx, page } = await fresh(390, 'light');
  await onboard(page, 'طلبات موتوسيكل', '10');
  await addOrder(page, '100');
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /ضيف ملف شغل/ }).first().click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'أرشفة' }).first().click();
  await page.waitForTimeout(500);
  const confirm = page.locator('[role="alertdialog"]');
  if (await confirm.count()) await confirm.getByRole('button', { name: 'أرشف' }).click();
  await page.waitForTimeout(900);
  const archived = await page.locator('body').innerText();
  log('profile archives and shows in the archive list', /ملفات مؤرشفة/.test(archived) && /رجّعه/.test(archived), archived.replace(/\n+/g, ' | ').slice(0, 160));
  await page.getByRole('button', { name: 'رجّعه' }).first().click();
  await page.waitForTimeout(900);
  const restored = await page.locator('body').innerText();
  log('restore brings the profile back', /اتحفظ|رجع/.test(restored) || !/ملفات مؤرشفة/.test(restored), restored.replace(/\n+/g, ' | ').slice(0, 140));
  log('no console errors (archive)', page.__errors.length === 0, JSON.stringify(page.__errors.slice(0, 2)));
  await ctx.close();
}

// ============ D) استيراد نسخة v1 جوّه ملف دين ============
{
  const { ctx, page } = await fresh(390, 'light');
  await onboard(page, 'أوبر عربية', '25');
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(500);
  await page.locator('input[type="file"]').setInputFiles('/downloads/shots5/v1-export.json');
  await page.locator('[role="alertdialog"]').getByRole('button', { name: /رجّع النسخة/ }).click();
  await page.waitForTimeout(1500);
  const body = await page.locator('body').innerText();
  log('v1 import lands in a debt session', /اترجعت النسخة/.test(body) || /اتحفظ/.test(body), body.replace(/\n+/g, ' | ').slice(0, 120));
  await page.locator('.tab', { hasText: 'الرئيسية' }).click();
  await page.waitForTimeout(700);
  const home = await readHome(page);
  log('v1 profile is custody after import (company cash 5)', num(home.heroValue) === 5, `${home.heroLabel} ${home.heroValue}`);
  await page.screenshot({ path: `${OUT}/v1-into-debt-session.png` });
  log('no console errors (v1 import)', page.__errors.length === 0, JSON.stringify(page.__errors.slice(0, 2)));
  await ctx.close();
}

await browser.close();
const fails = results.filter((r) => !r.ok);
console.log(`\nSUMMARY: ${results.length - fails.length}/${results.length} passed`);
if (fails.length) console.log('FAILED:', fails.map((f) => f.label).join(' ; '));
