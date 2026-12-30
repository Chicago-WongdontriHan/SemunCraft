// ── SEMUNCRAFT ENGINE ────────────────────────────────────────────────────────
// The game rules with no DOM, no timers and seeded randomness, so games can be
// simulated fast and replayed exactly. Loads as a classic <script> (global
// SemunEngine) or in Node (require('./js/engine.js')).
//
// Rules follow the browser game file by file (movement.js, combat.js,
// actions.js, game.js, ai.js, themes.js); tests/parity.test.js checks that both
// produce the same boards. Animals are not simulated yet.
(function(root){
'use strict';

// the campaign's monsters (js/utils/boss-rules.js), one set of rules for this engine and the browser game
const Boss=typeof module!=='undefined'&&module.exports?require('./utils/boss-rules.js'):root.SemunBoss;
const Finale=typeof module!=='undefined'&&module.exports?require('./utils/finale-rules.js'):root.SemunFinale;   // the last stage's second half
// Chapter 3's enemies going for whoever stands on the goal (js/utils/press-goal.js), shared the same way
const Press=typeof module!=='undefined'&&module.exports?require('./utils/press-goal.js'):root.SemunPress;
// how the campaign's hero strikes with the skill tree's Powers (js/utils/hero-rules.js), shared the same way
const Hero=typeof module!=='undefined'&&module.exports?require('./utils/hero-rules.js'):root.SemunHero;
// and how a swarm comes on (js/utils/swarm-rules.js)
const Swarm=typeof module!=='undefined'&&module.exports?require('./utils/swarm-rules.js'):root.SemunSwarm;
// and how a camp's guards walk (js/utils/guard-rules.js)
const Guards=typeof module!=='undefined'&&module.exports?require('./utils/guard-rules.js'):root.SemunGuards;
const bossView=s=>({C:s.cols,R:s.rows,B:s.board,blocked:j=>s.blocked[j],sea:j=>s.tiles[j]==='sea'});

// ── DATA ─────────────────────────────────────────────────────────────────────
const STATS={king:{hp:5,maxHp:5},pawn:{hp:1,maxHp:1},knight:{hp:4,maxHp:4},bishop:{hp:3,maxHp:3},rook:{hp:4,maxHp:4},queen:{hp:5,maxHp:5},siege:{hp:4,maxHp:4},mage:{hp:3,maxHp:3},paladin:{hp:3,maxHp:3},guardian:{hp:5,maxHp:5},scarecrow:{hp:5,maxHp:5}};
// each theme's terrain, in the order themes.js places it: [tile, share of the board, blocks]
const THEME_TILES={
  forest:[['tree',.12,true]],
  jungle:[['palm',.09,true],['temple',.04,true],['undergrowth',.08,false]],
  desert:[['sandstone',.12,true]],
  ocean:[['rocks',.12,true]],
};
// Roaming animals are off in the game (ANIMALS_ON in js/constants.js). Map generation still draws
// the same random numbers for them, so boards match; nothing is kept.
const ANIMALS_ON=false;
// animal templates; map generation draws random numbers for them like themes.js
const THEME_ANIMALS={
  forest:{neutral:{emoji:'🦌',hp:2,maxHp:2,name:'Deer'},attacker:{emoji:'🐺',hp:1,maxHp:1,name:'Wolf'}},
  jungle:{neutral:{emoji:'🐒',hp:2,maxHp:2,name:'Monkey'},attacker:{emoji:'🐍',hp:1,maxHp:1,name:'Snake'}},
  desert:{neutral:{emoji:'🐪',hp:3,maxHp:3,name:'Camel'},attacker:null},
  ocean:{neutral:{emoji:'🦀',hp:1,maxHp:1,name:'Crab'},attacker:{emoji:'🦈',hp:2,maxHp:2,name:'Shark'}},
};
const STRATEGIES=['pawn_troops','knight_attack','pawn_knight','bishop_pawn','rook_pawn'];
const FILES='abcdefghijkl';
const other=c=>c==='w'?'b':'w';

// ── RANDOM (mulberry32) ──────────────────────────────────────────────────────
// the generator state lives in state.rng, so clone() also clones the random stream
function nextRandom(holder){
  let t=(holder.rng=(holder.rng+0x6D2B79F5)|0);
  t=Math.imul(t^(t>>>15),t|1);
  t^=t+Math.imul(t^(t>>>7),t|61);
  return((t^(t>>>14))>>>0)/4294967296;
}
// a Math.random-style function on the same stream (used to seed the original game in tests)
function makeRandom(seed){const h={rng:seed|0};return()=>nextRandom(h);}

// ── GEOMETRY (cached per board size; neighbour order matches constants.js) ───
const KJ=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const GEO=new Map();
function geo(s){
  const key=s.cols+'x'+s.rows;
  let g=GEO.get(key);
  if(!g){g=buildGeo(s.cols,s.rows);GEO.set(key,g);}
  return g;
}
function buildGeo(C,R){
  const n=C*R,inB=(r,c)=>r>=0&&r<R&&c>=0&&c<C;
  const adj8=[],kj=[],r2=[],qr=[];
  for(let i=0;i<n;i++){
    const r=Math.floor(i/C),c=i%C;
    const a=[];
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;if(inB(r+dr,c+dc))a.push((r+dr)*C+c+dc);}
    const k=[];
    KJ.forEach(([dr,dc])=>{if(inB(r+dr,c+dc))k.push((r+dr)*C+c+dc);});
    const q=[];
    for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++){if(!dr&&!dc)continue;if(inB(r+dr,c+dc))q.push((r+dr)*C+c+dc);}
    const ks=new Set(k);
    adj8.push(a);kj.push(k);r2.push(q);qr.push(q.filter(j=>!ks.has(j)));
  }
  return{C,R,n,inB,adj8,kj,r2,qr};
}
const rowOf=(s,i)=>Math.floor(i/s.cols);
const colOf=(s,i)=>i%s.cols;
const cheb=(s,a,b)=>Math.max(Math.abs(rowOf(s,a)-rowOf(s,b)),Math.abs(colOf(s,a)-colOf(s,b)));
const sqName=(s,i)=>FILES[colOf(s,i)]+(s.rows-rowOf(s,i));

// ── STATE ────────────────────────────────────────────────────────────────────
// newGame({seed, mode, difficulty, theme, level, fog, maxTurns})
//   mode 'classic': single-player order (White acts, White fires, Black fires, Black acts)
//   mode 'pvp':     each side acts, then its own pieces fire (symmetric; use for self-play)
//   level:          a CAMPAIGN_LEVELS entry (the engine keeps no copy of the level data)
//   fog:            limit each side's attacks and heals to tiles it can see (default: off,
//                   campaign levels use their own default)
//   aiSight:        true, or {w,b}: the sides an AI plays, whose attacks and heals are limited to what they
//                   see whatever `fog` says (fog is the Map Cheat toggle of the person at the screen; an
//                   AI is assumed to have the normal sight of Map Cheat off, which is what makes a
//                   Bishop's Scry worth casting). Reading where the enemy stands is not the same as
//                   seeing it. Default: off, the way the browser game's Black AI plays today.
//   byHand:         {w,b}: the sides a person plays. Undergrowth hides an enemy from them for good, and they may
//                   aim at the bush itself (bushAims); an AI's side instead goes on seeing a piece that gave itself
//                   away there. Default: neither.
//   maxTurns:       draw once both sides together have taken this many turns (0 = no limit)
//   upgrades:       true, or {w,b}: the sides that may research the six upgrades (UPGRADES, below) and,
//                   once they have Masonry, recruit. Off by default (the campaign, the tutorial, training runs);
//                   the browser game turns it on everywhere else (upgradesAllowed in js/utils/upgrades.js)
function newGame(o){
  o=o||{};
  const lv=o.level||null;
  const s={
    cols:lv?lv.cols:9,rows:lv?lv.rows:9,theme:lv?lv.theme:(o.theme||'forest'),
    mode:o.mode==='pvp'?'pvp':'classic',difficulty:o.difficulty||'hard',
    board:null,tiles:null,blocked:null,
    turn:'w',over:false,winner:null,
    turnCount:{w:0,b:0},spawns:{w:0,b:0},targets:{w:{},b:{}},
    orderLeft:{w:ORDER_BUDGET,b:ORDER_BUDGET},   // how much of this turn's orders is left ('order')
    elixir:{w:(lv&&lv.elixir)||0,b:0},   // drawn from the springs (finishTurn); a level can start White with some (setupLevel in js/campaign.js)
    mineTurns:{w:0,b:0},    // turns ended with a pawn on the gold mine: a sixth of Gold each
    goldSpent:{w:0,b:0},    // Gold spent on anything but spawning ('fortify')
    moved:-1,   // square of the piece that moved or healed this turn (it doesn't auto-attack)
    scans:[],   // bishops' scrying: [{tiles, turns, color}] (see the 'scry' action)
    meteors:[], // the Mage's meteors: [{tiles: its 2x2, turns, color}] (see the 'meteor' action)
    flares:[],  // squares a Mage's fire or a meteor's strike leave lit a turn afterward, cosmetic only
                // (js/state.js's flareTiles): [{tiles, turns, color}]
    hitBy:[],   // classic: Black pieces White hit this round, for the reactive AI
    acted:[],   // classic: Black pieces that auto-attacked this round
    level:lv,fog:o.fog!==undefined?!!o.fog:(lv?lv.mapCheatDefault===false:false),byHand:sightSides(o.byHand),aiSight:sightSides(o.aiSight||(lv&&lv.enemy==='master'?{b:true}:0)),
    maxTurns:o.maxTurns||0,strategy:null,animals:[],rng:o.seed|0,
    entered:0,wave:0,   // Black pieces, and waves of them, a level's `reinforce` has sent in so far (reinforce)
    upgradesOn:o.upgrades?sightSides(o.upgrades):levelUpgrades(lv),   // who may research (UPGRADES)
    upgrades:{w:{},b:{}},       // finished research, {masonry:true, attack:'knight', ...}
    research:{w:null,b:null},   // the one under way: {id, turns left, piece (attack, health)}
  };
  const n=s.cols*s.rows;
  s.board=new Array(n).fill(null);
  s.tiles=new Array(n).fill('');
  s.blocked=new Array(n).fill(false);
  if(lv){
    // the campaign's skills (js/utils/skills.js): upgrades already made, and `plus` health on a piece
    if(lv.startUpgrades)s.upgrades.w=Object.assign({},lv.startUpgrades);
    const obs=((THEME_TILES[lv.theme]||THEME_TILES.forest).find(t=>t[2])||['tree'])[0];
    (lv.obstacles||[]).forEach(([r,c])=>{if(r>=0&&r<s.rows&&c>=0&&c<s.cols)setTile(s,r*s.cols+c,obs);});
    (lv.tiles||[]).forEach(([r,c,t])=>{if(r>=0&&r<s.rows&&c>=0&&c<s.cols)setTile(s,r*s.cols+c,t);});
    [['w',lv.white],['b',lv.black]].forEach(([color,list])=>(list||[]).forEach(pd=>{
      const monster=Boss&&Boss.make(pd,s.cols);
      if(monster){s.board[pd.r*s.cols+pd.c]=monster;return;}
      const p=makePiece(pd.type,color,s);
      if(pd.type==='bishop')p.mana=2;
      if(pd.type==='pawn')p.firstMove=true;
      if(pd.fortified){p.fortified=true;p.hp=FORTIFIED_HP;p.maxHp=FORTIFIED_HP;}
      if(pd.plus){p.hp+=pd.plus;p.maxHp+=pd.plus;}
      if(pd.hero)makeHero(p,pd.hero);
      if(pd.beat)Guards.make(p,pd,s.cols);
      if(lv.chessMoves&&(pd.type==='king'||pd.type==='rook'))p.unmoved=true;   // may still castle
      s.board[pd.r*s.cols+pd.c]=p;
    }));
  }else{
    const g=geo(s),wK=7*s.cols+1,bK=1*s.cols+7;
    s.board[wK]=makePiece('king','w');
    s.board[bK]=makePiece('king','b');
    [[wK,bK,'w'],[bK,wK,'b']].forEach(([k,enemyK,color])=>{
      g.adj8[k].filter(j=>!s.board[j]).sort((a,b)=>cheb(s,a,enemyK)-cheb(s,b,enemyK)).slice(0,3)
        .forEach(j=>{const p=makePiece('pawn',color);p.firstMove=true;s.board[j]=p;});
    });
    generateMap(s);
    if(s.mode!=='pvp')s.strategy=s.difficulty==='easy'?'easy_rook_rush':STRATEGIES[Math.floor(nextRandom(s)*STRATEGIES.length)];
  }
  s.springs=freshSprings(s.tiles);
  return s;
}

// Pip, the campaign's hero (js/utils/skills.js), and Magpie, the enemy's (`hero` on a level's black pieces): a pawn with more Health, who never merges and wears no helmet, and
// whose skills are on `hero`: {hp, shield, sword, captain} (makeHero in js/campaign.js)
function makeHero(p,hero){p.hero=hero;p.hp=p.maxHp=hero.hp;}
function makePiece(type,color,s){const hp=maxHpOf(s,type,color);return{type,color,hp,maxHp:hp};}   // with `s`, the Health upgrade counts

// The training ground's Scarecrow, a target dummy: it takes every hit like any other piece, but the hit
// that would floor it stands it straight back up at full health instead, and it keeps a running total
// of the damage it has taken. It belongs to neither side (NEUTRAL, below), so it never moves, merges,
// takes an order or fires, and both sides fire at it. Called wherever damage
// lands: applyAttacks, runOrders and runMeteors here (standUp in js/constants.js).
function standUp(t,dmg){
  if(!t||t.type!=='scarecrow')return false;
  t.taken=(t.taken||0)+dmg;
  if(t.hp>0)return false;
  t.hp=t.maxHp;return true;
}
// whether a piece is one `color` fights: anyone not of that side — the other side's pieces, and a neutral
// one, which belongs to neither (the training ground's Scarecrow, colour NEUTRAL), so both sides fire at it (isFoe in js/constants.js)
const NEUTRAL='n';
function isFoe(q,color){return !!q&&q.color!==color;}

// a tile blocks when it is the pyramid or one of the current theme's obstacles (as isTileBlocked does)
function setTile(s,i,t){
  s.tiles[i]=t;
  s.blocked[i]=t==='sandstone-spawner'||t==='sea'||(!!t&&(THEME_TILES[s.theme]||[]).some(o=>o[0]===t&&o[2]));
}

// the open sea of a campaign stage (`sea` tiles): nothing walks on it, but shots fly over it, and the Kraken is in it
function stopsShot(s,i){return s.blocked[i]&&s.tiles[i]!=='sea';}

function copyPiece(p){
  if(!p)return p;
  const q={...p};
  if(p.boss)q.boss=Boss.copy(p.boss);
  if(p.magic)q.magic=Finale.copyMagic(p.magic);
  if(p.order)q.order={to:p.order.to,turns:p.order.turns};
  return q;
}
function clone(s){
  const c=Object.assign({},s);
  // a piece's pending order is its own object: sharing it would let a copy's turn count the original's down
  // (a spread: quicker than Object.assign, and copying is a large share of the scripted AI's time)
  c.board=s.board.map(copyPiece);
  c.tiles=s.tiles.slice();
  c.blocked=s.blocked.slice();
  c.turnCount={w:s.turnCount.w,b:s.turnCount.b};
  c.spawns={w:s.spawns.w,b:s.spawns.b};
  c.orderLeft={w:s.orderLeft.w,b:s.orderLeft.b};
  c.elixir={w:s.elixir.w,b:s.elixir.b};
  c.mineTurns={w:s.mineTurns.w,b:s.mineTurns.b};
  c.goldSpent={w:s.goldSpent.w,b:s.goldSpent.b};
  c.springs=cloneSprings(s.springs);
  c.targets={w:Object.assign({},s.targets.w),b:Object.assign({},s.targets.b)};
  c.scans=s.scans.map(sc=>({tiles:sc.tiles.slice(),turns:sc.turns,color:sc.color}));
  c.meteors=(s.meteors||[]).map(m=>({tiles:m.tiles.slice(),turns:m.turns,color:m.color}));
  c.flares=(s.flares||[]).map(f=>({tiles:f.tiles.slice(),turns:f.turns,color:f.color}));
  c.hitBy=s.hitBy.map(h=>({target:h.target,attacker:h.attacker}));
  c.acted=s.acted.slice();
  c.animals=s.animals.map(a=>Object.assign({},a));
  if(s.upgrades)c.upgrades={w:Object.assign({},s.upgrades.w),b:Object.assign({},s.upgrades.b)};
  if(s.research)c.research={w:copyResearch(s.research.w),b:copyResearch(s.research.b)};
  return c;
}

