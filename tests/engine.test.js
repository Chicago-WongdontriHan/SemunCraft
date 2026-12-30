// Engine self-tests: determinism, clone independence, rule invariants over random
// games, and a speed benchmark. Run: node tests/engine.test.js [games]
'use strict';
const E=require('../js/engine.js');

const GAMES=+process.argv[2]||200;
let failures=0;
function fail(msg){failures++;if(failures<=10)console.log('  FAIL '+msg);}
function section(name,fn){
  const before=failures,t0=Date.now();
  const info=fn();
  console.log((failures===before?'ok  ':'FAIL')+' '+name+' ('+(Date.now()-t0)+' ms)'+(info?' — '+info:''));
}

// plays one game with random legal actions (Black uses the built-in AI in classic mode)
function playRandom(opts,pickSeed,onStep){
  const s=E.newGame(opts),pick=E.makeRandom(pickSeed);
  let steps=0;
  while(!s.over){
    if(s.mode==='classic'&&s.turn==='b'){E.botTurn(s);}
    else{
      const acts=E.legalActions(s);
      E.step(s,acts[Math.floor(pick()*acts.length)]);
    }
    steps++;
    if(onStep)onStep(s);
  }
  return{s,steps};
}

function invariants(s,label){
  const kings={w:0,b:0};
  s.board.forEach((p,i)=>{
    if(!p)return;
    if(s.blocked[i])fail(label+': '+p.type+' on an obstacle at '+E.sqName(s,i));
    if(!(p.hp>0&&p.hp<=p.maxHp))fail(label+': '+p.type+' at '+E.sqName(s,i)+' has hp '+p.hp+'/'+p.maxHp);
    if(p.type==='bishop'&&!((p.mana||0)>=0&&(p.mana||0)<=2))fail(label+': bishop mana '+p.mana);
    if(p.type==='king')kings[p.color]++;
  });
  if(kings.w>1||kings.b>1)fail(label+': more than one king per side');
  if(!s.level&&!s.over&&(kings.w!==1||kings.b!==1))fail(label+': a king is missing but the game is not over');
}

section('same seed and same choices give the same game',()=>{
  for(const mode of ['classic','pvp'])for(let seed=1;seed<=20;seed++){
    const a=playRandom({seed,mode,maxTurns:200},seed+1000).s;
    const b=playRandom({seed,mode,maxTurns:200},seed+1000).s;
    if(JSON.stringify(a)!==JSON.stringify(b))fail(mode+' seed '+seed+' diverged');
  }
});

section('clone() is independent of the original',()=>{
  const s=E.newGame({seed:7,mode:'pvp'});
  // put a delayed order on the board first: it is a piece's own nested object, and a copy must not share it
  const ord=E.legalActions(s).find(a=>a.type==='order');
  if(!ord)fail('no order to test the copy with');
  else E.step(s,ord);
  const before=JSON.stringify(s),c=E.clone(s);
  const pick=E.makeRandom(3);
  for(let k=0;k<30&&!c.over;k++){const acts=E.legalActions(c);E.step(c,acts[Math.floor(pick()*acts.length)]);}
  if(JSON.stringify(s)!==before)fail('stepping a clone changed the original');
});

section('invariants hold in random games',()=>{
  const results={w:0,b:0,draw:0};
  for(let n=0;n<GAMES;n++){
    const mode=n%2?'pvp':'classic',theme=['forest','jungle','desert','ocean'][n%4];
    const {s}=playRandom({seed:n+1,mode,theme,difficulty:n%4<2?'easy':'hard',fog:n%5===0,aiSight:n%3===0,maxTurns:400},n+5000,st=>invariants(st,mode+' game '+(n+1)));
    if(!s.winner)fail('game '+(n+1)+' ended without a winner');
    else results[s.winner]++;
  }
  return 'results '+JSON.stringify(results);
});

section('every legal action is accepted',()=>{
  const pick=E.makeRandom(99);
  for(let n=0;n<30;n++){
    const s=E.newGame({seed:500+n,mode:'pvp',aiSight:n%2===0,maxTurns:300});
    while(!s.over){
      const acts=E.legalActions(s,{anyTarget:true});
      for(const a of acts){
        const c=E.clone(s);
        try{E.step(c,a);}catch(e){fail('game '+n+': '+JSON.stringify(a)+' rejected: '+e.message);return;}
      }
      E.step(s,acts[Math.floor(pick()*acts.length)]);
    }
  }
});

section('illegal actions are rejected',()=>{
  const s=E.newGame({seed:1,mode:'pvp'});
  const bad=[{type:'move',from:0,to:1},{type:'spawn',from:0,to:0},{type:'merge',from:-1,to:3},{type:'fly'}];
  for(const a of bad){let threw=false;try{E.step(E.clone(s),a);}catch(e){threw=true;}if(!threw)fail('accepted '+JSON.stringify(a));}
});

section('fromSnapshot rebuilds a state, and act() applies just the action',()=>{
  const pick=E.makeRandom(21);
  let checked=0,kept=0;
  for(let n=0;n<40;n++){
    const s=E.newGame({seed:900+n,mode:n%2?'pvp':'classic',theme:['forest','jungle','desert','ocean'][n%4],maxTurns:200});
    while(!s.over){
      if(s.mode==='classic'&&s.turn==='b'&&n%4===0){E.botTurn(s);continue;}
      const r=E.fromSnapshot({cols:s.cols,rows:s.rows,theme:s.theme,mode:s.mode,board:s.board,tiles:s.tiles,turn:s.turn,
        turnCount:s.turnCount,spawns:s.spawns,targets:s.targets,hitBy:s.hitBy,acted:s.acted,fog:s.fog,maxTurns:s.maxTurns,
        orderLeft:s.orderLeft,elixir:s.elixir,mineTurns:s.mineTurns,goldSpent:s.goldSpent});
      for(const k of ['board','tiles','blocked','turn','turnCount','spawns','targets','mode','fog','elixir','mineTurns','goldSpent'])
        if(JSON.stringify(r[k])!==JSON.stringify(s[k])){fail('fromSnapshot differs in '+k);return;}
      const acts=E.legalActions(s),a=acts[Math.floor(pick()*acts.length)];
      // a knight's L-jump merge keeps the turn; an order doesn't
      const keeps=a.type==='merge'&&s.board[a.from].type==='knight'&&E.geo(s).kj[a.from].includes(a.to);
      const res=E.act(r,a),events=E.step(s,a);
      if(res.continues!==keeps)fail('continues should be '+keeps+' after '+JSON.stringify(a));
      if(JSON.stringify(res.events[0])!==JSON.stringify(events[0]))fail('act and step describe '+JSON.stringify(a)+' differently');
      // a merge that keeps the turn has no end-of-turn work, so both must leave the same board
      if(keeps){kept++;if(JSON.stringify(r.board)!==JSON.stringify(s.board))fail('boards differ after an action that kept the turn');}
      checked++;
    }
  }
  return checked+' actions, '+kept+' kept the turn';
});

