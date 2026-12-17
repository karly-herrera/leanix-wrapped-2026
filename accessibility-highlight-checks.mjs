import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
const results=[];
try {
  for (const [width,height,motion] of [[1440,900,'no-preference'],[1440,900,'reduce'],[1280,800,'reduce'],[1024,768,'reduce'],[920,600,'reduce'],[390,844,'reduce']]) {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:motion});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.locator('#access').scrollIntoViewIfNeeded();
    await page.waitForTimeout(2200);
    const typography=await page.evaluate(()=>{
      const styles=id=>['.section-title','.copy'].map(selector=>{const s=getComputedStyle(document.querySelector(`${id} .chapter-heading ${selector}`));return [s.fontSize,s.fontWeight,s.lineHeight,s.letterSpacing,s.marginTop]});
      return {access:styles('#access'),reference:styles('#together')};
    });
    assert.deepEqual(typography.access,typography.reference,'Accessibility headline and subline must match shared chapter typography');
    const data=await page.locator('#access').evaluate(section=>{
      const card=section.querySelector('.access-stat'),r=card.getBoundingClientRect();
      const value=card.querySelector('strong').getBoundingClientRect();
      const art=section.querySelector('.access-ribbons'),a=art.getBoundingClientRect(),s=section.getBoundingClientRect();
      return {value:card.querySelector('strong').textContent,label:card.querySelector('p').innerText,radius:getComputedStyle(card).borderRadius,background:getComputedStyle(card).backgroundColor,centered:Math.abs((value.left+value.right)/2-innerWidth/2)<2,color:getComputedStyle(card.querySelector('strong')).color,fontSize:getComputedStyle(card.querySelector('strong')).fontSize,art:art.getAttribute('aria-hidden'),artReference:art.querySelector('use').getAttribute('href'),fullBleed:Math.abs(a.width-s.width)<=2&&Math.abs(a.height-s.height)<=2&&Math.abs(a.left-s.left)<=2&&Math.abs(a.top-s.top)<=2,inside:[...card.querySelectorAll('strong,p')].every(n=>{const b=n.getBoundingClientRect();return b.left>=r.left&&b.right<=r.right&&b.top>=r.top&&b.bottom<=r.bottom}),overflow:document.documentElement.scrollWidth>innerWidth,animation:getComputedStyle(section.querySelector('.access-glob-current')).animationName};
    });
    assert.equal(data.value,'196');assert.equal(data.label,'code changes for\nbetter accessibility');assert.equal(data.radius,'0px');assert.equal(data.background,'rgba(0, 0, 0, 0)');assert.ok(data.centered);assert.equal(data.art,'true');assert.ok(data.inside);assert.ok(!data.overflow);assert.deepEqual(errors,[]);
    assert.equal(data.animation,motion==='reduce'?'none':'access-glob-breathe');
    assert.equal(data.artReference,'#access-chromatic-band','Accessibility uses reference-inspired chromatic ribbons');
    assert.ok(data.fullBleed,'Artwork fills the entire section, not the metric container');
    if(motion!=='reduce') {await page.locator('[data-pause]').click();assert.equal(await page.locator('#access .access-glob-current').evaluate(n=>getComputedStyle(n).animationPlayState),'paused');await page.locator('[data-pause]').click();assert.equal(await page.locator('#access .access-glob-current').evaluate(n=>getComputedStyle(n).animationPlayState),'running');}
    await page.locator('#access').screenshot({path:`screenshots/accessibility-highlight-${width}-${motion}.png`});
    results.push({width,height,motion,...data,errors});console.log('PASS accessibility highlight',width,motion);
    await page.close();
  }
  const page=await browser.newPage({viewport:{width:1440,height:900},javaScriptEnabled:false});
  await page.goto(new URL('./index.html#access',import.meta.url).href);assert.equal(await page.locator('.access-stat strong:visible').textContent(),'196');
  await page.emulateMedia({media:'print'});assert.equal(await page.locator('.access-stat strong:visible').textContent(),'196');await page.close();
  writeFileSync('screenshots/qa-accessibility-highlight.json',JSON.stringify(results,null,2));
} finally {await browser.close()}
