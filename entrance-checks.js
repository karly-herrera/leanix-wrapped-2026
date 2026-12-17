async () => {
  const frames = async () => { for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); };
  const finite = () => document.getAnimations().filter(animation => animation.effect.getComputedTiming().iterations !== Infinity && animation.effect.target.closest('main'));
  const records = [];
  // Restore the beginning, then re-arm the one-shot entrances through the real control.
  scrollTo({top:0,behavior:'instant'});
  await frames();
  document.querySelector('[data-replay]').click();
  await frames();
  for (const selector of ['.hero','#foundation','#together','#people','#access','#releases','#components','#thank-you']) {
    const section = document.querySelector(selector);
    section.scrollIntoView({behavior:'instant'});
    await frames();
    const animations = finite().filter(animation => section.contains(animation.effect.target));
    const timings = animations.map(animation => ({target:animation.effect.target.tagName,delay:animation.effect.getTiming().delay,duration:animation.effect.getTiming().duration}));
    await Promise.allSettled(animations.map(animation => animation.finished));
    const invisible = [...section.querySelectorAll('h1,h2,h3,p,strong')].filter(node => getComputedStyle(node).opacity === '0').length;
    records.push({selector,timings,invisible,overflow:document.documentElement.scrollWidth > innerWidth + 1});
  }
  scrollTo({top:0,behavior:'instant'});
  await frames();
  const revisit = finite().filter(animation => document.querySelector('.hero').contains(animation.effect.target)).length;
  document.querySelector('[data-pause]').click();
  const paused = {finite:finite().length,ribbon:getComputedStyle(document.querySelector('.ribbon-drift')).animationPlayState};
  document.querySelector('[data-replay]').click();
  await frames();
  const replayPaused = {scrollY,finite:finite().length};
  document.querySelector('[data-pause]').click();
  return {viewport:{width:innerWidth,height:innerHeight},reducedMotion:matchMedia('(prefers-reduced-motion:reduce)').matches,records,revisit,paused,replayPaused,passed:records.every(record => record.invisible === 0 && !record.overflow) && revisit === 0 && paused.finite === 0 && paused.ribbon === 'paused' && replayPaused.scrollY === 0 && replayPaused.finite === 0};
}
