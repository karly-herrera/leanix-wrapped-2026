import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  for(const width of [1440,1024,390]) {
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(new URL('./index.html',import.meta.url).href);
    assert.equal(await page.locator('#foundation .foundation-card').count(),4);
    assert.equal(await page.locator('#foundation .ui5-page-dot').count(),4);
    await page.locator('#foundation .ui5-page-dot').last().click();
    await page.waitForFunction(()=>document.querySelector('#foundation').dataset.scrollCard==='3');
    assert.equal(await page.locator('#foundation-card-4 strong').textContent(),'38');
    assert.equal(await page.locator('#foundation-card-4 p').textContent(),'LX component groups deprecated');
    assert.equal(await page.locator('#foundation-card-4 strong').evaluate(node=>getComputedStyle(node).color),'rgb(101, 193, 255)');
    assert.equal(await page.locator('[data-foundation-position]').textContent(),'04 / 04');
    assert.equal(await page.locator('#foundation .ui5-page-dot').last().getAttribute('aria-current'),'true');
    assert.equal(await page.locator('#foundation .foundation-card:visible').count(),1);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert.deepEqual(errors,[]);
    if(width===1440)await page.screenshot({path:'screenshots/foundation-deprecated-components.png'});
    console.log(`PASS ${width}px: fourth Foundation slide, verified 38 count, synchronized dots/status, no overflow`);
    await page.close();
  }
}finally{await browser.close();}
