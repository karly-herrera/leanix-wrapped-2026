import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/Users/I767314/leanix-demo-recording/node_modules/playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const roster = [
  ['Marvin Rohde', 'Senior Software Engineer'],
  ['Dmytro Yaremenko', 'Senior Software Engineer'],
  ['Leon Modic', 'Senior Software Engineer'],
  ['Patrick Surrey', 'Staff Software Engineer'],
  ['Karly Herrera', 'Senior UX Designer'],
  ['Jan Javornik Tizmonar', 'Principal User Experience Designer'],
];
const readingZones = [];

try {
  for (const width of [1440, 1024, 920]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(new URL('./index.html', import.meta.url).href);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('#people .contributor').count(), roster.length);
    const palettes = new Set();
    for (let index = 0; index < roster.length; index++) {
      await page.locator('#people').evaluate((section, index) => {
        const step = parseFloat(section.querySelector('.scroll-stage').style.minHeight);
        window.scrollTo({ top: section.getBoundingClientRect().top + scrollY + step * index, behavior: 'instant' });
      }, index);
      await page.waitForFunction(index => document.querySelector('#people').dataset.scrollCard === String(index), index);
      const card = page.locator('#people .contributor:visible');
      assert.equal(await card.count(), 1);
      assert.equal((await card.locator('h3').textContent()).trim().replace(/\s+/g, ' '), roster[index][0]);
      assert.equal(await card.locator('p').textContent(), roster[index][1]);
      await card.locator('img').evaluate(image => image.decode());
      assert.equal(await card.locator('img').getAttribute('alt'), `Portrait of ${roster[index][0]}`);
      const styles = await card.evaluate(node => {
        const style = getComputedStyle(node);
        const name = node.querySelector('h3');
        const role = node.querySelector('p');
        const portrait = node.querySelector('.contributor-portrait');
        const rail = node.querySelector('.contributor-rail');
        const fits = child => {
          const range = document.createRange();
          range.selectNodeContents(child);
          const bounds = node.getBoundingClientRect();
          return [...range.getClientRects()].every(rect => rect.left >= bounds.left && rect.right <= rail.getBoundingClientRect().left && rect.bottom <= bounds.bottom);
        };
        return {
          width: style.width,
          corner: style.borderTopLeftRadius,
          family: getComputedStyle(name).fontFamily,
          align: getComputedStyle(name).textAlign,
          weight: getComputedStyle(name).fontWeight,
          nameBackground: getComputedStyle(name).backgroundColor,
          roleBackground: getComputedStyle(role).backgroundColor,
          portrait: getComputedStyle(portrait).width,
          fits: fits(name) && fits(role),
          backing: getComputedStyle(node, '::after').transform,
          palette: ['--card-gold', '--card-sky', '--card-violet', '--card-mid', '--card-deep'].map(property => style.getPropertyValue(property).trim()).join('/'),
        };
      });
      assert.equal(styles.width, '400px');
      assert.equal(styles.corner, '150px');
      assert.ok(styles.family.startsWith('Poppins'));
      assert.equal(styles.align, 'left');
      assert.equal(styles.weight, '800');
      assert.equal(styles.nameBackground, 'rgba(0, 0, 0, 0)');
      assert.equal(styles.roleBackground, 'rgba(0, 0, 0, 0)');
      assert.equal(styles.portrait, '274px');
      assert.equal(styles.backing, 'none');
      assert.ok(styles.fits, `Contributor ${index + 1} must fit its card`);
      palettes.add(styles.palette);
      const bounds = await card.boundingBox();
      const navigation = await page.locator('.contributor-navigation').boundingBox();
      assert.ok(navigation.y >= bounds.y + bounds.height + 40, 'Controls must clear the layered sheets');
      if (width === 1440) {
        await card.screenshot({ path: `screenshots/contributor-reference-${index + 1}.png` });
        if (index === 0) await page.locator('.contributor-browser').screenshot({ path: 'screenshots/contributor-reference-stack.png' });
        const zones = await card.evaluate(node => {
          const bounds = node.getBoundingClientRect();
          return ['h3', 'p'].map(selector => {
            const child = node.querySelector(selector);
            const range = document.createRange();
            range.selectNodeContents(child);
            const rectangles = [...range.getClientRects()].map(rect => ({ x: rect.x - bounds.x, y: rect.y - bounds.y, width: rect.width, height: rect.height }));
            child.style.visibility = 'hidden';
            return { selector, rectangles, color: getComputedStyle(child).color };
          });
        });
        const image = `screenshots/contributor-palette-background-${index + 1}.png`;
        await card.screenshot({ path: image });
        await card.locator('h3,p').evaluateAll(nodes => nodes.forEach(node => node.style.removeProperty('visibility')));
        readingZones.push({ name: roster[index][0], image, zones });
      }
    }
    assert.equal(await page.locator('[data-contributor-position]').textContent(), '06 / 06');
    assert.equal(palettes.size, roster.length, 'Every contributor has a distinct coordinated palette');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    console.log(`PASS: six-card carousel with supplied names, portraits and titles at ${width}px`);
    await page.close();
  }

  const motionPage = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await motionPage.goto(new URL('./index.html', import.meta.url).href);
  await motionPage.locator('#people').evaluate(section => {
    const step = parseFloat(section.querySelector('.scroll-stage').style.minHeight);
    window.scrollTo({ top: section.getBoundingClientRect().top + scrollY + step * 5, behavior: 'instant' });
  });
  await motionPage.waitForFunction(() => document.querySelector('#people').dataset.scrollCard === '5');
  assert.equal(await motionPage.locator('#designer-jan:visible').count(), 1);
  assert.equal(await motionPage.locator('#designer-jan .contributor-portrait').evaluate(node => node.getAnimations().length), 0);
  await motionPage.emulateMedia({ media: 'print' });
  assert.equal(await motionPage.locator('#people .contributor:visible').count(), roster.length);
  console.log('PASS: reduced motion, unchanged Jan sticker and print access to all six contributors');
  await motionPage.close();

  const desktopNoJS = await browser.newPage({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  await desktopNoJS.goto(new URL('./index.html', import.meta.url).href);
  assert.equal(await desktopNoJS.locator('#people .contributor:visible').count(), roster.length);
  assert.equal(await desktopNoJS.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  console.log('PASS: desktop no-JavaScript access to all six contributors');
  await desktopNoJS.close();

  for (const javaScriptEnabled of [true, false]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 900 }, javaScriptEnabled, reducedMotion: 'reduce' });
    await page.goto(new URL('./index.html', import.meta.url).href);
    assert.equal(await page.locator('#people .contributor').count(), roster.length);
    assert.equal(await page.locator('#people .contributor:visible').count(), javaScriptEnabled ? 1 : roster.length);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    console.log(`PASS: retained mobile contributor layout, JavaScript ${javaScriptEnabled ? 'on' : 'off'}`);
    await page.close();
  }
  writeFileSync(new URL('./screenshots/contributor-palette-reading-zones.json', import.meta.url), JSON.stringify(readingZones, null, 2));
} finally {
  await browser.close();
}
