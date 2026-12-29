// Long Stride and Map Cheat in the browser's rules (beyondSight in js/utils/chess-moves.js): node tests/long-stride.test.js
'use strict';
const assert=require('assert');
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const LEVEL={id:0,name:'x',desc:'',goal:'x',cols:7,rows:8,theme:'forest',winType:'destroy_all',turnLimit:50,obstacles:[],allowSpawn:false};
const g=require('./original-game.js').loadOriginalGame(),at=(r,c)=>r*7+c;
function rows(cheat,color,watching){   // the rows a rook on row 7 can go to
  const mine={type:'rook',r:7,c:2},foe={type:'pawn',r:0,c:6};
  g.run('campaignLevel='+JSON.stringify(Object.assign({},LEVEL,{white:[color==='w'?mine:foe],black:[color==='w'?foe:mine]}))+';setupLevel(campaignLevel);mapCheat='+cheat+';upgrades.'+color+'.longStride=true;gameMode='+(watching?'"aivsai"':'"campaign"'));
  const d=JSON.parse(g.run('JSON.stringify([...getDragDests('+at(7,2)+').move])'));
  return d.filter(j=>j%7===2).map(j=>Math.floor(j/7)).sort((a,b)=>a-b);
}
ok('with Map Cheat on, your rook goes the whole line',()=>assert.deepStrictEqual(rows(true,'w'),[0,1,2,3,4,5,6]));
ok('with it off, it stops where your sight does',()=>assert.deepStrictEqual(rows(false,'w'),[5,6]));
ok('the AI’s rook stops there either way',()=>{assert.deepStrictEqual(rows(true,'b'),[5,6]);assert.deepStrictEqual(rows(false,'b'),[5,6]);});
ok('and in a match between two AIs both do',()=>assert.deepStrictEqual(rows(true,'w',true),[5,6]));
console.log('\n'+n+'/4 checks passed');
