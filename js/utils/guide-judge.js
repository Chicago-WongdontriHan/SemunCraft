// ── IS IT A GOOD MOVE TOO? ───────────────────────────────────────────────────
// A guide suggests something new only on a turn when it is also about the best there is to do (the user, 2027-01-01:
// "guides are not smart, suggesting less optimal moves, just as spawning a pawn that is under knight's range ... it should
// be the best move at the same time"). Every move White has is played out on a copy of the game by the rules' own code
// (js/engine.js) with the enemy's answers, and weighed by who still stands. Of the ways to do what the guide is about
// (which pawn, which square) the best is taken; where even that falls behind, the guide says nothing this turn, or, on a
// stage it leads move by move, names the best move instead. Enemies in the fog count too: it
// keeps a player out of their reach, and never says where they are.
(function(root){
'use strict';
const engine=()=>typeof module!=='undefined'&&module.exports?require('../engine.js'):root.SemunEngine;
const WORTH={pawn:1,knight:3,bishop:4,rook:4,queen:6,siege:6,guardian:8,mage:8,paladin:6,king:5};
const MARGIN=.5,LEAD=1.5;              // how far behind the best a suggestion may be: half a pawn; more where a whole plan is being taught, so long as nobody is lost by it
const ROUNDS=3,SEEDS=[11,29];          // turns looked ahead, and the enemy's dice
const NOT=new Set(['scry','unsiege','research','healLock','meteor','blink','stance']);   // not to be weighed in three turns
function weigh(E,s){
  let v=s.over?(s.winner==='w'?60:s.winner==='b'?-60:0):0;
  s.board.forEach((p,i)=>{
    if(!p)return;
    const plain=p.type==='pawn'&&!p.fortified&&!p.hero;
    let w=(p.boss?10:p.hero?6:p.fortified?1.9:WORTH[p.type]||2)*(.45+.55*p.hp/p.maxHp);
    if(plain)w+=s.tiles[i]==='mine'?.8:s.tiles[i]==='spring'?1.2:0;
    v+=p.color==='w'?w:-w;
  });
  if(!s.level||s.level.allowSpawn!==false)v+=.85*E.spawnRemaining(s,'w');
  return v+.3*Math.min(6,s.elixir.w);   // little: it is there to be spent
}
// what comes of action `a`: the mean over the turns looked ahead, so that a loss soon counts for more than one later
function outcome(E,s,a){
  let sum=0,n=0;
  for(const seed of SEEDS){
    const c=E.clone(s);c.rng=seed;E.step(c,a);
    let soon=0;
    for(let k=0;k<ROUNDS;k++){
      for(let q=0;q<3&&!c.over&&c.turn==='w';q++)E.step(c,{type:'skip'});
      if(!c.over)E.botTurn(c);
      if(c.over&&!soon)soon=(ROUNDS-k)*(c.winner==='w'?2:-2);   // the sooner won the better
      if(k||c.over){sum+=weigh(E,c)+soon;n++;}
    }
  }
  return sum/n;
}
// how many of White's stand after the enemy's answer, at worst; a merge makes one of two and loses nobody
function standing(E,s,a){
  return Math.min(...SEEDS.map(seed=>{
    const c=E.clone(s),own=()=>c.board.filter(p=>p&&p.color==='w').length;c.rng=seed;E.step(c,a);const was=own();
    for(let q=0;q<3&&!c.over&&c.turn==='w';q++)E.step(c,{type:'skip'});
    if(!c.over)E.botTurn(c);
    return own()-was;
  }));
}
function rank(s){
  const E=engine();
  return E.legalActions(s).filter(a=>!NOT.has(a.type)&&!(a.turns>1)).map(a=>({a,v:outcome(E,s,a)})).sort((x,y)=>y.v-x.v);
}
// the ways to do what step `g` is about
const TYPE={attack:'target',ambush:'order'};
function sameKind(E,s,g,a){
  if(a.type!==(TYPE[g.do]||g.do))return false;
  if(g.do==='fortify')return s.tiles[a.from]!=='mine'&&s.tiles[a.from]!=='spring';
  if(g.do==='merge')return E.mergeResultType(s,s.board[a.from],s.board[a.to])===E.mergeResultType(s,s.board[g.from],s.board[g.to]);
  if(g.do==='move'||g.do==='ambush')return(g.ways||[[g.from,g.to]]).some(([f,t])=>f===a.from&&t===a.to);
  return true;
}
const NAMES={siege:'Siege Tower',guardian:'Guardian',mage:'Mage',paladin:'Paladin',king:'King'};
function describe(s,a){
  const q=s.board[a.from];
  const who=q&&(q.hero?'Pip':'your '+(NAMES[q.type]||q.type)),into=a.type==='merge'&&engine().mergeResultType(s,q,s.board[a.to]);
  return{move:()=>({do:'move',text:'Best now: move '+who+' here.'}),order:()=>({do:'ambush',text:'Best now: Ambush with '+who+'.'}),
    target:()=>({do:'attack',text:'Best now: strike this enemy.'}),merge:()=>({do:'merge',text:'Best now: merge these two into a '+(NAMES[into]||into)+'.'}),
    spawn:()=>({do:'spawn',text:'Best now: spawn a pawn on the safest square.'}),fortify:()=>({do:'fortify',text:'Best now: give this pawn a helmet, for 1 Gold.'}),
    skip:()=>({do:'skip',text:'Best now: wait. End your turn and let them come.'})}[a.type];
}
// step `g` in its best form, or null where something else is better; with `lead`, that something else
function judgeStep(s,g,lead){
  if(!g||g.do==='tip')return g;
  const E=engine(),all=rank(s);if(!all.length)return null;
  const top=all[0].v,mine=all.find(x=>sameKind(E,s,g,x.a));
  if(mine&&(mine.v>=top-MARGIN||lead&&mine.v>=top-LEAD&&standing(E,s,mine.a)>=standing(E,s,all[0].a)))return mine.a.from===undefined?g:Object.assign({},g,{from:mine.a.from,to:mine.a.to});
  if(!lead)return null;
  const other=all.find(x=>x.v>=top-1e-9&&describe(s,x.a));
  return other?Object.assign({from:other.a.from,to:other.a.to},describe(s,other.a)()):null;
}
const api={judgeStep,rank,MARGIN};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
root.SemunJudge=api;
})(typeof window!=='undefined'?window:globalThis);

