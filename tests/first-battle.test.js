// The first battle shows, and allows, only what its step asks for (js/utils/first-battle.js). Run: node tests/first-battle.test.js
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const box=vm.createContext({step:null,lesson:{id:'first'},free:7});
vm.runInContext(`let over=false,tutState='play',dragging=false;var tutLesson=lesson;
  function isTutorialActive(){return true;} function guideNow(){return step;} function spawnSquare(){return free;}
  function getDragDests(){return{move:new Set([1,2,3]),merge:new Set([4,5]),attack:new Set([6]),heal:new Set(),rawAttack:null};}`
  +fs.readFileSync(path.join(__dirname,'../js/utils/first-battle.js'),'utf8'),box);
const run=c=>vm.runInContext(c,box),shown=i=>run(`(d=>['move','merge','attack','heal'].map(k=>k+[...d[k]]).join())(stepDests(${i}))`);
const ALL='move1,2,3,merge4,5,attack6,heal';
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
ok('a move step shows its one square, for its own piece only',()=>{
  box.step={do:'move',from:0,to:2};
  assert.strictEqual(shown(0),'move2,merge,attack,heal');assert.strictEqual(shown(9),'move,merge,attack,heal');
  assert(run('stepHolds(0)&&!stepHolds(9)&&!stepSpawns(7)&&!stepButtons()("btn-skip")&&!stepButtons()("btn-merge")'));
});
ok('a merge step shows that merge and no move',()=>{box.step={do:'merge',from:0,to:5};assert.strictEqual(shown(0),'move,merge5,attack,heal');});
ok('a helmet step shows Fortify alone, with no squares and no Ambush',()=>{
  box.step={do:'fortify',from:0};
  assert.strictEqual(shown(0),'move,merge,attack,heal');
  assert.strictEqual(run('stepChips(0,[{icon:"ambush"},{icon:"fortify"}]).map(c=>c.icon).join()'),'fortify');
  assert(run('stepButtons()("btn-fortify")&&!stepButtons()("btn-delay")'));
});
ok('a spawn step offers one square',()=>{box.step={do:'spawn',from:0};assert(run('stepSpawns(7)&&!stepSpawns(8)&&stepButtons()("btn-spawn")'));});
ok('between steps nothing is offered',()=>{for(const s of [null,{do:'show',to:3}]){box.step=s;assert.strictEqual(shown(0),'move,merge,attack,heal');}});
ok('off the path, with no room to spawn, and in any other lesson, everything is',()=>{
  box.step={do:'tip'};assert.strictEqual(shown(0),ALL);
  box.step={do:'spawn',from:0};box.free=-1;assert.strictEqual(shown(0),ALL);
  box.step=null;run('tutLesson={id:"bishop"}');assert.strictEqual(shown(0),ALL);
});
console.log(n+' tests passed');
