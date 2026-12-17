import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']});
const results=[];
try {
  for(const [width,height] of [[1440,1000],[1280,900],[1024,768],[920,600]]) {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    await page.goto('http://127.0.0.1:4174/');await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('.releases-intro,.foundation-intro .copy').count(),0);
    for(const [index,selector] of ['.hero','#foundation','#together','#people','#access','#releases','#components','#thank-you'].entries()) {
      await page.evaluate(({index,selector}) => {
        dispatchEvent(new Event('pointerdown'));
        const el=document.querySelector(selector),y=index===0?0:el.getBoundingClientRect().top+scrollY;
        scrollTo({top:y,behavior:'instant'});
      },{index,selector});
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.screenshot({path:`screenshots/story-section-${width}-${index}.png`,animations:'disabled'});
      if([1,3,7].includes(index)) {
        await page.evaluate(selector => {const el=document.querySelector(selector);scrollTo({top:Math.max(0,el.getBoundingClientRect().bottom+scrollY-innerHeight),behavior:'instant'});},selector);
        await page.screenshot({path:`screenshots/story-section-tail-${width}-${index}.png`,animations:'disabled'});
      }
    }
    for(const [kind,count] of [['foundation',3],['contributor',3],['release',5]]) {
      for(let index=0;index<count;index++) {
        await page.evaluate(({kind,index}) => {
          const next=document.querySelector(`[data-${kind}-next]`);
          next.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}));for(let step=0;step<index;step++)next.click();
          const stage=document.querySelector(`.${kind}-browser`);scrollTo({top:stage.getBoundingClientRect().top+scrollY,behavior:'instant'});
          document.activeElement.blur();
        },{kind,index});
        const el=page.locator(`.${kind}-browser`),box=await el.boundingBox();
        const geometry=await page.evaluate(kind => {
          const card=document.querySelector(kind==='release'?'.release-item:not([hidden])':kind==='contributor'?'.contributor:not([hidden])':'.foundation-card:not([hidden])'),c=card.getBoundingClientRect();
          return [...card.querySelectorAll('strong,h3,p,small')].map(el=>{const r=el.getBoundingClientRect();return {text:el.textContent,clipped:el.scrollWidth>el.clientWidth+1 || el.scrollHeight>el.clientHeight+1,outside:r.left<c.left || r.right>c.right || r.top<c.top || r.bottom>c.bottom};});
        },kind);
        assert.ok(geometry.every(text=>!text.clipped && !text.outside),JSON.stringify({width,kind,index,geometry}));
        const path=`screenshots/story-card-${width}-${kind}-${index+1}.png`;
        await page.screenshot({path,clip:{x:Math.max(0,box.x-10),y:Math.max(0,box.y-10),width:box.width+(kind==='foundation'?20:65),height:box.height+20},animations:'disabled'});
        results.push({width,height,kind,index:index+1,path,geometry});
      }
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth>innerWidth),false);await page.close();
  }
  writeFileSync('screenshots/qa-story-visual.json',JSON.stringify(results,null,2));
  console.log('PASS: all eight section views and tall-section tails, all 44 carousel fronts/controls at four desktop widths, no clipped or out-of-card text, removed introductions and no overflow.');
} catch(error){console.error(error);throw error;} finally{await browser.close();}
