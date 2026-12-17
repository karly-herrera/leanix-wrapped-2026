import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
const results=[];
try{
 for(const [width,height,motion] of [[1440,900,'no-preference'],[1440,900,'reduce'],[1280,800,'reduce'],[1024,768,'reduce'],[920,600,'reduce']]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:motion});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:4174/');await page.locator('.chapter-dots a[href="#foundation"]').click();await page.waitForTimeout(1800);
  assert.equal(await page.locator('#foundation').evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(11, 12, 13)','Foundation must block the global backdrop');
  for(const [index,value] of ['35.7%','13','81'].entries()){
   const next=page.locator('[data-foundation-next]');await next.focus();await page.keyboard.press('Home');for(let i=0;i<index;i++)await next.click();await page.waitForTimeout(500);
   const data=await page.locator('.foundation-card:visible').evaluate(n=>{const s=getComputedStyle(n),v=n.querySelector('strong').getBoundingClientRect();return {value:n.querySelector('strong').textContent,radius:s.borderRadius,background:s.backgroundColor,border:s.borderWidth,centered:Math.abs((v.left+v.right)/2-innerWidth/2)<2,overflow:document.documentElement.scrollWidth>innerWidth,art:n.querySelector('use').getAttribute('href')}});
   assert.equal(data.value,value);assert.equal(data.radius,'0px');assert.equal(data.background,'rgba(0, 0, 0, 0)');assert.equal(data.border,'0px');assert.ok(data.centered);assert.ok(!data.overflow);assert.equal(data.art,'#foundation-glob');
   await page.locator('#foundation').screenshot({path:`screenshots/foundation-glob-${width}-${motion}-${index+1}.png`});results.push({width,height,motion,index,...data});
  }
  await page.keyboard.press('ArrowRight');assert.equal(await page.locator('[data-foundation-position]').textContent(),'01 / 03');
  assert.equal(await page.locator('.foundation-glob-current').evaluate(n=>getComputedStyle(n).animationName),motion==='reduce'?'none':'foundation-glob-breathe');
  if(motion!=='reduce'){await page.locator('[data-pause]').click();assert.equal(await page.locator('.foundation-glob-current').evaluate(n=>getComputedStyle(n).animationPlayState),'paused');await page.locator('[data-pause]').click();}
  assert.deepEqual(errors,[]);console.log('PASS foundation canvas carousel',width,motion);await page.close();
 }
 const page=await browser.newPage({viewport:{width:1440,height:900},javaScriptEnabled:false,reducedMotion:'reduce'});await page.goto('http://127.0.0.1:4174/#foundation');assert.equal(await page.locator('.foundation-card:visible').count(),3);assert.ok((await page.locator('#foundation').innerText()).includes('a journey that began before 2026'));await page.emulateMedia({media:'print'});assert.equal(await page.locator('.foundation-card:visible').count(),3);await page.close();
 writeFileSync('screenshots/qa-foundation-glob.json',JSON.stringify(results,null,2));
}finally{await browser.close()}
