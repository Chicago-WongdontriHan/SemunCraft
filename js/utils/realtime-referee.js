// ── THE REFEREE OF A REAL-TIME GAME ──────────────────────────────────────────
// Runs in a hidden page of its own (rtRefereeStart in js/utils/realtime.js), with the game's own rule scripts and
// ai-seat-page.js's stand-ins for the screen and the sound. It holds the one true game. The orders and the beats come in
// the order in which the server had them, each with the server's time; every one is played to its end before the next is
// looked at, by the same functions a player's page uses in a game of turns, with this page sitting in that player's seat
// for as long as it takes. After each, everyone is sent the board and what happened (`rtNews`), to draw.
let rtBook=null;    // {pace, n: the game's count, at:{side: when it last moved}, seen:{side: when it was last heard}, cheat, send}
let rtNews={};
let rtEnded=false;  // the action being played has used up its move
const RT_EARLY=300; // ms: how much too soon an order may come, the line being uneven

// ── the screen's functions note what there is to see; nothing here takes time ──
const rtNote=(kind,what)=>{(rtNews[kind]=rtNews[kind]||[]).push(what);};
let rtTimers=null;
const rtRealTimeout=setTimeout;
setTimeout=(fn,ms,...a)=>rtTimers?rtTimers.push([ms||0,rtTimers.length,fn,a]):rtRealTimeout(fn,ms,...a);
// plays fn, and everything it puts off until later, at once
function rtNow(fn){
  rtTimers=[];
  try{
    fn();
    for(let n=0;rtTimers.length&&n<1000;n++){
      let k=0;rtTimers.forEach((t,j)=>{if(t[0]<rtTimers[k][0])k=j;});
      const [,,then,a]=rtTimers.splice(k,1)[0];then(...a);
    }
  }finally{rtTimers=null;}
}
function rtRefStubs(){
  sqCenter=()=>({x:0,y:0,sx:0,sy:0});attackAnim=(a,t,type,cb)=>cb();
  animatePieceMove=(from,to,type,color,isBlack,cb)=>{rtNote('moves',[from,to,type,color]);cb();};
  showDeath=(i,color,type)=>rtNote('falls',[i,color,type]);
  flashSq=(i,cls)=>rtNote('flash',[i,cls]);
  spawnFlash=i=>rtNote('pops',[i,0]);mergeFlash=i=>rtNote('pops',[i,1]);
  skillFx=(kind,...at)=>rtNote('skills',[kind,...at]);
  addLog=(line,shared)=>{if(shared)sharedLog.push(line);else rtNote('own',line);};
  bigName=c=>wrName(c);
  endTurn=()=>{rtEnded=true;};
  showDropChoice=(at,choices)=>{const c=choices.find(x=>x[0]===rtBook.pick);if(c)c[2]();};
  renderUpgrades=closeUpgradeCard=dropHand=startAnimalLoop=stopAnimalLoop=renderAnimalOverlay=()=>{};
}

