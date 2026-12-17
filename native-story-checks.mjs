import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
try {
  for (const [width, height, motion] of [[1440,900,'no-preference'],[1440,900,'reduce'],[920,600,'no-preference'],[390,844,'no-preference'],[390,844,'reduce']]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: motion });
    const errors = [];
    page.on('pageerror', error => errors.push(error.stack));
    await page.addInitScript(() => {
      window.cancelledWheels = 0;
      addEventListener('wheel', event => queueMicrotask(() => { if (event.defaultPrevented) window.cancelledWheels++; }), { passive: true });
    });
    await page.goto('http://127.0.0.1:4174/');
    assert.equal(await page.locator('.topbar,.story-dock,nav,[data-replay]').count(), 0);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType), 'y mandatory');
    assert.equal(await page.locator('.hero').evaluate(el => Math.round(el.getBoundingClientRect().top)), 0);
    await page.waitForTimeout(1050);
    assert.ok(await page.locator('.hero-emblem').evaluate(el => el.classList.contains('box-open')));
    assert.equal(await page.locator('.box-confetti i').count(), motion === 'reduce' ? 8 : 40);
    if (motion === 'no-preference' && [1440,390].includes(width)) await page.screenshot({ path: `screenshots/native-opening-${width}.png` });
    await page.waitForTimeout(2200);
    if (motion === 'no-preference') assert.equal(await page.locator('.box-confetti').count(), 0, 'Confetti must finish');
    const scenes = [];
    let tallReadingChecked = false;
    for (const scene of await page.locator('.hero,.chapter,.finale').all()) {
      await scene.evaluate(el => el.scrollIntoView({ behavior: 'instant', block: 'start' }));
      await page.waitForTimeout(1100);
      const geometry = await scene.evaluate(el => ({
        id: el.id, height: el.offsetHeight, snap: getComputedStyle(el).scrollSnapAlign,
        drift: el.style.getPropertyValue('--section-drift'),
        overflow: document.documentElement.scrollWidth > innerWidth,
        headingVisible: getComputedStyle(el.querySelector('h1,h2')).opacity === '1',
        bodyHeightFree: getComputedStyle(el).maxHeight === 'none',
        cardSequence: el.classList.contains('scroll-cards') || el.classList.contains('scroll-list')
      }));
      assert.ok(geometry.snap === 'start' && geometry.height >= height - 1 && !geometry.overflow && geometry.headingVisible && geometry.bodyHeightFree, JSON.stringify({ width, motion, geometry }));
      if (motion === 'reduce') assert.equal(parseFloat(geometry.drift), 0);
      if (!tallReadingChecked && !geometry.cardSequence && geometry.height > height + 180) {
        const before = await page.evaluate(() => scrollY);
        await page.mouse.move(width / 2,height / 2);
        await page.mouse.wheel(0,120);
        await page.waitForTimeout(700);
        const after = await page.evaluate(() => scrollY);
        assert.ok(after > before + 30 && after < before + 200, `Tall content must remain natively readable: ${JSON.stringify({width,motion,before,after})}`);
        const drift = await scene.evaluate(el => parseFloat(el.style.getPropertyValue('--section-drift')));
        if (motion === 'no-preference') assert.ok(drift < -1, 'Parallax must track actual scrolling');
        else assert.equal(drift,0);
        tallReadingChecked = true;
      }
      scenes.push(geometry);
    }
    // Trusted wheel input through the entire story, including oversized scenes.
    await page.keyboard.press('Control+Home');
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    const visited = new Set(['0']);
    const positions = [0];
    for (let step = 0; step < 45; step++) {
      const before = await page.evaluate(() => scrollY);
      await page.mouse.move(width / 2, height / 2);
      await page.mouse.wheel(0, height * .9);
      await page.waitForTimeout(600);
      const state = await page.evaluate(() => ({ y: scrollY, maximum: document.documentElement.scrollHeight - innerHeight, chapter: document.body.dataset.chapter }));
      assert.ok(state.y >= before - 2, `Forward scroll reversed: ${JSON.stringify({width,before,state})}`);
      positions.push(state.y); visited.add(state.chapter);
      if (state.y >= state.maximum - 2) break;
      assert.ok(step < 44, `Could not scroll to story end at ${width}px`);
    }
    assert.ok(visited.has('1') && visited.has('6') && visited.has('7'), JSON.stringify({width,visited:[...visited],positions}));
    const end = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, -height);
    await page.waitForTimeout(700);
    assert.ok(await page.evaluate(() => scrollY) < end, 'Reverse scrolling must work immediately');
    assert.equal(await page.evaluate(() => window.cancelledWheels), 0, 'No cancelled wheel events');
    await page.locator('[data-pause]').evaluate(el => el.scrollIntoView({behavior:'instant'}));
    await page.locator('[data-pause]').click();
    await page.waitForTimeout(2200);
    const running = await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').map(a => ({name:a.animationName,property:a.transitionProperty,target:a.effect.target?.getAttribute('class')})));
    assert.deepEqual(running, [], JSON.stringify({width,motion,paused:await page.locator('body').getAttribute('class'),running}));
    assert.deepEqual(errors, []);
    results.push({width,height,motion,scenes,tallReadingChecked,visited:[...visited],positions,cancelledWheels:0});
    await page.close();
  }
  for (const width of [1440,390]) {
    const page = await browser.newPage({ viewport:{width,height:900}, javaScriptEnabled:false });
    await page.goto('http://127.0.0.1:4174/');
    assert.equal(await page.locator('.chapter h2:visible').count(),6);
    assert.equal(await page.locator('.topbar,.story-dock,nav').count(),0);
    assert.equal(await page.locator('.box-trigger:visible').count(),0);
    await page.emulateMedia({media:'print'});
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType),'none');
    results.push({width,noJavaScriptAndPrint:'PASS'});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-native-story.json', import.meta.url), JSON.stringify(results,null,2));
  console.log(`PASS: ${results.length} native-scroll, opening-confetti, parallax, pause and fallback cases.`);
} finally { await browser.close(); }
