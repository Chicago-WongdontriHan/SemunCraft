// Checks js/netai.js, which applies a trained network's moves for Black to the browser game.
// Plays Single Player games where White's moves go through the game's own input handlers and
// Black's through netai.js (random legal moves stand in for the network), and requires the
// game to match js/engine.js after every turn. Run: node tests/netai.test.js [games]
'use strict';
const E=require('../js/engine.js');
const S=require('../rl/scripted.js');
const {loadOriginalGame}=require('./original-game.js');

const GAMES=+process.argv[2]||60;
const MAX_ACTIONS=150;
let failures=0,checks=0;

// deep comparison that ignores key order and treats a missing key like undefined
function firstDiff(a,b,path){
  path=path||'$';
  if(a===b)return null;
  if(typeof a!=='object'||typeof b!=='object'||a===null||b===null)return path+': '+JSON.stringify(a)+' (game) vs '+JSON.stringify(b)+' (engine)';
  if(Array.isArray(a)!==Array.isArray(b))return path+': array vs object';
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
    const d=firstDiff(a[k],b[k],path+'.'+k);
    if(d)return d;
  }
  return null;
}
function check(label,game,engine){
  checks++;
  const d=firstDiff(game,engine);
  if(d){failures++;if(failures<=10)console.log('  FAIL '+label+'\n       '+d);}
  return !d;
}

const game=loadOriginalGame({extraScripts:['js/engine.js','rl/encoding.js','js/nn.js','rl/scripted.js','js/netai.js']});
const q=JSON.stringify;
game.run(`function __snap(){return{board:pieces,tiles:tileData,over,whiteTurnCount,blackTurnCount,
  whiteSpawns:spawnHistory.length,blackSpawns:blackSpawnHistory.length,whiteTargets,blackTargets,
  hitBy:blackHitBy,acted:[...blackActed],upgrades,research,elixir,goldSpent};}`,'snapshot');
// Black's "network": a random legal move, reported so the engine can play the same one
const blackMoves=[];
game.ctx.__record=a=>blackMoves.push(JSON.parse(JSON.stringify(a)));
game.run('__realChoose=netAiChoose;','keep');   // the real one, for the networks of both encodings below
game.run('netAiChoose=function(state){const acts=SemunEngine.legalActions(state),a=acts[__pick(acts.length)];__record(a);return a;};','choose');

// half the time prefer anything but a plain move or skip, so merges, heals and sieges get exercised
function choose(acts,pick){
  const special=acts.filter(a=>a.type!=='move'&&a.type!=='skip');
  const pool=special.length&&pick()<0.5?special:acts;
  return pool[Math.floor(pick()*pool.length)];
}

// play a White action through the game's input handlers, then run its timers (and Black's turn)
function applyOriginal(a,s){
  const p=a.from!==undefined?s.board[a.from]:null;
  const drop='executeDrop('+a.from+','+a.to+',getDragDests('+a.from+'))';
  if(a.type==='order')game.run('placeOrder('+a.from+','+a.to+','+a.turns+')');
  else if(a.type==='fortify')game.run('fortifyAt('+a.from+')');
  else if(a.type==='scry')game.run('castScry('+a.from+','+a.to+')');
  else if(a.type==='meteor')game.run('castMeteor('+a.from+','+a.to+')');
  else if(a.type==='research')game.run('startResearch('+q(a.upgrade)+(a.piece?','+q(a.piece):'')+')');
  else if(a.type==='recruit')game.run('setKingMode('+a.from+','+q(a.piece)+');handleClick('+a.to+')');
  else if(a.type==='spawn')game.run('kingSelected=true;handleClick('+a.to+')');
  else if(a.type==='unsiege')game.run('unsiegePiece('+a.from+')');
  else if(a.type==='skip')game.run('doSkip()');
  else if(p&&p.type==='bishop'&&(a.type==='merge'||a.type==='healLock')){
    const n=game.created.length;
    game.run(drop);
    const want=a.type==='merge'?'Merge':'Heal';
    const btn=game.created.slice(n).find(el=>el.tagName==='button'&&String(el.textContent+el.innerHTML).includes(want));
    if(!btn)throw new Error('no '+want+' button in the bishop popup');
    btn.onclick();
  }else if((a.type==='target'||a.type==='move')&&E.bushAims(s,a.from).includes(a.to)){
    // a bush in range: the drop walks in, or strikes whoever is there. The engine can also aim at an empty one it could walk
    // into, which here takes a right-click and a skip
    if(a.type==='target'&&!s.board[a.to]&&game.run('bushWalkable('+a.from+','+a.to+')'))
      game.run('targetMode=true;targetSrc='+a.from+';handleTargetClick('+a.to+');doSkip()');
    else{
      const n=game.created.length;game.run(drop);
      if(game.created.slice(n).some(el=>el.tagName==='button'&&/Move in|Attack the bush/.test(String(el.textContent+el.innerHTML))))throw new Error('a bush should not ask what to do');
    }
  }else game.run(drop);
  game.flush();
}

