import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const [width, motion] of [[1440, 'reduce'], [390, 'reduce'], [1440, 'no-preference'], [390, 'no-preference']]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: motion });
    await page.goto('http://127.0.0.1:4173/');
    await page.waitForSelector('.ui5-page-dot');
    const imageIssues = await page.evaluate(() => [
      ...[...document.images].filter(img => !img.hasAttribute('alt') || img.classList.contains('contributor-portrait') && !img.alt.trim()).map(img => `Missing image alternative: ${img.getAttribute('src')?.slice(0, 80)}`),
      ...[...document.querySelectorAll('svg')].filter(svg => !svg.closest('[aria-hidden="true"]') && !svg.getAttribute('aria-label') && !svg.getAttribute('aria-labelledby') && !svg.querySelector('title')).map(() => 'SVG without an accessible name or decorative marking')
    ]);
    assert.deepEqual(imageIssues, []);
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('class'), 'skip');
    await page.keyboard.press('Enter');
    const visited = new Set();
    let reachedFooter = false;
    for (let step = 0; step < 30; step++) {
      await page.keyboard.press('Tab');
      await page.waitForTimeout(100);
      const focus = await page.evaluate(() => {
        const el = document.activeElement;
        const rect = el.getBoundingClientRect();
        return { tag: el.tagName, label: el.getAttribute('aria-label') || el.textContent.trim(), section: el.closest('section')?.id, visible: rect.bottom > 0 && rect.top < innerHeight && rect.width > 0 && rect.height > 0, outline: getComputedStyle(el).outlineStyle };
      });
      if (focus.tag === 'BODY') break;
      assert.ok(focus.visible, JSON.stringify({ width, step, focus }));
      assert.notEqual(focus.outline, 'none', JSON.stringify({ width, step, focus }));
      if (focus.section) visited.add(focus.section);
      if (focus.label.startsWith('The story behind the numbers')) reachedFooter = true;
    }
    assert.ok(reachedFooter, `${width}: Tab missed footer link`);
    await page.keyboard.press('Shift+Tab');
    assert.notEqual(await page.locator(':focus').evaluate(el => el.tagName), 'BODY');
    for (const id of ['foundation', 'together', 'people', 'access', 'releases']) {
      assert.ok(visited.has(id), `${width}: Tab missed ${id}`);
      const dots = page.locator(`#${id} .ui5-page-dot`);
      await page.locator(`#${id} .ui5-page-dot[aria-current="true"]`).focus();
      for (const key of ['Home', 'ArrowRight', 'End', 'ArrowLeft']) {
        await page.keyboard.press(key);
        const expected = { Home: 0, ArrowRight: 1, End: await dots.count() - 1, ArrowLeft: await dots.count() - 2 }[key];
        await page.waitForFunction(({ id, expected }) => document.getElementById(id).dataset.scrollCard === String(expected), { id, expected });
        assert.equal(await page.locator(`#${id}`).getAttribute('data-scroll-card'), String(expected), `${width}: ${id} ${key}`);
      }
      await page.keyboard.press('Home');
      await page.keyboard.press('Enter');
      await page.keyboard.press('Space');
    }
    await page.close();
    console.log(`PASS: ${width}px ${motion}, keyboard focus, Tab traversal, footer, and all five carousel controls`);
  }
} finally { await browser.close(); }
