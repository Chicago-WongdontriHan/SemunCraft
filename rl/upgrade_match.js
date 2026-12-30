// ── SEMUNCRAFT UPGRADE MATCHES ───────────────────────────────────────────────
// Measures the seven upgrades (js/engine.js's UPGRADES) with the scripted AI
// (Master, rl/scripted.js) and the Rush network (models/rush.js), in the single-player turn order, every side
// on normal sight, 300 turns to a draw — games spread over worker threads.
//
//   node rl/upgrade_match.js mirror [--games 24] [--strategies a,b] [--upgrades x,y] [--threads 24] [--out f.jsonl]
//       Price check. Master against Master, both on the same strategy (drawn once a game): side A opens with one
//       upgrade (researched the first turn it can pay for it, and no other), side B never researches. `none`
//       is the control, neither researching. Each seed is played twice, A as White and A as Black, so
//       --games 24 is 48 games a cell. Reports A's score (a win 1, a draw ½).
//   node rl/upgrade_match.js rush [--games 12] [--variants none,free,attack,...] ...
//       Rush (encoding 3, temperature 0.5, as in the game; it can't research) against Master, each seed with
//       Rush as White and as Black. Variants: `none` (no upgrades: today's game), `free` (Master researches
//       whatever its strategy leans to, UPGRADE_VALUE × `up` in rl/scripted.js), or one upgrade Master opens with.
//       Reports Master's wins, draws and losses. `all` (either mode) is an upper bound: side A starts the game with
//       all seven upgrades, free and ready.
//   node rl/upgrade_match.js nets [--nets strip,guardians,trained] [--variants none,all,deepMine,...] ...
//       A trained network (encoding 3: it can't research or recruit, but it plays with whatever it is given) against
//       Rush. Side A is given the upgrades free from turn 1: `all` of them, or the one named. Shows what the
//       upgrades do in the hands of a network that already builds the units they help (Strip's bishops,
//       Guardians' Rooks, Trained's knights). Reports side A's wins, draws and losses.
//   --price masonry=2/0/5[,attack=2/0/4]   try other prices, gold/elixir/turns, without editing js/engine.js
//   --max-turns 300                       the draw: both sides' turns together, as the engine and training count
//                                         them (300 = 150 turns a side, what AI vs AI and training use)
'use strict';
const path=require('path'),fs=require('fs');
const {Worker,isMainThread,parentPort,workerData}=require('worker_threads');
const E=require('../js/engine.js');
const S=require('./scripted.js');

const RUSH_TEMPERATURE=.5;
const FIRST_IDS=E.UPGRADE_IDS.filter(id=>!E.UPGRADES[id].after);   // a second pick can't be opened with

if(isMainThread)main();
else runWorker();

function main(){
  const args=parseArgs(process.argv.slice(2));
  const mode=args._[0];
  if(!['mirror','rush','nets'].includes(mode)){console.log('usage: node rl/upgrade_match.js mirror|rush|nets [options] (see the top of the file)');process.exit(1);}
  // (in `nets` the rows are networks, not Master's strategies)
  const strategies=mode==='nets'?(args.nets||'strip,guardians,trained').split(','):args.strategies?args.strategies.split(','):S.PROFILE_NAMES;
  const games=+(args.games||(mode==='mirror'?24:12));
  const variants=mode==='mirror'?['none',...(args.upgrades?args.upgrades.split(','):FIRST_IDS)]
    :(args.variants?args.variants.split(','):mode==='nets'?['none','all',...FIRST_IDS]:['none','free',...FIRST_IDS]);
  const jobs=[];
  for(const strategy of strategies)for(const variant of variants)for(let g=0;g<games;g++)for(const aColor of ['w','b'])
    jobs.push({mode,strategy,variant,seed:1000+g,aColor,maxTurns:+(args['max-turns']||300)});
  const threads=Math.min(+(args.threads||24),jobs.length);
  const out=args.out||path.join(__dirname,'..','upgrade_match_'+mode+'.jsonl');
  const prices=parsePrices(args.price);
  console.log(mode+': '+jobs.length+' games ('+strategies.length+' strategies × '+variants.length+' variants × '+games
    +' seeds × 2 colours) on '+threads+' threads, a draw at '+jobs[0].maxTurns+' turns together → '+out);
  applyPrices(prices);
  console.log('prices: '+E.UPGRADE_IDS.map(id=>{const u=E.UPGRADES[id];return id+' '+u.gold+' Gold'+(u.elixir?' + '+u.elixir+' Elixir':'')+', '+u.turns+' turns';}).join('; '));
  const results=[],t0=Date.now();
  let next=0,done=0;
  const stream=fs.createWriteStream(out);
  for(let k=0;k<threads;k++){
    const w=new Worker(__filename,{workerData:{prices}});
    const feed=()=>{if(next<jobs.length)w.postMessage(jobs[next++]);else w.postMessage(null);};
    w.on('message',r=>{
      results.push(r);stream.write(JSON.stringify(r)+'\n');
      if(++done%50===0)console.log('  '+done+'/'+jobs.length+' ('+((Date.now()-t0)/1000).toFixed(0)+' s)');
      feed();
    });
    w.on('error',e=>{console.error(e);process.exitCode=1;});
    w.on('exit',()=>{if(done===jobs.length&&!main.reported){main.reported=true;stream.end();report(mode,results,strategies,variants,t0);}});
    feed();
  }
}

