import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots7';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG', timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));
const dump = async (label) => console.log(`--- ${label}:`, (await page.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 900));

await page.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'كمل' }).click();
await page.waitForTimeout(300);
await page.locator('input[placeholder="مثال: 10 جنيه لكل أوردر"]').fill('10');
await page.getByRole('button', { name: 'يلا نبدأ' }).click();
await page.waitForTimeout(900);

// بيانات من نسخة v1 عشان كل الشاشات تبقى فيها أرقام (وفيها سالب كمان)
await page.locator('.tab', { hasText: 'الإعدادات' }).click();
await page.waitForTimeout(600);
await page.locator('input[type="file"]').setInputFiles('/downloads/shots5/v1-export.json');
await page.locator('[role="alertdialog"]').getByRole('button', { name: 'رجّع النسخة' }).click();
await page.waitForTimeout(1500);
await page.locator('.tab', { hasText: 'الرئيسية' }).click();
await page.waitForTimeout(700);
await dump('HOME');
await page.screenshot({ path: `${OUT}/home-390.png` });

for (const [label, tab] of [['EXPENSES', 'المصاريف'], ['REPORTS', 'التقارير'], ['LOG', 'السجل']]) {
  await page.locator('.tab', { hasText: tab }).click();
  await page.waitForTimeout(700);
  await dump(label);
  await page.screenshot({ path: `${OUT}/${label.toLowerCase()}-390.png` });
}

// شيتات الإدخال
await page.locator('.tab', { hasText: 'الرئيسية' }).click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: 'مصروف', exact: true }).click();
await page.waitForTimeout(700);
await dump('EXPENSE-SHEET');
await page.screenshot({ path: `${OUT}/expense-sheet.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

await page.locator('.tab', { hasText: 'الإعدادات' }).click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: /طلبات موتوسيكل/ }).first().click();
await page.waitForTimeout(700);
await dump('PROFILES');
await page.screenshot({ path: `${OUT}/profiles-390.png` });

console.log('ERRORS:', JSON.stringify(errors.slice(0, 5)));
await browser.close();
