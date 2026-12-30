// Double March: two pieces moved in one turn, in the browser's code and the engine's; and the King told whom to strike
'use strict';
const assert=require('assert'),E=require('../js/engine.js');
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const at=(r,c)=>r*7+c,K=at(6,0),A=at(5,2),B=at(5,4);
const LEVEL={id:0,name:'x',desc:'',goal:'x',cols:7,rows:7,theme:'forest',winType:'destroy_all',turnLimit:50,obstacles:[],allowSpawn:true,gold:8,mapCheatDefault:true,
  enemy:'turtle',white:[{type:'king',r:6,c:0},{type:'pawn',r:5,c:2},{type:'knight',r:5,c:4}],black:[{type:'king',r:0,c:6}]};
const twice=Object.assign({},LEVEL,{startUpgrades:{doubleMove:true}});
function page(level){
  const g=require('./original-game.js').loadOriginalGame();
  g.run('campaignLevel='+JSON.stringify(level)+';setupLevel(campaignLevel)');g.set('mapCheat',true);
  const J=x=>JSON.parse(g.run('JSON.stringify('+x+')'));
  return{g,J,drop:(a,b)=>{g.run('executeDrop('+a+','+b+',getDragDests('+a+'))');g.flush();},click:i=>{g.run('handleClick('+i+')');g.flush();},
    turns:()=>J('whiteTurnCount'),type:i=>J('pieces['+i+']?pieces['+i+'].type:""')};
}
ok('without it one move is the turn',()=>{const p=page(LEVEL);p.drop(A,at(4,2));assert.strictEqual(p.turns(),1);});
ok('with it the turn goes on after the first move, for another piece alone, and ends after the second',()=>{
  const p=page(twice);p.drop(A,at(4,2));
  assert.strictEqual(p.turns(),0);assert.deepStrictEqual(p.J('[thinking,ordersOnly("w")]'),[false,true]);
  assert.strictEqual(p.J('[...getDragDests('+at(4,2)+').move].length'),0);
  p.drop(at(4,2),at(3,2));assert.strictEqual(p.type(at(4,2)),'pawn');assert.strictEqual(p.turns(),0);
  p.g.run('kingSelected=true');p.click(at(5,0));assert.strictEqual(p.type(at(5,0)),'');assert.strictEqual(p.turns(),0);   // no spawning now
  p.drop(B,at(3,3));assert.strictEqual(p.type(at(3,3)),'knight');assert.strictEqual(p.turns(),1);
  assert(!p.J('pieces').some(q=>q&&q.marched));
});
ok('the King may make the second move, by two taps',()=>{const p=page(twice);p.drop(A,at(4,2));p.click(K);p.click(at(5,1));assert.strictEqual(p.type(at(5,1)),'king');assert.strictEqual(p.turns(),1);});
ok('End turn stops at one move, and a merge is still the whole turn',()=>{
  const p=page(twice);p.drop(A,at(4,2));p.g.run('doSkip()');p.g.flush();assert.strictEqual(p.turns(),1);
  const q=page(Object.assign({},twice,{white:[{type:'king',r:6,c:0},{type:'pawn',r:5,c:2},{type:'pawn',r:5,c:3}]}));q.drop(A,at(5,3));assert.strictEqual(q.type(at(5,3)),'knight');assert.strictEqual(q.turns(),1);
});
ok('neither piece that moved fires, and one with nobody else to move ends its turn at once',()=>{
  const foes=[{type:'king',r:0,c:6},{type:'rook',r:3,c:3},{type:'rook',r:3,c:1}],L=Object.assign({},twice,{black:foes});
  const s=E.newGame({seed:1,level:L,byHand:{w:true}});
  E.step(s,{type:'move',from:A,to:at(4,2)});assert.strictEqual(s.turn,'w');
  assert.deepStrictEqual([...new Set(E.legalActions(s).map(a=>a.type))].sort(),['move','skip']);
  const events=E.step(s,{type:'move',from:B,to:at(3,5)});
  assert(!events.some(e=>e.type==='attack'&&[at(4,2),at(3,5)].includes(e.from)));
  const lone=E.newGame({seed:1,level:Object.assign({},twice,{white:[{type:'king',r:6,c:0}]})});E.step(lone,{type:'move',from:K,to:at(5,0)});assert.strictEqual(lone.turn,'b');
});
ok('it can be researched, but not in a real-time game',()=>{
  const s=E.newGame({seed:1,mode:'classic',upgrades:true}),has=x=>E.legalActions(x).some(a=>a.upgrade==='doubleMove');
  assert(has(s));const r=E.clone(s);r.realTime=true;assert(!has(r));
});
ok('the King in hand to spawn strikes the enemy that is tapped, the one he was told to',()=>{
  const p=page(Object.assign({},LEVEL,{black:[{type:'king',r:0,c:6},{type:'rook',r:5,c:0},{type:'rook',r:5,c:1}]}));
  p.click(K);assert.strictEqual(p.J('kingSelected'),true);
  const other=[at(5,0),at(5,1)],hp=()=>other.map(i=>p.J('pieces['+i+'].hp'));const before=hp();
  for(const [k,i] of other.entries()){
    const q=page(Object.assign({},LEVEL,{black:[{type:'king',r:0,c:6},{type:'rook',r:5,c:0},{type:'rook',r:5,c:1}]}));q.click(K);
    q.g.run('__aim=null;__ca=computeActions;computeActions=function(c,o){const l=__ca(c,o);if(c==="w"&&!o)__aim=l;return l;}');q.click(i);
    assert.strictEqual(q.J('__aim').find(a=>a.attacker===K).target,i,'told to strike '+i);assert.strictEqual(q.turns(),1);
  }
  assert.strictEqual(before.length,2);
});
console.log('\n'+n+' checks passed');
