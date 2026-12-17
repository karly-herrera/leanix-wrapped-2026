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
    await page.waitForSelector('#people.scroll-cards');
    await page.waitForTimeout(2200);
    await page.locator('#people').evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
    await page.waitForFunction(()=>document.querySelector('#people h2').getAnimations().length && document.querySelector('#people .contributor-browser').getAnimations().length);
    const intro = await page.locator('#people').evaluate(el=>{
      const timing = node=>node.getAnimations()[0]?.effect.getTiming();
      return {headline:timing(el.querySelector('h2')),subline:timing(el.querySelector('.copy')),cards:timing(el.querySelector('.contributor-browser'))};
    });
    assert.equal(intro.headline.delay,0);
    assert.equal(intro.subline.delay,180);
    assert.equal(intro.cards.delay,380);
    assert.ok(intro.cards.duration >= 900);
    await page.waitForTimeout(1500);
    const step = await page.locator('#people .scroll-stage').evaluate(el=>el.offsetHeight);
    await page.mouse.move(width/2,450);
    await page.mouse.wheel(0,step);
    await page.waitForFunction(()=>document.querySelector('#people').dataset.scrollCard === '1' && document.querySelector('#people .contributor:not([hidden])').getAnimations().length);
    const next = await page.locator('#people .contributor:visible').evaluate(el=>({name:el.querySelector('h3').textContent,timing:el.getAnimations()[0]?.effect.getTiming()}));
    assert.equal(next.timing.delay,80);
    assert.ok(next.timing.duration >= 900,'The full next card must animate while scrolling');
    assert.equal(await page.locator('#people h2').evaluate(el=>el.getAnimations().filter(a=>a.playState==='running').length),0,'Do not replay the chapter headline for each card');
    await page.waitForTimeout(1400);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.mouse.wheel(0,step);
    await page.waitForTimeout(1000);
    assert.equal(await page.locator('#people .contributor:visible').evaluate(el=>el.getAnimations().filter(a=>a.playState==='running').length),0);
    assert.deepEqual(errors,[]);
    results.push({width,intro,next,reducedMotion:'PASS'});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-people-stagger.json',import.meta.url),JSON.stringify(results,null,2));
  console.log('PASS: desktop/mobile headline → subline → full cards, retained scroll-card entrances and reduced motion.');
} finally { await browser.close(); }
