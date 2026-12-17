import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});const results=[];
try{
 for(const width of [1440,920]){
  const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});await page.goto(new URL('./index.html',import.meta.url).href);await page.evaluate(()=>document.fonts.ready);
  for(const [id,index] of [['foundation',0],['foundation',1],['foundation',2],['access',0],['together',0],['together',1],['together',2],['releases',0],['releases',1],['releases',2],['releases',3],['releases',4]].filter(([id])=>!process.env.READING_SECTION||id===process.env.READING_SECTION)){
   if(id==='foundation'){await page.locator('[data-foundation-next]').focus();await page.keyboard.press('Home');for(let i=0;i<index;i++)await page.keyboard.press('ArrowRight')}
   if(id==='together'){await page.locator('[data-together-next]').focus();await page.keyboard.press('Home');for(let i=0;i<index;i++)await page.keyboard.press('ArrowRight')}
   if(id==='releases'){await page.locator('[data-release-next]').focus();await page.keyboard.press('Home');for(let i=0;i<index;i++)await page.keyboard.press('ArrowRight')}
   const section=page.locator(`#${id}`);await section.evaluate(n=>window.scrollTo({top:n.getBoundingClientRect().top+scrollY,behavior:'instant'}));
   await page.evaluate(()=>document.activeElement.blur());await page.waitForTimeout(1200);
   const text=await section.evaluate(n=>[...n.querySelectorAll('.chapter-heading h2,.chapter-heading .copy,article:not([hidden]) strong,article:not([hidden]) p,.access-stat strong,.access-stat p,.team-stat:not([hidden]) strong,.team-stat:not([hidden]) p,.release-item:not([hidden]) strong,.release-item:not([hidden]) p')].map(t=>{const b=t.getBoundingClientRect();return {text:t.textContent,color:getComputedStyle(t).color,box:[b.left,b.top,b.right,b.bottom]}}));
   const style=await page.addStyleTag({content:`#${id} h2,#${id} p,#${id} strong{visibility:hidden!important}`});
   const path=`screenshots/reading-zone-${id}-${width}-${index}.png`;await page.screenshot({path});await style.evaluate(n=>n.remove());results.push({path,text});
  }
  await page.close();
 }
 writeFileSync('screenshots/reading-zone-bounds.json',JSON.stringify(results));
 const check=spawnSync('python3',['-c',`import json,re,math
from PIL import Image
def lum(rgb):
 c=[x/255 for x in rgb];c=[x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c];return .2126*c[0]+.7152*c[1]+.0722*c[2]
minimum=100
for item in json.load(open('screenshots/reading-zone-bounds.json')):
 im=Image.open(item['path']).convert('RGB')
 for t in item['text']:
  fg=lum([float(x) for x in re.findall(r'[\\d.]+',t['color'])[:3]])
  l,top,r,b=t['box'];pixels=im.crop((max(0,math.floor(l)),max(0,math.floor(top)),min(im.width,math.ceil(r)),min(im.height,math.ceil(b)))).getdata()
  ratio=min((max(fg,lum(p))+.05)/(min(fg,lum(p))+.05) for p in pixels)
  minimum=min(minimum,ratio)
  assert ratio>=7,(item['path'],t['text'],ratio)
print('PASS: all headline, subline, metric and label backgrounds exceed 7:1; minimum',round(minimum,2))`],{encoding:'utf8'});
 console.log(check.stdout);assert.equal(check.status,0,check.stderr);
}finally{await browser.close()}