section('fromSnapshot keeps the piece that holds its fire: a jump-merge, then a second action the same turn',()=>{
  const g=E.newGame({seed:1,mode:'classic'});
  const o={cols:g.cols,rows:g.rows,board:g.board,tiles:[],turn:'b',turnCount:g.turnCount,spawns:g.spawns,targets:g.targets};
  if(E.fromSnapshot(o).moved!==-1)fail('nothing has moved unless the snapshot says so');
  if(E.fromSnapshot({...o,moved:0}).moved!==0)fail('square 0 was lost');
  const s=E.fromSnapshot({...o,moved:30});
  E.act(s,E.legalActions(s).find(a=>a.type==='spawn'));
  if(s.moved!==30)fail('a spawn after the merge made it forget: '+s.moved);
});

section('undergrowth hides a piece until it fights from it',()=>{
  // an empty jungle board with two patches of undergrowth, d5 and h5 (row 4, columns 3 and 7)
  const s=E.newGame({seed:1,theme:'jungle',mode:'pvp'});
  const at=(r,c)=>r*s.cols+c,put=(r,c,type,color)=>{s.board[at(r,c)]={type,color,hp:E.STATS[type].hp,maxHp:E.STATS[type].maxHp};};
  s.board.fill(null);s.tiles.fill('');s.blocked.fill(false);s.targets={w:{},b:{}};
  s.tiles[at(4,3)]='undergrowth';s.tiles[at(4,7)]='undergrowth';
  put(8,0,'king','w');put(0,8,'king','b');
  put(4,1,'rook','w');           // two squares west of the thicket, in rook range
  put(4,3,'rook','b');           // hiding in it
  put(4,5,'pawn','w');           // two squares east: in the hidden rook's range, not next to it
  const wRook=at(4,1),bRook=at(4,3);
  if(!E.inCover(s,bRook,'w')||!E.concealed(s,bRook,'w'))fail('a rook alone in undergrowth should be hidden from White');
  if(E.getDests(s,wRook).attack.has(bRook))fail('White can drag an attack onto a hidden piece');
  if(E.computeActions(s,'w').some(a=>a.target===bRook))fail('White auto-attacks a hidden piece');
  if(E.legalActions(s,{anyTarget:true}).some(a=>a.type==='target'&&a.to===bRook))fail('White can lock onto a hidden piece');
  s.targets.w[wRook]=bRook;      // an old lock doesn't fire at it either
  if(E.computeActions(s,'w').some(a=>a.target===bRook))fail('a lock fires at a hidden piece');
  if(E.concealed(s,wRook,'b'))fail('a piece outside undergrowth is never hidden');
  put(3,2,'pawn','w');           // a White pawn stands right next to the thicket
  if(!E.concealed(s,bRook,'w'))fail('standing next to it no longer reveals a hidden piece by itself');
  // the hidden rook fires out of cover, at the pawn two squares east: that reveals it, from this turn on
  const shot=E.computeActions(s,'b').find(a=>a.attacker===bRook&&a.target===at(4,5));
  if(!shot)fail('the hidden rook should still fire out of cover');
  E.applyAttacks(s,[shot],'b');
  if(E.concealed(s,bRook,'w'))fail('firing out of cover should reveal it');
  if(!E.getDests(s,wRook).attack.has(bRook))fail('once revealed, White can attack it');
  if(!E.computeActions(s,'w').some(a=>a.attacker===wRook&&a.target===bRook))fail('once revealed, a lock should fire');
  // a later upkeep only clears STALE reveals (a piece no longer standing where it was spotted); it
  // does not wholesale re-hide a piece still holding the square that gave it away
  E.upkeep(s,'w',[]);
  if(E.concealed(s,bRook,'w'))fail('it stays revealed while it holds the square that gave it away');
  // it moves to a second patch of undergrowth: judged fresh there, hidden again
  const movedTo=at(4,7);
  s.board[movedTo]=s.board[bRook];s.board[bRook]=null;
  if(!E.concealed(s,movedTo,'w'))fail('moving to a different patch of undergrowth should hide it again');
  // an order arriving on a hidden enemy's own square discovers it regardless, and reveals it
  s.board[wRook]=null;s.targets={w:{},b:{}};
  const pawnAt=at(5,6);put(5,6,'pawn','w');   // diagonal to it: the only way a pawn strikes
  s.board[pawnAt].order={to:movedTo,turns:1};
  s.orderLeft={w:1,b:1};
  const before=s.board[movedTo].hp;
  E.upkeep(s,'w',[]);
  if(s.board[movedTo].hp>=before)fail('an order arriving on a hidden enemy should strike it, not lapse');
  if(E.concealed(s,movedTo,'w'))fail('an order that strikes a hidden enemy should reveal it');
});

section('undergrowth hides a piece from a person for good, who may aim at the bush by hand',()=>{
  const s=E.newGame({seed:1,theme:'jungle',mode:'pvp',byHand:{w:true}});
  const at=(r,c)=>r*s.cols+c,put=(r,c,type,color,x)=>{s.board[at(r,c)]=Object.assign({type,color,hp:E.STATS[type].hp,maxHp:E.STATS[type].maxHp},x);};
  s.board.fill(null);s.tiles.fill('');s.blocked.fill(false);s.targets={w:{},b:{}};
  const bush=at(4,3),empty=at(6,1),wRook=at(4,1);
  s.tiles[bush]=s.tiles[empty]='undergrowth';
  put(8,8,'king','w');put(0,8,'king','b');put(4,1,'rook','w');put(4,3,'rook','b',{exposedAt:bush});
  if(!E.concealed(s,bush,'w'))fail('a piece that has fought from a bush should stay hidden from a person');
  if(E.computeActions(s,'w').length)fail('nothing should fire at a bush by itself');
  if(JSON.stringify(E.bushAims(s,wRook).sort((a,b)=>a-b))!==JSON.stringify([bush,empty]))fail('both bushes in range can be aimed at, the empty one too');
  if(E.bushAims(s,at(8,8)).length)fail('a bush out of range can be aimed at');
  const a={type:'target',from:wRook,to:bush};
  if(!E.isLegal(s,a))fail('aiming at a bush should be legal');
  const c=E.clone(s);E.step(c,a);
  if(c.board[bush].hp!==s.board[bush].hp-1)fail('the aimed shot should land on whoever hides there');
  if(!E.concealed(c,bush,'w'))fail('being hit should not give the piece away');
  if(Object.keys(c.targets.w).length)fail('an aim at a bush should last one volley');
  const hp=c.board[bush].hp;c.turn='w';E.step(c,{type:'skip'});
  if(c.board[bush].hp!==hp)fail('the piece fired again without being told to');
  // at an empty bush: the shot is spent there, not on an enemy in plain sight
  put(3,1,'pawn','b');const e=E.clone(s);E.step(e,{type:'target',from:wRook,to:empty});
  if(!e.board[at(3,1)])fail('a piece aimed at an empty bush should not fire elsewhere as well');
  // a bishop and a Paladin too, and a Paladin leaps in; an AI's side has no such aim
  for(const[r,cc,type]of [[6,5,'bishop'],[2,2,'paladin']]){
    const k=E.clone(s);k.board[wRook]=null;k.board[at(r,cc)]={type,color:'w',hp:3,maxHp:3,mana:1};
    E.step(k,{type:'target',from:at(r,cc),to:bush});
    if(type==='bishop'?k.board[bush].hp!==s.board[bush].hp-1:!(k.board[bush]&&k.board[bush].type==='paladin'))fail('a '+type+' aimed at a bush should strike it');
  }
  s.byHand={w:false,b:false};
  if(E.bushAims(s,wRook).length)fail('an AI side should not aim blind');
  if(E.concealed(s,bush,'w'))fail('to an AI the piece gave itself away');
});

