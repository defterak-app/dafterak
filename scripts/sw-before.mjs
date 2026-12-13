import { chromium } from 'playwright-core';
const browser = await chromium.launchPersistentContext('/downloads/audit4/profile', {
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  viewport: { width: 390, height: 844 }, locale: 'ar-EG', timezoneId: 'Africa/Cairo',
});
const page = await browser.newPage();
await page.goto('https://dafterak.pages.dev', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const info = await page.evaluate(async () => {
  const regs = await navigator.serviceWorker.getRegistrations();
  const keys = await caches.keys();
  return {
    controlled: Boolean(navigator.serviceWorker.controller),
    registrations: regs.map((r) => r.active?.scriptURL ?? 'pending'),
    caches: keys,
    bundle: Array.from(document.querySelectorAll('script')).map((s) => s.src).filter(Boolean),
  };
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
