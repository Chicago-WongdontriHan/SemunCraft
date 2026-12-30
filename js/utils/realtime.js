// ── REAL TIME ────────────────────────────────────────────────────────────────
// A host may have a room play in real time instead of in turns, with any number of players (the user, 2026-12-29: "4
// multiplayer game is too loose waiting other's turns"): everyone moves whenever they like, one move every few seconds
// (4, 5 or 8). The rules:
//   whoever's move reaches the match server first is played first ("the one who moves first should take it"); a move that
//   finds its square changed is not played, and costs nothing: its player may choose again at once
//   your pieces fire right after your own move, as at the end of a turn; Skip fires without moving
//   what is counted in turns (orders, mines, springs, mana, research, meteors) goes by a beat as long as the wait, for
//   everyone at once
//   a player who neither moves nor skips for a minute is out
// No player's page plays a move itself. It sends an order ('order': rtOrder, called where each action begins), the server
// (server/utils/realtime.js) stamps it with its side and time and passes it to one page, the referee's (a hidden page the
// host's holds: js/utils/realtime-referee.js), which plays the orders and the beats as they come and sends everyone the
// board. The host's own moves go the same way round, so hosting is no head start. If the page with the referee goes, the
// server names another.
const RT_PACES=[4,5,8],RT_STORE='semuncraft-rt-pace',RT_OUT=60000,RT_WARN=45000;
let rtPaceChoice=5;
try{const n=Number(localStorage.getItem(RT_STORE));if(RT_PACES.includes(n))rtPaceChoice=n;}catch(e){}
function rtPick(secs){if(!secs)return;rtPaceChoice=secs;try{localStorage.setItem(RT_STORE,secs);}catch(e){}}

// {show: what the last order chosen will do, for realtime-queue.js, waited: the one sent had to wait,
//  pace, last: the last board sent, ready: when this page may move (performance.now), wait: how long that was,
//  sent: the order on its way, queued: the one that goes when it may, moved: when it last did anything, refused: how many
//  orders in a row were, by: whose move the last board shows, n: the game's count, fell: boards held while a meteor falls,
//  referee, at, side of the match for the referee, frame, inbox}
let rt=null;
let rtPicking=null;      // the piece and square a choice (Merge or Heal, Attack or Move in) is being made for
let rtId=0;
function rtOn(){return !!rt&&pvpActive;}
function rtReferee(){return !!rt&&rt.referee;}
function rtReady(){return rtOn()&&!!rt.last&&!rt.sent&&!rt.queued&&performance.now()>=rt.ready;}
function rtFirst(){const first=rt.known!==rt.n;rt.known=rt.n;return first;}   // the first turn of a game, for an AI

// ── a match begins (pvpBegin in js/pvp.js) ──
function rtBegin(ev){
  rtStop();
  rt=ev.pace?{pace:ev.pace,last:null,ready:Infinity,wait:1,sent:null,queued:null,moved:performance.now(),refused:0,by:'w',n:-1,fell:null,
    referee:!!ev.referee,at:ev.at||0,start:ev,frame:null,inbox:[]}:null;
}
function rtStop(){if(rt&&rt.frame)rt.frame.remove();rt=null;rtPicking=null;rtRing();}
// the referee's page deals the board (initGame) and hands it over
function rtDealt(){if(rt.referee)rtRefereeStart(stateMessage(null),rt.at);}
function rtTellStart(){
  if(pvpWatching())return;
  const mates=bigGame?bigGame.order.filter(c=>c!==bigGame.me&&sameTeam(c,bigGame.me)).map(wrName):[];
  addLog('You play '+SIDE_NAMES[myColor()]+(mates.length?' with '+mates.join(' and '):pvpOpponent&&!bigGame?' vs '+pvpOpponent:'')+' · real time, one move per '+rt.pace+' seconds');
  setStatus('Get ready…');
}
function rtRematch(){if(conn&&conn.open)conn.send(JSON.stringify({type:'rematch'}));}

