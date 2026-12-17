import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
try {
  for (const [width, height] of [[1440, 1000], [1280, 900], [1024, 768], [920, 800]]) {
    for (const motion of ['no-preference', 'reduce']) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: motion });
      await page.goto('http://127.0.0.1:4174/#people');
      await page.evaluate(() => document.fonts.ready);
      for (let index = 0; index < 3; index++) {
        await page.locator('[data-contributor-next]').focus();
        await page.keyboard.press('Home');
        for (let step = 0; step < index; step++) await page.locator('[data-contributor-next]').click();
        await page.waitForFunction(() => document.querySelector('.contributor-browser').getAnimations({ subtree: true }).every(a => a.playState !== 'running'));
        await page.evaluate(() => {
          document.activeElement.blur();
          document.querySelector('.contributor-browser').scrollIntoView({ behavior: 'instant', block: 'center' });
        });
        const card = page.locator('.contributor:not([hidden])');
        const areas = await card.evaluate(el => {
          const c = el.getBoundingClientRect();
          return [...el.querySelectorAll('h3,p')].map(node => {
            const r = node.getBoundingClientRect(), s = getComputedStyle(node);
            return { text: node.textContent, color: s.color.match(/[\d.]+/g).slice(0, 3).map(Number), box: [r.x-c.x, r.y-c.y, r.right-c.x, r.bottom-c.y], background: s.backgroundColor, radius: s.borderRadius };
          });
        });
        for (const area of areas) {
          assert.equal(area.background, 'rgba(0, 0, 0, 0)');
          assert.equal(area.radius, '0px');
        }
        const stem = `screenshots/contributor-direct-${width}-${motion}-${index + 1}`;
        await card.screenshot({ path: `${stem}.png` });
        // Suppress only glyphs; keep every artwork layer, sparkle, border and composited effect.
        const hidden = await page.addStyleTag({ content: '.people .contributor h3,.people .contributor p{color:transparent!important;text-shadow:none!important}' });
        await card.screenshot({ path: `${stem}-background.png` });
        await hidden.evaluate(el => el.remove());
        const controls = page.locator('.contributor-browser-controls');
        const controlAreas = await controls.evaluate(el => {
          const c = el.getBoundingClientRect();
          return [...el.querySelectorAll('.contributor-step svg,[data-contributor-position]')].map(node => {
            const r = node.getBoundingClientRect(), s = getComputedStyle(node);
            return { text: node.closest('button')?.getAttribute('aria-label') || node.textContent, color:s.color.match(/[\d.]+/g).slice(0,3).map(Number), box:[r.x-c.x,r.y-c.y,r.right-c.x,r.bottom-c.y] };
          });
        });
        const hiddenControls = await page.addStyleTag({content:'.contributor-step svg{visibility:hidden!important}.contributor-position{color:transparent!important}'});
        await controls.screenshot({path:`${stem}-controls-background.png`});
        await hiddenControls.evaluate(el => el.remove());
        results.push({ width, height, motion, index: index + 1, path: `${stem}-background.png`, visual: `${stem}.png`, areas, controlPath:`${stem}-controls-background.png`, controlAreas });
      }
      await page.close();
    }
  }
  writeFileSync('screenshots/qa-contributor-backgrounds.json', JSON.stringify(results, null, 2));
  console.log('PASS: 24 installed Chrome desktop contributor fronts and actual composited text-hidden backgrounds.');
} finally { await browser.close(); }
