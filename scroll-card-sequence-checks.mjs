import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ channel:'chrome',headless:true });
const definitions = [
  ['foundation','.foundation-card'],['together','.team-stat'],['people','.contributor'],['access','.access-stat'],['releases','.release-item']
];
const results = [];
try {
  for (const [width,height,motion] of [[1440,900,'no-preference'],[1440,900,'reduce'],[920,600,'no-preference'],[390,844,'no-preference'],[390,844,'reduce']]) {
    const page = await browser.newPage({viewport:{width,height},reducedMotion:motion});
    const errors = [];
    page.on('pageerror',error => errors.push(error.stack));
    await page.goto('http://127.0.0.1:4174/');
    await page.waitForTimeout(3000);
    const sequences = [];
    for (const [id,selector] of definitions) {
      const scene = page.locator(`#${id}`);
      await scene.evaluate(el => el.scrollIntoView({behavior:'instant',block:'start'}));
      await page.waitForTimeout(750);
      const count = await scene.locator(selector).count();
      assert.equal(await scene.locator('.card-scroll-stop').count(),count - 1);
      assert.equal(await scene.getAttribute('data-scroll-card'),'0');
      const step = await scene.evaluate(el => parseFloat(el.style.getPropertyValue('--scroll-scene-height')) / (el.querySelectorAll('.card-scroll-stop').length + 1));
      const seen = [];
      for (let index = 0; index < count; index++) {
        if (index) {
          await page.mouse.move(width / 2,height / 2);
          await page.mouse.wheel(0,step);
          await page.waitForTimeout(1000);
        }
        const state = await scene.evaluate(el => ({y:scrollY,top:el.getBoundingClientRect().top,height:el.offsetHeight,stops:[...el.querySelectorAll('.card-scroll-stop')].map(stop=>stop.getBoundingClientRect().top)}));
        assert.equal(await scene.getAttribute('data-scroll-card'),String(index), `${id} ${width}px: scroll should select card ${index + 1}: ${JSON.stringify(state)}`);
        assert.equal(await scene.locator(`${selector}:visible`).count(),1);
        const visible = await scene.locator(`${selector}:visible`).innerText();
        seen.push(visible.trim().replace(/\s+/g,' '));
        assert.equal(await scene.locator('.scroll-stage').evaluate(el => getComputedStyle(el).position),'sticky');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false);
      }
      if (width === 1440 && motion === 'reduce') await page.screenshot({path:`screenshots/scroll-cards-${id}.png`});
      await page.mouse.wheel(0,-step);
      await page.waitForTimeout(1000);
      assert.equal(await scene.getAttribute('data-scroll-card'),String(count - 2),'Reverse scroll must select the previous card');
      sequences.push({id,count,step,seen,reverse:'PASS'});
    }
    assert.deepEqual(errors,[]);
    results.push({width,height,motion,sequences});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-scroll-card-sequences.json',import.meta.url),JSON.stringify(results,null,2));
  console.log(`PASS: ${results.length} responsive/motion cases, every real card reached with forward/reverse native wheel input.`);
} finally { await browser.close(); }
