import { chromium } from 'playwright-core';
import fs from 'node:fs';

const OUT = '/downloads/shots7';
fs.mkdirSync(OUT, { recursive: true });
const BASE = 'https://dafterak.pages.dev';
const log = (...a) => console.log(...a);

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errors = [];

async function shot(name, width, theme, fn) {
  const ctx = await browser.newContext({
    viewport: { width, height: 844 }, deviceScaleFactor: 2, locale: 'ar-EG',
    timezoneId: 'Africa/Cairo', hasTouch: true, isMobile: true, colorScheme: theme,
  });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await fn(page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
  log(name, 'ok');
  await ctx.close();
}

// 1) شاشة المركبة في التعريف (بعد اختيار «طلبات موتوسيكل»)
const vehicleStep = async (page) => {
  await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'كمل' }).click();
  await page.waitForTimeout(500);
};

for (const w of [390, 320]) {
  await shot(`vehicle-390-${w}`, w, 'light', vehicleStep);
  await shot(`vehicle-dark-${w}`, w, 'dark', vehicleStep);
}

// 2) الإعدادات (كانت فيها أسطر وصف تحت كل صف) + onboarding أول خطوة
const firstStep = async () => {};
await shot('onboarding-step0', 390, 'light', firstStep);
await shot('onboarding-step0-320', 320, 'light', firstStep);

const settings = async (page) => {
  await page.getByRole('button', { name: /طلبات موتوسيكل/ }).click();
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: 'كمل' }).click();
  await page.waitForTimeout(250);
  await page.locator('input[placeholder="مثال: 10 جنيه لكل أوردر"]').fill('10');
  await page.getByRole('button', { name: 'يلا نبدأ' }).click();
  await page.waitForTimeout(800);
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(600);
};
await shot('settings-390', 390, 'light', settings);
await shot('settings-320', 320, 'light', settings);
await shot('settings-dark-390', 390, 'dark', settings);

log('ERRORS:', JSON.stringify(errors.slice(0, 6)));
await browser.close();
