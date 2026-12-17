import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];
const cases = [[1440,900],[1920,1080],[2560,1440],[3440,900],[3840,2160],[1920,600],[920,600],[768,900],[600,900],[390,844],[320,740]];

try {
  for (const [width,height] of cases) {
    const page = await browser.newPage({ viewport: { width,height }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(new URL('./index.html', import.meta.url).href);
    await page.waitForFunction(() => document.querySelector('.hero-emblem').classList.contains('box-open'));
    await page.evaluate(() => document.fonts.ready);
    const geometry = await page.locator('.hero-emblem').evaluate(box => {
      const bounds = node => { const rect = node.getBoundingClientRect(); return { left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom }; };
      const layers = ['.box-interior','.box-shell','.box-logos','.box-front','.box-trigger'].map(selector => box.querySelector(selector)).filter(Boolean).map(node => Number(getComputedStyle(node).zIndex));
      const badges = [...box.querySelectorAll('.box-badge')].map(badge => {
        const x = (badge.offsetLeft + badge.offsetWidth / 2) / box.clientWidth * 280;
        const top = badge.offsetTop / box.clientHeight * 280;
        const bottom = (badge.offsetTop + badge.offsetHeight) / box.clientHeight * 280;
        const rim = x <= 140 ? 88 + (x - 23) * 68 / 117 : 156 - (x - 140) * 68 / 117;
        return { brand:badge.dataset.brand,x,top,bottom,rim };
      });
      return {
        box:bounds(box),lid:bounds(box.querySelector('.box-lid')),front:bounds(box.querySelector('.box-front')),prompt:box.querySelector('.box-prompt') ? bounds(box.querySelector('.box-prompt')) : null,
        layers,badges,overflow:getComputedStyle(box.querySelector('.box-shell')).overflow,
        pageOverflow:document.documentElement.scrollWidth > innerWidth,
      };
    });
    for (const [name,bounds] of Object.entries(geometry).filter(([name]) => ['box','lid','front','prompt'].includes(name))) {
      if (!bounds) continue;
      assert.ok(bounds.left >= 0 && bounds.right <= width && bounds.top >= 0 && bounds.bottom <= height, `${width}×${height} ${name} must remain fully in the viewport: ${JSON.stringify(bounds)}`);
    }
    assert.deepEqual(geometry.layers,geometry.layers.length === 5 ? [1,2,3,4,5] : [1,2,3,4]);
    if (width >= 1440) assert.ok(width - geometry.box.right >= 64, 'Large-screen box must have extra right-side breathing room');
    assert.equal(geometry.overflow,'visible');
    assert.equal(geometry.pageOverflow,false);
    assert.equal(geometry.badges.length,3);
    for (const badge of geometry.badges) {
      assert.ok(badge.top < badge.rim - 10 && badge.bottom >= badge.rim - 2, `${badge.brand} must peek out with its lower edge behind the front rim`);
    }
    assert.deepEqual(errors,[]);
    if ([1440,3440,390].includes(width)) await page.screenshot({ path:`screenshots/header-box-depth-${width}.png` });
    results.push({ width,height,geometry });
    console.log(`PASS ${width}×${height}: fully visible lifted lid/box/prompt, three badges inside the rim`);
    await page.close();
  }

  for (const [width,height] of [[1440,900],[3440,900]]) {
    const page = await browser.newPage({ viewport:{width,height},reducedMotion:'no-preference' });
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.waitForFunction(() => document.querySelector('.hero-emblem').classList.contains('box-open'));
    const front = await page.locator('.box-front').evaluate(node => ({ opacity:getComputedStyle(node).opacity,animations:node.getAnimations().length }));
    assert.deepEqual(front,{opacity:'1',animations:0},'Front faces stay opaque during the badge entrance');
    await page.waitForTimeout(2200);
    assert.equal(await page.locator('.box-confetti').count(),0);
    const before = await page.evaluate(() => scrollY);
    if (await page.locator('.box-trigger').count()) {
      await page.locator('.box-trigger').focus();
      await page.keyboard.press('Enter');
      assert.equal(await page.locator('.box-confetti i').count(),40);
    }
    assert.equal(await page.evaluate(() => scrollY),before);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(() => document.querySelector('.box-confetti')?.classList.contains('static'));
    assert.equal(await page.locator('.box-confetti i').count(),8);
    console.log(`PASS ${width}px: opaque front during animation, keyboard replay, live reduced motion`);
    await page.close();
  }

  const noJS = await browser.newPage({viewport:{width:1920,height:1080},javaScriptEnabled:false});
  await noJS.goto(new URL('./index.html',import.meta.url).href);
  assert.equal(await noJS.locator('.hero-emblem svg:visible').count(),1);
  assert.equal(await noJS.locator('.box-trigger:visible').count(),0);
  await noJS.close();
  writeFileSync(new URL('./screenshots/qa-header-box-depth.json',import.meta.url),JSON.stringify(results,null,2));
} finally {
  await browser.close();
}