const stats={},t0=Date.now();
game.run('easyPicked=()=>false;');   // the stages as they are written, 'Hard' on screen; Normal is the default (js/utils/easy.js)
// the campaign's levels whose King the scripted AI plays (Chapter 4), a few games each, then the regular games
const LEVELS=game.get('CAMPAIGN_LEVELS'),KINGS=LEVELS.map((lv,i)=>i).filter(i=>LEVELS[i].enemy==='master'),LEVEL_GAMES=8*KINGS.length;
for(let n=-LEVEL_GAMES;n<GAMES;n++){
  const level=n<0?KINGS[-n%KINGS.length]:-1;
  const seed=n<0?1000-n:n+1,theme=['forest','jungle','desert','ocean'][(n+800)%4],difficulty=n<0?'campaign':['easy','medium','hard','trained','rush','strip','guardians','master'][n%8],fog=n<0?LEVELS[level].mapCheatDefault===false:n%4===0;
  game.created.length=0;
  game.setRandom(E.makeRandom(seed));
  const pickBlack=E.makeRandom(seed*104729+7);
  game.ctx.__pick=k=>Math.floor(pickBlack()*k);
  if(n<0)game.run('pvpActive=false;pvpRole=null;startCampaignLevel('+level+');animals=[];blackActed=new Set();blackHitBy=[];');
  else game.run('pvpActive=false;pvpRole=null;campaignLevel=null;COLS=9;ROWS=9;titleTileData=null;mapTheme='+q(theme)+';'
    +'gameMode='+q(difficulty)+';difficulty='+q(difficulty)+';initGame();animals=[];blackActed=new Set();blackHitBy=[];'
    // the "network" counts as loaded, so Black moves without loading anything (Master has none to load)
    +'if(NETAI_LEVELS['+q(difficulty)+'].model)netAiNets[NETAI_LEVELS['+q(difficulty)+'].model]={};');
  game.set('mapCheat',!fog);
  const s=n<0?E.newGame({seed,level:LEVELS[level],byHand:{w:true}}):E.newGame({seed,theme,difficulty:difficulty==='easy'?'easy':'hard',fog,byHand:{w:true},aiSight:{w:false,b:true},upgrades:true});   // Black's attacks reach only what it sees (aiSightLimited)
  const pick=E.makeRandom(seed*7919+13);
  for(let k=0;k<MAX_ACTIONS&&!s.over;k++){
    const a=choose(E.legalActions(s),pick);
    stats[a.type]=(stats[a.type]||0)+1;
    blackMoves.length=0;
    applyOriginal(a,s);
    E.step(s,a);
    for(const b of blackMoves){
      if(s.over)break;
      stats['Black '+b.type]=(stats['Black '+b.type]||0)+1;
      E.step(s,b);
    }
    if(!check('game '+seed+' ('+difficulty+(fog?', fog':'')+') after White '+q(a)+' and Black '+q(blackMoves),game.ctx.__snap(),
      {board:s.board,tiles:s.tiles,over:s.over,whiteTurnCount:s.turnCount.w,blackTurnCount:s.turnCount.b,
        whiteSpawns:s.spawns.w,blackSpawns:s.spawns.b,whiteTargets:s.targets.w,blackTargets:s.targets.b,hitBy:s.hitBy,acted:s.acted,upgrades:s.upgrades,research:s.research,elixir:s.elixir,goldSpent:s.goldSpent}))break;
  }
}

console.log((failures?'FAIL':'ok  ')+' '+GAMES+' games and '+LEVEL_GAMES+' campaign ones through netai.js ('+(Date.now()-t0)+' ms); moves played: '+q(stats));

// The real netAiChoose plays a network in the encoding its meta names (models exported before the meta
// said are encoding 1): small random networks of each shape stand in for trained ones here.
function randomModel(version,seed){
  const L=require('../rl/encoding.js').LAYOUTS[version],w=4,rnd=E.makeRandom(seed),shapes=[
    ['stem.weight',[w,L.channels,3,3]],['stem.bias',[w]],
    ['body.0.conv1.weight',[w,w,3,3]],['body.0.conv1.bias',[w]],['body.0.conv2.weight',[w,w,3,3]],['body.0.conv2.bias',[w]],
    ['cell_logits.weight',[L.slots,w,1,1]],['cell_logits.bias',[L.slots]],['skip_logit.weight',[1,w]],['skip_logit.bias',[1]]];
  const n=shapes.reduce((a,[,s])=>a+s.reduce((x,y)=>x*y,1),0),data=new Float32Array(n);
  for(let i=0;i<n;i++)data[i]=(rnd()-.5)*2;
  const meta=version===1?{grid:11}:{grid:11,encoding:version,onBoard:L.onBoard};
  return{meta,dtype:'float32',tensors:shapes,data:Buffer.from(data.buffer).toString('base64')};
}
{
  const before=failures,kinds={1:{},2:{},3:{}};
  game.ctx.atob=atob;   // the page's own base64 decoder, which js/nn.js uses in a browser
  for(const version of [1,2,3]){
    game.ctx.__model=randomModel(version,version*31);
    game.run('netAiNets.test'+version+'=SemunNet.load(__model);NETAI_LEVELS.test'+version+'={model:"test'+version+'",temperature:1};');
    const choose=(s)=>game.ctx.__realChoose(s,'test'+version);
    const pick=E.makeRandom(version);
    for(let g=0;g<6;g++){
      const s=E.newGame({seed:500+g,mode:'classic',theme:['forest','jungle','desert','ocean'][g%4],aiSight:{w:false,b:true},maxTurns:160});
      while(!s.over){
        let a;
        if(s.turn==='b'){a=choose(s);checks++;if(!a||!E.isLegal(s,a)){failures++;console.log('  FAIL encoding '+version+': the network chose '+q(a));break;}kinds[version][a.type]=(kinds[version][a.type]||0)+1;}
        else{const acts=E.legalActions(s);a=acts[Math.floor(pick()*acts.length)];}
        E.step(s,a);
      }
    }
  }
  for(const t of ['order','scry','fortify','meteor'])if(kinds[1][t]){failures++;console.log('  FAIL an encoding 1 network played '+t);}
  if(!kinds[2].order){failures++;console.log('  FAIL an encoding 2 network never gave an order');}
  if(!kinds[3].order){failures++;console.log('  FAIL an encoding 3 network never gave an order');}
  console.log((failures===before?'ok  ':'FAIL')+' the real netAiChoose plays each network in its own encoding: v1 '+q(kinds[1])+', v2 '+q(kinds[2])+', v3 '+q(kinds[3]));
}

