// ── THE CAMP'S GUARDS IN THE BROWSER ─────────────────────────────────────────
// How they walk and wake is in js/utils/guard-rules.js; js/engine.js (guardTurn) does the same as this. A stage with `loot`.

// Black's whole turn on such a stage
function guardAct(){
  const{took,moves}=SemunGuards.turn(bossView(),campaignLevel.loot,i=>fireRange(i),i=>getDragDests(i).move);
  if(took>=0){addLog('Pip has the Gold. The whole camp is awake!');SFX.arrive('knight');}
  else if(moves.length)SFX.move();
  render();
  moves.forEach(m=>heroSlide(m.from,m.to));
  setTimeout(()=>finishBlackTurn(),340);
}
// the status line at the start of your turn
function guardStatus(){
  if(!campaignLevel||!campaignLevel.loot)return '';
  return SemunGuards.holder(pieces)>=0?'They are all after Pip: back to the gold square!':'Red squares are where a guard you see can hit you now. Big dots are their next steps.';
}
// (sq,i)=> draws the Gold, through the fog too, and in the squares in sight the squares a guard can hit from where he stands, and the beats (js/render.js)
const LOOT_ART='<svg viewBox="0 0 100 100"><path d="M18 46 H82 V80 Q82 86 76 86 H24 Q18 86 18 80 Z" fill="#8B5A2B" stroke="#2A1608" stroke-width="5" stroke-linejoin="round"/>'
  +'<path d="M18 46 C18 26 30 22 50 22 C70 22 82 26 82 46 Z" fill="#A9713A" stroke="#2A1608" stroke-width="5" stroke-linejoin="round"/><path d="M26 46 C32 34 40 42 46 36 C54 30 60 42 66 37 C72 34 74 42 75 46 Z" fill="#F5C443" stroke="#7A5410" stroke-width="3"/>'
  +'<path d="M33 48 V86 M67 48 V86" stroke="#F0C94A" stroke-width="5"/><rect x="42" y="44" width="16" height="18" rx="3" fill="#F5C443" stroke="#2A1608" stroke-width="4"/></svg>';
function guardMarker(){
  if(!campaignLevel||!campaignLevel.loot||over)return()=>{};
  const held=SemunGuards.holder(pieces),loot=idx(...campaignLevel.loot),hit=new Set(),walk=new Set(),next=new Set();
  pieces.forEach((p,i)=>{
    if(!p||p.color!=='b'||tileVisibility(i)!=='visible')return;   // in the dark a guard out of sight gives nothing away
    fireRange(i).forEach(j=>{if(!isTileBlocked(j)&&!(pieces[j]&&pieces[j].color==='b'))hit.add(j);});
    if(held<0&&p.beat){p.beat.forEach(j=>walk.add(j));next.add(SemunGuards.ahead(p));}
  });
  const put=(sq,cls,html)=>{const e=document.createElement('span');e.className=cls;e.innerHTML=html||'';sq.appendChild(e);};
  return(sq,i)=>{
    const seen=tileVisibility(i)==='visible';
    if(seen&&walk.has(i)&&!pieces[i])put(sq,next.has(i)?'guard-walk next':'guard-walk');
    if(seen&&hit.has(i))put(sq,'guard-hit');
    if(held<0?i===loot:i===held)put(sq,held<0?'loot':'loot held',LOOT_ART);
  };
}