// ── the server's word ──
function rtEvent(ev){
  if(!rtOn())return false;
  if(ev.event==='beat'){rtRefereeTake({type:'beat',at:ev.at});return true;}
  if(ev.event==='referee'){   // the page that held it is gone: this one takes over from the last board
    rt.referee=true;
    if(rt.last)rtRefereeStart(rt.last,ev.at);
    return true;
  }
  return false;
}
function rtLeft(ev){
  if(!bigGame.left.includes(ev.seat))bigGame.left.push(ev.seat);
  rtRefereeTake({type:'left',seat:ev.seat});
  if(over)bigNoRematch();
}
function rtData(msg){
  if(!rtOn())return;
  if(msg.type==='order')rtRefereeTake(msg);
  else if(msg.type==='rematch'){
    if(!rt.referee||!over)return;
    initGame();rtRefereeStart(stateMessage(null),msg.at);
  }else if(msg.type==='rtno'){if(msg.to===myColor()&&!pvpWatching())rtRefused(msg);}
  else if(rt.fell)rt.fell.push(msg);
  else rtTake(msg);
}

// ── the referee's page ──
function rtRefereeStart(state,at){
  if(rt.frame)rt.frame.remove();
  const mine=rt,frame=rt.frame=hiddenPage('Referee',[...AI_SEAT_SCRIPTS,'js/utils/realtime-referee.js'],page=>{
    if(rt!==mine||rt.frame!==frame)return;
    page.rtRefStart({state,at,pace:rt.pace,start:{...rt.start,gone:bigGame?bigGame.left:[]},cheat:!pvpNoCheat},m=>{if(rt===mine&&conn&&conn.open)conn.send(m);});
    const waiting=rt.inbox;rt.inbox=null;waiting.forEach(rtRefereeTake);
  });
  rt.inbox=[];
  document.body.append(frame);
}
function rtRefereeTake(msg){
  if(!rt||!rt.frame)return;
  if(rt.inbox)rt.inbox.push(msg);else rt.frame.contentWindow.rtRefTake(msg);
}

// ── YOUR MOVE ────────────────────────────────────────────────────────────────
// Called as an action is about to be played: true if this is real time, and it has been sent instead. One chosen while
// you still have to wait goes by itself the moment you may move.
function rtOrder(k,...a){
  if(!rtOn())return false;
  if(pvpWatching()||over||isOut(myColor()))return true;
  const from=k==='spawn'||k==='recruit'||k==='research'||k==='skip'?-1:a[0],to=k==='drop'||k==='aim'?a[1]:k==='spawn'||k==='recruit'?a[0]:-1;
  const order={type:'order',id:++rtId,k,a,mc:mapCheat?1:0};
  if(from>=0&&pieces[from])order.t=pieces[from].type;
  if(to>=0)order.was=rtSeen(to);
  if(k==='drop'){
    if(orderTurns>0&&pieces[from]&&pieces[from].type==='pawn')order.d=orderTurns;
    if(selectedPieces.size>=2&&selectedPieces.has(from))order.g=[...selectedPieces];
  }
  if(k!=='aim')rt.show=rtQueueShow(order,from,to);   // to be drawn while it waits (realtime-queue.js)
  dropHand();orderTurns=0;rt.moved=performance.now();
  if(k==='aim')conn.send(JSON.stringify(order));   // aiming is no move
  else if(rt.sent||performance.now()<rt.ready){rt.queued=order;SFX.select();}
  else rtSend(order);
  syncUI();render();rtStatus();
  return true;
}
function rtSend(order){
  rt.waited=!!rt.queued;rt.queued=null;rt.sent=order;rt.sentAt=performance.now();
  if(conn&&conn.open)conn.send(JSON.stringify(order));
}
// who stands on a square, for the referee to know that it is still so
function rtSeen(i){const p=pieces[i];return p?p.color+p.type:'';}