section("a pawn's first move can also push two squares sideways along its own rank, not just dead ahead",()=>{
  const s=E.newGame({seed:1,mode:'pvp',theme:'forest'});
  s.board.fill(null);s.tiles.fill('');s.blocked.fill(false);s.targets={w:{},b:{}};
  const at=(r,c)=>r*s.cols+c,put=(r,c,type,color,extra)=>{s.board[at(r,c)]=Object.assign({type,color,hp:E.STATS[type].hp,maxHp:E.STATS[type].maxHp},extra);};
  put(8,0,'king','w');put(0,8,'king','b');
  const p=at(4,4);put(4,4,'pawn','w',{firstMove:true});
  const dests=E.getDests(s,p).move;
  if(!dests.has(at(4,6)))fail('two squares right along its own rank should be a legal first move');
  if(!dests.has(at(4,2)))fail('two squares left along its own rank should be a legal first move');
  if(!dests.has(at(2,4)))fail('two squares dead ahead should still be a legal first move');
  // a piece in the way, on the passed-over square or the landing square, blocks it in either direction
  const s2=E.clone(s);
  s2.board[at(4,5)]={type:'pawn',color:'b',hp:1,maxHp:1};
  if(E.getDests(s2,p).move.has(at(4,6)))fail('a piece on the passed-over square should block the sideways push');
  const s3=E.clone(s);
  s3.board[at(4,2)]={type:'pawn',color:'b',hp:1,maxHp:1};
  if(E.getDests(s3,p).move.has(at(4,2)))fail('the landing square must be empty too');
  // spent once it has moved at all
  const s4=E.clone(s);E.step(s4,{type:'move',from:p,to:at(4,3)},{trusted:true});
  if(E.getDests(s4,at(4,3)).move.has(at(4,1)))fail('the double push is gone after any first move, including a single step');
});

section('a spring holds up to SPRING_CAP Elixir of its own, runs dry, and gains 1 back every SPRING_REFILL turns',()=>{
  const s=E.newGame({seed:1,mode:'pvp',theme:'forest'});
  s.board.fill(null);s.tiles.fill('');s.blocked.fill(false);s.targets={w:{},b:{}};
  const at=(r,c)=>r*s.cols+c;
  s.board[at(8,0)]={type:'king',color:'w',hp:5,maxHp:5};s.board[at(0,8)]={type:'king',color:'b',hp:5,maxHp:5};
  const si=at(4,4);s.tiles[si]='spring';
  s.board[si]={type:'pawn',color:'w',hp:1,maxHp:1};   // a plain White pawn parked on the spring
  s.springs=E.freshSprings(s.tiles);
  if(s.springs[si].stock!==E.SPRING_CAP)fail('a spring should start full ('+E.SPRING_CAP+'), got '+s.springs[si].stock);
  const skip=()=>E.step(s,{type:'skip'},{trusted:true});   // both sides just pass; only White holds the spring
  // one White turn every round pays 0.5, so it takes SPRING_CAP/0.5 White turns to run it dry
  for(let k=0;k<E.SPRING_CAP/0.5;k++){skip();skip();}
  if(s.springs[si].stock!==0)fail('should be dry after draining it, stock is '+s.springs[si].stock);
  if(s.elixir.w!==E.SPRING_CAP)fail('should have banked exactly '+E.SPRING_CAP+' Elixir, banked '+s.elixir.w);
  // it counts its own cooldown down by 1 every half-turn from here (own countdown, not a shared clock —
  // see creditSprings), and only gains +1 once that reaches zero — not a jump straight back to full
  for(let guard=0;s.springs[si].stock===0&&guard<50;guard++){
    if(s.elixir.w!==E.SPRING_CAP)fail('a dry spring should not pay anything more');
    skip();
  }
  if(s.springs[si].stock!==1)fail('should have gained exactly +1, not jumped to full, stock is '+s.springs[si].stock);
  // the pawn never left, so as soon as the spring has anything in it again, holding it pays out again —
  // it doesn't need to reach the cap first (with a permanent holder drawing 0.5 every White turn against
  // only +1 every SPRING_REFILL turns, it never will: extraction outpaces regen, same as a real siege)
  skip();
  if(s.elixir.w!==E.SPRING_CAP+.5)fail('a spring with any stock left should keep paying its holder, banked '+s.elixir.w);
});

section('an unheld spring still gains its regen ticks on its own clock',()=>{
  const s=E.newGame({seed:2,mode:'pvp',theme:'forest'});
  s.board.fill(null);s.tiles.fill('');s.blocked.fill(false);s.targets={w:{},b:{}};
  const at=(r,c)=>r*s.cols+c;
  s.board[at(8,0)]={type:'king',color:'w',hp:5,maxHp:5};s.board[at(0,8)]={type:'king',color:'b',hp:5,maxHp:5};
  const si=at(4,4);s.tiles[si]='spring';   // nobody standing on it
  s.springs=E.freshSprings(s.tiles);
  s.springs[si].stock=0;s.springs[si].cooldown=E.SPRING_REFILL;   // already dry, cooldown just queued up
  const skip=()=>E.step(s,{type:'skip'},{trusted:true});
  for(let guard=0;s.springs[si].cooldown>1&&guard<50;guard++){
    if(s.springs[si].stock!==0)fail('gained a tick too early with nobody standing on it');
    skip();
  }
  skip();
  if(s.springs[si].stock!==1)fail('an unheld spring should gain +1 on schedule too, stock is '+s.springs[si].stock);
  // and it keeps ticking upward on its own, unheld, until it caps out
  for(let guard=0;s.springs[si].stock<E.SPRING_CAP&&guard<100;guard++)skip();
  if(s.springs[si].stock!==E.SPRING_CAP)fail('an unheld spring should still climb all the way to the cap, stock is '+s.springs[si].stock);
});

