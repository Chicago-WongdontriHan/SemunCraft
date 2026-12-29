// ── GAMES OF THREE AND FOUR ──────────────────────────────────────────────────
// Online only, from a waiting room with 3 or 4 seats (js/utils/waiting-room.js). The players are White, Black, Red
// and Blue, in 2 or more teams the room chose (the user, 2026-12-29: "let them choose how many teams and make teams
// with certain players"); as many teams as players is everyone for themselves. The rules, all the user's:
//   teammates share their sight, and no piece hurts a teammate's; Gold and Elixir are each player's own
//   turns go round the teams, so that a team's players are kept apart where the numbers allow
//   a player whose King falls, or who leaves, is out: their pieces leave the board and the others play on
//   the last team with a King wins
// With two players bigGame is null and every function here answers as the two-sided game always has.
const SIDES=['w','b','r','u'];
const SIDE_NAMES={w:'White',b:'Black',r:'Red',u:'Blue'};
const SIDE_DOTS={w:'#fff',b:'#1a0e04',r:'#e8432f',u:'#2f7be0'};
let bigGame=null;       // {order: sides in turn order, teams:{w:1,...}, me, out:[no longer playing], left:[gone from the room], n: which game, ended}
let moreTargets={};     // Red's and Blue's aims, as whiteTargets and blackTargets (js/state.js)

// ── sides and teams ──
function sameTeam(a,b){return a===b||(!!bigGame&&bigGame.teams[a]!==undefined&&bigGame.teams[a]===bigGame.teams[b]);}
function sideTargets(color){return color==='w'?whiteTargets:color==='b'?blackTargets:moreTargets[color]||(moreTargets[color]={});}
function nextSide(color){
  if(!bigGame)return color==='w'?'b':'w';
  const o=bigGame.order;
  for(let k=1;k<=o.length;k++){const c=o[(o.indexOf(color)+k)%o.length];if(!isOut(c))return c;}
  return color;
}
function isOut(color){return !!bigGame&&bigGame.out.includes(color);}
// does this side play after this page's own in a round? (then its turns are one behind this page's: runMeteors)
function playsAfterMe(color){const o=bigGame?bigGame.order:['w','b'];return o.indexOf(color)>o.indexOf(myColor());}
// which way this side's pawns push: up the board for those who start at the bottom
function pawnForward(color){return bigGame?(bigSeats(bigGame.order.length)[color].at[0]>COLS/2?-1:1):color==='w'?-1:1;}
// the first player of each team, then the second of each, and so on: 2 against 2 alternates, 1 against 3 can't
function turnOrder(teams){
  const rows=new Map();
  for(const c of SIDES)if(teams[c]!==undefined)rows.set(teams[c],[...(rows.get(teams[c])||[]),c]);
  const out=[];
  for(let k=0;k<SIDES.length;k++)for(const row of rows.values())if(row[k])out.push(row[k]);
  return out;
}
// the match as 'start' tells it (pvpBegin in js/pvp.js); with two players there is none of this
function bigSet(ev){
  const teams=ev.teams;
  bigGame=teams&&Object.keys(teams).length>2?{teams,order:turnOrder(teams),me:SIDES.includes(ev.seat)?ev.seat:'w',out:[],left:(ev.gone||[]).slice(),n:0,ended:false}:null;
}

