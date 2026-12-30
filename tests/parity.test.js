// Parity tests: drive the original browser game code (loaded by original-game.js)
// and js/engine.js with the same seeds and actions, and require identical state.
// Run: node tests/parity.test.js [seedsPerCase] [sectionNameFilter]
'use strict';
const E=require('../js/engine.js');
const {loadOriginalGame}=require('./original-game.js');

const SEEDS=+process.argv[2]||40;
const FILTER=process.argv[3]||'';
const MAX_ACTIONS=150;
let failures=0,checks=0;

// deep comparison that ignores key order and treats a missing key like undefined
function firstDiff(a,b,path){
  path=path||'$';
  if(a===b)return null;
  if(typeof a!=='object'||typeof b!=='object'||a===null||b===null)return path+': '+JSON.stringify(a)+' (original) vs '+JSON.stringify(b)+' (engine)';
  if(Array.isArray(a)!==Array.isArray(b))return path+': array vs object';
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
    const d=firstDiff(a[k],b[k],path+'.'+k);
    if(d)return d;
  }
  return null;
}
function check(label,orig,engine){
  checks++;
  const d=firstDiff(orig,engine);
  if(d){failures++;if(failures<=10)console.log('  FAIL '+label+'\n       '+d);}
  return !d;
}

const game=loadOriginalGame();
const q=JSON.stringify;

function section(name,fn){
  if(FILTER&&!name.includes(FILTER))return;
  const before=failures,t0=Date.now(),stats={};
  const said=fn(stats);if(said)console.log('     '+said);
  console.log((failures===before?'ok  ':'FAIL')+' '+name+' ('+(Date.now()-t0)+' ms)');
  if(Object.keys(stats).length)console.log('     actions played: '+q(stats));
}

section('piece stats match constants.js',()=>{
  check('STATS',game.get('STATS'),E.STATS);
});

section('the upgrades cost and do the same in js/utils/upgrades.js and engine.js',()=>{
  for(const k of ['UPGRADES','RECRUIT_COST','BISHOP_REACH'])check(k,game.get(k),E[k]);
});

section('map generation and strategy pick match themes.js / ai.js',()=>{
  for(const theme of ['forest','jungle','desert','ocean'])
    for(const mode of ['easy','hard','pvp'])
      for(let seed=1;seed<=SEEDS;seed++){
        game.setRandom(E.makeRandom(seed));
        game.run('campaignLevel=null;COLS=9;ROWS=9;titleTileData=null;mapTheme='+q(theme)+';'
          +'gameMode='+q(mode)+';difficulty='+q(mode)+';pvpActive='+(mode==='pvp')+';pvpRole="host";initGame();');
        const s=E.newGame({seed,theme,difficulty:mode,mode:mode==='pvp'?'pvp':'classic'});
        check(theme+'/'+mode+' seed '+seed,
          {board:game.get('pieces'),tiles:game.get('tileData'),animals:mode==='pvp'?[]:game.get('animals'),strategy:mode==='pvp'?null:game.get('aiStrategy')},
          {board:s.board,tiles:s.tiles,animals:mode==='pvp'?[]:s.animals,strategy:s.strategy});
      }
  game.run('pvpActive=false;');
});

// ── full games ───────────────────────────────────────────────────────────────
// White's actions (and both sides' in PvP) are picked at random from the engine's
// legal actions, then played through the original code's own input handlers.
const LEVELS=game.get('CAMPAIGN_LEVELS');
game.run(`function __snap(){return{board:pieces,tiles:tileData,over,turn,whiteTurnCount,blackTurnCount,scans,meteors,flareTiles,elixir,mineTurns,goldSpent,orderLeft,
  whiteSpawns:spawnHistory.length,blackSpawns:blackSpawnHistory.length,whiteTargets,blackTargets,
  upgrades,research,moved:movedThisTurn,hitBy:blackHitBy,acted:[...blackActed]};}
function __dests(i){const d=getDragDests(i),o={};for(const k of ['move','merge','attack','heal'])o[k]=[...d[k]].sort((a,b)=>a-b);return o;}`,'snapshot');

const sortedDests=d=>({move:[...d.move].sort((a,b)=>a-b),merge:[...d.merge].sort((a,b)=>a-b),attack:[...d.attack].sort((a,b)=>a-b),heal:[...d.heal].sort((a,b)=>a-b)});

function origWinner(o){
  if(!o.over)return null;
  if(game.get('campaignLevel')){const r=game.ctx.checkCampaignWin();return r==='win'?'w':r==='lose'?'b':null;}
  const w=o.board.some(p=>p&&p.color==='w'&&p.type==='king'),b=o.board.some(p=>p&&p.color==='b'&&p.type==='king');
  return !b?'w':!w?'b':null;
}