// ── MAP GENERATION (generateMap in themes.js; same random draws, same order) ──
function generateMap(s){
  const g=geo(s),R=s.rows,C=s.cols,rnd=()=>nextRandom(s);
  const types=THEME_TILES[s.theme];
  s.tiles.fill('');s.blocked.fill(false);s.animals=[];
  if(!types)return;
  // each terrain type in turn
  for(const [ttype,chance,blocks] of types){
    const count=Math.round(chance*R*C);
    if(!blocks){
      // walkable terrain (undergrowth): a few seeds, each spreading at random to about count/seeds tiles
      const seeds=[];
      for(let k=0;k<Math.ceil(count/3);k++)seeds.push(Math.floor(rnd()*R*C));
      for(const seed of seeds){
        const toFill=Math.ceil(count/seeds.length);
        const q=[seed],seen=new Set([seed]);let placed=0;
        while(q.length&&placed<toFill){
          const cur=q.shift(),r=rowOf(s,cur);
          if(r>=3&&r<=R-4&&!s.tiles[cur]&&!s.board[cur]){setTile(s,cur,ttype);placed++;}
          g.adj8[cur].forEach(n=>{if(!seen.has(n)&&rnd()<.5){seen.add(n);q.push(n);}});
        }
      }
      continue;
    }
    // obstacles, in small chunks
    const numChunks=Math.round(count/2.5);
    const runLen=(ti,dr,dc)=>{
      let run=0;const r=rowOf(s,ti),c=colOf(s,ti);
      for(let k=1;k<=6;k++){const nr=r-dr*k,nc=c-dc*k;if(!g.inB(nr,nc))break;const j=nr*C+nc;if(s.blocked[j]||s.tiles[j]===ttype)run++;else break;}
      for(let k=1;k<=6;k++){const nr=r+dr*k,nc=c+dc*k;if(!g.inB(nr,nc))break;const j=nr*C+nc;if(s.blocked[j]||s.tiles[j]===ttype)run++;else break;}
      return run+1;
    };
    // obstacles stay out of the first and last 3 rows, off pieces, and never run longer than 6
    const canPlace=ti=>{
      const r=rowOf(s,ti);
      if(r<3||r>R-4)return false;
      if(s.tiles[ti]||s.board[ti])return false;
      return runLen(ti,0,1)<=6&&runLen(ti,1,0)<=6;
    };
    let placed=0;
    for(let chunk=0;chunk<numChunks&&placed<count;chunk++){
      let seed=-1;
      for(let att=0;att<60;att++){const t=Math.floor(rnd()*R*C);if(canPlace(t)){seed=t;break;}}
      if(seed<0)continue;
      const chunkSize=rnd()<0.5?2:rnd()<0.5?3:rnd()<0.4?1:4;
      const frontier=[seed],inChunk=new Set([seed]);
      setTile(s,seed,ttype);placed++;
      for(let step=1;step<chunkSize&&placed<count;step++){
        let added=false;
        // same comparator as themes.js, so V8's sort draws the same random numbers
        const shuffled=[...frontier].sort(()=>rnd()-.5);
        for(const cur of shuffled){
          const nbrs=g.adj8[cur].filter(n=>!inChunk.has(n)&&canPlace(n));
          if(nbrs.length){
            const nb=nbrs[Math.floor(rnd()*nbrs.length)];
            setTile(s,nb,ttype);inChunk.add(nb);frontier.push(nb);placed++;added=true;break;
          }
        }
        if(!added)break;
      }
    }
  }
  // the board is mirrored through its centre, so neither side is nearer to cover or to a resource
  const mirrorOf=ti=>(R-1-rowOf(s,ti))*C+(C-1-colOf(s,ti));
  for(let i=0;i<R*C;i++){const j=mirrorOf(i);if(i<j)setTile(s,j,s.tiles[i]);}
  // keep a cardinal (rook) and a diagonal (bishop) route between the two king zones
  const wK=7*C+1,bK=1*C+7;
  const hasPath=dirs=>{
    const visited=new Set([wK]),queue=[wK];
    while(queue.length){
      const cur=queue.shift();
      if(cur===bK)return true;
      const r=rowOf(s,cur),c=colOf(s,cur);
      for(const[dr,dc]of dirs){
        const nr=r+dr,nc=c+dc;if(!g.inB(nr,nc))continue;
        const ni=nr*C+nc;
        if(visited.has(ni)||s.blocked[ni])continue;
        visited.add(ni);queue.push(ni);
      }
    }
    return false;
  };
  const findBlockers=dirs=>{
    const visited=new Map([[wK,{parent:-1,wasBlocked:false}]]),queue=[wK];
    while(queue.length){
      const cur=queue.shift();
      if(cur===bK){
        const out=[];
        for(let t=cur;t!==-1;t=visited.get(t).parent)if(visited.get(t).wasBlocked)out.push(t);
        return out;
      }
      const r=rowOf(s,cur),c=colOf(s,cur);
      for(const[dr,dc]of dirs){
        const nr=r+dr,nc=c+dc;if(!g.inB(nr,nc))continue;
        const ni=nr*C+nc;
        if(visited.has(ni))continue;
        visited.set(ni,{parent:cur,wasBlocked:s.blocked[ni]});queue.push(ni);
      }
    }
    return[];
  };
  [[[0,1],[0,-1],[1,0],[-1,0]],[[1,1],[1,-1],[-1,1],[-1,-1]]].forEach(dirs=>{
    if(!hasPath(dirs))findBlockers(dirs).forEach(ti=>{setTile(s,ti,'');setTile(s,mirrorOf(ti),'');});
  });
  // the mines and the springs (RESOURCE_SQUARES; the same list in js/state.js, placed by themes.js)
  if(R===9&&C===9)RESOURCE_SQUARES.forEach(([r,c,t])=>setTile(s,r*C+c,t));
  // desert: one sandstone becomes the pyramid, with the mummy beside it
  if(s.theme==='desert'){
    const sTiles=[];
    for(let i=0;i<R*C;i++)if(s.tiles[i]==='sandstone')sTiles.push(i);
    if(sTiles.length){
      const pt=sTiles[Math.floor(rnd()*sTiles.length)];
      setTile(s,pt,'sandstone-spawner');
      const m=g.adj8[pt].find(j=>!s.blocked[j])||pt,mr=rowOf(s,m),mc=colOf(s,m);
      if(ANIMALS_ON)s.animals.push({emoji:'🧟',hp:2,maxHp:2,name:'Mummy',aggressive:true,fractDmg:0,
        x:mc+0.5,y:mr+0.5,prevTileR:mr,prevTileC:mc,tx:mc+0.5,ty:mr+0.5,
        speed:0.0005,waitMs:1500,isMummy:true,spawnedFromPyramid:pt});
    }
  }
  // ocean: a roaming tornado
  if(s.theme==='ocean'){
    const eM=[];
    for(let i=0;i<R*C;i++){const r=rowOf(s,i);if(r>=3&&r<=R-4&&!s.tiles[i]&&!s.board[i])eM.push(i);}
    if(eM.length){
      const ti=eM[Math.floor(rnd()*eM.length)],r=rowOf(s,ti),cl=colOf(s,ti);
      if(ANIMALS_ON)s.animals.push({emoji:'🌪',hp:3,maxHp:3,name:'Tornado',aggressive:false,fractDmg:0,
        x:cl+0.5,y:r+0.5,prevTileR:r,prevTileC:cl,tx:cl+0.5,ty:r+0.5,
        speed:0.0004,waitMs:2000,isTornado:true,spawnTimer:0});
    }
  }
  const place=(t,aggressive)=>{
    let col,row,att=0;
    do{col=2+Math.floor(rnd()*(C-4));row=3+Math.floor(rnd()*(R-6));att++;}
    while(att<40&&(s.board[row*C+col]||s.blocked[row*C+col]));
    if(s.blocked[row*C+col])return;
    const speed=0.0005+rnd()*0.0003;   // drawn either way, so boards match themes.js
    if(ANIMALS_ON)s.animals.push({emoji:t.emoji,hp:t.maxHp,maxHp:t.maxHp,name:t.name,aggressive,fractDmg:0,
      x:col+0.5,y:row+0.5,prevTileR:row,prevTileC:col,tx:col+0.5,ty:row+0.5,speed,waitMs:0});
  };
  const th=THEME_ANIMALS[s.theme];
  for(let k=0;k<2;k++)if(th.neutral)place(th.neutral,false);
  if(th.attacker)place(th.attacker,true);
}

// the mines and the springs (RESOURCE_TILES, RESOURCE_SQUARES in state.js): both pay for being held at the
// end of a turn — a sixth of Gold more for each mine, half an Elixir for each spring (finishTurn)
const RESOURCE_TILES={spring:'elixir',mine:'gold'};
// a mine at e5, the same 3 squares from both kings; a mine and a spring for each side, 4 from its own
// king and 6 from the other's, mirrored through the centre
const RESOURCE_SQUARES=[[4,4,'mine'],[7,5,'mine'],[1,3,'mine'],[3,1,'spring'],[5,7,'spring']];
const FORTIFIED_HP=3;
// the mines (or springs) a side holds: only a plain pawn works one — a fortified pawn, like any other
// piece, earns nothing there
function heldTiles(s,color,tile){const out=[];s.board.forEach((p,i)=>{if(p&&p.color===color&&p.type==='pawn'&&!p.fortified&&s.tiles[i]===tile)out.push(i);});return out;}

// ── RULES: RANGES AND VISIBILITY (constants.js, state.js) ────────────────────
const CARD=[[-1,0],[1,0],[0,-1],[0,1]];
const DIAG=[[-1,-1],[-1,1],[1,-1],[1,1]];
const ALL8=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];