// ── the board ──
// 3 players on 11x11 and 4 on 13x13, so each has about the room of a two-player game. All Kings start as far from
// one another as the next, counted in King's moves. `mine` and `spring` are 3 or 4 squares from their own King.
function bigSeats(n){
  return n===3?{
    w:{at:[9,1],mine:[6,2],spring:[8,4]},b:{at:[9,9],mine:[6,8],spring:[8,6]},r:{at:[1,5],mine:[3,2],spring:[3,8]}}:{
    w:{at:[11,1],mine:[11,5],spring:[7,1]},b:{at:[1,11],mine:[1,7],spring:[5,11]},
    r:{at:[1,1],mine:[5,1],spring:[1,5]},u:{at:[11,11],mine:[7,11],spring:[11,7]}};
}
function bigSize(n){return n===3?11:13;}
// Kings and three pawns each, on the squares toward the middle; each side's purse and research; a new game's records
function bigDeal(){
  const seats=bigSeats(bigGame.order.length),mid=idx(ROWS>>1,COLS>>1),each=v=>Object.fromEntries(SIDES.map(c=>[c,v()]));
  bigGame.n++;bigGame.out=bigGame.left.slice();bigGame.ended=false;moreTargets={};
  pieces=new Array(ROWS*COLS).fill(null);
  for(const c of bigGame.order){
    if(isOut(c))continue;
    const k=idx(...seats[c].at);
    pieces[k]={type:'king',color:c,hp:5,maxHp:5};
    adj8(k).sort((a,b)=>cheb(a,mid)-cheb(b,mid)||bigFar(a,mid)-bigFar(b,mid)).slice(0,3)
      .forEach(j=>{pieces[j]={type:'pawn',color:c,hp:STATS.pawn.hp,maxHp:STATS.pawn.maxHp,firstMove:true};});
  }
  elixir=each(()=>0);mineTurns=each(()=>0);goldSpent=each(()=>0);orderLeft=each(()=>ORDER_BUDGET);
  upgrades=each(()=>({}));research=each(()=>null);
}
function bigFar(a,b){return Math.abs(ROW(a)-ROW(b))+Math.abs(COL(a)-COL(b));}
// a fresh map in the room's theme, the same for every player: turned a quarter for each of four, mirrored for three
function bigMap(theme){
  mapTheme=THEMES[theme]?theme:'forest';setBodyTheme(mapTheme);
  const n=bigGame.order.length,seats=Object.values(bigSeats(n)),N=ROWS,mid=N>>1,kings=seats.map(s=>idx(...s.at));
  const twins=(r,c)=>n===3?[[r,c],[r,N-1-c]]:[[r,c],[c,N-1-r],[N-1-r,N-1-c],[N-1-c,r]];
  const landmarks=new Map([[idx(mid,mid),'mine']]);
  seats.forEach(s=>{landmarks.set(idx(...s.mine),'mine');landmarks.set(idx(...s.spring),'spring');});
  const free=i=>!tileData[i]&&!landmarks.has(i)&&kings.every(k=>cheb(k,i)>2);
  for(let tries=0;tries<40;tries++){
    tileData=new Array(N*N).fill('');
    if(tries<39)for(const [type,info] of Object.entries(THEMES[mapTheme].tiles)){
      const want=Math.round(info.chance*.85*N*N);
      for(let placed=0,k=0;placed<want&&k<400;k++){
        let r=Math.floor(Math.random()*N),c=Math.floor(Math.random()*N);
        for(let step=1+Math.floor(Math.random()*3);step>0&&inB(r,c);step--){   // small clumps
          const all=[...new Set(twins(r,c).map(([a,b])=>idx(a,b)))];
          if(all.every(free)){all.forEach(i=>{tileData[i]=type;});placed+=all.length;}
          if(Math.random()<.5)r++;else c++;
        }
      }
    }
    // a Rook can walk from any King to every other, and to every mine and spring
    const seen=new Set([kings[0]]),queue=[kings[0]];
    while(queue.length){const i=queue.pop();for(const j of adj8(i))if(!seen.has(j)&&!isTileBlocked(j)&&(ROW(i)===ROW(j)||COL(i)===COL(j))){seen.add(j);queue.push(j);}}
    if([...kings,...landmarks.keys()].every(i=>seen.has(i)))break;
  }
  landmarks.forEach((t,i)=>{tileData[i]=t;});
  neutralPieces={};animals=[];stopAnimalLoop();
}

// ── a King falls ──
// every place a King is struck down calls this: with two players the game is over
function kingFell(color){if(bigGame)bigFall(color,'’s King has fallen');else over=true;}
// a side is out: what it had leaves the board; the game is over once one team is left
function bigFall(color,how){
  const g=bigGame;if(isOut(color))return;
  g.out.push(color);
  pieces.forEach((p,i)=>{if(p&&p.color===color){if(p.type!=='king'&&squareSeen(i))showDeath(i,p.color,p.type);pieces[i]=null;}});
  meteors=meteors.filter(m=>m.color!==color);flareTiles=flareTiles.filter(f=>f.color!==color);scans=scans.filter(s=>s.color!==color);
  addLog(bigName(color)+how,true);
  if(bigTeamsLeft().length<2)over=true;
  bigSight();
}
function bigTeamsLeft(){const g=bigGame;return [...new Set(g.order.filter(c=>!isOut(c)).map(c=>g.teams[c]))];}
// a side of the team that has won, or null if nobody is left
function bigWinner(){return bigGame.order.find(c=>!isOut(c))||null;}
// once a player is out and none of their team is left, there is nobody to tell: they see the whole board
function bigSight(){if(pvpWatching()||(isOut(bigGame.me)&&bigGame.order.every(c=>isOut(c)||!sameTeam(c,bigGame.me))))mapCheat=true;}
function bigName(color){return pvpWatching()||color!==bigGame.me?wrName(color):'You ('+SIDE_NAMES[color]+')';}
function bigTeamNames(color){return bigGame.order.filter(c=>sameTeam(c,color)).map(wrName).join(' and ');}