section('an AI side attacks only what it sees; reading where the enemy stands is not enough',()=>{
  // an empty 9x9 board: a White Siege at e1 (row 8, column 4) and a Black pawn four squares up the file
  const mk=aiSight=>{
    const s=E.newGame({seed:1,mode:'pvp',theme:'forest',aiSight});
    s.board.fill(null);s.tiles.fill('');s.blocked.fill(false);s.targets={w:{},b:{}};
    const put=(r,c,type,color)=>{s.board[r*s.cols+c]={type,color,hp:E.STATS[type].hp,maxHp:E.STATS[type].maxHp};};
    put(8,0,'king','w');put(0,8,'king','b');put(8,4,'siege','w');put(4,4,'pawn','b');
    return{s,put,siege:8*9+4,pawn:4*9+4};
  };
  const shoots=(s,siege,pawn)=>E.computeActions(s,'w').some(a=>a.attacker===siege&&a.target===pawn);
  let m=mk(false);
  if(!shoots(m.s,m.siege,m.pawn))fail('without aiSight the Siege should reach 4 squares');
  m=mk(true);
  if(m.s.aiSight.w!==true||m.s.aiSight.b!==true)fail('aiSight:true should limit both sides');
  if(E.visible(m.s,m.pawn,'w'))fail('the pawn four squares from the Siege is out of sight');
  if(shoots(m.s,m.siege,m.pawn))fail('an AI side fired at a square it could not see');
  if(E.legalActions(m.s,{anyTarget:true}).some(a=>a.type==='target'&&a.to===m.pawn))fail('an AI side may lock onto a square it cannot see');
  m.s.targets.w[m.siege]=m.pawn;
  if(shoots(m.s,m.siege,m.pawn))fail('a lock on an unseen target fired');
  // a scry lights it, and a piece of its own within two squares does too
  m.s.scans.push({tiles:[m.pawn],turns:2,color:'w'});
  if(!shoots(m.s,m.siege,m.pawn))fail('a scried square should be in reach');
  m=mk(true);m.put(6,4,'pawn','w');
  if(!shoots(m.s,m.siege,m.pawn))fail('a spotter two squares away should light the target');
  m=mk({w:false,b:true});
  if(!shoots(m.s,m.siege,m.pawn))fail('aiSight for Black alone must not limit White');
  m.s.turn='b';
  const bp=E.clone(m.s);
  if(JSON.stringify(bp.aiSight)!==JSON.stringify(m.s.aiSight))fail('clone lost aiSight');
  // the Mage's meteor needs all four squares in sight
  m=mk(true);m.s.board[m.siege]={type:'mage',color:'w',hp:3,maxHp:3,mana:2};
  const meteors=E.legalActions(m.s).filter(a=>a.type==='meteor');
  if(!meteors.length)fail('a Mage should be able to cast on squares it sees');
  for(const a of meteors)for(const j of [a.to,a.to+1,a.to+m.s.cols,a.to+m.s.cols+1])if(!E.visible(m.s,j,'w'))fail('a Meteor on '+j+' which its caster cannot see');
  m=mk(false);m.s.board[m.siege]={type:'mage',color:'w',hp:3,maxHp:3,mana:2};
  if(E.legalActions(m.s).filter(a=>a.type==='meteor').length<=meteors.length)fail('without aiSight the Mage should have more Meteor squares');
});

section('a piece arriving by delayed order fires at once, before its side acts, and does not move again that turn; a rolling Siege does neither',()=>{
  const board=()=>{
    const s=E.newGame({seed:3,mode:'classic',theme:'forest',aiSight:{w:false,b:false}});
    s.board.fill(null);s.tiles.fill('');s.blocked.fill(false);s.targets={w:{},b:{}};s.springs={};
    s.board[8*9+0]={type:'king',color:'w',hp:5,maxHp:5};s.board[0*9+8]={type:'king',color:'b',hp:5,maxHp:5};
    s.turn='w';return s;
  };
  const at=(r,c)=>r*9+c,skip=s=>E.step(s,{type:'skip'},{trusted:true});
  // a White pawn ordered a square nearer, to stand diagonally beside a Black Knight it can't reach from where it starts
  // (and that Knight can't reach it from either square: neither is an L-jump away)
  const s=board();
  s.board[at(6,6)]={type:'pawn',color:'w',hp:1,maxHp:1};
  s.board[at(4,4)]={type:'knight',color:'b',hp:4,maxHp:4};
  E.step(s,{type:'order',from:at(6,6),to:at(5,5),turns:1},{trusted:true});
  if(s.turn==='w')skip(s);                       // White's turn ends with the pawn still at home
  skip(s);                                        // Black's turn ends; White's turn begins, and the order lands
  if(!(s.board[at(5,5)]&&s.board[at(5,5)].type==='pawn'))fail('the ordered pawn did not arrive at the head of its turn');
  if(s.turn!=='w'||!s.board[at(4,4)]||s.board[at(4,4)].hp!==3)fail('the pawn did not fire as it landed (Knight at '+(s.board[at(4,4)]?s.board[at(4,4)].hp:'none')+' HP)');
  const own=E.legalActions(s).filter(a=>a.from===at(5,5));
  if(own.some(a=>a.type==='move'||a.type==='merge'))fail('a pawn that came in by order may move again that turn');
  if(!own.some(a=>a.type==='order'))fail('a pawn that came in by order can not be given its next order');
  if(!E.legalActions(s).some(a=>a.type==='move'&&a.from===at(8,0)))fail('the rest of the side can not move');
  // nobody merges into it that turn either: a Knight's jump-merge plays on, so the new piece could have gone on at once
  const m=E.clone(s);
  m.board[at(7,4)]={type:'knight',color:'w',hp:2,maxHp:2};m.board[at(6,5)]={type:'pawn',color:'w',hp:1,maxHp:1};m.board[at(5,4)]={type:'pawn',color:'w',hp:1,maxHp:1};
  if(E.legalActions(m).some(a=>a.type==='merge'&&a.to===at(5,5)))fail('a piece may merge into the pawn that has just landed');
  delete m.board[at(5,5)].landed;
  if(E.legalActions(m).filter(a=>a.type==='merge'&&a.to===at(5,5)).length!==3)fail('three pieces should be able to merge into it the turn after');
  skip(s);                                        // the same turn ends: it has had its shot
  if(!s.board[at(4,4)]||s.board[at(4,4)].hp!==3)fail('the pawn that fired as it landed fired again at the end of the turn');
  skip(s);
  if(!E.legalActions(s).some(a=>a.type==='move'&&a.from===at(5,5)))fail('the pawn can not move the turn after');
  // nobody in reach as it lands: it still has its shot at the end of the turn
  const u=board();
  u.board[at(6,6)]={type:'pawn',color:'w',hp:1,maxHp:1};
  E.step(u,{type:'order',from:at(6,6),to:at(5,5),turns:1},{trusted:true});
  skip(u);
  u.board[at(4,4)]={type:'knight',color:'b',hp:4,maxHp:4};
  skip(u);
  if(!u.board[at(4,4)]||u.board[at(4,4)].hp!==3)fail('a pawn that found nobody as it landed lost its shot for the turn');
  // a Siege's order is a roll to the square beside it, and it spends that turn rolling
  const t=board();
  t.board[at(6,6)]={type:'siege',color:'w',hp:6,maxHp:6,sieged:true};
  E.step(t,{type:'order',from:at(6,6),to:at(6,5),turns:1},{trusted:true});
  if(t.turn==='w')skip(t);
  skip(t);
  if(!(t.board[at(6,5)]&&t.board[at(6,5)].type==='siege'))fail('the ordered Siege did not roll');
  else if(!t.board[at(6,5)].rolled)fail('a Siege that rolled by order is not holding its fire');
});