// cardinal rays that pierce pieces and stop at obstacles (rook: 3, siege tower: 4)
// a straight run of squares: an obstacle stops it, unless `thru` is set (the siege lobs over them)
function lineRange(s,i,dirs,len,thru){
  const g=geo(s),r=rowOf(s,i),c=colOf(s,i),res=[];
  for(const[dr,dc]of dirs)for(let k=1;k<=len;k++){
    const nr=r+dr*k,nc=c+dc*k;if(!g.inB(nr,nc))break;
    const j=nr*s.cols+nc;
    if(stopsShot(s,j)){if(thru)continue;break;}
    res.push(j);
  }
  return res;
}
// the siege tower's cardinal squares 2 to 4 away, over obstacles and over anything standing in them —
// never the square right beside it, too close for the shell (siegeRange in js/constants.js)
function siegeLine(s,i){return lineRange(s,i,CARD,4,true).filter(j=>cheb(s,i,j)>=2);}
// the Guardian's reach: everywhere its Rook half could hit, plus everywhere its Knight half could
// (guardianRange in js/constants.js)
function guardianRange(s,i){return [...new Set([...lineRange(s,i,CARD,3),...geo(s).kj[i]])];}
// the Guardian's shot, on a cardinal hit, doesn't stop at the target: it travels and damages the whole
// run of squares out to the farthest one it can reach — the same 3-square cardinal reach as its Rook
// half (guardianRange above), attacker's square excluded. Returns null off a straight rank or file (an
// L-jump hit, which the shot doesn't extend past). (cardinalPath in js/constants.js)
function cardinalPath(s,from,to){
  const r0=rowOf(s,from),c0=colOf(s,from),r1=rowOf(s,to),c1=colOf(s,to);
  if(r0!==r1&&c0!==c1)return null;
  const g=geo(s),dr=Math.sign(r1-r0),dc=Math.sign(c1-c0),res=[];
  for(let k=1;k<=3;k++){
    const r=r0+dr*k,c=c0+dc*k;if(!g.inB(r,c))break;
    const j=r*s.cols+c;if(stopsShot(s,j))break;
    res.push(j);
  }
  return res;
}
// bishop: diagonal up to 2, stopped by obstacles; the first piece is included, then the ray stops
// the Mage strikes any square within 3, over pieces and obstacles (mageRange in movement.js; same order)
// the Mage's fire trajectories: one step orthogonal then two more continuing in the same diagonal
// direction, 8 lines of 3 tiles from its own square (sangTrajectories in js/movement.js, which this
// mirrors). A line that runs off the board is dropped whole.
function sangTrajectories(s,i){
  const g=geo(s),r=rowOf(s,i),c=colOf(s,i),out=[];
  for(const[dr,dc]of CARD){
    const diagPair=dr!==0?[[dr,-1],[dr,1]]:[[-1,dc],[1,dc]];
    for(const[ddr,ddc]of diagPair){
      // the board's edge trims a line short rather than dropping it whole (js/movement.js)
      const r1=r+dr,c1=c+dc;if(!g.inB(r1,c1))continue;
      const line=[r1*s.cols+c1];
      const r2=r1+ddr,c2=c1+ddc;if(!g.inB(r2,c2)){out.push(line);continue;}
      line.push(r2*s.cols+c2);
      const r3=r2+ddr,c3=c2+ddc;if(g.inB(r3,c3))line.push(r3*s.cols+c3);
      out.push(line);
    }
  }
  return out;
}
// every tile any of the Mage's trajectories reaches, over pieces and obstacles alike
function mageRange(s,i){
  const out=new Set();
  sangTrajectories(s,i).forEach(line=>line.forEach(j=>out.add(j)));
  return [...out];
}
// the one trajectory out of the Mage's eight that reaches this tile, or null (sangLineFor in
// js/combat.js, which this mirrors)
function sangLineFor(s,i,target){
  return sangTrajectories(s,i).find(line=>line.includes(target))||null;
}
// Strip (the user, 2026-12-28: by itself, each turn, and not taking any): as its side's turn ends, before the volley,
// every bishop with the mana takes the helmet off an enemy pawn in its reach, for good, whatever the bishop did this
// turn. One helmet a bishop a turn (two with `swiftStrip`, a campaign skill until 2026-12-29, which old replays still have), 1 mana each: the one with the most health, the nearest of
// those, then the first on the board. The volley comes after, so a bare pawn can be shot at once. Until then it was an
// action that took the turn. (autoStrip in js/actions.js; the events are 'strip')
function autoStrip(s,color,events){
  const B=s.board;
  for(let i=0;i<B.length;i++){
    const p=B[i];
    if(!p||p.color!==color||p.type!=='bishop')continue;
    for(let n=hasUpgrade(s,color,'swiftStrip')?2:1;n>0&&(p.mana||0)>=STRIP_MANA;n--){
      let to=-1;
      for(const j of stripReach(s,i)){
        const t=B[j];if(!t||t.color===color||t.type!=='pawn'||!t.fortified)continue;
        const d=to<0?-1:B[to].hp-t.hp||cheb(s,i,j)-cheb(s,i,to)||j-to;
        if(d<0)to=j;
      }
      if(to<0)break;
      const t=B[to];
      t.fortified=false;t.stripped=true;t.hp=STATS.pawn.hp;t.maxHp=STATS.pawn.maxHp;delete t.lastHitTurn;
      p.mana-=STRIP_MANA;
      p.lastHealTurn=clock(s,color);       // the same refill clock a heal or a scry resets
      p.exposedAt=i;                       // it struck from where it stands, out of any cover there
      events.push({type:'strip',from:i,to});
    }
  }
}
// the squares a bishop can strip a helmet on: any within 2 of it, in any direction (the 5x5 around it), over
// pieces and obstacles alike — but only one its side can see, and not into undergrowth cover (stripTargets
// in js/actions.js). The user widened it from the bishop's own diagonal reach on 2026-10-03.
function stripReach(s,i){
  const p=s.board[i],out=[];
  if(!p)return out;
  const g=geo(s),r=rowOf(s,i),c=colOf(s,i),limited=sightLimited(s,p.color);
  for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++){
    if(!dr&&!dc)continue;
    const nr=r+dr,nc=c+dc;if(!g.inB(nr,nc))continue;
    const j=nr*s.cols+nc;
    if(limited&&!visible(s,j,p.color))continue;
    if(concealed(s,j,p.color))continue;
    out.push(j);
  }
  return out;
}
// a pawn strikes only the four squares diagonally beside it, a hero where his skills reach (pawnRange in js/movement.js)
function pawnRange(s,i){const p=s.board[i];if(p&&p.hero)return Hero.range(bossView(s),i);const c=s.cols,r=Math.floor(i/c);return geo(s).adj8[i].filter(j=>Math.floor(j/c)!==r&&j%c!==i%c);}
// the free square beside a pawn from which it could strike `goal`, or -1 (pawnStrikeStep in js/movement.js)
function pawnStrikeStep(s,i,goal){
  const j=geo(s).adj8[i].find(k=>!s.board[k]&&!s.blocked[k]&&pawnRange(s,k).includes(goal));
  return j===undefined?-1:j;
}
const BISHOP_REACH=3;   // along a diagonal: attack, heal and sight (2 until 2026-12-28); it moves 2
function bishopRange(s,i,reach=BISHOP_REACH){
  const g=geo(s),r=rowOf(s,i),c=colOf(s,i),res=[];
  for(const[dr,dc]of DIAG)for(let k=1;k<=reach;k++){
    const nr=r+dr*k,nc=c+dc*k;if(!g.inB(nr,nc))break;
    const j=nr*s.cols+nc;if(stopsShot(s,j))break;
    res.push(j);if(s.board[j])break;
  }
  return res;
}
// empty tiles reachable by sliding up to len squares (stopped by pieces and obstacles)
function slide(s,i,dirs,len,out){
  const g=geo(s),r=rowOf(s,i),c=colOf(s,i);
  for(const[dr,dc]of dirs)for(let k=1;k<=len;k++){
    const nr=r+dr*k,nc=c+dc*k;if(!g.inB(nr,nc))break;
    const j=nr*s.cols+nc;if(s.blocked[j]||s.board[j]||beyondSight(s,s.board[i],k,j))break;
    out.add(j);
  }
  return out;
}
// ── RULES: CHESS MOVES (a level's `chessMoves`; js/utils/chess-moves.js) ──
function chessLevel(s){return !!(s.level&&s.level.chessMoves);}
// how far a rook, a bishop or a queen slides: 2, or the whole line there or with Long Stride
function slideReach(s,p){return chessLevel(s)||hasUpgrade(s,p.color,'longStride')?Math.max(s.rows,s.cols):2;}
// Long Stride ends where its side's sight does (on a chess level the whole line is open), unless a person plays the side
// (byHand) with Map Cheat on (no fog)
function beyondSight(s,p,k,j){return k>2&&!chessLevel(s)&&!(!s.fog&&s.byHand&&s.byHand[p.color])&&!visible(s,j,p.color);}
function chessPawnMoves(s,i){
  const g=geo(s),p=s.board[i],fwd=p.color==='w'?-1:1,r=rowOf(s,i),c=colOf(s,i),out=[];
  for(let k=1;k<=(p.firstMove?2:1);k++){
    if(!g.inB(r+fwd*k,c))break;
    const j=(r+fwd*k)*s.cols+c;if(s.board[j]||s.blocked[j])break;
    out.push(j);
  }
  return out;
}
// castling: the rule is set out at castleRook in js/utils/chess-moves.js
function castleRook(s,i,j){
  const B=s.board,p=B[i];
  if(!chessLevel(s)||!p||p.type!=='king'||!p.unmoved||rowOf(s,i)!==rowOf(s,j)||Math.abs(j-i)!==2)return -1;
  const dir=Math.sign(j-i);
  for(let k=i+dir;k>=0&&rowOf(s,k)===rowOf(s,i);k+=dir){
    const t=B[k];
    if(t)return t.color===p.color&&t.type==='rook'&&t.unmoved&&Math.abs(k-i)>2?k:-1;
    if(s.blocked[k])return -1;
  }
  return -1;
}
function castleMoves(s,i){
  const B=s.board,p=B[i];
  return [i+2,i-2].filter(j=>castleRook(s,i,j)>=0
    &&![i,(i+j)/2,j].some(sq=>B.some((q,k)=>q&&isFoe(q,p.color)&&aiRange(s,k,q.type).includes(sq))));
}
function castleRookTo(s,rook,i,j){const r=s.board[rook];s.board[rook]=null;s.board[(i+j)/2]=r;delete r.unmoved;r.rolled=true;}
// how far a piece sees all round: 2 squares, a Guardian 3 (a farther watch), and 1 more with its side's Far Sight
function sightOf(s,p){return(p.type==='guardian'?3:2)+(hasUpgrade(s,p.color,'farSight')?1:0);}
// a tile is visible to a side when one of its pieces is that near
function visible(s,i,color){
  const B=s.board;
  if(B[i]&&(B[i].color===color||B[i].boss))return true;   // a monster is seen from anywhere
  if(s.tiles[i]==='sea')return true;   // and so is the open sea of a campaign stage
  if(s.scans&&s.scans.some(sc=>sc.color===color&&sc.tiles.indexOf(i)>=0))return true; // a bishop is looking at it
  if(geo(s).r2[i].some(j=>B[j]&&B[j].color===color))return true;
  if(B.some((p,j)=>p&&p.color===color&&cheb(s,i,j)<=sightOf(s,p)))return true;
  // a bishop sees as far along its diagonals as it shoots, and 1 more with Far Sight
  const far=BISHOP_REACH+(hasUpgrade(s,color,'farSight')?1:0);
  if(B.some((p,j)=>p&&p.color===color&&p.type==='bishop'&&cheb(s,i,j)===far&&bishopRange(s,j,far).includes(i)))return true;
  return B.some((p,j)=>p&&p.color===color&&p.type==='mage'&&mageRange(s,j).includes(i));   // its own fire lights the line
}
// the 3x3 a scry lights, and how far a bishop can throw its sight (scryBox in constants.js)
const SCRY_TURNS=2;
function scryBox(s,i){
  const g=geo(s),r=Math.floor(i/s.cols),c=i%s.cols,res=[];
  for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
    const nr=r+dr,nc=c+dc;
    if(nr>=0&&nr<s.rows&&nc>=0&&nc<s.cols)res.push(nr*s.cols+nc);
  }
  return res;
}
// the scans of the side whose turn is starting burn down by one
function tickScans(s,color){
  if(s.scans&&s.scans.length)s.scans=s.scans.filter(sc=>sc.color!==color||--sc.turns>0);
}
// squares left smouldering by a Mage's fire or a meteor's strike burn down by one, the same cadence
// as tickScans (js/state.js's tickFlares)
function tickFlares(s,color){
  if(s.flares&&s.flares.length)s.flares=s.flares.filter(f=>!(f.color===color&&--f.turns<=0));
}
// the meteors of the side whose turn is starting land, whoever is under them, friend or foe alike —
// mirrors runMeteors in js/game.js. Returns nothing; s.over/s.winner are set the way any other kill is.
function runMeteors(s,color,events){
  if(!s.meteors||!s.meteors.length)return;
  const due=s.meteors.filter(m=>m.color===color&&--m.turns<=0);
  s.meteors=s.meteors.filter(m=>m.turns>0);
  const B=s.board;
  for(const m of due){
    if(!s.flares)s.flares=[];
    s.flares.push({tiles:m.tiles,turns:1,color:m.color});   // smoulders for a turn, no more damage
    for(const j of m.tiles){
      const t=B[j];if(!t)continue;
      t.hp-=METEOR_DAMAGE;standUp(t,METEOR_DAMAGE);
      if(t.fortified)t.lastHitTurn=clock(s,color);
      t.exposedAt=j;
      const killed=t.hp<=0;
      if(events)events.push({type:'attack',from:-1,to:j,damage:METEOR_DAMAGE,hp:t.hp,killed,meteor:true});
      if(killed){
        B[j]=null;
        if(s.level){const r=campaignResult(s,true);if(r){s.over=true;s.winner=r==='win'?'w':'b';}}
        else if(t.type==='king'){s.over=true;s.winner=t.color==='w'?'b':'w';}
      }
    }
  }
}
// the Mage's meteor: the 2x2 whose top-left square is `anchor`, aimed at the corner its four squares
// share, and in reach when all four are within METEOR_REACH of the Mage — its corner within 2 squares
// (meteorBox/meteorReach in js/state.js, which these mirror)
const METEOR_MANA=2, METEOR_TURNS=2, METEOR_DAMAGE=2, METEOR_REACH=3;
function meteorBox(s,anchor){
  const r=Math.floor(anchor/s.cols),c=anchor%s.cols;
  return[r*s.cols+c,r*s.cols+c+1,(r+1)*s.cols+c,(r+1)*s.cols+c+1];
}
function meteorReach(s,i,anchor){
  if(anchor<0||rowOf(s,anchor)>s.rows-2||colOf(s,anchor)>s.cols-2)return false;
  return meteorBox(s,anchor).every(j=>cheb(s,j,i)<=METEOR_REACH);
}
// classic mode hides fogged enemies from White only (the AI ignores fog); in PvP each side is limited
function fogFor(s,color){return s.fog&&(s.mode==='pvp'||color==='w');}
// aiSight (newGame): true for both sides, {w,b} for one, falsy for none
// the sides a campaign level lets research: `upgrades` is White's, `enemyUpgrades` Black's, each true or a list of ids
function levelUpgrades(lv){return lv&&(lv.upgrades||lv.enemyUpgrades)?{w:!!lv.upgrades,b:!!lv.enemyUpgrades}:null;}
function sightSides(v){return v&&typeof v==='object'?{w:!!v.w,b:!!v.b}:{w:!!v,b:!!v};}
// whether `color`'s attacks and heals reach only what it can see: fog for a person playing the side, and
// always for a side an AI plays (aiSight). fogFor alone still decides what its observation hides.
function sightLimited(s,color){return !!fogFor(s,color)||!!(s.aiSight&&s.aiSight[color]);}
// Undergrowth (jungle): whatever stands in it is hidden from a side, even a piece right next to it. From a
// person (byHand) it stays hidden for as long as it stands there, whatever it does (the user, 2026-12-28): no piece
// of theirs fires at it by itself, but any can be aimed at the bush by hand, whoever is or isn't in it (bushAims).
// An AI aims for itself, so for its side a piece gives itself away by fighting from there — attacking out of cover, or taking a hit while in it, reveals it from
// that turn on, for as long as it stays on that same square (exposedAt, stamped in applyAttacks /
// runOrders and stale-checked in upkeep). Moving to a different tile judges it fresh there. Unlike
// fog this holds for both sides, with or without fog.
function inCover(s,i,color){
  if(s.tiles[i]!=='undergrowth')return false;
  const B=s.board,p=B[i];
  if(p&&p.color===color)return false;
  if(s.scans.some(sc=>sc.color===color&&sc.tiles.includes(i)))return false;   // a scry sees into it too
  return !(p&&p.exposedAt===i&&!(s.byHand&&s.byHand[color]));
}
// the squares the piece on i can fire at
function fireRange(s,i){
  const g=geo(s),t=s.board[i].type;
  if(s.board[i].boss)return [];   // it strikes only what it marked (bossTurn)
  return t==='queen'?g.qr[i]:t==='mage'?mageRange(s,i):t==='siege'?siegeLine(s,i):t==='rook'?lineRange(s,i,CARD,3)
    :t==='guardian'?guardianRange(s,i):(t==='knight'||t==='paladin')?g.kj[i]:t==='bishop'?bishopRange(s,i):t==='pawn'?pawnRange(s,i):g.adj8[i];
}
// the bushes in its range a person can aim it at: any they can't see into, empty or not, so the choice itself
// gives nothing away. The aim is good for one volley (dropBushAims). (bushAims in js/movement.js)
function bushAims(s,i){
  const p=s.board[i];
  if(!p||!(s.byHand&&s.byHand[p.color])||!s.tiles.includes('undergrowth'))return [];
  const fog=sightLimited(s,p.color)&&p.type!=='mage';
  return fireRange(s,i).filter(j=>inCover(s,j,p.color)&&(!fog||visible(s,j,p.color)));
}
function dropBushAims(s,color){
  if(!(s.byHand&&s.byHand[color]))return;
  const t=s.targets[color];
  for(const i in t)if(s.tiles[t[i]]==='undergrowth'&&!(s.board[t[i]]&&s.board[t[i]].color===color))delete t[i];
}
// the Kraken's ink: a piece more than 2 squares away can't aim at it
function inkHides(s,i,j){const t=s.board[j];return !!(t&&t.boss)&&Boss.inked(bossView(s),i,j);}
// an enemy of `color` hidden in undergrowth: it can't be targeted or attacked, though it can attack out
function concealed(s,i,color){const p=s.board[i];return !!p&&p.color!==color&&inCover(s,i,color);}
// counter used for bishop mana timing: single-player uses White's turn count for every bishop
function clock(s,color){return s.mode==='pvp'?s.turnCount[color]:s.turnCount.w;}

function spawnRemaining(s,color){
  const lv=s.level;
  // 8 Gold to start and a sixth a turn, a sixth more for each turn a pawn held the mine; spawning and
  // fortifying spend it (GOLD_START / GOLD_TURNS, spawnQuota and spawnUsed in js/state.js)
  // (a campaign level can fix White's purse, `spawnLimit`, or start it at `gold`, and Black's at `enemyGold`, to grow the same way)
  const start=lv&&(color==='w'?lv.gold:lv.enemyGold);
  const quota=lv&&lv.spawnLimit&&color==='w'?lv.spawnLimit:(start!=null?start:8)+(s.turnCount[color]+s.mineTurns[color])/6;
  return Math.max(0,quota-s.spawns[color]-s.goldSpent[color]);
}

// ── RULES: DESTINATIONS (getDragDests in movement.js) ────────────────────────
function getDests(s,i){
  const g=geo(s),B=s.board,p=B[i];
  const move=new Set(),merge=new Set(),attack=new Set(),heal=new Set();
  if(!p)return{move,merge,attack,heal};
  if(p.type==='pawn'){
    // a fortified pawn merges only with a pawn, into a Rook (movement.js)
    const strikes=pawnRange(s,i);
    g.adj8[i].forEach(j=>{const t=B[j];if(!t)move.add(j);else if(t.color===p.color){if(mergeResultType(s,p,t))merge.add(j);}else if(strikes.includes(j))attack.add(j);});
    if(p.hero)strikes.forEach(j=>{if(isFoe(B[j],p.color))attack.add(j);});   // Piercing Thrust reaches past the squares beside him
    // first move: two squares dead ahead (toward the enemy side), or two squares along its own rank
    // either way, both the passed-over square and the landing square clear
    if(chessLevel(s)){move.clear();chessPawnMoves(s,i).forEach(j=>move.add(j));}
    else if(p.firstMove){
      const fwd=p.color==='w'?-1:1,r=rowOf(s,i),c=colOf(s,i);
      const twoStep=(dr,dc)=>{
        const r1=r+dr,c1=c+dc,r2=r+dr*2,c2=c+dc*2;
        if(!g.inB(r1,c1)||!g.inB(r2,c2))return;
        const mid=r1*s.cols+c1,far=r2*s.cols+c2;
        if(!B[mid]&&!s.blocked[mid]&&!B[far]&&!s.blocked[far])move.add(far);
      };
      twoStep(fwd,0);twoStep(0,-1);twoStep(0,1);
    }
  }else if(p.type==='knight'){
    g.kj[i].forEach(j=>{const t=B[j];if(s.blocked[j]&&!t)return;if(!t)move.add(j);else if(isFoe(t,p.color))attack.add(j);});
    // knight+rook (Guardian) merges only adjacent, like every pair with a rook in it — the L-jump reach
    // here is for pawn/knight/bishop, which teleport to merge without spending the turn
    new Set([...g.adj8[i],...g.kj[i]]).forEach(j=>{const t=B[j];if(t&&t.color===p.color&&t.type!=='rook'&&mergeResultType(s,p,t))merge.add(j);});
    g.adj8[i].forEach(j=>{const t=B[j];if(t&&t.color===p.color&&t.type==='rook'&&mergeResultType(s,p,t))merge.add(j);});
  }else if(p.type==='paladin'){
    g.kj[i].forEach(j=>{const t=B[j];if(s.blocked[j]&&!t)return;if(!t)move.add(j);else if(isFoe(t,p.color))attack.add(j);});
  }else if(p.type==='bishop'){
    const hasMana=(p.mana||0)>0,r=rowOf(s,i),c=colOf(s,i),reach=BISHOP_REACH;
    for(const[dr,dc]of DIAG)for(let far=slideReach(s,p),k=1;k<=Math.max(reach,far);k++){
      const nr=r+dr*k,nc=c+dc*k;if(!g.inB(nr,nc))break;
      const j=nr*s.cols+nc;if(stopsShot(s,j))break;
      const t=B[j];
      if(s.blocked[j]||beyondSight(s,p,k,j))far=0;   // no step past the dark, though a shot may be
      if(!t){if(k<=far)move.add(j);else if(k>=reach)break;}   // it moves 2, though it reaches 3
      else{if(k>reach)break;if(isFoe(t,p.color))attack.add(j);else if(hasMana&&t.color===p.color&&t.hp<t.maxHp)heal.add(j);break;}
    }
    g.adj8[i].forEach(j=>{const t=B[j];if(t&&t.color===p.color&&mergeResultType(s,p,t))merge.add(j);});
  }else if(p.type==='rook'){
    slide(s,i,CARD,slideReach(s,p),move);
    g.adj8[i].forEach(j=>{const t=B[j];if(t&&t.color===p.color&&mergeResultType(s,p,t))merge.add(j);});
    lineRange(s,i,CARD,3).forEach(j=>{if(isFoe(B[j],p.color))attack.add(j);});
  }else if(p.type==='guardian'){
    slide(s,i,CARD,2,move);
    guardianRange(s,i).forEach(j=>{if(isFoe(B[j],p.color))attack.add(j);});
  }else if(p.type==='siege'){
    // it never steps anywhere of its own accord: a move of its own is ordered a turn ahead (legalActions)
    siegeLine(s,i).forEach(j=>{if(isFoe(B[j],p.color))attack.add(j);});
  }else if(p.type==='mage'){
    slide(s,i,DIAG,2,move);
    mageRange(s,i).forEach(j=>{if(isFoe(B[j],p.color))attack.add(j);});
  }else if(p.type==='queen'){
    slide(s,i,ALL8,slideReach(s,p),move);
    g.qr[i].forEach(j=>{if(isFoe(B[j],p.color))attack.add(j);});
  }else if(p.type==='king'){
    g.adj8[i].forEach(j=>{const t=B[j];if(!t&&!s.blocked[j])move.add(j);else if(isFoe(t,p.color))attack.add(j);});
    castleMoves(s,i).forEach(j=>move.add(j));
  }
  if(s.level&&s.level.noMerge)for(const j of heal)merge.delete(j);   // where nothing merges, a wounded knight is there to heal
  for(const j of [...move])if(s.blocked[j])move.delete(j);
  // fog of war, except the Mage's own fire trajectory, which its own flame lights up as it burns down it
  if(sightLimited(s,p.color)){
    if(p.type!=='mage')for(const j of [...attack])if(!visible(s,j,p.color))attack.delete(j);
    for(const j of [...heal])if(!visible(s,j,p.color))heal.delete(j);
  }
  // rawAttack keeps a concealed square in: a delayed order arriving there still discovers whoever
  // stands on it (runOrders), while attack itself stays filtered for everything else
  if(p.landed||p.marched){move.clear();merge.clear();}   // it came in by order this turn: no second move (runOrders)
  for(const j of [...merge])if(s.board[j].landed)merge.delete(j);   // nor does anyone merge into it
  const rawAttack=new Set(attack);
  for(const j of [...attack])if(concealed(s,j,p.color)||inkHides(s,i,j))attack.delete(j);
  if(hasUpgrade(s,p.color,'doubleMove')&&marching(s,p.color)){merge.clear();attack.clear();heal.clear();}   // Double March: only a second move is left
  return{move,merge,attack,heal,rawAttack};
}

