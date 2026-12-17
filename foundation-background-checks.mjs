import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  for(const [width,height] of [[1200,900],[1024,768],[920,600],[768,900],[600,900],[390,844],[320,740]]) {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.evaluate(()=>document.fonts.ready);
    for(let index=0;index<3;index++) {
      await page.locator('#foundation').evaluate((section,index)=>{
        const step=parseFloat(section.querySelector('.scroll-stage').style.minHeight);
        window.scrollTo({top:section.getBoundingClientRect().top+scrollY+step*index,behavior:'instant'});
      },index);
      await page.waitForFunction(index=>document.querySelector('#foundation').dataset.scrollCard===String(index),index);
      const backdrop=await page.locator('[data-scene-art="foundation"]').evaluate(layer=>{
        const bounds=layer.getBoundingClientRect(),style=getComputedStyle(layer);
        return {x:bounds.x,y:bounds.y,width:bounds.width,height:bounds.height,transform:style.transform,size:style.backgroundSize,position:style.backgroundPosition,image:style.backgroundImage};
      });
      assert.ok(Math.abs(backdrop.x)<1 && Math.abs(backdrop.y)<1);
      assert.ok(Math.abs(backdrop.width-width)<1 && Math.abs(backdrop.height-height)<1);
      assert.equal(backdrop.transform,'none');
      assert.equal(backdrop.size,'100% 100%');
      assert.equal(backdrop.position,'50% 50%');
      assert.ok(backdrop.image.includes('foundation.webp'));
      if(index===0 && [1024,390].includes(width))await page.screenshot({path:`screenshots/foundation-background-centered-${width}.png`});
    }
    console.log(`PASS ${width}×${height}: Foundation halo centered and uncropped on all three slides`);
    await page.close();
  }
  const page=await browser.newPage({viewport:{width:1024,height:768},reducedMotion:'no-preference'});
  await page.goto(new URL('./index.html',import.meta.url).href);
  await page.locator('#foundation').evaluate(section=>window.scrollTo({top:section.getBoundingClientRect().top+scrollY,behavior:'instant'}));
  await page.mouse.wheel(0,200);
  await page.waitForTimeout(250);
  const centered=await page.locator('[data-scene-art="foundation"]').evaluate(layer=>{const bounds=layer.getBoundingClientRect();return bounds.x===0 && bounds.y===0 && getComputedStyle(layer).transform==='none';});
  assert.ok(centered,'Scroll-linked background sway must not move the small-screen Foundation halo off center');
  await page.close();
  console.log('PASS: Foundation remains centered during normal-motion scrolling');
}finally{await browser.close();}
