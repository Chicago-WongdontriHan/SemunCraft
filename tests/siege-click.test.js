// A Siege Tower is ordered to a square beside it by two clicks, as by dragging it there: node tests/siege-click.test.js
'use strict';
const assert=require('assert');
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const LEVEL={id:0,name:'x',desc:'',goal:'x',cols:7,rows:7,theme:'forest',winType:'destroy_all',turnLimit:50,obstacles:[[4,3]],allowSpawn:false,mapCheatDefault:true};
const at=(r,c)=>r*7+c,S=at(5,3);
function board(more,foes){
  const g=require('./original-game.js').loadOriginalGame();
  g.run('campaignLevel='+JSON.stringify(Object.assign({},LEVEL,{white:[{type:'siege',r:5,c:3},...(more||[])],black:foes||[{type:'pawn',r:0,c:0}]}))+';setupLevel(campaignLevel)');
  return{click:i=>g.run('handleClick('+i+')'),order:()=>JSON.parse(g.run('JSON.stringify((pieces['+S+']||{}).order||null)')),
    type:i=>g.run('pieces['+i+']?pieces['+i+'].type:""'),picked:()=>JSON.parse(g.run('JSON.stringify([...selectedPieces])'))};
}
ok('the Siege, then an empty square beside it: the order is given',()=>{
  for(const to of [at(5,2),at(5,4),at(6,3),at(4,2),at(6,4)]){const b=board();b.click(S);b.click(to);const o=b.order();assert(o,'no order to '+to);assert.strictEqual(o.to,to);assert.strictEqual(b.type(S),'siege','it does not move yet');}
});
ok('an obstacle or a square farther off only puts it down',()=>{
  for(const to of [at(4,3),at(3,3),at(5,5)]){const b=board();b.click(S);b.click(to);assert.strictEqual(b.order(),null);assert.deepStrictEqual(b.picked(),[]);}
});
ok('a friend beside it is picked up, not ordered onto',()=>{
  const b=board([{type:'pawn',r:5,c:4}]);b.click(S);b.click(at(5,4));assert.strictEqual(b.order(),null);assert.deepStrictEqual(b.picked(),[at(5,4)]);
});
ok('a second click on it still takes it apart',()=>{
  const b=board();b.click(S);b.click(S);assert.strictEqual(b.type(S),'rook');
});
console.log('\n'+n+'/4 checks passed');
