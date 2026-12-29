// The stages against Magpie, the enemy's hero (js/campaign.js): node tests/heroes.test.js
'use strict';
const assert=require('assert'),E=require('../js/engine.js'),S=require('../rl/scripted.js');
const game=require('./original-game.js').loadOriginalGame();
const J=x=>JSON.parse(game.run('JSON.stringify('+x+')'));
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const stages=J('CAMPAIGN_LEVELS.map((lv,i)=>i).filter(i=>CAMPAIGN_LEVELS[i].winType==="destroy_hero")');

ok('Magpie stands once on each of his stages, and each is in a chapter',()=>{
  assert(stages.length>=2);
  for(const i of stages){
    const lv=J('CAMPAIGN_LEVELS['+i+']');
    assert.strictEqual(lv.id,i);
    assert.strictEqual(lv.black.filter(p=>p.hero).length,1,lv.name);
    assert(game.run('chapterOf('+i+')')>=0,lv.name);
  }
});
ok('the browser sets him up as the engine does',()=>{
  for(const i of stages)for(const easy of [false,true]){
    game.run('setupLevel(campaignStage('+i+','+easy+'))');
    const p=J('pieces.find(p=>p&&p.color==="b"&&p.hero)'),q=E.newGame({seed:1,level:J('campaignStage('+i+','+easy+')')}).board.find(p=>p&&p.color==='b'&&p.hero);
    assert.deepStrictEqual(p,JSON.parse(JSON.stringify(q)));
    assert.strictEqual(p.hp,p.hero.hp);
  }
});
// (tests/easy.test.js does the same on Easy)
ok('skipping every turn never wins, with or without skills',()=>{
  const trees=J('SKILL_TREE.map(b=>b.skills.map(x=>x.id))');
  // each skill at the end of a branch too, with all it needs; all four trees together cost more points than the campaign has stars
  const lines=J('SKILL_TREE.flatMap(b=>b.skills.map((s,k)=>k).filter(k=>!b.skills.some(x=>(x.needs||[]).includes(b.skills[k].id))).map(k=>skillPath(b,k).map(j=>b.skills[j].id)))');
  for(const i of stages)for(const have of [[],...trees,...lines]){
    const lv=J('withSkills(CAMPAIGN_LEVELS['+i+'],'+JSON.stringify(have)+')'),profile=S.pickProfile(null,lv.strategy),s=E.newGame({seed:1,level:lv});
    for(let g=0;!s.over&&g<400;g++)if(s.turn==='w')E.step(s,{type:'skip'});else S.playTurn(s,{profile});
    assert.strictEqual(s.winner,'b',lv.name+' with '+have.length+' skills');
  }
});
console.log(n+'/'+n+' checks passed');
