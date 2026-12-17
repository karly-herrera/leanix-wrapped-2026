async () => {
  const browser = document.querySelector('.contributor-browser');
  const cards = [...browser.querySelectorAll('.contributor')];
  const next = browser.querySelector('[data-contributor-next]');
  const previous = browser.querySelector('[data-contributor-previous]');
  const names = ['Marvin Rohde','Patrick Surrey','Zargham Khan'];
  const failures = [];
  const check = (value,message) => { if (!value) failures.push(message); };
  const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const state = () => ({
    active:cards.findIndex(card => !card.hidden),
    visible:cards.filter(card => getComputedStyle(card).display !== 'none').length,
    position:browser.querySelector('[data-contributor-position]').textContent,
    announcement:browser.querySelector('[data-contributor-status]').textContent
  });
  check(browser.getAttribute('aria-roledescription') === 'carousel','Missing carousel semantics');
  const section = document.querySelector('#people');
  check(!section.textContent.includes('The people behind it'),'Contributor caption remains');
  check(!section.textContent.includes('Behind every shared component, there are people making it happen. Meet three contributors behind the work.'),'Contributor supporting paragraph remains');
  check(section.getAttribute('aria-labelledby') === 'people-title' && document.querySelector('#people-title').textContent.trim(),'Contributor section lost its accessible heading');
  check(!browser.querySelector('.contributor-selectors,.contributor-keyboard-hint'),'Adjacent contributor panel/list removed');
  check([previous,next].every(button => button.type === 'button' && button.getAttribute('aria-label') && button.querySelector('svg[aria-hidden="true"]')),'Semantic named arrow controls');
  check([previous,next].every(button => { const r = button.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }),'44px arrow targets');
  const releasePosition = document.querySelector('.release-position').textContent;
  browser.scrollIntoView({behavior:'instant',block:'center'});
  await frame();
  const initialScroll = scrollY;
  next.focus({preventScroll:true});
  next.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}));
  const states = [];
  for (let i = 0; i < cards.length; i++) {
    if (i) next.click();
    await Promise.all(browser.querySelector('.contributors').getAnimations().map(animation => animation.finished.catch(() => {})));
    const result = state();
    states.push(result);
    const card = cards[i];
    const image = card.querySelector('img');
    const imageStyle = getComputedStyle(image);
    check(result.active === i && result.visible === 1,`Selection ${i + 1}`);
    check(result.position === `0${i + 1} / 03`,`Position ${i + 1}`);
    check(result.announcement.includes(`${names[i]}, Software Engineer`),`Announcement ${i + 1}`);
    check(card.querySelector('h3').textContent === names[i],`Real name ${i + 1}`);
    check(card.querySelector('p').textContent === 'Software Engineer',`Role ${i + 1}`);
    check(image.alt === `Portrait of ${names[i]}` && image.src.startsWith('data:image/webp;base64,') && image.complete && image.naturalWidth === 510,`Authentic portrait ${i + 1}`);
    check(imageStyle.borderRadius === '50%' && Math.abs(image.getBoundingClientRect().width - image.getBoundingClientRect().height) < 1,`Circular portrait ${i + 1}`);
     check(getComputedStyle(card.querySelector('h3')).textTransform === 'uppercase',`Trading-card typography ${i + 1}`);
     for (const text of card.querySelectorAll('h3,p')) {
       const style = getComputedStyle(text);
       check(style.backgroundColor === 'rgba(0, 0, 0, 0)' && style.backgroundImage === 'none' && style.boxShadow === 'none',`No text backplate ${i + 1}: ${text.tagName}`);
     }
    check(document.activeElement === next,`Focus retention ${i + 1}`);
    check(scrollY === initialScroll,`Browsing scrolled ${i + 1}`);
    const rect = card.getBoundingClientRect();
    check(rect.left >= 0 && rect.right + 40 <= innerWidth,`Card/backing overflow ${i + 1}`);
    check(rect.height > rect.width,`Vertical collectible proportions ${i + 1}`);
    check(card.querySelector('.contributor-rail')?.getAttribute('aria-hidden') === 'true',`Decorative vertical rail ${i + 1}`);
    check(parseFloat(getComputedStyle(card).borderTopLeftRadius) > parseFloat(getComputedStyle(card).borderTopRightRadius),`Asymmetric corner ${i + 1}`);
    const controls = browser.querySelector('.contributor-browser-controls').getBoundingClientRect();
    check(controls.top >= rect.bottom + 20,`Controls below card ${i + 1}`);
    check(Math.abs((controls.left + controls.right) / 2 - (rect.left + rect.right) / 2) < 1,`Centered controls ${i + 1}`);
    check(!browser.querySelector('.contributor-position').hasAttribute('aria-hidden'),`Accessible position ${i + 1}`);
  }
  next.click(); check(state().active === 0,'Next wraps final to first');
  previous.click(); check(state().active === 2,'Previous wraps first to final');
  previous.click(); check(state().active === 1,'Previous reaches Patrick');
  previous.click(); check(state().active === 0,'Previous reaches Marvin');
  next.click(); check(state().active === 1,'Next reaches Patrick');
  next.click(); check(state().active === 2,'Next reaches Zargham');
  next.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}));
  await frame();
  const animations = browser.getAnimations({subtree:true}).filter(animation => animation.playState === 'running');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) check(animations.length === 0,'Reduced motion animated contributor');
  check(document.querySelector('.release-position').textContent === releasePosition,'Contributor browsing changed releases');
  check(document.documentElement.scrollWidth <= innerWidth,'Document overflow');
  check([...browser.querySelectorAll('button')].every(button => button.getAttribute('aria-label') && button.getAttribute('aria-controls')),'Missing button label/control association');
  return {passed:failures.length === 0,failures,viewport:[innerWidth,innerHeight],reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,states,wraparound:true,releaseUnchanged:true,scrollUnchanged:scrollY === initialScroll,runningAnimations:animations.length};
}
