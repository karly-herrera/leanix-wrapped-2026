import {createRequire} from 'node:module';
import {renameSync,writeFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const context=await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir:'screenshots',size:{width:1440,height:900}}});
 const page=await context.newPage();await page.goto('http://127.0.0.1:4174/');await page.waitForTimeout(1300);await page.mouse.move(400,400);
 const records=[];
 const show=async(label,direction)=>{
  const origin=await page.evaluate(()=>scrollY);for(const d of [3,5,8,12,18,24,20,15,9,5,2])await page.mouse.wheel(0,d*direction);
  await page.waitForFunction(()=>!document.documentElement.classList.contains('story-traveling'));await page.waitForTimeout(1200);
  records.push({label,origin,...await page.evaluate(()=>({y:scrollY,chapter:document.body.dataset.chapter}))});
  await page.screenshot({path:`screenshots/smooth-demo-${label}.png`});
 };
 await show('foundation-arrival',1);await show('foundation-readable-end',1);await show('together-arrival',1);await show('reverse',-1);
 writeFileSync('screenshots/qa-smooth-demo.json',JSON.stringify(records,null,2));const video=page.video();await context.close();renameSync(await video.path(),'screenshots/smooth-animation-demo.webm');console.log('Recorded real refined scroll/arrival journeys',records);
}finally{await browser.close()}
