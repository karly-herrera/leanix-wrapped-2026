import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});const results=[];
// Scroll notifications can be delivered in clumps; use an 80–160ms window
// rather than treating a delayed notification pair as an instantaneous speed.
const peakSpeed=samples=>{let peak=0;for(let i=0;i<samples.length;i++)for(let j=i+1;j<samples.length;j++){const dt=samples[j].t-samples[i].t;if(dt>160)break;if(dt>=80)peak=Math.max(peak,(samples[j].y-samples[i].y)/dt)}return peak};
try{
 for(const [width,height] of [[1440,900],[920,600]])for(const motion of ['no-preference','reduce']){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:motion});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   window.arrivalRecords=[];window.scrollSamples=[];window.trustedWheels=[];window.wheelDetails=[];
   const animate=Element.prototype.animate;
   Element.prototype.animate=function(frames,options){const animation=animate.call(this,frames,options);arrivalRecords.push({target:this.className?.baseVal ?? this.className,tag:this.tagName,browser:this.matches('.foundation-browser,.contributor-browser,.release-browser'),frames,options,started:performance.now()});return animation};
   addEventListener('scroll',()=>scrollSamples.push({t:performance.now(),y:scrollY}));addEventListener('wheel',e=>{trustedWheels.push(e.isTrusted);queueMicrotask(()=>wheelDetails.push({delta:e.deltaY,target:e.target.className,prevented:e.defaultPrevented,cancelable:e.cancelable,ctrl:e.ctrlKey,meta:e.metaKey,shift:e.shiftKey}))});
  });
  await page.goto('http://127.0.0.1:4174/');await page.reload();await page.waitForTimeout(1300);await page.mouse.move(width*.3,height*.4);
  const ranges=await page.evaluate(()=>{const max=document.documentElement.scrollHeight-innerHeight;return [...document.querySelectorAll('.hero,.chapter,.finale')].map((n,i)=>{const r=n.getBoundingClientRect(),start=i?Math.round(r.top+scrollY):0,readable=Math.max(start,Math.round(r.bottom+scrollY-innerHeight));return {start,end:i===7?max:readable-start>48?readable:start}})});
  const at=async y=>{await page.waitForFunction(y=>Math.abs(scrollY-y)<2&&!document.documentElement.classList.contains('story-traveling'),y);await page.waitForTimeout(350)};
  const wheel=async sign=>{for(const d of [3,5,8,12,18,24,20,15,9,5,2])await page.mouse.wheel(0,d*sign)};
  if(ranges[0].end>0){await wheel(1);await at(ranges[0].end)}
  await page.evaluate(()=>{window.scrollSamples=[]});await wheel(1);await at(ranges[1].start);
  const firstTrip=await page.evaluate(()=>scrollSamples);await page.waitForTimeout(1100);
  const foundationArrivals=await page.evaluate(()=>arrivalRecords.filter(r=>r.browser&&r.target.includes('foundation-browser')));
  assert.equal(foundationArrivals.length,motion==='reduce'?0:1);
  if(motion!=='reduce'){assert.equal(foundationArrivals[0].options.duration,1000);assert.ok(foundationArrivals[0].frames[0].transform.includes('scale(.98)'))}
  if(width===1440&&motion!=='reduce'){
   const before=JSON.parse(readFileSync('screenshots/qa-smooth-before.json','utf8')).samples;
   const speed={before:peakSpeed(before),after:peakSpeed(firstTrip)};console.log('Measured peak speed',speed);assert.ok(speed.after<speed.before*.85);results.push({peakScrollSpeedPixelsPerMillisecond:speed});
  }
  while(await page.evaluate(()=>scrollY)<ranges[1].end-2){const y=await page.evaluate(()=>scrollY);await wheel(1);await at(Math.min(ranges[1].end,y+height*.85))}
  const cardNext=page.locator('[data-foundation-next]');await cardNext.click();assert.equal(await page.locator('[data-foundation-position]').textContent(),'02 / 03');await page.waitForTimeout(400);
  await page.locator('[data-next]').click();await at(ranges[2].start);
  await page.locator('.chapter-dots a[href="#people"]').click();await at(ranges[3].start);await page.waitForTimeout(1100);
  await page.locator('.chapter-dots a[href="#releases"]').click();await at(ranges[5].start);await page.waitForTimeout(1100);
  await page.screenshot({path:`screenshots/smooth-arrival-release-${width}-${motion}.png`});
  const arrivals=await page.evaluate(()=>arrivalRecords.filter(r=>r.browser));
  assert.equal(arrivals.length,motion==='reduce'?0:3);assert.ok(arrivals.every(r=>r.options.duration===1000));
  const settled=await page.locator('#releases').evaluate(n=>({opacity:getComputedStyle(n.querySelector('.release-browser')).opacity,transform:getComputedStyle(n.querySelector('.release-browser')).transform}));assert.equal(settled.opacity,'1');assert.equal(settled.transform,'none');
  await page.locator('[data-replay]').focus();await page.keyboard.press('Enter');await at(0);assert.equal(await page.evaluate(()=>document.activeElement.id),'hero-title');
  const gift=page.getByRole('button',{name:'Open the celebration box',exact:true});await gift.focus();await page.keyboard.press('Space');assert.equal(await page.locator('.box-confetti i').count(),motion==='reduce'?8:40);
  const evidence=await page.evaluate(()=>({arrivals:arrivalRecords,wheels:trustedWheels}));assert.ok(evidence.wheels.every(Boolean));assert.deepEqual(errors,[]);
  await page.waitForTimeout(2200);await page.locator('[data-pause]').click();await page.locator('.chapter-dots a[href="#foundation"]').click();await at(ranges[1].start);assert.equal(await page.locator('.foundation-browser').evaluate(n=>n.getAnimations().length),0);
  if(motion!=='reduce'){
   await page.locator('[data-pause]').click();await page.locator('[data-replay]').focus();await page.keyboard.press('Enter');await at(0);
   await page.mouse.move(width*.3,height*.4);
   if(ranges[0].end>0){await wheel(1);await at(ranges[0].end)}await page.mouse.wheel(0,80);
   try{await page.waitForFunction(()=>document.querySelector('.foundation-browser').getAnimations().length>0)}catch(error){console.log('errors',errors,await page.evaluate(()=>({y:scrollY,width:innerWidth,classes:document.documentElement.className,paused:document.body.classList.contains('motion-paused'),focused:document.activeElement.className,wheel:wheelDetails.slice(-3),browsers:arrivalRecords.filter(r=>r.browser),rect:document.querySelector('.foundation-browser').getBoundingClientRect().toJSON()})));throw error}
   await page.locator('[data-foundation-next]').focus();assert.equal(await page.locator('.foundation-browser').evaluate(n=>n.getAnimations().length),0);
   assert.equal(await page.evaluate(()=>document.activeElement.hasAttribute('data-foundation-next')),true);
  }
  results.push({width,height,motion,firstTrip,arrivals,settled,evidence,focus:motion==='reduce'?'No decorative arrivals':'Focus immediately cancels an active whole-card arrival without stealing focus',errors});console.log('PASS smoother arrivals',width,motion);await page.close();
 }
 writeFileSync('screenshots/qa-smooth-arrivals.json',JSON.stringify(results,null,2));
}finally{await browser.close()}
