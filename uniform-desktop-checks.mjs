import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const results = [];
try {
  for (const [width,height] of [[1024,768],[1280,800],[1440,900],[1728,1117],[1920,1080],[2560,1440]]) {
    const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.stack));
    await page.goto('http://127.0.0.1:4174/');
    await page.waitForSelector('body.continuous-ready');
    const sections = [];
    for (const id of ['foundation','together','people','access','releases','components']) {
      const section = page.locator(`#${id}`);
      await section.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
      await page.waitForTimeout(150);
      const state = await section.evaluate(el=>{
        const h=el.querySelector('h2'),c=el.querySelector('.chapter-heading .copy'),hr=h.getBoundingClientRect(),cr=c.getBoundingClientRect();
        const center=innerWidth/2,item=el.querySelector('.foundation-card:not([hidden]),.team-stat:not([hidden]),.contributor:not([hidden]),.access-stat:not([hidden]),.release-item:not([hidden]),.component-ranking');
        const ir=item.getBoundingClientRect(),visual=[...item.querySelectorAll('img')].map(n=>n.getBoundingClientRect()),pager=el.querySelector('.ui5-carousel-pagination')?.getBoundingClientRect();
        return {id:el.id,fullyVisible:ir.top>=0 && ir.bottom<=innerHeight+1 && (!pager || pager.bottom<=innerHeight+1),titleCenter:(hr.left+hr.right)/2-center,copyCenter:(cr.left+cr.right)/2-center,itemCenter:(ir.left+ir.right)/2-center,titleFont:parseFloat(getComputedStyle(h).fontSize),copyFont:parseFloat(getComputedStyle(c).fontSize),gap:cr.top-hr.bottom,textAlign:getComputedStyle(c).textAlign,inView:ir.left>=0 && ir.right<=innerWidth,uncut:visual.every(r=>r.left>=ir.left-1 && r.right<=ir.right+1 && r.top>=ir.top-1 && r.bottom<=ir.bottom+1),overflow:document.documentElement.scrollWidth>innerWidth};
      });
      assert.ok(Math.abs(state.titleCenter)<2 && Math.abs(state.copyCenter)<2 && state.textAlign==='center',JSON.stringify({width,height,state}));
      assert.ok(Math.abs(state.gap-24)<1 && state.copyFont===20 && state.titleFont>=52 && state.titleFont<=72,JSON.stringify({width,height,state}));
      if (id !== 'components') assert.ok(Math.abs(state.itemCenter)<2 && state.fullyVisible,JSON.stringify({width,height,state}));
      assert.ok(state.inView && state.uncut && !state.overflow,JSON.stringify({width,height,state}));
      sections.push(state);
    }
    const zones = await page.evaluate(()=>['#foundation .foundation-grid','#together .team-stats','#access .access-items','#releases .release-grid'].map(selector=>document.querySelector(selector).style.getPropertyValue('--slide-height')));
    assert.equal(new Set(zones).size,1,JSON.stringify({width,height,zones}));
    assert.equal(new Set(sections.map(s=>s.titleFont)).size,1);
    if ([1024,1440,2560].includes(width)) {
      for (const id of ['foundation','together','people']) {
        await page.locator(`#${id}`).evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
        await page.waitForTimeout(150);
        await page.screenshot({path:`screenshots/uniform-${id}-${width}.png`});
      }
    }
    assert.deepEqual(errors,[]);
    results.push({width,height,sections,zones});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-uniform-desktop.json',import.meta.url),JSON.stringify(results,null,2));
  console.log('PASS: 6 desktop sizes, centered headings/sublines/items, shared metric zones and typography, no clipped portraits.');
} finally { await browser.close(); }
