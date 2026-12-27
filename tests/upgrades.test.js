// The four upgrades (js/engine.js's UPGRADES, 2026-12-06; in the browser game since 2026-12-27): research, Lance, Masonry,
// Swift Strip and Long Diagonal, that all of it stays off unless a game asks for it, and random games with it on.
// Run: node tests/upgrades.test.js [games]
'use strict';
const E=require('../js/engine.js');
const S=require('../rl/scripted.js');

const GAMES=+process.argv[2]||100;
let failures=0;
function fail(msg){failures++;if(failures<=20)console.log('  FAIL '+msg);}
function section(name,fn){
  const before=failures,t0=Date.now();
  const info=fn();
  console.log((failures===before?'ok  ':'FAIL')+' '+name+' ('+(Date.now()-t0)+' ms)'+(info?' — '+info:''));
}

section('upgrades are off unless a game asks for them, and offered only to the sides it names',()=>{
  let offered=0;
  for(let seed=1;seed<=30;seed++){
    const s=E.newGame({seed,mode:'pvp',maxTurns:200}),r=E.makeRandom(seed);
    while(!s.over){const a=E.legalActions(s);if(a.some(x=>x.type==='research'||x.type==='recruit'))offered++;E.step(s,a[Math.floor(r()*a.length)]);}
  }
  if(offered)fail('a game without the option offered research or a recruit '+offered+' times');
  const snap=E.fromSnapshot({cols:9,rows:9,board:E.newGame({seed:1}).board,tiles:[],turn:'w',turnCount:{w:0,b:0},spawns:{w:0,b:0},targets:{w:{},b:{}}});
  if(E.legalActions(snap).some(x=>x.type==='research'))fail('a state from fromSnapshot (the browser game) offered research');
  const s=E.newGame({seed:2,mode:'classic',upgrades:{w:true,b:false}});
  const kinds=E.legalActions(s).filter(a=>a.type==='research').map(a=>a.upgrade).sort();
  // 8 Gold and no Elixir: everything is offered that costs no Elixir (since 2026-12-08, all four)
  const free=E.UPGRADE_IDS.filter(id=>!E.UPGRADES[id].elixir).sort();
  if(JSON.stringify(kinds)!==JSON.stringify(free))fail('White, with 8 Gold and no Elixir, was offered '+kinds+', not '+free);
  // an Elixir price still waits for a spring (set in place, as rl/upgrade_match.js's --price does)
  const was=E.UPGRADES.masonry.elixir;E.UPGRADES.masonry.elixir=1;
  try{
    if(E.legalActions(s).some(a=>a.type==='research'&&a.upgrade==='masonry'))fail('Masonry priced at 1 Elixir was offered with none');
    const t=E.clone(s);t.elixir.w=1;
    if(!E.legalActions(t).some(a=>a.type==='research'&&a.upgrade==='masonry'))fail('Masonry priced at 1 Elixir was not offered with 1');
    const king=t.board.findIndex(p=>p&&p.color==='w'&&p.type==='king');
    E.step(t,{type:'research',from:king,to:king,upgrade:'masonry'});
    if(t.elixir.w!==0)fail('Masonry priced at 1 Elixir left '+t.elixir.w+' of 1');
  }finally{E.UPGRADES.masonry.elixir=was;}
  E.step(s,{type:'skip'});
  if(E.legalActions(s).some(a=>a.type==='research'))fail('Black, which the game leaves out, was offered research');
});

