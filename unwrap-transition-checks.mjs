import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium} = createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  for (const [width,motion] of [[1440,'no-preference'],[920,'no-preference'],[390,'no-preference'],[390,'reduce']]) {
    const page = await browser.newPage({viewport:{width,height:900},reducedMotion:motion});
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.evaluate(() => {
      window.unwrapFrames = [];
      const start = performance.now();
      const sample = now => {
        const texts = [...document.querySelectorAll('.hero h1,#foundation h2,#foundation .foundation-card:not([hidden]) strong')].map(node => {
          const r = node.getBoundingClientRect();
          let opacity = 1;
          for (let parent = node; parent; parent = parent.parentElement) opacity *= Number(getComputedStyle(parent).opacity);
          return {text:node.textContent,visible:r.bottom > 0 && r.top < innerHeight && opacity > .15,opacity,top:r.top};
        });
        window.unwrapFrames.push({time:now-start,y:scrollY,ambient:getComputedStyle(document.documentElement).getPropertyValue('--ambient-strength'),texts});
        if (now-start < 1800) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    await page.locator('.start-link').click();
    await page.waitForFunction(() => window.unwrapFrames.at(-1)?.time >= 1800);
    const frames = await page.evaluate(() => window.unwrapFrames);
    writeFileSync(`screenshots/unwrap-transition-${width}-${motion}.json`,JSON.stringify(frames,null,2));
    const blank = frames.filter(frame => frame.y > 100 && !frame.texts.some(text => text.visible));
    assert.equal(blank.length,0,'Unwrap transition must not hide all on-screen content');
    const target = await page.locator('#foundation').evaluate(node => node.getBoundingClientRect().top + scrollY);
    assert.ok(Math.abs(frames.at(-1).y-target)<2,'Unwrap stops at the first foundation slide');
    assert.ok(frames.every((frame,index) => index === 0 || frame.y >= frames[index-1].y-2),'One forward scroll, with no snapping back');
    if (motion === 'no-preference') assert.ok(frames.some(frame => frame.y > 0 && frame.y < target-2),'Unwrap scrolls smoothly instead of jumping');
    assert.ok(frames.every(frame => Number(frame.ambient) > 0),'Continuous backdrop remains present');
    console.log(`PASS unwrap transition: ${width}px ${motion}, no blank frames or extra scroll`);
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {await browser.close();}