// What two adjacent pieces of one side become, or null if they don't combine at all (mergeResultType
// in js/actions.js, which this mirrors). Takes the pieces themselves, not bare type names: a fortified
// pawn is still type 'pawn', and it is the flag that tells a Rook (a helmet on one of the two) from a
// Knight (two plain pawns) apart. The top tier is paid for in Elixir at the moment of merging, and
// short of it the two don't combine.
function mergeResultType(s,pa,pb){
  if(pa.hero||pb.hero)return null;                           // Pip stays Pip
  const A=pa.type,B=pb.type,fa=!!pa.fortified,fb=!!pb.fortified;
  let t=null;
  if(A==='pawn'&&B==='pawn')t=(!fa&&!fb)?'knight':'rook';   // two helmets make a Rook too, a dearer one
  else if(fa||fb)t=null;                                     // a fortified pawn merges with nothing but a pawn
  else if((A==='pawn'&&B==='knight')||(A==='knight'&&B==='pawn'))t='bishop';
  else if(A==='knight'&&B==='knight')t='paladin';
  else if((A==='knight'&&B==='bishop')||(A==='bishop'&&B==='knight'))t='queen';
  else if(A==='rook'&&B==='rook')t='siege';
  else if((A==='rook'&&B==='knight')||(A==='knight'&&B==='rook'))t='guardian';
  else if((A==='bishop'&&B==='rook')||(A==='rook'&&B==='bishop'))t='mage';
  return t&&s.elixir[pa.color]>=elixirCost(t)?t:null;
}
const ELIXIR_COST={paladin:3,mage:2,guardian:1,siege:1};   // elixirCost in js/state.js
const ELIXIR_RATE=.5;   // what a held spring pays a turn, while it still has some Elixir of its own left (js/state.js)
// a spring is a well, not a tap: it holds SPRING_CAP Elixir of its own (full at the start of the game), pays it out
// ELIXIR_RATE at a time to whoever holds it, and whenever it's below its cap it gains 1 back every SPRING_REFILL
// turns — held or not (creditSprings, js/state.js's creditResources)
const SPRING_CAP=3, SPRING_REFILL=5;
function elixirCost(type){return ELIXIR_COST[type]||0;}
// every spring on the board, fresh: full, with a full cooldown queued up (irrelevant until it first
// dips below cap)
function freshSprings(tiles){
  const out={};
  for(let i=0;i<tiles.length;i++)if(tiles[i]==='spring')out[i]={stock:SPRING_CAP,cooldown:SPRING_REFILL};
  return out;
}
function cloneSprings(springs){
  const out={};
  for(const i in springs)out[i]={stock:springs[i].stock,cooldown:springs[i].cooldown};
  return out;
}
// the tiles pay for the turn just ended (finishTurn): a mine-turn for each mine held, and for each spring
// held, ELIXIR_RATE out of what it still has. A spring below its cap counts its own cooldown down by 1
// every time this runs — once a real half-turn, from either side, held or not — and gains 1 back when it
// reaches zero; being drawn from resets that cooldown too, so it only regenerates once left alone for a
// full SPRING_REFILL turns. This is a plain per-turn countdown rather than a shared timestamp on purpose:
// in real PvP each browser only ever tracks its own side's turn count locally (see turnsOf in
// js/state.js), so a clock the two clients could disagree about would let the same spring drift out of
// sync between them.
function creditSprings(s,color){
  for(const i in s.springs){
    const sp=s.springs[i];
    if(sp.stock<SPRING_CAP){
      sp.cooldown--;
      if(sp.cooldown<=0){sp.stock=Math.min(SPRING_CAP,sp.stock+1);sp.cooldown=SPRING_REFILL;}
    }
  }
  const paid=[];
  for(const i of heldTiles(s,color,'spring')){
    const sp=s.springs[i];
    if(!sp||sp.stock<=0)continue;
    const amt=Math.min(ELIXIR_RATE,sp.stock);
    s.elixir[color]+=amt;sp.stock-=amt;sp.cooldown=SPRING_REFILL;
    if(sp.stock<0)sp.stock=0;
    paid.push(i);
  }
  return paid;
}
const FORTIFIED_MEND=5;   // a fortified pawn mends 1 HP five turns after its last hit (state.js)
// delayed orders (MAX_DELAY, ORDER_COST in js/state.js): one a turn, for giving one takes the
// whole of the turn's order budget (the user, 2026-12-27; a pawn's took half of it before)
const MAX_DELAY=1, ORDER_BUDGET=1, ORDER_COST={pawn:1};
// a bishop takes the helmet off an enemy fortified pawn for this much of its mana ('strip'; STRIP_MANA in
// js/constants.js)
const STRIP_MANA=1;
const ORDER_TYPES=new Set(['pawn','siege']);   // who takes orders at all: a pawn, and the Siege, whose order is its only way to move (js/state.js)
const ORDER_MIN=ORDER_COST.pawn;   // the cheapest order there is: below this the turn has nothing left to give
function orderCost(type){return ORDER_COST[type]||1;}

// ── RULES: UPGRADES (newGame's `upgrades` option; js/utils/upgrades.js in the browser) ──
// Six upgrades a side researches once, from its King, each for the whole side and for the rest of the game
// (the user, 2026-12-06). Starting one takes the turn, as a spawn does (so never on top of a pawn's order);
// one at a time; it counts down at the head of the side's own turns, as an order does, and is ready when it
// reaches nought. The King keeps spawning while it runs.
//   attack        one type of piece the side picks (ATTACK_PIECES) deals 1 more to what it aims at: in the volley, by
//                 a lock, by an order's strike. What its shot also catches (splash, fire line, flight path) takes 1 as ever
//   health        one type the side picks (HEALTH_PIECES) has 1 more HP: those on the board, wounded or not, gain
//                 it as the research comes due, and every one made later has it (maxHpOf)
//                 (these two replaced Lance and Long Diagonal, 2026-12-28, at the user's word; a bishop has reached
//                 3 along its diagonals without any upgrade since then: BISHOP_REACH)
//   masonry       the King may also recruit a Knight or a Rook straight onto a free square beside him, for
//                 RECRUIT_COST Gold (its parts and 1 more); the new piece holds its fire that turn, as a merge's does
//   deepMine      every gold mine the side holds pays double (mineRate): a third of a Gold a turn, not a sixth
//                 (it took Swift Strip's place, 2026-12-28: a bishop strips two helmets a turn instead of one. That
//                 is no upgrade any more, only a skill in the campaign's tree, which sets upgrades.swiftStrip itself)
//   longStride    the side's rooks, bishops and queens move any distance along their lines, as in chess, as far as
//                 the side can see (slideReach, beyondSight); what they hit is unchanged (the user, 2026-12-28)
//   farSight      every piece of the side sees 1 square farther (sightOf, visible); what it hits is unchanged (the
//                 user, 2026-12-29)
//   doubleMove    after a plain move the turn goes on: one more plain move, by another piece, or a skip (marching;
//                 the user, 2026-12-29). Both hold their fire. Not in real-time games (`realTime` in a snapshot)
const ATTACK_PIECES=['knight','bishop','rook','queen','guardian','mage'];   // no pawn, nor the Siege (2 already) or the Paladin (kills)
const HEALTH_PIECES=['knight','bishop','rook','queen','siege','guardian','paladin','mage'];
const UPGRADES={
  attack:{gold:3,elixir:0,turns:4,pieces:ATTACK_PIECES},
  health:{gold:2,elixir:0,turns:4,pieces:HEALTH_PIECES},
  masonry:{gold:2,elixir:0,turns:5},      // 2 Gold + 1 Elixir until 2026-12-08: dropped, it came too late
  deepMine:{gold:2,elixir:0,turns:4},
  longStride:{gold:2,elixir:0,turns:4},
  farSight:{gold:2,elixir:0,turns:4},
  doubleMove:{gold:4,elixir:0,turns:5},
  // Attack and Health once more, dearer, once the first is ready (`after`), for a second kind of piece: still +1,
  // never twice on the same one (the user, 2026-12-28)
  attack2:{gold:4,elixir:0,turns:4,pieces:ATTACK_PIECES,after:'attack'},
  health2:{gold:3,elixir:0,turns:4,pieces:HEALTH_PIECES,after:'health'},
};
const UPGRADE_IDS=Object.keys(UPGRADES);
const RECRUIT_COST={knight:3,rook:4};
function copyResearch(r){return !r?null:r.piece?{id:r.id,turns:r.turns,piece:r.piece}:{id:r.id,turns:r.turns};}
// what a held gold mine pays a turn, in sixths of a Gold: 2 with Deep Mine
function mineRate(s,color){return hasUpgrade(s,color,'deepMine')?2:1;}
function hasUpgrade(s,color,id){return !!(s.upgrades&&s.upgrades[color]&&s.upgrades[color][id]);}
// is this type one of the (up to two) that the side's Attack or Health names
function upgradeFor(s,color,id,type){const u=s&&s.upgrades&&s.upgrades[color];return !!u&&(u[id]===type||u[id+'2']===type||(!!u[id+'s']&&u[id+'s'].includes(type)));}
// the health a piece of this side is made with: 1 more for a type its Health upgrade names
function maxHpOf(s,type,color){return STATS[type].maxHp+(upgradeFor(s,color,'health',type)?1:0);}
// the damage one hit (the volley, or an order's strike) does: a Siege 2, a Paladin all of it, the type the
// side's Attack upgrade names 2, anything else 1
function hitDamage(s,ap,t,color){
  if(!ap)return 1;
  if(ap.type==='siege')return 2;
  if(ap.type==='paladin')return t.boss?Boss.PALADIN_HIT:t.hp;   // no lance fells a monster at a blow
  if(ap.hero&&ap.hero.sword)return 2;
  return upgradeFor(s,color,'attack',ap.type)?2:1;
}
// research that comes due at the head of `own`'s turn (upkeep)
function tickResearch(s,own,events){
  if(!s.research)return;
  for(const c of own?[own]:['w','b']){
    const r=s.research[c];
    if(!r||--r.turns>0)continue;
    s.upgrades[c][r.id]=r.piece||true;s.research[c]=null;
    if(r.id==='health'||r.id==='health2')for(const p of s.board)if(p&&p.color===c&&p.type===r.piece){p.maxHp++;p.hp++;}
    if(events)events.push(r.piece?{type:'upgrade',color:c,upgrade:r.id,piece:r.piece}:{type:'upgrade',color:c,upgrade:r.id});
  }
}

// ── RULES: LEGAL ACTIONS ─────────────────────────────────────────────────────
// Actions ({type, from, to}) mirror what the player can do by drag, tap or click:
//   move      piece to an empty tile
//   merge     piece onto a friendly piece (a knight's L-jump merge doesn't end the turn)
//   target    lock a piece onto an enemy; it fires at that enemy first while in range
//             (by default only enemies already in range; {anyTarget:true} allows any enemy,
//             as dropping a piece on a distant enemy does)
//   heal      bishop heals a wounded ally on its diagonal now
//   healLock  bishop dropped on a wounded adjacent knight, choosing "Heal": locks the knight
//             as its heal target, and the heal fires with the end-of-turn attacks
//   spawn     king places a pawn on an adjacent empty tile
//   fortify   a pawn becomes a fortified pawn, 3 HP, for 1 Gold (from === to)
//   scry      a bishop with both its mana lights a 3x3 it cannot see
//   unsiege   siege tower splits back into rooks (from === to)
//   stance    a hero with `stance` (a skill until 2026-12-29, as was `swap`; old replays have them) strikes straight instead of diagonally, or back; it costs nothing (from === to)
//   blink     a hero with Blink is on another square at once, one his side sees
//   whirl     a hero with the Whirlwind strikes every enemy within 2 squares (from === to)
//   skip      pass the turn
// Not modelled yet: group moves, free right-click targeting, animals.
function legalActions(s,opts){
  opts=opts||{};
  if(s.over)return[];
  const color=s.turn,B=s.board,g=geo(s),out=[];
  const noMerge=!!(s.level&&s.level.noMerge);
  const blindTo=!!(s.aiSight&&s.aiSight[color]);   // an AI's side names only what it can see (aiSight)
  const goldAllowed=!s.level||s.level.allowSpawn!==false;   // a level with no spawning has no Gold
  const mine=[];
  for(let i=0;i<B.length;i++){
    const p=B[i];if(!p||p.color!==color)continue;
    mine.push(i);
    if(p.type==='siege')out.push({type:'unsiege',from:i,to:i});
    const d=getDests(s,i);
    d.move.forEach(j=>out.push({type:'move',from:i,to:j}));
    if(!noMerge)d.merge.forEach(j=>{
      out.push({type:'merge',from:i,to:j});
      if(p.type==='bishop'&&(p.mana||0)>0&&B[j].hp<B[j].maxHp)out.push({type:'healLock',from:i,to:j});
    });
    d.heal.forEach(j=>{if(!d.merge.has(j))out.push({type:'heal',from:i,to:j});});
    // any plain pawn can be fortified for 1 Gold
    // (not one whose helmet a bishop has stripped: that one stays bare for good)
    if(p.type==='pawn'&&!p.hero&&!p.fortified&&!p.stripped&&goldAllowed&&spawnRemaining(s,color)>=1)out.push({type:'fortify',from:i,to:i});
    // a hero's Powers (js/utils/hero-rules.js)
    if(p.hero&&p.hero.stance&&!p.hero.captain)out.push({type:'stance',from:i,to:i});
    if(p.hero&&!Hero.whirlWait(p,clock(s,color)))out.push({type:'whirl',from:i,to:i});
    if(p.hero&&!p.landed&&!Hero.blinkWait(p,clock(s,color)))
      Hero.blinkTo(bossView(s),i,j=>s.tiles[j]==='undergrowth',j=>!s.fog||visible(s,j,color)).forEach(j=>out.push({type:'blink',from:i,to:j}));
    // a bishop with both its mana can light any 3x3 on the board, seen or not
    if(p.type==='bishop'&&(p.mana||0)>=2)
      for(let j=0;j<B.length;j++)out.push({type:'scry',from:i,to:j});
    // a Mage with a full charge can summon a meteor on any 2x2 within 3 squares of it, named by the
    // 2x2's top-left square (meteorReach)
    // — an AI's side, only on a 2x2 it can see all of
    if(p.type==='mage'&&(p.mana||0)>=METEOR_MANA)
      for(let r=0;r<s.rows-1;r++)for(let c=0;c<s.cols-1;c++){
        const a=r*s.cols+c;
        if(meteorReach(s,i,a)&&(!blindTo||meteorBox(s,a).every(j=>visible(s,j,color))))out.push({type:'meteor',from:i,to:a});
      }
    if(opts.anyTarget){
      for(let j=0;j<B.length;j++)if(B[j]&&B[j].color!==color&&!concealed(s,j,color)&&(!blindTo||visible(s,j,color)))out.push({type:'target',from:i,to:j});
    }else d.attack.forEach(j=>out.push({type:'target',from:i,to:j}));
    bushAims(s,i).forEach(j=>out.push({type:'target',from:i,to:j}));   // (byHand sides only)
  }
  // An order reserves a square for the start of the side's next turn. It takes the whole turn
  // (applyAction). The square
  // may be one an enemy holds today: it may be gone by then, and if it is not the move becomes a strike
  // (runOrders).
  // The reach is worked out with the enemy taken off the board, as orderTargets does in js/actions.js.
  if(s.orderLeft[color]>=ORDER_MIN){
    const all=[];
    for(let k=0;k<B.length;k++)if(B[k])all.push([k,B[k]]);
    for(const i of mine){
      const q=B[i];
      if(!ORDER_TYPES.has(q.type))continue;
      if(s.orderLeft[color]<orderCost(q.type))continue;
      for(const[k]of all)if(k!==i)B[k]=null;          // the square is reserved, not fought over
      // a siege tower moves only this way, one square and a turn later, and cannot fire the turn it moves
      // (one that came in by order this turn may be ordered on: that is next turn's move)
      const landed=q.landed;delete q.landed;
      const dests=q.type==='siege'?g.adj8[i].filter(j=>!s.blocked[j]):[...getDests(s,i).move];
      if(landed)q.landed=true;
      for(const[k,p2]of all)B[k]=p2;                  // and everyone goes back where they were
      dests.forEach(j=>{for(let k=1;k<=MAX_DELAY;k++)out.push({type:'order',from:i,to:j,turns:k});});
    }
  }
  const king=B.findIndex(p=>p&&p.color===color&&p.type==='king');
  if(king>=0&&goldAllowed&&spawnRemaining(s,color)>=1)
    g.adj8[king].forEach(j=>{if(!B[j]&&!s.blocked[j])out.push({type:'spawn',from:king,to:j});});
  // the upgrades (UPGRADES), where the game allows them: research, one at a time, and with Masonry a Knight or
  // a Rook recruited beside the King
  if(king>=0&&goldAllowed&&s.upgradesOn&&s.upgradesOn[color]){
    const gold=spawnRemaining(s,color),only=s.level&&(color==='w'?s.level.upgrades:s.level.enemyUpgrades);
    if(!s.research[color])for(const id of UPGRADE_IDS){
      const u=UPGRADES[id];
      if(Array.isArray(only)&&!only.includes(u.after||id))continue;   // a level's own list
      const first=u.after&&s.upgrades[color][u.after];if(u.after&&!first)continue;
      if(id==='doubleMove'&&s.realTime)continue;
      if(s.upgrades[color][id]||gold<u.gold||s.elixir[color]<u.elixir)continue;
      if(u.pieces){for(const piece of u.pieces)if(piece!==first)out.push({type:'research',from:king,to:king,upgrade:id,piece});}
      else out.push({type:'research',from:king,to:king,upgrade:id});
    }
  }
  // (Masonry can come from the campaign's skill tree too, where White researches nothing)
  if(king>=0&&goldAllowed&&hasUpgrade(s,color,'masonry'))for(const piece of ['knight','rook'])if(spawnRemaining(s,color)>=RECRUIT_COST[piece])
    g.adj8[king].forEach(j=>{if(!B[j]&&!s.blocked[j])out.push({type:'recruit',from:king,to:j,piece});});
  out.push({type:'skip'});
  // Were part of a turn left after a pawn's order (ORDER_COST: today none is), it would be another pawn's order —
  // a pawn with no order out yet — or nothing. No spawn, move, helmet, merge or anything else on top of an order: those take a
  // whole turn of their own (the user, 2026-10-04; ordersOnly in js/state.js)
  if(marching(s,color))return out.filter(a=>a.type==='move'||a.type==='skip');   // Double March: a second move, or nothing
  if(s.orderLeft[color]<ORDER_BUDGET)return out.filter(a=>a.type==='skip'||(a.type==='order'&&B[a.from].type==='pawn'&&!B[a.from].order));
  return out;
}

