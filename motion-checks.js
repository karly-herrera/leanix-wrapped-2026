async () => {
  const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  document.querySelector('#access').scrollIntoView({behavior:'instant'});
  await frames();
  const normal = {
    chapter:document.body.dataset.chapter,
    warm:document.documentElement.style.getPropertyValue('--warm-opacity'),
    animation:getComputedStyle(document.querySelector('.ribbon-drift')).animationName,
    transition:getComputedStyle(document.querySelector('.aurora-field')).transitionDuration,
    revealed:[...document.querySelectorAll('#access .reveal')].every(node=>node.classList.contains('visible'))
  };
  document.querySelector('[data-pause]').click();
  const paused = {
    state:document.querySelector('[data-pause]').getAttribute('aria-pressed'),
    animation:getComputedStyle(document.querySelector('.ribbon-drift')).animationPlayState,
    transition:getComputedStyle(document.querySelector('.aurora-field')).transitionDuration
  };
  document.querySelector('[data-replay]').click();
  await frames();
  const replay = {chapter:document.body.dataset.chapter,scrollY};
  document.querySelector('[data-pause]').click();
  const resumed = !document.body.classList.contains('motion-paused');
  const passed = normal.chapter==='4' && normal.warm==='0.7' && normal.animation==='ribbon-drift' && normal.transition==='1.8s' && normal.revealed && paused.state==='true' && paused.animation==='paused' && paused.transition==='0s' && replay.chapter==='0' && replay.scrollY===0 && resumed;
  return {url:location.href,width:innerWidth,normal,paused,replay,resumed,passed};
}
