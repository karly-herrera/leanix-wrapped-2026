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
      const mode = motion === 'reduce' ? 'reduced' : 'normal';
      const page = await browser.newPage({ viewport:{width,height}, reducedMotion:motion });
      const errors = []; page.on('pageerror',error => errors.push(error.message));
      await page.goto('http://127.0.0.1:4174/');
      const evaluateFile = file => page.evaluate(`(${readFileSync(new URL(file, import.meta.url),'utf8')})()`);
      const checks = { foundation:await evaluateFile('foundation-card-checks.js'), releases:await evaluateFile('release-card-checks.js') };
      assert.ok(checks.foundation.passed, JSON.stringify(checks.foundation));
      assert.ok(checks.releases.passed, JSON.stringify(checks.releases));
      checks.fronts = {};
      for (const [kind,count,selector] of [['foundation',3,'.foundation-card'],['release',5,'.release-item']]) {
        checks.fronts[kind] = [];
        for (let index = 0; index < count; index++) {
          {
            await page.locator(`[data-${kind}-next]`).focus();
            await page.keyboard.press('Home');
            for (let step = 0; step < index; step++) await page.locator(`[data-${kind}-next]`).click();
          }
          await page.waitForFunction(kind => document.querySelector(`.${kind}-browser`).getAnimations({subtree:true}).every(a => a.playState !== 'running'),kind);
          await page.evaluate(kind => { document.activeElement.blur(); document.querySelector(`.${kind}-browser`).scrollIntoView({behavior:'instant',block:'center'}); },kind);
          const front = await page.evaluate(({kind,selector}) => {
            const card = document.querySelector(`${selector}:not([hidden])`);
            const rect = el => { const r = el.getBoundingClientRect(); return { x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height }; };
            const c = rect(card), dock = rect(document.querySelector('.story-dock'));
            const overlap = (a,b) => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
            const nodes = [card.querySelector('strong'),card.querySelector('p')];
            const texts = nodes.map(el => { const r = rect(el),s = getComputedStyle(el); return { text:el.innerText,plate:s.backgroundColor,color:s.color,size:parseFloat(s.fontSize),clipped:el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,outside:r.x < c.x || r.right > c.right || r.y < c.y || r.bottom > c.bottom,obscured:overlap(r,dock),rect:r }; });
            return { card:c,texts,cardObscuredByDock:overlap(c,dock),textOverlap:overlap(rect(nodes[0]),rect(nodes[1])),stageOpacity:getComputedStyle(card.parentElement).opacity,art:!!card.querySelector(kind === 'foundation' ? '.foundation-rays use' : '.release-flow use') };
          },{kind,selector});
          assert.ok(front.art && !front.textOverlap && front.stageOpacity === '1',JSON.stringify(front));
          assert.ok(front.texts.every(text => !text.clipped && !text.outside && !text.obscured),JSON.stringify(front));
          assert.ok(front.card.y >= 0 && front.card.bottom <= height + 1,JSON.stringify(front.card));
          assert.equal(front.cardObscuredByDock,false,'The entire card must clear the desktop chapter dock');
          assert.ok(front.texts.every(text => text.plate === 'rgba(0, 0, 0, 0)'), 'Stat text must sit directly on the dark canvas');
          checks.fronts[kind].push(front);
          await page.screenshot({path:`screenshots/fluid-${kind}-${width}-${mode}-${index + 1}.png`});
        }
        const total = count === 3 ? '03' : '05';
        const first = page.locator(`[data-${kind}-previous]`), position = () => page.locator(`[data-${kind}-position]`).textContent();
        await first.click(); await first.focus();
        await page.keyboard.press('End'); assert.equal(await position(),`${total} / ${total}`);
        await page.keyboard.press('ArrowRight'); assert.equal(await position(),`01 / ${total}`);
        await page.keyboard.press('ArrowLeft'); assert.equal(await position(),`${total} / ${total}`);
        await page.keyboard.press('Home'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); assert.equal(await position(),`02 / ${total}`);
        await page.locator(`[data-${kind}-previous]`).focus(); await page.keyboard.press('Enter'); assert.equal(await position(),`01 / ${total}`);
        await page.locator(`[data-${kind}-next]`).focus(); await page.keyboard.press('Space'); assert.equal(await position(),`02 / ${total}`);
        assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle),'solid');
        await page.keyboard.press('Tab'); assert.ok(await page.evaluate(kind => !document.activeElement.closest(`.${kind}-browser`),kind));
        checks[`${kind}Keyboard`] = 'Tab/Enter/Space, arrows, Home/End, wraparound, both steps, focus and exit passed';
      }
      checks.pause = await page.evaluate(() => {
        const count = kind => document.querySelector(`.${kind}-browser`).getAnimations({subtree:true}).filter(a => a.playState === 'running').length;
        const flow = () => [...document.querySelectorAll('#fluid-cover .flow-drift,#fluid-cover .flow-thread')].map(el => getComputedStyle(el).animationPlayState);
        document.querySelector('[data-foundation-next]').click(); document.querySelector('[data-release-next]').click();
        const before = [count('foundation'),count('release')];
        document.querySelector('[data-pause]').click(); const paused = [count('foundation'),count('release')], pausedFlow = flow();
        document.querySelector('[data-foundation-next]').click(); document.querySelector('[data-release-next]').click(); const browsing = [count('foundation'),count('release')];
        document.querySelector('[data-pause]').click();
        return { before,paused,pausedFlow,browsing,resumedFlow:flow() };
      });
      assert.deepEqual(checks.pause.paused,[0,0]); assert.deepEqual(checks.pause.browsing,[0,0]);
      assert.deepEqual(checks.pause.before,motion === 'reduce' ? [0,0] : [1,1]);
      if (motion === 'no-preference') assert.deepEqual(checks.pause.pausedFlow,['paused','paused']);
      if (motion === 'no-preference') {
        await page.evaluate(() => { document.querySelector('[data-foundation-next]').click();document.querySelector('[data-release-next]').click(); });
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        assert.equal(await page.evaluate(() => document.querySelector('.foundation-browser').getAnimations({subtree:true}).length + document.querySelector('.release-browser').getAnimations({subtree:true}).length),0);
        assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.flow-drift')).animationName),'none');
        await page.emulateMedia({reducedMotion:motion});
        if (width === 1440) {
          for (let index = 0; index < 5; index++) {
            await page.evaluate(index => { const next = document.querySelector('[data-release-next]');next.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}));for (let step = 0; step < index; step++) next.click();document.querySelector('.release-browser').scrollIntoView({behavior:'instant',block:'center'}); },index);
            assert.ok(await page.evaluate(() => document.querySelector('.release-grid').getAnimations().every(a => a.effect.getKeyframes().every(frame => frame.opacity === undefined))),'Carousel must not fade text over moving artwork');
            await page.waitForFunction(() => document.querySelector('.release-browser').getAnimations({subtree:true}).every(a => a.playState !== 'running'));
            for (const time of [0,7000]) {
              await page.evaluate(time => document.querySelector('#fluid-cover').getAnimations({subtree:true}).forEach(a => { a.pause();a.currentTime = time; }),time);
              await page.locator(`#release-card-${index + 1}`).screenshot({path:`screenshots/fluid-release-${index + 1}-phase-${time}.png`});
            }
            assert.notDeepEqual(readFileSync(`screenshots/fluid-release-${index + 1}-phase-0.png`),readFileSync(`screenshots/fluid-release-${index + 1}-phase-7000.png`),'Fluid artwork must actually change between motion phases');
          }
          await page.evaluate(() => document.querySelector('#fluid-cover').getAnimations({subtree:true}).forEach(a => a.play()));
        }
      } else assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.flow-drift')).animationName),'none');
      checks.layout = await evaluateFile('browser-checks.js');
      assert.deepEqual(checks.layout.metricFailures,[]); assert.deepEqual(checks.layout.contrastFailures,[]); assert.equal(checks.layout.overflow,false);
      if (width === 1440) { checks.entrances = await evaluateFile('entrance-checks.js');assert.ok(checks.entrances.passed,JSON.stringify(checks.entrances)); }
      assert.deepEqual(errors,[]); results.push({width,height,motion,errors,checks}); await page.close();
    }
  }
  const fallback = await browser.newPage({viewport:{width:1440,height:1000},javaScriptEnabled:false,reducedMotion:'reduce'});
  await fallback.goto('http://127.0.0.1:4174/#foundation');
  const noJs = await fallback.evaluate(() => ({foundation:[...document.querySelectorAll('.foundation-card')].filter(el => getComputedStyle(el).display !== 'none').length,releases:[...document.querySelectorAll('.release-item')].filter(el => getComputedStyle(el).display !== 'none').length,controls:getComputedStyle(document.querySelector('.foundation-controls')).display,overflow:document.documentElement.scrollWidth > innerWidth}));
  assert.deepEqual(noJs,{foundation:3,releases:5,controls:'none',overflow:false});
  await fallback.locator('#foundation').screenshot({path:'screenshots/fluid-foundation-no-js.png'}); await fallback.close();
  results.push({noJs}); writeFileSync('screenshots/qa-fluid-foundation.json',JSON.stringify(results,null,2));
  console.log('PASS: fluid release art and foundation cards, all desktop fronts, keyboard, transparent type/bounds, exact metrics, pauses, live reduced motion, real animated artwork and no-JS fallback.');
} finally { await browser.close(); }