section('a piece holds its fire on its old square on its moving turn only; an order that strikes is its one shot',()=>{
  const board=()=>{
    const s=E.newGame({seed:3,mode:'classic',theme:'forest',aiSight:{w:false,b:false}});
    s.board.fill(null);s.tiles.fill('');s.blocked.fill(false);s.targets={w:{},b:{}};s.springs={};
    s.board[8*9+0]={type:'king',color:'w',hp:5,maxHp:5};s.board[0*9+8]={type:'king',color:'b',hp:5,maxHp:5};
    s.turn='w';return s;
  };
  const at=(r,c)=>r*9+c,skip=s=>E.step(s,{type:'skip'},{trusted:true}),pawn=at(6,4);
  const knight=()=>({type:'knight',color:'b',hp:4,maxHp:4}),hp=(s,j)=>s.board[j]?s.board[j].hp:0;
  // a helmeted White pawn with a Black Knight in its reach (helmeted, so the Knight's own volley can't end the test)
  const setup=()=>{
    const s=board();
    s.board[pawn]={type:'pawn',color:'w',hp:3,maxHp:3,fortified:true};
    const near=[at(5,3),at(5,4),at(5,5)].find(j=>{s.board[j]=knight();
      const ok=E.computeActions(s,'w').some(a=>a.attacker===pawn&&a.target===j);s.board[j]=null;return ok;});
    if(near!==undefined)s.board[near]=knight();
    return{s,near};
  };
  const control=setup();
  if(control.near===undefined){fail('setup: no square in the pawn\'s reach');return;}
  skip(control.s);
  if(hp(control.s,control.near)!==3)fail('setup: without an order the pawn should have fired');
  // ordered one turn ahead: the turn it is ordered is its moving turn, and it holds its fire
  const one=setup();
  const order1=E.legalActions(one.s).find(a=>a.type==='order'&&a.from===pawn&&a.turns===1);
  if(!order1){fail('setup: the pawn has no one-turn order');return;}
  E.step(one.s,order1,{trusted:true});
  if(one.s.turn==='w')skip(one.s);
  if(hp(one.s,one.near)!==4)fail('the pawn fired from the square it is leaving, on its moving turn');
  // an order whose square an enemy has stepped onto strikes it instead; that strike is the turn's one shot
  const t=board();
  t.board[pawn]={type:'pawn',color:'w',hp:3,maxHp:3,fortified:true};
  E.step(t,{type:'order',from:pawn,to:at(5,5),turns:1},{trusted:true});
  if(t.turn==='w')skip(t);
  t.board[at(5,5)]=knight();                      // a Black Knight steps onto the reserved square
  skip(t);                                        // Black's turn ends; White's begins, and the order strikes
  if(hp(t,at(5,5))!==3)fail('the order did not strike the Knight standing on its square');
  skip(t);
  if(hp(t,at(5,5))!==3)fail('the pawn whose order struck fired again from the square it never left');
  skip(t);skip(t);                                // its next turn, it fires as usual
  if(hp(t,at(5,5))!==2)fail('the pawn should fire as usual the turn after its order struck');
});

section('a pawn, helmeted or not, attacks only the four squares diagonally beside it, and still moves in all 8',()=>{
  for(const fortified of [false,true])for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
    if(!dr&&!dc)continue;
    const s=E.newGame({seed:3,mode:'classic',theme:'forest'}),at=(r,c)=>r*9+c,i=at(4,4),j=at(4+dr,4+dc);
    s.board.fill(null);s.blocked.fill(false);s.tiles.fill('');s.targets={w:{},b:{}};
    s.board[at(8,0)]={type:'king',color:'w',hp:5,maxHp:5};s.board[at(0,8)]={type:'king',color:'b',hp:5,maxHp:5};
    s.board[i]={type:'pawn',color:'w',hp:fortified?3:1,maxHp:fortified?3:1,...(fortified?{fortified}:{})};
    if(!E.getDests(s,i).move.has(j))fail('a pawn should be able to step '+dr+','+dc);
    s.board[j]={type:'knight',color:'b',hp:4,maxHp:4};
    const hits=dr!==0&&dc!==0,where=dr+','+dc+(fortified?' (helmet)':'');
    if(E.getDests(s,i).attack.has(j)!==hits)fail('aiming at '+where+' should be '+hits);
    if(E.computeActions(s,'w').some(a=>a.attacker===i&&a.target===j)!==hits)fail('firing at '+where+' should be '+hits);
    s.targets.w[i]=j;
    if(E.computeActions(s,'w').some(a=>a.attacker===i&&a.target===j)!==hits)fail('a lock at '+where+' should fire: '+hits);
  }
});

