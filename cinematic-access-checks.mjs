import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,ignoreDefaultArgs:['--hide-scrollbars']});
const results=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});await page.goto('http://127.0.0.1:4174/');
 await page.mouse.move(300,350);await page.mouse.wheel(0,100);
 await page.waitForFunction(()=>document.documentElement.classList.contains('story-traveling'));
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.waitForFunction(()=>!document.documentElement.classList.contains('story-traveling'));
 assert.ok(await page.evaluate(()=>Math.abs(scrollY-Math.round(document.querySelector('#foundation').getBoundingClientRect().top+scrollY))<2));
 results.push({liveReducedMotion:'Running cinematic travel settles at the exact requested chapter immediately'});
 await page.locator('[data-pause]').click();await page.keyboard.press('Meta+ArrowUp');await page.waitForTimeout(600);await page.mouse.wheel(0,100);
 assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('story-traveling')),false);results.push({pause:'No timed travel while visual motion is paused'});
 await page.addStyleTag({content:'html{overflow-y:scroll}::-webkit-scrollbar{width:16px}::-webkit-scrollbar-thumb{background:#b8a5f5}'});
 await page.keyboard.press('Meta+ArrowUp');await page.waitForTimeout(500);
 await page.mouse.move(1432,30);await page.mouse.down();await page.mouse.move(1432,300,{steps:12});await page.mouse.up();assert.ok(await page.evaluate(()=>scrollY)>100);results.push({scrollbar:'Real native scrollbar drag bypasses cinematic paging'});
 await page.locator('.chapter-dots a[href="#releases"]').click();await page.waitForTimeout(700);const origin=await page.evaluate(()=>scrollY);
 await page.evaluate(()=>{const n=document.createElement('div');n.id='nested-check';n.style.cssText='position:fixed;left:10px;top:10px;width:160px;height:100px;overflow:auto;z-index:1000;background:#111';n.innerHTML='<div style="height:600px">Scrollable widget</div>';document.body.append(n);n.scrollTop=80});
 await page.mouse.move(50,50);await page.mouse.wheel(0,60);await page.waitForTimeout(400);assert.ok(await page.locator('#nested-check').evaluate(n=>n.scrollTop)>80);assert.equal(await page.evaluate(()=>scrollY),origin);results.push({nested:'Independent scroll container keeps native wheel input'});
 await page.setViewportSize({width:900,height:600});await page.waitForFunction(()=>!document.documentElement.classList.contains('story-paging'));await page.close();
 for(const width of [1440,920]){
  const noJS=await browser.newPage({viewport:{width,height:600},javaScriptEnabled:false,reducedMotion:'reduce'});await noJS.goto('http://127.0.0.1:4174/');
  assert.equal(await noJS.locator('.foundation-card:visible').count(),3);assert.equal(await noJS.locator('.contributor:visible').count(),3);assert.equal(await noJS.locator('.release-item:visible').count(),5);
  await noJS.mouse.click(20,300);for(let i=0;i<3;i++){await noJS.keyboard.press('Meta+ArrowDown');await noJS.waitForTimeout(700)}assert.ok(await noJS.locator('.footer').evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight+1));assert.equal(await noJS.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  results.push({width,noJS:'All cards remain visible, native keyboard reaches footer, no horizontal overflow'});await noJS.close();
 }
 writeFileSync('screenshots/qa-cinematic-access.json',JSON.stringify(results,null,2));console.log('PASS',results);
}finally{await browser.close()}
