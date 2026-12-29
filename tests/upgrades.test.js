// The six upgrades (js/engine.js's UPGRADES, 2026-12-06; in the browser game since 2026-12-27): research, Attack +1,
// Health +1, Masonry, Deep Mine, Long Stride and Far Sight, that all of it stays off unless a game asks for it, and random games with it on.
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
  const kinds=[...new Set(E.legalActions(s).filter(a=>a.type==='research').map(a=>a.upgrade))].sort();
  // 8 Gold and no Elixir: everything is offered that costs no Elixir (since 2026-12-08, all of them)
  const free=E.UPGRADE_IDS.filter(id=>!E.UPGRADES[id].elixir&&!E.UPGRADES[id].after).sort();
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
  const c=E.clone(s);c.research.w.turns=1;c.upgrades.w.attack='rook';
  if(s.research.w.turns!==5||s.upgrades.w.attack)fail('clone shares research with the original');
  const skip=()=>E.step(s,{type:'skip'},{trusted:true});
  let readyAt=-1;
  for(let round=1;round<=6;round++){
    skip();                                         // Black passes: White's turn begins, research counts down
    if(s.research.w&&E.legalActions(s).some(a=>a.type==='research'))fail('a second research was offered while one runs');
    if(readyAt<0&&s.upgrades.w.masonry)readyAt=round;
    skip();
  }
  if(readyAt!==5)fail('Masonry (5 turns) should be ready at the head of the 5th White turn after it began, not '+readyAt);
  // a pawn's order takes the turn, so no research goes beside it
  const t=E.newGame({seed:5,mode:'classic',upgrades:true});
  E.step(t,E.legalActions(t).find(a=>a.type==='order'&&t.board[a.from].type==='pawn'));
  if(t.turn!=='b'||t.research.w)fail("a pawn's order should leave no turn for research");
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

section('Attack +1: the picked piece hits its target for 2, by the volley and by an order; other pieces and side hits do 1',()=>{
  for(const pick of [undefined,'knight','rook']){
    const s=blank();if(pick)s.upgrades.w.attack=pick;
    s.board[at(6,4)]={type:'knight',color:'w',hp:4,maxHp:4};
    s.board[at(4,5)]=helmet();                       // an L-jump away
    skip(s);
    const hp=s.board[at(4,5)].hp,want=pick==='knight'?1:2;
    if(hp!==want)fail('with Attack for '+pick+' a Knight left the helmet on '+hp+' HP, not '+want);
  }
  // the enemy's upgrade is not ours
  const e=blank();e.upgrades.b.attack='knight';
  e.board[at(6,4)]={type:'knight',color:'w',hp:4,maxHp:4};e.board[at(4,5)]=helmet();
  skip(e);
  if(e.board[at(4,5)].hp!==2)fail("Black's Attack upgrade made a White Knight stronger");
  // an ordered strike
  const t=blank();t.upgrades.w.attack='knight';
  t.board[at(6,4)]={type:'knight',color:'w',hp:4,maxHp:4,order:{to:at(4,5),turns:1}};
  t.board[at(4,5)]=helmet();
  skip(t);                                           // its moving turn: it holds its fire
  if(t.board[at(4,5)].hp!==3)fail('the Knight fired on its moving turn');
  skip(t);                                           // Black passes; the order comes due and strikes
  if(t.board[at(4,5)].hp!==1)fail("the picked Knight's ordered strike should take 2 off a helmet: "+t.board[at(4,5)].hp);
  // a Guardian's shot: 2 on its target, 1 on what it flies through
  const g=blank();g.upgrades.w.attack='guardian';
  g.board[at(6,4)]={type:'guardian',color:'w',hp:4,maxHp:4};g.targets.w={[at(6,4)]:at(5,4)};
  g.board[at(5,4)]=helmet();g.board[at(4,4)]=helmet();
  skip(g);
  if(g.board[at(5,4)].hp!==1||g.board[at(4,4)].hp!==2)fail('a picked Guardian left '+g.board[at(5,4)].hp+' and '+g.board[at(4,4)].hp+' HP, not 1 and 2');
});