// one game per message; null ends the thread
function runWorker(){
  applyPrices(workerData.prices);
  parentPort.on('message',job=>{
    if(!job){process.exit(0);return;}
    parentPort.postMessage(playGame(job));
  });
}

// a network from models/, loaded once a thread, with the encoder of its own version
const NETS={};
function loadNet(name){
  if(!NETS[name]){
    const Net=require('../js/nn.js'),{createEncoder}=require('./encoding.js');
    require('../models/'+name+'.js');
    const net=Net.load(globalThis.SemunModels[name]);
    NETS[name]={net,choose:Net.choose,enc:createEncoder({grid:net.grid,version:net.meta.encoding,sightPlane:false})};
  }
  return NETS[name];
}
// the network plays out its side's turn (several actions when an order, or an L-jump merge leaves it going)
function netTurn(s,name,random){
  const n=loadNet(name),me=s.turn,events=[];
  while(!s.over&&s.turn===me)events.push(...E.step(s,n.choose(n.net,n.enc,s,{temperature:RUSH_TEMPERATURE,random}).action,{trusted:true}));
  return events;
}

// A is the side under test: in `mirror` the Master that may research, in `rush` the Master facing Rush, in `nets`
// the network (named in `strategy`) facing Rush
function playGame(job){
  const{mode,strategy,variant,seed,aColor,maxTurns}=job,bColor=aColor==='w'?'b':'w';
  const forced=E.UPGRADE_IDS.includes(variant)?variant:null;
  const upgrades=variant==='none'?null:{[aColor]:true,[bColor]:false};
  const s=E.newGame({seed,mode:'classic',maxTurns,aiSight:true,upgrades});
  // (Attack and Health, given, are for the Knight: every line makes some)
  const gift=id=>E.UPGRADES[id].after?'bishop':E.UPGRADES[id].pieces?'knight':true;
  if(variant==='all')for(const id of E.UPGRADE_IDS)s.upgrades[aColor][id]=gift(id);   // the upper bound: everything, free, from turn 1
  if(mode==='nets'&&forced)s.upgrades[aColor][forced]=gift(forced);                       // a network can't research: given
  const profile=mode==='nets'?null:S.pickProfile(E.makeRandom(seed*31+7),strategy);   // both Masters (mirror) play the same draw
  const random=E.makeRandom(seed*7+(aColor==='w'?1:2));
  const optsA={profile,upgrades:forced?[forced]:undefined},optsB={profile};
  const stat={research:[],ready:[],recruits:{knight:0,rook:0},strips:0,far:0,mineTurns:0,deepGold:0,top:{},attackHits:0,picks:{}};
  const king=c=>s.board.findIndex(p=>p&&p.color===c&&p.type==='king');
  while(!s.over){
    const me=s.turn;
    let events;
    if(me===aColor&&mode==='nets')events=netTurn(s,strategy,random);
    else if(me===aColor){
      // the forced opening: the upgrade under test, the first turn it can be paid for
      // (until it can, it saves up for it: no spawn, helmet, recruit or Elixir merge that would leave less in hand)
      const k=king(me),waiting=forced&&!s.upgrades[me][forced]&&!s.research[me];
      const open=waiting&&s.orderLeft[me]>=E.ORDER_BUDGET?{type:'research',from:k,to:k,upgrade:forced,...(E.UPGRADES[forced].pieces?{piece:S.bestPick(s,me,forced,profile)}:null)}:null;
      if(open&&E.isLegal(s,open))events=E.step(s,open,{trusted:true});
      else events=S.playTurn(s,waiting?{...optsA,reserve:E.UPGRADES[forced]}:optsA);
    }else if(mode==='mirror')events=S.playTurn(s,optsB);
    else events=netTurn(s,'rush',random);
    if(me===aColor){const m=E.heldTiles(s,me,'mine').length;stat.mineTurns+=m;if(E.mineRate(s,me)>1)stat.deepGold+=m/6;}
    tally(s,me,aColor,events,stat);
  }
  const score=s.winner==='draw'?.5:s.winner===aColor?1:0;
  return{mode,strategy,variant,seed,aColor,winner:s.winner,score,turns:s.turnCount.w,...stat};
}

