import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const results = [];
const sizes = [[320,740],[390,844],[600,900],[768,1024],[900,700],[960,720],[1024,768],[1280,800],[1440,900],[1920,1080],[2560,1440],[844,390]];
try {
  for (const [width,height] of sizes) {
    const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.stack));
    await page.goto('http://127.0.0.1:4174/');
    await page.waitForSelector('body.continuous-ready');
    await page.evaluate(()=>document.fonts.ready);
    const hero = await page.locator('.hero').evaluate(el=>{
      const h=el.querySelector('h1'),copy=el.querySelector('.hero-sub'),box=el.querySelector('.hero-emblem');
      const t=h.getBoundingClientRect(),p=copy.getBoundingClientRect(),b=box.getBoundingClientRect(),r=el.getBoundingClientRect();
      const textBounds=node=>{const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT),rects=[];while(walker.nextNode()){if(!walker.currentNode.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(walker.currentNode);rects.push(...range.getClientRects());}return {left:Math.min(...rects.map(n=>n.left)),right:Math.max(...rects.map(n=>n.right))};};
      const visibleTitle=textBounds(h),visibleCopy=textBounds(copy),button=el.querySelector('.start-link').getBoundingClientRect();
      const side=b.left>=t.right,groupLeft=Math.min(visibleTitle.left,visibleCopy.left,button.left,b.left),groupRight=Math.max(visibleTitle.right,visibleCopy.right,button.right,b.right);
      return {height:r.height,font:parseFloat(getComputedStyle(h.querySelector('.wrapped')).fontSize),copyFont:parseFloat(getComputedStyle(copy).fontSize),gap:p.top-t.bottom,alignment:getComputedStyle(h).textAlign,leftAligned:Math.abs(visibleTitle.left-visibleCopy.left)<2 && Math.abs(button.left-visibleCopy.left)<2,leftMargin:t.left,expectedLeft:parseFloat(getComputedStyle(el).paddingLeft),overlap:!(b.right<=t.left||b.left>=t.right||b.bottom<=t.top||b.top>=t.bottom),boxContained:b.left>=r.left && b.right<=r.right && b.top>=r.top && b.bottom<=r.bottom,textContained:t.left>=r.left && t.right<=r.right && h.scrollWidth<=h.clientWidth+1 && p.right<=r.right,overflow:document.documentElement.scrollWidth>innerWidth};
    });
    assert.ok(!hero.overlap && hero.boxContained && hero.textContained && hero.leftAligned && !hero.overflow,JSON.stringify({width,height,hero}));
    assert.equal(hero.gap,24);
    assert.equal(hero.alignment,'left');
    assert.ok(Math.abs(hero.leftMargin-hero.expectedLeft)<2,JSON.stringify({width,height,hero}));
    assert.ok(hero.font>=44 && hero.font<=200 && hero.copyFont>=16 && hero.copyFont<=32);
    assert.ok(hero.height>=height && hero.height<=height+180,JSON.stringify({width,height,hero}));
    if ([390,768,1440,2560].includes(width)) await page.screenshot({path:`screenshots/responsive-hero-${width}.png`});
    const chapters = [];
    for (const chapter of await page.locator('.chapter').all()) {
      await chapter.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
      await page.waitForTimeout(120);
      const geometry = await chapter.evaluate(el=>{
        const heading=el.querySelector('h2'),copy=el.querySelector('.chapter-heading .copy'),h=heading.getBoundingClientRect(),p=copy.getBoundingClientRect();
        const stage=el.querySelector('.scroll-stage'),s=stage.getBoundingClientRect(),pager=el.querySelector('.ui5-carousel-pagination'),pg=pager?.getBoundingClientRect();
        return {id:el.id,gap:p.top-h.bottom,copyFont:parseFloat(getComputedStyle(copy).fontSize),headingFont:parseFloat(getComputedStyle(heading).fontSize),textContained:h.left>=s.left && h.right<=s.right && heading.scrollWidth<=heading.clientWidth+1 && p.right<=s.right && copy.scrollWidth<=copy.clientWidth+1,pagerContained:!pg || pg.left>=s.left && pg.right<=s.right,pagerWidth:pg?.width,overflow:document.documentElement.scrollWidth>innerWidth,padding:getComputedStyle(stage).paddingTop};
      });
      assert.ok(geometry.textContained && geometry.pagerContained && !geometry.overflow,JSON.stringify({width,height,geometry}));
      assert.ok(Math.abs(geometry.gap-24)<1,JSON.stringify({width,height,geometry}));
      assert.ok(geometry.copyFont>=16 && geometry.copyFont<=32 && geometry.headingFont>=36 && geometry.headingFont<=136,JSON.stringify({width,height,geometry}));
      const cards = await chapter.evaluate(el=>{
        const nodes=[...el.querySelectorAll('.foundation-card,.team-stat,.contributor,.access-stat,.release-item')],hidden=nodes.map(node=>node.hidden),findings=[];
        nodes.forEach((card,index)=>{
          nodes.forEach((node,i)=>{node.hidden=i!==index;});
          const r=card.getBoundingClientRect();
          const text=[...card.querySelectorAll(':scope > strong,:scope > h3,:scope > p')];
          findings.push({name:card.querySelector('h3,strong')?.textContent.trim(),width:r.width,height:r.height,contained:text.every(node=>{const n=node.getBoundingClientRect();return n.left>=r.left-1 && n.right<=r.right+1 && node.scrollWidth<=node.clientWidth+1;})});
        });
        nodes.forEach((node,index)=>{node.hidden=hidden[index];});
        return findings;
      });
      assert.ok(cards.every(card=>card.contained),JSON.stringify({width,height,id:geometry.id,cards}));
      if ([390,1440].includes(width) && ['foundation','people','releases'].includes(geometry.id)) await page.screenshot({path:`screenshots/responsive-${geometry.id}-${width}.png`});
      chapters.push({geometry,cards});
    }
    assert.deepEqual(errors,[]);
    results.push({width,height,hero,chapters});
    await page.close();
  }
  for (const width of [390,1440]) {
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'no-preference'});
    await page.goto('http://127.0.0.1:4174/');
    await page.waitForFunction(()=>document.querySelector('.hero-emblem').classList.contains('box-open'));
    assert.equal(await page.locator('.box-confetti i').count(),40);
    await page.locator('#foundation').evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
    await page.waitForTimeout(1400);
    const step=await page.locator('#foundation .scroll-stage').evaluate(el=>el.offsetHeight);
    await page.mouse.move(width/2,450);
    await page.mouse.wheel(0,step);
    await page.waitForTimeout(1300);
    assert.equal(await page.locator('#foundation').getAttribute('data-scroll-card'),'1');
    await page.locator('#foundation .ui5-page-dot').last().click();
    await page.waitForFunction(()=>document.querySelector('#foundation').dataset.scrollCard==='2');
    assert.equal(await page.locator('#foundation .ui5-page-dot[aria-current="true"]').getAttribute('aria-label'),'Go to page 3 of 3');
    results.push({width,normalMotion:'PASS',automaticBoxAndScrollAndDots:'PASS'});
    await page.close();
  }
  for (const width of [390,1920]) {
    const page=await browser.newPage({viewport:{width,height:1080},javaScriptEnabled:false});
    await page.goto('http://127.0.0.1:4174/');
    assert.equal(await page.locator('.chapter h2:visible').count(),6);
    assert.equal(await page.locator('#access .access-stat:visible').count(),2);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.emulateMedia({media:'print'});
    assert.equal(await page.locator('.chapter h2:visible').count(),6);
    assert.equal(await page.locator('#access .access-stat:visible').count(),2);
    results.push({width,noJavaScriptAndPrint:'PASS'});
    await page.close();
  }
  writeFileSync(new URL('screenshots/qa-responsive-layout.json',import.meta.url),JSON.stringify(results,null,2));
  console.log(`PASS: ${results.length} responsive/motion cases; fixed headline gaps, contained box/text/cards/pagers, automatic opening and scroll navigation.`);
} finally { await browser.close(); }
