// The encyclopedia (js/utils/encyclopedia.js) against the game's own rules: node tests/encyclopedia.test.js
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert');
const game=require('./original-game.js').loadOriginalGame?require('./original-game.js').loadOriginalGame():require('./original-game.js')();
const src=fs.readFileSync(path.join(__dirname,'..','js/utils/encyclopedia.js'),'utf8');
const J=x=>JSON.parse(game.run('JSON.stringify('+x+')'));
game.run('var UI_LINE="<svg>",REPLAY_RECENT=50,REPLAY_KEPT=100;');
game.run(src.replace(/^const |^let /gm,'var '));
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const P=J('ENCY_PIECES.map(e=>({...e,more:encySay(e.more),how:encyHow(e)}))');

ok('every piece has its card',()=>{for(const t of J('Object.keys(STATS)'))if(t!=='scarecrow')assert(P.some(e=>e.type===t),t);});
ok('every pair that merges is told, with its Elixir, and no other',()=>{
  const kinds=['pawn','fortified','knight','bishop','rook','queen','siege','guardian','mage','paladin','king'];
  game.run('elixir={w:99,b:99}');
  for(const a of kinds)for(const b of kinds){
    const mk=k=>JSON.stringify(k==='fortified'?{type:'pawn',color:'w',fortified:true}:{type:k,color:'w'});
    const real=game.run('mergeResultType('+mk(a)+','+mk(b)+')');
    const told=P.filter(e=>e.from.some(p=>p.join()===[a,b].join()||p.join()===[b,a].join())).map(e=>e.type)[0]||null;
    assert.strictEqual(told,real,a+'+'+b);
  }
  for(const[t,c]of Object.entries(J('ELIXIR_COST')))assert(P.find(e=>e.type===t).how.endsWith(c+' Elixir'),t);
});
ok('the little boards show the engine’s squares, and put the game’s own board back',()=>{
  const count={pawn:[8,4],knight:[8,8],bishop:[8,12],rook:[8,12],queen:[16,16],guardian:[8,20],siege:[8,12],mage:[8,20],paladin:[8,8],king:[8,8]};
  const before=J('[COLS,ROWS,pieces.length,tileData.length]');
  for(const e of P){const r=J('encyReach({type:"'+e.type+'"})');assert.deepStrictEqual([r.move.length,r.hit.length],count[e.type],e.type);}
  assert.deepStrictEqual(J('[COLS,ROWS,pieces.length,tileData.length]'),before);
});
ok('in the merging film every piece strikes only what it can reach',()=>{
  game.run(fs.readFileSync(path.join(__dirname,'..','js/utils/film-board.js'),'utf8').replace(/^const |^let /gm,'var '));
  const show=J('FILM_SHOW');
  assert.strictEqual(Object.keys(show).length,7);
  for(const t in show){
    const {at,hit}=J('encyReach({type:"'+t+'"})'),sq=show[t].foes.map(([r,c])=>at+r*9+c);
    sq.forEach((j,k)=>assert(hit.includes(j)||show[t].splash&&k>0&&Math.max(...show[t].foes[k].map((v,d)=>Math.abs(v-show[t].foes[0][d])))===1,t+k));
  }
});
ok('every page draws, with every upgrade, skill and rule on it',()=>{
  const page=Object.fromEntries(J('Object.keys(ENCY_PAGES)').map(k=>[k,game.run('ENCY_PAGES.'+k+'()')]));
  for(const k in page)assert(!/undefined|NaN|null/.test(page[k]),k);
  for(const t of J('Object.values(UPGRADE_TEXT).map(t=>t.text)'))assert(page.upgrades.includes(t),t);
  for(const t of J('SKILL_TREE.flatMap(b=>b.skills.map(s=>s.text))'))assert(page.skills.includes(t),t);
  assert.strictEqual((page.skills.match(/ency-card/g)||[]).length,32);
});
console.log(n+' checks passed');
process.exit(0);
