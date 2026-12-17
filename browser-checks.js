() => {
  const channel = value => { const v = value / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  const luminance = rgb => .2126 * channel(rgb[0]) + .7152 * channel(rgb[1]) + .0722 * channel(rgb[2]);
  const rgb = value => (value.match(/[\d.]+/g) || []).map(Number);
  const background = element => {
    for (let node = element; node; node = node.parentElement) {
      const color = rgb(getComputedStyle(node).backgroundColor);
      if (color.length === 3 || color[3] === 1) return color;
    }
    return [23, 24, 25];
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const contrastFailures = [];
  let checkedTextNodes = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const element = node.parentElement;
    if (!node.textContent.trim() || element.closest('script,style,svg,[aria-hidden="true"],[hidden],button:disabled')) continue;
    const style = getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden' || !element.getClientRects().length) continue;
    const foregroundLuminance = luminance(rgb(style.color));
    const backgroundLuminance = luminance(background(element));
    const ratio = (Math.max(foregroundLuminance, backgroundLuminance) + .05) / (Math.min(foregroundLuminance, backgroundLuminance) + .05);
    const size = parseFloat(style.fontSize);
    const required = size >= 24 || size >= 18.66 && parseInt(style.fontWeight) >= 700 ? 3 : 4.5;
    checkedTextNodes++;
    if (ratio + .01 < required) contrastFailures.push({text: node.textContent.trim(),ratio: +ratio.toFixed(2),required});
  }
  const expected = {
    foundation: ['35.7%', '13', '81'], together: ['30', '215', '128'],
    access: ['196'], releases: ['511', '39', '74', '16', '5'], components: ['3,098', '568', '438']
  };
  const metrics = Object.fromEntries(Object.keys(expected).map(id => [id,[...document.querySelectorAll(`#${id} strong`)].map(node => node.textContent)]));
  const metricFailures = Object.keys(expected).filter(id => JSON.stringify(expected[id]) !== JSON.stringify(metrics[id]));
  return {
    viewport: {width:innerWidth,height:innerHeight},
    pageWidth: document.documentElement.scrollWidth,
    overflow: document.documentElement.scrollWidth > innerWidth + 1,
    checkedTextNodes, contrastFailures, metrics, metricFailures,
    headings: [...document.querySelectorAll('h1,h2')].map(node => ({level:node.tagName,text:node.textContent})),
    reducedMotion: matchMedia('(prefers-reduced-motion:reduce)').matches,
    animation: getComputedStyle(document.querySelector('.ribbon-drift')).animationName,
    currentChapter: document.body.dataset.chapter,
    currentChapterDot: document.querySelector('.chapter-dots [aria-current]')?.getAttribute('href') || null,
    dockVisible: !document.querySelector('.story-dock').hidden,
    auroraTransform: getComputedStyle(document.querySelector('.aurora-field')).transform,
    menuExpanded: document.querySelector('.menu-trigger').getAttribute('aria-expanded'),
    menuHidden: document.querySelector('.menu-list').hidden,
    hiddenContent: [...document.querySelectorAll('.reveal')].filter(node => getComputedStyle(node).opacity === '0').length
  };
}
