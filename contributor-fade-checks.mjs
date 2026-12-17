import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });

try {
  for (const [width, height] of [[1440, 1100], [920, 900], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'no-preference' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      window.contributorMotion = [];
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (frames, options) {
        if (this.closest('#people') && !this.closest('.slide-ghost')) window.contributorMotion.push({
          card: this.classList.contains('contributor'),
          child: !!this.closest('.contributor') && !this.classList.contains('contributor'),
          tag: this.tagName,
          cardId: this.closest('.contributor')?.id,
          sticker: this.classList.contains('team-transfer'),
          frames,
          duration: options.duration,
          delay: options.delay || 0,
        });
        return animate.call(this, frames, options);
      };
    });
    await page.goto(new URL('./index.html', import.meta.url).href);
    await page.evaluate(() => document.fonts.ready);
    const step = await page.locator('#people').evaluate(section => {
      const step = parseFloat(section.querySelector('.scroll-stage').style.minHeight);
      window.scrollTo({ top: section.getBoundingClientRect().top + scrollY, behavior: 'instant' });
      return step;
    });
    await page.waitForFunction(() => window.contributorMotion.some(motion => motion.card));
    const offsets = [];
    for (const delay of [20, 140, 160, 320]) {
      await page.waitForTimeout(delay);
      offsets.push(await page.locator('#people .contributor:visible:not(.slide-ghost)').evaluate(card => {
        const bounds = card.getBoundingClientRect();
        return ['.name-art', 'h3', 'p', '.contributor-rail'].map(selector => {
          const node = card.querySelector(selector);
          const rect = node.getBoundingClientRect();
          return { x: rect.x - bounds.x, y: rect.y - bounds.y, transform: getComputedStyle(node).transform };
        });
      }));
    }
    for (const offset of offsets.slice(1)) assert.deepEqual(offset, offsets[0], 'Portrait, name and role must not bounce during the fade');
    assert.equal(await page.locator('#people .contributor:visible:not(.slide-ghost)').evaluate(card => getComputedStyle(card).opacity), '1');

    for (let index = 1; index < 6; index++) {
      await page.mouse.wheel(0, step);
      await page.waitForFunction(index => document.querySelector('#people').dataset.scrollCard === String(index), index);
      await page.waitForTimeout(650);
      assert.equal(await page.locator('#people .contributor:visible:not(.slide-ghost)').count(), 1);
      const foreground = await page.locator('#people .contributor-browser').evaluate(node => ({ translate: getComputedStyle(node).translate, scale: getComputedStyle(node).scale }));
      assert.equal(foreground.translate, 'none');
      assert.equal(foreground.scale, '1');
    }
    const motion = await page.evaluate(() => window.contributorMotion);
    assert.ok(motion.filter(entry => entry.card).length >= 6, 'Every contributor card gets a complete fade');
    assert.ok(motion.filter(entry => entry.card).every(entry => entry.duration === 560));
    assert.ok(motion.filter(entry => !entry.sticker).every(entry => entry.frames.every(frame => !('transform' in frame) && !('translate' in frame) && !('scale' in frame) && !('filter' in frame))), 'Only the sticker may move; card and information remain opacity-only');
    const cardIds = new Set(motion.filter(entry => entry.card).map(entry => entry.cardId));
    for (const cardId of cardIds) {
      const children = motion.filter(entry => entry.cardId === cardId && entry.child && !entry.sticker);
      assert.ok(children.some(entry => entry.tag === 'H3' && entry.delay === 140 && entry.duration === 420), 'Name fades first');
      assert.ok(children.some(entry => entry.tag === 'P' && entry.delay === 280 && entry.duration === 420), 'Title fades after the name');
      assert.ok(children.every(entry => entry.tag === 'H3' || entry.tag === 'P'), 'Portrait and rail do not animate independently');
    }
    const stickers = motion.filter(entry => entry.sticker);
    assert.ok(stickers.length > 0 && stickers.every(entry => entry.cardId === 'designer-jan' && entry.duration === 1800), 'Jan retains his original sticker entrance');
    await page.mouse.wheel(0, -step);
    await page.waitForFunction(() => document.querySelector('#people').dataset.scrollCard === '4');
    assert.equal(await page.locator('#designer-jan').evaluate(card => card.getAnimations({ subtree: true }).length), 0, 'Leaving Jan cancels the sticker and text animations');
    await page.waitForTimeout(120);
    await page.mouse.wheel(0, step);
    await page.waitForFunction(() => document.querySelector('#people').dataset.scrollCard === '5' && document.querySelector('#designer-jan .team-transfer').getAnimations().length > 0);
    assert.ok(await page.evaluate(count => window.contributorMotion.filter(entry => entry.sticker).length > count, stickers.length), 'Jan’s sticker replays on returning to his card');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await page.locator('#people .contributor:visible').evaluate(card => card.getAnimations({ subtree: true }).length), 0);
    assert.deepEqual(errors, []);
    console.log(`PASS ${width}px: six card fades, staggered names/titles without bouncing, Jan’s sticker, reduced motion`);
    await page.close();
  }

  const cancellation = await browser.newPage({ viewport: { width: 1440, height: 1100 }, reducedMotion: 'no-preference' });
  await cancellation.goto(new URL('./index.html', import.meta.url).href);
  const cancellationStep = await cancellation.locator('#people').evaluate(section => {
    window.scrollTo({ top: section.getBoundingClientRect().top + scrollY, behavior: 'instant' });
    return parseFloat(section.querySelector('.scroll-stage').style.minHeight);
  });
  await cancellation.waitForFunction(() => document.querySelector('#people .contributor:not([hidden])').getAnimations().length > 0);
  await cancellation.emulateMedia({ reducedMotion: 'reduce' });
  await cancellation.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await cancellation.locator('#people .contributor:visible').evaluate(card => card.getAnimations({ subtree: true }).length), 0);
  assert.equal(await cancellation.locator('#people .contributor:visible').evaluate(card => getComputedStyle(card).opacity), '1');
  await cancellation.emulateMedia({ reducedMotion: 'no-preference' });
  await cancellation.mouse.wheel(0, cancellationStep);
  await cancellation.waitForFunction(() => document.querySelector('#people').dataset.scrollCard === '1' && document.querySelector('#people .contributor:not([hidden])').getAnimations().length > 0);
  await cancellation.emulateMedia({reducedMotion:'reduce'});
  await cancellation.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await cancellation.locator('#people .contributor:visible').evaluate(card => card.getAnimations({ subtree: true }).length), 0);
  assert.equal(await cancellation.locator('#people .contributor:visible').evaluate(card => getComputedStyle(card).opacity), '1');
  console.log('PASS: live reduced-motion changes cancel an in-progress fade without hiding content');
  await cancellation.close();

  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(new URL('./index.html', import.meta.url).href);
    await page.locator('#people').evaluate(section => window.scrollTo({ top: section.getBoundingClientRect().top + scrollY, behavior: 'instant' }));
    await page.waitForTimeout(100);
    assert.equal(await page.locator('#people .contributor:visible').evaluate(card => card.getAnimations({ subtree: true }).length), 0);
    assert.equal(await page.locator('#people .contributor:visible').evaluate(card => getComputedStyle(card).opacity), '1');
    console.log(`PASS ${width}px: reduced motion shows the complete card immediately`);
    await page.close();
  }
} finally {
  await browser.close();
}
