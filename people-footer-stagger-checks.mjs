import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium} = createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const delays = (page,selectors) => page.evaluate(selectors => selectors.map(selector => ({selector,delays:document.querySelector(selector).getAnimations().map(animation => animation.effect.getTiming().delay)})),selectors);
const jump = async (page,selector) => {
  await page.evaluate(selector => scrollTo({top:document.querySelector(selector).getBoundingClientRect().top + scrollY,behavior:'instant'}),selector);
};
try {
  for (const width of [1440,390]) for (const motion of ['no-preference','reduce']) {
    const page = await browser.newPage({viewport:{width,height:900},reducedMotion:motion});
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    await page.goto(new URL('./index.html',import.meta.url).href);
    await jump(page,'#people');
    const people = ['#people h2','#people .copy','#people .contributor.is-current','#people .contributor.is-current .name-art','#people .contributor.is-current h3','#people .contributor.is-current p'];
    if (motion === 'no-preference') {
      await page.waitForFunction(() => document.querySelector('#people .contributor.is-current p').getAnimations().some(a => a.effect.getTiming().delay === 1140));
      const initial = await delays(page,people);
      assert.deepEqual(initial.map(item => Math.max(...item.delays)),[0,300,600,780,960,1140]);
      if (width > 900) {
        await page.locator('[data-contributor-next]').click();
        const content = await delays(page,people.slice(2));
        assert.deepEqual(content.map(item => Math.max(...item.delays)),[80,260,440,620],'Every card change staggers portrait, name and role');
      }
    } else {
      assert.ok((await delays(page,people)).every(item => item.delays.length === 0));
    }
    await jump(page,'#thank-you');
    const ending = ['.finale-main .eyebrow','.finale-main h2','.finale-main p:not(.eyebrow)'];
    if (motion === 'no-preference') {
      await page.waitForFunction(() => document.querySelector('.finale-main p:not(.eyebrow)').getAnimations().some(a => a.effect.getTiming().delay === 560));
      assert.deepEqual((await delays(page,ending)).map(item => Math.max(...item.delays)),[0,280,560]);
    } else assert.ok((await delays(page,ending)).every(item => item.delays.length === 0));
    await jump(page,'.footer');
    const footer = ['.footer-brand','.footer-right > a','.footer-right > span'];
    if (motion === 'no-preference') {
      await page.waitForFunction(() => document.querySelector('.footer-right > span').getAnimations().some(a => a.effect.getTiming().delay === 440));
      assert.deepEqual((await delays(page,footer)).map(item => Math.max(...item.delays)),[0,220,440]);
      await page.locator('[data-pause]').click();
      assert.ok((await delays(page,footer)).every(item => item.delays.length === 0));
    } else assert.ok((await delays(page,footer)).every(item => item.delays.length === 0));
    assert.deepEqual(errors,[]);
    console.log(`PASS actual people, card-change, ending and footer stagger: ${width}px ${motion}`);
    await page.close();
  }
} finally {await browser.close();}
