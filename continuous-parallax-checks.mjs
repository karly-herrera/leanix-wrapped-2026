import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const results = [];
try {
  for (const [width,height,motion] of [[1440,900,'no-preference'],[920,600,'no-preference'],[390,844,'no-preference'],[1440,900,'reduce']]) {
    const page = await browser.newPage({viewport:{width,height},reducedMotion:motion});
    const errors = [];
    page.on('pageerror',error => errors.push(error.stack));
    await page.goto('http://127.0.0.1:4174/');
    await page.waitForTimeout(2500);
    assert.equal(await page.locator('.continuous-backdrop').count(),1);
    assert.equal(await page.locator('.continuous-backdrop').evaluate(el => getComputedStyle(el).position),'fixed');
    const surfaces = await page.locator('#story > section').evaluateAll(nodes => nodes.map(el => ({
      id:el.id,background:getComputedStyle(el).backgroundColor,image:getComputedStyle(el).backgroundImage,border:getComputedStyle(el).borderBottomWidth,before:getComputedStyle(el,'::before').display
    })));
    assert.ok(surfaces.every(s => s.background === 'rgba(0, 0, 0, 0)' && s.image === 'none' && s.border === '0px' && s.before === 'none'),JSON.stringify(surfaces));
    assert.ok(await page.locator('.scroll-stage').evaluateAll(nodes => nodes.every(el => getComputedStyle(el,'::before').display === 'none' && getComputedStyle(el,'::after').display === 'none')), 'Sticky stages must not introduce their own matte/background seams');
    assert.equal(await page.locator('#story .component-goop,#story .access-ribbons,#story .together-arcs,#story .release-atmosphere').count(),0,'Section-local backgrounds must be relocated');
    assert.ok(await page.locator('.continuous-scene-art > svg').evaluateAll(nodes => nodes.every(node => getComputedStyle(node).maskImage === 'none')), 'Blob artwork must not be erased by radial masks');
    const scene = page.locator('#foundation');
    await scene.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
    await page.waitForTimeout(700);
    const readDepth = () => page.evaluate(() => ({y:scrollY,backdropTop:document.querySelector('.continuous-backdrop').getBoundingClientRect().top,background:getComputedStyle(document.querySelector('[data-scene-art="foundation"]')).transform,depth:parseFloat(document.querySelector('#foundation').style.getPropertyValue('--card-depth-y')),layers:[...document.querySelectorAll('.continuous-scene-art')].map(el=>({id:el.dataset.sceneArt,opacity:Number(el.style.opacity),transform:getComputedStyle(el).transform}))}));
    const before = await readDepth();
    await page.mouse.move(width/2,height/2);
    await page.mouse.wheel(0,350);
    await page.waitForTimeout(450);
    const during = await readDepth();
    assert.equal(during.backdropTop,0);
    assert.ok(await page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue('--ambient-strength'))) >= .29, 'The underlying blobs must remain visible between scene blends');
    assert.ok(during.y > before.y,JSON.stringify({width,motion,before,during}));
    if (motion === 'no-preference') {
      assert.notEqual(during.background,before.background,'Background must respond at a different rate from page scrolling');
      assert.notEqual(during.depth,0,'Pinned content needs visible scroll-linked foreground motion');
      assert.equal(new Set(during.layers.map(layer=>layer.transform)).size,1,'Background layers must share the same position, not slide across one another');
    } else assert.equal(during.depth,0);
    await page.waitForTimeout(800);
    if (width === 1440 && motion === 'no-preference') await page.screenshot({path:'screenshots/continuous-parallax-foundation.png'});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false);
    assert.deepEqual(errors,[]);
    results.push({width,height,motion,surfaces,before,during});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-continuous-parallax.json',import.meta.url),JSON.stringify(results,null,2));
  console.log(`PASS: ${results.length} continuous-background/depth cases, transparent section boundaries, fixed artwork, no independently sliding panels.`);
} finally { await browser.close(); }
