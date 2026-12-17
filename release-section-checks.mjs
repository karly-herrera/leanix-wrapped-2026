import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});const results=[];
try{
 for(const [width,height,motion] of [[1440,900,'no-preference'],[1440,900,'reduce'],[1280,800,'reduce'],[1024,768,'reduce'],[920,600,'reduce']]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:motion});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(new URL('./index.html',import.meta.url).href);
  const next=page.locator('[data-release-next]');await next.focus();await page.waitForTimeout(1800);
  for(const [index,value] of ['511','39','74','16','5'].entries()){
   await page.keyboard.press('Home');for(let i=0;i<index;i++)await page.keyboard.press('ArrowRight');await page.waitForTimeout(500);
   assert.equal(await page.locator('#releases .release-item:visible').count(),1);
   const data=await page.locator('#releases .release-item:visible').evaluate(n=>{const s=getComputedStyle(n),r=n.querySelector('strong').getBoundingClientRect();return {value:n.querySelector('strong').textContent,label:n.querySelector('p').innerText,centered:Math.abs((r.left+r.right)/2-innerWidth/2)<2,bg:s.backgroundColor,radius:s.borderRadius,border:s.borderWidth,overflow:document.documentElement.scrollWidth>innerWidth}});
   assert.equal(data.value,value);assert.ok(data.centered,JSON.stringify({width,motion,index,data}));assert.equal(data.bg,'rgba(0, 0, 0, 0)');assert.equal(data.radius,'0px');assert.equal(data.border,'0px');assert.ok(!data.overflow);assert.equal(await page.locator('[data-release-position]').textContent(),`0${index+1} / 05`);
   await page.locator('#releases').screenshot({path:`screenshots/release-section-${width}-${motion}-${index+1}.png`});results.push({width,height,motion,index,...data});
  }
  await page.keyboard.press('ArrowRight');assert.equal(await page.locator('[data-release-position]').textContent(),'01 / 05');
  assert.equal(await page.locator('.release-haze').evaluate(n=>getComputedStyle(n).animationName),motion==='reduce'?'none':'release-haze-drift');
  if(motion!=='reduce'){await page.locator('[data-pause]').click();assert.equal(await page.locator('.release-haze').evaluate(n=>getComputedStyle(n).animationPlayState),'paused');await next.click();assert.equal(await page.locator('#release-cards').evaluate(n=>n.getAnimations().length),0);}
  assert.deepEqual(errors,[]);console.log('PASS quiet release section',width,motion);await page.close();
 }
 const noJS=await browser.newPage({javaScriptEnabled:false,reducedMotion:'reduce'});await noJS.goto(new URL('./index.html',import.meta.url).href);assert.equal(await noJS.locator('.release-item:visible').count(),5);await noJS.close();
 const print=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});await print.goto(new URL('./index.html',import.meta.url).href);await print.emulateMedia({media:'print'});assert.equal(await print.locator('.release-item:visible').count(),5);await print.close();
 writeFileSync('screenshots/qa-release-section.json',JSON.stringify(results,null,2));
}finally{await browser.close()}
