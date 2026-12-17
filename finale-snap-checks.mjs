import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  for(const [width,height] of [[1440,900],[2560,1440],[3840,2160],[390,844]]) {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.evaluate(()=>document.fonts.ready);
    await page.locator('#components .card-scroll-stop').last().evaluate(stop=>window.scrollTo({top:stop.getBoundingClientRect().top+scrollY,behavior:'instant'}));
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const setup=await page.locator('#thank-you').evaluate(section=>{
      const bounds=section.getBoundingClientRect();
      return {delta:bounds.bottom-innerHeight,align:getComputedStyle(section).scrollSnapAlign,stop:getComputedStyle(section).scrollSnapStop,height:bounds.height};
    });
    assert.equal(setup.align,'start');assert.equal(setup.stop,'always');
    assert.ok(setup.delta>0,'The thank-you snap follows the last Components stop');
    await page.mouse.wheel(0,setup.delta+24);
    await page.waitForFunction(()=>Math.abs(document.querySelector('#thank-you').getBoundingClientRect().bottom-innerHeight)<2);
    const bounds=await page.locator('#thank-you').boundingBox();
    assert.ok(Math.abs(bounds.y)<=2,'Thank-you must land at the top, with no Components content above it');
    assert.ok(Math.abs(bounds.height-height)<=2,'Thank-you occupies its own screen at the snap stop');
    const previousBottom=await page.locator('#components').evaluate(section=>section.getBoundingClientRect().bottom);
    assert.ok(previousBottom<=2,'The previous section must not remain visible above the closing section');
    await page.mouse.wheel(0,-height);
    await page.waitForFunction(()=>document.querySelector('#thank-you').getBoundingClientRect().bottom>innerHeight+40);
    await page.waitForTimeout(300);
    const delta=await page.locator('#thank-you').evaluate(section=>section.getBoundingClientRect().bottom-innerHeight);
    await page.mouse.wheel(0,delta+24);
    await page.waitForFunction(()=>Math.abs(document.querySelector('#thank-you').getBoundingClientRect().bottom-innerHeight)<2);
    console.log(`PASS ${width}×${height}: top-aligned native forward/reverse snapping, no Components visible above thank-you`);
    await page.close();
  }
}finally{await browser.close();}
