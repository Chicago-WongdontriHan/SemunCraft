// The campaign's skill tree (js/utils/skills.js): node tests/skills.test.js
'use strict';
const assert=require('assert'),E=require('../js/engine.js');
const game=require('./original-game.js').loadOriginalGame();
const J=x=>JSON.parse(game.run('JSON.stringify('+x+')'));
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const tree=J('SKILL_TREE'),ids=tree.flatMap(b=>b.skills.map(s=>s.id));
const learned=(picks,points)=>{game.run('skillPoints=()=>'+points+';localStorage.setItem(SKILLS_STORE,'+JSON.stringify(JSON.stringify(picks))+')');return J('skillsLearned()');};
const level=(have,i)=>J('withSkills(CAMPAIGN_LEVELS['+i+'],'+JSON.stringify(have)+')');

ok('nine skills a tree, each with a name and an ID of its own, 36 points a tree',()=>{
  for(const b of J('SKILL_TREE.map(b=>b.skills.map((s,k)=>skillCost(b,k)))')){assert.strictEqual(b.length,9);assert.strictEqual(b.reduce((a,c)=>a+c),36);}
  assert.strictEqual(new Set(ids).size,36);
  assert.strictEqual(new Set(tree.flatMap(b=>b.skills.map(s=>s.name))).size,36);
});
ok('a line needs nothing from the others, but Pip’s second one needs Pip',()=>{
  const first=J('SKILL_TREE.map(b=>[0,3,6].map(k=>skillNeed(b,k)))');
  assert.deepStrictEqual(first,[[-1,-1,-1],[-1,-1,-1],[-1,-1,-1],[-1,0,-1]]);
  assert.deepStrictEqual(J('SKILL_TREE.map(b=>[1,2,4,5,7,8].map(k=>skillNeed(b,k)))'),tree.map(()=>[0,1,3,4,6,7]));
});
ok('picks from the old tree keep every skill, with the one that now comes before it',()=>{
  const old=[['purse','pocket','flask','vault','mines','masonry'],['crown','shields','veterans','guard','horses','keep'],['watch','view','strip','stride','lances','stones'],['pip','pipmeal','pipboots','pipshield','pipsword','captain']];
  const cost=[2,4,4,8,10,12],needs=[[],[0],[0],[1,2],[1,2],[3,4]];
  for(const t of old)for(let m=1;m<64;m++){
    const have=[0,1,2,3,4,5].filter(k=>m>>k&1);
    if(!have.every(k=>needs[k].every(j=>have.includes(j))))continue;
    const got=learned(have.map(k=>t[k]),have.reduce((a,k)=>a+cost[k],0)+2);   // 2 points to spare: Veterans alone now costs that much more
    for(const k of have)assert(got.includes(t[k]),t[k]+' of '+have.map(k=>t[k]));
  }
});
ok('nothing is learned past the points there are',()=>{
  for(const p of [0,1,2,7,30,83]){learned(ids,p);assert(J('skillsSpent(skillsLearned())')<=p);}
  assert.strictEqual(learned(ids,144).length,36);
});
ok('every skill changes what some stage starts with',()=>{
  const kings=J('CAMPAIGN_LEVELS.map((l,i)=>l.white.some(p=>p.type==="king")?i:-1).filter(i=>i>=0)');
  tree.forEach((b,t)=>b.skills.forEach((s,k)=>{
    const path=J('skillPath(SKILL_TREE['+t+'],'+k+').map(j=>SKILL_TREE['+t+'].skills[j].id)');
    assert(kings.some(i=>JSON.stringify(level(path,i))!==JSON.stringify(level(path.slice(0,-1),i))),s.name);
  }));
});
ok('the pieces, Health and hits they promise are there in play',()=>{
  const i=J('CAMPAIGN_LEVELS.findIndex(l=>l.name==="The Outer Isle")'),count=(s,t)=>s.board.filter(p=>p&&p.color==='w'&&p.type===t).length;
  const none=E.newGame({seed:1,level:level([],i)}),all=E.newGame({seed:1,level:level(ids,i)});
  assert.deepStrictEqual(['pawn','knight','bishop','rook'].map(t=>count(all,t)-count(none,t)),[3,1,2,1]);
  const king=s=>s.board.find(p=>p&&p.color==='w'&&p.type==='king');
  assert.strictEqual(king(all).maxHp-king(none).maxHp,2);
  assert.strictEqual(all.elixir.w-none.elixir.w,4);
  for(const t of ['pawn','king','knight','bishop','rook'])assert(E.upgradeFor?E.upgradeFor(all,'w','attack',t):all.upgrades.w.attacks.includes(t),t);
  const wave=J('CAMPAIGN_LEVELS.findIndex(l=>l.waves)');
  assert.strictEqual(level(['strip','mud'],wave).waves[0].turn,level([],wave).waves[0].turn+1);
});
console.log(n+'/'+n+' checks passed');
