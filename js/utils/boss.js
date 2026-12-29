// ── A MONSTER'S TURN ─────────────────────────────────────────────────────────
// The browser's side of the campaign's monsters: how they fight is in js/utils/boss-rules.js, which the engine shares
// (bossTurn in js/engine.js deals the same damage in the same order), and how they look in js/utils/boss-art.js.
function bossView(){return{C:COLS,R:ROWS,B:pieces,blocked:isTileBlocked,sea:j=>tileData[j]==='sea'};}
function bossHere(){return !!campaignLevel&&SemunBoss.find(pieces)>=0;}

// at the head of Black's turn: the marked squares are struck, then it moves and marks the next, then `then` runs, unless
// that ended the stage. A stage begun again meanwhile drops it.
function bossAct(then){
  const board=pieces,at=SemunBoss.find(pieces),{struck,hits}=SemunBoss.strike(bossView(),at);
  const land=()=>{
    if(pieces!==board)return;
    bossHits(hits);
    if(over){finishBlackTurn();return;}
    const did=SemunBoss.plan(bossView(),at),p=pieces[did.at];
    if(did.at!==at)for(const i in whiteTargets)if(whiteTargets[i]===at)whiteTargets[i]=did.at;   // your aim follows it
    if(did.rose.length){campaignEntered+=did.rose.length;addLog(did.rose.length>1?did.rose.length+' pawns climb out of the sand':'A pawn climbs out of the sand');SFX.arrive('pawn');}
    if(did.changed)addLog(SemunBoss.KINDS[p.type].the+': '+SemunBoss.pattern(p.boss).name);
    render();did.rose.forEach(spawnFlash);
    if(did.changed)bossRoar(did.at);
    if(did.at!==at){SFX.move();animatePieceMove(at,did.at,p.type,'b',true,()=>{},260);}
    setTimeout(()=>{if(pieces===board)then();},did.at!==at||did.rose.length||did.changed?320:60);
  };
  if(struck.length)bossStrikeFx(at,struck,land);else land();
}
function bossHits(hits,name){   // `name`: whose blow it was, when it is not a monster's (js/utils/finale.js)
  const msgs=[];name=name||SemunBoss.KINDS[pieces[SemunBoss.find(pieces)].type].the;
  for(const h of hits){
    if(over)break;
    const t=pieces[h.at];
    t.hp-=h.dmg;flashSq(h.at,'hit-flash');dmgPop(h.at,h.dmg);
    if(t.fortified)t.lastHitTurn=whiteTurnCount;
    t.exposedAt=h.at;
    if(t.type==='king')campaignKingHit=true;
    if(t.hp<=0){
      showDeath(h.at,t.color,t.type);SFX.fall(t.type);
      pieces[h.at]=null;
      msgs.push(t.type+'@'+sqName(h.at)+' ✕');
      if(checkCampaignWin(true))over=true;
    }else msgs.push(t.type+'@'+sqName(h.at)+' '+t.hp+'HP');
  }
  if(msgs.length)addLog(name+' hits '+msgs.join(', '),true);
}

// ── what it is doing, in words ───────────────────────────────────────────────
function bossPiece(){return campaignLevel?pieces[SemunBoss.find(pieces)]||null:null;}
// the status line on your turns: 'The Mummy: Bandages, 3 turns left'
function bossStatus(){
  const p=bossPiece();if(!p)return '';
  return SemunBoss.KINDS[p.type].the+': '+SemunBoss.pattern(p.boss).name+' '+bossTurnsText(p.boss);
}
function bossTurnsText(b){return b.turns===1?'for 1 more turn':'for '+b.turns+' more turns';}