// a piece dropped or tapped onto a square (executeDrop in js/actions.js, which says why when it can't be, and asks where
// there is a choice)
function rtDrop(from,to,dests){
  if(!rtOn()||!pieces[from])return false;
  const p=pieces[from],delay=orderTurns>0&&p.type==='pawn',friend=dests.merge.has(to)||dests.heal.has(to);
  if(delay&&orderTargets(from).has(to))return rtOrder('drop',from,to);
  if(delay&&friend)return false;
  if(dests.move.has(to)&&selectedPieces.size>=2&&selectedPieces.has(from))return rtOrder('drop',from,to);
  if(p.type==='bishop'&&dests.merge.has(to)&&pieces[to]&&(pieces[to].type==='knight'||pieces[to].type==='rook')){
    rtPicking=[from,to];return false;
  }
  if(p.type==='bishop'&&dests.heal.has(to)&&!dests.merge.has(to)&&((p.mana||0)<=0||pieces[to].hp>=pieces[to].maxHp))return false;
  const legal=friend||dests.move.has(to)||dests.attack.has(to)||bushAims(from).includes(to)||(p.type==='siege'&&orderTargets(from).has(to))
    ||(isFoe(pieces[to],myColor())&&!isConcealedFrom(to,myColor()));
  return legal&&rtOrder('drop',from,to);
}
// the chooser's buttons send the choice made (showDropChoice in js/actions.js)
function rtChoices(choices){
  if(!rtOn()||!rtPicking)return choices;
  const [from,to]=rtPicking;rtPicking=null;
  return choices.map(([icon,label])=>[icon,label,()=>rtOrder('drop',from,to,icon)]);
}
// an AI's action (js/utils/ai-seat.js) as an order; its squares are those of its picture of the board
function rtAct(pic,action){
  if(!rtOn())return false;
  const {type}=action,from=action.from>=0?pic.back(action.from):-1,to=action.to>=0?pic.back(action.to):-1;
  if(type==='spawn')rtOrder('spawn',to);
  else if(type==='recruit')rtOrder('recruit',to,action.piece);
  else if(type==='research')rtOrder('research',action.upgrade,action.piece);
  else if(['fortify','unsiege'].includes(type))rtOrder(type,from);
  else if(type==='scry'||type==='meteor')rtOrder(type,from,to);
  else if(type==='skip')rtOrder('skip');
  else{
    if(type==='order')orderTurns=action.turns||1;
    selectedPieces=new Set();
    rtOrder('drop',from,to,{move:'next',target:'attackUp',merge:'merge',healLock:'heal',heal:'heal'}[type]);
  }
  return true;
}

// the order was not played
function rtRefused(msg){
  if(!rt.sent||rt.sent.id!==msg.id)return;
  const order=rt.sent;rt.sent=null;
  if(msg.wait>0){rt.ready=performance.now()+msg.wait;rt.queued=rt.queued||order;return;}   // a moment too soon: it goes by itself, or the one chosen since
  rt.refused++;
  SFX.tick();
  setStatus(msg.why==='taken'?'Someone was there first — choose another move':'That can’t be done any more — choose another move');
  rt.hush=performance.now()+2500;
}

