/* Propagande-inspired masked text and centre-out metric entrances, without GSAP. */
window.WrappedMotion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = 'cubic-bezier(.16,1,.3,1)';
  const prepared = new Map();
  const active = new Map();
  const canvas = document.createElement('canvas').getContext('2d');
  const minimal = node => reduced.matches || document.body.classList.contains('motion-paused') || node.contains(document.activeElement);
  const cancel = node => {
    const state = active.get(node);
    if (!state) return;
    active.delete(node);
    state.animations.forEach(animation => animation.cancel());
    state.cleanup?.();
  };
  const track = (node, animations, cleanup) => {
    const state = { animations, cleanup };
    active.set(node,state);
    Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (active.get(node) === state) cancel(node);
    });
  };
  const repairKerning = node => {
    const data = prepared.get(node);
    if (!data || data.words || !canvas) return;
    const style = getComputedStyle(node);
    canvas.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    canvas.fontKerning = 'normal';
    data.groups.forEach(chars => chars.forEach((char,index) => {
      const next = chars[index + 1];
      const adjustment = next ? canvas.measureText(char.textContent + next.textContent).width - canvas.measureText(char.textContent).width - canvas.measureText(next.textContent).width : 0;
      char.style.marginRight = `${adjustment}px`;
    }));
  };
  const prepareText = node => {
    if (prepared.has(node)) return prepared.get(node);
    const words = node.matches('p,.copy,.hero-sub');
    const heading = node.matches('h1,h2,h3') ? node : node.closest('h1,h2,h3');
    if (heading && !heading.hasAttribute('aria-label')) heading.setAttribute('aria-label',heading.innerText.replace(/\s+/g,' ').trim());
    const walker = document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) {
      if (!walker.currentNode.parentElement.closest('.sr-only') && walker.currentNode.textContent.trim()) texts.push(walker.currentNode);
    }
    const targets = [], groups = [];
    texts.forEach(text => {
      const fragment = document.createDocumentFragment();
      text.textContent.split(/(\s+)/).forEach(word => {
        if (!word || /^\s+$/.test(word)) { fragment.append(document.createTextNode(word)); return; }
        const mask = document.createElement('span');
        mask.className = 'motion-word';
        if (heading) mask.setAttribute('aria-hidden','true');
        if (words) {
          const inner = document.createElement('span');
          inner.className = 'motion-text';
          inner.textContent = word;
          mask.append(inner);
          targets.push(inner);
        } else {
          const chars = Array.from(word).map(letter => {
            const char = document.createElement('span');
            char.className = 'motion-text';
            char.textContent = letter;
            mask.append(char);
            targets.push(char);
            return char;
          });
          groups.push(chars);
        }
        fragment.append(mask);
      });
      text.replaceWith(fragment);
    });
    const data = { words, targets, groups };
    prepared.set(node,data);
    repairKerning(node);
    return data;
  };
  const revealText = (node, delay = 0, subtle = false) => {
    if (!node || minimal(node)) return false;
    cancel(node);
    if (subtle) {
      const animation = node.animate([
        {transform:'translateY(4px)',opacity:.9},
        {transform:'translateY(0)',opacity:1}
      ],{duration:260,delay:Math.min(delay,60),easing:ease,fill:'backwards'});
      track(node,[animation]);
      return true;
    }
    const { words, targets } = prepareText(node);
    const animations = targets.map((target,index) => target.animate([
      { transform:'translateY(115%)' },
      { transform:'translateY(0)' }
    ],{duration:900,delay:Math.max(0,delay) + Math.min(index * (words ? 60 : 24),600),easing:ease,fill:'backwards'}));
    track(node,animations);
    return true;
  };
  const revealMetric = (node, delay = 0, subtle = false) => {
    if (!node || minimal(node)) return false;
    cancel(node);
    if (subtle) {
      const animation = node.animate([
        {transform:'translateY(6px)',opacity:.85},
        {transform:'translateY(0)',opacity:1}
      ],{duration:260,delay:Math.min(delay,60),easing:ease,fill:'backwards'});
      track(node,[animation]);
      return true;
    }
    let value = node.querySelector(':scope > .metric-value');
    if (!value) {
      value = document.createElement('span');
      value.className = 'metric-value';
      value.append(...node.childNodes);
      node.append(value);
    }
    const text = value.firstChild;
    if (!text || text.nodeType !== Node.TEXT_NODE) return false;
    const bounds = node.getBoundingClientRect();
    // Measure the original, unsplit text run so the final digit positions retain
    // the browser's exact kerning, letter spacing and proportional/tabular widths.
    const positions = Array.from(text.textContent).map((glyph,index) => {
      const range = document.createRange();
      range.setStart(text,index); range.setEnd(text,index + 1);
      const rect = range.getBoundingClientRect();
      return { glyph, left:rect.left - bounds.left, width:rect.width, index };
    });
    const center = (positions.length - 1) / 2;
    const order = positions.slice().sort((a,b) => Math.abs(a.index-center) - Math.abs(b.index-center) || a.index-b.index);
    const layer = document.createElement('span');
    layer.className = 'metric-motion';
    layer.setAttribute('aria-hidden','true');
    const targets = positions.map(position => {
      const digit = document.createElement('span');
      digit.className = 'metric-digit';
      // Generated visual content avoids duplicating the number in textContent,
      // live-region announcements or screen-reader output.
      digit.dataset.glyph = position.glyph;
      digit.style.left = `${position.left}px`;
      digit.style.width = `${position.width}px`;
      layer.append(digit);
      return digit;
    });
    node.classList.add('metric-animating');
    node.append(layer);
    value.style.opacity = '0';
    const animations = targets.map((target,index) => {
      const direction = Math.sign(index-center);
      return target.animate([
        { transform:`translate(${direction * 200}%,${direction * -20}%) scale(.6)`,opacity:.35 },
        { transform:'translate(0,0) scale(1)',opacity:1 }
      ],{duration:800,delay:Math.max(0,delay) + order.findIndex(item => item.index === index) * 45,easing:ease,fill:'backwards'});
    });
    track(node,animations,() => {
      value.style.removeProperty('opacity');
      layer.remove();
      node.classList.remove('metric-animating');
    });
    return true;
  };
  const cancelWithin = container => [...active.keys()].forEach(node => { if (container.contains(node)) cancel(node); });
  const settle = () => [...active.keys()].forEach(cancel);
  const refresh = () => prepared.forEach((_,node) => repairKerning(node));
  reduced.addEventListener('change',event => { if (event.matches) settle(); });
  addEventListener('beforeprint',settle);
  addEventListener('pagehide',settle);
  document.addEventListener('focusin',event => [...active.keys()].forEach(node => { if (node.contains(event.target)) cancel(node); }));
  document.fonts.ready.then(refresh);
  return { revealText, revealMetric, cancelWithin, settle, refresh };
})();