// half the time prefer anything but a plain move or skip, so merges, heals and sieges get exercised
function choose(acts,pick){
  const special=acts.filter(a=>a.type!=='move'&&a.type!=='skip');
  const pool=special.length&&pick()<0.5?special:acts;
  return pool[Math.floor(pick()*pool.length)];
}

const stats2={};   // how often a bush was aimed at or walked into
// play an engine action through the original game's input handlers, then run its timers
function applyOriginal(a,s){
  const p=a.from!==undefined?s.board[a.from]:null;
  const drop='executeDrop('+a.from+','+a.to+',getDragDests('+a.from+'))';
  if(a.type==='order')game.run('placeOrder('+a.from+','+a.to+','+a.turns+')');
  else if(a.type==='fortify')game.run('fortifyAt('+a.from+')');
  else if(a.type==='scry')game.run('castScry('+a.from+','+a.to+')');
  else if(a.type==='stance')game.run('switchStance('+a.from+')');
  else if(a.type==='whirl')game.run('castWhirl('+a.from+')');
  else if(a.type==='blink')game.run('castBlink('+a.from+','+a.to+')');
  else if(a.type==='meteor')game.run('castMeteor('+a.from+','+a.to+')');
  else if(a.type==='research')game.run('startResearch('+q(a.upgrade)+(a.piece?','+q(a.piece):'')+')');
  else if(a.type==='recruit')game.run('setKingMode('+a.from+','+q(a.piece)+');handleClick('+a.to+')');
  else if(a.type==='spawn')game.run('kingSelected=true;handleClick('+a.to+')');
  else if(a.type==='unsiege')game.run('unsiegePiece('+a.from+')');
  else if(a.type==='skip')game.run('doSkip()');
  else if(p&&p.type==='bishop'&&(a.type==='merge'||a.type==='healLock')){
    // dropping a bishop on a knight opens a Heal / Merge popup
    const n=game.created.length;
    game.run(drop);
    const want=a.type==='merge'?'Merge':'Heal';
    const btn=game.created.slice(n).find(el=>el.tagName==='button'&&String(el.textContent+el.innerHTML).includes(want));
    if(!btn)throw new Error('no '+want+' button in the bishop popup');
    btn.onclick();
  }else if((a.type==='target'||a.type==='move')&&E.bushAims(s,a.from).includes(a.to)){
    // a bush in range: the drop walks in, or strikes whoever is there. The engine can also aim at an empty one it could walk
    // into, which here takes a right-click and a skip
    stats2.bush=(stats2.bush||0)+1;
    if(a.type==='target'&&!s.board[a.to]&&game.run('bushWalkable('+a.from+','+a.to+')'))
      game.run('targetMode=true;targetSrc='+a.from+';handleTargetClick('+a.to+');doSkip()');
    else{
      const n=game.created.length;game.run(drop);
      if(game.created.slice(n).some(el=>el.tagName==='button'&&/Move in|Attack the bush/.test(String(el.textContent+el.innerHTML))))throw new Error('a bush should not ask what to do');
    }
  }else game.run(drop);
  game.flush();
}

// replaces the starting board (in both games) with a random mid-game position: every piece
// tier, wounded pieces, bishops with and without mana, kings anywhere
function scatter(s,seed){
  const pick=E.makeRandom(seed*31+7);
  const types=['pawn','pawn','knight','knight','bishop','bishop','rook','rook','queen','siege','mage'];
  const B=s.board.map(()=>null),free=[];
  for(let i=0;i<B.length;i++)if(!s.blocked[i])free.push(i);
  const take=()=>free.splice(Math.floor(pick()*free.length),1)[0];
  for(const color of ['w','b']){
    B[take()]={type:'king',color,hp:2+Math.floor(pick()*4),maxHp:5};
    const n=5+Math.floor(pick()*8);
    for(let k=0;k<n;k++){
      const type=types[Math.floor(pick()*types.length)];
      const p={type,color,hp:1+Math.floor(pick()*E.STATS[type].maxHp),maxHp:E.STATS[type].maxHp};
      if(type==='bishop'||type==='mage')p.mana=Math.floor(pick()*3);
      if(type==='pawn'&&pick()<0.5)p.firstMove=true;
      if(type==='pawn'&&pick()<0.25){p.fortified=true;p.maxHp=3;p.hp=1+Math.floor(pick()*3);}
      if(type==='siege')p.sieged=true;
      B[take()]=p;
    }
  }
  s.board=B;
  game.set('pieces',B.map(p=>p&&Object.assign({},p)));
  // some Elixir on each side, so a bishop and a rook can become a Mage
  s.elixir={w:Math.floor(pick()*5),b:Math.floor(pick()*5)};
  game.set('elixir',{w:s.elixir.w,b:s.elixir.b});
}

