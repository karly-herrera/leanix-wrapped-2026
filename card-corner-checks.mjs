import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});const results=[];
try{
 for(const [width,height] of [[1440,900],[1280,800],[1024,768],[920,600],[768,900],[390,844]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});await page.goto('http://127.0.0.1:4174/');
  const radii=await page.evaluate(()=>[...document.querySelectorAll('.foundation-card,.team-stat,.contributor,.release-item')].map(n=>{const s=getComputedStyle(n);return {name:n.id||n.className,corners:[s.borderTopLeftRadius,s.borderTopRightRadius,s.borderBottomRightRadius,s.borderBottomLeftRadius],visible:!n.hidden}}));
  assert.equal(radii.length,14);assert.ok(radii.every(n=>n.corners.every(r=>'32px'===r)));
  const sheets=await page.evaluate(()=>[...document.querySelectorAll('.contributor,.release-item')].map(n=>({name:n.id,radius:getComputedStyle(n,'::before').borderTopLeftRadius})));assert.ok(sheets.every(n=>n.radius==='32px'));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  for(const [chapter,selector] of [['foundation','.foundation-card:not([hidden])'],['people','.contributor:not([hidden])'],['releases','.release-item:not([hidden])']]){
   const card=page.locator(selector).first();await card.scrollIntoViewIfNeeded();await page.waitForTimeout(250);await card.screenshot({path:`screenshots/corners-${chapter}-${width}.png`});
  }
  await page.emulateMedia({reducedMotion:'no-preference'});assert.ok(await page.locator('.foundation-card').first().evaluate(n=>getComputedStyle(n).borderTopLeftRadius==='32px'));
  results.push({width,height,radii,sheets,noOverflow:true,normalMotion:'Same corner radius'});await page.close();
 }
 writeFileSync('screenshots/qa-card-corners.json',JSON.stringify(results,null,2));console.log('PASS: 32px on all 14 card fronts and backing sheets at six desktop/tablet/mobile widths, no horizontal overflow');
}finally{await browser.close()}
