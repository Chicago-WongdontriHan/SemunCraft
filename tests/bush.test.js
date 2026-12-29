// A piece sent to a bush walks in, or strikes whoever hides there, without being asked which: node tests/bush.test.js
'use strict';
const assert=require('assert');
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const LEVEL={id:0,name:'x',desc:'',goal:'x',cols:7,rows:7,theme:'jungle',winType:'destroy_all',turnLimit:50,obstacles:[],allowSpawn:false,mapCheatDefault:true,
  tiles:[[3,3,'undergrowth']]};
const at=(r,c)=>r*7+c,BUSH=at(3,3);
function board(type,r,c,hidden){
  const g=require('./original-game.js').loadOriginalGame();
  const lv=Object.assign({},LEVEL,{white:[{type,r,c}],black:[{type:'knight',r:0,c:0}].concat(hidden?[{type:'rook',r:3,c:3}]:[])});
  g.run('campaignLevel='+JSON.stringify(lv)+';setupLevel(campaignLevel);tileData['+BUSH+']="undergrowth"');
  const J=x=>JSON.parse(g.run('JSON.stringify('+x+')'));
  return{J,g,from:at(r,c),guide:()=>J('bushGuide('+at(r,c)+','+BUSH+')'),
    send:()=>{const k=g.created.length;g.run('handleClick('+at(r,c)+');handleClick('+BUSH+')');g.flush();return g.created.slice(k).filter(e=>e.tagName==='button'&&/Move in|Attack the bush/.test(String(e.textContent+e.innerHTML))).length;}};
}
ok('an empty bush: the piece walks in, and nothing is asked',()=>{
  for(const [t,r,c] of [['rook',4,3],['rook',5,3],['queen',4,4],['bishop',4,2]]){
    const b=board(t,r,c,false);assert.strictEqual(b.send(),0,t);
    assert.strictEqual(b.J('(pieces['+BUSH+']||{}).type||""'),t);assert.strictEqual(b.J('pieces['+b.from+']'),null);
  }
});
ok('somebody hidden there: it stays where it is and hits him',()=>{
  for(const [t,r,c] of [['rook',4,3],['queen',4,4],['bishop',4,2]]){
    const b=board(t,r,c,true),hp=b.J('pieces['+BUSH+'].maxHp');assert.strictEqual(b.send(),0,t);
    assert.strictEqual(b.J('pieces['+b.from+'].type'),t);assert.strictEqual(b.J('pieces.find(p=>p&&p.color==="b"&&p.type==="rook").hp'),hp-1,t);   // (Black has moved since)
  }
});
ok('the mark is the same with somebody unseen in it, and turns to an attack once his figure shows',()=>{
  assert.strictEqual(board('rook',4,3,false).guide(),'move');
  const b=board('rook',4,3,true);assert.strictEqual(b.guide(),'move');
  b.g.run('pieces['+BUSH+'].exposedAt='+BUSH);assert.strictEqual(b.guide(),'attack');
});
ok('from farther off it can only shoot at the bush',()=>{
  const b=board('rook',6,3,false);assert.strictEqual(b.guide(),'attack');assert.strictEqual(b.send(),0);
  assert.strictEqual(b.J('pieces['+b.from+'].type'),'rook');assert.strictEqual(b.J('pieces['+BUSH+']'),null);
});
console.log('\n'+n+'/4 checks passed');
