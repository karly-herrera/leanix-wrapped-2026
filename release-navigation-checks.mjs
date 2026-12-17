import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']});
const results = [], backgrounds = [];
try {
  for (const [width,height] of [[1440,1000],[1280,900],[1024,768],[920,800]]) {
    for (const motion of ['no-preference','reduce']) {
      const page = await browser.newPage({viewport:{width,height},reducedMotion:motion});
      console.log(`Checking release navigation: ${width}×${height} ${motion}`);
      const errors = []; page.on('pageerror',error => errors.push(error.message));
      await page.goto('http://127.0.0.1:4174/#releases');
      assert.equal(await page.locator('.foundation-intro .copy').count(),0);
      assert.equal(await page.locator('#foundation-title').textContent(),'New buildingblocks.Shared ground.');
      const run = file => page.evaluate(`(${readFileSync(new URL(file,import.meta.url),'utf8')})()`);
      const checks = {releases:await run('release-card-checks.js'),foundation:await run('foundation-card-checks.js'),contributors:await run('contributor-card-checks.js')};
      for (const check of Object.values(checks)) assert.ok(check.passed,JSON.stringify({width,motion,check}));
      const previous = page.locator('[data-release-previous]'), next = page.locator('[data-release-next]'), position = page.locator('[data-release-position]');
      await previous.focus(); await page.keyboard.press('Home'); await page.keyboard.press('Enter');
      assert.equal(await position.textContent(),'05 / 05');
      await page.keyboard.press('Tab'); assert.equal(await next.evaluate(el => el === document.activeElement),true);
      await page.keyboard.press('Space'); assert.equal(await position.textContent(),'01 / 05');
      await page.keyboard.press('ArrowRight'); assert.equal(await position.textContent(),'02 / 05');
      await page.keyboard.press('ArrowLeft'); assert.equal(await position.textContent(),'01 / 05');
      await page.keyboard.press('End'); assert.equal(await position.textContent(),'05 / 05');
      await page.keyboard.press('Home'); assert.equal(await position.textContent(),'01 / 05');
      assert.equal(await next.evaluate(el => getComputedStyle(el).outlineStyle),'solid');
      assert.equal(await next.evaluate(el => getComputedStyle(el).outlineWidth),'3px');
      await page.keyboard.press('Alt+ArrowRight'); assert.equal(await position.textContent(),'01 / 05');
      await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => !document.querySelector('.release-browser').contains(document.activeElement)),true);
      await next.focus();await page.keyboard.press('Home');
      await next.click();assert.equal(await position.textContent(),'02 / 05');
      checks.keyboard = 'PASS: Tab Previous→Next→exit, Enter/Space, Left/Right, Home/End, wraparound, focus and modifier guard';
      checks.motion = await page.evaluate(() => {
        const stage = document.querySelector('.release-grid'), next = document.querySelector('[data-release-next]'), pause = document.querySelector('[data-pause]');
        const active = () => stage.getAnimations().filter(a => a.playState === 'running').length;
        next.click(); const browsing = active(); pause.click(); const paused = active(); next.click(); const pausedBrowsing = active(); pause.click(); next.click(); const resumed = active();
        return {browsing,paused,pausedBrowsing,resumed};
      });
      assert.deepEqual(checks.motion,{browsing:motion === 'reduce' ? 0 : 1,paused:0,pausedBrowsing:0,resumed:motion === 'reduce' ? 0 : 1});
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(() => !document.querySelector('.release-grid').getAnimations().some(a => a.playState === 'running'));
      checks.interaction = await run('interaction-checks.js'); assert.ok(checks.interaction.passed,JSON.stringify(checks.interaction));
      await page.emulateMedia({reducedMotion:motion});
      checks.fronts = [];
      for (let index = 0; index < 5; index++) {
        await next.focus(); await page.keyboard.press('Home'); for (let step = 0; step < index; step++) await next.evaluate(el => el.click());
        await page.evaluate(() => document.querySelector('.release-grid').getAnimations().forEach(animation => animation.finish()));
        await page.evaluate(() => {document.activeElement.blur();document.querySelector('.release-browser').scrollIntoView({behavior:'instant',block:'center'});});
        const geometry = await page.evaluate(() => {
          const card = document.querySelector('.release-item:not([hidden])'), c = card.getBoundingClientRect(), controls = document.querySelector('.release-browser-controls'), r = controls.getBoundingClientRect(), dock = document.querySelector('.story-dock').getBoundingClientRect();
          const overlap = a => a.left < dock.right && a.right > dock.left && a.top < dock.bottom && a.bottom > dock.top;
          return {value:card.querySelector('strong').textContent,width:c.width,height:c.height,cardOverlap:overlap(c),controlsOverlap:[...document.querySelectorAll('.release-step,.release-position')].some(el => overlap(el.getBoundingClientRect())),gap:r.top-c.bottom,centerOffset:Math.abs((r.left+r.right-c.left-c.right)/2),panel:getComputedStyle(controls).backgroundColor,panelBorder:getComputedStyle(controls).borderTopWidth,arrows:[...document.querySelectorAll('.release-step')].map(el => {const s = getComputedStyle(el),r=el.getBoundingClientRect();return {radius:s.borderRadius,width:r.width,height:r.height};}),texts:[...card.querySelectorAll('strong,p')].map(el => {const r = el.getBoundingClientRect();return {text:el.textContent,background:getComputedStyle(el).backgroundColor,clipped:el.scrollWidth > el.clientWidth+1 || el.scrollHeight > el.clientHeight+1,outside:r.left < c.left || r.right > c.right || r.top < c.top || r.bottom > c.bottom};}),overflow:document.documentElement.scrollWidth > innerWidth};
        });
        assert.equal(geometry.cardOverlap,false); assert.equal(geometry.controlsOverlap,false); assert.equal(geometry.overflow,false);
        assert.equal(geometry.gap,48); assert.ok(geometry.centerOffset < 1); assert.equal(geometry.panel,'rgba(0, 0, 0, 0)'); assert.equal(geometry.panelBorder,'0px');
        assert.equal(geometry.width,412); assert.equal(geometry.height,412);
        assert.ok(geometry.arrows.every(a => a.radius === '50%' && a.width === 48 && a.height === 48));
        assert.ok(geometry.texts.every(t => !t.clipped && !t.outside && t.background === 'rgba(0, 0, 0, 0)'));
        checks.fronts.push(geometry);
        const stem = `screenshots/release-navigation-${width}-${motion}-${index + 1}`, box = await page.locator('.release-browser').boundingBox();
        await page.screenshot({path:`${stem}.png`,clip:{x:box.x-10,y:box.y-10,width:box.width+60,height:box.height+20},animations:'disabled'});
        if (index === 0 && motion === 'reduce') {await next.focus();await page.screenshot({path:`screenshots/release-navigation-layout-${width}.png`,animations:'disabled'});await page.evaluate(() => document.activeElement.blur());}
        const areas = await page.locator('.release-browser').evaluate(el => {
          const c = el.getBoundingClientRect();
          return [...el.querySelectorAll('.release-item:not([hidden]) strong,.release-item:not([hidden]) p,.release-step svg,[data-release-position]')].map(node => {
            const r = node.getBoundingClientRect(), s = getComputedStyle(node);
            return {text:node.closest('button')?.getAttribute('aria-label') || node.textContent,color:s.color.match(/[\d.]+/g).slice(0,3).map(Number),box:[r.x-c.x,r.y-c.y,r.right-c.x,r.bottom-c.y]};
          });
        });
        const hide = await page.addStyleTag({content:'.release-item strong,.release-item p,.release-position{color:transparent!important;text-shadow:none!important}.release-step svg{visibility:hidden!important}'});
        const backgroundBox = await page.locator('.release-browser').boundingBox();
        await page.screenshot({path:`${stem}-background.png`,clip:backgroundBox,animations:'disabled'});await hide.evaluate(el => el.remove());
        backgrounds.push({width,height,motion,index:index+1,path:`${stem}-background.png`,visual:`${stem}.png`,areas});
      }
      checks.layout = await run('browser-checks.js'); assert.equal(checks.layout.overflow,false);assert.deepEqual(checks.layout.metricFailures,[]);assert.deepEqual(checks.layout.contrastFailures,[]);
      assert.deepEqual(errors,[]); results.push({width,height,motion,checks,errors});await page.close();
    }
  }
  for (const width of [1440,920]) {
    const page = await browser.newPage({viewport:{width,height:1000},javaScriptEnabled:false,reducedMotion:'reduce'});
    await page.goto('http://127.0.0.1:4174/#releases');assert.equal(await page.locator('.release-item:visible').count(),5);assert.equal(await page.locator('.release-browser-controls:visible').count(),0);assert.equal(await page.locator('.foundation-intro .copy').count(),0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false);results.push({width,noJavaScript:'PASS: all five statistics visible, controls hidden, intro copy removed, no overflow'});await page.close();
  }
  const page = await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});await page.goto('http://127.0.0.1:4174/#releases');await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('.release-item:visible').count(),5);assert.equal(await page.locator('.release-browser-controls:visible').count(),0);results.push({print:'PASS: five cards visible, controls hidden'});await page.close();
  writeFileSync('screenshots/qa-release-navigation.json',JSON.stringify(results,null,2));writeFileSync('screenshots/qa-release-navigation-backgrounds.json',JSON.stringify(backgrounds,null,2));
  console.log('PASS: 8 desktop normal/reduced-motion runs, all 40 release fronts, arrows below unchanged covers with backing clearance, foundation intro removed, keyboard/focus/Tab exit, Pause/live reduced motion, no-JS/print and regressions.');
} catch (error) {console.error(error);throw error;} finally {await browser.close();}
