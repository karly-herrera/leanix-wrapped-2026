async () => {
  await document.fonts.ready;
  const results=[];
  for (const id of ['foundation','together','people','access','releases','components']) {
    const section=document.getElementById(id);
    section.scrollIntoView({behavior:'instant',block:'start'});
    let previous='',stable=0;
    for (let frame=0;frame<80&&stable<12;frame++) {
      await new Promise(resolve=>requestAnimationFrame(resolve));
      const card=section.querySelector('.foundation-card:not([hidden]),.team-stat:not([hidden]),.contributor:not([hidden]),.access-stat:not([hidden]),.release-item:not([hidden]),.component-ranking');
      const s=section.getBoundingClientRect(),c=card.getBoundingClientRect();
      const value=[s.top,s.height,c.top,c.height].map(n=>n.toFixed(1)).join(',');
      stable=value===previous ? stable+1 : 0;
      previous=value;
    }
    if(stable<12) throw new Error(`Layout did not settle for ${id}`);
    const title=section.querySelector('h2'),copy=section.querySelector('.chapter-heading .copy');
    const h=title.getBoundingClientRect(),p=copy.getBoundingClientRect();
    const item=section.querySelector('.foundation-card:not([hidden]),.team-stat:not([hidden]),.contributor:not([hidden]),.access-stat:not([hidden]),.release-item:not([hidden]),.component-ranking');
    const r=item.getBoundingClientRect();
    const image=item.querySelector('img'),photo=image?.getBoundingClientRect();
    results.push({id,titleAlign:getComputedStyle(title).textAlign,copyAlign:getComputedStyle(copy).textAlign,titleCenterOffset:(h.left+h.right)/2-innerWidth/2,copyCenterOffset:(p.left+p.right)/2-innerWidth/2,itemCenterOffset:(r.left+r.right)/2-innerWidth/2,gap:p.top-h.bottom,itemTop:r.top,itemBottom:r.bottom,imageUncut:!photo || photo.left>=r.left-1&&photo.right<=r.right+1&&photo.top>=r.top-1&&photo.bottom<=r.bottom+1,overflow:document.documentElement.scrollWidth>innerWidth});
  }
  return {viewport:{width:innerWidth,height:innerHeight},sections:results};
}
