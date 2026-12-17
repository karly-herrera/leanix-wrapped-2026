import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const definitions = [['foundation','.foundation-card'],['together','.team-stat'],['people','.contributor'],['access','.access-stat'],['releases','.release-item']];
const results = [];
try {
  for (const [width,motion] of [[1440,'no-preference'],[390,'no-preference'],[1440,'reduce'],[390,'reduce']]) {
    const page = await browser.newPage({viewport:{width,height:900},reducedMotion:motion});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.stack));
    await page.goto('http://127.0.0.1:4174/');
    await page.waitForSelector('.ui5-carousel-pagination');
    const controls = [];
    for (const [id,selector] of definitions) {
      const scene = page.locator(`#${id}`);
      await scene.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
      await page.waitForTimeout(700);
      const count = await scene.locator(selector).count();
      const navigation = scene.locator('.ui5-carousel-pagination');
      assert.equal(await navigation.locator('.ui5-carousel-arrow:visible').count(),2);
      assert.equal(await navigation.locator('.ui5-page-dot').count(),count);
      assert.equal(await navigation.locator('.ui5-page-dot[aria-current="true"]').count(),1);
      await page.mouse.move(0,0);
      const style = await navigation.locator('.ui5-carousel-arrow').first().evaluate(el=>({width:el.offsetWidth,height:el.offsetHeight,radius:getComputedStyle(el).borderRadius,color:getComputedStyle(el).color,background:getComputedStyle(el).backgroundColor,stroke:parseFloat(getComputedStyle(el.querySelector('svg')).strokeWidth),path:el.querySelector('path').getAttribute('d'),title:el.title}));
      assert.ok(style.width >= 36 && style.width === style.height && style.radius === '50%' && style.title.length > 0,JSON.stringify({id,width,style}));
      assert.equal(style.path,'M15 5 8 12 15 19');
      assert.equal(style.background,'rgb(255, 255, 255)');
      assert.equal(style.color,'rgb(0, 0, 0)');
      assert.equal(style.stroke,3);
      assert.equal(style.width,width >= 1200 ? 44 : 36);
      await navigation.locator('.ui5-carousel-arrow').first().hover();
      const hover = await navigation.locator('.ui5-carousel-arrow').first().evaluate(el=>({background:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color}));
      assert.notEqual(hover.background,style.background);
      assert.equal(hover.background,'rgb(0, 112, 242)');
      assert.equal(hover.color,'rgb(255, 255, 255)');
      await page.mouse.move(0,0);
      const accessible = await navigation.locator('.ui5-page-dot').evaluateAll(nodes=>nodes.every(node=>node.getAttribute('aria-label') && document.getElementById(node.getAttribute('aria-controls'))));
      assert.ok(accessible);
      await navigation.locator('.ui5-page-dot').last().click();
      await page.waitForFunction(({id,index})=>document.getElementById(id).dataset.scrollCard === String(index),{id,index:count - 1});
      assert.equal(await navigation.locator('.ui5-page-dot[aria-current="true"]').getAttribute('aria-label'),`Go to page ${count} of ${count}`);
      await navigation.locator('.ui5-page-dot[aria-current="true"]').focus();
      await page.keyboard.press('Home');
      await page.waitForFunction(id=>document.getElementById(id).dataset.scrollCard === '0',id);
      assert.equal(await navigation.locator('.ui5-page-dot[aria-current="true"]').getAttribute('aria-label'),`Go to page 1 of ${count}`);
      await page.keyboard.press('End');
      await page.waitForFunction(({id,index})=>document.getElementById(id).dataset.scrollCard === String(index),{id,index:count - 1});
      await navigation.locator('.ui5-carousel-arrow').first().click();
      await page.waitForFunction(({id,index})=>document.getElementById(id).dataset.scrollCard === String(index),{id,index:count - 2});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false);
      controls.push({id,count,style,dotsAndKeyboard:'PASS'});
      if (id === 'foundation' && motion === 'reduce') await navigation.screenshot({path:`screenshots/ui5-carousel-controls-${width}.png`});
    }
    assert.deepEqual(errors,[]);
    results.push({width,motion,controls});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-ui5-carousel-controls.json',import.meta.url),JSON.stringify(results,null,2));
  console.log('PASS: 4 responsive/motion cases, all 5 UI5-style pagers, chevrons, active dots, direct selection, keyboard and scroll synchronization.');
} finally { await browser.close(); }
