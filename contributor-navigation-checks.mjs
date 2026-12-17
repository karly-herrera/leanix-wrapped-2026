import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ channel:'chrome', headless:true });
const results = [];
try {
  for (const [width,height] of [[1440,1000],[1280,900],[1024,768],[920,800]]) {
    for (const motion of ['no-preference','reduce']) {
      const page = await browser.newPage({ viewport:{width,height}, reducedMotion:motion });
      const errors = []; page.on('pageerror',error => errors.push(error.message));
      await page.goto('http://127.0.0.1:4174/#people');
      const run = file => page.evaluate(`(${readFileSync(new URL(file,import.meta.url),'utf8')})()`);
      const checks = { contributors:await run('contributor-card-checks.js'), foundation:await run('foundation-card-checks.js'), releases:await run('release-card-checks.js') };
      for (const check of Object.values(checks)) assert.ok(check.passed,JSON.stringify({width,motion,check}));
      const previous = page.locator('[data-contributor-previous]'), next = page.locator('[data-contributor-next]');
      const position = page.locator('[data-contributor-position]');
      await previous.focus(); await page.keyboard.press('Home');
      await page.keyboard.press('Enter'); assert.equal(await position.textContent(),'03 / 03');
      await page.keyboard.press('Tab'); assert.equal(await next.evaluate(el => el === document.activeElement),true);
      await page.keyboard.press('Space'); assert.equal(await position.textContent(),'01 / 03');
      await page.keyboard.press('ArrowRight'); assert.equal(await position.textContent(),'02 / 03');
      await page.keyboard.press('ArrowLeft'); assert.equal(await position.textContent(),'01 / 03');
      await page.keyboard.press('End'); assert.equal(await position.textContent(),'03 / 03');
      await page.keyboard.press('Home'); assert.equal(await position.textContent(),'01 / 03');
      assert.equal(await next.evaluate(el => getComputedStyle(el).outlineStyle),'solid');
      assert.equal(await next.evaluate(el => getComputedStyle(el).outlineWidth),'3px');
      await page.keyboard.press('Alt+ArrowRight'); assert.equal(await position.textContent(),'01 / 03');
      await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => !document.querySelector('.contributor-browser').contains(document.activeElement)),true);
      checks.keyboard = 'PASS: Tab Previous→Next→exit, Enter/Space, Left/Right, Home/End, wraparound, 3px focus, modifier guard';
      checks.motion = await page.evaluate(() => {
        const stage = document.querySelector('.contributors'), next = document.querySelector('[data-contributor-next]'), pause = document.querySelector('[data-pause]');
        const active = () => stage.getAnimations().filter(a => a.playState === 'running').length;
        next.click(); const browsing = active(); pause.click(); const paused = active();
        next.click(); const pausedBrowsing = active(); pause.click(); next.click(); const resumed = active();
        return {browsing,paused,pausedBrowsing,resumed};
      });
      assert.deepEqual(checks.motion,{browsing:motion === 'reduce' ? 0 : 1,paused:0,pausedBrowsing:0,resumed:motion === 'reduce' ? 0 : 1});
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(() => !document.querySelector('.contributors').getAnimations().some(a => a.playState === 'running'));
      assert.equal(await page.locator('.contributors').evaluate(el => el.getAnimations().filter(a => a.playState === 'running').length),0);
      checks.interaction = await run('interaction-checks.js'); assert.ok(checks.interaction.passed,JSON.stringify(checks.interaction));
      await page.emulateMedia({reducedMotion:motion});
      checks.fronts = [];
      for (let index = 0; index < 3; index++) {
        await next.focus(); await page.keyboard.press('Home');
        for (let step = 0; step < index; step++) await next.click();
        await page.waitForFunction(() => !document.querySelector('.contributors').getAnimations().some(a => a.playState === 'running'));
        await page.evaluate(() => {document.activeElement.blur();document.querySelector('.contributor-browser').scrollIntoView({behavior:'instant',block:'center'});});
        const geometry = await page.evaluate(() => {
          const card = document.querySelector('.contributor:not([hidden])'), c = card.getBoundingClientRect(), controls = document.querySelector('.contributor-browser-controls'), r = controls.getBoundingClientRect(), dock = document.querySelector('.story-dock').getBoundingClientRect();
          const overlap = a => a.left < dock.right && a.right > dock.left && a.top < dock.bottom && a.bottom > dock.top;
          const controlStyle = getComputedStyle(controls);
          return {name:card.querySelector('h3').textContent, cardOverlap:overlap(c),controlsOverlap:[...document.querySelectorAll('.contributor-step,.contributor-position')].some(el => overlap(el.getBoundingClientRect())),overflow:document.documentElement.scrollWidth > innerWidth,gap:r.top-c.bottom,centerOffset:Math.abs((r.left+r.right-c.left-c.right)/2),panelBackground:controlStyle.backgroundColor,panelBorder:controlStyle.borderTopWidth,arrows:[...document.querySelectorAll('.contributor-step')].map(el => {const s = getComputedStyle(el),r = el.getBoundingClientRect();return {radius:s.borderRadius,width:r.width,height:r.height};}),text:[...card.querySelectorAll('h3,p')].map(el => {const r=el.getBoundingClientRect();return {text:el.textContent,clipped:el.scrollWidth > el.clientWidth+1 || el.scrollHeight > el.clientHeight+1,outside:r.left < c.left || r.right > c.right || r.top < c.top || r.bottom > c.bottom};})};
        });
        assert.equal(geometry.cardOverlap,false,JSON.stringify({width,motion,geometry}));
        assert.equal(geometry.controlsOverlap,false,JSON.stringify({width,motion,geometry}));
        assert.equal(geometry.overflow,false); assert.equal(geometry.gap,24); assert.ok(geometry.centerOffset < 1);
        assert.equal(geometry.panelBackground,'rgba(0, 0, 0, 0)'); assert.equal(geometry.panelBorder,'0px');
        assert.ok(geometry.arrows.every(a => a.radius === '50%' && a.width === 48 && a.height === 48));
        assert.ok(geometry.text.every(t => !t.clipped && !t.outside));
        checks.fronts.push(geometry);
        const box = await page.locator('.contributor-browser').boundingBox();
        await page.screenshot({path:`screenshots/contributor-navigation-${width}-${motion}-${index + 1}.png`,clip:{x:box.x-10,y:box.y-10,width:box.width+70,height:box.height+20}});
        if (index === 0 && motion === 'reduce') {
          await next.focus(); await page.screenshot({path:`screenshots/contributor-navigation-layout-${width}.png`});
        }
      }
      checks.layout = await run('browser-checks.js');
      assert.equal(checks.layout.overflow,false); assert.deepEqual(checks.layout.metricFailures,[]); assert.deepEqual(checks.layout.contrastFailures,[]);
      assert.deepEqual(errors,[]); results.push({width,height,motion,checks,errors}); await page.close();
    }
  }
  for (const width of [1440,920]) {
    const page = await browser.newPage({viewport:{width,height:1000},javaScriptEnabled:false,reducedMotion:'reduce'});
    await page.goto('http://127.0.0.1:4174/#people');
    assert.equal(await page.locator('.contributor:visible').count(),3);
    assert.equal(await page.locator('.contributor-browser-controls:visible').count(),0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false);
    assert.ok(await page.locator('.contributor-portrait').evaluateAll(images => images.every(image => image.complete && image.naturalWidth === 510)));
    results.push({width,noJavaScript:'PASS: all three authentic portraits/names/roles visible, controls hidden, no overflow'}); await page.close();
  }
  const page = await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  await page.goto('http://127.0.0.1:4174/#people'); await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('.contributor:visible').count(),3);
  assert.equal(await page.locator('.contributor-browser-controls:visible').count(),0);
  results.push({print:'PASS: all contributors visible, unusable controls hidden'}); await page.close();
  writeFileSync('screenshots/qa-contributor-navigation.json',JSON.stringify(results,null,2));
  console.log('PASS: 8 desktop normal/reduced-motion runs, all contributor fronts, matching arrows 24px below cards, keyboard/focus/tab exit, Pause/live reduced motion, foundation/release regressions, no-JS and print.');
} finally { await browser.close(); }