section('a bishop strips the helmet off an enemy fortified pawn within 2 squares, for good',()=>{
  const s=E.newGame({seed:3,mode:'classic',theme:'forest',aiSight:{w:false,b:false}});
  s.board.fill(null);s.tiles.fill('');s.blocked.fill(false);s.targets={w:{},b:{}};s.springs={};
  const at=(r,c)=>r*9+c,skip=t=>E.step(t,{type:'skip'},{trusted:true}),bishop=at(6,4);
  s.board[at(8,0)]={type:'king',color:'w',hp:5,maxHp:5};s.board[at(0,8)]={type:'king',color:'b',hp:5,maxHp:5};
  s.board[bishop]={type:'bishop',color:'w',hp:10,maxHp:10,mana:2};   // sturdy: Black's pawns shoot at it on their turn
  const helmet=()=>({type:'pawn',color:'b',hp:3,maxHp:3,fortified:true});
  s.board[at(5,5)]=helmet();   // one diagonal step: in reach
  s.board[at(4,6)]=helmet();   // two diagonal steps, behind the first: in reach, over it
  s.board[at(4,2)]=helmet();   // two diagonal steps the other way: in reach
  s.board[at(5,4)]=helmet();   // straight ahead: in reach (any direction)
  s.board[at(4,3)]=helmet();   // a knight's jump away: in reach (within 2)
  s.board[at(3,7)]=helmet();   // three steps: too far
  s.board[at(6,1)]=helmet();   // three along the row: too far
  s.blocked[at(5,3)]=true;     // an obstacle in between stops nothing
  s.board[at(7,5)]={type:'pawn',color:'b',hp:1,maxHp:1};   // in reach, but no helmet to strip
  s.turn='w';
  const before=E.clone(s),was=j=>s.board[j]&&s.board[j].stripped;
  if(E.legalActions(s).some(a=>a.type==='strip'))fail('a strip should not be an action any more');
  const reach=[at(4,2),at(4,3),at(4,6),at(5,4),at(5,5)].sort((a,b)=>a-b);
  if(JSON.stringify(E.stripReach(s,bishop).filter(j=>s.board[j]&&s.board[j].fortified))!==JSON.stringify(reach))fail('strip reach is wrong');
  // the healthiest first, then the nearest: a wounded one beside it waits
  s.board[at(5,4)].hp=2;
  let ev=skip(s).filter(e=>e.type==='strip');
  if(JSON.stringify(ev)!==JSON.stringify([{type:'strip',from:bishop,to:at(5,5)}]))fail('the end of the turn stripped '+JSON.stringify(ev));
  if(s.board[bishop].mana!==1)fail('a strip should cost the bishop 1 mana, it has '+s.board[bishop].mana);
  if(s.turn!=='b')fail('the turn should have passed');
  // it fires in the same volley, at the pawn it has just bared or the plain one beside it (1 HP both)
  if(s.board[at(5,5)]&&s.board[at(7,5)])fail('the bishop should still shoot after stripping');
  // with nobody to shoot it, the bare pawn: plain, 1 HP, marked, never to be fortified again
  const u=E.clone(before);u.board[at(5,5)]=null;u.board[at(5,4)].hp=1;u.board[at(4,2)]=u.board[at(4,6)]=null;
  skip(u);
  const t=u.board[at(4,3)];
  if(!t||t.fortified||!t.stripped||t.hp!==1||t.maxHp!==1)fail('the stripped pawn should be a plain 1-HP pawn, marked stripped: '+JSON.stringify(t));
  if(!E.clone(u).board[at(4,3)].stripped)fail('clone lost the stripped mark');
  if(E.legalActions(u).some(a=>a.type==='fortify'&&a.from===at(4,3)))fail('a stripped pawn was offered Fortify');
  // a bishop that moved this turn strips from where it now stands; one without mana doesn't
  const m=E.clone(before);m.board.forEach((p,i)=>{if(p&&p.type==='pawn')m.board[i]=null;});m.board[at(3,6)]=helmet();
  ev=E.step(m,{type:'move',from:bishop,to:at(5,5)});
  if(!ev.some(e=>e.type==='strip'&&e.from===at(5,5)&&e.to===at(3,6)))fail('a bishop that moved should strip too: '+JSON.stringify(ev));
  const n=E.clone(before);n.board[bishop].mana=0;
  if(skip(n).some(e=>e.type==='strip'))fail('a bishop without mana stripped');
  // Black's bishops do the same as Black's turn ends
  const k=E.clone(before);k.board.fill(null);k.board[at(8,0)]={type:'king',color:'w',hp:5,maxHp:5};k.board[at(0,8)]={type:'king',color:'b',hp:5,maxHp:5};
  k.board[at(3,3)]={type:'bishop',color:'b',hp:3,maxHp:3,mana:1};k.board[at(5,3)]={type:'pawn',color:'w',hp:3,maxHp:3,fortified:true};
  if(skip(k).some(e=>e.type==='strip'))fail("Black's bishop stripped on White's turn");
  if(!skip(k).some(e=>e.type==='strip'&&e.to===at(5,3)))fail("Black's bishop should strip as Black's turn ends");
});

section('an order takes the whole turn: one a turn, a pawn\'s as well as a Siege\'s',()=>{
  const s=E.newGame({seed:5,mode:'classic',theme:'forest'});
  const first=E.legalActions(s).find(a=>a.type==='order'&&s.board[a.from].type==='pawn'&&a.turns===1);
  if(!first){fail('setup: no pawn order at the start');return;}
  E.step(s,first);
  if(s.turn!=='b')fail("a pawn's order should end the turn");
  E.step(s,{type:'skip'});
  if(s.turn!=='w'||!s.board[first.to]||s.board[first.to].color!=='w')fail('the order should have landed at the head of the next turn');
  const kinds=new Set(E.legalActions(s).map(a=>a.type));
  if(!kinds.has('spawn')||!kinds.has('order'))fail('the next turn should offer everything again: '+[...kinds]);
  // random games: never two orders by one side in one turn
  const pick=E.makeRandom(11);let orders=0,bad=0;
  for(let g=0;g<40;g++){
    const t=E.newGame({seed:100+g,mode:'pvp',maxTurns:200});
    while(!t.over){const acts=E.legalActions(t),a=acts[Math.floor(pick()*acts.length)],me=t.turn;E.step(t,a);if(a.type==='order'){orders++;if(!t.over&&t.turn===me)bad++;}}
  }
  if(bad||!orders)fail(bad+' of '+orders+' orders left the turn going');
});

// Pip, the campaign's hero (js/utils/skills.js): a 5x5 board with him in the middle and black Rooks around him
section('Pip the hero',()=>{
  const board=(hero,foes,friends)=>E.newGame({seed:1,level:{cols:5,rows:5,theme:'forest',winType:'destroy_all',allowSpawn:true,gold:5,obstacles:[],
    white:[{type:'king',r:4,c:0},{type:'pawn',r:2,c:2,hero},...(friends||[])],black:foes.map(([r,c])=>({type:'rook',r,c}))}});
  const near=[[1,1],[1,2],[1,3],[2,1],[2,3],[3,1],[3,2],[3,3]];
  for(const[hero,hp,hit,reach]of[[{hp:2},2,1,4],[{hp:6,shield:true},6,1,4],[{hp:4,sword:true},4,2,4],[{hp:6,shield:true,sword:true,captain:true},6,2,8]]){
    const s=board(hero,near),name=JSON.stringify(hero);
    if(s.board[12].hp!==hp||s.board[12].maxHp!==hp)fail(name+' health '+s.board[12].hp);
    if(E.getDests(s,12).attack.size!==reach)fail(name+' reaches '+E.getDests(s,12).attack.size);
    const t=board(hero,[[1,1]]),was=t.board[6].hp;
    E.step(t,{type:'skip'});
    if(was-t.board[6].hp!==hit)fail(name+' hits for '+(was-t.board[6].hp));
  }
  const s=board({hp:2},[[0,4]],[{type:'pawn',r:2,c:1},{type:'pawn',r:3,c:2}]);
  if(E.legalActions(s).some(a=>a.type==='merge'&&(a.from===12||a.to===12)))fail('Pip can merge');
  if(E.legalActions(s).some(a=>a.type==='fortify'&&a.from===12))fail('Pip can be fortified');
  if(!E.legalActions(s).some(a=>a.type==='fortify'))fail('a plain pawn cannot be fortified');
  if(E.clone(s).board[12].hero===undefined)fail('a clone loses the hero');
});

