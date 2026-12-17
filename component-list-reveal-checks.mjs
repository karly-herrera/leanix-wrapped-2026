import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const results = [];
try {
  for (const width of [1440,390]) {
    const page = await browser.newPage({viewport:{width,height:900},reducedMotion:'no-preference'});
    const errors = [];
    page.on('pageerror',error => errors.push(error.stack));
    await page.goto('http://127.0.0.1:4174/');
    await page.waitForSelector('#components.scroll-list');
    await page.waitForTimeout(2200);
    await page.locator('#components').evaluate(el => el.scrollIntoView({behavior:'instant',block:'start'}));
    await page.waitForTimeout(1400);
    const entry = await page.locator('#components h2').evaluate(el=>({top:el.getBoundingClientRect().top,bottom:el.getBoundingClientRect().bottom,opacity:getComputedStyle(el).opacity}));
    assert.ok(entry.top >= 40 && entry.bottom <= 900 && entry.opacity === '1',JSON.stringify({width,entry}));
    // A slight arrival overshoot must not apply the old negative sticky top.
    await page.mouse.move(width/2,450);
    await page.mouse.wheel(0,200);
    await page.waitForTimeout(180);
    assert.ok(await page.locator('#components h2').evaluate(el=>el.getBoundingClientRect().top) >= 40,'The headline must stay in view during the intro');
    await page.locator('#components').evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
    await page.waitForTimeout(700);
    const read = () => page.locator('#components .component-row').evaluateAll(nodes => nodes.map(node => Number(getComputedStyle(node).opacity)));
    const states = [await read()];
    assert.deepEqual(states[0],[1,0,0]);
    for (let index = 1; index <= 2; index++) {
      await page.mouse.move(width/2,450);
      await page.mouse.wheel(0,900);
      await page.waitForTimeout(1500);
      const state = await read(); states.push(state);
      assert.deepEqual(state,index === 1 ? [1,1,0] : [1,1,1],JSON.stringify({width,index,state}));
    }
    await page.screenshot({path:`screenshots/component-list-revealed-${width}.png`});
    await page.mouse.wheel(0,-900);
    await page.waitForTimeout(1000);
    assert.deepEqual(await read(),[1,1,0]);
    assert.deepEqual(await page.locator('#components strong').allTextContents(),['3,098','568','438']);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false);
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.deepEqual(await read(),[1,1,1],'Reduced motion must expose the complete readable list');
    assert.deepEqual(errors,[]);
    results.push({width,entry,states,reverse:'PASS',reducedMotion:'PASS'});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-component-list-reveal.json',import.meta.url),JSON.stringify(results,null,2));
  console.log('PASS: desktop/mobile rows reveal cumulatively with native forward/reverse scroll; counts and reduced motion preserved.');
} finally { await browser.close(); }