// ── in the browser ───────────────────────────────────────────────────────────
let judgeKey='',judgeSaid=new Map(),judgeWaits=false;
// the game now, as the engine holds it, with White to move
function judgeState(){
  return SemunEngine.fromSnapshot({cols:COLS,rows:ROWS,theme:mapTheme,mode:'classic',board:pieces,tiles:tileData,turn:'w',level:campaignLevel,fog:!mapCheat,byHand:{w:true},aiSight:{w:false,b:aiSightLimited('b')},
    turnCount:{w:whiteTurnCount,b:blackTurnCount},spawns:{w:spawnHistory.length,b:blackSpawnHistory.length},moved:movedThisTurn,targets:{w:whiteTargets,b:blackTargets},
    hitBy:blackHitBy,scans,meteors,elixir,mineTurns,goldSpent,springs,entered:campaignEntered,wave:campaignWave,
    upgradesOn:{w:!!campaignLevel.upgrades,b:!!campaignLevel.enemyUpgrades},upgrades,research,orderLeft});
}
// what a guide means to say, judged once a board; null too while the engine, which is fetched only when asked for, is on its way
function judgedStep(g,lead){
  if(!g||g.do==='tip')return g;
  if(typeof SemunEngine==='undefined'){
    if(!judgeWaits){judgeWaits=true;trainEngineReady().then(ok=>{judgeWaits=!ok;if(ok)syncStageGuide();});}
    return null;
  }
  const key=campaignLevel.id+'|'+whiteTurnCount+'|'+spawnHistory.length+'|'+JSON.stringify(pieces.map(p=>p&&[p.type[0],p.color,p.hp,p.fortified,!!p.order,!!p.landed]))+JSON.stringify(whiteTargets);
  if(key!==judgeKey){judgeKey=key;judgeSaid=new Map();}
  const say=JSON.stringify([g,lead]);
  if(!judgeSaid.has(say)){
    let s=null;
    try{s=SemunJudge.judgeStep(judgeState(),g,lead);}catch(e){console.warn('guide:',e);}
    judgeSaid.set(say,s);
  }
  return judgeSaid.get(say);
}
