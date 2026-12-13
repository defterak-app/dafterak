import { chromium } from 'playwright-core';
import fs from 'node:fs';
const OUT='/downloads/shots6';
const browser = await chromium.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, locale:'ar-EG', timezoneId:'Africa/Cairo', hasTouch:true, isMobile:true, acceptDownloads:true });
const p = await ctx.newPage();
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
await p.goto('https://benzinek.pages.dev',{waitUntil:'networkidle'});
await p.waitForTimeout(700);
console.log('BANNER:', (await p.locator('.legacy-note').innerText()).replace(/\n+/g,' | '));
await p.screenshot({path:`${OUT}/06-v1-banner.png`});
const dl = p.waitForEvent('download',{timeout:15000}).catch(()=>null);
await p.locator('#btn-legacy-export').click();
const file = await dl;
console.log('DOWNLOAD:', file ? file.suggestedFilename() : 'NONE');
if (file) { const t=`/tmp/${file.suggestedFilename()}`; await file.saveAs(t); console.log('BYTES:', fs.statSync(t).size, 'TYPES:', JSON.stringify(JSON.parse(fs.readFileSync(t,'utf8')).events.map(e=>e.type))); }
await p.screenshot({path:`${OUT}/07-v1-after-export.png`});
console.log('ERRORS:', JSON.stringify(errs.slice(0,4)));
await browser.close();
