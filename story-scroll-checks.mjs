import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu'],ignoreDefaultArgs:['--hide-scrollbars']});
const results = [];
try {
  for (const [width,height] of [[1440,1000],[1280,900],[1024,768],[920,600]].filter(([width]) => !process.env.STORY_WIDTHS || process.env.STORY_WIDTHS.split(',').includes(String(width)))) {
    for (const motion of ['no-preference','reduce']) {
      const page = await browser.newPage({viewport:{width,height},reducedMotion:motion});
      console.log(`Checking story paging: ${width}×${height} ${motion}`);
      const errors = [];page.on('pageerror',error => errors.push(error.message));
      await page.goto('http://127.0.0.1:4174/');
      const ranges = () => page.evaluate(() => {
        const max = document.documentElement.scrollHeight-innerHeight;
        return [...document.querySelectorAll('.hero,.chapter,.finale')].map((el,i) => {
          const r = el.getBoundingClientRect(),start=i===0?0:Math.min(max,Math.round(r.top+scrollY));
          return {start,end:i===7?max:Math.min(max,Math.max(start,Math.round(r.bottom+scrollY-innerHeight))),height:r.height,id:el.id};
        });
      });
      const waitAt = async y => {
        try {await page.waitForFunction(y => Math.abs(scrollY-y)<2,y,{timeout:10000});}
        catch (error) {console.error('Destination mismatch',await page.evaluate(y=>({expected:y,actual:scrollY,chapter:document.body.dataset.chapter}),y));throw error;}
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      };
      const place = async (index,end=false,offset=0) => {
        const r = (await ranges())[index],y=(end?r.end:r.start)+offset;
        await page.evaluate(y => {dispatchEvent(new Event('pointerdown'));scrollTo({top:y,behavior:'instant'});},y);
        await waitAt(y);await page.mouse.move(width*.35,height*.4);return y;
      };
      assert.equal(await page.locator('.releases-intro').count(),0);
      assert.equal(await page.locator('#releases-title').textContent(),'Not standing still');
      assert.equal(await page.locator('#releases-title').evaluate(el => getComputedStyle(el).width),'1px');
      assert.equal(await page.locator('.foundation-intro .copy').count(),0);
      assert.equal(await page.evaluate(() => document.documentElement.classList.contains('story-paging')),true);
      const r = await ranges();assert.equal(r.length,8);assert.ok(r.slice(1).every(range => range.height >= height));
      const checks = {};
      if (r[0].end>0) {await place(0);await page.mouse.wheel(0,6000);await waitAt(r[0].end);checks.tallHero='Short viewport preserves native access to the full hero before advancing';}
      await place(0,true);await page.mouse.wheel(0,240);await waitAt(r[1].start);
      assert.equal(await page.evaluate(() => document.body.dataset.chapter),'1');
      await place(0,true);await page.mouse.wheel(0,6000);await waitAt(r[1].start);
      assert.equal(await page.evaluate(() => document.body.dataset.chapter),'1');
      checks.largeForward = 'One 6000px gesture advances only hero→foundation';
      await place(4);await page.mouse.wheel(0,-6000);await waitAt(r[3].end);
      assert.equal(await page.evaluate(() => document.body.dataset.chapter),'3');
      checks.largeReverse = 'One -6000px gesture enters only previous contributor chapter at its readable end';
      await place(5,true);
      // Controlled input timestamps model a trackpad burst without protocol or
      // render latency inventing physically separate gestures. Real wheel input
      // is checked above in both directions, including 6000px deltas.
      await page.evaluate(() => {
        const start=performance.now();
        [80,600,480,300,160,80,40,20,8,4].forEach((delta,index) => {
          const event=new WheelEvent('wheel',{deltaY:delta,bubbles:true,cancelable:true});
          Object.defineProperty(event,'timeStamp',{value:start+index*16});
          document.body.dispatchEvent(event);
        });
      });
      await waitAt(r[6].start);assert.equal(await page.evaluate(() => document.body.dataset.chapter),'6');
      await page.waitForTimeout(300); // A separate deliberate gesture after the momentum tail is idle.
      await page.mouse.wheel(0,-240);await waitAt(r[5].end);
      checks.momentum = 'Ten-event trackpad/momentum burst advances one chapter; a fresh reverse gesture works';
      await place(5,true);await page.mouse.wheel(0,1);await page.mouse.wheel(0,1);
      await page.waitForTimeout(100);assert.equal(await page.evaluate(() => scrollY),r[5].end);
      await place(5,true);await page.mouse.wheel(180,0);await page.waitForTimeout(100);
      assert.equal(await page.evaluate(() => scrollY),r[5].end);
      const modifiers = await page.evaluate(() => {
        const event = new WheelEvent('wheel',{deltaY:120,ctrlKey:true,cancelable:true,bubbles:true});document.body.dispatchEvent(event);return event.defaultPrevented;
      });assert.equal(modifiers,false);
      checks.jitterAndModifiers = 'Tiny jitter, horizontal wheel and zoom-modified wheel do not page chapters';
      assert.ok(r[1].end > r[1].start);
      const middle = Math.min(80,(r[1].end-r[1].start)/3),before = await place(1,false,middle);
      await page.mouse.wheel(0,60);await page.waitForFunction(before => scrollY>before,before);
      assert.ok(await page.evaluate(end => scrollY<=end,r[1].end));
      await page.mouse.wheel(0,6000);await waitAt(r[1].end);
      assert.equal(await page.evaluate(() => document.body.dataset.chapter),'1');
      assert.ok(await page.locator('.foundation-controls').evaluate(el => {const r=el.getBoundingClientRect();return r.top>=0 && r.bottom<=innerHeight;}));
      await page.waitForTimeout(300);await page.mouse.wheel(0,6000);await waitAt(r[2].start);
      checks.tallContent = 'Native small-delta interior scrolling; large delta stops at chapter end, controls remain reachable; next gesture advances';
      await place(1,true);await page.mouse.wheel(0,-6000);await waitAt(r[1].start);
      assert.equal(await page.evaluate(() => document.body.dataset.chapter),'1');
      checks.tallReverse = 'Large interior reverse delta stops at the same chapter beginning';
      await place(5);
      await page.evaluate(() => {
        const widget=document.createElement('div');widget.id='scroll-test-widget';widget.style.cssText='position:fixed;left:20px;top:20px;width:180px;height:120px;overflow:auto;z-index:1000;background:#211d35';
        const child=document.createElement('div');child.style.height='600px';widget.append(child);document.body.append(widget);widget.scrollTop=100;
      });
      await page.mouse.move(80,80);await page.mouse.wheel(0,80);
      await page.waitForFunction(() => document.querySelector('#scroll-test-widget').scrollTop>100);
      assert.equal(await page.evaluate(() => scrollY),r[5].start);await page.locator('#scroll-test-widget').evaluate(el => el.remove());
      checks.nestedScroll = 'Independent scrollable content receives native wheel input without paging the story';
      await place(1);await page.locator('#foundation-title').evaluate(el => {el.tabIndex=-1;el.focus({preventScroll:true});});
      await page.keyboard.press('PageDown');await page.waitForFunction(y => scrollY>y,r[1].start);
      await page.evaluate(async () => {let last=scrollY,stable=0;for(let frame=0;frame<180 && stable<10;frame++){await new Promise(requestAnimationFrame);stable=scrollY===last?stable+1:0;last=scrollY;}});
      await page.keyboard.press(process.platform==='darwin'?'Meta+ArrowUp':'Control+Home');await waitAt(0);
      await page.keyboard.press(process.platform==='darwin'?'Meta+ArrowDown':'Control+End');await waitAt((await ranges())[7].end);
      checks.keyboard = 'PageDown and native platform document-start/end shortcuts can reach every part of the story/footer';
      await place(0);await page.locator('.chapter-dots a[href="#access"]').click();await waitAt(r[4].start);
      await page.locator('[data-next]').click();await waitAt(r[5].start);
      await page.locator('[data-previous]').click();await waitAt(r[4].start);
      checks.chapterNavigation = 'Chapter link and Next/Previous dock controls land precisely on section beginnings';
      await place(7);await page.locator('[data-replay]').focus();await page.keyboard.press('Enter');await waitAt(0);
      assert.equal(await page.evaluate(() => document.activeElement.id),'hero-title');checks.replay='Replay returns to top and restores heading focus';
      for (const [kind,count] of [['foundation',3],['contributor',3],['release',5]]) {
        const next=page.locator(`[data-${kind}-next]`);await next.focus();await page.keyboard.press('Home');
        await page.evaluate(async () => {let last=scrollY,stable=0;for(let frame=0;frame<180 && stable<10;frame++){await new Promise(requestAnimationFrame);stable=scrollY===last?stable+1:0;last=scrollY;}});
        const y=await page.evaluate(() => scrollY);
        await page.keyboard.press('End');assert.equal(await page.locator(`[data-${kind}-position]`).textContent(),`0${count} / 0${count}`);
        await page.keyboard.press('ArrowRight');assert.equal(await page.locator(`[data-${kind}-position]`).textContent(),`01 / 0${count}`);
        assert.equal(await page.evaluate(() => scrollY),y);await page.keyboard.press('Tab');assert.equal(await page.evaluate(kind => !document.activeElement.closest(`.${kind}-browser`),kind),true);
      }
      checks.carousels='All three carousels retain keyboard selection, wraparound, scroll stability and Tab exit';
      await page.emulateMedia({reducedMotion:'no-preference'});await place(0,true);await page.mouse.wheel(0,240);
      await page.emulateMedia({reducedMotion:'reduce'});await waitAt(r[1].start);checks.liveReducedMotion='In-flight story paging settles immediately at the requested chapter';
      await page.emulateMedia({reducedMotion:motion});
      await page.setViewportSize({width:920,height:600});const resized=await ranges();await place(5);await page.mouse.wheel(0,-240);await waitAt(resized[4].end);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth>innerWidth),false);checks.resize='Desktop height/width changes recompute destinations without overflow';
      await page.setViewportSize({width:900,height:600});await page.waitForFunction(() => !document.documentElement.classList.contains('story-paging'));
      await page.setViewportSize({width,height});await page.waitForFunction(() => document.documentElement.classList.contains('story-paging'));checks.desktopOnly='Paging opts out at 900px and re-enables on desktop';
      checks.sectionViews=[];
      for(let index=0;index<8;index++) {
        await place(index);
        const view=await page.evaluate(index => {
          const sections=[...document.querySelectorAll('.hero,.chapter,.finale')],r=sections[index].getBoundingClientRect();
          return {index,top:r.top,bottom:r.bottom,nextTop:sections[index+1]?.getBoundingClientRect().top ?? null,overflow:document.documentElement.scrollWidth>innerWidth};
        },index);
        assert.equal(view.overflow,false);assert.ok(view.nextTop===null || view.nextTop>=height-1);checks.sectionViews.push(view);
      }
      if(process.env.STORY_CAPTURE) {await place(5);await page.screenshot({path:`screenshots/story-paging-release-${width}-${motion}.png`});}
      assert.deepEqual(errors,[]);results.push({width,height,motion,ranges:r,checks,errors});await page.close();
    }
  }
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});await page.goto('http://127.0.0.1:4174/');
  const scrollbar=await page.addStyleTag({content:'html{overflow-y:scroll}::-webkit-scrollbar{width:16px}::-webkit-scrollbar-thumb{background:#b8a5f5}'});
  await page.mouse.move(1432,30);await page.mouse.down();await page.mouse.move(1432,300,{steps:12});await page.mouse.up();
  assert.ok(await page.evaluate(() => scrollY>0),'Native scrollbar dragging must bypass gesture paging');await scrollbar.evaluate(el=>el.remove());await page.close();results.push({scrollbar:'Native vertical scrollbar dragging works without paging constraints'});
  for (const width of [1440,920]) {
    const page=await browser.newPage({viewport:{width,height:600},javaScriptEnabled:false,reducedMotion:'reduce'});await page.goto('http://127.0.0.1:4174/');
    assert.equal(await page.locator('.foundation-card:visible').count(),3);assert.equal(await page.locator('.contributor:visible').count(),3);assert.equal(await page.locator('.release-item:visible').count(),5);
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('story-paging')),false);assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollSnapType),'y');
    await page.evaluate(() => scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));assert.ok(await page.locator('.footer').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight+1));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth>innerWidth),false);results.push({width,noJavaScript:'Native proximity-snap fallback: all cards/content visible and footer reachable, no overflow'});await page.close();
  }
  writeFileSync('screenshots/qa-story-paging.json',JSON.stringify(results,null,2));console.log(`PASS: ${results.filter(run=>run.motion).length} desktop story-paging runs, wheel/trackpad momentum and both directions without skips, tall content, keyboard/focus, all carousels, chapter links, Replay, resize/live reduced motion, native scrollbar/nested scroll and no-JS fallback.`);
} catch (error) {console.error(error);throw error;} finally {await browser.close();}
