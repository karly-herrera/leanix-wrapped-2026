import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  for(const width of [2560,1440,920,390,320]) {
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator('link[href="section-typography.css"]').count(),0);
    const gap=await page.locator('#components').evaluate(section=>section.querySelector('.component-ranking').getBoundingClientRect().top-section.querySelector('.chapter-heading .copy').getBoundingClientRect().bottom);
    assert.ok(gap>=55);
    console.log(`PASS ${width}px: headline size overrides removed, ${Math.round(gap)}px Components subline gap retained`);
    await page.close();
  }
}finally{await browser.close();}
