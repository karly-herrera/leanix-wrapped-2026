(() => {
  const finale = document.querySelector('#thank-you');
  const heading = finale?.querySelector('h2');
  if (!heading || !('IntersectionObserver' in window) || !Element.prototype.animate) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const celebration = document.createElement('div');
  celebration.className = 'finale-celebration';
  celebration.setAttribute('aria-hidden', 'true');
  finale.append(celebration);

  const colors = ['#65c1ff', '#d5fa42', '#b8a5f5', '#8ee9d5', '#ffe078'];
  let animations = [];
  let run = 0;
  let played = false;
  let inView = false;

  const clearCelebration = () => {
    run++;
    animations.forEach(animation => animation.cancel());
    animations = [];
    celebration.replaceChildren();
    celebration.classList.remove('is-static');
  };

  const staticSparkles = () => {
    celebration.classList.add('is-static');
    for (let index = 0; index < 8; index++) {
      const piece = document.createElement('span');
      piece.className = 'finale-confetti sparkle';
      piece.style.setProperty('--celebration-color', colors[index % colors.length]);
      piece.style.left = `${index < 4 ? 7 + index * 6 : 75 + (index - 4) * 6}%`;
      piece.style.top = `${index % 2 ? 76 : 24}%`;
      celebration.append(piece);
    }
  };

  const celebrate = () => {
    clearCelebration();
    played = true;
    if (reducedMotion.matches || matchMedia('print').matches || document.body.classList.contains('motion-paused')) {
      staticSparkles();
      return;
    }
    const token = run;
    const width = finale.clientWidth;
    const height = finale.clientHeight;
    for (let index = 0; index < 36; index++) {
      const piece = document.createElement('span');
      piece.className = `finale-confetti${index % 4 === 0 ? ' sparkle' : ''}`;
      piece.style.setProperty('--celebration-color', colors[index % colors.length]);
      piece.style.left = `${index % 2 ? 92 : 8}%`;
      piece.style.top = `${70 + index % 3 * 3}%`;
      celebration.append(piece);
      const direction = index % 2 ? -1 : 1;
      const x = direction * Math.min(width * .18, 34 + index % 7 * 25);
      const y = -Math.min(height * .38, 340) - index % 5 * 18;
      animations.push(piece.animate([
        { opacity: 0, transform: 'translate(0,0) rotate(0deg) scale(.6)' },
        { offset: .12, opacity: .9 },
        { offset: .5, opacity: .9, transform: `translate(${x}px,${y}px) rotate(${index * 31}deg) scale(1)` },
        { opacity: 0, transform: `translate(${x * 1.35}px,${90 + index % 4 * 25}px) rotate(${index * 53 + 160}deg) scale(.85)` },
      ], {
        duration: 1900 + index % 5 * 100,
        delay: index % 4 * 45,
        easing: 'cubic-bezier(.2,.65,.35,1)',
        fill: 'both',
      }));
    }
    Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (run === token) clearCelebration();
    });
  };

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= .35) {
        inView = true;
        if (!played) celebrate();
      } else if (entry.boundingClientRect.bottom <= 0 || entry.boundingClientRect.top >= innerHeight) {
        inView = false;
        played = false;
        clearCelebration();
      }
    }
  }, { threshold: [0, .35] });
  observer.observe(heading);

  const settleCelebration = () => {
    clearCelebration();
    if (inView && played && (reducedMotion.matches || document.body.classList.contains('motion-paused'))) staticSparkles();
  };
  reducedMotion.addEventListener('change', settleCelebration);
  addEventListener('beforeprint', clearCelebration);
  addEventListener('pagehide', clearCelebration);
})();
