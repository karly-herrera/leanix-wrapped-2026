import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const results = [];
try {
  for (const width of [1440,390]) {
    for (const motion of ['no-preference','reduce']) {
      const page = await browser.newPage({viewport:{width,height:900},reducedMotion:motion});
      const errors = [];
      page.on('pageerror',error=>errors.push(error.stack));
      await page.goto('http://127.0.0.1:4174/');
      await page.waitForSelector('#access.scroll-cards');
      await page.locator('#access').evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
      await page.waitForTimeout(1300);
      assert.deepEqual(await page.locator('#access .access-stat strong').allTextContents(),['196','124']);
      assert.equal(await page.locator('#access .access-stat:visible strong').textContent(),'196');
      const step = await page.locator('#access .scroll-stage').evaluate(el=>el.offsetHeight);
      await page.mouse.move(width/2,450);
      await page.mouse.wheel(0,step);
      await page.waitForTimeout(1400);
      assert.equal(await page.locator('#access .access-stat:visible strong').textContent(),'124');
      assert.equal(await page.locator('#access .access-stat:visible p').innerText(),'Accessibility\ntickets delivered');
      assert.equal(await page.locator('[data-access-position]').textContent(),'02 / 02');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false);
      if (motion === 'reduce') await page.screenshot({path:`screenshots/access-second-item-${width}.png`});
      await page.mouse.wheel(0,-step);
      await page.waitForTimeout(1000);
      assert.equal(await page.locator('#access .access-stat:visible strong').textContent(),'196');
      await page.locator('[data-access-next]').click();
      assert.equal(await page.locator('#access .access-stat:visible strong').textContent(),'124');
      await page.keyboard.press('Home');
      assert.equal(await page.locator('[data-access-position]').textContent(),'01 / 02');
      await page.keyboard.press('End');
      assert.equal(await page.locator('[data-access-position]').textContent(),'02 / 02');
      if (motion === 'reduce') assert.equal(await page.locator('#access .access-stat:visible strong').evaluate(el=>el.getAnimations().filter(a=>a.playState==='running').length),0);
      assert.deepEqual(errors,[]);
      results.push({width,motion,scroll:'PASS',reverse:'PASS',arrowsAndKeyboard:'PASS'});
      await page.close();
    }
    const page = await browser.newPage({viewport:{width,height:900},javaScriptEnabled:false});
    await page.goto('http://127.0.0.1:4174/');
    assert.equal(await page.locator('#access .access-stat:visible').count(),2);
    await page.emulateMedia({media:'print'});
    assert.equal(await page.locator('#access .access-stat:visible').count(),2);
    results.push({width,noJavaScriptAndPrint:'PASS'});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-access-second-item.json',import.meta.url),JSON.stringify(results,null,2));
  console.log('PASS: 6 desktop/mobile, motion and fallback cases; 124 accessibility tickets is the second scrollable item.');
} finally { await browser.close(); }
