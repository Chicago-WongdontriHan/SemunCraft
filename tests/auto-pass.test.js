// A turn with nothing left in it ends by itself (js/utils/auto-pass.js): node tests/auto-pass.test.js
'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path');
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const at=(r,c)=>r*7+c;
const LEVEL={id:0,name:'x',desc:'',goal:'x',cols:7,rows:7,theme:'forest',winType:'destroy_all',turnLimit:50,obstacles:[],allowSpawn:false,mapCheatDefault:true,
  enemy:'turtle',white:[{type:'pawn',r:5,c:2}],black:[{type:'king',r:0,c:6}]};
const SRC=fs.readFileSync(path.join(__dirname,'../js/utils/auto-pass.js'),'utf8');
const UNDO=fs.readFileSync(path.join(__dirname,'../js/utils/undo.js'),'utf8')+';';
function page(more,pass=true){
  const g=require('./original-game.js').loadOriginalGame();
  if(pass){g.set('structuredClone',x=>JSON.parse(JSON.stringify(x)));g.run(UNDO+SRC+';syncUI=function(){syncAutoPass();};');}   // (the page's own syncUI is a stand-in here)
  g.run('campaignLevel='+JSON.stringify(Object.assign({},LEVEL,more))+';setupLevel(campaignLevel)');g.set('mapCheat',true);
  const J=x=>JSON.parse(g.run('JSON.stringify('+x+')'));
  const ambush=(a,b)=>{g.run('placeOrder('+a+','+b+',1)');g.flush();};
  return{g,J,ambush,turns:()=>J('whiteTurnCount'),drop:(a,b)=>{g.run('executeDrop('+a+','+b+',getDragDests('+a+'))');g.flush();}};
}
ok('a lone pawn back from an ambush doesn’t hold the turn open; before, it did',()=>{
  const q=page({},false);q.ambush(at(5,2),at(4,2));assert.strictEqual(q.turns(),1);assert(q.J('!!pieces['+at(4,2)+'].landed'));
  const p=page({});p.ambush(at(5,2),at(4,2));assert.strictEqual(p.turns(),2);
  assert(!p.J('!!pieces['+at(4,2)+'].landed'));assert.strictEqual(p.J('[thinking,over]').join(),'false,false');   // and the next turn is played as ever
  p.g.run('syncUI()');p.g.flush();assert.strictEqual(p.turns(),2);
});
ok('with another piece to play, or a pawn to fortify, it waits',()=>{
  const p=page({white:[{type:'pawn',r:5,c:2},{type:'knight',r:6,c:6}]});p.ambush(at(5,2),at(4,2));assert.strictEqual(p.turns(),1);
  const q=page({allowSpawn:true,gold:3});q.ambush(at(5,2),at(4,2));assert.strictEqual(q.turns(),1);
});
ok('a piece walled in on all sides passes too, until its way is free',()=>{
  const walls=[[5,0],[5,1],[6,1]],p=page({white:[{type:'king',r:6,c:0}],obstacles:walls});
  p.g.run('syncUI()');p.g.run('0');
  assert.strictEqual(p.J('nothingLeft()'),true);
  p.g.run('tileData['+at(5,0)+']=""');assert.strictEqual(p.J('nothingLeft()'),false);
});
ok('Double March: the turn ends with the first move when only a landed pawn is left, and waits for the King',()=>{
  const up={startUpgrades:{doubleMove:true}};
  const p=page(Object.assign({white:[{type:'pawn',r:5,c:2},{type:'knight',r:6,c:6}]},up));
  p.ambush(at(5,2),at(4,2));p.drop(at(6,6),at(4,5));assert.strictEqual(p.turns(),2);
  const q=page(Object.assign({white:[{type:'king',r:6,c:0},{type:'pawn',r:5,c:2}]},up));
  q.drop(at(5,2),at(4,2));assert.strictEqual(q.turns(),0);
});
ok('Undo goes back over the turn that passed',()=>{
  const p=page({});p.g.run('undoReset();undoMark()');
  p.ambush(at(5,2),at(4,2));assert.strictEqual(p.turns(),2);
  p.g.run('undoLast()');assert.strictEqual(p.turns(),0);assert.strictEqual(p.J('pieces['+at(5,2)+'].type'),'pawn');
});
ok('it looks without touching the board',()=>{
  const p=page({white:[{type:'pawn',r:5,c:2},{type:'king',r:6,c:6},{type:'bishop',r:6,c:3},{type:'siege',r:3,c:3}]}),b=p.g.run('JSON.stringify(pieces)');
  p.g.run('nothingLeft()');assert.strictEqual(p.g.run('JSON.stringify(pieces)'),b);
});
console.log('\n'+n+' checks passed');
process.exit(0);
