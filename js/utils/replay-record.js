// ── REPLAYS: RECORDING A GAME ────────────────────────────────────────────────
// Every regular game (Play vs AI and Multiplayer; not the campaign, tutorial, training ground or AI vs AI) is written
// down as it is played, and kept when it ends (js/utils/replay-store.js; watched by js/utils/replay-view.js).
// The game itself is not replayed: what is kept is the whole board, both sides', as each change left it. So a replay
// plays the same after the rules change. render() calls replayCapture, which adds a frame when something has changed:
// only what changed since the last one, under one letter each.
//   c  squares: [square, piece, …], a piece as replayPiece writes it, '' for an empty one
//   n  the turn (White's and Black's together count one)       t  whose: 'w' or 'b'
//   g  Gold [White, Black]     e  Elixir     s  what each spring has left     u  upgrades     r  research
//   m  meteors on their way    f  ground on fire     k  squares lit by Scry
//   x  the shots that made this frame: [from, to, 1 for a heal]
// Online each page knows only its own Gold, and is sent the other's turns whole: the mover's frames go with the board
// (broadcastState and takeState in js/pvp.js).
const REPLAY_LETTERS={king:'k',queen:'q',rook:'r',bishop:'b',knight:'n',pawn:'p',siege:'s',guardian:'g',paladin:'l',mage:'m'};
const REPLAY_TYPES=Object.fromEntries(Object.entries(REPLAY_LETTERS).map(([t,l])=>[l,t]));
const REPLAY_MAX_FRAMES=4000;
let replayRec=null;      // the game being recorded, or the one that just ended (done: true)

// 'P2/2f' is a white pawn with 2 of 2 HP and a helmet: capitals are White's, then its marks: f helmet, s stripped,
// n new, m1 mana, o30:2 an order to square 30 in 2 turns
function replayPiece(p){
  const l=REPLAY_LETTERS[p.type];
  return (p.color==='w'?l.toUpperCase():l)+p.hp+'/'+p.maxHp+(p.fortified?'f':'')+(p.stripped?'s':'')+(p.newborn?'n':'')
    +(p.mana?'m'+p.mana:'')+(p.order?'o'+p.order.to+':'+p.order.turns:'');
}
const REPLAY_PIECE=/^([kqrbnpsglm])(\d{1,2})\/(\d{1,2})(f?)(s?)(n?)(?:m(\d))?(?:o(\d{1,2}):(\d))?$/i;
function replayUnpiece(s){
  const m=REPLAY_PIECE.exec(s);if(!m)return null;
  const l=m[1].toLowerCase(),p={type:REPLAY_TYPES[l],color:l===m[1]?'b':'w',hp:+m[2],maxHp:+m[3]};
  if(m[4])p.fortified=true;if(m[5])p.stripped=true;if(m[6])p.newborn=true;if(m[7])p.mana=+m[7];
  if(m[8])p.order={to:+m[8],turns:+m[9]};
  return p;
}
// a piece without what only counts by itself, turn after turn: its mana, its newness, the turns left of an order
const replayStill=s=>s.replace(/n?(m\d)?(o\d+)?(:\d+)?$/,'$2');

