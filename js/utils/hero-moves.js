// ── PIP'S POWERS IN THE BROWSER ──────────────────────────────────────────────
// How they strike and where they reach is in js/utils/hero-rules.js, which the engine shares (heroBlow, heroShoves and
// the 'stance' and 'blink' actions in js/engine.js do the same as this, in the same order). A hero's buttons are
// beside him on the board (pieceChoices in js/actions.js) and in the panel (syncPieceButtons in js/ui.js).

// one more hit of a hero's blow, on an enemy at j; returns the log's note
function heroHit(j,attacker,color,why,dmg=1){
  const q=pieces[j];
  q.hp-=dmg;flashSq(j,'hit-flash');
  const qs=standUp(q,dmg);
  if(q.boss)dmgPop(j,dmg);
  if(q.fortified)q.lastHitTurn=whiteTurnCount;
  q.exposedAt=j;
  if(color==='w'&&q.hp>0)blackHitBy.push({target:j,attacker});
  if(q.hp<=0){
    showDeath(j,q.color,q.type);SFX.fall(q.type);
    pieces[j]=null;
    if(campaignLevel){const cr=checkCampaignWin(true);if(cr)over=true;}
    else if(q.type==='king')over=true;
    return q.type+'@'+sqName(j)+' ✕ ('+why+')';
  }
  return (q.type==='scarecrow'?scarecrowHit(j,q,dmg,qs):q.type+'@'+sqName(j)+' '+q.hp+'HP')+' ('+why+')';
}
// Piercing Thrust and Wide Swing: the enemies a blow lands on besides its target
function heroBlow(attacker,target,color){
  const notes=[];
  for(const j of SemunHero.also(bossView(),attacker,target))if(!over&&isFoe(pieces[j],color))notes.push(heroHit(j,attacker,color,'Pip’s blow'));
  return notes;
}
// Smash, once every other shot has landed: `blows` are {attacker, target, t (who was hit)}
function heroShoves(blows,color){
  const notes=[];
  for(const{attacker,target,t}of blows){
    if(over||pieces[target]!==t||!pieces[attacker])continue;   // it fell
    const s=SemunHero.shove(bossView(),attacker,target);
    if(!s)continue;
    if(s.to>=0){
      delete (t.color==='w'?whiteTargets:blackTargets)[target];
      pieces[target]=null;pieces[s.to]=t;
      if(t.type==='pawn')t.firstMove=false;
      delete t.unmoved;
      blackHitBy.forEach(h=>{if(h.target===target)h.target=s.to;});
      notes.push(t.type+' pushed to '+sqName(s.to));
      heroSlide(target,s.to);
    }else if(pieces[attacker].hero.crash){
      notes.push(heroHit(target,attacker,color,'crash'));
      if(!over&&s.into>=0&&isFoe(pieces[s.into],color))notes.push(heroHit(s.into,attacker,color,'crash'));
    }
  }
  return notes;
}
// the pushed piece is seen sliding to its new square, once the board has been drawn again
function heroSlide(from,to){
  setTimeout(()=>{
    const el=sqElAt(to),art=el&&el.querySelector&&el.querySelector('.piece');
    if(!art||!art.animate||!squareSeen(to))return;
    art.animate([{translate:(COL(from)-COL(to))*sqPx+'px '+(ROW(from)-ROW(to))*sqPx+'px'},{translate:'0 0'}],{duration:220,easing:'ease-out'});
  },0);
}

// ── Switch Stance: free, as often as you like (no skill teaches it, or Trade Places, since 2026-12-29: for old replays) ────────────────────────────────
function switchStance(i){
  const p=pieces[i];
  if(!p||!p.hero||!p.hero.stance||p.hero.captain||ordersOnly(p.color))return;
  if(p.cross)delete p.cross;else p.cross=true;
  SFX.select();flashSq(i,'heal-flash');
  render();syncUI();
  setStatus(heroText(p.hero,p.color,p));
}
function stanceLabel(p){return p.cross?'Strike ✕':'Strike ＋';}   // what a press changes to

// Under the panel's second button: Switch Stance, or the Whirlwind where he has that (a Captain, who has no need of a stance)
function heroSecond(){const i=pieceInHand();if(i>=0&&pieces[i]&&pieces[i].hero&&pieces[i].hero.whirl)castWhirl(i);else switchStance(i);}
// How long until each of his powers is ready, on Pip himself and always in sight (the user, 2026-12-29: "I can't see how
// many turns left until whirlwind"): the power's own sign, gold when ready, dark with the turns left until then
function heroBadges(i){
  const h=pieces[i].hero,out=[];
  if(h.whirl)out.push(['whirl','Whirlwind',whirlWait(i)]);
  if(h.blink)out.push(['blink','Blink',blinkWait(i)]);
  return out.map(([icon,name,w],k)=>'<div class="hero-ready'+(w?' resting':'')+'" style="'+(k?'left':'right')+':2%" title="'+name+(w?' in '+w:' ready')+'">'+(w?'<b>'+w+'</b>':uiLabel(icon,''))+'</div>').join('');
}

// What a power's button says: its sign and name, or, while it rests, the turns left in place of the sign, so that the
// number comes first and is never cut off (the user, 2026-12-29: "I cannot see how many turns left from the button")
function powerLabel(icon,name,w){
  return w?'<b class="wait-turns" title="Ready in '+w+(w>1?' turns':' turn')+'">'+w+'</b><span>'+name+'</span>':uiLabel(icon,name);
}

// ── Blink: his move, to any square his side sees ─────────────────────────────
let blinkMode=false,blinkSrc=-1;
function blinkWait(i){return SemunHero.blinkWait(pieces[i],whiteTurnCount);}
function blinkTargets(i){
  if(pieces[i].landed)return [];   // he came in by order this turn (js/utils/landing.js)
  return SemunHero.blinkTo(bossView(),i,j=>tileData[j]==='undergrowth',j=>mapCheat||visibleTo(j,pieces[i].color));
}
function startBlink(){
  const i=[...selectedPieces][0],p=i===undefined?null:pieces[i];
  if(!p||p.color!==myColor()||blinkWait(i)>0)return;
  if(ordersOnly(p.color)){setStatus(HALF_TURN_MSG);return;}
  blinkMode=true;blinkSrc=i;scryMode=false;meteorMode=false;targetMode=false;orderTurns=0;
  render();syncUI();
  setStatus(p.hero.swap?'Tap a lit square, or a friend to trade places':'Tap a lit square: Pip is there at once');
}
function cancelBlink(){blinkMode=false;blinkSrc=-1;render();syncUI();}
function castBlink(from,to){
  const p=pieces[from];
  if(!p||blinkWait(from)>0||!blinkTargets(from).includes(to))return;
  const tgts=p.color==='w'?whiteTargets:blackTargets,friend=pieces[to];
  delete tgts[from];delete tgts[to];
  p.firstMove=false;delete p.order;p.blinked=whiteTurnCount;
  if(friend){if(friend.type==='pawn')friend.firstMove=false;delete friend.order;delete friend.unmoved;}   // Trade Places
  pieces[from]=friend;pieces[to]=p;
  blinkMode=false;blinkSrc=-1;selectedPieces=new Set();
  movedThisTurn=to;                    // it was his move: he holds his fire (a friend he traded with does not)
  addLog(friend?'Pip trades places with the '+friend.type:'Pip blinks to '+sqName(to));
  SFX.scry();
  render();flashSq(from,'order-flash');flashSq(to,'order-flash');
  endTurn();
}
