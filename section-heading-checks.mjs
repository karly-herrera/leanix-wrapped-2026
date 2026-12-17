import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
const titles = ['A new foundation', 'Built together', 'The people behind the work', 'The design contributors', 'Better access', 'A year of releases', 'The go-to components'];
const metrics = ['35.7%', '13', '81', '30', '215', '128', '196', '511', '39', '74', '16', '5', '3,098', '568', '438'];
try {
  for (const [width, height] of [[1440, 900], [920, 600], [768, 900], [390, 844], [320, 740]]) {
    for (const motion of ['no-preference', 'reduce']) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: motion });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto('http://127.0.0.1:4174/');
      assert.deepEqual(await page.locator('.chapter h2').allTextContents(), titles);
      assert.deepEqual(await page.locator('main strong').allTextContents(), metrics);
      assert.equal(await page.locator('.chapter-label').count(), 0);
      const headings = [];
      for (const chapter of await page.locator('.chapter').all()) {
        await chapter.evaluate(el => el.scrollIntoView({ behavior: 'instant', block: 'start' }));
        await page.waitForTimeout(1350);
        const geometry = await chapter.evaluate(el => {
          const heading = el.querySelector('h2'), header = heading.closest('.chapter-heading'), copy = header.querySelector('.copy');
          const h = heading.getBoundingClientRect(), p = copy.getBoundingClientRect(), s = el.getBoundingClientRect();
          const nodes = [heading, copy, header.querySelector('.chapter-number')];
          return { id: el.id, title: heading.textContent, weight: getComputedStyle(heading).fontWeight, font: parseFloat(getComputedStyle(heading).fontSize), sublineFont: parseFloat(getComputedStyle(copy).fontSize), aligned: Math.abs(p.left - h.left) < 1, below: p.top >= h.bottom, unclipped: nodes.every(node => {
            const r = node.getBoundingClientRect();
            return r.left >= s.left && r.right <= s.right + 1 && r.top >= s.top && r.bottom <= s.bottom + 1 && node.scrollWidth <= node.clientWidth + 1;
          }), visible: nodes.every(node => getComputedStyle(node).visibility === 'visible' && getComputedStyle(node).opacity === '1'), border: getComputedStyle(header).borderBottomWidth, named: el.getAttribute('aria-labelledby') === heading.id, overflow: document.documentElement.scrollWidth > innerWidth };
        });
        assert.ok(geometry.aligned && geometry.below && geometry.unclipped && geometry.visible && geometry.named && !geometry.overflow, JSON.stringify({ width, motion, geometry }));
        assert.equal(geometry.border, '0px');
        assert.ok(geometry.font >= geometry.sublineFont * 2);
        assert.equal(geometry.weight, '900');
        headings.push(geometry);
        if (motion === 'reduce' && [1440, 390].includes(width)) await chapter.screenshot({ path: `screenshots/heading-${geometry.id}-${width}.png` });
      }
      const regressions = {};
      if (width > 900) {
        for (const file of ['foundation-card-checks.js', 'contributor-card-checks.js', 'release-card-checks.js', 'interaction-checks.js']) {
          let source = readFileSync(new URL(file, import.meta.url), 'utf8');
          // The original six-chapter helper predates the design-contributors chapter.
          if (file === 'interaction-checks.js') source = source.replace('await chapter(7)', 'await chapter(8)').replace("dataset.chapter === '7'", "dataset.chapter === '8'");
          const check = await page.evaluate(`(${source})()`);
          // This historical helper still expects superseded asymmetric corners.
          const failures = check.failures.filter(failure => !/^Asymmetric corner [123]$/.test(failure));
          assert.deepEqual(failures, [], JSON.stringify({ width, motion, file, check }));
          assert.ok(await page.locator('.contributor').evaluateAll(cards => cards.every(card => getComputedStyle(card).borderTopLeftRadius === '32px')));
          regressions[file] = check.passed ? 'PASS' : 'PASS except superseded asymmetric-corner assertions; current 32px corners verified';
        }
        await page.locator('[data-foundation-next]').focus();
        await page.keyboard.press('End');
        assert.equal(await page.locator('[data-foundation-position]').textContent(), '03 / 03');
        await page.keyboard.press('Home');
        assert.equal(await page.locator('[data-foundation-position]').textContent(), '01 / 03');
        await page.locator('[data-pause]').click();
        await page.waitForTimeout(1400);
        assert.equal(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length), 0);
        regressions.keyboardAndPause = 'PASS';
      }
      if (motion === 'reduce') {
        assert.equal(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length), 0);
      }
      assert.deepEqual(errors, []);
      results.push({ width, height, motion, headings, regressions, errors });
      await page.close();
    }
  }
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, javaScriptEnabled: false, reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:4174/');
    assert.equal(await page.locator('.chapter h2:visible').count(), 7);
    assert.equal(await page.locator('.chapter-heading .copy:visible').count(), 7);
    assert.deepEqual(await page.locator('main strong').allTextContents(), metrics);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.locator('.chapter h2:visible').count(), 7);
    results.push({ width, noJavaScriptAndPrint: 'PASS' });
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-section-headings.json', import.meta.url), JSON.stringify(results, null, 2));
  console.log(`PASS: ${results.length} responsive/motion/fallback cases, 70 chapter layouts, preserved metrics, carousel/navigation, keyboard and Pause.`);
} finally {
  await browser.close();
}
