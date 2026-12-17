async () => {
  await document.fonts.ready;
  scrollTo({top:0,behavior:'instant'});
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const hero=document.querySelector('.hero');
  const title=hero.querySelector('h1'),copy=hero.querySelector('.hero-sub'),cta=hero.querySelector('.start-link'),box=hero.querySelector('.hero-emblem');
  const textBounds=element=>{
    const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT),rects=[];
    while(walker.nextNode()) {
      if(!walker.currentNode.textContent.trim()) continue;
      const range=document.createRange();range.selectNodeContents(walker.currentNode);
      rects.push(...range.getClientRects());
    }
    return {left:Math.min(...rects.map(r=>r.left)),right:Math.max(...rects.map(r=>r.right))};
  };
  const t=textBounds(title),p=textBounds(copy),button=cta.getBoundingClientRect(),b=box.getBoundingClientRect(),h=title.getBoundingClientRect();
  const center=r=>(r.left+r.right)/2;
  const side=b.left>=h.right;
  const group={left:Math.min(t.left,p.left,button.left,b.left),right:Math.max(t.right,p.right,button.right,b.right)};
  return {
    viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},
    styleUrl:[...document.styleSheets].map(s=>s.href).find(url=>url&&url.includes('/responsive-layout.css')),
    titleAlign:getComputedStyle(title).textAlign,copyAlign:getComputedStyle(copy).textAlign,
    visibleTextCenter:center(t),copyTextCenter:center(p),buttonCenter:center(button),
    contentCenterOffset:side ? center(group)-innerWidth/2 : center(t)-innerWidth/2,
    sideBySide:side,boxContained:b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight,
    overlap:!(b.right<=h.left||b.left>=h.right||b.bottom<=h.top||b.top>=h.bottom),
    overflow:document.documentElement.scrollWidth>innerWidth
  };
}
