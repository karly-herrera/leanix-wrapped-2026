import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium} = createRequire(import.meta.url)('/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  for (const width of [1440,1024,390]) {
    const page = await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    await page.goto(new URL('./index.html',import.meta.url).href);
    assert.equal(await page.locator('#people .contributor:visible').count(),width > 900 ? 1 : 5);
    assert.equal(await page.locator('#people .contributor-browser .contributor').count(),5);
    assert.equal(await page.locator('#designers,[href="#designers"],[data-designer-next]').count(),0);
    assert.equal(await page.locator('.chapter').count(),6);
    if (width > 900) {
      const styles = await page.locator('#people .contributor:first-child,#designer-karly').evaluateAll(cards => cards.map(card => {
        const hidden = card.hidden;
        card.hidden = false;
        const s = getComputedStyle(card);
        const name = getComputedStyle(card.querySelector('h3'));
        const result = [s.width,s.minHeight,s.padding,s.backgroundImage,s.borderRadius,name.fontFamily,name.fontSize,getComputedStyle(card,'::after').backgroundImage];
        card.hidden = hidden;
        return result;
      }));
      assert.deepEqual(styles[1],styles[0],'Designer and top contributor cards share their visual styling');
      await page.locator('[data-contributor-next]').press('End');
      assert.equal(await page.locator('[data-contributor-position]').textContent(),'05 / 05');
      assert.equal(await page.locator('#designer-jan:visible').count(),1);
      assert.equal(await page.locator('.team-transfer').innerText(),'NEW TEAM.\nSAME LEGEND.');
      const sticker = await page.locator('.team-transfer').boundingBox();
      const jan = await page.locator('#designer-jan').boundingBox();
      assert.ok(sticker.y < jan.y + 40,'Collectible sticker sits at the top of Jan’s card');
      assert.equal(await page.locator('.transfer-replay,.transfer-note').count(),0);
      assert.equal(await page.locator('#designer-jan .designer-initials').evaluate(node => node.getAnimations().length),0,'Reduced motion keeps the send-off static');
      await page.locator('[data-contributor-next]').press('ArrowLeft');
      assert.equal(await page.locator('#designer-karly:visible').count(),1);
      assert.equal(await page.locator('[data-contributor-position]').textContent(),'04 / 05');
      await page.locator('[data-contributor-next]').press('Home');
      assert.equal(await page.locator('[data-contributor-position]').textContent(),'01 / 05');
      await page.locator('[data-contributor-next]').click();
      assert.equal(await page.locator('[data-contributor-position]').textContent(),'02 / 05');
      await page.locator('[data-contributor-previous]').press('Home');
      await page.locator('[data-contributor-previous]').click();
      assert.equal(await page.locator('[data-contributor-position]').textContent(),'05 / 05');
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false);
    assert.deepEqual(errors,[]);
    console.log(`PASS unified five-card contributor carousel: ${width}px`);
    await page.close();
  }
  const page = await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
  await page.goto(new URL('./index.html',import.meta.url).href);
  await page.locator('.chapter-dots a[href="#people"]').click();
  await page.locator('#people .contributor:first-child').scrollIntoViewIfNeeded();
  const stageHeight = await page.locator('#contributor-cards').evaluate(node => node.offsetHeight);
  await page.locator('[data-contributor-next]').click();
  const animationSpec = node => {
    const animation = node.getAnimations().find(a => a.effect.getTiming().duration === 320);
    return {duration:animation.effect.getTiming().duration,easing:animation.effect.getTiming().easing,frames:animation.effect.getKeyframes()};
  };
  const contributorMotion = await page.locator('#contributor-cards').evaluate(animationSpec);
  assert.equal(await page.locator('#contributor-cards').evaluate(node => node.offsetHeight),stageHeight);
  assert.equal(await page.locator('#people .contributor:visible').count(),1);
  await page.locator('[data-release-next]').click();
  const releaseMotion = await page.locator('.release-grid').evaluate(animationSpec);
  assert.deepEqual(contributorMotion,releaseMotion,'Contributor motion matches Year of releases exactly');
  await page.locator('[data-contributor-previous]').click();
  assert.deepEqual(await page.locator('#contributor-cards').evaluate(animationSpec),releaseMotion);
  await page.locator('[data-contributor-next]').press('End');
  await page.locator('[data-contributor-next]').press('ArrowRight');
  await page.waitForFunction(() => !document.querySelector('.is-leaving'));
  assert.equal(await page.locator('#people .contributor:visible').count(),1,'Rapid paging leaves no ghost cards');
  assert.equal(await page.locator('[data-contributor-position]').textContent(),'01 / 05');
  await page.reload();
  await page.locator('[data-contributor-next]').press('End');
  await page.locator('#designer-jan').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('#designer-jan .designer-initials').getAnimations().length === 1);
  assert.equal(await page.locator('#designer-jan .designer-initials').evaluate(node => node.getAnimations().length),1);
  assert.equal(await page.locator('.team-transfer').evaluate(node => node.getAnimations().filter(a => a.effect.getTiming().duration === 1800).length),1);
  await page.locator('[data-pause]').click();
  assert.equal(await page.locator('#designer-jan .designer-initials').evaluate(node => node.getAnimations().length),0);
  assert.equal(await page.locator('#contributor-cards').evaluate(node => node.getAnimations().length),0,'Pause settles the card motion');
  await page.locator('[data-contributor-previous]').click();
  assert.equal(await page.locator('#contributor-cards').evaluate(node => node.getAnimations().length),0,'Paused paging remains instant');
  await page.locator('[data-contributor-next]').press('End');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('#designer-jan').screenshot({path:'screenshots/jan-team-transfer.png'});
  await page.close();
  const noJS = await browser.newPage({viewport:{width:390,height:900},javaScriptEnabled:false});
  await noJS.goto(new URL('./index.html',import.meta.url).href);
  assert.equal(await noJS.locator('.transfer-replay:visible').count(),0);
  assert.equal(await noJS.locator('.team-transfer:visible').count(),1);
  assert.equal(await noJS.locator('#people .contributor:visible').count(),5);
  await noJS.close();
  console.log('PASS Jan send-off animation, Pause, reduced motion and no-JavaScript fallback');
} finally {
  await browser.close();
}
