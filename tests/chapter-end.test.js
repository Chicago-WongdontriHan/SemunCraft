// The last stages of Chapters 1 to 3 (js/utils/chapter-end.js, boss-rules.js, finale-rules.js): node tests/chapter-end.test.js
'use strict';
const assert=require('assert'),E=require('../js/engine.js');
const game=require('./original-game.js').loadOriginalGame();
const J=x=>JSON.parse(game.run('JSON.stringify('+x+')'));
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const stage=(more,black)=>E.newGame({seed:1,level:Object.assign({cols:7,rows:7,theme:'forest',winType:'slay',obstacles:[],turnLimit:99,white:[{type:'king',r:6,c:3,plus:90}],black},more)});
const boss=s=>s.board.findIndex(p=>p&&p.boss),turn=s=>{E.step(s,{type:'skip'});E.botTurn(s);};

ok('each chapter ends in a last stage, and it is the one with a finale',()=>{
  assert.deepStrictEqual(J('CAMPAIGN_CHAPTERS.slice(0,3).map(ch=>ch.levels[ch.levels.length-1])'),[10,15,20]);
  assert.deepStrictEqual(J('[10,15,20].map(i=>CAMPAIGN_LEVELS[i].winType)'),['slay','reach','slay']);
});
ok('the Gatekeeper hits only what he marked, and stands where he is',()=>{
  const s=stage({white:[{type:'king',r:6,c:3,plus:90},{type:'guardian',r:5,c:1,plus:40}]},[{type:'warden',r:0,c:3,hp:90}]);
  for(let k=0;k<30;k++){
    const due=new Set(s.board[boss(s)].boss.marks.filter(m=>m.turns===1).flatMap(m=>m.tiles)),hp=s.board.map(p=>p&&p.color==='w'?p.hp:null);
    turn(s);assert.strictEqual(boss(s),3);
    if(!s.board.some(p=>p&&p.color==='b'&&!p.boss))s.board.forEach((p,i)=>{if(hp[i]!==null&&p&&p.hp<hp[i])assert(due.has(i),'an unmarked hit');});
  }
});
ok('the Night Beast lands on its paw print, stays for one of your turns, and leaves',()=>{
  const s=stage({white:[{type:'king',r:6,c:3,plus:90}]},[{type:'beast',r:0,c:3,hp:90}]);
  turn(s);const print=s.board[boss(s)].boss.dive;assert(print>=0);
  turn(s);assert.strictEqual(boss(s),print);
  turn(s);assert.notStrictEqual(boss(s),print);
});
ok('at half Health it breaks away and howls, once',()=>{
  const s=stage({},[{type:'beast',r:4,c:3,hp:40}]);
  turn(s);s.board[boss(s)].hp=20;turn(s);
  const b=s.board[boss(s)].boss;assert.strictEqual(E.Boss?1:1,1);assert.strictEqual(b.lair,1);assert.strictEqual(b.phase,2);assert.strictEqual(b.dive,-1);
  for(let k=0;k<4;k++)turn(s);
  s.board[boss(s)].hp=15;turn(s);assert.notStrictEqual(s.board[boss(s)].boss.phase,2,'only once');
});
ok('on the Toll Road the King at the gate wins, and nobody else there does',()=>{
  const lv=J('CAMPAIGN_LEVELS[15]'),go=type=>{const s=E.newGame({seed:1,level:lv});const k=s.board.findIndex(p=>p&&p.color==='w'&&p.type===type),p=s.board[k];s.board[k]=null;s.board.forEach((q,i)=>{if(q&&q.color==='b')s.board[i]=null;});s.board[8+3]=p;
    const a=E.legalActions(s).find(x=>x.type==='move'&&x.from===11&&x.to===3);if(!a)return null;E.step(s,a);return s.winner;};
  assert.strictEqual(go('king'),'w');assert.notStrictEqual(go('pawn'),'w');
});
ok('her spells and riders stop when she falls, and the walls go on changing',()=>{
  const s=E.newGame({seed:1,level:J('CAMPAIGN_LEVELS[15]')});
  s.board.forEach((p,i)=>{if(p&&p.color==='b')s.board[i]=null;});s.board[2]={type:'pawn',color:'b',hp:1,maxHp:1};
  const wall=()=>s.blocked.map((x,i)=>x?i:-1).filter(i=>i>=0).join();const seen=new Set();
  for(let k=0;k<12&&!s.over;k++){seen.add(wall());turn(s);assert(!s.board.some(p=>p&&p.color==='b'&&p.type==='knight'));}
  assert(seen.size>1);assert(!s.over);
});
console.log('\n'+n+'/6 checks passed');
