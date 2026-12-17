import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const output = fileURLToPath(new URL('./screenshots/',import.meta.url));
const results = [];
try {
  for (const [width,height,motion] of [[1024,768,'no-preference'],[1440,900,'no-preference'],[2560,1440,'no-preference'],[1440,900,'reduce']]) {
    const context = await browser.newContext({viewport:{width,height},reducedMotion:motion});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    try {
      await page.goto('http://127.0.0.1:4174/',{waitUntil:'load'});
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.scrollTo({top:document.querySelector('#foundation').offsetTop,behavior:'instant'}));
      if (motion !== 'reduce') await page.waitForSelector('#foundation .metric-digit');
      const entrance = await page.evaluate(() => {
        const metric = document.querySelector('#foundation strong');
        const heading = document.querySelector('#foundation h2');
        return {
          text:metric.textContent,
          heading:heading.textContent,
          headingName:heading.getAttribute('aria-label'),
          masks:heading.querySelectorAll('.motion-word').length,
          digits:metric.querySelectorAll('.metric-digit').length,
          frames:metric.getAnimations({subtree:true}).map(animation => ({delay:animation.effect.getTiming().delay,duration:animation.effect.getTiming().duration,from:animation.effect.getKeyframes()[0].transform})),
          overflow:document.documentElement.scrollWidth>innerWidth
        };
      });
      assert.equal(entrance.text,'35.7%');
      assert.equal(entrance.heading,'A new foundation');
      assert.equal(entrance.overflow,false);
      assert.equal(await page.getByRole('heading',{name:'A new foundation',exact:true}).count(),1);
      if (motion === 'reduce') {
        assert.equal(entrance.digits,0);
        assert.equal(entrance.masks,0);
      } else {
        assert.equal(entrance.digits,5);
        assert.equal(entrance.masks,3);
        assert.ok(entrance.frames.every(frame => frame.duration===800 && frame.from.includes('scale(0.6)')));
        assert.ok(entrance.frames[2].delay<entrance.frames[1].delay && entrance.frames[1].delay<entrance.frames[0].delay,'Digits reveal center-out');
        await page.waitForFunction(() => !document.querySelector('#foundation .metric-motion'),{timeout:2500});
        await page.waitForTimeout(600);
        const settled = await page.evaluate(() => ({opacity:getComputedStyle(document.querySelector('#foundation .metric-value')).opacity,transforms:[...document.querySelectorAll('#foundation h2 .motion-text')].map(node=>getComputedStyle(node).transform)}));
        assert.equal(settled.opacity,'1');
        assert.ok(settled.transforms.every(value=>value==='none'));
        const quiet = await page.evaluate(() => {
          const metric=document.querySelector('#foundation strong');
          window.WrappedMotion.revealMetric(metric,0,true);
          return {layers:metric.querySelectorAll('.metric-motion').length,frames:metric.getAnimations({subtree:true}).map(animation=>({duration:animation.effect.getTiming().duration,from:animation.effect.getKeyframes()[0].transform}))};
        });
        assert.equal(quiet.layers,0,'Subsequent numbers should not fan out into separate digits');
        assert.equal(quiet.frames.length,1);
        assert.equal(quiet.frames[0].duration,260);
        assert.equal(quiet.frames[0].from,'translateY(6px)');
        await page.waitForTimeout(300);
        await page.screenshot({path:output+'reference-motion-settled-'+width+'.jpg',type:'jpeg',quality:85});
        const cancelled = await page.evaluate(() => {
          const metric=document.querySelector('#foundation strong');
          for(let index=0;index<8;index++) window.WrappedMotion.revealMetric(metric);
          document.querySelector('[data-pause]').click();
          return {layers:document.querySelectorAll('.metric-motion').length,text:metric.textContent,opacity:getComputedStyle(metric.querySelector('.metric-value')).opacity};
        });
        assert.equal(cancelled.layers,0);
        assert.equal(cancelled.text,'35.7%');
        assert.equal(cancelled.opacity,'1');
      }
      assert.deepEqual(errors,[]);
      results.push({width,height,motion,entrance,passed:true});
    } finally {await context.close();}
  }
} finally {
  await browser.close();
  writeFileSync(output+'qa-reference-motion.json',JSON.stringify(results,null,2));
}
console.log('PASS: masked text, center-out 60%-to-100% metrics, original accessible strings, settled kerning, rapid replay cancellation, Pause, reduced motion and desktop overflow checks.');
