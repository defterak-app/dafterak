import { chromium } from 'playwright-core';
const OUT='/downloads/audit';
const browser = await chromium.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage'] });
for (const [w,theme] of [[390,'light'],[320,'dark']]) {
  const ctx = await browser.newContext({ viewport:{width:w,height:844}, deviceScaleFactor:2, locale:'ar-EG', timezoneId:'Africa/Cairo', hasTouch:true, isMobile:true, colorScheme:theme });
  const page = await ctx.newPage();
  await page.goto('https://dafterak.pages.dev', { waitUntil:'networkidle' });
  await page.getByRole('button', { name: /أوبر عربية/ }).click();
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: 'كمل' }).click();
  await page.waitForTimeout(250);
  const rate = page.getByPlaceholder('مثال: 25');
  if (await rate.count()) await rate.fill('25');
  await page.getByRole('button', { name: 'يلا نبدأ' }).click();
  await page.waitForTimeout(900);
  // حط خط تحذير 200 جنيه
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /أوبر عربية/ }).first().click();
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: /أوبر عربية/ }).last().click();
  await page.waitForTimeout(700);
  const decimals = page.locator('.sheet input[inputmode="decimal"]');
  await decimals.nth(1).fill('200'); // خط التحذير
  await page.locator('.sheet').getByRole('button', { name: 'حفظ' }).last().click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'رجوع' }).first().click();
  await page.waitForTimeout(500);
  await page.locator('.tab', { hasText: 'الرئيسية' }).click();
  await page.waitForTimeout(600);
  // أوردرين كاش 300 جنيه = 75 حق أوبر
  for (let i=0;i<2;i++) {
    await page.locator('.fab').click();
    await page.waitForTimeout(450);
    for (const d of ['3','0','0']) await page.getByRole('button', { name: d, exact:true }).first().click();
    await page.locator('.key-confirm').click();
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(400);
  await page.screenshot({ path:`${OUT}/debt-honest-${w}-${theme}.png` });
  console.log(`--- ${w}/${theme}:`, (await page.locator('body').innerText()).replace(/\n+/g,' | ').slice(0,520));
  await page.locator('.tab', { hasText: 'الإعدادات' }).click();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /الخصومات والمستحقات/ }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path:`${OUT}/debt-money-${w}-${theme}.png` });
  console.log(`MONEY ${w}/${theme}:`, (await page.locator('body').innerText()).replace(/\n+/g,' | ').slice(0,600));
  await ctx.close();
}
await browser.close();
