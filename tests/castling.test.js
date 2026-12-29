// Castling on Clash in the Dunes, in the game and in the engine alike, and the stars that Undo and Map Cheat cost:
// node tests/castling.test.js
'use strict';
const assert=require('assert'),E=require('../js/engine.js');
const game=require('./original-game.js').loadOriginalGame();
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const at=(r,c)=>r*8+c,W=at(7,4),B=at(0,4);
const LEVEL=JSON.parse(game.run('JSON.stringify(CAMPAIGN_LEVELS[6])'));
// the stage with only these pieces on it: the King's moves of two squares, by the game and by the engine
function both(white,black,king,change){
  const lv=Object.assign({},LEVEL,{white,black}),s=E.newGame({seed:1,level:lv});
  game.run('campaignLevel='+JSON.stringify(lv)+';setupLevel(campaignLevel)');
  if(change){change(s.board);game.run('('+change+')(pieces)');}
  const far=list=>[...list].filter(j=>Math.abs(j-king)===2).sort((a,b)=>a-b);
  const mine=far(E.getDests(s,king).move),theirs=JSON.parse(game.run('JSON.stringify([...getDragDests('+king+').move])'));
  assert.deepStrictEqual(far(theirs),mine,'the game and the engine agree');
  return mine;
}
const K={type:'king',r:7,c:4},R1={type:'rook',r:7,c:0},R2={type:'rook',r:7,c:7},k={type:'king',r:0,c:4},r1={type:'rook',r:0,c:0},r2={type:'rook',r:0,c:7};

ok('both Kings may castle to either side once the way is clear',()=>{
  assert.deepStrictEqual(both([K,R1,R2],[k,r1,r2],W),[W-2,W+2]);
  assert.deepStrictEqual(both([K,R1,R2],[k,r1,r2],B),[B-2,B+2]);
});
ok('not past a piece, nor in the full setup',()=>{
  assert.deepStrictEqual(both([K,R1,R2,{type:'knight',r:7,c:1}],[k],W),[W+2]);
  assert.deepStrictEqual(both(LEVEL.white,LEVEL.black,W),[]);
});
ok('not once the King or that rook has moved',()=>{
  assert.deepStrictEqual(both([K,R1,R2],[k],W,b=>{delete b[56].unmoved;}),[W+2]);
  assert.deepStrictEqual(both([K,R1,R2],[k],W,b=>{delete b[60].unmoved;}),[]);
});
ok('not out of, across or onto a square an enemy can hit',()=>{
  assert.deepStrictEqual(both([K,R1,R2],[k,{type:'rook',r:4,c:4}],W),[]);
  assert.deepStrictEqual(both([K,R1,R2],[k,{type:'rook',r:4,c:5}],W),[W-2]);
  assert.deepStrictEqual(both([K,R1,R2],[k,{type:'rook',r:4,c:2}],W),[W+2]);
});
ok('the rook crosses over, neither fires that turn, and neither may castle again',()=>{
  const lv=Object.assign({},LEVEL,{white:[K,R1,R2],black:[k,{type:'pawn',r:5,c:5}]}),s=E.newGame({seed:1,level:lv});
  // the pawn is in the rook's range from its new square, and has none of the King's squares in its own
  assert(E.getDests(s,W).move.has(W+2));
  E.step(s,{type:'move',from:W,to:W+2});
  assert.strictEqual(s.board[W+2].type,'king');assert.strictEqual(s.board[W+1].type,'rook');
  assert(!s.board[W]&&!s.board[W+3]);
  assert.strictEqual(s.board[at(5,5)].hp,s.board[at(5,5)].maxHp);
  assert(!s.board[W+2].unmoved&&!s.board[W+1].unmoved);
});
ok('the King castles in the game itself, played by hand',()=>{
  game.run('campaignLevel=Object.assign({},CAMPAIGN_LEVELS[6],{white:'+JSON.stringify([K,R1,R2])+',black:'+JSON.stringify([k])+'});setupLevel(campaignLevel);dropMove('+W+','+(W-2)+')');
  game.flush();
  const b=JSON.parse(game.run('JSON.stringify(pieces.map(p=>p&&p.color+p.type))'));
  assert.strictEqual(b[W-2],'wking');assert.strictEqual(b[W-1],'wrook');assert(!b[W]&&!b[at(7,0)]);   // (only a King against him: a black rook would walk onto the square)
});
ok('Undo and a costly Map Cheat leave two stars at most, and no special star',()=>{
  const stars=()=>JSON.parse(game.run('JSON.stringify(levelStars(campaignLevel,true).map(x=>x[1]))'));
  game.run('campaignLevel=CAMPAIGN_LEVELS[21];campaignLevelId=21;setupLevel(campaignLevel);campaignSkillSpent=0');
  assert.deepStrictEqual(stars(),[true,true,true]);
  for(const flag of ['campaignUndone','campaignCheated']){
    game.run(flag+'=true');
    assert.deepStrictEqual(stars(),[true,true,false]);
    assert.strictEqual(game.run('earnSpecialStar(21)'),false);
    game.run(flag+'=false');
  }
  // a star missed anyway is the one it costs
  game.run('campaignUndone=true;campaignKingHit=true');
  assert.deepStrictEqual(stars(),[true,true,false]);
  game.run('campaignKingHit=false;whiteTurnCount=59');
  assert.deepStrictEqual(stars(),[true,false,true]);
});
console.log(n+'/'+n+' checks passed');
