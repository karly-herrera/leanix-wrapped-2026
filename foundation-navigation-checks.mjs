import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const results = [];
const metrics = ['35.7%','13','81','30','215','128','196','511','39','74','16','5','3,098','568','438'];
try {
  for (const [width,height] of [[1440,1000],[1280,900],[1024,768],[920,800]]) {
    for (const motion of ['no-preference','reduce']) {
      const page = await browser.newPage({viewport:{width,height},reducedMotion:motion});
      const errors = []; page.on('pageerror',error => errors.push(error.message));
      await page.goto('http://127.0.0.1:4174/');
      const run = file => page.evaluate(`(${readFileSync(new URL(file,import.meta.url),'utf8')})()`);
      const checks = {foundation:await run('foundation-card-checks.js'),contributors:await run('contributor-card-checks.js'),releases:await run('release-card-checks.js')};
      for (const check of Object.values(checks)) assert.ok(check.passed,JSON.stringify({width,motion,check}));
      assert.deepEqual(await page.locator('main strong').allTextContents(),metrics);
      const previous = page.locator('[data-foundation-previous]'), next = page.locator('[data-foundation-next]');
      const position = page.locator('[data-foundation-position]');
      await previous.focus(); await page.keyboard.press('Home');
      assert.equal(await position.textContent(),'01 / 03');
      await page.keyboard.press('Enter'); assert.equal(await position.textContent(),'03 / 03');
      await page.keyboard.press('Tab'); assert.equal(await next.evaluate(el => el === document.activeElement),true);
      await page.keyboard.press('Space'); assert.equal(await position.textContent(),'01 / 03');
      await page.keyboard.press('ArrowRight'); assert.equal(await position.textContent(),'02 / 03');
      await page.keyboard.press('ArrowLeft'); assert.equal(await position.textContent(),'01 / 03');
      await page.keyboard.press('End'); assert.equal(await position.textContent(),'03 / 03');
      await page.keyboard.press('Home'); assert.equal(await position.textContent(),'01 / 03');
      assert.equal(await next.evaluate(el => getComputedStyle(el).outlineStyle),'solid');
      assert.equal(await next.evaluate(el => getComputedStyle(el).outlineWidth),'3px');
      const beforeModified = await position.textContent();
      await page.keyboard.press('Alt+ArrowRight'); assert.equal(await position.textContent(),beforeModified);
      await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => !document.querySelector('.foundation-controls').contains(document.activeElement)),true);
      checks.keyboard = 'PASS: native Tab, Enter, Space, arrows, Home/End, focus outline, modifier guard, Tab exit';
      checks.motion = await page.evaluate(async () => {
        const stage = document.querySelector('.foundation-grid'), next = document.querySelector('[data-foundation-next]'), pause = document.querySelector('[data-pause]');
        const active = () => stage.getAnimations().filter(a => a.playState === 'running').length;
        const art = () => [...document.querySelectorAll('#foundation-rays g[class]')].map(el => ({name:getComputedStyle(el).animationName,state:getComputedStyle(el).animationPlayState}));
        next.click(); const browsing = active(); pause.click(); const paused = active(), pausedArt = art();
        next.click(); const pausedBrowsing = active(); pause.click(); next.click(); const resumed = active();
        return {browsing,paused,pausedArt,pausedBrowsing,resumed};
      });
      assert.equal(checks.motion.browsing,motion === 'reduce' ? 0 : 1);
      assert.equal(checks.motion.paused,0); assert.equal(checks.motion.pausedBrowsing,0);
      assert.equal(checks.motion.resumed,motion === 'reduce' ? 0 : 1);
      assert.ok(checks.motion.pausedArt.every(a => motion === 'reduce' ? a.name === 'none' : a.state === 'paused'));
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(() => !document.querySelector('.foundation-grid').getAnimations().some(a => a.playState === 'running'));
      assert.equal(await page.locator('.foundation-grid').evaluate(el => el.getAnimations().filter(a => a.playState === 'running').length),0);
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('#foundation-rays g[class]')].every(el => getComputedStyle(el).animationName === 'none')),true);
      checks.liveReducedMotion = 'PASS';
      checks.interaction = await run('interaction-checks.js'); assert.ok(checks.interaction.passed,JSON.stringify(checks.interaction));
      await page.emulateMedia({reducedMotion:motion});
      for (let index = 0; index < 3; index++) {
        await next.focus(); await page.keyboard.press('Home');
        for (let step = 0; step < index; step++) await next.click();
        await page.waitForFunction(() => !document.querySelector('.foundation-grid').getAnimations().some(a => a.playState === 'running'));
        await page.evaluate(() => {document.activeElement.blur();document.querySelector('.foundation-browser').scrollIntoView({behavior:'instant',block:'center'});});
        const geometry = await page.evaluate(() => {
          const rect = selector => document.querySelector(selector).getBoundingClientRect();
          const card = rect('.foundation-card:not([hidden])'), controls = rect('.foundation-controls'), dock = rect('.story-dock');
          const overlap = r => r.left < dock.right && r.right > dock.left && r.top < dock.bottom && r.bottom > dock.top;
          return {cardOverlap:overlap(card),controlsOverlap:[...document.querySelectorAll('.foundation-step,.foundation-position')].some(el => overlap(el.getBoundingClientRect())),overflow:document.documentElement.scrollWidth > innerWidth,gap:controls.top-card.bottom};
        });
        assert.equal(geometry.cardOverlap,false,JSON.stringify({width,motion,index,geometry}));
        assert.equal(geometry.controlsOverlap,false,JSON.stringify({width,motion,index,geometry}));
        assert.equal(geometry.overflow,false); assert.ok(geometry.gap >= 20);
        await page.locator('.foundation-browser').screenshot({path:`screenshots/foundation-navigation-${width}-${motion}-${index + 1}.png`});
        if (index === 0 && motion === 'reduce') {
          await next.focus();
          await page.screenshot({path:`screenshots/foundation-navigation-layout-${width}.png`});
        }
      }
      assert.deepEqual(errors,[]); results.push({width,height,motion,checks,errors}); await page.close();
    }
  }
  for (const width of [1440,920]) {
    const page = await browser.newPage({viewport:{width,height:1000},javaScriptEnabled:false,reducedMotion:'reduce'});
    await page.goto('http://127.0.0.1:4174/');
    assert.equal(await page.locator('.foundation-card:visible').count(),3);
    assert.equal(await page.locator('.foundation-controls:visible').count(),0);
    assert.deepEqual(await page.locator('main strong').allTextContents(),metrics);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false);
    assert.ok(await page.locator('.foundation-card').evaluateAll(cards => cards.every(card => {
      const c = card.getBoundingClientRect(), value = card.querySelector('strong').getBoundingClientRect(), label = card.querySelector('p').getBoundingClientRect();
      return value.bottom <= label.top && [...card.querySelectorAll('strong,p,small')].every(el => {
        const r = el.getBoundingClientRect();
        return el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1 && r.left >= c.left && r.right <= c.right && r.top >= c.top && r.bottom <= c.bottom;
      });
    })), 'No-JavaScript card-relative typography must remain unclipped');
    await page.locator('.foundation-browser').screenshot({path:`screenshots/foundation-navigation-no-js-${width}.png`});
    results.push({width,noJavaScript:'PASS: all three cards and 15 metrics visible, controls hidden, no overflow'}); await page.close();
  }
  const page = await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  await page.goto('http://127.0.0.1:4174/');
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('.foundation-card:visible').count(),3);
  assert.equal(await page.locator('.foundation-controls:visible').count(),0);
  results.push({print:'PASS: all three cards visible, controls hidden'}); await page.close();
  writeFileSync('screenshots/qa-foundation-navigation.json',JSON.stringify(results,null,2));
  console.log('PASS: 8 desktop normal/reduced-motion runs, 15 unchanged metrics, keyboard/announcements/wraparound, arrows below cards, dock clearance, Pause/Resume/live reduced motion, contributor/release regressions, no-JS at 1440/920 and print.');
} finally { await browser.close(); }