// ── RULES: AUTO-ATTACKS (computeActions / applyActions in combat.js) ─────────
function computeActions(s,color,only){   // only: just these pieces' shots (landingShots)
  const g=geo(s),B=s.board,targets=s.targets[color],fog=sightLimited(s,color);
  const acts=[],targeted=new Set();
  for(let i=0;i<B.length;i++){
    const p=B[i];if(!p||p.color!==color||(only&&!only(p)))continue;
    // aimed at a bush by hand: that is its shot, whoever is in there or nobody
    if(targets[i]!==undefined&&bushAims(s,i).includes(targets[i])){
      targeted.add(targets[i]);
      acts.push({attacker:i,target:targets[i],action:'attack'});
      continue;
    }
    if(p.type==='bishop'){
      const bRange=bishopRange(s,i),tgt=targets[i];
      let healI=-1;
      // a bishop heals only a locked, wounded ally in range; any other lock is dropped
      if(tgt!==undefined&&B[tgt]&&B[tgt].color===color&&B[tgt].hp<B[tgt].maxHp&&bRange.includes(tgt))healI=tgt;
      else if(tgt!==undefined)delete targets[i];
      if(healI>=0&&(p.mana||0)>0)acts.push({attacker:i,target:healI,action:'heal'});
      else{
        let foes=bRange.filter(j=>isFoe(B[j],color));
        if(fog)foes=foes.filter(j=>visible(s,j,color));
        foes=foes.filter(j=>!concealed(s,j,color)&&!inkHides(s,i,j));
        if(foes.length){
          foes.sort((a,b)=>{const pa=B[a],pb=B[b];if(pa.type==='king')return -1;if(pb.type==='king')return 1;return pa.hp-pb.hp;});
          acts.push({attacker:i,target:foes[0],action:'attack'});
        }
      }
    }else{
      const range=fireRange(s,i);
      let foes=range.filter(j=>isFoe(B[j],color));
      // fog of war, except the Mage's own fire trajectory, which its own flame lights up
      if(fog&&p.type!=='mage')foes=foes.filter(j=>visible(s,j,color));
      foes=foes.filter(j=>!concealed(s,j,color)&&!inkHides(s,i,j));
      const lock=targets[i];
      // (a lock on a target its AI can no longer see, its spotter gone, stops firing — aiSight only, so the
      // browser game's people-side rules stay as they are)
      const locked=lock!==undefined&&isFoe(B[lock],color)&&range.includes(lock)&&!concealed(s,lock,color)&&!inkHides(s,i,lock)
        &&(!(s.aiSight&&s.aiSight[color])||p.type==='mage'||visible(s,lock,color));
      // the Paladin's lance always kills, so it fires only on a target the player locked themselves,
      // never one it picked on its own the way every other piece does (js/combat.js's computeActions)
      if(p.type==='paladin'&&!locked)continue;
      if(!foes.length)continue;
      let t;
      if(locked)t=lock;
      else t=[...foes].sort((a,b)=>{const pa=B[a],pb=B[b];if(pa.type==='king')return -1;if(pb.type==='king')return 1;
        if(!targeted.has(a)&&targeted.has(b))return -1;if(targeted.has(a)&&!targeted.has(b))return 1;return pa.hp-pb.hp;})[0];
      targeted.add(t);
      acts.push({attacker:i,target:t,action:'attack'});
    }
  }
  return acts;
}

// The Siege's shell bursts where it lands: the square it hit takes its 2, and every piece on the eight
// squares around that one takes 1 as well — friend, foe or neither alike, the whole 3x3 caught. (The
// tower never fires at a square beside it, so it is never inside its own burst.) (siegeSplash in js/combat.js mirrors it;
// applyAttacks and runOrders call it.)
function siegeSplash(s,attacker,target,color,events){
  const B=s.board;
  for(const j of geo(s).adj8[target]){
    if(s.over)continue;
    const q=B[j];if(!q)continue;
    q.hp-=1;standUp(q,1);
    if(q.fortified)q.lastHitTurn=clock(s,color);
    q.exposedAt=j;
    if(color==='w'&&q.color==='b'&&q.hp>0)s.hitBy.push({target:j,attacker});
    const qkilled=q.hp<=0;
    if(events)events.push({type:'attack',from:attacker,to:j,damage:1,hp:q.hp,killed:qkilled,splash:true});
    if(qkilled){
      B[j]=null;
      if(s.level){const r=campaignResult(s,true);if(r){s.over=true;s.winner=r==='win'?'w':'b';}}
      else if(q.type==='king'){s.over=true;s.winner=q.color==='w'?'b':'w';}   // its own side's king too
    }
  }
}

// a hero's Powers (js/utils/hero-moves.js mirrors these three): one more hit of his blow, on the enemy at j
function heroHit(s,j,attacker,color,events,dmg=1){
  const B=s.board,q=B[j];
  q.hp-=dmg;standUp(q,dmg);
  if(q.fortified)q.lastHitTurn=clock(s,color);
  q.exposedAt=j;
  if(color==='w'&&q.hp>0)s.hitBy.push({target:j,attacker});
  const killed=q.hp<=0;
  if(events)events.push({type:'attack',from:attacker,to:j,damage:dmg,hp:q.hp,killed,power:true});
  if(killed){
    B[j]=null;
    if(s.level){const r=campaignResult(s,true);if(r){s.over=true;s.winner=r==='win'?'w':'b';}}
    else if(q.type==='king'){s.over=true;s.winner=color;}
  }
}
// Piercing Thrust and Wide Swing: the enemies a blow lands on besides its target
function heroBlow(s,attacker,target,color,events){
  for(const j of Hero.also(bossView(s),attacker,target))if(!s.over&&isFoe(s.board[j],color))heroHit(s,j,attacker,color,events);
}
// Smash, once every other shot has landed: `blows` are {attacker, target, t (who was hit)}
function heroShoves(s,blows,color,events){
  const B=s.board;
  for(const{attacker,target,t}of blows){
    if(s.over||B[target]!==t||!B[attacker])continue;   // it fell
    const sh=Hero.shove(bossView(s),attacker,target);
    if(!sh)continue;
    if(sh.to>=0){
      delete s.targets[t.color][target];
      B[target]=null;B[sh.to]=t;
      if(t.type==='pawn')t.firstMove=false;
      delete t.unmoved;
      s.hitBy.forEach(h=>{if(h.target===target)h.target=sh.to;});
      if(events)events.push({type:'shove',from:target,to:sh.to});
    }else if(B[attacker].hero.crash){
      heroHit(s,target,attacker,color,events);
      if(!s.over&&sh.into>=0&&isFoe(B[sh.into],color))heroHit(s,sh.into,attacker,color,events);
    }
  }
}

function applyAttacks(s,acts,color,events){
  const B=s.board,blows=[];
  for(const{attacker,target,action}of acts){
    if(s.over)return;
    const t=B[target];
    if(action==='heal'){
      if(!t||t.color!==color)continue;
      t.hp=Math.min(t.maxHp,t.hp+2);
      const bp=B[attacker];
      if(bp&&bp.type==='bishop'){bp.mana=Math.max(0,(bp.mana||0)-1);bp.lastHealTurn=clock(s,color);}
      if(events)events.push({type:'heal',from:attacker,to:target,hp:t.hp});
      continue;
    }
    if(!isFoe(t,color))continue;
    const ap=B[attacker],dmg=hitDamage(s,ap,t,color);
    t.hp-=dmg;standUp(t,dmg);   // the Scarecrow never falls
    if(t.fortified)t.lastHitTurn=clock(s,color);   // its armour mends from here (upkeep)
    // fighting from or into undergrowth reveals a piece for as long as it stays on that square (inCover)
    if(ap)ap.exposedAt=attacker;
    t.exposedAt=target;
    if(color==='w'&&t.hp>0)s.hitBy.push({target,attacker});
    const killed=t.hp<=0;
    if(events)events.push({type:'attack',from:attacker,to:target,damage:dmg,hp:t.hp,killed});
    if(killed){
      B[target]=null;
      if(ap&&ap.type==='paladin'){B[attacker]=null;B[target]=ap;}   // it leaps onto the square it cleared
      if(s.level){const r=campaignResult(s,true);if(r){s.over=true;s.winner=r==='win'?'w':'b';}}
      else if(t.type==='king'){s.over=true;s.winner=color;}
    }
    // the Mage's fire burns down the whole line it was aimed into — every other enemy on that same
    // trajectory takes 1 too; a friend on it is left untouched. The line stays lit a turn afterward,
    // cosmetic only (js/combat.js's applyActions, which this mirrors, does the same unconditionally)
    if(ap&&ap.type==='mage'){
      const line=sangLineFor(s,attacker,target);
      if(!s.flares)s.flares=[];
      s.flares.push({tiles:line||[target],turns:1,color});
      if(!s.over&&line)for(const j of line){
        if(j===target||s.over)continue;
        const q=B[j];if(!isFoe(q,color))continue;
        q.hp-=1;standUp(q,1);
        if(q.fortified)q.lastHitTurn=clock(s,color);
        q.exposedAt=j;
        if(color==='w'&&q.hp>0)s.hitBy.push({target:j,attacker});
        const qkilled=q.hp<=0;
        if(events)events.push({type:'attack',from:attacker,to:j,damage:1,hp:q.hp,killed:qkilled,line:true});
        if(qkilled){
          B[j]=null;
          if(s.level){const r=campaignResult(s,true);if(r){s.over=true;s.winner=r==='win'?'w':'b';}}
          else if(q.type==='king'){s.over=true;s.winner=color;}
        }
      }
    }
    // the Guardian's shot flies on past the target, along the same straight line, damaging every other
    // enemy in its path — never a piece of its own, which the shot simply passes over
    if(ap&&ap.type==='guardian'&&!s.over){
      const path=cardinalPath(s,attacker,target);
      if(path)for(const j of path){
        if(j===target||s.over)continue;
        const q=B[j];if(!isFoe(q,color))continue;
        q.hp-=1;standUp(q,1);
        if(q.fortified)q.lastHitTurn=clock(s,color);
        q.exposedAt=j;
        if(color==='w'&&q.hp>0)s.hitBy.push({target:j,attacker});
        const qkilled=q.hp<=0;
        if(events)events.push({type:'attack',from:attacker,to:j,damage:1,hp:q.hp,killed:qkilled,path:true});
        if(qkilled){
          B[j]=null;
          if(s.level){const r=campaignResult(s,true);if(r){s.over=true;s.winner=r==='win'?'w':'b';}}
          else if(q.type==='king'){s.over=true;s.winner=color;}
        }
      }
    }
    // the Siege's shell bursts over the 3x3 around the square it hit (siegeSplash)
    if(ap&&ap.type==='siege'&&!s.over)siegeSplash(s,attacker,target,color,events);
    if(ap&&ap.hero){if(!s.over)heroBlow(s,attacker,target,color,events);if(ap.hero.smash)blows.push({attacker,target,t});}
  }
  heroShoves(s,blows,color,events);
}

// checkCampaignWin in campaign.js, from White's side: 'win', 'lose' or null. The objectives are
// destroy_all, destroy_king, destroy_hero, slay (the monster), reach, survive and hold, plus protect (a piece you must not lose).
// midTurn: asked by a kill, mid-fight (applyAttacks, siegeSplash, runOrders, runMeteors). An objective
// met or lost still ends the level at once, but the deadline waits until the fighting is done, so the
// last turn's volley fires in full; finishTurn judges it after the volley and the upkeep that follows.
function campaignResult(s,midTurn){
  const lv=s.level,B=s.board;
  const mine=p=>p&&p.color==='w';
  if(lv.protect&&!B.some(p=>mine(p)&&p.type===lv.protect))return'lose';
  const onGoal=t=>(lv.squares||[]).some(([r,c])=>{const p=B[r*s.cols+c];return mine(p)&&(!t||p.type===t);});
  const beaten=()=>(lv.black||[]).length+(s.entered||0)-B.filter(p=>p&&p.color==='b').length;
  if(lv.winType==='reach'&&onGoal(lv.reachType))return'win';
  if(lv.winType==='steal'){   // Pip on a goal square with the Gold (js/utils/guard-rules.js)
    if(!B.some(p=>mine(p)&&p.hero))return'lose';
    if((lv.squares||[]).some(([r,c])=>{const p=B[r*s.cols+c];return mine(p)&&p.loot;}))return'win';
  }
  if((lv.winType==='survive'||lv.winType==='hold')&&s.turnCount.w>=(lv.surviveTurns||lv.turnLimit)){
    if(lv.winType==='survive')return'win';
    if(onGoal(null)&&beaten()>=(lv.defeat||0))return'win';   // `defeat`: and so many of them beaten too (Brutal)
  }
  // whoever started the level with a King loses it by losing him
  if(lv.winType==='destroy_king'||(lv.black||[]).some(p=>p.type==='king')){
    if(lv.finale?Finale.kingBeaten(lv,s.wave,B):!B.some(p=>p&&p.color==='b'&&p.type==='king'))return'win';
  }
  if(lv.winType==='destroy_hero'&&!B.some(p=>p&&p.color==='b'&&p.hero))return'win';
  if((lv.white||[]).some(p=>p.type==='king')&&!B.some(p=>p&&p.color==='w'&&p.type==='king'))return'lose';
  if(lv.winType==='destroy_all'&&!B.some(p=>p&&p.color==='b'))return'win';
  if(lv.winType==='slay'&&!B.some(p=>p&&p.boss))return'win';
  // so many of them beaten: all that started or came in since (reinforce), less those still standing
  if(lv.winType==='defeat'&&beaten()>=lv.defeat)return'win';
  if(!B.some(p=>p&&p.color==='w'))return'lose';
  // the level's turn limit is a deadline, not just a par time (checkCampaignWin in campaign.js)
  if(!midTurn&&lv.turnLimit&&s.turnCount.w>=lv.turnLimit)return'lose';
  return null;
}

// ── RULES: TAKING A TURN ──────────────────────────────────────────────────────
// Double March (UPGRADES.doubleMove; js/utils/double-march.js): `marched` marks the first piece until the turn ends
function marching(s,color){return s.board.some(p=>p&&p.color===color&&p.marched);}
// whether the turn goes on after the move that ended on i: only if another piece has a move to make
function marchesOn(s,color,i){
  if(!hasUpgrade(s,color,'doubleMove')||marching(s,color))return false;
  return s.board.some((p,k)=>p&&p.color===color&&k!==i&&getDests(s,k).move.size>0);
}
function isLegal(s,a){
  if(!a||typeof a!=='object')return false;
  return legalActions(s,{anyTarget:true}).some(b=>b.type===a.type&&b.from===a.from&&b.to===a.to&&b.upgrade===a.upgrade&&b.piece===a.piece);
}