function bigVersus(){const g=bigGame;return [...new Set(g.order.map(c=>g.teams[c]))].map(t=>bigTeamNames(g.order.find(c=>g.teams[c]===t))).join(' vs ');}

// ── whose turn it is ──
// The page of the side that has just played begins the next one's: its meteors land, and everyone is sent the board.
// When a side drops out on its own turn, the page of the one after it does this for itself.
function bigBegin(){
  landMeteors(turn,()=>{
    if(!isMyTurn())tickScans(turn);
    tickFlares(turn);runMeteors(turn);
    if(over){bigFinish(true);return;}
    if(isOut(turn)){turn=nextSide(turn);bigBegin();return;}
    broadcastState(null);
    const open=()=>{syncUI();render();setStatus(bigStatus());};
    if(isMyTurn())bigMyTurn(open);else open();
  });
}
// the head of this player's own turn, then `open`, unless their orders ended the game, or their own King with it
function bigMyTurn(open){
  tickScans(turn);turnUpkeep();
  landingShots(turn,()=>{
    if(over){bigFinish(true);return;}
    if(isOut(turn)){turn=nextSide(turn);bigBegin();return;}
    open();
  });
}
function bigStatus(){
  if(isMyTurn())return turnClockNote||'Your turn';
  return (isOut(bigGame.me)&&!pvpWatching()?'You are out · ':'')+pvpWaitText();
}
// a player has left (`gone`), or run out of time three turns in a row
function bigDrop(side,why,gone){
  const g=bigGame,had=turn===side;
  if(gone&&!g.left.includes(side))g.left.push(side);
  if(over){setStatus(bigName(side)+why);bigNoRematch();return;}
  if(isOut(side))return;
  if(side===g.me){if(dragging)endDrag();dropHand();}
  bigFall(side,why);
  if(over){bigFinish(false);return;}
  if(had){
    turn=nextSide(side);thinking=turnPlaying=false;
    if(isMyTurn()){bigBegin();return;}
  }
  syncUI();render();setStatus(isMyTurn()?'Your turn':bigStatus());
}

// ── what the boards sent carry besides (broadcastState, takeState in js/pvp.js) ──
function bigSay(){return bigGame?{gn:bigGame.n,out:bigGame.out,xt:moreTargets,sc:scans.filter(s=>s.color===bigGame.me)}:{};}
// true if this page now has to begin the turn itself: whoever's it was is gone
function bigTake(msg){
  const g=bigGame,fresh=msg.gn>g.n,was=fresh?[]:g.out,sent=msg.out||[];
  if(fresh){g.n=msg.gn;g.ended=false;mapCheat=pvpWatching();}
  g.out=sent.slice();moreTargets=msg.xt||{};
  // a teammate's Scry lights the board for you too; the others' is never shown
  scans=scans.filter(s=>s.color!==msg.by).concat((msg.sc||[]).filter(s=>sameTeam(s.color,g.me)&&!pvpWatching()));
  const missed=[...new Set([...was,...g.left])].filter(c=>!sent.includes(c));   // gone since that board was sent
  missed.forEach(c=>bigFall(c,' is out'));
  bigSight();
  if(over||!isOut(turn))return false;
  turn=nextSide(turn);
  return isMyTurn();
}

// ── the end ──
function bigWinText(c){return c?bigTeamNames(c)+(bigGame.order.filter(s=>sameTeam(s,c)).length>1?' win!':' wins!'):'Draw';}
function bigFinish(send){
  const g=bigGame,c=bigWinner(),n=g.n;
  over=true;thinking=turnPlaying=false;
  if(send)broadcastState(c);
  setStatus(bigWinText(c));syncUI();render();
  if(g.ended)return;
  g.ended=true;
  const won=!!c&&sameTeam(c,g.me);
  if(won||pvpWatching())SFX.win();else SFX.lose();
  setTimeout(()=>{
    if(bigGame!==g||g.n!==n||!over)return;
    if(pvpWatching()){wrGameOver(c);return;}
    showGameOver(!c?'draw':won?'win':'lose');
    document.getElementById('go-sub').textContent=bigWinText(c);
    bigNoRematch();
  },600);
}
// a rematch needs everyone
function bigNoRematch(){
  if(!bigGame.left.length||pvpWatching())return;
  const btns=document.getElementById('go-buttons');
  if(btns)btns.innerHTML='<button class="go-btn secondary" onclick="goIntro()">↺ Main Menu</button>';
}
