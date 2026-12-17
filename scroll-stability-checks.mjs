import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const scenes = [
  ['foundation', '.foundation-card', 4],
  ['together', '.team-stat', 3],
  ['people', '.contributor', 6],
  ['access', '.access-stat', 2],
  ['releases', '.release-item', 5],
];

try {
  for (const [width, height] of [[1440, 900], [920, 900], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'no-preference' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(new URL('./index.html', import.meta.url).href);
    await page.evaluate(() => document.fonts.ready);
    for (const [id, selector, count] of scenes) {
      const setup = await page.locator(`#${id}`).evaluate(section => {
        const stage = section.querySelector('.scroll-stage');
        const step = parseFloat(stage.style.minHeight);
        const overflow = Math.max(0, step - innerHeight);
        window.scrollTo({ top: section.getBoundingClientRect().top + scrollY + overflow, behavior: 'instant' });
        return { step, overflow };
      });
      assert.ok(setup.overflow < setup.step / 2, `${id}: first card remains readable before advancing`);
      await page.waitForFunction(id => document.getElementById(id).dataset.scrollCard === '0', id);
      await page.waitForTimeout(60);
      let baseline;
      for (let index = 0; index < count; index++) {
        if (index) {
          await page.mouse.wheel(0, setup.step);
          await page.waitForFunction(({id,index}) => document.getElementById(id).dataset.scrollCard === String(index), { id, index });
          await page.waitForTimeout(60);
        }
        const geometry = await page.locator(`#${id}`).evaluate((section, selector) => {
          const stage = section.querySelector('.scroll-stage');
          const card = section.querySelector(`${selector}:not([hidden])`);
          const metric = card.querySelector(':scope > strong');
          const label = card.querySelector(':scope > p');
          const bounds = node => node.getBoundingClientRect();
          return {
            stageTop: bounds(stage).top,
            stageHeight: bounds(stage).height,
            headingTop: bounds(section.querySelector('.chapter-heading')).top,
            cardHeight: bounds(card).height,
            cardTop: bounds(card).top,
            labelHeight: bounds(label).height,
            metricTop: metric ? bounds(metric).top : null,
            snap: getComputedStyle(section).scrollSnapAlign,
          };
        }, selector);
        assert.equal(geometry.snap, 'none');
        if (!baseline) baseline = geometry;
        for (const property of ['stageTop','stageHeight','headingTop','cardTop','cardHeight','labelHeight','metricTop']) {
          if (geometry[property] === null) continue;
          assert.ok(Math.abs(geometry[property] - baseline[property]) <= 1.5, `${width}px ${id} slide ${index + 1}: ${property} jumped from ${baseline[property]} to ${geometry[property]}`);
        }
      }
      // Small native scrolls must not get pulled back to a synthetic card stop.
      const before = await page.evaluate(() => scrollY);
      await page.mouse.wheel(0, -42);
      await page.waitForTimeout(200);
      const after = await page.evaluate(() => scrollY);
      assert.ok(Math.abs((before - after) - 42) <= 2, `${id}: native scroll must not snap or jump`);
      console.log(`PASS ${width}px ${id}: ${count} slides, stable heading/metric/label geometry, no snap tug`);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
