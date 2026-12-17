import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  for(const [width,height] of [[3840,2160],[2560,1440],[1920,1080],[1516,809],[1440,900],[1280,800],[1024,768],[960,700],[900,675],[844,390],[820,600],[768,576],[390,844]]) {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForFunction(()=>document.querySelector('.hero-emblem').classList.contains('box-open'));
    const layout=await page.locator('.hero').evaluate(hero=>{
      const title=hero.querySelector('h1').getBoundingClientRect(),copy=hero.querySelector('.hero-sub').getBoundingClientRect(),link=hero.querySelector('.start-link').getBoundingClientRect(),box=hero.querySelector('.hero-emblem').getBoundingClientRect(),lid=hero.querySelector('.box-lid').getBoundingClientRect();
      return {left:title.left,padding:parseFloat(getComputedStyle(hero).paddingLeft),copyLeft:copy.left,linkLeft:link.left,titleRight:title.right,boxLeft:box.left,boxRight:box.right,lidTop:lid.top,font:parseFloat(getComputedStyle(hero.querySelector('h1')).fontSize),boxWidth:parseFloat(getComputedStyle(hero.querySelector('.hero-emblem')).width),overflow:document.documentElement.scrollWidth>innerWidth};
    });
    assert.ok(Math.abs(layout.left-layout.padding)<1);
    assert.ok(Math.abs(layout.copyLeft-layout.left)<1 && Math.abs(layout.linkLeft-layout.left)<1);
    if(width>=960 || width>=768 && width/height>=4/3) {
      assert.ok(layout.left<=121,'Desktop headline must stay near the left page edge, not centered with the box');
      assert.ok(layout.titleRight<=layout.boxLeft+1,'Text and artwork must not overlap');
    }
    if(width>=1440)assert.ok(width-layout.boxRight>=64,'Keep extra breathing room to the right of the box');
    if(width>=2560 && height>=1400) {
      assert.ok(layout.font>=150 && layout.boxWidth>=800,'Text and box must grow together on large screens');
      assert.ok(layout.boxLeft<width*.65,'Large-screen box follows the headline instead of hugging the far right edge');
    }
    assert.ok(layout.boxLeft>=0 && layout.boxRight<=width && layout.lidTop>=0);
    assert.equal(layout.overflow,false);
    assert.deepEqual(errors,[]);
    if([1516,1024,390].includes(width))await page.screenshot({path:`screenshots/hero-left-${width}.png`});
    console.log(`PASS ${width}×${height}: left-aligned headline/copy/button, no box overlap or clipping`);
    await page.close();
  }
}finally{await browser.close();}