section('research takes the turn, costs its price, runs one at a time and is ready after its turns',()=>{
  const s=E.newGame({seed:4,mode:'classic',upgrades:true});
  const king=s.board.findIndex(p=>p&&p.color==='w'&&p.type==='king');
  const gold0=E.spawnRemaining(s,'w');
  s.elixir.w=1;
  const price=E.UPGRADES.masonry;
  if(!E.isLegal(s,{type:'research',from:king,to:king,upgrade:'masonry'}))fail('Masonry should be offered with 2 Gold and 1 Elixir');
  if(E.isLegal(s,{type:'research',from:king,to:king,upgrade:'nonsense'}))fail('an unknown upgrade was legal');
  const ev=E.step(s,{type:'research',from:king,to:king,upgrade:'masonry'});
  if(!ev.some(e=>e.type==='research'&&e.upgrade==='masonry'))fail('no research event');
  if(s.turn!=='b')fail('starting research should take the turn');
  if(Math.abs(E.spawnRemaining(s,'w')-(gold0+1/6-price.gold))>1e-9)fail('Masonry should cost '+price.gold+' Gold: '+gold0+' -> '+E.spawnRemaining(s,'w'));
  if(s.elixir.w!==1-price.elixir)fail('Masonry should cost '+price.elixir+' Elixir, '+s.elixir.w+' of 1 left');
  const c=E.clone(s);c.research.w.turns=1;c.upgrades.w.lance=true;
  if(s.research.w.turns!==5||s.upgrades.w.lance)fail('clone shares research with the original');
  const skip=()=>E.step(s,{type:'skip'},{trusted:true});
  let readyAt=-1;
  for(let round=1;round<=6;round++){
    skip();                                         // Black passes: White's turn begins, research counts down
    if(s.research.w&&E.legalActions(s).some(a=>a.type==='research'))fail('a second research was offered while one runs');
    if(readyAt<0&&s.upgrades.w.masonry)readyAt=round;
    skip();
  }
  if(readyAt!==5)fail('Masonry (5 turns) should be ready at the head of the 5th White turn after it began, not '+readyAt);
  // a pawn's order leaves no room for research (the half-turn rule)
  const t=E.newGame({seed:5,mode:'classic',upgrades:true});
  E.step(t,E.legalActions(t).find(a=>a.type==='order'&&t.board[a.from].type==='pawn'));
  if(E.legalActions(t).some(a=>a.type==='research'))fail("research was offered on top of a pawn's order");
});

// an empty 9x9 board with the two Kings in far corners, White to move, normal sight off unless asked
function blank(aiSight){
  const s=E.newGame({seed:3,mode:'classic',theme:'forest',aiSight:aiSight||{w:false,b:false},upgrades:true});
  s.board.fill(null);s.tiles.fill('');s.blocked.fill(false);s.targets={w:{},b:{}};s.springs={};
  s.board[at(8,0)]={type:'king',color:'w',hp:5,maxHp:5};s.board[at(0,8)]={type:'king',color:'b',hp:5,maxHp:5};
  s.turn='w';
  return s;
}
function at(r,c){return r*9+c;}
function skip(s){E.step(s,{type:'skip'},{trusted:true});}
const helmet=()=>({type:'pawn',color:'b',hp:3,maxHp:3,fortified:true});

section('Lance: a Knight hits a helmet for 2 in the volley and by an order, anything else for 1',()=>{
  for(const lance of [false,true]){
    const s=blank();s.upgrades.w.lance=lance;
    s.board[at(6,4)]={type:'knight',color:'w',hp:4,maxHp:4};
    s.board[at(4,5)]=helmet();                       // an L-jump away
    skip(s);
    const hp=s.board[at(4,5)]&&s.board[at(4,5)].hp;
    if(hp!==(lance?1:2))fail('a Knight '+(lance?'with':'without')+' Lance left the helmet on '+hp+' HP');
  }
  const s=blank();s.upgrades.w.lance=true;
  s.board[at(6,4)]={type:'knight',color:'w',hp:4,maxHp:4};
  s.board[at(4,5)]={type:'rook',color:'b',hp:4,maxHp:4};   // made of a helmet, but no helmet itself
  skip(s);
  if(s.board[at(4,5)].hp!==3)fail('Lance should not touch a Rook: it was left on '+s.board[at(4,5)].hp);
  // an ordered strike on a helmet
  const t=blank();t.upgrades.w.lance=true;
  t.board[at(6,4)]={type:'knight',color:'w',hp:4,maxHp:4,order:{to:at(4,5),turns:1}};
  t.board[at(4,5)]=helmet();
  skip(t);                                           // its moving turn: it holds its fire
  if(t.board[at(4,5)].hp!==3)fail('the Knight fired on its moving turn');
  skip(t);                                           // Black passes; the order comes due and strikes
  if(t.board[at(4,5)].hp!==1)fail("a Lance Knight's ordered strike should take 2 off a helmet: "+t.board[at(4,5)].hp);
});