// applies one action for the side to move (executeDrop / handleClick / unsiegePiece / doSkip
// in actions.js); returns true when the turn continues (a knight's L-jump merge)
function applyAction(s,a,events){
  const B=s.board,color=s.turn,tg=s.targets[color],p=a.from!==undefined?B[a.from]:null;
  switch(a.type){
    case'move':{
      const rook=castleRook(s,a.from,a.to);
      delete tg[a.from];
      if(p.type==='pawn')p.firstMove=false;
      B[a.from]=null;B[a.to]=p;s.moved=a.to;delete p.unmoved;
      if(rook>=0)castleRookTo(s,rook,a.from,a.to);
      events.push({type:'move',from:a.from,to:a.to,piece:p.type});
      if(marchesOn(s,color,a.to)){p.marched=p.rolled=true;s.moved=-1;return true;}   // rolled: it holds its fire
      return false;
    }
    case'merge':{
      const t=B[a.to];
      let np;
      if(p.type==='bishop'&&(t.type==='knight'||t.type==='rook')){
        // the bishop-onto-knight (or rook) popup's Merge keeps both pieces' target locks
        np=makePiece(t.type==='rook'?'mage':'queen',p.color,s);
      }else{
        delete tg[a.from];delete tg[a.to];
        np=makePiece(mergeResultType(s,p,t),p.color,s);
        if(np.type==='bishop')np.mana=1;
        if(np.type==='mage')np.mana=1;
        if(np.type==='siege')np.sieged=true;
      }
      s.elixir[color]-=elixirCost(np.type);   // the top tier's Elixir, paid now
      B[a.from]=null;B[a.to]=np;s.moved=a.to;   // the merge was the move: the new piece holds its fire
      events.push({type:'merge',from:a.from,to:a.to,piece:np.type});
      return p.type==='knight'&&geo(s).kj[a.from].includes(a.to);
    }
    case'healLock':
    case'target':
      tg[a.from]=a.to;
      events.push({type:a.type,from:a.from,to:a.to});
      return false;
    case'heal':{
      const t=B[a.to];
      t.hp=Math.min(t.maxHp,t.hp+2);
      p.mana=Math.max(0,(p.mana||0)-1);
      p.lastHealTurn=clock(s,color);
      delete tg[a.from];
      s.moved=a.from;
      events.push({type:'heal',from:a.from,to:a.to,hp:t.hp});
      return false;
    }
    case'order':
      p.order={to:a.to,turns:a.turns};
      s.orderLeft[color]-=orderCost(p.type);
      events.push({type:'order',from:a.from,to:a.to,turns:a.turns});
      // the budget is the turn, and an order takes all of it
      return s.orderLeft[color]>=ORDER_MIN;
    case'research':{
      const u=UPGRADES[a.upgrade];
      s.goldSpent[color]+=u.gold;s.elixir[color]-=u.elixir;
      s.research[color]=copyResearch({id:a.upgrade,turns:u.turns,piece:u.pieces?a.piece:null});
      events.push({type:'research',from:a.from,upgrade:a.upgrade,turns:u.turns,...(u.pieces?{piece:a.piece}:null)});
      return false;
    }
    case'recruit':{
      const np=makePiece(a.piece,color,s);np.newborn=true;
      B[a.to]=np;s.goldSpent[color]+=RECRUIT_COST[a.piece];
      s.moved=a.to;                        // it holds its fire this turn, as a merge's new piece does
      events.push({type:'recruit',from:a.from,to:a.to,piece:a.piece});
      return false;
    }
    case'fortify':
      p.fortified=true;p.hp=FORTIFIED_HP;p.maxHp=FORTIFIED_HP;
      s.goldSpent[color]++;
      s.moved=a.from;
      events.push({type:'fortify',at:a.from});
      return false;
    case'scry':{
      p.mana=Math.max(0,(p.mana||0)-2);
      p.lastHealTurn=clock(s,color);       // scrying resets the same refill clock a heal does
      s.scans.push({tiles:scryBox(s,a.to),turns:SCRY_TURNS,color});
      s.moved=a.from;                       // the bishop looked instead of shooting
      events.push({type:'scry',from:a.from,to:a.to});
      return false;
    }
    case'meteor':{
      const anchor=a.to;                    // the 2x2's top-left square (legalActions)
      p.mana=Math.max(0,(p.mana||0)-METEOR_MANA);
      p.lastHealTurn=clock(s,color);
      s.meteors.push({tiles:meteorBox(s,anchor),turns:METEOR_TURNS,color});
      s.moved=a.from;                       // the Mage spent the turn casting instead of shooting
      events.push({type:'meteor',from:a.from,to:anchor});
      return false;
    }
    case'stance':                           // it costs nothing: the turn goes on
      if(p.cross)delete p.cross;else p.cross=true;
      events.push({type:'stance',at:a.from});
      return true;
    case'blink':{
      const friend=B[a.to];                 // Trade Places: the friend there takes his square
      delete tg[a.from];delete tg[a.to];
      p.firstMove=false;delete p.order;p.blinked=clock(s,color);
      if(friend){if(friend.type==='pawn')friend.firstMove=false;delete friend.order;delete friend.unmoved;}
      B[a.from]=friend;B[a.to]=p;s.moved=a.to;
      events.push({type:'blink',from:a.from,to:a.to});
      return false;
    }
    case'whirl':{                           // castWhirl in js/utils/swarm.js
      let fell=0;
      p.firstMove=false;delete p.order;p.whirled=clock(s,color);s.moved=a.from;
      events.push({type:'whirl',at:a.from});
      for(const j of Hero.whirlOver(bossView(s),a.from)){
        if(s.over||!isFoe(B[j],color))continue;
        heroHit(s,j,a.from,color,events,Hero.WHIRL_HIT);
        if(!B[j])fell++;
      }
      p.hp=Math.min(p.maxHp,p.hp+fell);
      return false;
    }
    case'spawn':
      B[a.to]={type:'pawn',color,hp:STATS.pawn.hp,maxHp:STATS.pawn.maxHp,newborn:true,firstMove:true};
      s.spawns[color]++;
      events.push({type:'spawn',from:a.from,to:a.to});
      return false;
    case'unsiege':{
      const empties=geo(s).adj8[a.from].filter(j=>!B[j]&&!s.blocked[j]);
      const dest=empties.length?empties[0]:null;
      const maxHp=maxHpOf(s,'rook',p.color),hp=Math.max(1,Math.min(maxHp,p.hp));
      B[a.from]={type:'rook',color:p.color,hp,maxHp};
      // (unsiegePiece tests `if(dest)`, so a free tile at square 0 gets no second rook)
      if(dest)B[dest]={type:'rook',color:p.color,hp,maxHp};
      events.push({type:'unsiege',from:a.from,to:dest});
      return false;
    }
    case'skip':
      s.moved=-1;
      events.push({type:'skip'});
      return false;
  }
  throw new Error('unknown action type '+a.type);
}

// who keeps quiet in its own side's volley (heldFire in js/game.js), besides the piece that moved:
//  - a piece on its moving turn: its order has one turn left, so it goes off at the head of its side's next
//    turn, and the piece shoots from the square it lands on then, not from the one it's leaving now. The
//    earlier turns of a 2- or 3-turn order fire as usual. One piece, one shot a turn: before this a pawn
//    ordered a turn ahead fired from its old square and again from its new one (the user, 2026-10-02:
//    "only the moving turn ... 2-3 turns ahead should stay as normal")
//  - one marked `rolled` this turn: a Siege that rolled in on its order, or any piece whose order struck an
//    enemy instead of moving (runOrders) — that strike was its shot
function holdsFire(p){return !!(p&&(p.rolled||(p.order&&p.order.turns===1)));}

// end of a turn (endTurn / finishBlackTurn in game.js)
// the shots a side's turn ends with: not from the piece that moved, nor one holding its fire
function volley(s,color,justMoved){
  const acts=computeActions(s,color).filter(a=>a.attacker!==justMoved&&!holdsFire(s.board[a.attacker]));
  dropBushAims(s,color);
  if(!s.over)for(const p of s.board)if(p&&p.color===color){delete p.landed;delete p.marched;}   // its turn is over: next turn it may move again
  return acts;
}
// A piece that came in by order fires as it lands, before its side does anything (the user, 2026-12-29; until then at
// the end of that turn). That is its shot for the turn; with nobody in reach it may still fire at the end.
// (landingShots in js/utils/landing.js)
function landingShots(s,color,events){
  const acts=computeActions(s,color,p=>p.landed&&!p.rolled);
  for(const a of acts)s.board[a.attacker].rolled=true;
  applyAttacks(s,acts,color,events);
}
function finishTurn(s,color,events){
  const B=s.board;
  const justMoved=s.moved;
  s.moved=-1;
  s.turnCount[color]++;
  // the tiles pay for the turn they were held: a mine-turn for each mine, and for each spring, ELIXIR_RATE
  // out of its own reservoir (creditSprings)
  s.mineTurns[color]+=heldTiles(s,color,'mine').length*mineRate(s,color);
  creditSprings(s,color);
  if(!s.over)autoStrip(s,color,events);
  if(s.mode==='pvp'){
    // the side that acted fires, except the piece that moved or healed; then the other side starts
    applyAttacks(s,volley(s,color,justMoved),color,events);
    if(!s.over){s.turn=other(color);tickScans(s,s.turn);tickFlares(s,s.turn);runMeteors(s,s.turn,events);upkeep(s,s.turn,events);}
  }else if(color==='w'){
    // White fires (except the mover); then Black's turn begins. Black used to fire here too, reactively,
    // before it had even chosen its own move — so nothing was ever excluded from that pass, and whatever
    // Black went on to do (move, spawn, let an order land) got a free shot no White piece ever gets. Fixed
    // by giving Black the exact same one-shot-per-own-turn treatment as White, in the branch below,
    // instead of a second, earlier pass of its own.
    s.hitBy=[];
    applyAttacks(s,volley(s,'w',justMoved),'w',events);
    if(!s.over){s.turn='b';tickScans(s,'b');tickFlares(s,'b');runMeteors(s,'b',events);upkeep(s,'b',events);}
  }else if(!s.over){
    // Black fires (except the mover), mirroring White's own turn exactly — see the note above
    const bActs=volley(s,'b',justMoved);
    s.acted=bActs.map(a=>a.attacker);
    applyAttacks(s,bActs,'b',events);
    if(!s.over){s.turn='w';tickScans(s,'w');tickFlares(s,'w');runMeteors(s,'w',events);upkeep(s,'w',events);}
  }
  if(!s.over&&s.level){const r=campaignResult(s);if(r){s.over=true;s.winner=r==='win'?'w':'b';}}
  if(!s.over&&s.maxTurns&&s.turnCount.w+s.turnCount.b>=s.maxTurns){s.over=true;s.winner='draw';}
}

// start-of-turn upkeep (turnUpkeep): newborn marks clear, bishops regain mana every 3 turns
function upkeep(s,own,events){
  const B=s.board;
  for(let i=0;i<B.length;i++){const p=B[i];if(p&&p.newborn&&(!own||p.color===own))p.newborn=false;}
  // a piece fought its way out of hiding at one square; once it's no longer standing there, whatever
  // it revealed no longer applies (inCover)
  for(let i=0;i<B.length;i++){const p=B[i];if(p&&p.exposedAt!==undefined&&p.exposedAt!==i)delete p.exposedAt;}
  for(let i=0;i<B.length;i++){
    const p=B[i];
    if(p&&(p.type==='bishop'||p.type==='mage')&&(!own||p.color===own)&&(p.mana||0)<2){
      const t=clock(s,own||'w'),last=p.lastHealTurn||0;
      if(t-last>=3&&t>0){p.mana=Math.min(2,(p.mana||0)+1);p.lastHealTurn=t;}
    }
  }
  // a fortified pawn's armour mends 1 HP five turns after the last hit it took (turnUpkeep in game.js)
  for(let i=0;i<B.length;i++){
    const p=B[i];
    if(p&&p.fortified&&(!own||p.color===own)&&p.hp<p.maxHp){
      const t=clock(s,own||'w'),last=p.lastHitTurn||0;
      if(t-last>=FORTIFIED_MEND&&t>0){p.hp++;p.lastHitTurn=t;}
    }
  }
  // the orders that come due are carried out here, at the head of the turn, before that side moves
  for(let i=0;i<B.length;i++){const p=B[i];if(p&&(!own||p.color===own)){delete p.rolled;delete p.landed;}}
  tickResearch(s,own,events);   // research that comes due is ready before the side moves (UPGRADES)
  runOrders(s,own,events);
  for(const c of own?[own]:['w','b'])if(!s.over)landingShots(s,c,events);
  if(!own||own==='w')s.orderLeft.w=ORDER_BUDGET;
  if(!own||own==='b')s.orderLeft.b=ORDER_BUDGET;
}

// Delayed orders (runOrders in js/game.js, which this mirrors). An order counts down at the start of
// its side's turn and is carried out the moment it reaches nought, before that side moves: the piece
// goes to the square it reserved, strikes an enemy standing there instead, or the order lapses — a
// piece of its own on the square, or a square gone out of reach, cancels it.
function runOrders(s,own,events){
  const B=s.board;
  for(let i=0;i<B.length;i++){
    const p=B[i];
    if(!p||!p.order||(own&&p.color!==own))continue;
    if(--p.order.turns>0)continue;
    const to=p.order.to;delete p.order;
    const t=B[to],d=getDests(s,i);
    // rawAttack, unlike attack, still holds a square hidden in undergrowth: the order walks right up
    // to it regardless, discovering whoever it finds there
    if(t&&t.color!==p.color&&d.rawAttack.has(to)){
      const dmg=hitDamage(s,p,t,p.color);   // a Siege 2, the Attack upgrade's type 2, else 1
      t.hp-=dmg;standUp(t,dmg);
      if(t.fortified)t.lastHitTurn=clock(s,p.color);
      p.exposedAt=i;t.exposedAt=to;
      const killed=t.hp<=0;
      if(events)events.push({type:'attack',from:i,to,damage:dmg,hp:t.hp,killed});
      if(killed){
        B[to]=null;
        if(s.level){const r=campaignResult(s,true);if(r){s.over=true;s.winner=r==='win'?'w':'b';}}
        else if(t.type==='king'){s.over=true;s.winner=p.color;}
      }
      if(p.type==='siege'&&!s.over)siegeSplash(s,i,to,p.color,events);   // an ordered shell bursts too
      if(p.hero){if(!s.over)heroBlow(s,i,to,p.color,events);if(p.hero.smash)heroShoves(s,[{attacker:i,target:to,t}],p.color,events);}
      p.rolled=true;   // the strike was its attack on the new square: no second shot from the old one (holdsFire)
      if(p.type!=='siege')p.landed=true;   // the order was carried out: no move of its own this turn (the user, 2026-12-29)
    }else if(!t&&(d.move.has(to)||(p.type==='siege'&&geo(s).adj8[i].includes(to)&&!s.blocked[to]))){
      delete s.targets[p.color][i];
      if(p.type==='pawn')p.firstMove=false;
      B[to]=p;B[i]=null;
      // it fires from here at once (landingShots), having held its fire on its old square the turn before, its moving
      // turn (holdsFire), and does not move again this turn (getDests). Only a Siege keeps quiet: it spent this
      // turn rolling (the user, 2026-10-02)
      if(p.type==='siege')p.rolled=true;else p.landed=true;
      if(events)events.push({type:'move',from:i,to,piece:p.type});
    }
  }
}

// step(state, action) applies an action for the side to move, including the end-of-turn
// attacks when the action ends the turn. It changes the state in place (clone() first to
// keep the old one) and returns what happened, in order, for animation or logging.
// {trusted:true} skips the legality check.
function step(s,a,opts){
  if(s.over)throw new Error('the game is over');
  if(!(opts&&opts.trusted)&&!isLegal(s,a))throw new Error('illegal action '+JSON.stringify(a));
  const color=s.turn,events=[];
  if(!applyAction(s,a,events))finishTurn(s,color,events);
  return events;
}

// ── BUILT-IN AI (ai.js) ──────────────────────────────────────────────────────
// Black's turn in classic mode, ported line by line (quirks included) so games
// against it play out exactly as in the browser. The AI edits the board directly,
// like the original; botTurn() then ends Black's turn.
const ADJ8_DIRS=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const findKing=(s,color)=>s.board.findIndex(p=>p&&p.color===color&&p.type==='king');

// first step of a shortest path (stepToward / stepTowardCardinal / stepTowardDiagonal):
// obstacles and own pieces block except on the goal tile; enemy pieces don't block
function stepToward(s,from,to,color,dirs){
  if(from===to)return -1;
  const g=geo(s),B=s.board,C=s.cols,visited=new Set([from]),parent=new Map(),queue=[from];
  dirs=dirs||ADJ8_DIRS;
  for(let h=0;h<queue.length;h++){
    const cur=queue[h],r=Math.floor(cur/C),c=cur%C;
    for(const[dr,dc]of dirs){
      const nr=r+dr,nc=c+dc;if(!g.inB(nr,nc))continue;
      const n=nr*C+nc;
      if(visited.has(n))continue;
      visited.add(n);
      if(s.blocked[n]&&n!==to)continue;
      if(B[n]&&B[n].color===color&&n!==to)continue;
      parent.set(n,cur);
      if(n===to){let t=n;while(parent.get(t)!==from)t=parent.get(t);return t;}
      queue.push(n);
    }
  }
  return -1;
}
const stepFor=(s,type,from,to)=>stepToward(s,from,to,'b',type==='rook'?CARD:type==='bishop'?DIAG:null);

// the range the AI checks before moving (a siege tower counts as adjacent here, as in ai.js)
function aiRange(s,i,type){
  const g=geo(s);
  return type==='queen'?g.qr[i]:type==='rook'?lineRange(s,i,CARD,3):type==='knight'?g.kj[i]:type==='bishop'?bishopRange(s,i):type==='pawn'?pawnRange(s,i):g.adj8[i];
}

function bPieces(s){
  const r={pawns:[],knights:[],bishops:[],rooks:[],queens:[],paladins:[]};
  s.board.forEach((p,i)=>{if(p&&p.color==='b'&&r[p.type+'s'])r[p.type+'s'].push(i);});
  return r;
}

function botMove(s,from,to,events){
  const p=s.board[from],rook=castleRook(s,from,to);
  s.board[to]=p;s.board[from]=null;delete p.unmoved;
  if(rook>=0)castleRookTo(s,rook,from,to);
  s.moved=to;   // holds its fire this turn, same as any other move (finishTurn's justMoved)
  events.push({type:'move',from,to,piece:p.type});
}

function bSpawn(s,cands,events){
  if(!cands.length)return false;
  // Black's quota ignores campaign spawn limits, and counts the mine and fortified pawns (blackSpawnQuota
  // and blackSpawnUsed in state.js)
  if(8+(s.turnCount.b+s.mineTurns.b)/6-s.spawns.b-s.goldSpent.b<1)return false;
  const wK=findKing(s,'w');
  const sorted=wK>=0?[...cands].sort((a,b)=>cheb(s,a,wK)-cheb(s,b,wK)):cands;
  s.board[sorted[0]]={type:'pawn',color:'b',hp:STATS.pawn.hp,maxHp:STATS.pawn.maxHp,firstMove:true};
  s.spawns.b++;
  events.push({type:'spawn',to:sorted[0]});
  return true;
}

function bMerge(s,ft,tt,rt,limit,events){
  if(s.level&&s.level.noMerge)return false;
  const bp=bPieces(s),pool={pawn:bp.pawns,knight:bp.knights,bishop:bp.bishops,rook:bp.rooks};
  const cur={knight:bp.knights.length,bishop:bp.bishops.length,rook:bp.rooks.length,paladin:bp.paladins.length};
  if(cur[rt]!==undefined&&cur[rt]>=limit)return false;
  const g=geo(s);
  for(const a of(pool[ft]||[]))for(const b of(pool[tt]||[])){
    if(a===b||!g.adj8[a].includes(b))continue;
    // the pair has to make this very piece: a helmet, or Elixir short for the top tier, and it doesn't
    if(mergeResultType(s,s.board[a],s.board[b])!==rt)continue;
    s.elixir.b-=elixirCost(rt);
    const np=makePiece(rt,'b',s);
    if(rt==='bishop')np.mana=1;
    s.board[a]=null;s.board[b]=np;
    s.moved=b;   // holds its fire this turn, same as any other move (finishTurn's justMoved)
    events.push({type:'merge',from:a,to:b,piece:rt});
    return true;
  }
  return false;
}

function bMergeQueen(s,limit,events){
  if(s.level&&s.level.noMerge)return false;
  const bp=bPieces(s),g=geo(s);
  if(bp.queens.length>=limit)return false;
  for(const k of bp.knights)for(const b of bp.bishops){
    if(k===b||!g.adj8[k].includes(b))continue;
    s.board[k]=null;s.board[b]=makePiece('queen','b',s);
    s.moved=b;   // holds its fire this turn, same as any other move (finishTurn's justMoved)
    events.push({type:'merge',from:k,to:b,piece:'queen'});
    return true;
  }
  return false;
}