// both sides given some of the upgrades already, so what they do is played as well as the research itself
function grant(s,seed){
  const pick=E.makeRandom(seed*17+3),give=()=>{const o={};for(const id of E.UPGRADE_IDS)if(pick()<0.6){const u=E.UPGRADES[id];if(u.after&&!o[u.after])continue;const l=u.pieces&&u.pieces.filter(p=>p!==o[u.after]);o[id]=l?l[Math.floor(pick()*l.length)]:true;}return o;};
  s.upgrades={w:give(),b:give()};
  game.set('upgrades',JSON.parse(JSON.stringify(s.upgrades)));
}

function playClassic(opts,label,stats){
  game.created.length=0;
  game.setRandom(E.makeRandom(opts.seed));
  let s;
  if(opts.level!==undefined){
    game.run('pvpActive=false;pvpRole=null;startCampaignLevel('+opts.level+');');
    s=E.newGame({seed:opts.seed,level:game.get('campaignLevel'),byHand:{w:true}});   // the level as the skills start it (js/utils/skills.js)
    game.set('mapCheat',!s.fog);
  }else{
    game.run('pvpActive=false;pvpRole=null;campaignLevel=null;COLS=9;ROWS=9;titleTileData=null;mapTheme='+q(opts.theme)+';'
      +'gameMode='+q(opts.difficulty)+';difficulty='+q(opts.difficulty)+';initGame();'
      // the engine doesn't simulate animals yet (a move onto an animal's tile attacks it instead)
      +'animals=[];');
    s=E.newGame({seed:opts.seed,theme:opts.theme,difficulty:opts.difficulty,fog:opts.fog,byHand:{w:true},aiSight:{w:false,b:true},upgrades:opts.upgrades});   // Black is the AI: normal sight (aiSightLimited in js/state.js)
    game.set('mapCheat',!opts.fog);
  }
  // a fresh page starts with these empty; initGame doesn't clear them between games
  game.run('blackActed=new Set();blackHitBy=[];');
  if(opts.scatter)scatter(s,opts.seed);
  if(opts.upgrades)grant(s,opts.seed);
  if(opts.plant)opts.plant(s);
  const pick=E.makeRandom(opts.seed*7919+13);
  for(let n=0;n<MAX_ACTIONS&&!s.over;n++){
    for(let i=0;i<s.board.length;i++)
      if(s.board[i]&&!check(label+': moves of '+E.sqName(s,i)+' before action '+n,game.ctx.__dests(i),sortedDests(E.getDests(s,i))))return;
    if(!check(label+': spawns left before action '+n,game.run('spawnRemaining()'),E.spawnRemaining(s,'w')))return;
    // opts.prefer: always that kind of action when there is one
    const acts=E.legalActions(s),a=(opts.prefer&&acts.find(x=>x.type===opts.prefer))||choose(acts,pick);
    stats[a.type]=(stats[a.type]||0)+1;
    applyOriginal(a,s);
    const ev=E.step(s,a);
    if(!s.over&&s.turn==='b')ev.push(...E.botTurn(s));
    stats.strip=(stats.strip||0)+ev.filter(e=>e.type==='strip').length;   // the bishops' own, as a turn ends
    const o=game.ctx.__snap();
    delete o.turn;
    o.winner=origWinner(o);
    if(!check(label+': after action '+n+' '+q(a),o,{board:s.board,tiles:s.tiles,over:s.over,
      whiteTurnCount:s.turnCount.w,blackTurnCount:s.turnCount.b,whiteSpawns:s.spawns.w,blackSpawns:s.spawns.b,
      whiteTargets:s.targets.w,blackTargets:s.targets.b,moved:s.moved,hitBy:s.hitBy,acted:s.acted,scans:s.scans,meteors:s.meteors,flareTiles:s.flares,
      elixir:s.elixir,mineTurns:s.mineTurns,goldSpent:s.goldSpent,orderLeft:s.orderLeft,upgrades:s.upgrades,research:s.research,winner:s.winner}))return;
  }
}