section('Masonry: the King recruits a Knight for 3 Gold or a Rook for 4; the recruit holds its fire that turn',()=>{
  const s=blank();
  if(E.legalActions(s).some(a=>a.type==='recruit'))fail('a recruit was offered without Masonry');
  s.upgrades.w.masonry=true;
  const recruits=E.legalActions(s).filter(a=>a.type==='recruit');
  const want=[at(7,0),at(7,1),at(8,1)].flatMap(j=>[j+'knight',j+'rook']).sort();
  const got=recruits.map(a=>a.to+a.piece).sort();
  if(JSON.stringify(got)!==JSON.stringify(want))fail('recruits offered '+got+', expected '+want);
  s.board[at(4,1)]={type:'pawn',color:'b',hp:1,maxHp:1};   // three squares up the file from the Rook's square
  const gold0=E.spawnRemaining(s,'w');
  E.step(s,{type:'recruit',from:at(8,0),to:at(7,1),piece:'rook'});
  const r=s.board[at(7,1)];
  if(!r||r.type!=='rook'||r.color!=='w'||r.hp!==4)fail('no fresh White Rook beside the King: '+JSON.stringify(r));
  if(Math.abs(gold0+1/6-4-E.spawnRemaining(s,'w'))>1e-9)fail('a Rook should cost 4 Gold');
  if(!s.board[at(4,1)])fail('the recruited Rook fired on the turn it was made');
  skip(s);skip(s);
  if(s.board[at(4,1)])fail('the recruited Rook should fire on its next turn');
  // short of the price, no recruit
  const t=blank();t.upgrades.w.masonry=true;t.goldSpent.w=5.5;   // 2.5 Gold left
  if(E.legalActions(t).some(a=>a.type==='recruit'))fail('a recruit was offered with 2.5 Gold');
  t.goldSpent.w=5;                                   // 3: a Knight, not a Rook
  const kinds=[...new Set(E.legalActions(t).filter(a=>a.type==='recruit').map(a=>a.piece))];
  if(JSON.stringify(kinds)!=='["knight"]')fail('with 3 Gold the recruits were '+kinds);
});

section('Swift Strip: a strip leaves the turn going and the bishop still fires; one a bishop a turn',()=>{
  for(const swift of [false,true]){
    const s=blank();s.upgrades.w.swiftStrip=swift;
    const bishop=at(6,4);
    s.board[bishop]={type:'bishop',color:'w',hp:10,maxHp:10,mana:2};
    s.board[at(5,5)]=helmet();                       // one diagonal step
    s.board[at(5,3)]=helmet();                       // the other diagonal
    E.step(s,{type:'strip',from:bishop,to:at(5,5)});
    if(s.board[bishop].mana!==1)fail('a strip should cost 1 mana');
    if(!swift){
      if(s.turn!=='b')fail('without Swift Strip a strip takes the turn');
      if(!s.board[at(5,5)])fail('without Swift Strip the bishop should not fire after stripping');
      continue;
    }
    if(s.turn!=='w')fail('with Swift Strip the side should act again');
    if(E.legalActions(s).some(a=>a.type==='strip'))fail('a bishop was offered a second strip in one turn');
    skip(s);
    // it fires in the volley: the stripped pawn has 1 HP, the lowest in reach
    if(s.board[at(5,5)])fail('with Swift Strip the bishop should still fire in the volley');
    skip(s);
    if(!E.legalActions(s).some(a=>a.type==='strip'&&a.to===at(5,3)))fail('next turn the bishop should strip again');
  }
  // not on top of a pawn's order (the half-turn rule)
  const s=blank();s.upgrades.w.swiftStrip=true;
  s.board[at(6,4)]={type:'bishop',color:'w',hp:10,maxHp:10,mana:2};
  s.board[at(5,5)]=helmet();
  s.board[at(7,7)]={type:'pawn',color:'w',hp:1,maxHp:1};
  E.step(s,E.legalActions(s).find(a=>a.type==='order'&&a.from===at(7,7)));
  if(E.legalActions(s).some(a=>a.type==='strip'))fail("a strip was offered on top of a pawn's order");
});

