import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  for (const width of [1440,390,320]) {
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator('.ui5-carousel-pagination button:not(.ui5-page-dot)').count(),0);
    for (const [id,count] of [['foundation',4],['together',3],['people',6],['access',2],['releases',5]]) {
      const dots=page.locator(`#${id} .ui5-page-dot`);
      assert.equal(await dots.count(),count);
      await dots.last().click();
      await page.waitForFunction(({id,index})=>document.getElementById(id).dataset.scrollCard===String(index),{id,index:count-1});
      assert.equal(await dots.last().getAttribute('aria-current'),'true');
      const size=await dots.last().evaluate(dot=>({target:getComputedStyle(dot).width,circle:getComputedStyle(dot,'::after').width}));
      assert.equal(size.target,'44px');
      assert.equal(size.circle,width>=1200?'18px':'16px');
      await dots.last().press('Home');
      await page.waitForFunction(id=>document.getElementById(id).dataset.scrollCard==='0',id);
      assert.equal(await dots.first().getAttribute('aria-current'),'true');
      await dots.first().press('ArrowRight');
      await page.waitForFunction(id=>document.getElementById(id).dataset.scrollCard==='1',id);
      assert.equal(await dots.nth(1).getAttribute('aria-current'),'true');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    }
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}px: five dot-only carousels, larger circles, click/keyboard navigation, no overflow`);
    if(width===1440)await page.locator('#releases .ui5-carousel-pagination').screenshot({path:'screenshots/carousel-larger-dots.png'});
    await page.close();
  }
} finally {await browser.close();}
