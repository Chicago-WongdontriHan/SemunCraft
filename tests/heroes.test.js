// The stages against Magpie, the enemy's hero (js/campaign.js): node tests/heroes.test.js
'use strict';
const assert=require('assert'),E=require('../js/engine.js'),S=require('../rl/scripted.js');
const game=require('./original-game.js').loadOriginalGame();
const J=x=>JSON.parse(game.run('JSON.stringify('+x+')'));
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const stages=J('CAMPAIGN_LEVELS.map((lv,i)=>i).filter(i=>CAMPAIGN_LEVELS[i].winType==="destroy_hero")');

ok('Magpie stands once on each of his stages, and each is in a chapter',()=>{
  assert(stages.length>=2);
  for(const i of stages){
    const lv=J('CAMPAIGN_LEVELS['+i+']');
    assert.strictEqual(lv.id,i);
    assert.strictEqual(lv.black.filter(p=>p.hero).length,1,lv.name);
    assert(game.run('chapterOf('+i+')')>=0,lv.name);
  }
});
ok('the browser sets him up as the engine does',()=>{
  for(const i of stages)for(const easy of [false,true]){
    game.run('setupLevel(campaignStage('+i+','+easy+'))');
    const p=J('pieces.find(p=>p&&p.color==="b"&&p.hero)'),q=E.newGame({seed:1,level:J('campaignStage('+i+','+easy+')')}).board.find(p=>p&&p.color==='b'&&p.hero);
    assert.deepStrictEqual(p,JSON.parse(JSON.stringify(q)));
    assert.strictEqual(p.hp,p.hero.hp);
  }
});
// a 7x7 board with Pip in the middle (d4, square 24) and pawns or others where the case puts them
const D=24,board=(hero,foes,extra)=>{
  const s=E.newGame({seed:1,level:{id:0,name:'x',desc:'',goal:'x',cols:7,rows:7,theme:'forest',winType:'destroy_all',turnLimit:50,mapCheatDefault:false,obstacles:[],allowSpawn:false,
    white:[{type:'king',r:6,c:0},{type:'pawn',r:3,c:3,hero:Object.assign({hp:4},hero)}],black:[{type:'king',r:0,c:3}]}});
  for(const[i,type,hp]of foes)s.board[i]={type,color:'b',hp:hp||4,maxHp:hp||4};
  if(extra)extra(s);
  return s;
};
const volley=s=>{const ev=[];E.applyAttacks(s,E.computeActions(s,'w'),'w',ev);return ev;};
const hp=(s,...at)=>at.map(i=>s.board[i]?s.board[i].hp:0);
ok('Switch Stance: straight instead of diagonal, and the turn goes on',()=>{
  const s=board({stance:true},[[16,'rook'],[17,'rook']]);   // up-left, straight up
  assert.deepStrictEqual([...E.pawnRange(s,D)].sort((a,b)=>a-b),[16,18,30,32]);
  E.step(s,{type:'stance',from:D,to:D});
  assert.strictEqual(s.turn,'w');
  assert.deepStrictEqual([...E.pawnRange(s,D)].sort((a,b)=>a-b),[17,23,25,31]);
  volley(s);assert.deepStrictEqual(hp(s,16,17),[4,3]);
  assert(!E.legalActions(board({},[])).some(a=>a.type==='stance'||a.type==='blink'));
});
ok('Piercing Thrust hits the whole line, stopped by an obstacle and not by a piece',()=>{
  let s=board({pierce:true,sword:true},[[16,'rook'],[8,'rook'],[0,'rook']]);
  volley(s);assert.deepStrictEqual(hp(s,16,8,0),[2,3,4]);
  s=board({pierce:true,far:true},[[8,'rook'],[0,'rook']],t=>{t.board[16]={type:'pawn',color:'w',hp:1,maxHp:1};});
  volley(s);assert.deepStrictEqual(hp(s,16,8,0),[1,2,3]);   // (the friend in the way fires too)
  s=board({pierce:true},[[8,'rook']],t=>{t.blocked[16]=true;});
  volley(s);assert.deepStrictEqual(hp(s,8),[4]);
});
ok('Wide Swing hits straight beside the target, not diagonally, and no friend',()=>{
  const s=board({cleave:true},[[16,'rook',2],[9,'rook'],[15,'rook'],[8,'rook'],[10,'rook']],t=>{t.board[17]={type:'paladin',color:'w',hp:3,maxHp:3};});   // (a Paladin never fires by himself)
  volley(s);assert.deepStrictEqual(hp(s,16,9,15,17,8,10),[1,3,3,3,4,4]);
});
ok('Smash pushes, Crash hurts what can’t be pushed and what it hits, and a monster stays',()=>{
  let s=board({smash:true},[[16,'rook']]);
  volley(s);assert.deepStrictEqual(hp(s,16,8),[0,3]);
  s=board({smash:true,crash:true},[[16,'rook',2],[8,'rook']]);
  volley(s);assert.deepStrictEqual(hp(s,16,8),[0,3]);
  s=board({smash:true},[[16,'rook',2],[8,'rook']]);
  volley(s);assert.deepStrictEqual(hp(s,16,8),[1,4]);
  s=board({smash:true,crash:true},[[16,'king',9]],t=>{t.board[16].boss={kind:'mummy',phase:0,turns:3,marks:[],rise:[]};});
  volley(s);assert.deepStrictEqual(hp(s,16),[8]);
});
ok('Blink: to a square in sight, ready again 5 turns later or 3, and he holds his fire',()=>{
  for(const[hero,rest]of [[{blink:true},5],[{blink:true,quick:true},3],[{blink:true,quick:true,swap:true},3]]){
    const s=board(hero,[[12,'rook',9]]),can=()=>E.legalActions(s).filter(a=>a.type==='blink').map(a=>a.to);   // the rook is up and to the right, out of his reach
    assert(can().includes(18)&&can().includes(8)&&!can().includes(12)&&!can().includes(2));   // 3 rows up is out of his sight
    E.step(s,{type:'blink',from:D,to:18});
    assert.strictEqual(s.board[18].hero.blink,true);
    assert.strictEqual(s.board[12].hp,9);
    for(let k=1;k<=rest;k++){
      s.turn='w';s.over=false;s.board[18]=s.board[18]||null;s.turnCount.w=k;
      assert.strictEqual(can().length>0,k===rest,'after '+k+' turns');
    }
  }
});
ok('Blink: to any free square his side sees, not only his own two',()=>{
  const can=extra=>E.legalActions(board({blink:true},[],extra)).filter(a=>a.type==='blink').map(a=>a.to);
  assert(!can().includes(6)&&!can().includes(13));             // the top right corner, 3 away from him: nobody sees it
  const far=can(t=>{t.board[20]={type:'rook',color:'w',hp:4,maxHp:4};});
  assert(far.includes(6)&&far.includes(13)&&!far.includes(20)&&!far.includes(0));   // a rook over there does
});
ok('Blink with Map Cheat on: any free square of the board',()=>{
  const s=board({blink:true},[[1,'rook']]);s.fog=false;
  const can=E.legalActions(s).filter(a=>a.type==='blink').map(a=>a.to);
  assert.strictEqual(can.length,s.board.filter(p=>!p).length);
});
ok('Trade Places: the King comes out and Pip stands in',()=>{
  const s=board({blink:true,swap:true},[],t=>{t.board[22]=t.board[42];t.board[42]=null;});
  assert(E.legalActions(s).some(a=>a.type==='blink'&&a.to===22));
  E.step(s,{type:'blink',from:D,to:22});
  assert.strictEqual(s.board[D].type,'king');assert(s.board[22].hero);
  assert(!E.legalActions(board({blink:true},[],t=>{t.board[22]=t.board[42];t.board[42]=null;})).some(a=>a.type==='blink'&&a.to===22));
});
// (tests/easy.test.js does the same on Normal)
ok('skipping every turn never wins, with or without skills',()=>{
  const trees=J('SKILL_TREE.map(b=>b.skills.map(x=>x.id))');
  // each skill at the end of a branch too, with all it needs; all the trees together cost more points than the campaign has stars
  const lines=J('SKILL_TREE.flatMap(b=>b.skills.map((s,k)=>k).filter(k=>!b.skills.some(x=>(x.needs||[]).includes(b.skills[k].id))).map(k=>skillPath(b,k).map(j=>b.skills[j].id)))');
  for(const i of stages)for(const have of [[],...trees,...lines]){
    const lv=J('withSkills(CAMPAIGN_LEVELS['+i+'],'+JSON.stringify(have)+')'),profile=S.pickProfile(null,lv.strategy),s=E.newGame({seed:1,level:lv});
    for(let g=0;!s.over&&g<400;g++)if(s.turn==='w')E.step(s,{type:'skip'});else S.playTurn(s,{profile});
    assert.strictEqual(s.winner,'b',lv.name+' with '+have.length+' skills');
  }
});
ok('Whirlwind: 2 damage to everyone within 2 squares, 1 Health back for each that falls, then 4 turns of rest',()=>{
  const s=board({whirl:true},[[16,'pawn',1],[22,'knight',4],[10,'rook',2],[21,'rook',4]]);   // the last is 3 squares away
  const pip=s.board[D],can=()=>E.legalActions(s).some(a=>a.type==='whirl');
  pip.hp=1;E.step(s,{type:'whirl',from:D,to:D});
  assert.deepStrictEqual(hp(s,D,16,22,10,21),[3,0,2,0,4]);
  for(let k=0;k<4;k++){s.turn='w';assert.strictEqual(can(),k===3,'turn '+k);E.step(s,{type:'skip'});}
});
ok('the swarm: everyone out of reach moves at once, nearer, and holds his fire',()=>{
  const s=E.newGame({seed:1,level:J('campaignStage(CAMPAIGN_LEVELS.findIndex(l=>l.swarm),false)')}),at=()=>s.board.map((p,i)=>p&&p.color==='b'?i:-1).filter(i=>i>=0);
  assert.deepStrictEqual(at(),[2,3,4]);
  E.step(s,{type:'skip'});E.botTurn(s);
  assert(at().length===3&&at().every(i=>i>=7)&&s.moved<0,at().join());
  assert.strictEqual(s.board.find(p=>p&&p.hero).hp,10);
});
ok('the camp: guards walk their beats all at once, wake when Pip has the Gold, and he wins by carrying it out',()=>{
  const at=J('CAMPAIGN_LEVELS.findIndex(l=>l.loot)'),lv=J('CAMPAIGN_LEVELS['+at+']'),C=lv.cols,sq=([r,c])=>r*C+c;
  const shut=new Set(lv.obstacles.map(sq));
  for(const p of lv.black)if(p.beat)p.beat.forEach((b,k)=>{
    const a=p.beat[(k+1)%p.beat.length];
    assert(!shut.has(sq(b))&&Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))===1,'a beat goes one square at a time, round');
  });
  let s=E.newGame({seed:1,level:lv});
  const foes=()=>s.board.map((p,i)=>p&&p.color==='b'?i:-1).filter(i=>i>=0).sort((a,b)=>a-b).join();
  E.step(s,{type:'skip'});E.botTurn(s);
  assert.strictEqual(foes(),lv.black.map(p=>sq(p.beat[1])).sort((a,b)=>a-b).join());
  s=E.newGame({seed:1,level:lv});
  const i=s.board.findIndex(p=>p&&p.hero),pip=s.board[i];
  s.board[i]=null;pip.hp=pip.maxHp=30;s.board[sq([2,3])]=pip;
  E.step(s,{type:'move',from:sq([2,3]),to:sq(lv.loot)});assert(!pip.loot);
  E.botTurn(s);assert(pip.loot===true&&!s.over);
  s.board[sq(lv.loot)]=null;s.board[sq([6,0])]=pip;s.turn='w';
  E.step(s,{type:'move',from:sq([6,0]),to:sq(lv.squares[0])});
  assert.strictEqual(s.winner,'w');
  // without the Gold the way out is only a square, and without Pip the night is lost
  s=E.newGame({seed:1,level:lv});E.step(s,{type:'skip'});assert(!s.over);
  s.board[s.board.findIndex(p=>p&&p.hero)]=null;E.botTurn(s);assert.strictEqual(s.winner,'b');
});
ok('each chapter has one stage of Pip alone, not its last, and only Chapter 1 leaves his skills out',()=>{
  const solo=J('CAMPAIGN_CHAPTERS.map(ch=>ch.levels.filter(i=>CAMPAIGN_LEVELS[i].white.some(p=>p.hero)))');
  assert.deepStrictEqual(solo,[[33],[32],[34],[31]]);
  assert.deepStrictEqual(J('CAMPAIGN_CHAPTERS.map(ch=>ch.levels[ch.levels.length-1])').filter(i=>solo.flat().includes(i)),[]);
  assert.deepStrictEqual(solo.flat().map(i=>game.run('pipAlone(CAMPAIGN_LEVELS['+i+'])')),[false,true,true,true]);
});
console.log(n+'/'+n+' checks passed');
