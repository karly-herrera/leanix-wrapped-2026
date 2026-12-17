import {createRequire} from 'node:module';
import {renameSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:false,args:['--disable-gpu']});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir:'screenshots',size:{width:1440,height:900}}});
 const page=await context.newPage();await page.goto('http://127.0.0.1:4174/');await page.waitForTimeout(1000);await page.mouse.move(400,400);
 const evidence=[];
 const show=async(label,dy)=>{const origin=await page.evaluate(()=>scrollY);await page.mouse.wheel(0,dy);await page.waitForFunction(origin=>Math.abs(scrollY-origin)>2,origin);const middle=await page.evaluate(()=>scrollY);await page.screenshot({path:`screenshots/cinematic-${label}-mid.png`});await page.waitForFunction(()=>!document.documentElement.classList.contains('story-traveling'));await page.waitForTimeout(650);const end=await page.evaluate(()=>({y:scrollY,chapter:document.body.dataset.chapter}));await page.screenshot({path:`screenshots/cinematic-${label}-settled.png`});evidence.push({label,origin,middle,...end});};
 await show('forward',100);assert.equal(evidence[0].chapter,'1');assert.ok(evidence[0].middle>0 && evidence[0].middle<evidence[0].y);
 await show('tall-reading',100);
 // Long real momentum burst and a delayed decreasing tail cannot add a chapter.
 const before=await page.evaluate(()=>scrollY);for(const d of [8,5,2,1])await page.mouse.wheel(0,d);await page.waitForTimeout(550);assert.ok(Math.abs(await page.evaluate(()=>scrollY)-before)<2);
 await show('next-chapter',100);assert.equal(evidence[2].chapter,'2');
 await show('reverse',-100);assert.equal(evidence[3].chapter,'1');
 writeFileSync('screenshots/qa-cinematic-demo.json',JSON.stringify(evidence,null,2));const video=page.video();await context.close();renameSync(await video.path(),'screenshots/cinematic-demo.webm');console.log('PASS: recorded real forward/tall-content/next/reverse journeys and ignored delayed diminishing momentum',evidence);
}finally{await browser.close()}
