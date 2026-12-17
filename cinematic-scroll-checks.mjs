import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,ignoreDefaultArgs:['--hide-scrollbars']});
const report=[];
const url='http://127.0.0.1:4174/';
const geometry=page=>page.evaluate(()=>{const max=document.documentElement.scrollHeight-innerHeight;return [...document.querySelectorAll('.hero,.chapter,.finale')].map((n,i)=>{const r=n.getBoundingClientRect(),start=i?Math.min(max,Math.round(r.top+scrollY)):0,end=Math.min(max,Math.max(start,Math.round(r.bottom+scrollY-innerHeight)));return {id:n.id,start,end:i===7?max:end-start>48?end:start,height:r.height}})});
const landed=async(page,y)=>{try{await page.waitForFunction(y=>Math.abs(scrollY-y)<2 && !document.documentElement.classList.contains('story-traveling'),y,{timeout:6000})}catch(error){console.log(await page.evaluate(y=>({expected:y,actual:scrollY,classes:document.documentElement.className,wheel:window.wheelEvidence?.slice(-15),travel:window.travelEvidence?.slice(-15)}),y));throw error}await page.waitForTimeout(600);assert.ok(Math.abs(await page.evaluate(()=>scrollY)-y)<2)};
// Playwright sends trusted browser-protocol wheel input, never dispatchEvent.
const gesture=async(page,deltas)=>{for(const dy of deltas)await page.mouse.wheel(0,dy)};
const burst=[3,5,8,12,18,24,20,15,9,5,2];
try{
 for(const [width,height] of [[1440,900],[1280,800],[1024,768],[920,600]].filter(([w])=>!process.env.CINEMATIC_WIDTH || w===Number(process.env.CINEMATIC_WIDTH))){
  for(const motion of ['no-preference','reduce'].filter(m=>!process.env.CINEMATIC_MOTION || m===process.env.CINEMATIC_MOTION)){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:motion});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url);await page.reload();await page.mouse.move(width*.3,height*.4);
   const initial=await page.evaluate(()=>({url:location.href,reduced:matchMedia('(prefers-reduced-motion:reduce)').matches,settings:{...localStorage},snap:getComputedStyle(document.documentElement).scrollSnapType}));
   await page.evaluate(()=>{window.wheelEvidence=[];window.travelEvidence=[];addEventListener('wheel',e=>wheelEvidence.push({t:Math.round(e.timeStamp),delta:e.deltaY,y:scrollY,trusted:e.isTrusted,prevented:e.defaultPrevented}));addEventListener('scroll',()=>travelEvidence.push({t:Math.round(performance.now()),y:scrollY}))});
   const ranges=await geometry(page);let index=0,y=0;const landings=[];
   // Entire story from a fresh reload: only real input; tall content cannot skip.
   for(let step=0;step<30 && !(index===7 && y===ranges[7].end);step++){
    const r=ranges[index];let target,kind;
    if(y<r.end-2){target=Math.min(r.end,y+height*.85);kind='tall reading stop'}
    else{index++;target=ranges[index].start;kind='next chapter'}
    await gesture(page,burst);await landed(page,target);y=target;
    landings.push({direction:1,index,kind,expected:target,actual:await page.evaluate(()=>scrollY)});
   }
   assert.equal(index,7);assert.equal(y,ranges[7].end);
   // Full reverse journey, including all tall reading edges.
   for(let step=0;step<30 && !(index===0 && y===0);step++){
    const r=ranges[index];let target,kind;
    if(y>r.start+2){target=Math.max(r.start,y-height*.85);kind='tall reading stop'}
    else{index--;target=ranges[index].end;kind='previous chapter'}
    await gesture(page,burst.map(d=>-d));await landed(page,target);y=target;
    landings.push({direction:-1,index,kind,expected:target,actual:await page.evaluate(()=>scrollY)});
   }
   assert.equal(y,0);
   await page.mouse.wheel(0,6000);await landed(page,ranges[0].end>2?Math.min(ranges[0].end,height*.85):ranges[1].start);
   // User direction reversal during motion must not jump or lose intent.
   await page.keyboard.press('Meta+ArrowUp');await landed(page,0);
   await page.mouse.wheel(0,80);await page.waitForTimeout(180);await gesture(page,[-8,-12,-20,-12]);await landed(page,0);
   // Chapter links, cards, focus and native keyboard remain independent.
   await page.locator('.chapter-dots a[href="#foundation"]').click();await landed(page,ranges[1].start);
   for(const [kind,count] of [['foundation',3],['contributor',3],['release',5]]){
    const control=page.locator(`[data-${kind}-next]`);await control.focus();await page.waitForTimeout(1600);
    const before=await page.evaluate(()=>scrollY);await page.keyboard.press('End');assert.equal(await page.locator(`[data-${kind}-position]`).textContent(),`0${count} / 0${count}`);
    await page.keyboard.press('ArrowRight');assert.equal(await page.locator(`[data-${kind}-position]`).textContent(),'01 / 0'+count);
    await page.waitForTimeout(500);assert.ok(Math.abs(await page.evaluate(()=>scrollY)-before)<6);await page.keyboard.press('Tab');assert.ok(await page.evaluate(kind=>!document.activeElement.closest(`.${kind}-browser`),kind));
   }
   await page.keyboard.press('Meta+ArrowUp');await landed(page,0);await page.locator('#hero-title').evaluate(n=>{n.tabIndex=-1;n.focus({preventScroll:true})});await page.keyboard.press('PageDown');await page.waitForTimeout(1100);assert.ok(await page.evaluate(()=>scrollY)>0);
   await page.keyboard.press('Meta+ArrowDown');await landed(page,ranges[7].end);
   await page.locator('[data-replay]').focus();await page.keyboard.press('Enter');await landed(page,0);assert.equal(await page.evaluate(()=>document.activeElement.id),'hero-title');
   const evidence=await page.evaluate(()=>({wheel:wheelEvidence,travel:travelEvidence,overflow:document.documentElement.scrollWidth>innerWidth}));
   assert.ok(evidence.wheel.every(e=>e.trusted));assert.equal(evidence.overflow,false);assert.deepEqual(errors,[]);
   await page.locator('.chapter-dots a[href="#releases"]').click();await landed(page,ranges[5].start);
   await page.screenshot({path:`screenshots/cinematic-${width}-${motion}.png`});
   report.push({width,height,motion,initial,ranges,landings,evidence,errors});console.log('PASS',width,height,motion,landings.length,'real-input landings');await page.close();
  }
 }
 writeFileSync('screenshots/qa-cinematic-scroll.json',JSON.stringify(report,null,2));
}finally{await browser.close()}
