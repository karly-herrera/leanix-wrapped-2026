async () => {
  const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const chapter = async index => {
    for (let frame = 0; frame < 180; frame++) {
      await frames();
      if (document.body.dataset.chapter === String(index)) return;
    }
  };
  const check = (condition, label) => { if (!condition) failures.push(label); };
  const failures = [];
  scrollTo({top:0,behavior:'instant'});
  await chapter(0);
  const initialTransform = getComputedStyle(document.querySelector('.aurora-field')).transform;
  check(document.body.dataset.chapter === '0', 'Initial chapter');
  check(document.querySelector('[data-previous]').disabled, 'Previous disabled at beginning');
  document.querySelector('[data-next]').click();
  await chapter(1);
  check(document.body.dataset.chapter === '1', 'Next navigates to foundation');
  check(document.querySelector('.chapter-dots [aria-current]')?.hash === '#foundation', 'Active chapter dot');
  check(getComputedStyle(document.querySelector('.aurora-field')).transform !== initialTransform, 'Aurora changes with chapter');
  document.querySelector('[data-previous]').click();
  await chapter(0);
  check(document.body.dataset.chapter === '0', 'Previous returns to beginning');
  document.querySelector('[data-pause]').click();
  check(document.querySelector('[data-pause]').getAttribute('aria-pressed') === 'true', 'Pause state');
  check(getComputedStyle(document.querySelector('.ribbon-drift')).animationPlayState === 'paused', 'Pause stops ribbon animation');
  document.querySelector('#thank-you').scrollIntoView({behavior:'instant'});
  await chapter(7);
  check(document.body.dataset.chapter === '7', 'Finale chapter');
  check(document.querySelector('[data-next]').disabled, 'Next disabled at finale');
  document.querySelector('[data-replay]').click();
  await chapter(0);
  check(document.body.dataset.chapter === '0', 'Replay returns to beginning');
  check(scrollY === 0, 'Replay scroll position');
  document.querySelector('[data-pause]').click();
  check(document.querySelector('[data-pause]').getAttribute('aria-pressed') === 'false', 'Resume state');
  return {failures,passed:failures.length===0,url:location.href,viewport:{width:innerWidth,height:innerHeight},reducedMotion:matchMedia('(prefers-reduced-motion:reduce)').matches};
}
