async () => {
  const browser = document.querySelector('.release-browser');
  const cards = [...browser.querySelectorAll('.release-item')];
  const next = browser.querySelector('[data-release-next]');
  const previous = browser.querySelector('[data-release-previous]');
  const expected = [
    ['511','Storybook commits'],
    ['39','component library changelog updates'],
    ['74','design tickets resolved'],
    ['16','design system releases'],
    ['5','new or redesigned components in Figma']
  ];
  const failures = [];
  const check = (value, message) => { if (!value) failures.push(message); };
  const snapshot = () => ({
    active: cards.findIndex(card => !card.hidden),
    visible: cards.filter(card => getComputedStyle(card).display !== 'none').length,
    position: browser.querySelector('[data-release-position]').textContent,
    announcement: browser.querySelector('[data-release-status]').textContent
  });
  const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  check(browser.classList.contains('is-carousel'), 'Desktop carousel not enhanced');
  check(!browser.querySelector('.release-selectors,.release-browser-caption,.release-keyboard-hint'), 'Adjacent release panel/list removed');
  check([previous,next].every(button => button.type === 'button' && button.getAttribute('aria-label') && button.querySelector('svg[aria-hidden="true"]')), 'Semantic named arrow controls');
  check([previous,next].every(button => { const r = button.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }), '44px arrow targets');
  browser.scrollIntoView({behavior:'instant',block:'center'});
  await frames();
  const initialScroll = scrollY;
  next.focus({preventScroll:true});
  next.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}));
  const states = [];
  for (let index = 0; index < cards.length; index++) {
    if (index) next.click();
    await Promise.all(browser.querySelector('.release-grid').getAnimations().map(animation => animation.finished.catch(() => {})));
    const state = snapshot();
    states.push(state);
    check(state.active === index && state.visible === 1, `Selection ${index + 1}`);
    check(state.position === `${String(index + 1).padStart(2,'0')} / 05`, `Position ${index + 1}`);
    check(cards[index].querySelector('strong').textContent === expected[index][0], `Value ${index + 1}`);
    check(cards[index].querySelector('p').innerText.replace(/\s+/g,' ') === expected[index][1], `Meaning ${index + 1}`);
    check(state.announcement.includes(expected[index][0]), `Announcement ${index + 1}`);
    check(document.activeElement === next, `Focus moved on selection ${index + 1}`);
    check(cards[index].querySelector('svg').getAttribute('aria-hidden') === 'true', `Decorative artwork ${index + 1}`);
    check(scrollY === initialScroll, `Browsing changed scroll ${index + 1}`);
    const rect = cards[index].getBoundingClientRect();
    check(rect.left >= 0 && rect.right <= innerWidth, `Card overflow ${index + 1}`);
    check(Math.abs(rect.width - rect.height) < 2, `Square cover ${index + 1}`);
    const valueRect = cards[index].querySelector('strong').getBoundingClientRect();
    const labelRect = cards[index].querySelector('p').getBoundingClientRect();
    check(valueRect.bottom <= labelRect.top && labelRect.bottom <= rect.bottom, `Readable value/label ${index + 1}`);
    const controls = browser.querySelector('.release-browser-controls').getBoundingClientRect();
    check(controls.top >= rect.bottom + 20, `Controls below card ${index + 1}`);
    check(Math.abs((controls.left + controls.right - rect.left - rect.right) / 2) < 1, `Centered controls ${index + 1}`);
    check(!browser.querySelector('.release-position').hasAttribute('aria-hidden'), `Accessible position ${index + 1}`);
  }
  next.click();
  check(snapshot().active === 0, 'Next wraps final to first');
  previous.click();
  check(snapshot().active === 4, 'Previous wraps first to final');
  for (let index = 3; index >= 0; index--) { previous.click(); check(snapshot().active === index, `Previous to ${index + 1}`); }
  for (let index = 1; index < 5; index++) { next.click(); check(snapshot().active === index, `Next to ${index + 1}`); }
  next.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',bubbles:true}));
  await frames();
  const animations = browser.getAnimations({subtree:true}).filter(animation => animation.playState === 'running');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) check(animations.length === 0, 'Reduced motion animated');
  check(document.documentElement.scrollWidth <= innerWidth, 'Document overflow');
  check([...browser.querySelectorAll('button')].every(button => button.getAttribute('aria-label')), 'Button lacks accessible label');
  return {passed:failures.length === 0,failures,viewport:[innerWidth,innerHeight],reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,states,wraparound:true,runningAnimations:animations.length,scrollUnchanged:scrollY === initialScroll};
}
