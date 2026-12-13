import { chromium } from 'playwright-core';
import fs from 'node:fs';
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

// ديدي
{
  const {ctx,page}=await fresh(390,'light');
  await onboard(page,'ديدي عربية','20'); await addOrder(page,'100');
  await page.locator('.tab',{hasText:'الإعدادات'}).click(); await page.waitForTimeout(450);
  await page.getByRole('button',{name:/الخصومات والمستحقات/}).click(); await page.waitForTimeout(600);
  const t=await page.locator('body').innerText();
  log('didi shows the amount owed', /حسابي مع ديدي/.test(t) && /20\.00/.test(t), t.replace(/\n+/g,' | ').slice(0,120));
  log('didi has a neutral notice action and no methods', /سجّل إشعار من المنصة/.test(t) && !/كود ٧٨٨/.test(t), 'ok');
  await page.screenshot({path:`${OUT}/didi-money-390.png`});
  log('no console errors (didi)', page.__e.length===0, JSON.stringify(page.__e.slice(0,2)));
  await ctx.close();
}
// أوبر: الإشعار
{
  const {ctx,page}=await fresh(390,'light');
  await onboard(page,'أوبر عربية','25'); await addOrder(page,'200');
  await page.locator('.tab',{hasText:'الإعدادات'}).click(); await page.waitForTimeout(450);
  await page.getByRole('button',{name:/الخصومات والمستحقات/}).click(); await page.waitForTimeout(600);
  const before=await page.locator('body').innerText();
  log('uber shows notice action, methods and source', /وصلني إشعار/.test(before)&&/كود ٧٨٨/.test(before)&&/اتأكدت/.test(before),'ok');
  await page.getByRole('button',{name:/وصلني إشعار/}).click(); await page.waitForTimeout(450);
  await page.locator('input.input-amount').fill('50');
  await page.locator('input.input').last().fill('20');
  await page.getByRole('button',{name:'حفظ'}).last().click(); await page.waitForTimeout(900);
  const after=await page.locator('body').innerText();
  log('notice stored with its date and minimum', /آخر إشعار سجلته/.test(after)&&/20\.00/.test(after), after.replace(/\n+/g,' | ').slice(0,140));
  await page.locator('.tab',{hasText:'الرئيسية'}).click(); await page.waitForTimeout(600);
  const home=await page.locator('body').innerText();
  log('home counts days from his own notice', /من إشعارك اللي سجلته/.test(home), home.replace(/\n+/g,' | ').slice(0,180));
  await page.screenshot({path:`${OUT}/uber-notice-390.png`});
  log('no console errors (uber)', page.__e.length===0, JSON.stringify(page.__e.slice(0,2)));
  await ctx.close();
}
// تلات نماذج مع بعض على 320 دارك
{
  const {ctx,page}=await fresh(320,'dark');
  await onboard(page,'إن درايف عربية','10'); await addOrder(page,'300');
  // شحن
  await page.getByRole('button',{name:'شحن الرصيد'}).first().click(); await page.waitForTimeout(450);
  await page.locator('input.input-amount').fill('200'); await page.getByRole('button',{name:'حفظ'}).last().click(); await page.waitForTimeout(800);
  // ملف دين
  await page.locator('.tab',{hasText:'الإعدادات'}).click(); await page.waitForTimeout(450);
  await page.getByRole('button',{name:/ضيف ملف شغل/}).first().click(); await page.waitForTimeout(700);
  await page.getByRole('button',{name:'ضيف ملف شغل'}).last().click(); await page.waitForTimeout(600);
  await page.locator('.sheet input.input').first().fill('أوبر');
  await page.locator('.sheet').getByRole('button',{name:'حفظ'}).last().click(); await page.waitForTimeout(800);
  await page.getByRole('button',{name:'رجوع'}).first().click(); await page.waitForTimeout(500);
  await page.locator('.tab',{hasText:'الرئيسية'}).click(); await page.waitForTimeout(500);
  await page.getByRole('button',{name:'كل الشغل',exact:true}).click(); await page.waitForTimeout(600);
  const all=await readHome(page);
  log('all-work shows cash + wallet', num(all.stats['كاش معايا'])===300 && num(all.stats['اللي بتاعي'])===470, `${all.stats['كاش معايا']} / ${all.stats['اللي بتاعي']}`);
  await page.screenshot({path:`${OUT}/all-work-320-dark.png`});
  log('no console errors (all-work)', page.__e.length===0, JSON.stringify(page.__e.slice(0,2)));
  await ctx.close();
}
await browser.close();
const fails=results.filter(r=>!r.ok);
console.log(`\nSUMMARY: ${results.length-fails.length}/${results.length} passed`);
if(fails.length) console.log('FAILED:', fails.map(f=>f.l).join(' ; '));