{
  // a campaign level's King plays the strategy the level names, exactly as rl/scripted.js would
  const before=failures;let n=0;
  for(const level of KINGS){
    const s=E.newGame({seed:level,level:LEVELS[level]}),pick=E.makeRandom(level);
    game.run('startCampaignLevel('+level+')');
    for(let k=0;k<16&&!s.over;k++){
      let a;
      if(s.turn==='b'){
        a=game.ctx.__realChoose(s,'master');n++;checks++;
        const want=S.chooseAction(E.clone(s),{profile:LEVELS[level].strategy});
        if(q(a)!==q(want)){failures++;console.log('  FAIL level '+(level+1)+': its King chose '+q(a)+', the scripted AI '+q(want));break;}
      }else{const acts=E.legalActions(s);a=acts[Math.floor(pick()*acts.length)];}
      E.step(s,a);
    }
  }
  game.run('campaignLevel=null');
  console.log((failures===before?'ok  ':'FAIL')+' the campaign\'s Kings play their levels\' strategies ('+n+' moves)');
}

{
  // Master (rl/scripted.js): no model to load, and the same move the Node-side bot would choose
  const before=failures;
  if(game.get('NETAI_LEVELS.trained.model')!=='trained'){failures++;console.log('  FAIL NETAI_LEVELS.trained does not point at models/trained.js');}
  if(game.get('NETAI_LEVELS.rush.model')!=='rush'){failures++;console.log('  FAIL NETAI_LEVELS.rush does not point at models/rush.js');}
  if(game.get('NETAI_LEVELS.strip.model')!=='strip'){failures++;console.log('  FAIL NETAI_LEVELS.strip does not point at models/strip.js');}
  if(game.get('NETAI_LEVELS.guardians.model')!=='guardians'){failures++;console.log('  FAIL NETAI_LEVELS.guardians does not point at models/guardians.js');}
  if(game.get('NETAI_LEVELS.master.model')!=null){failures++;console.log('  FAIL NETAI_LEVELS.master should have no model (it is the scripted AI)');}
  // it plays one strategy a game (drawn on its first move, cleared by initGame's netAiResetProfile), and
  // under that strategy chooses exactly what rl/scripted.js would
  let n=0;const seen=new Set();
  for(let seed=1;seed<=8;seed++){
    const s=E.newGame({seed,mode:'classic',theme:['forest','jungle','desert','ocean'][seed%4],aiSight:{w:false,b:true},maxTurns:120});
    const pick=E.makeRandom(seed);
    game.run('netAiResetProfile()');
    let profile=null;
    while(!s.over){
      let a;
      if(s.turn==='b'){
        a=game.ctx.__realChoose(s,'master');n++;
        const now=game.get('netAiProfile');
        if(!profile)profile=now;
        else if(now!==profile){failures++;console.log('  FAIL seed '+seed+': Master changed strategy mid-game');break;}
        const want=S.chooseAction(E.clone(s),{profile});
        if(JSON.stringify(a)!==JSON.stringify(want)){failures++;console.log('  FAIL Master chose '+q(a)+', the scripted AI itself chose '+q(want));break;}
      }else{const acts=E.legalActions(s);a=acts[Math.floor(pick()*acts.length)];}
      E.step(s,a);
    }
    if(profile)seen.add(profile.name);
  }
  if(seen.size<2){failures++;console.log('  FAIL eight games all drew the same strategy: '+[...seen].join(', '));}
  console.log((failures===before?'ok  ':'FAIL')+' Master plays exactly what rl/scripted.js chooses ('+n+' moves), one strategy a game ('+[...seen].join(', ')+')');
}
console.log('\n'+(checks-failures)+'/'+checks+' checks passed');
process.exit(failures?1:0);
