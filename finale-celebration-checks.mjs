import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});

try {
  for (const width of [1440,390]) {
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'no-preference'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator('.finale-confetti').count(),0);
    await page.locator('#thanks-title').evaluate(heading=>heading.scrollIntoView({behavior:'instant',block:'center'}));
    await page.waitForFunction(()=>document.querySelectorAll('.finale-confetti').length===36);
    assert.equal(await page.locator('.finale-box').count(),0,'Footer box is removed');
    assert.equal(await page.locator('.hero-emblem').count(),1,'Header box remains unchanged');
    const before=await page.locator('.finale-main').boundingBox();
    await page.waitForTimeout(650);
    const after=await page.locator('.finale-main').boundingBox();
    assert.deepEqual(after,before,'The closing copy no longer unfolds from a box');
    assert.equal(await page.locator('.finale-main').evaluate(node=>getComputedStyle(node).opacity),'1');
    assert.equal(await page.locator('.finale-celebration').getAttribute('aria-hidden'),'true');
    assert.equal(await page.locator('.finale-celebration').evaluate(node=>getComputedStyle(node).pointerEvents),'none');
    await page.screenshot({path:`screenshots/finale-celebration-${width}.png`});
    await page.waitForFunction(()=>document.querySelectorAll('.finale-confetti').length===0);
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.finale-confetti').count(),0,'Burst must not loop while reading');
    await page.locator('#top').evaluate(hero=>hero.scrollIntoView({behavior:'instant'}));
    await page.waitForTimeout(100);
    await page.locator('#thanks-title').evaluate(heading=>heading.scrollIntoView({behavior:'instant',block:'center'}));
    await page.waitForFunction(()=>document.querySelectorAll('.finale-confetti').length===36);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.querySelector('.finale-celebration').classList.contains('is-static'));
    assert.equal(await page.locator('.finale-confetti').count(),8);
    assert.equal(await page.locator('.finale-celebration').evaluate(node=>node.getAnimations({subtree:true}).length),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}px: footer box removed, header box retained, finite confetti, re-entry, live reduced motion`);
    await page.close();
  }

  const reduced=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  await reduced.goto(new URL('./index.html',import.meta.url).href);
  await reduced.locator('#thanks-title').evaluate(heading=>heading.scrollIntoView({behavior:'instant',block:'center'}));
  await reduced.waitForFunction(()=>document.querySelectorAll('.finale-confetti').length===8);
  assert.equal(await reduced.locator('.finale-celebration').evaluate(node=>node.getAnimations({subtree:true}).length),0);
  assert.equal(await reduced.locator('.finale-main').evaluate(node=>getComputedStyle(node).opacity),'1');
  assert.equal(await reduced.locator('.finale-box').count(),0);
  await reduced.emulateMedia({media:'print'});
  assert.equal(await reduced.locator('.finale-celebration:visible').count(),0);
  await reduced.close();
  const noJS=await browser.newPage({viewport:{width:390,height:900},javaScriptEnabled:false});
  await noJS.goto(new URL('./index.html',import.meta.url).href);
  assert.equal(await noJS.locator('.finale-celebration').count(),0);
  assert.ok((await noJS.locator('#thanks-title').textContent()).includes('thank-you.'));
  await noJS.close();
  console.log('PASS reduced motion, print and no-JavaScript access');
} finally {await browser.close();}
