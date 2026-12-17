import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const {chromium} = createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
const results = [];
try {
  for (const [width,height,motion] of [[1440,900,'reduce'],[1440,900,'no-preference'],[920,600,'reduce'],[390,844,'reduce']]) {
    const page = await browser.newPage({viewport:{width,height},reducedMotion:motion});
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    await page.goto(new URL('./index.html',import.meta.url).href);
    await page.locator('[data-together-next]').focus();
    for (let index = 0; index < 3; index++) {
      await page.keyboard.press('Home');
      for (let step = 0; step < index; step++) await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(1200);
      assert.equal(await page.locator('#together .team-stat:visible').count(),1);
      const texts = await page.locator('#together .section-title,#together .copy,#together .team-stat:not([hidden]) strong,#together .team-stat:not([hidden]) p').evaluateAll(nodes => nodes.map(node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return {text:node.textContent,color:getComputedStyle(node).color,rects:[...range.getClientRects()].map(r => ({left:r.left,top:r.top,right:r.right,bottom:r.bottom}))};
      }));
      await page.addStyleTag({content:'#together .section-title,#together .copy,#together .team-stat strong,#together .team-stat p{visibility:hidden!important}'});
      const background = `screenshots/together-contrast-${width}-${motion}-${index}.png`;
      await page.screenshot({path:background});
      await page.locator('head style:last-child').evaluate(node => node.remove());
      await page.screenshot({path:`screenshots/together-readable-${width}-${motion}-${index}.png`});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false);
      results.push({width,height,motion,index,background,texts});
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
  writeFileSync('screenshots/qa-together-readability.json',JSON.stringify(results,null,2));
  console.log(execFileSync('python3',['-c',String.raw`
import json, math
from PIL import Image
def lum(c):
    values=[v/255 for v in c]
    values=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in values]
    return sum(v*w for v,w in zip(values,[.2126,.7152,.0722]))
minimum=100
for case in json.load(open('screenshots/qa-together-readability.json')):
    image=Image.open(case['background']).convert('RGB')
    for text in case['texts']:
        foreground=lum([float(v) for v in text['color'].removeprefix('rgb(').removesuffix(')').split(',')])
        for r in text['rects']:
            for y in range(max(0,math.floor(r['top'])),min(image.height,math.ceil(r['bottom'])),2):
                for x in range(max(0,math.floor(r['left'])),min(image.width,math.ceil(r['right'])),2):
                    background=lum(image.getpixel((x,y)))
                    ratio=(max(foreground,background)+.05)/(min(foreground,background)+.05)
                    minimum=min(minimum,ratio)
                    assert ratio>=4.5, (case['width'],case['index'],text['text'],ratio)
print(f'PASS: all three metrics, desktop/mobile, normal/reduced motion; composited text contrast >= {minimum:.2f}:1')
`],{encoding:'utf8'}));
} finally {
  await browser.close();
}
