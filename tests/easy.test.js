// Easy on the campaign's stages (js/utils/easy.js): node tests/easy.test.js
'use strict';
const assert=require('assert'),E=require('../js/engine.js'),S=require('../rl/scripted.js');
const game=require('./original-game.js').loadOriginalGame();
const J=x=>JSON.parse(game.run('JSON.stringify('+x+')'));
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const stages=J('CAMPAIGN_CHAPTERS.flatMap(ch=>ch.bonus===undefined?ch.levels:[...ch.levels,ch.bonus])');

ok('every stage has an Easy version that says what it changes, on free squares of its own board',()=>{
  for(const i of stages){
    const lv=J('campaignStage('+i+',true)');
    assert(lv.easy&&lv.easyNote,lv.name);
    const at=[...lv.white,...lv.black,...lv.obstacles.map(([r,c])=>({r,c}))].map(p=>p.r+','+p.c);
    assert.strictEqual(new Set(at).size,at.length,lv.name);
    const s=E.newGame({seed:1,level:lv});
    for(const p of s.board)assert(!p||p.hp>0&&p.hp<=p.maxHp,lv.name);
    if(lv.waves)assert.strictEqual(lv.waves.length,J('CAMPAIGN_LEVELS['+i+'].waves.length'),lv.name);
  }
});
ok('Normal is the stage as it was',()=>{for(const i of stages)assert.deepStrictEqual(J('campaignStage('+i+',false)'),J('CAMPAIGN_LEVELS['+i+']'));});
ok('Easy asks for two stars, Normal for three, and skills keep the stage Easy',()=>{
  for(const i of stages)for(const easy of [true,false])assert.strictEqual(game.run('levelStars(withSkills(campaignStage('+i+','+easy+'),["purse","crown"]),false).length'),easy?2:3);
});
ok('skipping every turn never wins on Easy, with or without skills, nor on Normal against a monster or the pirates',()=>{
  const trees=J('SKILL_TREE.map(b=>[...(b.needs?[b.needs]:[]),...b.skills.map(x=>x.id)])');
  // each skill at the end of a branch too, with all it needs; all four trees together cost more points than the campaign has stars
  const lines=J('SKILL_TREE.flatMap(b=>b.skills.map((s,k)=>k).filter(k=>!b.skills.some(x=>(x.needs||[]).includes(b.skills[k].id))).map(k=>[...(b.needs?[b.needs]:[]),...skillPath(b,k).map(j=>b.skills[j].id)]))');
  for(const i of stages)for(const easy of ['slay','survive'].includes(J('CAMPAIGN_LEVELS['+i+'].winType'))||J('!!CAMPAIGN_LEVELS['+i+'].swarm')?[true,false]:[true])for(const have of [[],...trees,...lines]){
    const lv=JSON.parse(game.run('JSON.stringify(withSkills(campaignStage('+i+','+easy+'),'+JSON.stringify(have)+'))'));
    if(have.length&&!lv.swarm&&!lv.white.some(p=>p.type==='king'))continue;   // skills do nothing there
    const prof=lv.enemy==='master'?S.pickProfile(null,lv.strategy):null;
    for(let seed=1;seed<=(prof?1:4);seed++){
      const s=E.newGame({seed,level:lv});
      for(let g=0;!s.over&&g<400;g++){if(s.turn==='w')E.step(s,{type:'skip'});else if(prof)S.playTurn(s,{profile:prof});else E.botTurn(s);}
      assert.strictEqual(s.winner,'b',lv.name+' with '+have.length+' skills, seed '+seed);
    }
  }
});
console.log(n+'/'+n+' checks passed');
