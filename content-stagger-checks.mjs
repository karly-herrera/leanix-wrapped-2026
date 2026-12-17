import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const results = [];
try {
  for (const width of [1440,390]) {
    const page = await browser.newPage({viewport:{width,height:900}});
    const errors = [];
    page.on('pageerror',error => errors.push(error.stack));
    await page.goto('http://127.0.0.1:4174/');
    await page.waitForTimeout(2500);
    await page.locator('#foundation').evaluate(el => el.scrollIntoView({behavior:'instant',block:'start'}));
    await page.waitForFunction(() => document.querySelector('#foundation h2').getAnimations().length && document.querySelector('#foundation .foundation-card:not([hidden]) strong').getAnimations().length);
    const intro = await page.locator('#foundation').evaluate(el => {
      const card = el.querySelector('.foundation-card:not([hidden])');
      const timing = node => node.getAnimations().find(a => a.effect.getTiming().fill === 'backwards')?.effect.getTiming();
      return {heading:timing(el.querySelector('h2')),copy:timing(el.querySelector('.copy')),number:timing(card.querySelector('strong')),label:timing(card.querySelector('p'))};
    });
    assert.ok(intro.heading.delay < intro.copy.delay && intro.copy.delay < intro.number.delay && intro.number.delay < intro.label.delay,JSON.stringify({width,intro}));
    assert.ok(intro.heading.duration >= 800 && intro.number.duration >= 900);
    await page.waitForTimeout(1500);
    const step = await page.locator('#foundation').evaluate(el => el.querySelector('.scroll-stage').offsetHeight);
    await page.mouse.move(width/2,450);
    await page.mouse.wheel(0,step);
    await page.waitForFunction(() => document.querySelector('#foundation').dataset.scrollCard === '1' && document.querySelector('#foundation .foundation-card:not([hidden]) strong').getAnimations().length);
    const card = await page.locator('#foundation .foundation-card:visible').evaluate(el => ({
      number:el.querySelector('strong').getAnimations()[0]?.effect.getTiming(),label:el.querySelector('p').getAnimations()[0]?.effect.getTiming()
    }));
    assert.ok(card.number.delay < card.label.delay,JSON.stringify({width,card}));
    await page.waitForTimeout(1400);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.mouse.wheel(0,step);
    await page.waitForTimeout(1000);
    assert.equal(await page.locator('#foundation .foundation-card:visible').evaluate(el => el.querySelector('strong').getAnimations().filter(a=>a.playState==='running').length),0);
    assert.deepEqual(errors,[]);
    results.push({width,intro,card,reducedMotion:'PASS'});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-content-stagger.json',import.meta.url),JSON.stringify(results,null,2));
  console.log('PASS: desktop/mobile title → copy → number → label choreography, staggered scroll-card changes and reduced motion.');
} finally { await browser.close(); }
