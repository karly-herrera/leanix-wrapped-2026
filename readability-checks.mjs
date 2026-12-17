import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
try {
  for (const [width, height] of [[1440, 900], [1280, 800], [1024, 768], [920, 800]]) {
    for (const motion of ['no-preference', 'reduce']) {
      const mode = motion === 'reduce' ? 'reduced' : 'normal';
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: motion });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto('http://127.0.0.1:4174/');
      const evaluateFile = file => page.evaluate(`(${readFileSync(new URL(file, import.meta.url), 'utf8')})()`);
      const checks = {};
      for (const kind of ['contributor', 'release']) {
        checks[kind] = await evaluateFile(`${kind}-card-checks.js`);
        assert.equal(checks[kind].passed, true, JSON.stringify(checks[kind].failures));
        await page.evaluate(kind => document.querySelector(`.${kind}-browser`).scrollIntoView({ behavior: 'instant', block: 'center' }), kind);
        checks[`${kind}Fronts`] = [];
        for (let index = 0; index < (kind === 'contributor' ? 3 : 5); index++) {
          {
            await page.locator(`[data-${kind}-next]`).focus();
            await page.keyboard.press('Home');
            for (let step = 0; step < index; step++) await page.locator(`[data-${kind}-next]`).click();
          }
          await page.waitForFunction(kind => document.querySelector(`.${kind}-browser`).getAnimations({ subtree: true }).every(a => a.playState !== 'running'), kind);
          await page.evaluate(kind => {
            document.activeElement.blur();
            document.querySelector(`.${kind}-browser`).scrollIntoView({ behavior: 'instant', block: 'center' });
          }, kind);
          const front = await page.evaluate(kind => {
            const card = document.querySelector(kind === 'contributor' ? '.contributor:not([hidden])' : '.release-item:not([hidden])');
            const rect = el => { const r = el.getBoundingClientRect(); return { x:r.x, y:r.y, right:r.right, bottom:r.bottom, width:r.width, height:r.height }; };
            const intersects = (a, b) => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
            const cardRect = rect(card), dock = rect(document.querySelector('.story-dock'));
            const title = card.querySelector(kind === 'contributor' ? 'h3' : 'strong'), label = card.querySelector('p');
            const text = [title, label].map(el => {
              const r = rect(el), s = getComputedStyle(el);
              return { text:el.textContent, size:parseFloat(s.fontSize), weight:s.fontWeight, plate:s.backgroundColor,
                clipped:el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
                outside:r.x < cardRect.x || r.right > cardRect.right || r.y < cardRect.y || r.bottom > cardRect.bottom,
                obscuredByDock:intersects(r, dock), rect:r };
            });
            const controls = [...document.querySelectorAll(`.${kind}-browser-controls button`)].map(el => {
              const s = getComputedStyle(el); return { text:el.textContent.trim(), size:parseFloat(s.fontSize), clipped:el.scrollWidth > el.clientWidth + 1 };
            });
            return { text, controls, overlap:intersects(rect(title), rect(label)), cardObscuredByDock:intersects(cardRect, dock), card:cardRect, dock };
          }, kind);
          assert.equal(front.overlap, false);
          assert.equal(front.cardObscuredByDock, false, `The complete card must clear the floating chapter dock: ${width} ${mode} ${kind} ${JSON.stringify(front)}`);
          for (const text of front.text) {
            assert.ok(!text.clipped && !text.outside && !text.obscuredByDock, JSON.stringify(text));
            assert.equal(text.plate, 'rgba(0, 0, 0, 0)', 'Contributor and stat type must sit directly on the artwork, without text backplates');
          }
          assert.ok(front.text[1].size >= (kind === 'contributor' ? 14 : 17));
          assert.ok(front.controls.every(control => control.size >= 15 && !control.clipped), JSON.stringify(front.controls));
          checks[`${kind}Fronts`].push(front);
          await page.screenshot({ path:`screenshots/readability-${kind}-${width}-${mode}-${index + 1}.png` });
        }
        if (motion === 'no-preference') {
          await page.evaluate(kind => {
            document.querySelector(`[data-${kind}-next]`).click();
            document.querySelector(`.${kind}-browser`).getAnimations({ subtree:true }).forEach(animation => { animation.pause(); animation.currentTime = 160; });
          }, kind);
          await page.screenshot({ path:`screenshots/readability-${kind}-${width}-mid-transition.png` });
          await page.evaluate(kind => document.querySelector(`.${kind}-browser`).getAnimations({ subtree:true }).forEach(animation => animation.finish()), kind);
        }
        const first = page.locator(`[data-${kind}-previous]`);
        const position = () => page.locator(`[data-${kind}-position]`).textContent();
        const total = kind === 'contributor' ? '03' : '05';
        await first.click();
        await first.focus();
        await page.keyboard.press('End');
        assert.equal(await position(), `${total} / ${total}`);
        await page.keyboard.press('ArrowRight');
        assert.equal(await position(), `01 / ${total}`);
        await page.keyboard.press('ArrowLeft');
        assert.equal(await position(), `${total} / ${total}`);
        await page.keyboard.press('Home');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        assert.equal(await position(), `02 / ${total}`);
        await page.locator(`[data-${kind}-previous]`).focus();
        await page.keyboard.press('Enter');
        assert.equal(await position(), `01 / ${total}`);
        await page.locator(`[data-${kind}-next]`).focus();
        await page.keyboard.press('Space');
        assert.equal(await position(), `02 / ${total}`);
        assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'solid');
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(kind => document.activeElement.closest(`.${kind}-browser`) === null, kind), true);
        checks[`${kind}Keyboard`] = 'Tab, Enter, Space, arrows, Home/End, both step controls, wraparound, visible focus and Tab exit passed';
      }
      checks.layout = await evaluateFile('browser-checks.js');
      assert.equal(checks.layout.overflow, false);
      assert.deepEqual(checks.layout.metricFailures, []);
      assert.deepEqual(checks.layout.contrastFailures, []);
      if (width === 1440) {
        for (const section of ['hero', 'foundation', 'together', 'access', 'components', 'finale']) {
          await page.evaluate(section => document.querySelector(`.${section}`).scrollIntoView({ behavior:'instant', block:'center' }), section);
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
          await page.waitForFunction(section => document.querySelector(`.${section}`).getAnimations({ subtree:true }).every(a => a.playState !== 'running'), section);
          await page.locator(`.${section}`).screenshot({ path:`screenshots/readability-${section}-${mode}.png` });
        }
        checks.entrances = await evaluateFile('entrance-checks.js');
        assert.equal(checks.entrances.passed, true, JSON.stringify(checks.entrances));
        if (motion === 'no-preference') {
          checks.motion = await evaluateFile('motion-checks.js');
          assert.equal(checks.motion.passed, true, JSON.stringify(checks.motion));
        }
      }
      assert.deepEqual(errors, []);
      results.push({ width, height, motion, errors, checks });
      await page.close();
    }
  }
  writeFileSync(new URL('screenshots/qa-readability.json', import.meta.url), JSON.stringify(results, null, 2));
  console.log('PASS: every card at four desktop widths, normal/reduced motion, direct-on-canvas stat type, text bounds/dock clearance, control sizes, all metrics, whole-story entrances and screenshots.');
} finally { await browser.close(); }
