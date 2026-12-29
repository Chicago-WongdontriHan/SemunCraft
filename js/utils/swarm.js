// ── THE SWARM, AND PIP'S WHIRLWIND, IN THE BROWSER ───────────────────────────
// The stage where Pip stands alone (`swarm` on a level). How the crowd moves is in js/utils/swarm-rules.js and what the
// Whirlwind reaches in js/utils/hero-rules.js; js/engine.js (swarmTurn, the 'whirl' action) does the same as this.

// Black's whole turn on such a stage: everyone moves, then the wave due comes in
function swarmAct(){
  const moves=SemunSwarm.march(bossView(),i=>fireRange(i),i=>getDragDests(i).move);
  if(moves.length){addLog('The swarm comes on');SFX.move();}
  render();
  moves.forEach(m=>heroSlide(m.from,m.to));
  campaignWaveIn();
  setTimeout(()=>finishBlackTurn(),340);
}

// ── Whirlwind: his move, everyone within 2 squares ───────────────────────────
function whirlWait(i){return SemunHero.whirlWait(pieces[i],whiteTurnCount);}
function whirlLabel(i){const w=whirlWait(i);return w?'Whirlwind in '+w:'Whirlwind';}
function castWhirl(i){
  const p=pieces[i];
  if(over||thinking||!p||p.color!==myColor()||whirlWait(i)>0||ordersOnly(p.color))return;
  p.firstMove=false;delete p.order;p.whirled=whiteTurnCount;
  selectedPieces=new Set();movedThisTurn=i;   // it was his move: no other blow this turn
  const notes=[];
  let fell=0;
  for(const j of SemunHero.whirlOver(bossView(),i)){
    if(over||!isFoe(pieces[j],p.color))continue;
    notes.push(heroHit(j,i,p.color,'Whirlwind',SemunHero.WHIRL_HIT));
    if(!pieces[j])fell++;
  }
  p.hp=Math.min(p.maxHp,p.hp+fell);
  addLog('Pip’s Whirlwind: '+(fell?fell+' down'+(p.hp<p.maxHp||fell?', and he catches his breath':''):'nobody fell'),true);
  SFX.scry();render();whirlFx(i);
  if(over){whiteTurnCount++;movedThisTurn=-1;blackHitBy=[];orderEndsGame('w');return;}   // the turn that won it counts too
  endTurn();
}
// a ring of steel opening round him, and Pip going round in the middle of it
function whirlFx(i){
  setTimeout(()=>{
    const el=typeof sqElAt==='function'&&sqElAt(i),art=el&&el.querySelector&&el.querySelector('.piece');
    if(!art||!art.animate)return;
    art.animate([{rotate:'0deg'},{rotate:'720deg'}],{duration:520,easing:'ease-out'});
    const ring=document.createElement('div'),b=el.getBoundingClientRect();
    ring.className='whirl-ring';
    ring.style.cssText='left:'+(b.left+b.width/2)+'px;top:'+(b.top+b.height/2)+'px;width:'+b.width*5+'px;height:'+b.height*5+'px';
    document.body.appendChild(ring);
    setTimeout(()=>ring.remove(),560);
  },0);
}
