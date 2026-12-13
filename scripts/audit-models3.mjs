import { chromium } from 'playwright-core';
const OUT='/downloads/audit3';
const results=[]; const log=(l,ok,d)=>{results.push({l,ok});console.log(`${ok?'PASS':'FAIL'} | ${l} | ${d}`);};
const num=(raw)=>{const t=String(raw);const v=Number(t.replace(/[^\d.]/g,''))||0;return /ناقص/.test(t)?-v:v;};
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
async function fresh(w,theme){
  const ctx=await browser.newContext({viewport:{width:w,height:844},deviceScaleFactor:2,locale:'ar-EG',timezoneId:'Africa/Cairo',hasTouch:true,isMobile:true,colorScheme:theme});
  const page=await ctx.newPage(); const errs=[]; page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
  await page.goto('https://dafterak.pages.dev',{waitUntil:'networkidle'}); await page.waitForTimeout(350); page.__e=errs; return {ctx,page};
}
const readHome=(page)=>page.evaluate(()=>{const s={};document.querySelectorAll('.stat').forEach(el=>{s[el.querySelector('.stat-label')?.textContent?.trim()??'']=el.querySelector('.stat-value')?.textContent?.trim()??'';});return{stats:s,label:document.querySelector('.hero-label')?.textContent?.trim()??'',hero:document.querySelector('.hero-value')?.textContent?.trim()??''};});
async function onboard(page,preset,rate){await page.getByRole('button',{name:new RegExp(preset)}).first().click();await page.waitForTimeout(200);await page.getByRole('button',{name:'كمل'}).click();await page.waitForTimeout(200);const f=page.getByPlaceholder(/مثال: (10|25|20)/).first();if(await f.count())await f.fill(rate);await page.getByRole('button',{name:'يلا نبدأ'}).click();await page.waitForTimeout(800);}
async function addOrder(page,digits){await page.locator('.fab').click();await page.waitForTimeout(400);for(const d of digits){await page.getByRole('button',{name:d,exact:true}).first().click();await page.waitForTimeout(35);}await page.locator('.key-confirm').click();await page.waitForTimeout(700);}

// أوبر: الإشعار (تحقق كامل)
{
  const {ctx,page}=await fresh(390,'light');
  await onboard(page,'أوبر عربية','25'); await addOrder(page,'200');
  await page.locator('.tab',{hasText:'الإعدادات'}).click(); await page.waitForTimeout(400);
  await page.getByRole('button',{name:/الخصومات والمستحقات/}).click(); await page.waitForTimeout(600);
  await page.getByRole('button',{name:/وصلني إشعار/}).click(); await page.waitForTimeout(450);
  await page.locator('input.input-amount').fill('50');
  await page.locator('.sheet input').nth(1).fill('20');
  await page.getByRole('button',{name:'حفظ'}).last().click(); await page.waitForTimeout(900);
  const money=await page.locator('body').innerText();
  log('notice stored with date and minimum', /آخر إشعار سجلته/.test(money) && /20\.00/.test(money), money.replace(/\n+/g,' | ').slice(0,220));
  await page.screenshot({path:`${OUT}/uber-notice-390.png`});
  await page.getByRole('button',{name:'رجوع'}).first().click(); await page.waitForTimeout(500);
  await page.locator('.tab',{hasText:'الرئيسية'}).click(); await page.waitForTimeout(600);
  const home=await page.locator('body').innerText();
  log('home counts days from his own notice', /من إشعارك اللي سجلته/.test(home), home.replace(/\n+/g,' | ').slice(0,200));
  await page.screenshot({path:`${OUT}/uber-notice-home-390.png`});
  log('no console errors (uber)', page.__e.length===0, JSON.stringify(page.__e.slice(0,2)));
  await ctx.close();
}

// تلات نماذج مع بعض: محفظة + دين + أمانة على 320 دارك
{
  const {ctx,page}=await fresh(320,'dark');
  await onboard(page,'إن درايف عربية','10'); await addOrder(page,'300');
  await page.getByRole('button',{name:'شحن الرصيد'}).first().click(); await page.waitForTimeout(450);
  await page.locator('input.input-amount').fill('200'); await page.getByRole('button',{name:'حفظ'}).last().click(); await page.waitForTimeout(800);
  // ملف دين
  await page.locator('.tab',{hasText:'الإعدادات'}).click(); await page.waitForTimeout(400);
  await page.getByRole('button',{name:/ضيف ملف شغل/}).first().click(); await page.waitForTimeout(600);
  await page.getByRole('button',{name:'ضيف ملف شغل'}).last().click(); await page.waitForTimeout(600);
  await page.locator('.sheet input.input').first().fill('أوبر');
  await page.locator('.sheet').getByRole('button',{name:'حفظ'}).last().click(); await page.waitForTimeout(800);
  // ملف أمانة
  await page.getByRole('button',{name:'ضيف ملف شغل'}).last().click(); await page.waitForTimeout(600);
  await page.locator('.sheet input.input').first().fill('طلبات');
  await page.locator('.sheet').getByRole('button',{name:'حفظ'}).last().click(); await page.waitForTimeout(800);
  await page.getByRole('button',{name:'رجوع'}).first().click(); await page.waitForTimeout(500);
  await page.locator('.tab',{hasText:'الرئيسية'}).click(); await page.waitForTimeout(500);
  await page.getByRole('button',{name:'كل الشغل',exact:true}).click(); await page.waitForTimeout(600);
  const all=await readHome(page);
  // كاش: 300 (إن درايف) − 200 (شحن) = 100، ورصيد 170 (200 − 30 رسم)، فمجموع فلوسه 270
  log('all-work: cash 100 and his money 270', num(all.stats['كاش معايا'])===100 && num(all.stats['اللي بتاعي'])===270, `${all.stats['كاش معايا']} / ${all.stats['اللي بتاعي']}`);
  await page.screenshot({path:`${OUT}/all-work-320-dark.png`});
  const chips=await page.locator('.chip').allInnerTexts();
  log('three profiles in the switcher', chips.length>=4, JSON.stringify(chips));
  log('no console errors (all-work)', page.__e.length===0, JSON.stringify(page.__e.slice(0,2)));
  await ctx.close();
}
await browser.close();
const fails=results.filter(r=>!r.ok);
console.log(`\nSUMMARY: ${results.length-fails.length}/${results.length} passed`);
if(fails.length) console.log('FAILED:', fails.map(f=>f.l).join(' ; '));
