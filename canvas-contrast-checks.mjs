import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ channel:'chrome', headless:true });
const results = [];
try {
  for (const width of [1440,1280,1024,920]) {
    const page = await browser.newPage({viewport:{width,height:1000},reducedMotion:'no-preference'});
    await page.goto('http://127.0.0.1:4174/');
    // Only hide glyphs, not their backgrounds: screenshots expose actual composited pixels beneath type.
    await page.addStyleTag({content:'.foundation-card strong,.foundation-card p,.foundation-card small,.release-item strong,.release-item p{color:transparent!important;text-shadow:none!important}'});
    for (const [kind,count,selector] of [['foundation',3,'.foundation-card'],['release',5,'.release-item']]) {
      for (let index = 0; index < count; index++) {
        {
          await page.locator(`[data-${kind}-next]`).focus();
          await page.keyboard.press('Home');
          for (let step = 0; step < index; step++) await page.locator(`[data-${kind}-next]`).click();
        }
        await page.waitForFunction(kind => document.querySelector(`.${kind}-browser`).getAnimations({subtree:true}).every(a => a.playState !== 'running'),kind);
        const card = page.locator(`${selector}:not([hidden])`);
        await card.scrollIntoViewIfNeeded();
        const areas = await card.evaluate((el,kind) => {
          const c = el.getBoundingClientRect();
          return [...el.querySelectorAll('strong,p,small')].map(node => {
            const r = node.getBoundingClientRect();
            return {text:node.textContent.trim(),color:kind === 'foundation' ? (node.tagName === 'SMALL' ? [231,223,245] : [213,195,255]) : (node.tagName === 'STRONG' ? [243,239,255] : [241,237,248]),box:[r.x-c.x,r.y-c.y,r.right-c.x,r.bottom-c.y]};
          });
        },kind);
        for (const time of [0,3500,7000,14000,21000,28000]) {
          await page.evaluate(({kind,time}) => document.querySelector(kind === 'release' ? '#fluid-cover' : '#foundation-rays').getAnimations({subtree:true}).forEach(a => { a.pause(); a.currentTime = time; }),{kind,time});
          const path = `screenshots/canvas-bg-${kind}-${width}-${index + 1}-${time}.png`;
          await card.screenshot({path});
          results.push({kind,width,index:index + 1,time,path,areas});
        }
      }
    }
    await page.close();
  }
  writeFileSync('screenshots/qa-canvas-backgrounds.json',JSON.stringify(results,null,2));
} finally { await browser.close(); }