// PvP: one sandbox plays both clients; each keeps its own turn count and spawn history
function playPvp(opts,label,stats){
  game.created.length=0;
  game.setRandom(E.makeRandom(opts.seed));
  game.run('campaignLevel=null;COLS=9;ROWS=9;titleTileData=null;mapTheme='+q(opts.theme)+';'
    +'gameMode="pvp";difficulty="pvp";pvpActive=true;pvpRole="host";initGame();');
  game.set('mapCheat',!opts.fog);
  const s=E.newGame({seed:opts.seed,theme:opts.theme,mode:'pvp',fog:opts.fog,byHand:true,upgrades:opts.upgrades});
  if(opts.scatter)scatter(s,opts.seed);
  if(opts.plant)opts.plant(s);
  if(opts.upgrades)grant(s,opts.seed);
  const client={w:{whiteTurnCount:0,spawnHistory:[]},b:{whiteTurnCount:0,spawnHistory:[]}};
  const load=c=>{game.set('pvpRole',c==='w'?'host':'guest');game.set('whiteTurnCount',client[c].whiteTurnCount);game.set('spawnHistory',client[c].spawnHistory);};
  const save=c=>{client[c].whiteTurnCount=game.get('whiteTurnCount');client[c].spawnHistory=game.get('spawnHistory');};
  const pick=E.makeRandom(opts.seed*7919+17);
  for(let n=0;n<MAX_ACTIONS*2&&!s.over;n++){
    const mover=s.turn;
    load(mover);
    for(let i=0;i<s.board.length;i++)
      if(s.board[i]&&s.board[i].color===mover&&!check(label+': moves of '+E.sqName(s,i)+' before action '+n,game.ctx.__dests(i),sortedDests(E.getDests(s,i))))return;
    if(!check(label+': spawns left before action '+n,game.run('spawnRemaining()'),E.spawnRemaining(s,mover)))return;
    const a=choose(E.legalActions(s),pick);
    stats[a.type]=(stats[a.type]||0)+1;
    applyOriginal(a,s);
    save(mover);
    stats.strip=(stats.strip||0)+E.step(s,a).filter(e=>e.type==='strip').length;
    // the receiving client runs its start-of-turn upkeep when the state arrives (onPeerData)
    // (also when a meteor has just taken a King: the game is over, but the engine still does that upkeep)
    if(game.get('turn')!==mover){const r=game.get('turn');load(r);game.run('turnUpkeep();landingShots(turn,()=>{})');game.flush();save(r);}
    const o=game.ctx.__snap();
    if(!check(label+': after action '+n+' '+q(a),
      {board:o.board,tiles:o.tiles,over:o.over,turn:o.turn,winner:origWinner(o),
        turns:{w:client.w.whiteTurnCount,b:client.b.whiteTurnCount},spawns:{w:client.w.spawnHistory.length,b:client.b.spawnHistory.length},
        whiteTargets:o.whiteTargets,blackTargets:o.blackTargets,moved:o.moved,elixir:o.elixir,mineTurns:o.mineTurns,goldSpent:o.goldSpent,upgrades:o.upgrades,research:o.research},
      {board:s.board,tiles:s.tiles,over:s.over,turn:s.turn,winner:s.winner,turns:s.turnCount,spawns:s.spawns,
        whiteTargets:s.targets.w,blackTargets:s.targets.b,moved:s.moved,elixir:s.elixir,mineTurns:s.mineTurns,goldSpent:s.goldSpent,upgrades:s.upgrades,research:s.research}))return;
  }
  game.run('pvpActive=false;pvpRole=null;');
}

