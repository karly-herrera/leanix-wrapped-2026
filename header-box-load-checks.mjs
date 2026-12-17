import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const results = [];
try {
  for (const [width,motion] of [[1440,'no-preference'],[920,'no-preference'],[768,'no-preference'],[600,'no-preference'],[390,'no-preference'],[320,'no-preference'],[1440,'reduce'],[390,'reduce']]) {
    const page = await browser.newPage({viewport:{width,height:900},reducedMotion:motion});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.stack));
    await page.goto('http://127.0.0.1:4174/');
    await page.waitForFunction(()=>document.querySelector('.hero-emblem').classList.contains('box-open'));
    assert.equal(await page.locator('.box-confetti i').count(),motion === 'reduce' ? 8 : 40);
    assert.equal(await page.locator('.box-badge').count(),3,'Preserve all brand badges');
    await page.waitForTimeout(500);
    if (width === 1440 || width === 390) await page.screenshot({path:`screenshots/header-box-load-${width}-${motion}.png`});
    await page.waitForTimeout(2200);
    const layout = await page.locator('.hero').evaluate(el=>{
      const box = el.querySelector('.hero-emblem'),title = el.querySelector('h1');
      const b = box.getBoundingClientRect(),t = title.getBoundingClientRect();
      return {width:parseFloat(getComputedStyle(box).width),boxLeft:b.left,boxRight:b.right,boxBottom:b.bottom,titleRight:t.right,titleTop:t.top,overflow:document.documentElement.scrollWidth > innerWidth,opened:box.classList.contains('box-open')};
    });
    assert.ok(layout.opened && !layout.overflow && layout.boxLeft >= 0 && layout.boxRight <= width,JSON.stringify({width,motion,layout}));
    assert.ok(layout.width >= (width > 900 ? 280 : width > 600 ? 240 : 190));
    if (width > 600) assert.ok(layout.titleRight <= layout.boxLeft + 1,JSON.stringify({width,motion,layout}));
    else assert.ok(layout.titleTop >= layout.boxBottom,JSON.stringify({width,motion,layout}));
    if (motion === 'no-preference') assert.equal(await page.locator('.box-confetti').count(),0,'Automatic confetti must finish');
    assert.equal(await page.locator('.hero-emblem button,.box-prompt').count(),0,'The replay button must be removed');
    assert.deepEqual(errors,[]);
    results.push({width,motion,layout,automaticWithoutReplayButton:'PASS'});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-header-box-load.json',import.meta.url),JSON.stringify(results,null,2));
  console.log('PASS: 8 responsive/motion cases; automatic finite opening celebration, preserved badges, no replay button or text overlap.');
} finally { await browser.close(); }
