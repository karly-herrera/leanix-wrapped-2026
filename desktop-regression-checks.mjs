import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const output = fileURLToPath(new URL('./screenshots/', import.meta.url));
mkdirSync(output, { recursive: true });
const results = [];
const failures = [];
const sizes = [[1024,768], [1280,720], [1440,900], [1920,1080], [2560,1440], [3440,1440]];
const cases = sizes.map(size => [...size, 'no-preference']);
cases.push([1024,768,'reduce'], [1440,900,'reduce'], [2560,1440,'reduce']);

try {
  for (const [width,height,motion] of cases) {
    const context = await browser.newContext({ viewport: { width,height }, reducedMotion: motion });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const result = { width,height,motion, landings: [], controls: [], errors };
    results.push(result);
    try {
      await page.addInitScript(() => {
        window.qaLongTasks = [];
        new PerformanceObserver(list => window.qaLongTasks.push(...list.getEntries().map(entry => entry.duration)))
          .observe({ type: 'longtask', buffered: true });
      });
      await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4174/', { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(100);
      result.layout = await page.evaluate(() => {
        const rect = element => element.getBoundingClientRect();
        const heading = document.querySelector('.hero h1');
        const hero = rect(document.querySelector('.hero-center'));
        const box = rect(document.querySelector('.hero-emblem'));
        const range = document.createRange();
        range.selectNodeContents(heading);
        const title = range.getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          headerOverlap: title.right > box.left,
          headerFits: title.right <= hero.right + 1 && box.left >= 0 && box.right <= innerWidth,
          snap: getComputedStyle(document.documentElement).scrollSnapType,
          stages: [...document.querySelectorAll('.scroll-cards .scroll-stage')].map(stage => ({
            id: stage.closest('section').id, height: stage.offsetHeight, pin: getComputedStyle(stage).top
          })),
          navigationMs: performance.getEntriesByType('navigation')[0].duration,
          startupLongTasks: [...window.qaLongTasks]
        };
      });
      assert.equal(result.layout.overflow, false, 'Horizontal overflow');
      assert.equal(result.layout.headerOverlap, false, 'Header text overlaps the box');
      assert.equal(result.layout.headerFits, true, 'Header content is clipped');
      assert.equal(result.layout.snap, 'y mandatory');
      for (const stage of result.layout.stages) {
        assert.ok(stage.height <= height + 2, `${stage.id} exceeds the viewport (${stage.height}px)`);
      }

      const targets = await page.evaluate(() => [...document.querySelectorAll('#story > section,.card-scroll-stop')]
        .map(element => ({
          id: element.id || element.closest('section').id,
          y: Math.min(Math.round(element.getBoundingClientRect().top + scrollY),document.documentElement.scrollHeight-innerHeight),
          card: element.dataset.scrollCard,
          snap: getComputedStyle(element).scrollSnapAlign
        })).sort((a,b) => a.y - b.y));
      assert.ok(targets.every(target => target.snap === 'start'), 'A stylesheet disabled a snap target');
      await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo({ top: 0, behavior: 'instant' }); });

      for (const target of targets.slice(1)) {
        const distance = target.y - await page.evaluate(() => scrollY);
        result.pendingTarget = target;
        await page.mouse.wheel(0, height * .85);
        const opacityProbe = await page.evaluate(async () => {
          let minimum = 1;
          const gaps = [];
          let previous;
          for (let frame = 0; frame < 12; frame++) {
            const now = await new Promise(requestAnimationFrame);
            if (previous) gaps.push(now - previous);
            previous = now;
            for (const node of document.querySelectorAll('.scroll-cards .chapter-heading h2,.scroll-cards article:not([hidden]) > strong,.scroll-cards .access-stat:not([hidden]) > strong')) {
              const bounds = node.getBoundingClientRect();
              if (bounds.top >= innerHeight || bounds.bottom <= 0 || !bounds.width) continue;
              let opacity = 1;
              for (let parent = node; parent && parent !== document.body; parent = parent.parentElement) opacity *= Number(getComputedStyle(parent).opacity);
              minimum = Math.min(minimum,opacity);
            }
          }
          return { minimum, maxFrameGap: Math.max(0,...gaps) };
        });
        // A tall cumulative list must remain naturally readable between its
        // final row and the next section; it can need a second wheel gesture.
        if (distance > height + 2) {
          await page.waitForTimeout(150);
          await page.mouse.wheel(0,height*.85);
        }
        await page.waitForFunction(y => Math.abs(scrollY - y) < 2, target.y, { timeout: 4000 });
        if (target.card !== undefined) {
          await page.waitForFunction(({id,card}) => document.getElementById(id).dataset.scrollCard === card, target, { timeout: 2000 });
        }
        const landing = await page.evaluate(() => ({ y: Math.round(scrollY), ghosts: document.querySelectorAll('.slide-ghost').length }));
        result.landings.push({ ...target, ...landing, ...opacityProbe });
        assert.equal(landing.ghosts, 0, 'An overlapping card snapshot was created');
        assert.ok(opacityProbe.minimum >= .6, `Foreground disappeared during ${target.id}`);
        delete result.pendingTarget;
      }

      for (const [id,prefix] of [['foundation','foundation'], ['together','together'], ['people','contributor'], ['access','access'], ['releases','release']]) {
        const first = targets.find(target => target.id === id);
        const last = targets.filter(target => target.id === id).at(-1);
        await page.evaluate(y => { document.activeElement?.blur(); window.scrollTo({top:y,behavior:'instant'}); }, first.y);
        await page.waitForFunction(({id}) => document.getElementById(id).dataset.scrollCard === '0', first, { timeout:2000 });
        const next = page.locator(`[data-${prefix}-next]`);
        const second = targets.filter(target => target.id === id)[1];
        const dotNavigation = await next.count() === 0;
        const dots = page.locator(`#${id} .ui5-page-dot`);
        if (dotNavigation) await dots.nth(1).click();
        else await next.click();
        await page.waitForFunction(y => Math.abs(scrollY-y)<2, second.y, {timeout:4000});
        await page.waitForFunction(({id}) => document.getElementById(id).dataset.scrollCard === '1',first,{timeout:2000});
        assert.equal(await page.locator(`#${id}`).getAttribute('data-scroll-card'), '1', `${id} arrow is out of sync with scrolling`);
        if (dotNavigation) await dots.nth(1).focus();
        else await next.focus();
        await page.keyboard.press('End');
        await page.waitForFunction(y => Math.abs(scrollY-y)<2, last.y, {timeout:4000});
        if (dotNavigation) await page.keyboard.press('Home');
        else await next.click();
        await page.waitForFunction(y => Math.abs(scrollY-y)<2, first.y, {timeout:4000});
        await page.waitForFunction(({id}) => document.getElementById(id).dataset.scrollCard === '0', first, {timeout:2000});
        await page.mouse.wheel(0,height*.85);
        await page.waitForFunction(y => Math.abs(scrollY-y)<2,second.y,{timeout:4000});
        await page.mouse.wheel(0,-height*.85);
        await page.waitForFunction(y => Math.abs(scrollY-y)<2,first.y,{timeout:4000});
        result.controls.push({id,dots:dotNavigation,arrows:!dotNavigation,keyboard:true,wrap:!dotNavigation,reverse:true});
      }
      assert.deepEqual(errors, []);
      result.longTasks = await page.evaluate(() => window.qaLongTasks);
      result.passed = true;
    } catch (error) {
      result.passed = false;
      result.failure = error.message;
      failures.push(`${width}x${height} ${motion}: ${error.message}`);
      await page.screenshot({path:`${output}desktop-regression-${width}-${motion}-failure.png`});
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  writeFileSync(`${output}qa-desktop-regression.json`, JSON.stringify({results,failures},null,2));
}
assert.deepEqual(failures, [], 'Desktop regression failures');
console.log(`PASS: ${cases.length} desktop/motion runs; all native wheel snap stops, current carousel controls/keyboard/reverse, visible transitions, and viewport layouts.`);
