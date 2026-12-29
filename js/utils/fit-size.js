// ── MENUS AND POP-UPS KEEP ONE SIZE ──────────────────────────────────────────
// A box is as tall as its longest text needs from the start, so nothing grows or moves as the words in it change
// (the user, 2026-12-28). keepSize draws every text the box can show in a hidden copy of it, as wide as the box is
// now, and gives the box the tallest one's height; a box with a max-height stops there and scrolls, as before.
//   el      the box, on screen already (a hidden one has no width to measure by)
//   key     whatever else the texts depend on; the window's size is always part of it
//   list    the texts, in any form draw understands (or a function that makes the list, called only when needed)
//   draw    draw(copy, text) fills the copy with one of them
// It returns the height. Measured once for each key, so it can be called on every render.
let keptSizes=new Map();
function keepSize(el,key,list,draw){
  if(!el||!el.offsetWidth)return 0;
  const k=[el.id,innerWidth,innerHeight,el.offsetWidth,key].join('|');
  if(!keptSizes.has(k)){
    const copy=el.cloneNode(true),s=copy.style;
    s.position='absolute';s.visibility='hidden';s.pointerEvents='none';s.height='auto';s.minHeight='0';s.width=el.offsetWidth+'px';
    el.parentNode.appendChild(copy);
    let tall=0;
    try{for(const text of typeof list==='function'?list():list){draw(copy,text);tall=Math.max(tall,copy.offsetHeight);}}
    finally{copy.remove();}
    keptSizes.set(k,tall);
  }
  el.style.minHeight=keptSizes.get(k)+'px';
  return keptSizes.get(k);
}
// the boxes that are filled once as they open: measured again when the window changes, or when the game's font
// arrives after them
function refitSizes(){
  fitSpDesc();fitLeaveText();fitResetText();fitBriefing();fitCamp();fitChapterAbout();fitPvpStatus();tutFitClear();   // those not on screen do nothing
  renderBossBox();
  if(document.getElementById('skill-tree').classList.contains('show'))renderSkillCard(skillShown);
}
window.addEventListener('resize',()=>requestAnimationFrame(refitSizes));
if(document.fonts&&document.fonts.addEventListener)document.fonts.addEventListener('loadingdone',()=>{
  const again=()=>{keptSizes=new Map();refitSizes();};
  // a font already kept by the browser can arrive before the scripts these boxes need
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',again,{once:true});else again();
});
