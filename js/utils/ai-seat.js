// ── AN AI IN AN ONLINE ROOM ──────────────────────────────────────────────────
// How Easy, Medium, Hard and Master (js/netai.js) play a seat online, against two sides or among three and four (the
// user, 2026-12-29: "let players add AIs, just easy/medium/hard/master in the multiplayer room"). It runs in a page
// of its own (js/utils/ai-seat-page.js) that is a player like any other, whose turn is played here.
// The AIs know two sides and boards up to 11x11 (Master any size). So theirs is a picture of the game: this side; all
// its foes as the other side; a teammate's piece as an obstacle; and of a 13x13 board the 11x11 that holds the Kings.
// What it then does is brought back to the real board.
const AI_SEAT_LEVELS=['easy','medium','hard','master'],AI_SEAT_GRID=11;

function aiSeatFoes(){const me=myColor();return bigGame?bigGame.order.filter(c=>!isOut(c)&&!sameTeam(c,me)):[me==='w'?'b':'w'];}
// the foe whose King it goes for: the one nearest its pieces, and of those the weaker
function aiSeatFocus(){
  const me=myColor(),mine=pieces.map((p,i)=>p&&p.color===me?i:-1).filter(i=>i>=0);
  let best=null,least=1e9;
  for(const c of aiSeatFoes()){
    const k=kingOf(c);if(k<0)continue;
    const far=Math.min(...mine.map(i=>cheb(i,k)))+pieces[k].hp*.3;
    if(far<least){least=far;best=c;}
  }
  return best;
}
// the part of the board it is shown: all of it, or the 11x11 with its own King in it and the most of the rest
function aiSeatWindow(whole){
  if(whole||(ROWS<=AI_SEAT_GRID&&COLS<=AI_SEAT_GRID))return{r:0,c:0,rows:ROWS,cols:COLS};
  const me=myColor(),rows=Math.min(ROWS,AI_SEAT_GRID),cols=Math.min(COLS,AI_SEAT_GRID);
  let best=null,most=-1;
  for(let r=0;r<=ROWS-rows;r++)for(let c=0;c<=COLS-cols;c++){
    let n=0;
    pieces.forEach((p,i)=>{if(p&&ROW(i)>=r&&ROW(i)<r+rows&&COL(i)>=c&&COL(i)<c+cols)n+=p.type==='king'?(p.color===me?1000:20):p.color===me?3:1;});
    if(n>most){most=n;best={r,c,rows,cols};}
  }
  return best;
}
// the picture: an engine state (js/engine.js) with this side to move, and what brings squares back
function aiSeatPicture(whole){
  const me=myColor(),w=aiSeatWindow(whole),foe=aiSeatFocus()||aiSeatFoes()[0],own=pawnForward(me)<0?'w':'b',other=own==='w'?'b':'w';
  const at=i=>{const r=ROW(i)-w.r,c=COL(i)-w.c;return r>=0&&c>=0&&r<w.rows&&c<w.cols?r*w.cols+c:-1;};
  const back=k=>idx(Math.floor(k/w.cols)+w.r,k%w.cols+w.c);
  const side=c=>c===me?own:sameTeam(c,me)?null:other;
  const n=w.rows*w.cols,board=new Array(n).fill(null),tiles=new Array(n).fill('');
  for(let k=0;k<n;k++){
    const i=back(k),p=pieces[i];tiles[k]=tileData[i]||'';
    if(!p)continue;
    const c=side(p.color);
    if(!c){tiles[k]='sandstone-spawner';continue;}
    const q=board[k]={...p,color:c};
    if(p.order){const to=at(p.order.to);q.order={...p.order,to:to<0?k:to};}
    if(p.exposedAt!==undefined)q.exposedAt=at(p.exposedAt);
    // Master aims at one King; another foe's counts as a strong piece
    if(whole&&p.type==='king'&&p.color!==me&&p.color!==foe)q.type='queen';
  }
  const aims={[own]:{},[other]:{}};
  for(const c of bigGame?bigGame.order:['w','b']){
    if(!side(c))continue;
    const t=sideTargets(c);for(const i in t){const a=at(+i),b=at(t[i]);if(a>=0&&b>=0)aims[side(c)][a]=b;}
  }
  const spots=list=>list.map(m=>({color:sameTeam(m.color,me)?own:other,turns:m.turns,tiles:m.tiles.map(at).filter(k=>k>=0)})).filter(m=>m.tiles.length);
  const pair=(a,b)=>({[own]:a,[other]:b}),turns=whiteTurnCount,income=turns+(mineTurns[foe]||0);
  const state=SemunEngine.fromSnapshot({cols:w.cols,rows:w.rows,theme:mapTheme,mode:'classic',board,tiles,turn:own,
    byHand:pair(false,true),aiSight:pair(true,false),turnCount:pair(turns,turns),
    // what a foe has in hand is its own business: it is taken to have 2 Gold at most
    spawns:pair(spawnHistory.length,Math.max(0,GOLD_START+Math.floor(income/GOLD_TURNS)-(goldSpent[foe]||0)-2)),
    moved:movedThisTurn>=0?at(movedThisTurn):-1,targets:aims,hitBy:[],acted:[],
    scans:spots(scans.filter(s=>sameTeam(s.color,me))),meteors:spots(meteors),flareTiles:spots(flareTiles),
    elixir:pair(elixir[me]||0,elixir[foe]||0),mineTurns:pair(mineTurns[me]||0,mineTurns[foe]||0),goldSpent:pair(goldSpent[me]||0,goldSpent[foe]||0),
    springs:Object.fromEntries(Object.keys(springs).map(i=>[at(+i),springs[i]]).filter(e=>e[0]>=0)),
    upgradesOn:upgradesAllowed(),realTime:rtOn(),upgrades:pair(upgrades[me]||{},upgrades[foe]||{}),research:pair(research[me]||null,research[foe]||null),
    orderLeft:pair(orderLeft[me],ORDER_BUDGET),maxTurns:300});
  return{state,at,back,own};
}
// does an action in the picture on the real board; true if the turn goes on after it
function aiSeatApply(pic,action){
  if(rtAct(pic,action))return false;   // in real time it is an order like a player's
  const me=myColor(),{state:s,back,own}=pic,before=s.board.map(p=>p?JSON.stringify(p):''),spawned=s.spawns[own],scanned=s.scans.length,called=s.meteors.length;
  const {continues}=SemunEngine.act(s,action);
  s.board.forEach((p,k)=>{
    const now=p?JSON.stringify(p):'';
    if(now===before[k])return;
    const q=p?{...p,color:me}:null;
    if(q&&q.order)q.order={...q.order,to:back(q.order.to)};
    if(q&&q.exposedAt!==undefined)q.exposedAt=q.exposedAt<0?-1:back(q.exposedAt);
    pieces[back(k)]=q;
  });
  const aims=sideTargets(me);
  for(const i in aims)if(pic.at(+i)>=0)delete aims[i];
  for(const k in s.targets[own])aims[back(+k)]=back(s.targets[own][k]);
  for(let k=spawned;k<s.spawns[own];k++)spawnHistory.push(whiteTurnCount);
  for(const x of s.scans.slice(scanned))scans.push({...x,color:me,tiles:x.tiles.map(back)});
  for(const x of s.meteors.slice(called))meteors.push({...x,color:me,tiles:x.tiles.map(back)});
  elixir[me]=s.elixir[own];goldSpent[me]=s.goldSpent[own];orderLeft[me]=s.orderLeft[own];
  upgrades[me]=s.upgrades[own];research[me]=s.research[own];
  movedThisTurn=s.moved<0?-1:back(s.moved);
  return continues;
}
// this side's whole turn, a step at a time; whatever goes wrong, the turn passes
function aiSeatTurn(level,step){
  if(over||thinking||!pvpActive||!isMyTurn()||isOut(myColor()))return;
  let more=false;
  try{
    if(rtOn()?rtFirst():!whiteTurnCount&&!step)netAiResetProfile();   // a rematch: Master draws a new strategy
    const pic=aiSeatPicture(level==='master');
    more=aiSeatApply(pic,netAiChoose(pic.state,level));
  }catch(e){console.error('AI turn',e);doSkip();return;}
  if(rtOn())return;
  render();
  if(more&&(step||0)<20)setTimeout(()=>aiSeatTurn(level,(step||0)+1),300);
  else endTurn();
}