// ── A BOARD COMES IN ─────────────────────────────────────────────────────────
// after a move, a beat, or a player out: the whole game as the referee has it, and what happened (msg.rt.ev)
function rtTake(msg){
  if(bigGame&&msg.gn<bigGame.n)return;   // one from before a rematch
  const ev=msg.rt.ev,fresh=msg.rt.n!==rt.n;
  if(ev.boxes&&!fresh&&!msg.seen){   // the rock is seen to fall first; whatever comes meanwhile waits
    const mine=rt;msg.seen=true;rt.fell=[msg];
    meteorFall(ev.boxes,()=>{if(rt!==mine)return;const held=rt.fell;rt.fell=null;held.forEach(m=>rt===mine&&rtTake(m));});
    return;
  }
  const before=pieces,wasOver=over,me=myColor(),mine=!pvpWatching()&&ev.by===me,upBefore=upgrades,rsBefore=research;
  const held=[...selectedPieces].map(i=>[i,rtSeen(i)]),kingUp=kingSelected,drag=dragging?rtSeen(dragSrc):'';
  if(COLS*COLS!==msg.pieces.length){COLS=ROWS=Math.sqrt(msg.pieces.length);resizeBoard();}
  pvpAdopt(msg);
  turn=me;thinking=turnPlaying=false;whiteTurnCount=msg.rt.T;spawnHistory=[];movedThisTurn=-1;
  rt.last=msg;rt.by=ev.by||rt.by;
  if(fresh){
    rt.n=msg.rt.n;rt.refused=0;rt.sent=rt.queued=null;
    logLines=[];exploredTiles=new Set();mapCheat=pvpWatching();
    replayReceived(null,true);hideGameOver();
  }
  if(isOut(me))rt.queued=null;
  const lost=rtQueueLost();
  scans=(msg.rt.sc||[]).filter(s=>bigGame?sameTeam(s.color,me)&&!pvpWatching():s.color===me);
  if(bigGame){
    if(fresh)bigGame.ended=false;
    bigGame.n=msg.gn;bigGame.out=msg.out.slice();moreTargets=msg.xt||{};
    bigSight();
  }
  const tc=document.getElementById('turn-counter');if(tc)tc.textContent='Turn '+turnCountText();
  // what was in hand stays there if it is still the same piece on the same square
  selectedPieces=new Set(held.filter(([i,was])=>rtSeen(i)===was).map(h=>h[0]));kingSelected=kingUp;
  if(skillPending()){const s=scryMode?scrySrc:meteorMode?meteorSrc:targetSrc;if(s>=0&&!(pieces[s]&&pieces[s].color===me)){scryMode=meteorMode=targetMode=false;scrySrc=meteorSrc=targetSrc=-1;}}
  if(dragging){if(rtSeen(dragSrc)===drag)dragDests=getDragDests(dragSrc);else endDrag();}
  // the wait after your own move counts from when you made it, so that a slow line costs nothing
  const now=performance.now();
  if(mine&&rt.sent&&rt.sent.id===ev.id){
    rt.ready=ev.free?now:rt.sentAt+rt.pace*1000;rt.wait=rt.pace*1000;
    rt.sent=null;rt.refused=0;
  }else if(fresh||rt.ready===Infinity){rt.wait=(fresh&&msg.rt.T===0?3:rt.pace)*1000;rt.ready=now+(msg.rt.T===0?3000:rt.wait);}
  if(!over&&!fresh)for(const c of bigGame?bigGame.order:['w','b'])if(c!==me||pvpWatching())tellPicks(c,upBefore[c],rsBefore[c]);
  if(ev.own&&mine)ev.own.forEach(line=>addLog(line));
  (msg.log||[]).forEach(line=>addLog(line));
  if(ev.shots)replayShots(ev.shots.map(([attacker,target,,heal])=>({attacker,target,action:heal?'heal':'attack'})));
  if(over){
    if(dragging)endDrag();
    dropHand();rt.sent=rt.queued=null;
    render();syncUI();
    if(bigGame)bigFinish(false);
    else{
      const won=msg.winner===me;
      setStatus(msg.winner?SIDE_NAMES[msg.winner]+' wins!':'Draw');
      if(!wasOver){
        (won||pvpWatching()?SFX.win:SFX.lose)();
        setTimeout(()=>{if(!over||!rtOn())return;if(pvpWatching())wrGameOver(msg.winner,ev.why);else{showGameOver(!msg.winner?'draw':won?'win':'lose');if(ev.why)document.getElementById('go-sub').textContent=ev.why;}},600);
      }
    }
  }else{render();syncUI();rtStatus();}
  if(lost)SFX.tick();
  if(!fresh)rtShow(ev,before);
}
// every side's Gold: the turns are everyone's, and what was spent is in goldSpent
function rtGold(c){return Math.max(0,GOLD_START+(whiteTurnCount+(mineTurns[c]||0))/GOLD_TURNS-(goldSpent[c]||0));}