// Magpie, the enemy's hero: `hero` on a black piece, by the same rules, and the stage that ends with him (destroy_hero)
section('Magpie, the enemy hero',()=>{
  const board=(hero,white,more)=>E.newGame({seed:1,level:{cols:5,rows:5,theme:'jungle',enemy:'turtle',winType:'destroy_hero',allowSpawn:true,obstacles:[],turnLimit:30,
    white:[{type:'king',r:4,c:4},...white],black:[{type:'pawn',r:2,c:2,hero},...(more||[])]}});
  for(const[hero,hit,reach]of[[{hp:4},1,4],[{hp:5,sword:true},2,4],[{hp:6,shield:true,sword:true,captain:true},2,8]]){
    const near=[[1,1],[1,2],[1,3],[2,1],[2,3],[3,1],[3,2],[3,3]].map(([r,c])=>({type:'siege',r,c}));
    const s=board(hero,near);
    if(s.board[12].hp!==hero.hp||s.board[12].maxHp!==hero.hp)fail('health '+s.board[12].hp);
    if(E.getDests(s,12).attack.size!==reach)fail(JSON.stringify(hero)+' reaches '+E.getDests(s,12).attack.size);
    const t=board(hero,[{type:'siege',r:1,c:1}]),was=t.board[6].hp;
    E.step(t,{type:'skip'});E.step(t,{type:'skip'});
    if(was-t.board[6].hp!==hit)fail(JSON.stringify(hero)+' hits for '+(was-t.board[6].hp));
  }
  const s=board({hp:4},[],[{type:'pawn',r:2,c:1}]);
  E.step(s,{type:'skip'});
  if(E.legalActions(s).some(a=>a.type==='merge'&&(a.from===12||a.to===12)))fail('Magpie can merge');
  if(E.legalActions(s).some(a=>a.type==='fortify'&&a.from===12))fail('Magpie can be fortified');
  // his fall wins it, whoever else is left; theirs does not
  const t=board({hp:1},[{type:'rook',r:4,c:2}],[{type:'rook',r:0,c:0}]);
  E.step(t,{type:'skip'});
  if(!t.over||t.winner!=='w')fail('his fall did not win the stage');
  const u=board({hp:4},[{type:'rook',r:4,c:0}],[{type:'pawn',r:2,c:0}]);
  E.step(u,{type:'skip'});
  if(u.over)fail('a guard counted for him');
});

// js/utils/boss-rules.js: one very strong enemy that marks the squares it will hit, and strikes them after White's turn
section('the monsters: marks a turn ahead, patterns that change, and no way round their Health',()=>{
  const sea=[0,1,2,3,4,5,6].flatMap(c=>[[0,c,'sea'],[1,c,'sea']]);
  const stage=(black,white,more)=>E.newGame({seed:1,level:Object.assign({cols:7,rows:7,theme:'desert',winType:'slay',obstacles:[],white:[{type:'king',r:6,c:0,plus:90},...(white||[])],black:[black]},more)});
  const mummy={type:'mummy',r:2,c:3},kraken={type:'kraken',r:0,c:3,lairs:[[0,3],[1,1]]};
  const at=s=>s.board.findIndex(p=>p&&p.boss),turn=s=>{E.step(s,{type:'skip'});return s.over?[]:E.botTurn(s);};
  // nothing is ever hit that was not marked the turn before, and everything marked is
  for(const[m,more]of[[mummy,{}],[kraken,{theme:'ocean',tiles:sea}]]){
    const s=stage(m,[{type:'king',r:6,c:6,plus:90}],more),seen=[];
    for(let n=0;n<40;n++){
      const b=s.board[at(s)].boss,due=new Set(b.marks.filter(k=>k.turns===1).flatMap(k=>k.tiles)),stood=[42,48].filter(i=>due.has(i));
      seen.push(b.phase);
      const hit=turn(s).filter(e=>e.boss).map(e=>e.to);
      if(hit.join()!==stood.join())fail(m.type+' turn '+n+' hit '+hit+', marked '+stood);
    }
    for(let n=0;n<36;n++)if(seen[n+4]!==(seen[n]+1)%3){fail(m.type+' changes its pattern on the wrong turn: '+seen.join(''));break;}
  }
  // the lance does 3 and the Paladin stays where it is; a clone's monster is its own
  let s=stage(mummy,[{type:'paladin',r:4,c:4}]);
  const copy=E.clone(s);E.step(s,{type:'target',from:32,to:17});
  if(s.board[17].hp!==15||s.board[32]===null)fail('the lance left '+s.board[17].hp+' Health');
  s.board[17].boss.marks.push({tiles:[1],turns:1,dmg:1,look:'wraps'});
  if(copy.board[17].hp!==18||copy.board[17].boss.marks.length)fail('a clone shares its monster');
  // a piece on a grave keeps it shut; the other opens
  s=stage(mummy);for(let n=0;n<12&&!s.board[at(s)].boss.rise.length;n++)turn(s);
  const[g1,g2]=s.board[at(s)].boss.rise;s.board[g1]={type:'rook',color:'w',hp:9,maxHp:9};
  E.step(s,{type:'skip'});E.botTurn(s);
  if(!s.board[g1]||s.board[g1].type!=='rook')fail('a pawn climbed out under a rook');
  if(!s.board.some((p,i)=>p&&p.color==='b'&&p.type==='pawn'))fail('no pawn climbed out of the free grave '+g2);
  // the monster falls and the stage is won, pawns of its own or not
  s.board[at(s)].hp=1;s.board[at(s)+(at(s)>41?-7:7)]={type:'queen',color:'w',hp:5,maxHp:5};E.step(s,{type:'skip'});
  if(s.winner!=='w')fail('the monster fell and the stage was not won');
  // through the ink only a piece within 2 squares hits it; a rock keeps the wave off the two squares behind it
  s=stage(kraken,[{type:'rook',r:3,c:3}],{theme:'ocean',tiles:sea,obstacles:[[3,5]]});
  s.board[24].hp=99;s.board[3].hp=s.board[3].maxHp=999;let inked=0,waves=0;
  for(let n=0;n<24;n++){
    const p=s.board[at(s)],b=p.boss;
    if(b.ink){inked++;if(E.getDests(s,24).attack.has(at(s)))fail('a rook 3 squares away sees through the ink');}
    for(const m of b.marks)if(m.look==='wave'){waves++;if([33,40].some(j=>m.tiles.includes(j)))fail('the wave wets the squares behind a rock');}
    turn(s);
  }
  if(!inked||!waves)fail('no ink ('+inked+') or no wave ('+waves+')');
});

