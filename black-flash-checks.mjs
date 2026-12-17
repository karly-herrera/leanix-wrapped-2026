import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
const scenes = [['foundation','.foundation-card'],['together','.team-stat'],['people','.contributor'],['access','.access-stat'],['releases','.release-item']];

try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'no-preference' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(new URL('./index.html', import.meta.url).href);
    await page.evaluate(() => Promise.all([...document.querySelectorAll('#people img')].map(image => image.decode())));
    await page.evaluate(() => document.fonts.ready);
    for (const [id, selector] of scenes) {
      const step = await page.locator(`#${id}`).evaluate(section => {
        const step = parseFloat(section.querySelector('.scroll-stage').style.minHeight);
        const overflow = Math.max(0, step - innerHeight);
        window.scrollTo({ top: section.getBoundingClientRect().top + scrollY + overflow, behavior: 'instant' });
        return step;
      });
      await page.waitForFunction(id => document.getElementById(id).dataset.scrollCard === '0', id);
      await page.waitForTimeout(900);
      await page.evaluate(({id,selector}) => {
        window.flashFrames = [];
        window.stopFlashFrames = false;
        const section = document.getElementById(id);
        function sample() {
          const cards = [...section.querySelectorAll(selector)].filter(card => !card.hidden);
          let transparent = 1;
          let ghosts = 0;
          for (const card of cards) {
            if (card.classList.contains('slide-ghost')) ghosts++;
            const information = card.querySelector(':scope > strong') || card.querySelector('h3');
            const alpha = parseFloat(getComputedStyle(card).opacity) * parseFloat(getComputedStyle(information).opacity);
            transparent *= 1 - alpha;
          }
          window.flashFrames.push({ coverage: 1 - transparent, ghosts, index: section.dataset.scrollCard });
          if (!window.stopFlashFrames) requestAnimationFrame(sample);
        }
        sample();
      }, { id, selector });
      await page.mouse.wheel(0, step);
      await page.waitForFunction(id => document.getElementById(id).dataset.scrollCard === '1', id);
      await page.waitForTimeout(950);
      const frames = await page.evaluate(() => { window.stopFlashFrames = true; return window.flashFrames; });
      assert.ok(frames.some(frame => frame.ghosts > 0), `${id}: outgoing slide must cover the start of the fade`);
      const minimum = Math.min(...frames.map(frame => frame.coverage));
      assert.ok(minimum >= .6, `${width}px ${id}: transition exposed a blank frame (${minimum})`);
      assert.equal(await page.locator(`#${id} .slide-ghost`).count(), 0, 'Outgoing snapshot is removed after the fade');
      const background = await page.evaluate(id => ({
        clip: getComputedStyle(document.getElementById(id)).overflow,
        layers: [...document.querySelectorAll('.continuous-scene-art:not(:empty)')].map(layer => ({ visibility: getComputedStyle(layer).visibility, filter: getComputedStyle(layer.querySelector('svg')).filter })),
      }), id);
      assert.equal(background.clip, 'visible');
      assert.ok(background.layers.every(layer => layer.visibility === 'visible' && layer.filter === 'none'));
      results.push({ width, section: id, frames: frames.length, minimumCoverage: minimum });
      console.log(`PASS ${width}px ${id}: outgoing/incoming overlap, no blank transition, persistent background paint`);
    }
    // Rapid reversals and reduced motion must leave no decorative snapshots behind.
    await page.locator('#people').evaluate(section => window.scrollTo({ top: section.getBoundingClientRect().top + scrollY, behavior: 'instant' }));
    await page.waitForFunction(() => document.querySelector('#people').dataset.scrollCard === '0');
    const step = await page.locator('#people .scroll-stage').evaluate(stage => parseFloat(stage.style.minHeight));
    await page.mouse.wheel(0, step);
    await page.waitForFunction(() => document.querySelector('#people').dataset.scrollCard === '1');
    assert.ok(await page.locator('#people .slide-ghost').count());
    assert.equal(await page.locator('#people .slide-ghost').getAttribute('aria-hidden'), 'true');
    assert.equal(await page.locator('#people .slide-ghost').evaluate(node => node.inert), true);
    await page.mouse.wheel(0, -step);
    await page.waitForFunction(() => document.querySelector('#people').dataset.scrollCard === '0');
    assert.equal(await page.locator('#people .slide-ghost').count(), 1);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await page.locator('.slide-ghost').count(), 0);
    assert.equal(await page.locator('#people .contributor:visible').count(), 1);
    assert.deepEqual(errors, []);
    await page.close();
  }
  writeFileSync(new URL('./screenshots/qa-black-flash.json', import.meta.url), JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