// {state: the board to begin from (stateMessage in js/pvp.js, or the last this referee's forerunner sent), at: now, by the
// server's clock, pace, start: the server's 'start', cheat: may players use Map Cheat}
function rtRefStart(cfg,send){
  rtRefStubs();
  const s=cfg.state,old=s.rt;
  wrSides=cfg.start.sides;bigSet({teams:cfg.start.teams,seat:'w',gone:cfg.start.gone});
  gameMode='pvp';pvpActive=true;pvpRole='host';campaignLevel=null;
  COLS=ROWS=Math.sqrt(s.pieces.length);
  pvpAdopt(s);
  spawnHistory=[];whiteTurnCount=old?old.T:0;scans=old?old.sc:[];sharedLog=[];
  if(bigGame){bigGame.n=s.gn;bigGame.out=s.out.slice();moreTargets=s.xt||{};}
  const each=v=>Object.fromEntries(rtSides().map(c=>[c,v]));
  rtBook={pace:cfg.pace,n:old?old.n:cfg.at,at:old?old.at:each(cfg.at-cfg.pace*1000),seen:old?old.seen:each(cfg.at),cheat:cfg.cheat,send,pick:null};
  rtNews={};
  // whoever went while no referee was there to be told
  if(bigGame)for(const c of bigGame.left)if(!isOut(c)&&!over)rtNow(()=>{rtSit(c);bigFall(c,' left the game');});
  rtTell(null);
}
function rtSides(){return bigGame?bigGame.order:['w','b'];}
// this page is now at that side's seat, at the head of a move of its own
function rtSit(c){
  if(bigGame)bigGame.me=c;else pvpRole=c==='w'?'host':'guest';
  turn=c;thinking=turnPlaying=targetMode=mapCheat=false;
  selectedPieces=new Set();kingSelected=false;orderTurns=0;orderLeft[c]=ORDER_BUDGET;movedThisTurn=-1;movedGroup=[];
}
function rtTell(by,extra){
  // Gold spent on pawns is kept with the rest, so that every page can tell every side's
  const c=over?rtWinner(by):null;
  rtBook.send(JSON.stringify({...stateMessage(c),rp:undefined,ht:undefined,by:by||undefined,
    rt:{T:whiteTurnCount,n:rtBook.n,at:rtBook.at,seen:rtBook.seen,sc:scans,ev:{...rtNews,by,...extra}}}));
  sharedLog=[];rtNews={};
}
function rtWinner(by){
  if(rtBook.winner)return rtBook.winner;
  if(bigGame)return bigWinner();
  const left=rtSides().filter(c=>kingOf(c)>=0);
  return left.length===1?left[0]:left.length?by:null;
}

// ── what comes in ──
function rtRefTake(msg){
  if(!rtBook)return;
  try{
    if(msg.type==='order')rtRefOrder(msg);
    else if(over)return;
    else if(msg.type==='beat')rtRefBeat(msg.at);
    else if(msg.type==='left')rtRefLeft(msg.seat);
  }catch(e){
    console.error('referee',e);
    if(msg.type==='order')rtRefuse(msg,'no');
  }
}
function rtRefuse(msg,why,wait){
  rtNews={};sharedLog=[];
  rtBook.send(JSON.stringify({type:'rtno',to:msg.by,id:msg.id,why,wait}));
}

