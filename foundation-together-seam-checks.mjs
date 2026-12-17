import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const results = [];
try {
  for (const width of [1440,390]) {
    const page = await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    await page.goto('http://127.0.0.1:4174/');
    await page.waitForSelector('body.continuous-ready');
    // Inspect the actual halfway boundary rather than letting snapping finish it.
    await page.addStyleTag({content:'html{scroll-snap-type:none!important}'});
    await page.locator('#together').evaluate(el=>scrollTo({top:scrollY + el.getBoundingClientRect().top - innerHeight / 2,behavior:'instant'}));
    await page.waitForTimeout(800);
    const styles = await page.locator('#foundation,#together,#foundation .scroll-stage,#together .scroll-stage').evaluateAll(nodes=>nodes.map(el=>({
      class:el.className,background:getComputedStyle(el).backgroundColor,border:getComputedStyle(el).borderTopWidth,before:getComputedStyle(el,'::before').display,after:getComputedStyle(el,'::after').display
    })));
    assert.ok(styles.every(s=>s.background === 'rgba(0, 0, 0, 0)' && s.border === '0px' && s.before === 'none' && s.after === 'none'),JSON.stringify(styles));
    assert.equal(await page.locator('.continuous-backdrop').evaluate(el=>getComputedStyle(el).position),'fixed');
    await page.screenshot({path:`screenshots/foundation-together-seam-${width}.png`});
    results.push({width,styles});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-foundation-together-seam.json',import.meta.url),JSON.stringify(results,null,2));
  console.log('PASS: desktop/mobile halfway transition has no section or sticky-stage surface, border or pseudo-element seam.');
} finally { await browser.close(); }