// moves ONE pawn or knight (whatever the caller wanted to advance), farthest from White's king first
const DIR={N:[-1,0],S:[1,0],E:[0,1],W:[0,-1],NE:[-1,1],NW:[-1,-1],SE:[1,1],SW:[1,-1]};
function bMoveAll(s,dirStr,events){
  const[dr,dc]=DIR[dirStr]||[1,0],B=s.board,g=geo(s),C=s.cols,wK=findKing(s,'w');
  const all=[];
  B.forEach((p,i)=>{if(p&&p.color==='b'&&(p.type==='pawn'||p.type==='knight'))all.push(i);});
  if(wK>=0)all.sort((a,b)=>cheb(s,b,wK)-cheb(s,a,wK));
  else all.sort((a,b)=>dr>0?b-a:dr<0?a-b:dc>0?b-a:a-b);
  for(const from of all){
    const p=B[from];if(!p)continue;
    let dest=-1;
    if(p.type==='pawn'){
      if(wK>=0&&pawnRange(s,from).includes(wK))continue;   // it strikes from here
      const nr=rowOf(s,from)+dr,nc=colOf(s,from)+dc,strike=wK>=0?pawnStrikeStep(s,from,wK):-1;
      if(strike>=0)dest=strike;
      else if(g.inB(nr,nc)&&!B[nr*C+nc]&&!s.blocked[nr*C+nc])dest=nr*C+nc;
      else if(wK>=0)dest=stepToward(s,from,wK,'b');
      if(dest>=0&&(B[dest]||s.blocked[dest]))dest=-1;
    }else{
      const ds=g.kj[from].filter(j=>!B[j]&&!s.blocked[j]);
      if(ds.length){const target=wK>=0?wK:from;dest=ds.reduce((a,b)=>cheb(s,a,target)<cheb(s,b,target)?a:b);}
    }
    if(dest>=0){if(p.type==='pawn')p.firstMove=false;botMove(s,from,dest,events);return;}
  }
}

function bAdvance(s,typeFilter,events){
  const wK=findKing(s,'w');if(wK<0)return;
  const mp=[];
  s.board.forEach((p,i)=>{if(p&&p.color==='b'&&(typeFilter?typeFilter.includes(p.type):p.type!=='king'))mp.push(i);});
  if(!mp.length)return;
  const ar=mp.reduce((t,i)=>t+rowOf(s,i),0)/mp.length,ac=mp.reduce((t,i)=>t+colOf(s,i),0)/mp.length;
  const dr=rowOf(s,wK)>ar?1:rowOf(s,wK)<ar?-1:0,dc=colOf(s,wK)>ac?1:colOf(s,wK)<ac?-1:0;
  bMoveAll(s,{'-10':'N','10':'S','01':'E','0-1':'W','-11':'NE','-1-1':'NW','11':'SE','1-1':'SW'}[dr+''+dc]||'S',events);
}

// Hard build orders: true when the strategy used the turn
const HARD_BUILDS={
  pawn_troops:(s,c,bp,ev)=>bp.pawns.length<6&&c.length>0&&bSpawn(s,c,ev),
  knight_attack:(s,c,bp,ev)=>bMerge(s,'pawn','pawn','knight',3,ev)||(bp.pawns.length<4&&c.length>0&&bSpawn(s,c,ev)),
  pawn_knight:(s,c,bp,ev)=>(bp.pawns.length>=2&&bMerge(s,'pawn','pawn','knight',2,ev))||(bp.pawns.length<4&&c.length>0&&bSpawn(s,c,ev)),
  bishop_pawn:(s,c,bp,ev)=>bMerge(s,'pawn','knight','bishop',2,ev)||bMerge(s,'pawn','pawn','knight',2,ev)||(bp.pawns.length<4&&c.length>0&&bSpawn(s,c,ev)),
  rook_pawn:(s,c,bp,ev)=>bMergeQueen(s,1,ev)||bMerge(s,'knight','knight','paladin',1,ev)||bMerge(s,'pawn','knight','bishop',1,ev)
    ||bMerge(s,'pawn','pawn','knight',2,ev)||(bp.pawns.length<5&&c.length>0&&bSpawn(s,c,ev)),
};

function easyRookRush(s,c,bp,ev){
  if(!bp.rooks.length&&!bp.bishops.length&&!bp.knights.length){
    if(bp.pawns.length<2&&c.length&&bSpawn(s,c,ev))return;
    if(bMerge(s,'pawn','pawn','knight',1,ev))return;
    return bAdvance(s,['pawn'],ev);
  }
  if(!bp.rooks.length&&bp.knights.length<2){
    if(bp.pawns.length<2&&c.length&&bSpawn(s,c,ev))return;
    if(bMerge(s,'pawn','pawn','knight',2,ev))return;
    if(bp.pawns.length<2&&c.length&&bSpawn(s,c,ev))return;
    return bAdvance(s,['knight','pawn'],ev);
  }
  if(!bp.rooks.length){
    if(bMerge(s,'knight','knight','paladin',1,ev))return;
    return bAdvance(s,['knight','pawn'],ev);
  }
  bAdvance(s,['rook','pawn','knight'],ev);
}

// as ai.js has it, quirk and all: a knight, bishop, Rook or Queen counts two squares a turn, and anything else
// (a pawn, but also a Paladin, Guardian or Mage, which ai.js never lists) one. This port used to count those
// three as two as well, which made the two built-in AIs pick different pieces to move whenever a Paladin
// stood exactly two squares from the King (tests/parity.test.js, classic mid-game ocean hard seed 26)
function turnsToReach(s,bi,wK){
  const p=s.board[bi];if(!p)return 99;
  const d=cheb(s,bi,wK);
  if(p.type==='siege')return 99;
  return p.type==='knight'||p.type==='bishop'||p.type==='rook'||p.type==='queen'?Math.ceil(d/2):d;
}

// moves one Black piece a step toward a tile; returns {f,t,type} or null
function movePieceToward(s,bi,wK){
  const B=s.board,lp=B[bi];if(!lp)return null;
  const g=geo(s),C=s.cols,r0=rowOf(s,bi),c0=colOf(s,bi);
  const dr=rowOf(s,wK)>r0?1:rowOf(s,wK)<r0?-1:0,dc=colOf(s,wK)>c0?1:colOf(s,wK)<c0?-1:0;
  let dest=-1;
  if(lp.type==='pawn'){
    if(pawnRange(s,bi).includes(wK))return null;   // it strikes from here
    const nr=r0+dr,nc=c0+dc,strike=pawnStrikeStep(s,bi,wK);
    if(strike>=0)dest=strike;
    else if(g.inB(nr,nc)&&!B[nr*C+nc]&&!s.blocked[nr*C+nc])dest=nr*C+nc;
    else dest=stepToward(s,bi,wK,'b');
    if(dest>=0&&(B[dest]||s.blocked[dest]))dest=-1;
  }else if(lp.type==='knight'){
    const ds=g.kj[bi].filter(j=>!B[j]&&!s.blocked[j]);
    if(ds.length)dest=ds.reduce((a,b)=>cheb(s,a,wK)<cheb(s,b,wK)?a:b);
  }else if(lp.type==='bishop'||lp.type==='queen'||lp.type==='rook'){
    const dirs=lp.type==='rook'?[[dr,0],[0,dc],[-dr,0],[0,-dc]].filter(([a,b])=>a||b)
      :lp.type==='bishop'?[[dr,dc],[dr,-dc],[-dr,dc],[-dr,-dc]].filter(([a,b])=>a&&b)
      :[[dr,dc],[dr,0],[0,dc],[dr,-dc],[-dr,dc],[-dr,0],[0,-dc],[-dr,-dc]].filter(([a,b])=>a||b);
    const seen=new Set(),udirs=[];
    dirs.forEach(([a,b])=>{const k=a+','+b;if(!seen.has(k)){seen.add(k);udirs.push([a,b]);}});
    for(const[ddr,ddc]of udirs){
      // try 2 squares first; a blocked far tile skips this direction entirely
      for(let k=2;k>=1;k--){
        const nr=r0+ddr*k,nc=c0+ddc*k;
        if(!g.inB(nr,nc))continue;
        const ti=nr*C+nc;if(s.blocked[ti])break;
        if(k===2){const mid=(r0+ddr)*C+(c0+ddc);if(s.blocked[mid]||B[mid])break;}
        if(!B[ti]&&cheb(s,ti,wK)<cheb(s,bi,wK)){dest=ti;break;}
      }
      if(dest>=0)break;
    }
    if(dest<0){
      const det=stepFor(s,lp.type,bi,wK);
      if(det>=0&&!B[det]&&!s.blocked[det]&&cheb(s,det,wK)<cheb(s,bi,wK))dest=det;
    }
  }
  if(dest<0)return null;
  if(lp.type==='pawn')lp.firstMove=false;
  B[dest]=lp;B[bi]=null;
  return{f:bi,t:dest,type:lp.type};
}

function hardTacticalAI(s,cands,bp,events){
  const wK=findKing(s,'w');
  if((HARD_BUILDS[s.strategy]||HARD_BUILDS.rook_pawn)(s,cands,bp,events))return;
  if(wK<0)return bAdvance(s,null,events);
  const allB=[];
  s.board.forEach((p,i)=>{if(p&&p.color==='b'&&p.type!=='king'&&p.type!=='siege'&&!s.acted.includes(i))allB.push(i);});
  if(!allB.length)return bAdvance(s,null,events);
  // coordinated wave: far pieces move, pieces in range or one turn away wait for the rest
  const arrivals=allB.map(bi=>({bi,turns:turnsToReach(s,bi,wK)}));
  const allClose=arrivals.every(a=>a.turns<=1);
  const toMove=arrivals.filter(a=>{
    if(allClose)return true;
    if(aiRange(s,a.bi,s.board[a.bi].type).some(j=>s.board[j]&&s.board[j].color==='w'))return false;
    return a.turns>1;
  });
  const moveList=toMove.length>0?toMove:arrivals;
  moveList.sort((a,b)=>b.turns-a.turns);
  for(const{bi}of moveList){
    if(!s.board[bi])continue;
    const r=movePieceToward(s,bi,wK);
    if(r){s.moved=r.t;events.push({type:'move',from:r.f,to:r.t,piece:r.type});return;}
  }
  bAdvance(s,null,events);
}

// a Black piece White hit this round can't hit back where it stands: counter-attack or flee
function reactiveAI(s,events){
  if(!s.hitBy.length)return false;
  const B=s.board,g=geo(s);
  for(const{target,attacker}of s.hitBy){
    const victim=B[target],attackerP=B[attacker];
    if(!victim||victim.color!=='b'||!attackerP||attackerP.color!=='w')continue;
    const vRange=victim.type==='siege'?siegeLine(s,target):aiRange(s,target,victim.type);
    if(vRange.includes(attacker))continue;
    const preferAttack=attackerP.hp<=victim.hp||nextRandom(s)<0.4;
    if(preferAttack){
      for(let bi=0;bi<B.length;bi++){
        const bp=B[bi];
        if(!bp||bp.color!=='b'||bp.type==='king'||bp.type==='siege')continue;
        if(bp.type==='knight'){
          const good=g.kj[bi].filter(j=>!B[j]&&!s.blocked[j]).find(j=>g.kj[j].includes(attacker));
          if(good!==undefined){botMove(s,bi,good,events);return true;}
        }else if(bp.type==='pawn'){
          const st=g.adj8[bi].find(j=>!B[j]&&!s.blocked[j]&&pawnRange(s,j).includes(attacker));
          if(st!==undefined){bp.firstMove=false;botMove(s,bi,st,events);return true;}
        }else if(bp.type==='rook'||bp.type==='bishop'||bp.type==='queen'){
          // only the sliding pieces step in (ai.js lists them by name, so a Mage stays put)
          const dest=stepFor(s,bp.type,bi,attacker);
          if(dest>=0&&!B[dest]&&!s.blocked[dest]){
            // range from the new tile, measured before the piece leaves its old one (as ai.js does)
            const nr=bp.type==='queen'?g.qr[dest]:bp.type==='rook'?lineRange(s,dest,CARD,3):bishopRange(s,dest);
            if(nr.includes(attacker)){botMove(s,bi,dest,events);return true;}
          }
        }
      }
    }
    if(victim.type==='siege'||victim.boss)continue;
    let flee;
    if(victim.type==='knight')flee=g.kj[target].filter(j=>!B[j]&&!s.blocked[j]);
    else if(victim.type==='rook')flee=[...slide(s,target,CARD,2,new Set())];
    else if(victim.type==='bishop')flee=[...slide(s,target,DIAG,2,new Set())];
    else if(victim.type==='queen')flee=[...slide(s,target,ADJ8_DIRS,2,new Set())];
    else flee=g.adj8[target].filter(j=>!B[j]&&!s.blocked[j]);
    if(flee.length){
      const best=flee.reduce((a,b)=>cheb(s,b,attacker)>cheb(s,a,attacker)?b:a);
      if(victim.type==='pawn')victim.firstMove=false;
      botMove(s,target,best,events);
      return true;
    }
  }
  return false;
}

// campaign levels: no spawning; answer threats, then move by the level's enemy profile (campaignAI in
// ai.js does the same):
//   hunter (default) walk at White's King, or the nearest piece when there is none
//   turtle            hold the ground they were given and only answer threats
//   raider            go for White's weakest piece instead of the King
// `toGoal` on a level: while White stands on one of its squares, Black presses that piece (js/utils/press-goal.js)
function pressGoal(s,events){
  if(!s.level||!s.level.toGoal)return false;
  const movers=[];s.board.forEach((p,i)=>{if(p&&p.color==='b'&&p.type!=='siege'&&!p.boss&&!s.acted.includes(i))movers.push(i);});
  const go=Press.plan({C:s.cols,R:s.rows,B:s.board,blocked:i=>!!s.blocked[i],range:(i,type)=>aiRange(s,i,type)},s.level.squares,movers);
  if(go===undefined)return false;
  if(go){const p=s.board[go.from];if(p.type==='pawn')p.firstMove=false;botMove(s,go.from,go.to,events);}
  return true;
}
function campaignAI(s,events){
  if(pressGoal(s,events))return;
  if(reactiveAI(s,events))return;
  const profile=(s.level&&s.level.enemy)||'hunter';
  if(profile==='turtle')return;
  const B=s.board,g=geo(s);
  const allB=[];
  B.forEach((p,i)=>{if(p&&p.color==='b'&&p.type!=='siege'&&!p.boss&&!s.acted.includes(i))allB.push(i);});
  if(!allB.length)return;
  let target=profile==='raider'?-1:findKing(s,'w');
  if(profile==='raider'){
    // the weakest piece on the board, by hit points and then by square, so both sides pick the same one
    let worst=99;
    for(let j=0;j<B.length;j++){const wp=B[j];if(!wp||wp.color!=='w')continue;if(wp.hp<worst){worst=wp.hp;target=j;}}
  }
  if(target<0){
    let best=999;
    for(const bi of allB)for(let j=0;j<B.length;j++){
      if(!B[j]||B[j].color!=='w')continue;
      const d=cheb(s,bi,j);if(d<best){best=d;target=j;}
    }
  }
  if(target<0)return;
  const isThreatened=bi=>{
    for(let j=0;j<B.length;j++){
      const wp=B[j];if(!wp||wp.color!=='w')continue;
      if(wp.type==='pawn'&&pawnRange(s,j).includes(bi))return j;
      if(wp.type==='knight'&&g.kj[j].includes(bi))return j;
      if(wp.type==='bishop'&&bishopRange(s,j).includes(bi))return j;
      if(wp.type==='rook'&&lineRange(s,j,CARD,3).includes(bi))return j;
      if(wp.type==='queen'&&g.qr[j].includes(bi))return j;
      if(wp.type==='king'&&g.adj8[j].includes(bi))return j;
    }
    return -1;
  };
  // 1. threatened pieces reposition to hit back, or retreat
  for(const bi of allB){
    if(!B[bi])continue;
    const threatBy=isThreatened(bi);if(threatBy<0)continue;
    const p=B[bi];
    if(aiRange(s,bi,p.type).includes(threatBy))continue;
    const res=movePieceToward(s,bi,threatBy);
    if(res){
      if(aiRange(s,res.t,p.type).includes(threatBy)){s.moved=res.t;events.push({type:'move',from:res.f,to:res.t,piece:res.type});return;}
      // undo the trial move (like ai.js, a pawn stays without its double step)
      B[bi]=p;B[res.t]=null;
    }
    let flee;
    if(p.type==='knight')flee=g.kj[bi].filter(j=>!B[j]&&!s.blocked[j]);
    else if(p.type==='bishop')flee=[...slide(s,bi,DIAG,2,new Set())];
    else if(p.type==='rook')flee=[...slide(s,bi,CARD,2,new Set())];
    else if(p.type==='queen')flee=[...slide(s,bi,ADJ8_DIRS,2,new Set())];
    else flee=g.adj8[bi].filter(j=>!B[j]&&!s.blocked[j]);
    if(flee.length){
      const far=list=>list.reduce((a,b)=>cheb(s,b,threatBy)>cheb(s,a,threatBy)?b:a);
      const safe=flee.filter(j=>isThreatened(j)<0);
      botMove(s,bi,safe.length?far(safe):far(flee),events);
      return;
    }
  }
  // 2. try each piece not already in range and make the move that ends closest to the target
  let bestMove=null,bestScore=Infinity;
  for(const bi of allB){
    if(!B[bi])continue;
    const p=B[bi];
    if(aiRange(s,bi,p.type).some(j=>B[j]&&B[j].color==='w'))continue;
    const savedFirstMove=p.firstMove;
    const res=movePieceToward(s,bi,target);
    if(res){
      const d=cheb(s,res.t,target);
      if(d<bestScore){bestMove=res;bestScore=d;}
      B[res.f]=p;B[res.t]=null;
      if(savedFirstMove)p.firstMove=true;
    }
  }
  if(bestMove){
    const mp=B[bestMove.f];
    if(mp&&mp.type==='pawn')mp.firstMove=false;
    B[bestMove.t]=mp;B[bestMove.f]=null;
    s.moved=bestMove.t;
    events.push({type:'move',from:bestMove.f,to:bestMove.t,piece:bestMove.type});
    return;
  }
  // 3. any legal step toward the target
  for(const bi of allB){
    if(!B[bi])continue;
    const p=B[bi];
    let dest=-1;
    if(p.type==='knight'){
      const jumps=g.kj[bi].filter(j=>!B[j]&&!s.blocked[j]);
      if(jumps.length)dest=jumps.reduce((a,b)=>cheb(s,a,target)<cheb(s,b,target)?a:b);
    }else{
      const res=movePieceToward(s,bi,target);
      if(res){s.moved=res.t;events.push({type:'move',from:res.f,to:res.t,piece:res.type});return;}
      const st=stepFor(s,p.type,bi,target);
      if(st>=0&&!B[st]&&!s.blocked[st]&&cheb(s,st,target)<cheb(s,bi,target))dest=st;
    }
    if(dest>=0){if(p.type==='pawn')p.firstMove=false;botMove(s,bi,dest,events);return;}
  }
}