// what happened, over the board it led to: the pieces that walked, the shots, the fallen
function rtShow(ev,before){
  const seen=i=>squareSeen(i);
  (ev.moves||[]).forEach(([from,to,type,color])=>{
    if(color!==myColor()&&seen(to))SFX.move();
    const at=sqElAt(to),piece=at&&at.querySelector('.piece');
    if(!piece||(color!==viewColor()&&!(seen(from)&&seen(to))))return;
    piece.style.visibility='hidden';   // it is on its way there
    const land=()=>{const e=sqElAt(to),q=e&&e.querySelector('.piece');if(q)q.style.visibility='';};
    animatePieceMove(from,to,type,color,false,land);
  });
  (ev.shots||[]).forEach(([from,to,type,heal])=>{if(seen(from)||seen(to))attackAnim(from,to,heal?'heal':type,()=>{});});
  const fallen=ev.falls||[],hits=ev.flash||[];
  const land=()=>{
    if(!rtOn())return;
    hits.forEach(([i,cls])=>{if(seen(i))flashSq(i,cls);});
    fallen.forEach(([i,color,type])=>{if(seen(i)||color===myColor()){showDeath(i,color,type);SFX.fall(type);}});
  };
  if((ev.shots||[]).length)setTimeout(land,Math.max(260,...ev.shots.map(s=>seen(s[0])||seen(s[1])?({siege:850,guardian:720})[s[2]]||0:0)));   // a shell takes longer to come down
  else land();
  if(typeof skillFx==='function')(ev.skills||[]).forEach(s=>skillFx(...s));
  (ev.pops||[]).forEach(([i,merged])=>{if(!seen(i))return;(merged?mergeFlash:spawnFlash)(i);if(pieces[i])SFX.arrive(pieces[i].type);});
}

// ── THE WAIT ─────────────────────────────────────────────────────────────────
// a ring after the turn banner's words that fills until you may move again, and the line that says so
function rtBanner(){
  if(pvpWatching())return ['Real time','white'];
  if(isOut(myColor()))return ['You are out','ended'];
  return rtWaiting()?['Wait','enemy']:['Your move','mine'];
}
function rtWaiting(){return !rt.last||!!rt.sent||performance.now()<rt.ready;}
function rtStatus(){
  if(!rtOn()||over||pvpWatching()||performance.now()<(rt.hush||0))return;
  if(isOut(myColor())){setStatus('You are out · the others play on');return;}
  const left=Math.ceil(((rt.queued?rtGoesAt():rt.ready)-performance.now())/1000),idle=performance.now()-rt.moved;
  const what='Your '+({skip:'Skip',research:'research'}[rt.queued&&rt.queued.k]||'move');
  if(rt.queued)setStatus(left===Infinity?what+' goes when the game starts':left>0?what+' goes in '+left+' s':what+' is on its way');
  else if(idle>RT_WARN&&!rtWaiting())setStatus('Move or press Skip: out in '+Math.max(0,Math.ceil((RT_OUT-idle)/1000))+' s');
  else if(skillPending()||selectedPieces.size||kingSelected||dragging)return;   // what to do with it is on the line
  else setStatus(rt.last&&left>0?(whiteTurnCount||rt.wait!==3000?'You can move again in '+left+' s':'Starts in '+left):'Your turn');
}
let rtShown='';
function rtRing(){
  rtQueueDraw();
  const el=document.getElementById('rt-ring');if(!el)return;
  const on=rtOn()&&!over&&!pvpWatching()&&!!rt.last&&!isOut(myColor());
  el.style.display=on?'':'none';
  document.body.classList.toggle('realtime',on);
  if(!on)return;
  const part=Math.max(0,Math.min(1,1-(rt.ready-performance.now())/rt.wait));
  el.style.setProperty('--full',(part*360).toFixed(0)+'deg');
  el.classList.toggle('ready',part>=1);
}
// what waits for the time to come: the ring, the queued move, a lost answer, the words
function rtClock(){
  if(!rtOn())return;
  const now=performance.now();
  if(rt.sent&&now-rt.sentAt>4000){rt.sent=null;rt.refused++;}   // never answered (the referee's page has just gone)
  if(rt.queued&&!rt.sent&&!over&&now>=rt.ready)rtSend(rt.queued);
  rtRing();
  const word=over?'':rtBanner()[0]+Math.ceil((rt.ready-now)/1000)+(now-rt.moved>RT_WARN?Math.floor(now/1000):'');
  if(word!==rtShown){rtShown=word;syncTurnBanner();rtStatus();}
}
setInterval(rtClock,100);