// ── while it is played ──
// an observer's page records nothing: the players' own do. Nor is a game of 3 or 4 recorded: a replay has two sides
function replayRegular(){return !pvpWatching()&&!bigGame&&!campaignLevel&&!trainingMode&&(pvpActive||gameMode==='pvp'||SP_LEVELS.includes(gameMode))&&!isTutorialActive();}
// a new board is dealt (initGame; a rematch arriving online)
function replayBegin(){
  replayRec=!replayRegular()?null:{id:Date.now().toString(36)+Math.floor(Math.random()*1679616).toString(36),me:myColor(),
    names:null,key:'',frames:[],last:{},board:[],round:1,side:'w',sent:0,shots:null,done:false};
}
function replayDrop(){replayRec=null;}
const replayBoardKey=()=>mapTheme+COLS+'x'+ROWS+tileData.join();
function replaySide(){return rtOn()?rt.by:pvpActive?turn:thinking&&!turnPlaying?'b':'w';}   // against the AI `turn` stays White's
function replayGold(){
  const mine=myColor(),known=replayRec.last.g?JSON.parse(replayRec.last.g):[GOLD_START,GOLD_START];
  return ['w','b'].map((c,k)=>pvpActive&&!rtOn()&&c!==mine?known[k]:Math.round(goldCount(c)*100)/100);
}
function replayCapture(){
  const rec=replayRec;
  if(!rec||rec.done||rec.frames.length>=REPLAY_MAX_FRAMES||replayWatching()||!replayRegular())return;
  const key=replayBoardKey();
  if(rec.key!==key){   // the first look at it, or online the host's map taking the place of the guest's own
    Object.assign(rec,{key,theme:mapTheme,cols:COLS,rows:ROWS,tiles:tileData.slice(),frames:[],last:{},board:[],round:1,side:'w',sent:0,shots:null});
    rec.board=new Array(COLS*ROWS).fill('');
  }
  const side=over?rec.side:replaySide();   // a game that has ended is nobody's turn
  if(side!==rec.side){rec.side=side;if(side==='w')rec.round++;}
  const stock={};for(const i in springs)if(springs[i].stock!==SPRING_CAP)stock[i]=springs[i].stock;
  if(rtOn())rec.round=whiteTurnCount+1;
  const now={n:rec.round,t:side,g:replayGold(),e:[elixir.w,elixir.b],s:stock,u:upgrades,r:research,
    m:meteors.map(m=>[m.color,m.turns,...m.tiles]),f:flareTiles.map(f=>[f.color,...f.tiles]),k:scans.map(s=>[s.color,...s.tiles])};
  const frame={},c=[];
  pieces.forEach((p,i)=>{const s=p?replayPiece(p):'';if(s!==rec.board[i])c.push(i,s);});
  if(c.length)frame.c=c;
  for(const k in now){const s=JSON.stringify(now[k]);if(s!==rec.last[k])frame[k]=JSON.parse(s);}
  if(rec.shots){frame.x=rec.shots;rec.shots=null;}
  if(!Object.keys(frame).length)return;
  replayAdd(rec,frame);
}
// adds a frame, or folds it into the one before where that only counted on (a new turn, Gold, mana): so each frame
// is something to see
function replayAdd(rec,frame){
  const was=rec.frames[rec.frames.length-1];
  const fold=rec.minor&&was&&rec.frames.length>Math.max(1,rec.sent);
  const minor=!frame.x&&!frame.u&&!(frame.r&&['w','b'].some(c=>(frame.r[c]||{}).id!==((JSON.parse(rec.last.r||'{}')[c])||{}).id))&&!frame.m&&!frame.k&&!(frame.c||[]).some((s,j,a)=>j%2&&replayStill(s)!==replayStill(rec.board[a[j-1]]));
  for(let j=0;frame.c&&j<frame.c.length;j+=2)rec.board[frame.c[j]]=frame.c[j+1];
  for(const k in frame)if(k!=='c'&&k!=='x')rec.last[k]=JSON.stringify(frame[k]);
  if(fold){
    const cells=new Map();
    for(const c of [was.c||[],frame.c||[]])for(let j=0;j<c.length;j+=2)cells.set(c[j],c[j+1]);
    Object.assign(was,frame);
    if(cells.size)was.c=[...cells].flat();
  }else rec.frames.push(frame);
  rec.minor=minor&&!(rec.frames.length===1);
}
// the volley about to land (applyActions, js/combat.js): drawn as shots when it is watched
function replayShots(actions){if(replayRec&&!replayRec.done)replayRec.shots=actions.map(a=>a.action==='heal'?[a.attacker,a.target,1]:[a.attacker,a.target]);}

// ── online: a turn's frames go with it ──
function replayToSend(){
  const rec=replayRec;if(!rec||rec.done)return undefined;
  replayCapture();
  const out=rec.sent?rec.frames.slice(rec.sent):[];
  rec.sent=rec.frames.length;
  return out.length?out:undefined;
}
function replayReceived(frames,fresh){
  if(fresh){replayBegin();return;}   // a rematch
  const rec=replayRec;if(!rec||rec.done)return;
  const clean=rec.frames.length?replayFrames(frames,rec.cols*rec.rows):null;
  if(clean){
    const mine=rec.me==='w'?0:1;
    clean.slice(0,60).forEach(f=>{
      if(f.g)f.g[mine]=rec.last.g?JSON.parse(rec.last.g)[mine]:f.g[mine];
      if(f.t&&f.t!==rec.side){rec.side=f.t;if(f.t==='w')rec.round++;}
      if(f.n)f.n=rec.round;
      replayAdd(rec,f);
    });
  }
  rec.sent=rec.frames.length;
}

// ── the finished game ──
// result as showGameOver has it, from the seat this page plays
function replayFinish(result){
  const rec=replayRec;if(!rec||rec.done)return null;
  replayCapture();
  rec.done=true;
  if(rec.frames.length<3){replayRec=null;return null;}   // nothing was played
  const foe=rec.me==='w'?'b':'w',ai=SP_OPPONENTS.find(o=>o.id===gameMode);
  const names={[rec.me]:pvpName(),[foe]:ai?ai.name+' AI':pvpOpponent||'Opponent'};
  rec.replay={v:1,id:rec.id,at:Date.now(),me:rec.me,w:names.w,b:names.b,win:result==='win'?rec.me:result==='lose'?foe:'d',
    turns:rec.round,theme:rec.theme,cols:rec.cols,rows:rec.rows,tiles:rec.tiles,frames:rec.frames};
  return rec.replay;
}

