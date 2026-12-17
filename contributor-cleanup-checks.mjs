import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

// Run with PLAYWRIGHT_MODULE_PATH pointing to an installed Playwright module.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
try {
  for (const [mode, width, motion] of [['normal', 1440, 'no-preference'], ['reduced', 1440, 'reduce'], ['small-desktop', 1024, 'reduce']]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: motion });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://127.0.0.1:4174/#people');
    await page.locator('.contributor-browser-controls').waitFor({ state: 'visible' });
    const evaluateFile = name => page.evaluate(`(${readFileSync(new URL(name, import.meta.url), 'utf8')})()`);
    const contributors = await evaluateFile('contributor-card-checks.js');
    assert.equal(contributors.passed, true, JSON.stringify(contributors.failures));
    const releases = await evaluateFile('release-card-checks.js');
    assert.equal(releases.passed, true, JSON.stringify(releases.failures));
    await page.evaluate(() => document.querySelector('.release-browser').scrollIntoView({ behavior: 'instant', block: 'center' }));
    await page.locator('[data-release-previous]').focus();
    await page.keyboard.press('Home');
    const releasePosition = () => page.locator('[data-release-position]').textContent();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    assert.equal(await releasePosition(), '02 / 05');
    await page.keyboard.press('Space');
    assert.equal(await releasePosition(), '03 / 05');
    await page.keyboard.press('End');
    assert.equal(await releasePosition(), '05 / 05');
    await page.keyboard.press('ArrowRight');
    assert.equal(await releasePosition(), '01 / 05');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await releasePosition(), '05 / 05');
    await page.keyboard.press('Home');
    assert.equal(await releasePosition(), '01 / 05');
    await page.locator('[data-release-previous]').focus();
    await page.keyboard.press('Enter');
    assert.equal(await releasePosition(), '05 / 05');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    assert.equal(await releasePosition(), '01 / 05');
    assert.equal(await page.locator('[data-release-next]').evaluate(button => getComputedStyle(button).outlineStyle), 'solid');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.closest('.release-browser') === null), true);
    await page.locator('[data-release-next]').focus();
    const beforePageDown = await page.evaluate(() => scrollY);
    await page.keyboard.press('PageDown');
    await page.waitForFunction(previous => scrollY > previous, beforePageDown);
    assert.equal(await releasePosition(), '01 / 05', 'Native PageDown must scroll without changing the card');
    await page.waitForTimeout(500); // Let Chrome's native PageDown scroll settle before captures.
    for (const [kind, count] of [['contributor', 3], ['release', 5]]) {
      await page.evaluate(kind => document.querySelector(`.${kind}-browser`).scrollIntoView({ behavior: 'instant', block: 'center' }), kind);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      for (let index = 0; index < count; index++) {
        {
          await page.locator(`[data-${kind}-next]`).focus();
          await page.keyboard.press('Home');
          for (let step = 0; step < index; step++) await page.locator(`[data-${kind}-next]`).click();
        }
        await page.waitForFunction(kind => document.querySelector(`.${kind}-browser`).getAnimations({ subtree: true }).every(animation => animation.playState !== 'running'), kind);
        await page.evaluate(() => document.activeElement.blur());
        if (mode === 'normal' || index === 0) await page.screenshot({ path: fileURLToPath(new URL(`screenshots/reference-${kind}-${mode}-${index + 1}.png`, import.meta.url)) });
      }
      {
        await page.locator(`[data-${kind}-next]`).focus();
        await page.keyboard.press('Home');
      }
    }
    const layout = await evaluateFile('browser-checks.js');
    assert.equal(layout.overflow, false);
    assert.equal(layout.hiddenContent, 0);
    assert.deepEqual(layout.metricFailures, []);
    assert.deepEqual(layout.contrastFailures, []);

    await page.locator('#people').scrollIntoViewIfNeeded();
    const first = page.locator('[data-contributor-previous]');
    await first.focus();
    await page.keyboard.press('Home');
    const active = () => page.locator('[data-contributor-position]').textContent();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    assert.equal(await active(), '02 / 03');
    await page.keyboard.press('Space');
    assert.equal(await active(), '03 / 03');
    await page.keyboard.press('ArrowRight');
    assert.equal(await active(), '01 / 03');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await active(), '03 / 03');
    await page.keyboard.press('Home');
    assert.equal(await active(), '01 / 03');
    await page.keyboard.press('End');
    assert.equal(await active(), '03 / 03');
    await first.focus();
    await page.keyboard.press('Enter');
    assert.equal(await active(), '02 / 03');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    assert.equal(await active(), '03 / 03');
    const focus = await page.evaluate(() => {
      const button = document.activeElement;
      const style = getComputedStyle(button);
      const rect = button.getBoundingClientRect();
      return { text: button.innerText, outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth, width: rect.width, height: rect.height, scroll: scrollY };
    });
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Next contributor');
    assert.equal(focus.outlineStyle, 'solid');
    assert.ok(parseFloat(focus.outlineWidth) > 0 && focus.width >= 44 && focus.height >= 44);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.closest('.contributor-browser') === null), true, 'Tab must leave contributor controls');

    await first.focus();
    await page.keyboard.press('Home');
    await page.locator('[data-contributor-next]').click();
    const animationCount = () => page.evaluate(() => document.querySelector('.contributor-browser').getAnimations({ subtree: true }).filter(animation => animation.playState === 'running').length);
    if (motion === 'reduce') assert.equal(await animationCount(), 0);
    const transition = await page.evaluate(() => {
      document.querySelector('[data-contributor-next]').click();
      const count = () => document.querySelector('.contributor-browser').getAnimations({ subtree: true }).filter(animation => animation.playState === 'running').length;
      const before = count();
      document.querySelector('[data-pause]').click();
      const paused = count();
      document.querySelector('[data-contributor-next]').click();
      const pausedBrowsing = count();
      document.querySelector('[data-pause]').click();
      document.querySelector('[data-contributor-next]').click();
      return { before, paused, pausedBrowsing, resumed: count() };
    });
    assert.equal(transition.paused, 0);
    assert.equal(transition.pausedBrowsing, 0);
    assert.equal(transition.before, motion === 'reduce' ? 0 : 1);
    assert.equal(transition.resumed, motion === 'reduce' ? 0 : 1);
    const releaseTransition = await page.evaluate(() => {
      const count = () => document.querySelector('.release-browser').getAnimations({ subtree: true }).filter(animation => animation.playState === 'running').length;
      document.querySelector('[data-release-next]').click();
      const before = count();
      document.querySelector('[data-pause]').click();
      const paused = count();
      document.querySelector('[data-release-next]').click();
      const pausedBrowsing = count();
      document.querySelector('[data-pause]').click();
      document.querySelector('[data-release-next]').click();
      return { before, paused, pausedBrowsing, resumed: count() };
    });
    assert.deepEqual(releaseTransition, { before: motion === 'reduce' ? 0 : 1, paused: 0, pausedBrowsing: 0, resumed: motion === 'reduce' ? 0 : 1 });
    if (motion === 'no-preference') {
      await page.evaluate(() => { document.querySelector('[data-contributor-next]').click(); document.querySelector('[data-release-next]').click(); });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await page.evaluate(() => ['contributor', 'release'].reduce((total, kind) => total + document.querySelector(`.${kind}-browser`).getAnimations({ subtree: true }).filter(animation => animation.playState === 'running').length, 0)), 0, 'Live reduced motion must cancel both carousels');
      await page.emulateMedia({ reducedMotion: motion });
    }
    if (motion === 'reduce') {
      const navigation = await evaluateFile('interaction-checks.js');
      assert.equal(navigation.passed, true, JSON.stringify(navigation.failures));
    }
    await page.evaluate(() => { document.querySelector('#people').scrollIntoView({ behavior: 'instant', block: 'start' }); document.querySelector('[data-contributor-next]').dispatchEvent(new KeyboardEvent('keydown', { key:'Home', bubbles:true })); document.activeElement.blur(); });
    await page.waitForFunction(() => document.querySelector('.contributor-browser').getAnimations({ subtree: true }).every(animation => animation.playState !== 'running'));
    const snapshot = await page.locator('#people').ariaSnapshot();
    assert.ok(snapshot.includes('Previous contributor') && snapshot.includes('Next contributor') && snapshot.includes('Portrait of Marvin Rohde'));
    assert.ok(!snapshot.includes('The people behind it') && !snapshot.includes('Behind every shared component'));
    writeFileSync(new URL(`screenshots/contributor-cleanup-${mode}.yml`, import.meta.url), snapshot);
    await page.screenshot({ path: fileURLToPath(new URL(`screenshots/contributor-cleanup-${mode}.png`, import.meta.url)) });
    assert.deepEqual(errors, []);
    results.push({ mode, viewport: [width, 1000], contributors, releases, layout, keyboard: 'Both carousels: Tab, Enter, Space, Left/Right, Home/End, Previous/Next activation, visible focus and Tab exit passed; PageDown scrolls natively', focus, transition, releaseTransition, errors });
    await page.close();
  }
  const fallback = await browser.newPage({ viewport: { width: 1440, height: 1100 }, javaScriptEnabled: false, reducedMotion: 'reduce' });
  await fallback.goto('http://127.0.0.1:4174/#people');
  const noJs = await fallback.evaluate(() => ({
    contributors: [...document.querySelectorAll('.contributor')].filter(card => getComputedStyle(card).display !== 'none').length,
    releases: [...document.querySelectorAll('.release-item')].filter(card => getComputedStyle(card).display !== 'none').length,
    portraits: [...document.querySelectorAll('.contributor-portrait')].every(image => image.complete && image.naturalWidth === 510),
    controlsHidden: ['.contributor-browser-controls', '.release-browser-controls'].every(selector => getComputedStyle(document.querySelector(selector)).display === 'none'),
    overflow: document.documentElement.scrollWidth > innerWidth
  }));
  assert.deepEqual(noJs, { contributors: 3, releases: 5, portraits: true, controlsHidden: true, overflow: false });
  await fallback.locator('#people').screenshot({ path: fileURLToPath(new URL('screenshots/reference-contributors-no-js.png', import.meta.url)) });
  await fallback.locator('#releases').screenshot({ path: fileURLToPath(new URL('screenshots/reference-releases-no-js.png', import.meta.url)) });
  results.push({ noJs });
  await fallback.close();
  writeFileSync(new URL('screenshots/qa-contributor-cleanup.json', import.meta.url), JSON.stringify(results, null, 2));
  writeFileSync(new URL('screenshots/qa-reference-cards.json', import.meta.url), JSON.stringify(results, null, 2));
  console.log('PASS: Chrome desktop contributor/release controls, visible text, accessible names, portraits/art, keyboard, focus, reduced motion, pause/resume, chapter navigation and layout.');
} finally {
  await browser.close();
}
