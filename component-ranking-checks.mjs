import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
try {
  for (const width of [1440, 920, 768, 390, 320]) {
    for (const motion of ['no-preference', 'reduce']) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: motion });
      const errors = [];
      page.on('pageerror', error => errors.push(error.stack));
      await page.goto('http://127.0.0.1:4174/');
      await page.locator('#components').evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
      await page.locator('#components').evaluate(el => {
        const last = el.querySelector('.card-scroll-stop:last-child');
        if (last) scrollTo({top:scrollY + last.getBoundingClientRect().top,behavior:'instant'});
      });
      await page.waitForTimeout(1400);
      assert.deepEqual(await page.locator('.component-row h3').allTextContents(), ['Button', 'Busy Indicator', 'Message Strip']);
      assert.deepEqual(await page.locator('.component-row strong').allTextContents(), ['3,098', '568', '438']);
      assert.equal(await page.locator('.component-row strong').evaluateAll(nodes => new Set(nodes.map(node => getComputedStyle(node).color)).size), 1, 'All component counts must share the same color');
      assert.ok(await page.locator('.component-row .position').evaluateAll(nodes => nodes.every(node => getComputedStyle(node).fontSize === '28px')), 'All rank numbers must be 28px');
      assert.equal(await page.locator('ol.component-list > li').count(), 3);
      assert.equal(await page.locator('.continuous-backdrop svg.component-goop[aria-hidden="true"]').count(), 1, 'Goop belongs to the continuous viewport background, not a card');
      assert.equal(await page.locator('#components button').count(), 0, 'Decorative marks are not fake playback controls');
      const geometry = await page.locator('.component-ranking').evaluate(el => {
        const box = el.getBoundingClientRect();
        const section = el.closest('.scroll-stage') || el.closest('#components'), sectionStyle = getComputedStyle(section), style = getComputedStyle(el);
        const nodes = [...el.querySelectorAll('.ranking-title,.position,.component-row h3,.component-count,.ranking-mark')];
        return {
          width: box.width,
          fullWidth: Math.abs(box.width - (section.clientWidth - parseFloat(sectionStyle.paddingLeft) - parseFloat(sectionStyle.paddingRight))) < 1,
          noCard: style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.boxShadow === 'none' && style.borderRadius === '0px' && style.padding === '0px' && style.borderTopWidth === '0px',
          overflow: document.documentElement.scrollWidth > innerWidth,
          unclipped: nodes.every(node => {
            const r = node.getBoundingClientRect();
            return r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom && node.scrollWidth <= node.clientWidth + 1;
          }),
          countsArePrimary: [...el.querySelectorAll('.component-row')].every(row => {
            const name = row.querySelector('h3'), count = row.querySelector('strong');
            return parseFloat(getComputedStyle(count).fontSize) === 100 && parseFloat(getComputedStyle(count).fontSize) > parseFloat(getComputedStyle(name).fontSize) * 2 && parseFloat(getComputedStyle(name).fontSize) >= 23 && name.getBoundingClientRect().top >= count.getBoundingClientRect().bottom;
          }),
          rowsAreUnboxed: [...el.querySelectorAll('.component-row')].every(row => getComputedStyle(row).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(row).borderTopWidth === '1px')
        };
      });
      assert.ok(geometry.fullWidth && geometry.noCard && !geometry.overflow && geometry.unclipped && geometry.countsArePrimary && geometry.rowsAreUnboxed, JSON.stringify({ width, motion, geometry }));
      if (motion === 'reduce') assert.equal(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length), 0);
      if (motion === 'reduce' && [1440, 390].includes(width)) await page.screenshot({ path: `screenshots/components-ranking-${width}.png` });
      assert.deepEqual(errors, [], JSON.stringify({ width, motion }));
      results.push({ width, motion, geometry });
      await page.close();
    }
  }
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, javaScriptEnabled: false });
    await page.goto('http://127.0.0.1:4174/#components');
    assert.equal(await page.locator('.component-row:visible').count(), 3);
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.locator('.component-row:visible').count(), 3);
    results.push({ width, noJavaScriptAndPrint: 'PASS' });
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-component-ranking.json', import.meta.url), JSON.stringify(results, null, 2));
  console.log(`PASS: ${results.length} responsive, motion, no-JavaScript and print cases; preserved rankings and counts.`);
} finally {
  await browser.close();
}
