// The campaign's skill tree (js/utils/skills.js): node tests/skills.test.js
'use strict';
const assert=require('assert'),E=require('../js/engine.js');
const game=require('./original-game.js').loadOriginalGame();
const J=x=>JSON.parse(game.run('JSON.stringify('+x+')'));
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const tree=J('SKILL_TREE'),ids=tree.flatMap(b=>b.skills.map(s=>s.id));
const learned=(picks,points)=>{game.run('skillPoints=()=>'+points+';localStorage.setItem(SKILLS_STORE,'+JSON.stringify(JSON.stringify(picks))+')');return J('skillsLearned()');};
const level=(have,i)=>J('withSkills(CAMPAIGN_LEVELS['+i+'],'+JSON.stringify(have)+')');

ok('nine skills a tree, each with a name, an ID and a square of its own, deeper ones dearer',()=>{
  for(const b of J('SKILL_TREE.map(b=>b.skills.map((s,k)=>skillCost(b,k)))')){assert.strictEqual(b.length,9);const n=b.reduce((a,c)=>a+c);assert(n>=34&&n<=36,n);}
  assert.strictEqual(new Set(ids).size,45);
  assert.strictEqual(new Set(tree.flatMap(b=>b.skills.map(s=>s.name))).size,45);
  for(const b of tree)assert.strictEqual(new Set(b.skills.map(s=>''+s.at)).size,9,b.name);
});
ok('every tree branches: ways in of their own, forks, and arrows that end on a skill further down',()=>{
  for(const b of tree){
    const at=id=>b.skills.findIndex(s=>s.id===id),needs=b.skills.flatMap(s=>s.needs||[]);
    assert(b.skills.filter(s=>!s.needs).length>=2,b.name);
    assert(new Set(needs).size<needs.length,b.name+' has no fork');
    b.skills.forEach((s,k)=>(s.needs||[]).forEach(id=>{
      const p=b.skills[at(id)];assert(p&&at(id)<k&&p.at[1]<s.at[1]&&Math.abs(p.at[0]-s.at[0])<2,s.name);
      // no other skill stands under the arrow: down s's column, below its parent's row
      const c=s.at[0];for(const x of b.skills)if(x!==s&&x!==p)assert(!(x.at[0]===c&&x.at[1]<s.at[1]&&(p.at[0]===c?x.at[1]>p.at[1]:x.at[1]===p.at[1]||(x.at[1]>p.at[1]&&!s.needs.includes(x.id)))),s.name+' under '+x.name);
    }));
  }
});
ok('picks from the old trees stay, with what now comes before them, when there are points for it',()=>{
  const old=[['purse','pocket','flask','vault','mines','masonry'],['crown','shields','veterans','guard','horses','keep'],['watch','view','strip','stride','lances','stones'],['pip','pipmeal','pipboots','pipshield','pipsword','captain']];
  for(const t of old)assert(t.every(id=>learned(t,40).includes(id)),t[0]);   // what such a tree cost
  for(const id of ids){const got=learned([id,'pip'],87);assert(got.includes(id));assert(got.length<7,id);}
});
ok('nothing is learned past the points there are',()=>{
  for(const p of [0,1,2,7,30,83]){learned(ids,p);assert(J('skillsSpent(skillsLearned())')<=p);}
  assert.strictEqual(learned(ids,179).length,45);
});
ok('every skill changes what some stage starts with',()=>{
  const kings=J('CAMPAIGN_LEVELS.map((l,i)=>l.white.some(p=>p.type==="king")?i:-1).filter(i=>i>=0)');
  tree.forEach((b,t)=>b.skills.forEach((s,k)=>{
    const path=[...(b.needs?[b.needs]:[]),...J('skillPath(SKILL_TREE['+t+'],'+k+').map(j=>SKILL_TREE['+t+'].skills[j].id)')];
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
ok('the Powers need Pip, and are given back with him',()=>{
  const block=id=>J('skillBlock(SKILL_TREE[4],SKILL_TREE[4].skills.findIndex(s=>s.id==="'+id+'"))');
  assert.deepStrictEqual(learned(['blink'],20),[]);
  assert.strictEqual(block('blink'),'Requires Pip Joins');
  assert.deepStrictEqual(learned(['pip','blink'],20),['pip','blink']);
  assert.strictEqual(block('quick'),'');
});
ok('a second quick tap learns a skill, one tap or a slow second one only shows it',()=>{
  game.run('renderSkillTree=()=>{};__now=1000;Date.now=()=>__now;SFX.extract=()=>{};');
  learned([],10);
  const tap=(id,wait)=>{game.run('__now+='+wait+';pickSkill("'+id+'")');return J('skillsLearned()');};
  assert.deepStrictEqual(tap('purse',0),[]);
  assert.deepStrictEqual(tap('purse',900),[]);
  assert.deepStrictEqual(tap('crown',100),[]);   // another skill
  assert.deepStrictEqual(tap('crown',200),['crown']);
  assert.deepStrictEqual(tap('kingsword',900),['crown']);
  assert.deepStrictEqual(tap('kingsword',100),['crown']);   // not without the ones before it
});
ok('where Pip stands alone, his Health and Powers come on top of what the stage gives him',()=>{
  const at=J('CAMPAIGN_LEVELS.findIndex(l=>l.swarm)'),hero=have=>level(have,at).white[0].hero,bare=hero([]);
  assert(bare.whirl&&bare.blink&&bare.captain&&bare.sword);
  assert.deepStrictEqual(hero(['purse','lances']),bare);
  assert.deepStrictEqual(hero(['pip','pipmeal','pipboots','pipshield','cleave','smash']),Object.assign({},bare,{hp:bare.hp+4,cleave:true,smash:true}));
});
console.log(n+'/'+n+' checks passed');