// ── reading one ──
// A replay can come from anyone's link, so nothing in it is used before this has gone over it: a replay rebuilt from
// only what belongs in one, or null.
function replayCheck(r){
  if(!r||typeof r!=='object'||r.v!==1||!THEMES[r.theme]||r.cols!==9||r.rows!==9||!Array.isArray(r.tiles)||r.tiles.length!==81)return null;
  const known=THEMES[r.theme].tiles,tiles=r.tiles.map(t=>typeof t==='string'&&Object.prototype.hasOwnProperty.call(known,t)||t==='mine'||t==='spring'?t:'');
  const frames=replayFrames(r.frames,81);
  if(!frames||frames.length<2)return null;
  const name=s=>pvpCleanName(s)||'Player',at=Number(r.at);
  return {v:1,id:/^[a-z0-9]{6,20}$/.test(r.id)?r.id:Date.now().toString(36)+'x',at:at>0&&at<8e15?at:Date.now(),me:r.me==='b'?'b':'w',w:name(r.w),b:name(r.b),
    win:['w','b'].includes(r.win)?r.win:'d',turns:Math.min(9999,Math.max(1,Math.floor(Number(r.turns))||1)),theme:r.theme,cols:9,rows:9,tiles,frames};
}
function replayFrames(list,size){
  if(!Array.isArray(list)||list.length>REPLAY_MAX_FRAMES)return null;
  const sq=i=>Number.isInteger(i)&&i>=0&&i<size,num=x=>typeof x==='number'&&x>=0&&x<10000,side=c=>c==='w'||c==='b';
  const pair=v=>Array.isArray(v)&&v.length===2&&v.every(num);
  const areas=(v,head)=>Array.isArray(v)&&v.length<=40&&v.every(a=>Array.isArray(a)&&a.length>head&&a.length<=size+head&&side(a[0])&&a.slice(1).every(num)&&a.slice(head).every(sq));
  const piece=v=>v===true||typeof v==='string'&&!!REPLAY_LETTERS[v];
  const sides=(v,ok)=>!!v&&typeof v==='object'&&['w','b'].every(c=>ok(v[c]));
  const good={
    c:v=>Array.isArray(v)&&v.length<=size*2&&v.length%2===0&&v.every((x,j)=>j%2?x===''||typeof x==='string'&&REPLAY_PIECE.test(x):sq(x))
      &&v.every((x,j)=>{const p=j%2&&x?replayUnpiece(x):null;return !p||p.maxHp<=30&&p.hp<=p.maxHp&&(!p.order||sq(p.order.to));}),
    n:v=>Number.isInteger(v)&&num(v),t:side,g:pair,e:pair,
    s:v=>!!v&&typeof v==='object'&&Object.keys(v).every(k=>sq(Number(k))&&num(v[k])),
    u:v=>sides(v,o=>!!o&&typeof o==='object'&&Object.keys(o).every(k=>Object.prototype.hasOwnProperty.call(UPGRADES,k)&&piece(o[k]))),
    r:v=>sides(v,o=>o===null||typeof o==='object'&&!!o&&Object.prototype.hasOwnProperty.call(UPGRADES,o.id)&&num(o.turns)&&(o.piece===undefined||o.piece===null||piece(o.piece))),
    m:v=>areas(v,2),f:v=>areas(v,1),k:v=>areas(v,1),
    x:v=>Array.isArray(v)&&v.length<=size&&v.every(s=>Array.isArray(s)&&s.length>=2&&s.length<=3&&sq(s[0])&&sq(s[1])),
  };
  const out=[];
  for(const f of list){
    if(!f||typeof f!=='object')return null;
    const g={};
    for(const k in f){if(!Object.prototype.hasOwnProperty.call(good,k)||!good[k](f[k]))return null;g[k]=f[k];}
    out.push(g);
  }
  return out;
}
// every frame's whole board, from the changes
function replayStates(r){
  let now={cells:new Array(r.cols*r.rows).fill(''),n:1,t:'w',g:[GOLD_START,GOLD_START],e:[0,0],s:{},u:{w:{},b:{}},r:{w:null,b:null},m:[],f:[],k:[]};
  return r.frames.map(f=>{
    const next={...now,...f,x:f.x||null};
    if(f.c){next.cells=now.cells.slice();for(let j=0;j<f.c.length;j+=2)next.cells[f.c[j]]=f.c[j+1];}
    return now=next;
  });
}