// A level's reinforcements (campaignReinforce in js/campaign.js): once none of Black's pieces are left, Black's
// turn brings in the next wave of level.reinforce, [{type, at, delay}]: one of `type` on each square of `at` — or,
// where a piece stands on it, on the nearest free square of the same column. After the last wave it comes again,
// until the level is decided. Coming in is that turn: they neither move nor fire until the next one (`rolled`,
// holdsFire). A `delay` wave moves by orders (delayAI). True if any came in.
function reinforce(s,events){
  if(s.level&&s.level.waves)return waveIn(s,events);
  const waves=s.level&&s.level.reinforce,B=s.board;
  if(!waves||B.some(p=>p&&p.color==='b'))return false;
  const rf=waves[Math.min(s.wave,waves.length-1)];
  let n=0;
  for(const[r,c]of rf.at){
    let to=-1;
    for(let k=0;k<s.rows;k++){const j=k*s.cols+c;if(!B[j]&&!s.blocked[j]&&(to<0||Math.abs(k-r)<Math.abs(rowOf(s,to)-r)))to=j;}
    if(to<0)continue;
    B[to]=makePiece(rf.type,'b');B[to].rolled=true;
    if(rf.type==='pawn')B[to].firstMove=true;
    if(rf.delay)B[to].delay=true;
    s.entered++;n++;
    events.push({type:'enter',to,piece:rf.type});
  }
  if(n)s.wave++;
  return n>0;
}

// Waves on set turns (level.waves, [{turn, units:[[type, r, c, helmet]]}]; campaignWaveIn in js/utils/waves.js): Black's
// turn after White's `turn`th brings that wave in, each piece on its square or the free one nearest it, and that is his
// turn, as with `reinforce`. True if any came in.
function waveIn(s,events){
  const wave=s.level.waves.find(w=>w.turn===s.turnCount.w),B=s.board;
  if(!wave)return false;
  let n=0;
  for(const[type,r,c,helmet]of wave.units){
    const at=r*s.cols+c,far=j=>(rowOf(s,j)-r)**2+(colOf(s,j)-c)**2;
    let to=-1;
    for(let j=0;j<B.length;j++)if(!B[j]&&!s.blocked[j]&&(to<0||far(j)<far(to)))to=j;
    if(!B[at]&&!s.blocked[at])to=at;
    if(to<0)continue;
    B[to]=makePiece(type,'b');B[to].rolled=true;
    if(type==='pawn')B[to].firstMove=true;
    if(helmet){B[to].fortified=true;B[to].hp=FORTIFIED_HP;B[to].maxHp=FORTIFIED_HP;}
    if(type==='bishop')B[to].mana=2;
    s.entered++;n++;
    events.push({type:'enter',to,piece:type});
  }
  if(n)s.wave++;
  return n>0;
}

// A pawn that moves by Ambush (`delay`, a wave of level.reinforce; campaignDelayAI in js/campaign.js): with the nearest
// White piece in its reach, it stands and fires; otherwise it orders a step toward the nearest one, which it takes at the
// head of Black's next turn, firing as it lands. True if Black has such a pawn: that is its turn.
function delayAI(s,events){
  const B=s.board;
  let any=false;
  for(let i=0;i<B.length;i++){
    const p=B[i];if(!p||p.color!=='b'||!p.delay)continue;
    any=true;
    let near=-1;
    for(let j=0;j<B.length;j++)if(B[j]&&B[j].color==='w'&&(near<0||cheb(s,i,j)<cheb(s,i,near)))near=j;
    if(near<0||pawnRange(s,i).includes(near))continue;
    const strike=pawnStrikeStep(s,i,near),to=strike>=0?strike:stepToward(s,i,near,'b');
    if(to<0||B[to])continue;
    p.order={to,turns:1};
    events.push({type:'order',from:i,to,turns:1});
  }
  return any;
}

// Black's turn on a chessMoves level (chessAI in js/utils/chess-moves.js): the move with the best mix of what the
// piece could hit from there, what could hit it, and how much closer it is to White's King; none when no move
// is worth it, unless nobody has anyone in range: then the best that brings a piece closer
const CHESS_WORTH={pawn:1,knight:3,bishop:3,rook:4,queen:6,king:12};
function chessAI(s,events){
  const B=s.board,wK=findKing(s,'w'),range=i=>aiRange(s,i,B[i].type);
  const aim=i=>Math.max(0,...range(i).filter(j=>isFoe(B[j],B[i].color)).map(j=>CHESS_WORTH[B[j].type]||0));
  const risk=i=>{
    let hits=0;
    for(let j=0;j<B.length;j++)if(B[j]&&B[j].color==='w'&&range(j).includes(i))hits++;
    return CHESS_WORTH[B[i].type]*(hits>=B[i].hp?2*B[i].hp:hits);
  };
  let best=null,onward=null,engaged=false;
  for(let i=0;i<B.length;i++){
    const p=B[i];if(!p||p.color!=='b')continue;
    const aimed=aim(i),risked=risk(i);
    if(aimed)engaged=true;
    for(const j of [...getDests(s,i).move].sort((a,b)=>a-b)){
      B[i]=null;B[j]=p;
      let score=3*(aim(j)-aimed)-2*(risk(j)-risked);
      B[j]=null;B[i]=p;
      const nearer=p.type!=='king'&&wK>=0?cheb(s,i,wK)-cheb(s,j,wK):0;
      if(p.type!=='king')score+=Math.max(-3,Math.min(3,nearer));
      else score+=castleRook(s,i,j)>=0?2.5:-2;   // the King stays home unless he has to go, but castles gladly
      if(!best||score>best.score)best={i,j,score};
      if(nearer>0&&(!onward||score>onward.score))onward={i,j,score};
    }
  }
  if(!best||(best.score<=0&&engaged))return;
  if(best.score<=0&&onward)best=onward;
  if(B[best.i].type==='pawn')B[best.i].firstMove=false;
  botMove(s,best.i,best.j,events);
}

// squares marked by the piece on `at` a turn or two ago are struck: hits [{at, dmg}] (bossHits in js/utils/boss.js)
function strikeMarks(s,at,hits,events){
  const B=s.board;
  for(const h of hits){
    if(s.over)return;
    const t=B[h.at];t.hp-=h.dmg;
    if(t.fortified)t.lastHitTurn=clock(s,'b');
    t.exposedAt=h.at;
    const killed=t.hp<=0;
    events.push({type:'attack',from:at,to:h.at,damage:h.dmg,hp:t.hp,killed,boss:true});
    if(killed){
      B[h.at]=null;
      const r=campaignResult(s,true);if(r){s.over=true;s.winner=r==='win'?'w':'b';}
    }
  }
}
// The monster's own turn, at the head of Black's (bossAct in js/utils/boss.js): the squares it marked a turn ago are
// struck, then it moves, marks or raises the next (js/utils/boss-rules.js). The rest of Black's pieces take their
// ordinary turn after it. White's locks on it follow it as it moves.
function bossTurn(s,events){
  const at=Boss?Boss.find(s.board):-1;if(at<0)return;
  const B=s.board,v=bossView(s),{hits}=Boss.strike(v,at);
  strikeMarks(s,at,hits,events);
  if(s.over)return;
  const did=Boss.plan(v,at),tg=s.targets.w;
  if(did.at!==at){
    for(const i in tg)if(tg[i]===at)tg[i]=did.at;
    events.push({type:'move',from:at,to:did.at,piece:B[did.at].type});
  }
  for(const to of did.rose){s.entered++;events.push({type:'enter',to,piece:'pawn'});}
}

// The last stage (js/utils/finale-rules.js; finaleAct in js/utils/finale.js), at the head of Black's turn: the walls turn,
// and the enemy King's spell comes due and the next is cast. Once he has fallen his mirror breaks, and that is Black's
// turn; from then on only the monster acts. True if Black's turn is over with that (botTurn, and playTurn in rl/scripted.js).
function finaleHead(s,events){
  const lv=s.level,f=lv&&lv.finale;
  if(!f||s.over||s.turn!=='b')return false;
  const v=bossView(s),wall=THEME_TILES[s.theme].find(o=>o[2])[0];
  for(const[i,up]of Finale.walls(v,f,s.turnCount.b,i=>s.tiles[i]===wall))setTile(s,i,up?wall:'');
  if(Finale.begun(lv,s.wave)){bossTurn(s,events);if(!s.over)finishTurn(s,'b',events);return true;}
  if(Finale.due(lv,s.wave,s.board)){
    const did=Finale.shatter(v,f,()=>makePiece('pawn','w',s));
    s.wave=1;s.meteors=s.meteors.filter(m=>m.color!=='b');
    Finale.clean(s.targets.w,s.board);s.targets.b={};
    events.push({type:'finale',to:did.at,shattered:did.shattered,turned:did.turned,came:did.came});
    finishTurn(s,'b',events);
    return true;
  }
  const k=Finale.casterAt(s.board,f);
  strikeMarks(s,k,Finale.strike(v,k).hits,events);
  if(s.over)return true;
  for(const to of Finale.cast(v,k,f,()=>Object.assign(makePiece('knight','b',s),{rolled:true})).came){s.entered++;events.push({type:'enter',to,piece:'knight'});}
  return false;
}

// Black's turn on a `swarm` level (swarmAct in js/utils/swarm.js): everyone moves, and the wave due comes in too
function swarmTurn(s,events){
  for(const m of Swarm.march(bossView(s),i=>aiRange(s,i,s.board[i].type),i=>getDests(s,i).move))
    events.push({type:'move',from:m.from,to:m.to,piece:s.board[m.to].type});
  waveIn(s,events);
}

// Black's turn on a level with `loot` (guardAct in js/utils/guards.js): the guards walk, or all come for Pip
function guardTurn(s,events){
  for(const m of Guards.turn(bossView(s),s.level.loot,i=>aiRange(s,i,s.board[i].type),i=>getDests(s,i).move).moves)
    events.push({type:'move',from:m.from,to:m.to,piece:s.board[m.to].type});
}

// botTurn(state) plays Black's turn in classic mode with the built-in AI (fallbackAI in
// ai.js): Easy rook rush, the Hard strategy picked at game start, or the campaign AI.
// Like step(), it changes the state in place and returns what happened.
function botTurn(s){
  if(s.over)throw new Error('the game is over');
  if(s.mode!=='classic'||s.turn!=='b')throw new Error('botTurn plays Black in classic mode');
  const events=[];
  if(finaleHead(s,events))return events;
  bossTurn(s,events);
  if(s.over)return events;
  if(s.level&&s.level.swarm)swarmTurn(s,events);
  else if(s.level&&s.level.loot)guardTurn(s,events);
  else if(chessLevel(s))chessAI(s,events);
  else if(!reinforce(s,events)&&!delayAI(s,events)&&!reactiveAI(s,events)){
    // (the campaign AI runs the reactive check again, drawing new random numbers, as ai.js does)
    if(s.level)campaignAI(s,events);
    else{
      const bK=findKing(s,'b');
      const cands=bK>=0?geo(s).adj8[bK].filter(i=>!s.board[i]&&!s.blocked[i]):[];
      const bp=bPieces(s);
      if(s.difficulty==='easy')easyRookRush(s,cands,bp,events);
      else hardTacticalAI(s,cands,bp,events);
    }
  }
  finishTurn(s,'b',events);
  return events;
}

// fromSnapshot(data) builds a state from plain data, such as the browser game's own variables:
// {cols, rows, theme, mode, board, tiles, turn, turnCount, spawns, targets, hitBy, acted, level, fog, maxTurns}
function fromSnapshot(o){
  const s={cols:o.cols,rows:o.rows,theme:o.theme||'forest',mode:o.mode==='pvp'?'pvp':'classic',difficulty:o.difficulty||'hard',
    board:o.board.map(copyPiece),tiles:null,blocked:null,turn:o.turn||'w',over:false,winner:null,
    turnCount:{w:o.turnCount.w,b:o.turnCount.b},spawns:{w:o.spawns.w,b:o.spawns.b},
    orderLeft:{w:o.orderLeft?o.orderLeft.w:ORDER_BUDGET,b:o.orderLeft?o.orderLeft.b:ORDER_BUDGET},
    elixir:{w:(o.elixir&&o.elixir.w)||0,b:(o.elixir&&o.elixir.b)||0},
    mineTurns:{w:(o.mineTurns&&o.mineTurns.w)||0,b:(o.mineTurns&&o.mineTurns.b)||0},
    goldSpent:{w:(o.goldSpent&&o.goldSpent.w)||0,b:(o.goldSpent&&o.goldSpent.b)||0},
    targets:{w:Object.assign({},o.targets.w),b:Object.assign({},o.targets.b)},
    moved:o.moved===undefined?-1:o.moved,   // the piece that holds its fire this turn: a Knight's L-jump merge, and the side acts again
    scans:(o.scans||[]).map(sc=>({tiles:sc.tiles.slice(),turns:sc.turns,color:sc.color})),
    meteors:(o.meteors||[]).map(m=>({tiles:m.tiles.slice(),turns:m.turns,color:m.color})),
    flares:(o.flareTiles||o.flares||[]).map(f=>({tiles:f.tiles.slice(),turns:f.turns,color:f.color})),
    hitBy:(o.hitBy||[]).map(h=>({target:h.target,attacker:h.attacker})),acted:(o.acted||[]).slice(),
    level:o.level||null,fog:!!o.fog,byHand:sightSides(o.byHand),aiSight:sightSides(o.aiSight),maxTurns:o.maxTurns||0,strategy:o.strategy||null,animals:[],rng:o.seed|0,entered:o.entered||0,wave:o.wave||0,
    // the sides that may research, what each has, and what is under way (UPGRADES); off unless the snapshot says so
    upgradesOn:o.upgradesOn?sightSides(o.upgradesOn):null,realTime:!!o.realTime,
    upgrades:{w:Object.assign({},o.upgrades&&o.upgrades.w),b:Object.assign({},o.upgrades&&o.upgrades.b)},
    research:{w:copyResearch(o.research&&o.research.w),b:copyResearch(o.research&&o.research.b)}};
  const n=s.cols*s.rows;
  s.tiles=new Array(n).fill('');
  s.blocked=new Array(n).fill(false);
  for(let i=0;i<n;i++)if(o.tiles&&o.tiles[i])setTile(s,i,o.tiles[i]);
  // per spring tile, not all-or-nothing: the browser's own springs fills each tile's entry only the first
  // time creditResources runs on it, so an early snapshot's o.springs can be a real object that's still
  // missing some (or all) of the board's springs — those default to fresh, same as a game just starting
  s.springs=freshSprings(s.tiles);
  if(o.springs)for(const i in s.springs)if(o.springs[i])s.springs[i]={stock:o.springs[i].stock,cooldown:o.springs[i].cooldown||SPRING_REFILL};
  return s;
}

// act(state, action) applies one action for the side to move without the end-of-turn attacks and
// upkeep, for a game loop that runs those itself (the browser's trained AI). Returns {events,
// continues}: continues is true when the same side acts again (a knight's L-jump merge).
function act(s,a,opts){
  if(s.over)throw new Error('the game is over');
  if(!(opts&&opts.trusted)&&!isLegal(s,a))throw new Error('illegal action '+JSON.stringify(a));
  const events=[];
  const continues=applyAction(s,a,events);
  return{events,continues};
}

const SemunEngine={
  Boss,bossTurn,finaleHead,Finale,
  // playing
  marching,newGame,legalActions,step,botTurn,clone,isLegal,fromSnapshot,act,
  // rule queries
  makeHero,getDests,pawnRange,computeActions,holdsFire,stripReach,applyAttacks,upkeep,spawnRemaining,heldTiles,visible,fireRange,fogFor,sightLimited,inCover,concealed,bushAims,campaignResult,sangTrajectories,sangLineFor,mageRange,
  mergeResultType,elixirCost,freshSprings,SPRING_CAP,SPRING_REFILL,STRIP_MANA,ORDER_BUDGET,
  UPGRADES,UPGRADE_IDS,RECRUIT_COST,ATTACK_PIECES,HEALTH_PIECES,BISHOP_REACH,maxHpOf,hasUpgrade,mineRate,
  // helpers and data
  generateMap,makeRandom,nextRandom,sqName,cheb,geo,STATS,STRATEGIES,THEME_TILES,
};
if(typeof module!=='undefined'&&module.exports)module.exports=SemunEngine;
else root.SemunEngine=SemunEngine;
})(typeof globalThis!=='undefined'?globalThis:this);
