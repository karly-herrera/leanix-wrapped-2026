import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ channel:'chrome', headless:true });
const results = [];
try {
  for (const [width,height] of [[1440,1000],[1280,900],[1024,768],[920,800]]) {
    for (const motion of ['no-preference','reduce']) {
      const page = await browser.newPage({viewport:{width,height},reducedMotion:motion});
      const errors = []; page.on('pageerror',error => errors.push(error.message));
      await page.goto('http://127.0.0.1:4174/');
      const run = file => page.evaluate(`(${readFileSync(new URL(file,import.meta.url),'utf8')})()`);
      const checks = { foundation:await run('foundation-card-checks.js'), contributors:await run('contributor-card-checks.js'), releases:await run('release-card-checks.js') };
      for (const check of Object.values(checks)) assert.ok(check.passed,JSON.stringify(check));
      // The legacy chapter suite waits only two frames; run it with instant reduced-motion navigation.
      await page.emulateMedia({reducedMotion:'reduce'});
      checks.interaction = await run('interaction-checks.js');
      assert.ok(checks.interaction.passed,JSON.stringify(checks.interaction));
      await page.emulateMedia({reducedMotion:motion});
      if (motion === 'no-preference') { checks.motion = await run('motion-checks.js');assert.ok(checks.motion.passed,JSON.stringify(checks.motion)); }
      checks.foundationMotion = await page.evaluate(async () => {
        const groups = [...document.querySelectorAll('#foundation-rays .foundation-current,#foundation-rays .foundation-undertow')];
        const state = () => groups.map(el => ({name:getComputedStyle(el).animationName,state:getComputedStyle(el).animationPlayState}));
        const normal = state();
        document.querySelector('[data-pause]').click(); const paused = state();
        document.querySelector('[data-foundation-next]').click();
        const pausedBrowsing = document.querySelector('.foundation-browser').getAnimations({subtree:true}).filter(a => a.playState === 'running').length;
        document.querySelector('[data-pause]').click();
        return {normal,paused,pausedBrowsing,resumed:state()};
      });
      const m = checks.foundationMotion;
      assert.equal(m.pausedBrowsing,0);
      assert.ok(m.paused.every(g => motion === 'reduce' ? g.name === 'none' : g.state === 'paused'),JSON.stringify({width,motion,m}));
      assert.ok(m.normal.every(g => g.state === 'running'));
      if (motion === 'reduce') assert.ok(m.normal.every(g => g.name === 'none'));
      if (motion === 'no-preference') {
        assert.deepEqual(m.normal.map(g => g.name),['foundation-current','foundation-undertow']);
        await page.emulateMedia({reducedMotion:'reduce'});
        assert.ok(await page.evaluate(() => [...document.querySelectorAll('#foundation-rays g[class]')].every(el => getComputedStyle(el).animationName === 'none')));
        await page.emulateMedia({reducedMotion:motion});
      }
      for (let index = 0; index < 3; index++) {
        await page.locator('[data-foundation-next]').focus();
        await page.keyboard.press('Home');
        for (let step = 0; step < index; step++) await page.locator('[data-foundation-next]').click();
        await page.waitForFunction(() => document.querySelector('.foundation-browser').getAnimations({subtree:true}).every(a => a.playState !== 'running'));
        await page.evaluate(() => { document.activeElement.blur();document.querySelector('.foundation-browser').scrollIntoView({behavior:'instant',block:'center'}); });
        // Small element captures, rather than full-page images, keep visual evidence manageable.
        await page.locator(`#foundation-card-${index + 1}`).screenshot({path:`screenshots/foundation-soft-${width}-${motion}-${index + 1}.png`});
        if (width === 1440 && motion === 'no-preference') {
          for (const time of [0,11000]) {
            await page.evaluate(time => document.querySelector('#foundation-rays').getAnimations({subtree:true}).forEach(a => { a.pause();a.currentTime = time; }),time);
            await page.locator(`#foundation-card-${index + 1}`).screenshot({path:`screenshots/foundation-soft-${index + 1}-phase-${time}.png`});
          }
          assert.notDeepEqual(readFileSync(`screenshots/foundation-soft-${index + 1}-phase-0.png`),readFileSync(`screenshots/foundation-soft-${index + 1}-phase-11000.png`));
          await page.evaluate(() => document.querySelector('#foundation-rays').getAnimations({subtree:true}).forEach(a => a.play()));
        }
      }
      assert.deepEqual(errors,[]); results.push({width,height,motion,errors,checks}); await page.close();
    }
  }
  writeFileSync('screenshots/qa-foundation-soft.json',JSON.stringify(results,null,2));
  console.log('PASS: all three soft-flow foundation cards at four desktop sizes in normal/reduced motion; contributor/release regressions, chapter interaction, motion, Pause, live reduced motion and real artwork phase changes.');
} finally { await browser.close(); }
