import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});const results=[];
try{
 for(const [width,height,motion] of [[1440,900,'no-preference'],[1440,900,'reduce'],[1280,800,'reduce'],[1024,768,'reduce'],[920,600,'reduce'],[390,844,'reduce']]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:motion});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(new URL('./index.html',import.meta.url).href);
  const next=page.locator('[data-together-next]');await next.focus();
  for(const [index,value] of ['30','215','128'].entries()){
   await page.keyboard.press('Home');for(let i=0;i<index;i++)await page.keyboard.press('ArrowRight');await page.waitForTimeout(600);
   assert.equal(await page.locator('#together .team-stat:visible').count(),1);
   const data=await page.locator('#together .team-stat:visible').evaluate(n=>{const s=getComputedStyle(n),r=n.querySelector('strong').getBoundingClientRect();return {value:n.querySelector('strong').textContent,label:n.querySelector('p').innerText,centered:Math.abs((r.left+r.right)/2-innerWidth/2)<2,bg:s.backgroundColor,radius:s.borderRadius,overflow:document.documentElement.scrollWidth>innerWidth}});
   assert.equal(data.value,value);assert.ok(data.centered);assert.equal(data.bg,'rgba(0, 0, 0, 0)');assert.equal(data.radius,'0px');assert.ok(!data.overflow);assert.equal(await page.locator('[data-together-position]').textContent(),`0${index+1} / 03`);
   await page.locator('#together').screenshot({path:`screenshots/together-carousel-${width}-${motion}-${index+1}.png`});results.push({width,height,motion,index,...data});
  }
  await page.keyboard.press('ArrowRight');assert.equal(await page.locator('[data-together-position]').textContent(),'01 / 03');await page.keyboard.press('ArrowLeft');assert.equal(await page.locator('[data-together-position]').textContent(),'03 / 03');
  assert.equal(await page.locator('.together-arc-top').evaluate(n=>getComputedStyle(n).animationName),motion==='reduce'?'none':'together-arc-drift');
  if(motion!=='reduce'){await page.locator('[data-pause]').click();assert.equal(await page.locator('.together-arc-top').evaluate(n=>getComputedStyle(n).animationPlayState),'paused');await next.click();assert.equal(await page.locator('#together-stats').evaluate(n=>n.getAnimations().length),0);}
  assert.deepEqual(errors,[]);console.log('PASS full-width collaboration carousel',width,motion);await page.close();
 }
 const page=await browser.newPage({javaScriptEnabled:false,reducedMotion:'reduce'});await page.goto(new URL('./index.html',import.meta.url).href);assert.equal(await page.locator('#together .team-stat:visible').count(),3);assert.equal(await page.locator('.together-controls:visible').count(),0);await page.close();
 const print=await browser.newPage({reducedMotion:'reduce'});await print.goto(new URL('./index.html',import.meta.url).href);await print.emulateMedia({media:'print'});assert.equal(await print.locator('#together .team-stat:visible').count(),3);await print.close();
 writeFileSync('screenshots/qa-together-carousel.json',JSON.stringify(results,null,2));
}finally{await browser.close()}