const THEMES=['forest','jungle','desert','ocean'];
section('pvp games',stats=>{
  for(const theme of THEMES)for(const fog of [false,true])for(let seed=1;seed<=SEEDS;seed++)
    playPvp({seed,theme,fog},'pvp '+theme+(fog?' fog':'')+' seed '+seed,stats);
});
section('pvp games from mid-game positions',stats=>{
  for(const theme of THEMES)for(let seed=1;seed<=SEEDS;seed++)
    playPvp({seed,theme,fog:seed%3===0,scatter:true},'pvp mid-game '+theme+' seed '+seed,stats);
});
section('classic games vs the built-in AI',stats=>{
  for(const theme of THEMES)for(const difficulty of ['easy','hard'])for(const fog of [false,true])for(let seed=1;seed<=SEEDS;seed++)
    playClassic({seed,theme,difficulty,fog},'classic '+theme+' '+difficulty+(fog?' fog':'')+' seed '+seed,stats);
});
section('classic games from mid-game positions',stats=>{
  for(const theme of THEMES)for(const difficulty of ['easy','hard'])for(let seed=1;seed<=SEEDS;seed++)
    playClassic({seed,theme,difficulty,fog:seed%3===0,scatter:true},'classic mid-game '+theme+' '+difficulty+' seed '+seed,stats);
});
// a White bishop with full mana and two Black helmets on its diagonals, in both games (a Strip hardly ever
// comes up in a random position)
function plantStrip(s){
  const g=E.geo(s),B=s.board,free=j=>!B[j]&&!s.blocked[j];
  for(let i=0;i<B.length;i++){
    const r=Math.floor(i/s.cols),c=i%s.cols;
    const diag=[[-1,-1],[-1,1],[1,-1],[1,1]].filter(([dr,dc])=>g.inB(r+dr,c+dc)).map(([dr,dc])=>(r+dr)*s.cols+c+dc).filter(free);
    if(!free(i)||diag.length<2)continue;
    B[i]={type:'bishop',color:'w',hp:2,maxHp:2,mana:2};
    for(const j of diag.slice(0,2))B[j]={type:'pawn',color:'b',hp:3,maxHp:3,fortified:true};
    game.set('pieces',B.map(p=>p&&Object.assign({},p)));
    return;
  }
}
section('a bishop stripping helmets, from mid-game positions',stats=>{
  for(const theme of THEMES)for(let seed=1;seed<=SEEDS;seed++)
    playClassic({seed,theme,difficulty:'easy',fog:false,scatter:true,plant:plantStrip},'strips '+theme+' seed '+seed,stats);
  if(!stats.strip){console.log('     no helmet was stripped');failures++;}
});
section('pvp: a bishop stripping helmets',stats=>{
  for(const theme of THEMES)for(let seed=1;seed<=SEEDS;seed++)
    playPvp({seed,theme,fog:false,scatter:true,plant:plantStrip,upgrades:seed%2===0},'pvp strips '+theme+' seed '+seed,stats);
  if(!stats.strip){console.log('     no helmet was stripped');failures++;}
});
section('upgrades: pvp games',stats=>{
  for(const theme of THEMES)for(let seed=1;seed<=SEEDS;seed++)
    playPvp({seed,theme,fog:seed%2===0,scatter:seed%4>1,upgrades:true},'upgrades pvp '+theme+' seed '+seed,stats);
  for(const t of ['research','recruit'])if(!stats[t]){console.log('     no '+t+' was played');failures++;}
});
section('upgrades: classic games',stats=>{
  for(const theme of THEMES)for(const difficulty of ['easy','hard'])for(let seed=1;seed<=SEEDS;seed++)
    playClassic({seed,theme,difficulty,fog:seed%2===0,scatter:seed%4>1,upgrades:true},'upgrades classic '+theme+' '+difficulty+' seed '+seed,stats);
  for(const t of ['research','recruit'])if(!stats[t]){console.log('     no '+t+' was played');failures++;}
});
section('upgrades: a bishop stripping helmets',stats=>{
  for(const theme of THEMES)for(let seed=1;seed<=SEEDS;seed++)
    playClassic({seed,theme,difficulty:'easy',fog:false,scatter:true,plant:plantStrip,upgrades:true},'upgrades strips '+theme+' seed '+seed,stats);
  if(!stats.strip){console.log('     no helmet was stripped');failures++;}
});
section('campaign levels vs the campaign AI',stats=>{
  for(let level=0;level<LEVELS.length;level++){
    // botTurn has no scripted AI, so its levels (Chapter 4) are played here against the hunter: their boards, Gold
    // and upgrades are what is compared. tests/netai.test.js plays them with the enemy King's own moves.
    const enemy=LEVELS[level].enemy;
    if(enemy==='master')LEVELS[level].enemy='hunter';
    for(let seed=1;seed<=SEEDS;seed++)playClassic({seed,level},'campaign level '+(level+1)+' seed '+seed,stats);
    // again with the skills of each branch, and with all of them
    const tree=game.get('SKILL_TREE').map(b=>b.skills.map(x=>x.id));
    [...tree,tree.flat()].forEach((have,k)=>{
      game.run('skillsLearned=()=>'+q(have)+';');
      for(let seed=1;seed<=Math.ceil(SEEDS/10);seed++)playClassic({seed:seed+100*k,level},'campaign level '+(level+1)+' with '+have.length+' skills, seed '+seed,stats);
    });
    game.run('skillsLearned=()=>[];');
    // and on Normal (js/utils/easy.js), without skills and with all of them
    game.run('easyPicked=()=>true;');
    [[],tree.flat()].forEach((have,k)=>{
      game.run('skillsLearned=()=>'+q(have)+';');
      for(let seed=1;seed<=Math.ceil(SEEDS/5);seed++)playClassic({seed:seed+500*(k+1),level},'campaign level '+(level+1)+' on Normal with '+have.length+' skills, seed '+seed,stats);
    });
    // and on Brutal (js/utils/hard.js), with none, with the Army, with the Hero and with everything
    if(game.run('!!HARD['+level+']')){
      game.run('hardPicked=()=>true;hardOpen=()=>true;');
      [[],tree[1],tree[2],tree.flat()].forEach((have,k)=>{
        game.run('skillsLearned=()=>'+q(have)+';');
        for(let seed=1;seed<=Math.ceil(SEEDS/5);seed++)playClassic({seed:seed+700*(k+1),level},'campaign level '+(level+1)+' on Brutal with '+have.length+' skills, seed '+seed,stats);
      });
      game.run('hardPicked=()=>false;');
    }
    game.run('skillsLearned=()=>[];easyPicked=()=>false;');
    LEVELS[level].enemy=enemy;
  }
});
// Chapter 3's enemies go for whoever stands on the goal (js/utils/press-goal.js): a strong piece of every kind there, so
// that they press it for many turns. White keeps skipping, or moves at random like everywhere else.
section('Chapter 3: a strong piece on the goal',stats=>{
  for(let level=0;level<LEVELS.length;level++)if(LEVELS[level].toGoal)for(const prefer of['skip',undefined])for(let seed=1;seed<=SEEDS;seed++)
    playClassic({seed,level,prefer,plant:s=>{
      const type=['pawn','knight','bishop','rook','queen','paladin','guardian'][seed%7],h=E.STATS[type].maxHp+6,goals=LEVELS[level].squares,[r,c]=goals[seed%goals.length];
      const p={type,color:'w',hp:h,maxHp:h};if(type==='bishop')p.mana=2;
      s.board[r*s.cols+c]=p;
      game.set('pieces',s.board.map(p=>E.copyPiece?E.copyPiece(p):JSON.parse(JSON.stringify(p))));
    }},'the goal held, level '+(level+1)+' seed '+seed,stats);
});
// The monsters (js/utils/boss-rules.js), each against a full army of White's, so that they live through all their
// patterns, are hit by every kind of piece (the Paladin's lance and the meteor too) and often fall.
section('the monsters, against every kind of piece',stats=>{
  const SEA=[];for(let c=0;c<8;c++)SEA.push([0,c,'sea'],[1,c,'sea']);
  const stages=[
    {cols:7,rows:7,theme:'desert',obstacles:[[2,1],[2,5],[4,2],[4,4]],black:[{type:'mummy',r:1,c:3},{type:'knight',r:0,c:0}]},
    {cols:7,rows:7,theme:'forest',obstacles:[[2,1],[4,4]],black:[{type:'warden',r:0,c:3},{type:'rook',r:0,c:0}]},
    {cols:7,rows:7,theme:'jungle',obstacles:[[3,3]],black:[{type:'beast',r:0,c:3},{type:'knight',r:0,c:0}]},
    {cols:8,rows:8,theme:'ocean',obstacles:[[3,2],[4,5]],tiles:SEA,black:[{type:'kraken',r:0,c:3,lairs:[[0,3],[1,6],[1,1]]},{type:'rook',r:2,c:7}]}];
  let fell=0,cycles=0;
  for(const st of stages){
    const level=LEVELS.push(Object.assign({id:LEVELS.length,name:'x',desc:'',allowSpawn:true,spawnLimit:4,elixir:4,turnLimit:60,winType:'slay',goal:'x',white:[{type:'king',r:st.rows-1,c:3}]},st))-1;
    for(const mapCheatDefault of[true,false])for(let seed=1;seed<=SEEDS*2;seed++){
      LEVELS[level].mapCheatDefault=mapCheatDefault;
      let last=null;
      playClassic({seed,level,plant:s=>{
        const pick=E.makeRandom(seed*13+5),free=s.board.map((p,i)=>i).filter(i=>!s.board[i]&&!s.blocked[i]);
        for(let k=0;k<9;k++){
          const type=['pawn','knight','bishop','rook','queen','siege','mage','paladin','guardian'][Math.floor(pick()*9)],h=E.STATS[type].maxHp+2;
          const p={type,color:'w',hp:h,maxHp:h};
          if(type==='bishop'||type==='mage')p.mana=2;
          if(type==='siege')p.sieged=true;
          s.board[free.splice(Math.floor(pick()*free.length),1)[0]]=p;
        }
        game.set('pieces',s.board.map(p=>E.copyPiece?E.copyPiece(p):JSON.parse(JSON.stringify(p))));
        last=s;
      }},'monster '+st.black[0].type+' seed '+seed,stats);
      if(last&&last.winner==='w')fell++;
      if(last&&last.turnCount.b>=12)cycles++;
    }
    LEVELS.pop();
  }
  if(!fell||!cycles){console.log('     '+fell+' monsters fell, '+cycles+' games went round every pattern');failures++;}
  return fell+' monsters fell, '+cycles+' games went round every pattern';
});
// The last stage (js/utils/finale-rules.js): as it is, and with his King about to fall, so that the mirror breaks and the
// Mirror King is fought himself. Strong pieces of White's stand by him, and he often falls for good.
section('the last stage, both halves',stats=>{
  const level=LEVELS.findIndex(l=>l.finale&&l.finale.hp);let broke=0,fell=0,walls=0;
  for(let seed=1;seed<=SEEDS*3;seed++){
    let last=null;
    playClassic({seed,level,plant:s=>{
      last=s;if(seed%3===0)return;
      const pick=E.makeRandom(seed*17+3);
      s.board.forEach((p,i)=>{if(p&&p.color==='b'&&p.type==='king')p.hp=1;else if(p&&p.color==='b'&&p.type!=='pawn'&&pick()<.7)s.board[i]=null;else if(p&&p.color==='w'){p.hp+=12;p.maxHp+=12;}});
      const free=s.board.map((p,i)=>i).filter(i=>i<33&&!s.board[i]&&!s.blocked[i]);
      for(let k=0;k<6;k++)s.board[free.splice(Math.floor(pick()*free.length),1)[0]]={type:['queen','rook','knight'][k%3],color:'w',hp:20,maxHp:20};
      game.set('pieces',s.board.map(p=>E.copyPiece?E.copyPiece(p):JSON.parse(JSON.stringify(p))));
    }},'finale seed '+seed,stats);
    if(last.wave)broke++;
    if(last.wave&&last.winner==='w')fell++;
    if(last.turnCount.b>=12)walls++;
  }
  if(!broke||!fell||!walls){console.log('     the mirror broke '+broke+' times, he fell '+fell+' times, '+walls+' long games');failures++;}
  return 'the mirror broke '+broke+' times, he fell '+fell+' times, '+walls+' long games';
});
// Pip's Powers (js/utils/hero-rules.js): heroes with every mix of them, in the thick of random positions
section('a hero with the Powers, from mid-game positions',stats=>{
  const flags=['sword','captain','stance','pierce','far','cleave','smash','crash','blink','quick','swap'];let mixed=0;
  for(const fog of[false,true])for(const theme of THEMES)for(let seed=1;seed<=SEEDS;seed++)
    playClassic({seed:seed+900,theme,difficulty:'easy',fog,scatter:true,plant:s=>{
      const pick=E.makeRandom(seed*41+(fog?5:9));
      s.board.forEach((p,i)=>{
        if(!p||p.color!=='w'||p.type!=='pawn'||p.fortified)return;
        const hero={hp:6,shield:false};mixed++;
        for(const f of flags)if(pick()<(f==='captain'?.2:.6))hero[f]=true;
        E.makeHero(p,hero);
      });
      game.set('pieces',JSON.parse(JSON.stringify(s.board)));
    }},'powers '+theme+' seed '+seed,stats);
  if(!mixed||!stats.blink||!stats.stance){console.log('     no hero blinked or changed stance');failures++;}
  return mixed+' heroes';
});
// Pip alone against the swarm (js/utils/swarm-rules.js): everyone moves at once, and the Whirlwind
section('the swarm, and the Whirlwind',stats=>{
  const at=LEVELS.findIndex(l=>l.swarm);
  for(let seed=1;seed<=SEEDS*3;seed++)playClassic({seed,level:at,prefer:seed%2?'whirl':undefined},'swarm seed '+seed,stats);
  for(let seed=1;seed<=SEEDS*2;seed++)playClassic({seed,level:at,prefer:'whirl',plant:s=>{   // tough enough to meet every wave
    s.board.forEach(p=>{if(p&&p.hero){p.hp=p.maxHp=60;p.hero=Object.assign({},p.hero,seed%2?{}:{pierce:true,far:true,cleave:true,smash:true,crash:true,quick:true});}});game.set('pieces',JSON.parse(JSON.stringify(s.board)));
  }},'swarm, long, seed '+seed,stats);
  if(!stats.whirl){console.log('     no Whirlwind');failures++;}
});
// the camp by night (js/utils/guard-rules.js): the guards on their beats, the Gold picked up, the whole camp awake, and out
section('Pip Powers: the camp and its Gold, the bridge and the way home',stats=>{
  const at=LEVELS.findIndex(l=>l.loot);let held=0,won=0,pip=null;
  for(const l of [at,at+1,at+2])for(let seed=1;seed<=SEEDS;seed++)playClassic({seed,level:l},LEVELS[l].name+' seed '+seed,stats);
  for(let seed=1;seed<=SEEDS*2;seed++){
    // tough, and on the Gold's square until Black has moved, beside it, or with it already and beside the way out
    playClassic({seed,level:at,prefer:seed%4===1?'skip':undefined,plant:s=>{
      const i=s.board.findIndex(p=>p&&p.hero),p=s.board[i],to=seed%4===1?1*s.cols+3:seed%2?2*s.cols+3:6*s.cols+1;
      s.board[i]=null;p.hp=p.maxHp=40;if(!(seed%2))p.loot=true;s.board[to]=pip=p;
      game.set('pieces',s.board.map(q=>E.copyPiece?E.copyPiece(q):JSON.parse(JSON.stringify(q))));
    }},'the Gold seed '+seed,stats);
    if(seed%2&&pip.loot)held++;   // also when he fell later
    if(game.run('over&&checkCampaignWin()==="win"'))won++;
  }
  if(!held||!won){console.log('     the Gold was never fetched ('+held+') or carried out ('+won+')');failures++;}
  return held+' fetched it, '+won+' out with it';
});
// Reinforcements (`reinforce`, level 1): each time the board is clear the next wave comes in, and holds its fire that
// turn. A White pawn that only waits strikes each pawn as it steps in, until the last one, which moves by Delay
// (delayAI): that one lands and fires in one turn, unless White's own order brings it in beside the landing square.
section('level 1: a pawn, two pawns, then one that moves by Delay',stats=>{
  for(let seed=1;seed<=SEEDS;seed++){
    playClassic({seed,level:0,prefer:'skip'},'reinforcements seed '+seed,stats);
    for(const answer of [false,true]){
      const s=E.newGame({seed,level:LEVELS[0]}),came=[];
      while(!s.over){
        if(s.turn==='b'){const ev=E.botTurn(s).filter(e=>e.type==='enter').map(e=>e.to);if(ev.length)came.push(ev);continue;}
        const d=s.board.findIndex(p=>p&&p.delay),w=s.board.findIndex(p=>p&&p.color==='w'),to=d>=0&&s.board[d].order?s.board[d].order.to:-1;
        const order=answer&&to>=0&&E.cheb(s,d,w)>1&&E.legalActions(s).find(a=>a.type==='order'&&E.pawnRange(s,a.to).includes(to));
        E.step(s,order||{type:'skip'});
      }
      checks++;
      const got={winner:s.winner,came},want={winner:answer?'w':'b',came:[[4,14],[9]]};
      if(q(got)!==q(want)){failures++;console.log('  FAIL reinforcements seed '+seed+(answer?' answered':' waiting')+': '+q(got)+' (got) vs '+q(want)+' (wanted)');}
    }
  }
});
// A level's last turn: White's turn count reaches turnLimit as the turn ends, and the volley that follows
// fires in full before the deadline is judged (checkCampaignWin / campaignResult, midTurn) — it used to stop
// at its first kill, losing a level the rest of the volley would have won. Each case plants its board on
// level 11 (destroy_all, 5x9) one turn short of the limit, and White skips. want: the winner; left: Black
// pieces still standing when it is over.
const LAST_TURN=[
  {name:'two pawns, one kill each',want:'w',left:0,pieces:[['pawn','w',4,0],['pawn','w',4,4],['pawn','b',3,1],['pawn','b',3,3]]},
  {name:"a Guardian's shot down a file of three",want:'w',left:0,pieces:[['guardian','w',4,0],['pawn','b',3,0],['pawn','b',2,0],['pawn','b',1,0]]},
  {name:"a Siege's shell and its splash",want:'w',left:0,pieces:[['siege','w',4,0,{sieged:true}],['pawn','b',2,0],['pawn','b',1,0],['pawn','b',2,1]]},
  {name:'a full volley that leaves one standing',want:'b',left:1,pieces:[['guardian','w',4,0],['pawn','b',3,0],['pawn','b',2,0],['pawn','b',1,0],['pawn','b',0,4]]},
];
section('the last turn of a campaign level fires its whole volley',stats=>{
  const level=4,last=LEVELS[level].turnLimit-1;
  for(const c of LAST_TURN){
    let s;
    const plant=st=>{
      s=st;
      const B=s.board.map(()=>null);
      for(const[type,color,r,col,extra]of c.pieces)B[r*s.cols+col]=Object.assign({type,color,hp:E.STATS[type].hp,maxHp:E.STATS[type].maxHp},extra);
      s.board=B;
      game.set('pieces',B.map(p=>p&&Object.assign({},p)));
      s.turnCount.w=last;game.set('whiteTurnCount',last);
    };
    playClassic({seed:1,level,plant,prefer:'skip'},'last turn: '+c.name,stats);
    // both games already agree (playClassic); this is what they must agree on
    checks++;
    const got={over:s.over,winner:s.winner,turn:s.turnCount.w,left:s.board.filter(p=>p&&p.color==='b').length};
    const want={over:true,winner:c.want,turn:last+1,left:c.left};
    if(q(got)!==q(want)){failures++;console.log('  FAIL last turn: '+c.name+'\n       '+q(got)+' (got) vs '+q(want)+' (wanted)');}
  }
});

console.log('\n'+(checks-failures)+'/'+checks+' checks passed');
console.log('bushes aimed at or walked into: '+(stats2.bush||0));
process.exit(failures?1:0);
