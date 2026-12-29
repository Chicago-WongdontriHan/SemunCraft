// The campaign's skill tree (js/utils/skills.js): node tests/skills.test.js
'use strict';
const assert=require('assert'),E=require('../js/engine.js');
const game=require('./original-game.js').loadOriginalGame();
const J=x=>JSON.parse(game.run('JSON.stringify('+x+')'));
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const tree=J('SKILL_TREE'),ids=tree.flatMap(b=>b.skills.map(s=>s.id));
const learned=(picks,points)=>{game.run('skillPoints=()=>'+points+';localStorage.setItem(SKILLS_STORE,'+JSON.stringify(JSON.stringify(picks))+')');return J('skillsLearned()');};
const level=(have,i)=>J('withSkills(CAMPAIGN_LEVELS['+i+'],'+JSON.stringify(have)+')');

ok('three trees of 8 to 12 skills, each with a name, an ID and a square of its own, and no line gets cheaper',()=>{
  assert.deepStrictEqual(tree.map(b=>b.skills.length),[8,11,12]);
  assert.strictEqual(new Set(ids).size,31);
  assert.strictEqual(new Set(tree.flatMap(b=>b.skills.map(s=>s.name))).size,31);
  for(const b of tree){
    assert.strictEqual(new Set(b.skills.map(s=>''+s.at)).size,b.skills.length,b.name);
    for(const s of b.skills)assert(s.cost>=2&&s.cost<=6&&(s.needs||[]).every(id=>b.skills.find(x=>x.id===id).cost<=s.cost),s.name);
  }
});
ok('every tree branches as in Diablo 2: forks, arrows past empty rows, two that meet; and arrows end on a skill further down',()=>{
  for(const b of tree){
    const at=id=>b.skills.findIndex(s=>s.id===id);
    const needs=b.skills.flatMap(s=>s.needs||[]);
    assert(b.skills.filter(s=>!s.needs).length>=2,b.name);
    assert(new Set(needs).size<needs.length,b.name+' has no fork');
    assert(b.skills.some(s=>(s.needs||[]).length>1),b.name+' has no join');
    assert(b.skills.some(s=>(s.needs||[]).some(id=>s.at[1]-b.skills[at(id)].at[1]>1)),b.name+' has no long arrow');
    assert(b.skills.every(s=>s.at[0]<3&&s.at[1]<6),b.name);
    b.skills.forEach((s,k)=>(s.needs||[]).forEach(id=>{
      const p=b.skills[at(id)];assert(p&&at(id)<k&&p.at[1]<s.at[1]&&Math.abs(p.at[0]-s.at[0])<2,s.name);
      // no other skill stands under the arrow: down s's column, below its parent's row
      const c=s.at[0];for(const x of b.skills)if(x!==s&&x!==p)assert(!(x.at[0]===c&&x.at[1]<s.at[1]&&(p.at[0]===c?x.at[1]>p.at[1]:x.at[1]===p.at[1]||(x.at[1]>p.at[1]&&!s.needs.includes(x.id)))),s.name+' under '+x.name);
    }));
  }
});
ok('every sideways stretch of a groove has its own arrowhead, and two that meet keep a line each',()=>{
  tree.forEach((b,t)=>{
    const g=J('SKILL_TREE.map(skillGrooveList)['+t+']');let n=0;
    b.skills.forEach(s=>{
      const mine=(s.needs||[]).map(()=>g[n++]);
      (s.needs||[]).forEach((id,k)=>assert.strictEqual(!!mine[k].tip,b.skills.find(x=>x.id===id).at[0]!==s.at[0],s.name));
      const lane=x=>(x.d.match(/H([\d.]+)/)||x.d.match(/M([\d.]+)/))[1];
      assert.strictEqual(new Set(mine.map(lane)).size,mine.length,s.name);
    });
  });
});
ok('picks from the old trees become what they were merged into, and what was left out is paid back',()=>{
  assert.deepStrictEqual(learned(['purse','pocket','flask','bottle','vault'],40),['purse','flask','vault']);
  assert.deepStrictEqual(learned(['crown','armor','shields','veterans','horses'],40),['armor','horses']);
  assert.deepStrictEqual(learned(['watch','view','strip','staff','lances'],40),['lances']);
  assert.deepStrictEqual(learned(['pip','pipmeal','pipboots','stance','pierce','far','swap'],40),['pip','pipmeal','pipsword','cleave','captain','pierce']);
  assert.deepStrictEqual(learned(['crown'],4),['armor']);
  for(const id of J('Object.keys(SKILL_MERGED)'))assert(!ids.includes(id)&&ids.includes(J('SKILL_MERGED')[id]),id);
  for(const id of ids){const got=learned([id],87);assert(got.includes(id));assert(got.length<7,id);}
});
ok('nothing is learned past the points there are',()=>{
  for(const p of [0,1,2,7,30,83]){learned(ids,p);assert(J('skillsSpent(skillsLearned())')<=p);}
  assert.strictEqual(learned(ids,179).length,31);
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
  assert.strictEqual(level(['mud'],wave).waves[0].turn,level([],wave).waves[0].turn+1);
});
ok('Pip’s powers need him, and are learned along with him',()=>{
  const block=id=>J('skillBlock(SKILL_TREE[2],SKILL_TREE[2].skills.findIndex(s=>s.id==="'+id+'"))');
  learned([],20);
  assert.strictEqual(block('blink'),'Requires Pip Joins');
  assert.deepStrictEqual(learned(['pip','blink'],20),['pip','blink']);
  assert.strictEqual(block('quick'),'');assert.strictEqual(block('smash'),'Requires Captain Pip');
  assert.deepStrictEqual(learned(['smash'],20),['pip','pipsword','cleave','captain','smash']);
  const hero=level(['pip','pierce','cleave','smash'],J('CAMPAIGN_LEVELS.findIndex(l=>l.name==="The Outer Isle")')).white.find(p=>p.hero).hero;
  assert(hero.pierce&&hero.far&&hero.smash&&hero.crash&&!hero.blink);
});
ok('a second quick tap learns a skill, one tap or a slow second one only shows it',()=>{
  game.run('renderSkillTree=()=>{};__now=1000;Date.now=()=>__now;SFX.extract=()=>{};');
  learned([],10);
  const tap=(id,wait)=>{game.run('__now+='+wait+';pickSkill("'+id+'")');return J('skillsLearned()');};
  assert.deepStrictEqual(tap('purse',0),[]);
  assert.deepStrictEqual(tap('purse',900),[]);
  assert.deepStrictEqual(tap('armor',100),[]);   // another skill
  assert.deepStrictEqual(tap('armor',200),['armor']);
  assert.deepStrictEqual(tap('keep',900),['armor']);
  assert.deepStrictEqual(tap('keep',100),['armor']);   // not without the ones before it
});
ok('Clash in the Dunes starts as chess does, whatever is learned: no piece more, and no spawning or recruiting',()=>{
  const i=J('CAMPAIGN_LEVELS.findIndex(l=>l.chessMoves)'),lv=J('CAMPAIGN_LEVELS['+i+']'),got=level(ids,i);
  const where=l=>l.map(p=>[p.type,p.r,p.c,!!p.hero]);
  assert.deepStrictEqual(where(got.white),where(lv.white));assert.deepStrictEqual(where(got.black),where(lv.black));
  assert(!got.startUpgrades.masonry&&got.startUpgrades.healths&&got.startUpgrades.attacks);
  const s=E.newGame({seed:1,level:got});s.upgrades.w.masonry=true;s.board[s.board.findIndex(p=>p&&p.color==='w'&&p.type==='pawn')]=null;
  assert(!E.legalActions(s).some(a=>['spawn','recruit','fortify'].includes(a.type)));
  // a tap on the King there offers his moves only, and neither a tap beside him nor Spawn makes a pawn
  game.run('campaignLevel=CAMPAIGN_LEVELS['+i+'];setupLevel(campaignLevel);pieces[52]=null;handleClick(60)');
  assert.deepStrictEqual(J('[kingSelected,kingChooser===null,selectedPieces.has(60)]'),[false,true,true]);
  game.run('doSpawn()');assert.strictEqual(J('spawnHistory.length'),0);assert.strictEqual(J('pieces[52]'),null);
  game.run('campaignLevel=null;selectedPieces=new Set()');
  learned(['purse','digger','pip','armor'],87);assert.strictEqual(J('skillsLine(CAMPAIGN_LEVELS['+i+'])'),'King +2 Health');
});
ok('a learned skill goes back by a double tap or its button, with those that need it, and gives their points back',()=>{
  const points=60;learned(['pip','pipsword','cleave','captain','blink','purse'],points);
  const left=()=>J('skillPointsLeft()'),was=left();
  assert(J('skillCardHtml("cleave")').includes('Also takes back Captain Pip')&&J('skillCardHtml("cleave")').includes('+8 points'));
  assert(J('unlearnSkill("cleave")'));
  assert.deepStrictEqual(J('skillsLearned()').sort(),['blink','pip','pipsword','purse']);
  assert.strictEqual(left(),was+8);
  assert.strictEqual(J('unlearnSkill("cleave")'),false);
  assert.deepStrictEqual(learned(['armor'],20),['armor']);
  game.run('__now+=5000;pickSkill("armor")');assert.deepStrictEqual(J('skillsLearned()'),['armor']);
  game.run('__now+=200;pickSkill("armor")');assert.deepStrictEqual(J('skillsLearned()'),[]);
});
ok('where Pip stands alone, his Health and Powers come on top of what the stage gives him',()=>{
  const at=J('CAMPAIGN_LEVELS.findIndex(l=>l.swarm)'),hero=have=>level(have,at).white[0].hero,bare=hero([]);
  assert(bare.whirl&&bare.blink&&bare.captain&&bare.sword);
  assert.deepStrictEqual(hero(['purse','lances']),bare);
  assert.deepStrictEqual(hero(['pip','pipmeal','pipshield','cleave','smash']),Object.assign({},bare,{hp:bare.hp+4,cleave:true,smash:true,crash:true}));
});
console.log(n+'/'+n+' checks passed');
