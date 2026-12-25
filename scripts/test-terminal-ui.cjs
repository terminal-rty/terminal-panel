/* Optional UI regression suite; requires Playwright and Chromium installed separately. */
'use strict';
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('../panel/node_modules/playwright')); }
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3099';
const shotDir = process.env.SCREENSHOT_DIR || path.join(os.tmpdir(), 'vps-hunter-ui');
fs.mkdirSync(shotDir, { recursive: true });
const make = (i) => ({name:`Provider ${i}`,domain:`p${i}.example`,url:`https://p${i}.example/free`,summary:'Free VPS trial',summaryEn:'Free VPS trial',source:'web',creditCard:i===1?'none':'unknown',flags:{noCreditCard:i===1,freeForever:false,trialOnly:true,underOneDollar:true},badges:[{label:'Free Trial',tone:'blue'}]});
(async()=>{
 const launchOpts={headless:true,args:['--no-sandbox']};
 if(process.env.CHROMIUM_PATH) launchOpts.executablePath=process.env.CHROMIUM_PATH;
 const browser=await chromium.launch(launchOpts);
 let mode='small';
 const ctx=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 await ctx.addInitScript(()=>{localStorage.setItem('fvph_tg_joined','1');localStorage.setItem('fvph_lang','fa')});
 await ctx.route('**/*',async route=>{
   const url=route.request().url();
   if(url.includes('/api/search')) {
     if(mode==='error') return route.abort('failed');
     if(mode==='cancel' || mode==='timeout') { await new Promise(r=>setTimeout(r,mode==='timeout'?17000:3000)); return route.abort('failed').catch(()=>{}); }
     const ps=mode==='zero'?[]:mode==='many'?Array.from({length:55},(_,i)=>make(i+1)):[make(1),make(1),make(2)];
     return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({providers:ps,meta:{live:ps.length},updatedAt:'2026-01-01T00:00:00Z'})});
   }
   if(!url.startsWith(base)) return route.abort();
   return route.continue();
 });
 const p=await ctx.newPage(); const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base,{waitUntil:'domcontentloaded'});await p.waitForTimeout(700);
 const digits=async id => Number((await p.locator(id).innerText()).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
 assert.equal(await digits('#statTotal'),12); assert.equal(await digits('#bounceLabel'),12);
 console.log('PASS initial starter count and Persian digits');
 await p.locator('#searchBtn').click();await p.waitForFunction(()=>!document.querySelector('#searchBtn').disabled);
 assert.equal(await digits('#statTotal'),2);assert.equal(await digits('#bounceLabel'),2);assert.equal(await p.locator('.provider-item').count(),2);
 console.log('PASS small result set and duplicate removal');
 await p.locator('.details-toggle').first().click();assert.equal(await p.locator('.details-toggle').first().getAttribute('aria-expanded'),'true');assert.equal(await p.locator('.details-toggle').nth(1).getAttribute('aria-expanded'),'false');
 await p.locator('.details-toggle').nth(1).click(); assert.equal(await p.locator('.provider-details:visible').count(),2);
 await p.locator('.details-toggle').first().click(); assert.equal(await p.locator('.provider-details:visible').count(),1);
 console.log('PASS independent detail expand/collapse');
 await p.locator('[data-filter="no-cc"]').click();assert.equal(await p.locator('.provider-item').count(),1); assert.equal(await digits('#bounceLabel'),2);
 console.log('PASS filter does not change total');
 await p.locator('#langToggle').click(); await p.waitForTimeout(150);assert.equal(await p.locator('html').getAttribute('dir'),'ltr'); assert.equal(await p.locator('#bounceLabel').innerText(),'2');
 console.log('PASS English LTR and counter formatting');
 await p.locator('[data-filter="all"]').click();mode='zero';await p.locator('#searchBtn').click();await p.waitForFunction(()=>!document.querySelector('#searchBtn').disabled);assert.equal(await digits('#bounceLabel'),0); assert.equal(await digits('#statTotal'),0); assert.equal(await p.locator('.empty').count(),1);
 console.log('PASS zero results');
 mode='many';await p.locator('#searchBtn').click();await p.waitForFunction(()=>!document.querySelector('#searchBtn').disabled);assert.equal(await digits('#statTotal'),55);assert.equal(await digits('#bounceLabel'),55);assert.equal(await p.locator('.provider-item').count(),20);await p.locator('[data-action=loadmore]').click();assert.equal(await p.locator('.provider-item').count(),40);
 console.log('PASS 55 providers and pagination');
 mode='error';await p.locator('#searchBtn').click();await p.waitForFunction(()=>!document.querySelector('#searchBtn').disabled);assert.equal(await digits('#bounceLabel'),55); assert.equal(await p.locator('#alertBox').isVisible(),true);
 console.log('PASS error retains actual previous results');
 mode='cancel';await p.locator('#searchBtn').click();await p.waitForTimeout(400);assert.equal(await digits('#bounceLabel'),55);assert.equal(await p.locator('#stopBtn').isVisible(),true);await p.locator('#stopBtn').click();await p.waitForFunction(()=>!document.querySelector('#searchBtn').disabled);assert.equal(await digits('#bounceLabel'),55);
 console.log('PASS loading does not invent counts and cancellation');
 mode='timeout';await p.locator('#searchBtn').click();await p.waitForFunction(()=>!document.querySelector('#searchBtn').disabled,{timeout:20000});assert.equal(await digits('#bounceLabel'),55);assert.equal(await p.locator('#alertBox').isVisible(),true);console.log('PASS 15-second timeout retains actual fallback count');
 await p.locator('#langToggle').click();await p.waitForTimeout(250);assert.equal(await p.locator('html').getAttribute('dir'),'rtl');
 await p.screenshot({path:path.join(shotDir,'terminal-desktop.png'),fullPage:true});
 await p.setViewportSize({width:390,height:844}); await p.screenshot({path:path.join(shotDir,'terminal-mobile.png'),fullPage:true});
 const overflow=await p.evaluate(()=>document.documentElement.scrollWidth > innerWidth);assert.equal(overflow,false);
 assert.deepEqual(errors,[]);console.log('PASS Persian RTL, desktop/mobile screenshots, no horizontal overflow or runtime errors');
 // Telegram gate: focus moves into the dialog, the page behind is inert, confirm restores focus.
 const gctx=await browser.newContext({viewport:{width:390,height:844}});
 const gp=await gctx.newPage();
 await gp.goto(base,{waitUntil:'domcontentloaded'});
 await gp.waitForSelector('#tgGate:not([hidden])');
 assert.equal(await gp.evaluate(()=>document.querySelector('.shell').inert===true),true);
 assert.equal(await gp.evaluate(()=>document.querySelector('.shell').getAttribute('aria-hidden')),'true');
 assert.equal(await gp.evaluate(()=>document.getElementById('tgGate').contains(document.activeElement)),true);
 await gp.locator('#tgGateConfirm').click();
 await gp.waitForSelector('#tgGate',{state:'hidden'});
 assert.equal(await gp.evaluate(()=>document.querySelector('.shell').getAttribute('aria-hidden')),null);
 assert.equal(await gp.evaluate(()=>document.activeElement && document.activeElement.id),'searchBtn');
 await gctx.close();
 console.log('PASS Telegram gate focus, inert background and focus restore');
 await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1;setTimeout(()=>process.exit(1),2000)});