const RT_PLAY={
  drop:(from,to)=>executeDrop(from,to,getDragDests(from)),
  spawn:to=>{const k=kingOf(turn);if(k>=0&&adj8(k).includes(to)&&!pieces[to]&&!isTileBlocked(to)&&spawnRemaining()>=1){kingSelected=true;handleClick(to);}},
  recruit:(to,piece)=>recruitAt(to,piece),
  research:(id,piece)=>startResearch(id,piece),
  fortify:i=>fortifyAt(i),
  scry:(i,to)=>castScry(i,to),
  meteor:(i,to)=>castMeteor(i,to),
  unsiege:i=>unsiegePiece(i),
  skip:()=>endTurn(),
  aim:(i,to)=>{targetSrc=i;handleTargetClick(to);},
};
const RT_OWN_PIECE=['drop','fortify','scry','meteor','unsiege','aim'];
function rtRefOrder(msg){
  const c=msg.by,b=rtBook,a=Array.isArray(msg.a)?msg.a:[],free=msg.k==='aim';
  if(over||!rtSides().includes(c)||isOut(c)||!Object.hasOwn(RT_PLAY,msg.k))return;
  b.seen[c]=msg.at;
  const wait=b.at[c]+b.pace*1000-msg.at;
  if(!free&&wait>RT_EARLY){rtRefuse(msg,'early',wait);return;}
  // the piece must still be there, and its square be as its player saw it
  const on=i=>Number.isInteger(i)&&i>=0&&i<pieces.length,p=on(a[0])?pieces[a[0]]:null;
  if(RT_OWN_PIECE.includes(msg.k)&&!(p&&p.color===c&&p.type===msg.t)){rtRefuse(msg,'no');return;}
  const to=msg.k==='drop'||free?a[1]:msg.k==='spawn'||msg.k==='recruit'?a[0]:-1;
  if(to!==-1&&(!on(to)||rtSeen(to)!==(msg.was||''))){rtRefuse(msg,on(to)&&pieces[to]?'taken':'no');return;}
  if(msg.k==='scry'&&!on(a[1])){rtRefuse(msg,'no');return;}
  rtSit(c);
  mapCheat=!!msg.mc&&b.cheat;b.pick=a[2]||null;
  if(msg.d&&p&&p.type==='pawn')orderTurns=1;
  if(Array.isArray(msg.g))selectedPieces=new Set(msg.g.filter(i=>on(i)&&pieces[i]&&pieces[i].color===c).slice(0,3));
  rtEnded=false;rtNews={};
  rtNow(()=>RT_PLAY[msg.k](...a));
  if(orderLeft[c]<ORDER_BUDGET)rtEnded=true;   // a delayed order is the move
  orderLeft[c]=ORDER_BUDGET;mapCheat=false;
  goldSpent[c]+=spawnHistory.length;spawnHistory=[];
  if(!rtEnded){
    // a knight that merged at a jump may still move; the new piece's shot waits for that
    if(free||rtNews.pops)rtTell(c,{id:msg.id,free:true});
    else rtRefuse(msg,'no');
    return;
  }
  rtVolley(c);
  b.at[c]=msg.at;
  rtTell(c,{id:msg.id});
}
// a side's pieces fire once its move is made (endTurn in js/game.js)
function rtVolley(c){
  const moved=movedThisTurn;movedThisTurn=-1;
  rtNow(()=>autoStrip(c));
  const shots=computeActions(c).filter(x=>x.attacker!==moved&&!heldFire(x.attacker));
  dropBushAims(c);movedGroup=[];
  if(!shots.length)return;
  rtNews.shots=shots.filter(x=>pieces[x.attacker]).map(x=>[x.attacker,x.target,pieces[x.attacker].type,x.action==='heal'?1:0]);
  rtNow(()=>applyActions(shots,c));
}
// a beat: what every side would have at the head of a turn, one after another, a different one first each time
function rtRefBeat(at){
  const all=rtSides(),k=whiteTurnCount%all.length,order=[...all.slice(k),...all.slice(0,k)];
  rtNews={};
  for(const c of order)if(!isOut(c))creditResources(c);
  whiteTurnCount++;
  for(const c of order){
    if(over)break;
    if(isOut(c))continue;
    rtSit(c);
    if(at-rtBook.seen[c]>=60000){
      if(bigGame)rtNow(()=>bigFall(c,' made no move for a minute'));
      else{over=true;rtBook.winner=all.find(x=>x!==c);rtNews.why=wrName(c)+' made no move for a minute';}
      continue;
    }
    rtNow(()=>{
      tickScans(c);tickFlares(c);
      meteors.filter(m=>m.color===c&&m.turns<=1).forEach(m=>rtNote('boxes',m.tiles));
      runMeteors(c);
      if(over||isOut(c))return;
      turnUpkeep(c);
      const shots=landingActs(c);   // whoever came in by order fires as they land
      if(!shots.length)return;
      (rtNews.shots=rtNews.shots||[]).push(...shots.map(x=>[x.attacker,x.target,pieces[x.attacker].type,0]));
      applyActions(shots,c);
    });
  }
  mapCheat=false;
  rtTell(null);
}
function rtRefLeft(seat){
  if(!bigGame||bigGame.left.includes(seat))return;
  bigGame.left.push(seat);
  if(isOut(seat))return;
  rtNews={};rtSit(seat);
  rtNow(()=>bigFall(seat,' left the game'));
  rtTell(null);
}
