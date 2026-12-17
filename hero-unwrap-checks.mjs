import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium} = createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  for (const [width,motion,javaScriptEnabled] of [[1440,'no-preference',true],[1440,'reduce',true],[390,'reduce',true],[390,'reduce',false]]) {
    const page = await browser.newPage({viewport:{width,height:900},reducedMotion:motion,javaScriptEnabled});
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    await page.goto(new URL('./index.html',import.meta.url).href);
    const link = page.locator('.hero-center .start-link');
    assert.equal(await page.locator('.hero-emblem').count(),1);
    assert.equal(await page.locator('.hero-sub').count(),1);
    assert.ok((await page.locator('.hero-sub').textContent()).includes('This is our year, by design.'));
    const box = await page.locator('.hero-emblem').boundingBox();
    assert.equal(await link.getAttribute('href'),'#foundation');
    const title = await page.locator('#hero-title').boundingBox();
    const button = await link.boundingBox();
    assert.ok(button.y >= title.y + title.height,'Unwrap button sits below the main title');
    const subline = await page.locator('.hero-sub').boundingBox();
    assert.ok(subline.y >= title.y + title.height && button.y >= subline.y + subline.height,'Subline sits between the title and button');
    assert.ok(box.x >= title.x + title.width || box.y + box.height <= title.y,'Restored box does not overlap the title');
    assert.ok(button.height >= 44 && button.y + button.height <= 900,'Button is usable and visible in the opening viewport');
    await page.screenshot({path:`screenshots/hero-unwrap-${width}-${motion}-${javaScriptEnabled}.png`});
    if (javaScriptEnabled) {
      assert.equal(await page.locator('.box-logos:visible').count(),0);
      await page.locator('.box-trigger').click();
      assert.equal(await page.locator('.box-confetti i').count(),motion === 'reduce' ? 8 : 40);
      assert.equal(await page.locator('.hero-emblem.box-open').count(),1);
      assert.deepEqual(await page.locator('.box-badge').evaluateAll(nodes => nodes.map(node => node.dataset.brand)),['figma','storybook','ui5']);
      assert.equal(await page.locator('.box-logos:visible').count(),1);
      assert.equal(await page.locator('.box-front:visible').count(),1,'Box faces cover the lower edges of the logo cards');
      assert.ok(await page.locator('.hero-emblem').evaluate(node => Number(getComputedStyle(node.querySelector('.box-front')).zIndex) > Number(getComputedStyle(node.querySelector('.box-logos')).zIndex)),'Logos are tucked behind the foreground rim');
      if (motion === 'no-preference') await page.waitForFunction(() => !document.querySelector('.box-confetti'));
      assert.equal(await page.locator('.box-badge:visible').count(),3,'Brand logos remain hanging out after confetti settles');
      assert.equal(await page.locator('.box-badge').evaluateAll(nodes => nodes.reduce((count,node) => count + node.getAnimations().length,0)),0,'Logo pop-out is finite or static in reduced motion');
      await page.screenshot({path:`screenshots/box-brand-logos-${width}-${motion}.png`});
      await page.locator('.box-trigger').press('Enter');
      assert.equal(await page.locator('.box-confetti i').count(),motion === 'reduce' ? 8 : 40);
    } else assert.equal(await page.locator('.box-trigger:visible').count(),0);
    await link.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => location.hash === '#foundation' && Math.abs(document.querySelector('#foundation').getBoundingClientRect().top) < 100);
    assert.deepEqual(errors,[]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false);
    console.log(`PASS hero unwrap button: ${width}px, ${motion}, JS ${javaScriptEnabled}`);
    await page.close();
  }
} finally {await browser.close();}