section('Long Diagonal: bishops shoot, heal and see 3 along their diagonals, and still move 2',()=>{
  for(const long of [false,true]){
    const s=blank({w:true,b:false});s.upgrades.w.longDiagonal=long;
    const bishop=at(6,4);
    s.board[bishop]={type:'bishop',color:'w',hp:3,maxHp:3,mana:2};
    s.board[at(3,7)]={type:'pawn',color:'b',hp:1,maxHp:1};        // 3 up the diagonal, out of normal sight
    s.board[at(3,1)]={type:'knight',color:'w',hp:1,maxHp:4};      // 3 up the other diagonal, wounded
    s.blocked[at(7,5)]=true;s.board[at(8,6)]={type:'pawn',color:'b',hp:1,maxHp:1};   // behind an obstacle
    const d=E.getDests(s,bishop);
    if(d.attack.has(at(3,7))!==long)fail('Long Diagonal '+long+': attack 3 out is '+d.attack.has(at(3,7)));
    if(d.heal.has(at(3,1))!==long)fail('Long Diagonal '+long+': heal 3 out is '+d.heal.has(at(3,1)));
    if(E.visible(s,at(3,7),'w')!==long)fail('Long Diagonal '+long+': sight 3 out is '+E.visible(s,at(3,7),'w'));
    if(d.attack.has(at(8,6)))fail('the shot went through an obstacle');
    if([...d.move].some(j=>E.cheb(s,j,bishop)>2))fail('a bishop moved 3');
    skip(s);
    if(!!s.board[at(3,7)]===long)fail('Long Diagonal '+long+': the pawn 3 out '+(long?'survived':'was shot'));
  }
});

section('random games with the upgrades on: rules hold, every upgrade gets used, same seed same game',()=>{
  const seen={research:{},recruit:{}};let swift=0;
  const play=seed=>{
    const s=E.newGame({seed,mode:seed%2?'pvp':'classic',maxTurns:240,aiSight:true,upgrades:true}),r=E.makeRandom(seed);
    const trail=[];
    while(!s.over){
      const a=E.legalActions(s),x=a[Math.floor(r()*a.length)];
      if(!E.isLegal(s,x))fail('an offered action was not legal: '+JSON.stringify(x));
      const before=s.turn,ev=E.step(s,x);
      if(x.type==='research')seen.research[x.upgrade]=1;
      if(x.type==='recruit')seen.recruit[x.piece]=1;
      if(x.type==='strip'&&s.turn===before&&!s.over)swift++;
      trail.push(ev.length);
      for(const p of s.board)if(p&&!(p.hp>0&&p.hp<=p.maxHp))fail('seed '+seed+': '+p.type+' with hp '+p.hp+'/'+p.maxHp);
      for(const c of ['w','b'])if(E.spawnRemaining(s,c)<-1e-9)fail('seed '+seed+': '+c+' spent more Gold than it had');
      for(const c of ['w','b'])if(s.elixir[c]<-1e-9)fail('seed '+seed+': '+c+' spent more Elixir than it had');
    }
    return s.winner+':'+trail.join(',');
  };
  for(let seed=1;seed<=GAMES;seed++){
    const a=play(seed);
    if(seed<=10&&play(seed)!==a)fail('seed '+seed+' played differently twice');
  }
  const missing=[...E.UPGRADE_IDS.filter(id=>!seen.research[id]),...['knight','rook'].filter(p=>!seen.recruit[p])];
  if(missing.length)fail('never used in '+GAMES+' random games: '+missing);
  return GAMES+' games, '+swift+' swift strips (rare in random play; the section above tests it)';
});

section('Master researches and recruits by its strategy, and plays only legal moves',()=>{
  const counts={};let games=0;
  for(const name of ['knights','siegeworks','bishopguard']){
    const P=S.pickProfile(null,name);
    const s=E.newGame({seed:21,mode:'classic',maxTurns:120,aiSight:true,upgrades:true});
    while(!s.over){
      const a=S.chooseAction(s,{profile:P});
      if(!E.isLegal(s,a))fail(name+' chose an illegal action '+JSON.stringify(a));
      if(a.type==='research')counts[name+':'+a.upgrade]=1;
      E.step(s,a);
    }
    games++;
  }
  // each its own line's: Knights a Lance, Rooks & Sieges Masonry, Bishop Guard one of the bishop's two
  for(const want of ['knights:lance','siegeworks:masonry'])
    if(!counts[want])fail('Master '+want.replace(':',' never researched '));
  if(!counts['bishopguard:swiftStrip']&&!counts['bishopguard:longDiagonal'])fail('Bishop Guard researched neither bishop upgrade');
  return Object.keys(counts).join(' ');
});

console.log(failures?'\n'+failures+' failures':'\nall upgrade tests passed');
process.exit(failures?1:0);