section('pirates: a landing nobody meets takes the King, wherever he runs',()=>{
  const{loadOriginalGame}=require('./original-game.js');
  const level=JSON.parse(loadOriginalGame().run("JSON.stringify(CAMPAIGN_LEVELS.find(l=>l.pirates))"));
  const sea=new Set(level.tiles.filter(t=>t[2]==='sea').map(([r,c])=>r*level.cols+c)),last=level.surviveTurns;
  // every boat has water in front of the square it lands on, and every wave comes before the end
  for(const w of level.waves){
    if(w.turn>=last)fail('a wave on turn '+w.turn+' of '+last);
    for(const[,r,c]of w.units)if(sea.has(r*level.cols+c)||![[-1,0],[1,0],[0,1],[0,-1]].some(([a,b])=>sea.has((r+a)*level.cols+c+b)&&c+b>=0&&c+b<level.cols))fail('no beach at '+r+','+c);
  }
  const king=s=>s.board.findIndex(p=>p&&p.color==='w'&&p.type==='king');
  const near=(s,k)=>Math.min(9,...s.board.map((p,j)=>p&&p.color==='b'?E.cheb(s,k,j):9));
  const ways={skip:()=>({type:'skip'}),pawns:s=>E.legalActions(s).find(a=>a.type==='spawn')||{type:'skip'},
    flee:s=>E.legalActions(s).filter(a=>a.type==='move'&&a.from===king(s)).reduce((b,a)=>near(s,a.to)>near(s,b.to===undefined?king(s):b.to)?a:b,{type:'skip'})};
  for(const[name,way]of Object.entries(ways))for(let seed=1;seed<=6;seed++){
    const s=E.newGame({seed,level});
    while(!s.over){E.step(s,way(s));if(!s.over)E.botTurn(s);}
    if(s.winner==='w')fail(name+' alone outlasted the pirates, seed '+seed);
  }
  // with the King out of reach of harm, the stage is won on the turn it promises
  const s=E.newGame({seed:1,level:Object.assign({},level,{white:[Object.assign({},level.white[0],{plus:900})]})});
  while(!s.over){E.step(s,{type:'skip'});if(!s.over)E.botTurn(s);}
  if(s.winner!=='w'||s.turnCount.w!==last)fail('a King left standing: '+s.winner+' on turn '+s.turnCount.w);
});

// js/utils/finale-rules.js: the last stage's walls and spells, and the mirror breaking
section('the last stage: walls, spells and the second half',()=>{
  const lv=require('./original-game.js').loadOriginalGame().get('CAMPAIGN_LEVELS').find(l=>l.finale&&l.finale.hp),f=lv.finale,F=E.Finale;
  const start=()=>E.newGame({level:lv,seed:3}),turn=s=>{E.step(s,{type:'skip'});return s.over?[]:E.botTurn(s);};
  const up=(s,set)=>f.walls[set].filter(([r,c])=>s.blocked[r*s.cols+c]).length;
  let s=start();
  if(up(s,0)!==f.walls[0].length||up(s,1))fail('the stage does not start with the first walls');
  for(let n=0;n<f.wallTurns;n++)turn(s);
  if(up(s,0)||up(s,1)!==f.walls[1].filter(([r,c])=>!s.board[r*s.cols+c]).length)fail('the walls did not turn after '+f.wallTurns+' turns');
  // his King falls: not won; at Black's turn only pawns are left, all White's, and he stands there himself
  s=start();const mine=s.board.filter(p=>p&&p.color==='b'&&p.type==='pawn').length;
  s.board[F.casterAt(s.board,f)]=null;
  const ev=turn(s);
  if(s.over||s.wave!==1||!ev.some(e=>e.type==='finale'))fail('his mirror did not break');
  const foes=s.board.filter(p=>p&&p.color==='b');
  if(foes.length!==1||foes[0].type!=='mirror'||foes[0].hp!==f.hp)fail('he does not stand alone');
  if(ev.find(e=>e.type==='finale').turned.length!==mine)fail('his pawns did not come over');
  for(const i in s.targets.w)if(s.board[s.targets.w[i]]&&s.board[s.targets.w[i]].color==='w')fail('a lock on a friend stayed');
  // and the stage is won when he falls himself
  s.board[s.board.findIndex(p=>p&&p.boss)].hp=1;
  const at=s.board.findIndex(p=>p&&p.boss),near=E.geo?[...Array(s.cols*s.rows).keys()].filter(i=>!s.blocked[i]&&Math.max(Math.abs((i%s.cols)-(at%s.cols)),Math.abs(((i/s.cols)|0)-((at/s.cols)|0)))===1):[];
  for(const i of near)s.board[i]={type:'queen',color:'w',hp:20,maxHp:20};
  turn(s);if(!s.over)turn(s);
  if(s.winner!=='w')fail('his fall did not win the stage');
  // Glass Rain is marked two turns ahead, and a gate with somebody on it stays shut
  s=start();let marked=null;for(let n=0;n<8&&!marked&&!s.over;n++){turn(s);const k=F.casterAt(s.board,f),m=k>=0&&s.board[k].magic;if(m&&m.marks.length)marked=m.marks[0];}
  if(!marked||marked.turns!==2)fail('Glass Rain was not marked two turns ahead');
  const B=Array(121).fill(null);B[5]={type:'king',color:'b',hp:12,maxHp:12,magic:{phase:0,wait:9,marks:[],rise:[60,62]}};B[60]={type:'pawn',color:'w',hp:3,maxHp:3};
  const did=F.cast({C:11,R:11,B,blocked:()=>false},5,f,()=>({type:'knight',color:'b',hp:5,maxHp:5}));
  if(String(did.came)!=='62'||B[60].type!=='pawn')fail('a gate opened under a piece');
});

section('speed',()=>{
  const pick=E.makeRandom(1);
  let steps=0,games=0;const t0=Date.now();
  while(Date.now()-t0<3000){
    const s=E.newGame({seed:games+1,mode:'pvp',maxTurns:300});
    while(!s.over){const acts=E.legalActions(s);E.step(s,acts[Math.floor(pick()*acts.length)]);steps++;}
    games++;
  }
  const sec=(Date.now()-t0)/1000;
  return Math.round(steps/sec)+' steps/s, '+Math.round(games/sec)+' games/s (random self-play, one core)';
});

console.log(failures?'\n'+failures+' failure(s)':'\nall engine tests passed');
process.exit(failures?1:0);
