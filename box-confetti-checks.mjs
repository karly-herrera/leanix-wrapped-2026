import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
const report=[];
try{
 for(const width of [1440,920])for(const motion of ['no-preference','reduce']){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:motion});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:4174/');await page.waitForTimeout(1200);
  const button=page.getByRole('button',{name:'Open the celebration box',exact:true});assert.equal(await button.count(),1);
  await button.hover();await page.screenshot({path:`screenshots/box-${width}-${motion}-closed.png`});const before=await page.evaluate(()=>scrollY);await button.click();
  await page.waitForFunction(()=>document.querySelector('.hero-emblem').classList.contains('box-open'));
  const count=await page.locator('.box-confetti i').count();assert.equal(count,motion==='reduce'?8:40);
  assert.equal(await page.evaluate(()=>scrollY),before);assert.equal(await page.locator('.box-status').textContent(),'A little celebration for everyone who built this year.');
  if(motion!=='reduce')await page.waitForTimeout(450);await page.screenshot({path:`screenshots/box-${width}-${motion}-opened.png`});
  if(motion==='reduce'){assert.equal(await page.locator('.hero-emblem').evaluate(n=>n.getAnimations({subtree:true}).length),0)}else{await page.waitForFunction(()=>!document.querySelector('.box-confetti'),{timeout:5000});assert.equal(await page.locator('.hero-emblem').evaluate(n=>n.getAnimations({subtree:true}).length),0)}
  const again=page.getByRole('button',{name:'Celebrate again with the box',exact:true});await again.focus();await page.keyboard.press('Space');assert.equal(await page.locator('.box-confetti i').count(),motion==='reduce'?8:40);
  if(motion!=='reduce')await page.waitForFunction(()=>!document.querySelector('.box-confetti'));await page.keyboard.press('Enter');await page.keyboard.press('Enter');assert.equal(await page.locator('.box-confetti i').count(),motion==='reduce'?8:40);
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('box-trigger')),false);
  // The finite celebration never captures wheel input or hides the story.
  await page.mouse.move(300,400);await page.mouse.wheel(0,100);await page.waitForFunction(()=>scrollY>400);await page.waitForTimeout(1000);assert.equal(await page.locator('.box-confetti').count(),0);
  await page.locator('[data-replay]').focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>scrollY<2);assert.equal(await page.getByRole('button',{name:'Open the celebration box',exact:true}).count(),1);
  assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  report.push({width,motion,pieces:count,keyboard:'Enter/Space activate; repeated activation stays bounded; Tab exits normally',scroll:'Real wheel continues cinematic chapter travel; offscreen particles cleaned',replay:'Original closed box restored',errors});await page.close();
 }
 const page=await browser.newPage({viewport:{width:1440,height:900}});await page.goto('file:///Users/I767314/Wrapped%202026/index.html');await page.getByRole('button',{name:'Open the celebration box',exact:true}).click();await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.querySelector('.box-confetti')?.classList.contains('static'));assert.equal(await page.locator('.box-confetti i').count(),8);report.push({offline:'Standalone file opens and celebrates without network assets',liveReducedMotion:'In-flight burst cancelled and replaced with 8 static sparkles'});await page.close();
 const noJS=await browser.newPage({viewport:{width:1440,height:900},javaScriptEnabled:false});await noJS.goto('http://127.0.0.1:4174/');assert.equal(await noJS.locator('.box-trigger:visible').count(),0);assert.equal(await noJS.locator('.hero-emblem svg:visible').count(),1);report.push({noJS:'Original decorative cube retained; no fake nonfunctional button'});await noJS.close();
 writeFileSync('screenshots/qa-box-confetti.json',JSON.stringify(report,null,2));console.log('PASS',report);
}finally{await browser.close()}