// what side A did with its upgrades this turn. (An upgrade comes due at the head of A's turn, in the upkeep that
// the other side's last step ran, so its event is in the other side's events.)
function tally(s,me,aColor,events,stat){
  for(const e of events){
    if(e.type==='upgrade'&&e.color===aColor)stat.ready.push(e.upgrade+'@'+s.turnCount[aColor]);
    if(me!==aColor)continue;
    if(e.type==='research'){stat.research.push(e.upgrade+'@'+s.turnCount[aColor]);if(e.piece){const k=e.upgrade+':'+e.piece;stat.picks[k]=(stat.picks[k]||0)+1;}}
    else if(e.type==='recruit')stat.recruits[e.piece]++;
    else if(e.type==='strip')stat.strips++;
    else if(e.type==='move'&&['rook','bishop','queen'].includes(e.piece)&&E.cheb(s,e.from,e.to)>2)stat.far++;
    else if(e.type==='merge'&&['queen','paladin','guardian','mage','siege'].includes(e.piece))stat.top[e.piece]=(stat.top[e.piece]||0)+1;
    else if(e.type==='attack'&&e.damage===2&&s.board[e.from]&&s.upgrades&&s.board[e.from].type===s.upgrades[me].attack)stat.attackHits++;
  }
}

function report(mode,results,strategies,variants,t0){
  const cell=(st,v)=>results.filter(r=>r.strategy===st&&r.variant===v);
  const fmt=rs=>{
    const w=rs.filter(r=>r.score===1).length,d=rs.filter(r=>r.score===.5).length,l=rs.length-w-d;
    return mode==='mirror'?(100*(w+d/2)/rs.length).toFixed(0).padStart(3)+'%':(w+'-'+d+'-'+l).padStart(8);
  };
  console.log('\n'+(mode==='mirror'?"side A's score (wins + half the draws), A opening with the upgrade, B never researching":
    mode==='nets'?'the network given the upgrades: wins-draws-losses against Rush':'Master wins-draws-losses against Rush')+'\n');
  console.log('strategy     '+variants.map(v=>v.padStart(mode==='mirror'?13:13)).join(''));
  for(const st of strategies)console.log(st.padEnd(13)+variants.map(v=>fmt(cell(st,v)).padStart(13)).join(''));
  console.log('all          '+variants.map(v=>fmt(results.filter(r=>r.variant===v)).padStart(13)).join(''));
  // what the upgrades did, per variant: when they were ready, recruits, strips, hits of 2, the top tier, turns
  console.log('\nper game, side A (averages over every strategy):');
  for(const v of variants){
    const rs=results.filter(r=>r.variant===v),n=rs.length||1,avg=f=>(rs.reduce((a,r)=>a+f(r),0)/n);
    const ready=rs.flatMap(r=>r.ready.map(x=>+x.split('@')[1]));
    const readyAt=ready.length?(ready.reduce((a,b)=>a+b,0)/ready.length).toFixed(1):'-';
    const kinds={};rs.forEach(r=>r.ready.forEach(x=>{const k=x.split('@')[0];kinds[k]=(kinds[k]||0)+1;}));
    console.log('  '+v.padEnd(13)+'turns '+avg(r=>r.turns).toFixed(0).padStart(3)+'  upgrades ready '+(Object.entries(kinds).map(([k,c])=>k+' '+(c/n).toFixed(2)).join(', ')||'none')
      +' (turn '+readyAt+')  recruits K '+avg(r=>r.recruits.knight).toFixed(2)+' R '+avg(r=>r.recruits.rook).toFixed(2)
      +'  strips '+avg(r=>r.strips).toFixed(2)+'  long moves '+avg(r=>r.far).toFixed(1)+'  mines held '+avg(r=>r.mineTurns/Math.max(1,r.turns)).toFixed(2)+' (Deep Mine paid '+avg(r=>r.deepGold).toFixed(1)+' Gold)  hits of 2 '+avg(r=>r.attackHits).toFixed(2)
      +'  top tier '+avg(r=>Object.values(r.top).reduce((a,b)=>a+b,0)).toFixed(2));
  }
  console.log('\n'+results.length+' games in '+((Date.now()-t0)/1000).toFixed(0)+' s');
}

// --price masonry=2/0/5,attack=2/0/4 → {masonry:{gold:2,elixir:0,turns:5}, ...}
function parsePrices(text){
  const out={};
  if(!text)return out;
  for(const part of text.split(',')){
    const[id,v]=part.split('=');
    if(!E.UPGRADES[id])throw new Error('no upgrade '+id+' (one of '+E.UPGRADE_IDS+')');
    const[gold,elixir,turns]=v.split('/').map(Number);
    out[id]={gold,elixir,turns};
  }
  return out;
}
// the engine reads its prices from the UPGRADES object it exports, so a test can set them in place (each thread
// has its own copy of the engine)
function applyPrices(prices){
  for(const id in prices)Object.assign(E.UPGRADES[id],prices[id]);
}

function parseArgs(argv){
  const out={_:[]};
  for(let i=0;i<argv.length;i++){
    if(argv[i].startsWith('--'))out[argv[i].slice(2)]=argv[++i];
    else out._.push(argv[i]);
  }
  return out;
}
