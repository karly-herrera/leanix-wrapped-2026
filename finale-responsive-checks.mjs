import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  for(const [width,height] of [[3840,2160],[2560,1440],[1920,1080],[3440,900],[1920,600],[1440,900],[920,600],[768,900],[600,900],[390,844],[320,740]]) {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.evaluate(()=>document.fonts.ready);
    await page.locator('#thanks-title').evaluate(heading=>heading.scrollIntoView({behavior:'instant',block:'center'}));
    const layout=await page.locator('#thank-you').evaluate(section=>{
      const style=getComputedStyle(section),bounds=section.getBoundingClientRect();
      const content=section.querySelector('.finale-main').getBoundingClientRect();
      const textFits=[...section.querySelectorAll('h2,p')].every(node=>{
        const range=document.createRange();range.selectNodeContents(node);
        return [...range.getClientRects()].every(rect=>rect.left>=bounds.left && rect.right<=bounds.right && rect.top>=bounds.top && rect.bottom<=bounds.bottom);
      });
      return {height:bounds.height,contentHeight:content.height,padding:parseFloat(style.paddingTop)+parseFloat(style.paddingBottom),background:style.backgroundColor,border:style.borderTopWidth,fontSize:parseFloat(getComputedStyle(section.querySelector('h2')).fontSize),textFits,overflow:document.documentElement.scrollWidth>innerWidth};
    });
    assert.ok(Math.abs(layout.height-height)<=2,'The ending needs its own full-screen snap area');
    assert.ok(layout.contentHeight+layout.padding<700,'The closing composition stays compact inside its snap area');
    assert.equal(layout.background,'rgba(0, 0, 0, 0)','The original continuous artwork remains visible behind the ending');
    assert.equal(layout.border,'0px');
    assert.ok(layout.fontSize>=48 && layout.fontSize<=168);
    if(width>=1440 && height>=900)assert.ok(layout.fontSize>=129,'Desktop thank-you headline is larger');
    assert.ok(layout.textFits);assert.equal(layout.overflow,false);
    if([1920,390].includes(width))await page.screenshot({path:`screenshots/finale-responsive-${width}.png`});
    console.log(`PASS ${width}×${height}: own full-screen closing section, compact responsive content, no clipping`);
    await page.close();
  }
}finally{await browser.close();}