section('Health +1: the picked piece gains 1 HP on the board and in every one made later',()=>{
  const s=blank();s.board[at(4,4)]={type:'knight',color:'w',hp:2,maxHp:4};
  s.board[at(1,1)]={type:'knight',color:'b',hp:4,maxHp:4};s.board[at(7,7)]={type:'rook',color:'w',hp:4,maxHp:4};
  const k=at(8,0);
  if(E.isLegal(s,{type:'research',from:k,to:k,upgrade:'health',piece:'pawn'}))fail('Health was offered for pawns');
  if(E.isLegal(s,{type:'research',from:k,to:k,upgrade:'attack',piece:'siege'}))fail('Attack was offered for the Siege');
  if(E.isLegal(s,{type:'research',from:k,to:k,upgrade:'health'}))fail('Health was offered without a piece');
  E.step(s,{type:'research',from:k,to:k,upgrade:'health',piece:'knight'});
  for(let i=0;i<8;i++)skip(s);
  if(s.upgrades.w.health!=='knight')fail('Health for Knights is not ready after 4 turns: '+JSON.stringify(s.upgrades.w));
  const p=s.board[at(4,4)];
  if(p.hp!==3||p.maxHp!==5)fail('a wounded Knight went from 2/4 to '+p.hp+'/'+p.maxHp+', not 3/5');
  if(s.board[at(1,1)].maxHp!==4||s.board[at(7,7)].maxHp!==4)fail('Health changed a piece it was not picked for');
  // a merge, a recruit
  s.board[at(6,6)]={type:'pawn',color:'w',hp:1,maxHp:1};s.board[at(6,7)]={type:'pawn',color:'w',hp:1,maxHp:1};
  if(s.turn!=='w')skip(s);
  E.step(s,{type:'merge',from:at(6,6),to:at(6,7)});
  if(s.board[at(6,7)].type!=='knight'||s.board[at(6,7)].hp!==5)fail('a merged Knight has '+s.board[at(6,7)].hp+' HP, not 5');
  skip(s);s.upgrades.w.masonry=true;
  E.step(s,{type:'recruit',from:k,to:at(7,1),piece:'knight'});
  if(!s.board[at(7,1)]||s.board[at(7,1)].hp!==5)fail('a recruited Knight should have 5 HP');
  // a Siege split into Rooks picked for Health
  const u=blank();u.upgrades.w.health='rook';u.board[at(4,4)]={type:'siege',color:'w',hp:4,maxHp:4,sieged:true};
  E.step(u,{type:'unsiege',from:at(4,4),to:at(4,4)});
  if(u.board[at(4,4)].hp!==4||u.board[at(4,4)].maxHp!==5)fail('an unsieged Rook is '+u.board[at(4,4)].hp+'/'+u.board[at(4,4)].maxHp+', not 4/5');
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

section('Deep Mine: a held mine pays double, only for its side, only with a plain pawn on it',()=>{
  for(const c of ['w','b'])for(const deep of [false,true])for(const kind of ['pawn','helmet','knight']){
    const s=blank();if(deep)s.upgrades[c].deepMine=true;
    if(c==='b')skip(s);
    s.tiles[at(4,4)]='mine';
    s.board[at(4,4)]=kind==='pawn'?{type:'pawn',color:c,hp:1,maxHp:1}:kind==='helmet'?{type:'pawn',color:c,hp:3,maxHp:3,fortified:true}:{type:'knight',color:c,hp:4,maxHp:4};
    const g=E.spawnRemaining(s,c);skip(s);
    const got=Math.round((E.spawnRemaining(s,c)-g)*6),want=kind!=='pawn'?1:deep?3:2;
    if(got!==want)fail(c+' '+kind+(deep?' with':' without')+' Deep Mine earned '+got+' sixths, not '+want);
  }
  const s=blank();s.upgrades.b.deepMine=true;s.tiles[at(4,4)]='mine';s.board[at(4,4)]={type:'pawn',color:'w',hp:1,maxHp:1};
  skip(s);if(s.mineTurns.w!==1)fail("Black's Deep Mine paid White");
  if(E.UPGRADES.swiftStrip)fail('Swift Strip is still an upgrade');
});

section('Long Stride: rooks, bishops and queens slide as far as their side sees, and hit what they always did',()=>{
  const has=(s,from,to)=>E.getDests(s,from).move.has(to);
  for(const c of ['w','b'])for(const stride of [false,true]){
    const s=blank(),king=c==='w'?'b':'w',from=at(6,2);
    for(let i=0;i<s.board.length;i++)if(s.board[i])s.board[i]=null;
    s.upgrades[c].longStride=stride;s.upgrades[king].longStride=!stride;   // the other side's does nothing for it
    s.board[from]={type:'rook',color:c,hp:4,maxHp:4};
    if(!has(s,from,at(4,2)))fail('a rook always moves 2');
    if(has(s,from,at(3,2)))fail('a rook went 3 into the dark');
    s.board[at(2,3)]={type:'pawn',color:c,hp:1,maxHp:1};   // it lights rows 0 to 4
    for(const r of [3,2,1,0])if(has(s,from,at(r,2))!==stride)fail(c+' rook to row '+r+(stride?' with':' without')+' Long Stride');
    s.board[at(1,2)]={type:'pawn',color:king,hp:1,maxHp:1};
    if(has(s,from,at(1,2))||has(s,from,at(0,2))||has(s,from,at(2,2))!==stride)fail('a rook should stop before a piece');
    if(E.getDests(s,from).attack.has(at(1,2)))fail('Long Stride should not lengthen a shot');
    s.blocked[at(3,2)]=true;
    if(has(s,from,at(3,2))||has(s,from,at(2,2)))fail('a rook should stop at an obstacle');
    s.blocked[at(3,2)]=false;
    // a bishop and a queen along the diagonal f2-c5, the far end lit by a pawn; a guardian and a mage as before
    for(const type of ['bishop','queen','guardian','mage']){
      const d=blank();for(let i=0;i<d.board.length;i++)d.board[i]=null;
      d.upgrades[c].longStride=stride;
      d.board[at(7,1)]={type,color:c,hp:4,maxHp:4,mana:0};d.board[at(3,6)]={type:'pawn',color:c,hp:1,maxHp:1};
      const far=stride&&(type==='bishop'||type==='queen');
      if(has(d,at(7,1),at(3,5))!==far)fail(type+' 4 squares off'+(stride?' with':' without')+' Long Stride');
    }
  }
});

section('Far Sight: every piece of its side sees 1 square farther, all round, and hits what it always did',()=>{
  const types=['pawn','knight','rook','queen','king','siege','paladin','guardian','mage','bishop'];
  for(const c of ['w','b'])for(const far of [false,true])for(const type of types){
    const s=blank(),foe=c==='w'?'b':'w',from=at(4,4);
    for(let i=0;i<s.board.length;i++)s.board[i]=null;
    s.board[from]={type,color:c,hp:4,maxHp:4,mana:0};
    const before=E.fireRange(s,from).slice().sort().join();
    s.upgrades[c].farSight=far;s.upgrades[foe].farSight=!far;   // the other side's does nothing for it
    if(E.fireRange(s,from).slice().sort().join()!==before)fail('Far Sight changed what a '+type+' hits');
    const all=(type==='guardian'?3:2)+far,out=type==='bishop'?3+far:all;   // a bishop farther along its diagonals
    for(let i=0;i<s.board.length;i++){
      const d=E.cheb(s,i,from),dr=Math.abs(Math.floor(i/s.cols)-4),dc=Math.abs(i%s.cols-4);
      const want=d<=all||(type==='bishop'&&dr===dc&&d<=out)||(type==='mage'&&E.fireRange(s,from).includes(i));
      if(E.visible(s,i,c)!==want)fail(c+' '+type+(far?' with':' without')+' Far Sight: square '+dr+','+dc+' off is '+(want?'dark':'lit'));
    }
  }
  // so a Rook in the fog shoots 3 squares off by itself
  for(const far of [false,true]){
    const s=blank();s.fog=true;s.upgrades.w.farSight=far;
    s.board[at(6,4)]={type:'rook',color:'w',hp:4,maxHp:4};s.board[at(3,4)]={type:'pawn',color:'b',hp:1,maxHp:1};
    skip(s);if(!s.board[at(3,4)]!==far)fail('a Rook '+(far?'with':'without')+' Far Sight '+(far?'did not shoot':'shot')+' 3 squares off');
  }
});

section('Long Stride with Map Cheat on: a side played by hand goes the whole line, an AI side stays in its sight',()=>{
  for(const c of ['w','b'])for(const fog of [false,true])for(const hand of [false,true]){
    const s=blank(),from=at(6,2);
    for(let i=0;i<s.board.length;i++)s.board[i]=null;
    s.fog=fog;s.byHand={w:hand,b:hand};s.upgrades[c].longStride=true;
    s.board[from]={type:'rook',color:c,hp:4,maxHp:4};
    const d=E.getDests(s,from),open=hand&&!fog;
    for(const r of [3,1,0])if(d.move.has(at(r,2))!==open)fail(c+' rook to row '+r+(hand?' by hand':' by an AI')+(fog?' in the fog':' with Map Cheat'));
    s.board[at(1,2)]={type:'pawn',color:c==='w'?'b':'w',hp:1,maxHp:1};
    if(E.getDests(s,from).move.has(at(0,2))||E.getDests(s,from).attack.has(at(1,2)))fail('it should stop before a piece, and shoot no farther');
  }
});

section("the campaign skill Swift Strip: a bishop strips two helmets a turn instead of one",()=>{
  for(const swift of [false,true])for(const mana of [2,1]){
    const s=blank();s.upgrades.w.swiftStrip=swift;
    const bishop=at(6,4);
    s.board[bishop]={type:'bishop',color:'w',hp:10,maxHp:10,mana};
    s.board[at(5,5)]=helmet();s.board[at(5,3)]=helmet();s.board[at(4,4)]=helmet();
    const n=E.step(s,{type:'skip'}).filter(e=>e.type==='strip').length,want=swift?mana:1;
    if(n!==want)fail((swift?'with':'without')+' Swift Strip and '+mana+' mana a bishop stripped '+n+' helmets, not '+want);
    if(s.board[bishop].mana!==mana-want)fail('each strip should cost 1 mana');
  }
});

section('bishops shoot, heal and see 3 along their diagonals without any upgrade, and move 2',()=>{
  {
    const s=blank({w:true,b:false});
    const bishop=at(6,4);
    s.board[bishop]={type:'bishop',color:'w',hp:3,maxHp:3,mana:2};
    s.board[at(3,7)]={type:'pawn',color:'b',hp:1,maxHp:1};        // 3 up the diagonal, out of normal sight
    s.board[at(3,1)]={type:'knight',color:'w',hp:1,maxHp:4};      // 3 up the other diagonal, wounded
    s.blocked[at(7,5)]=true;s.board[at(8,6)]={type:'pawn',color:'b',hp:1,maxHp:1};   // behind an obstacle
    const d=E.getDests(s,bishop);
    if(!d.attack.has(at(3,7)))fail('no attack 3 out');
    if(!d.heal.has(at(3,1)))fail('no heal 3 out');
    if(!E.visible(s,at(3,7),'w'))fail('no sight 3 out');
    if(d.attack.has(at(8,6)))fail('the shot went through an obstacle');
    if([...d.move].some(j=>E.cheb(s,j,bishop)>2))fail('a bishop moved 3');
    skip(s);
    if(s.board[at(3,7)])fail('the pawn 3 out survived');
  }
});

section('Attack and Health a second time: dearer, after the first, for another kind of piece',()=>{
  const k=at(8,0),offers=(s,id)=>E.legalActions(s).filter(a=>a.type==='research'&&a.upgrade===id).map(a=>a.piece);
  for(const base of ['attack','health']){
    const id=base+'2',s=blank();
    if(E.UPGRADES[id].gold<=E.UPGRADES[base].gold)fail(id+' should cost more than '+base);
    if(offers(s,id).length)fail(id+' was offered before '+base);
    s.research.w={id:base,turns:3,piece:'knight'};
    if(offers(s,id).length)fail(id+' was offered while '+base+' runs');
    s.research.w=null;s.upgrades.w[base]='knight';
    const list=offers(s,id);
    if(list.includes('knight')||list.length!==E.UPGRADES[id].pieces.length-1)fail(id+' was offered for '+list);
    if(offers(s,base).length)fail(base+' was offered twice');
    const gold=E.spawnRemaining(s,'w');
    E.step(s,{type:'research',from:k,to:k,upgrade:id,piece:'rook'});
    if(Math.abs(gold-E.spawnRemaining(s,'w')-E.UPGRADES[id].gold)>.2)fail(id+' cost '+(gold-E.spawnRemaining(s,'w')));
    for(let i=0;i<8;i++)skip(s);
    if(s.upgrades.w[base]!=='knight'||s.upgrades.w[id]!=='rook')fail('after both: '+JSON.stringify(s.upgrades.w));
    skip(s);if(s.turn!=='w')fail('it should be White to move');
    if(offers(s,base).length||offers(s,id).length)fail(base+' was offered a third time');
  }
  // both kinds have it, a third doesn't, and nobody gets it twice
  const h=blank();h.upgrades.w={health:'knight',health2:'rook',attack:'knight',attack2:'rook'};
  const hp=t=>E.maxHpOf(h,t,'w')-E.maxHpOf(h,t,'b');
  if(hp('knight')!==1||hp('rook')!==1||hp('bishop')!==0)fail('Health for two kinds gave '+hp('knight')+', '+hp('rook')+', '+hp('bishop'));
  h.board[at(6,4)]={type:'rook',color:'w',hp:5,maxHp:5};h.board[at(4,4)]=helmet();h.targets.w={[at(6,4)]:at(4,4)};
  skip(h);
  if(!h.board[at(4,4)]||h.board[at(4,4)].hp!==1)fail('the second kind picked for Attack should hit for 2: '+JSON.stringify(h.board[at(4,4)]));
  // the Rooks on the board gain theirs as it comes due
  const d=blank();d.upgrades.w.health='knight';d.board[at(4,4)]={type:'rook',color:'w',hp:2,maxHp:4};d.research.w={id:'health2',turns:1,piece:'rook'};
  skip(d);skip(d);
  if(d.board[at(4,4)].hp!==3||d.board[at(4,4)].maxHp!==5)fail('a Rook should go from 2/4 to 3/5: '+JSON.stringify(d.board[at(4,4)]));
});

section('random games with the upgrades on: rules hold, every upgrade gets used, same seed same game',()=>{
  const seen={research:{},recruit:{}};let deep=0;
  const play=seed=>{
    const s=E.newGame({seed,mode:seed%2?'pvp':'classic',maxTurns:240,aiSight:true,upgrades:true}),r=E.makeRandom(seed);
    const trail=[];
    while(!s.over){
      const a=E.legalActions(s),x=a[Math.floor(r()*a.length)];
      if(!E.isLegal(s,x))fail('an offered action was not legal: '+JSON.stringify(x));
      const before=s.turn,ev=E.step(s,x);
      if(x.type==='research')seen.research[x.upgrade]=1;
      if(x.type==='recruit')seen.recruit[x.piece]=1;
      if(s.upgrades[before].deepMine)deep+=E.heldTiles(s,before,'mine').length;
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
  return GAMES+' games, '+deep+' mine-turns with Deep Mine';
});

section('Master researches and recruits by its strategy, and plays only legal moves',()=>{
  const counts={},picked={};let games=0;
  for(const name of ['knights','siegeworks','bishopguard']){
    const P=S.pickProfile(null,name);
    const s=E.newGame({seed:21,mode:'classic',maxTurns:120,aiSight:true,upgrades:true});
    while(!s.over){
      const a=S.chooseAction(s,{profile:P});
      if(!E.isLegal(s,a))fail(name+' chose an illegal action '+JSON.stringify(a));
      if(a.type==='research'){counts[name+':'+a.upgrade]=1;if(a.piece)picked[name]=a.piece;}
      E.step(s,a);
    }
    games++;
  }
  // each its own line's: Knights Attack for Knights, Rooks & Sieges Masonry, Bishop Guard Health or Attack for Bishops
  for(const want of ['knights:attack','siegeworks:masonry'])
    if(!counts[want])fail('Master '+want.replace(':',' never researched '));
  if(picked.bishopguard!=='bishop')fail('Bishop Guard researched nothing for its bishops');
  if(picked.knights!=='knight')fail('Knights & Paladins picked '+picked.knights);
  return Object.keys(counts).join(' ')+'; picks '+JSON.stringify(picked);
});

console.log(failures?'\n'+failures+' failures':'\nall upgrade tests passed');
process.exit(failures?1:0);
