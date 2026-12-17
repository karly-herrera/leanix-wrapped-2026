import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const results = [];
try {
  for (const [width,height] of [[920,600],[1024,768],[1280,800],[1440,900],[1920,1080],[2560,1440],[390,844]]) {
    const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.stack));
    await page.goto('http://127.0.0.1:4174/');
    await page.waitForSelector('#people.scroll-cards');
    await page.locator('#people').evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
    await page.waitForTimeout(250);
    const geometry = await page.locator('#people').evaluate(el=>{
      const h=el.querySelector('h2').getBoundingClientRect(),p=el.querySelector('.copy').getBoundingClientRect(),card=el.querySelector('.contributor:not([hidden])'),c=card.getBoundingClientRect(),pager=el.querySelector('.ui5-carousel-pagination').getBoundingClientRect();
      const image=card.querySelector('img');
      return {titleGap:p.top-h.bottom,cardGap:c.top-p.bottom,pagerGap:pager.top-c.bottom,width:c.width,height:c.height,ratio:c.width/c.height,imageWidth:parseFloat(getComputedStyle(image).width),imageHeight:parseFloat(getComputedStyle(image).height),stageHeight:el.querySelector('.scroll-stage').offsetHeight,overflow:document.documentElement.scrollWidth>innerWidth};
    });
    assert.ok(Math.abs(geometry.titleGap-24)<1 && Math.abs(geometry.cardGap-48)<1 && Math.abs(geometry.pagerGap-56)<1,JSON.stringify({width,height,geometry}));
    assert.equal(geometry.overflow,false);
    if (width>900) {
      assert.ok(Math.abs(geometry.ratio - 9/14)<.01,JSON.stringify({width,height,geometry}));
      assert.ok(geometry.height>=358 && geometry.height<=562);
      assert.ok(Math.abs(geometry.imageWidth-geometry.imageHeight)<1,'Portraits must not be stretched');
    }
    const count = await page.locator('#people .contributor').count();
    const seen=[];
    for (let index=1;index<count;index++) {
      await page.mouse.move(width/2,height/2);
      await page.mouse.wheel(0,geometry.stageHeight);
      await page.waitForTimeout(700);
      assert.equal(await page.locator('#people').getAttribute('data-scroll-card'),String(index));
      const state=await page.locator('#people .contributor:visible').evaluate(el=>{
        const r=el.getBoundingClientRect(),p=el.closest('#people').querySelector('.ui5-carousel-pagination').getBoundingClientRect();
        return {name:el.querySelector('h3').textContent.trim(),ratio:r.width/r.height,top:r.top,bottom:r.bottom,pagerBottom:p.bottom,unclipped:[...el.querySelectorAll(':scope>h3,:scope>p')].every(node=>node.scrollWidth<=node.clientWidth+1)};
      });
      assert.ok(state.unclipped,JSON.stringify({width,height,index,state}));
      if (width>900) {
        assert.ok(Math.abs(state.ratio-9/14)<.01,JSON.stringify({width,height,index,state}));
        assert.ok(state.top>=0 && state.bottom<=height+1 && state.pagerBottom<=height+1,JSON.stringify({width,height,index,state}));
      }
      seen.push(state);
    }
    if ([920,1440,390].includes(width)) await page.screenshot({path:`screenshots/people-proportions-${width}.png`});
    assert.deepEqual(errors,[]);
    results.push({width,height,geometry,seen});
    await page.close();
  }
  for (const width of [920,1440]) {
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'no-preference'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.stack));
    await page.goto('http://127.0.0.1:4174/');
    await page.waitForSelector('#people.scroll-cards');
    await page.locator('#people').evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
    await page.waitForTimeout(1400);
    const step=await page.locator('#people .scroll-stage').evaluate(el=>el.offsetHeight);
    await page.mouse.move(width/2,450);
    await page.mouse.wheel(0,step);
    await page.waitForTimeout(1400);
    assert.equal(await page.locator('#people').getAttribute('data-scroll-card'),'1');
    assert.ok(await page.locator('#people .contributor:visible').evaluate(el=>{const r=el.getBoundingClientRect();return Math.abs(r.width/r.height-9/14)<.01;}));
    await page.locator('#people .ui5-page-dot').last().click();
    const count=await page.locator('#people .contributor').count();
    await page.waitForFunction(count=>document.querySelector('#people').dataset.scrollCard===String(count-1),count);
    assert.deepEqual(errors,[]);
    results.push({width,normalMotionAndDotNavigation:'PASS'});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-people-proportions.json',import.meta.url),JSON.stringify(results,null,2));
  console.log('PASS: 9 desktop/mobile/motion cases, tall card proportions, unstretched portraits, larger spacing, scroll and dot navigation.');
} finally { await browser.close(); }
