// Brutal on the campaign's stages (js/utils/hard.js): node tests/hard.test.js
'use strict';
const assert=require('assert'),E=require('../js/engine.js'),S=require('../rl/scripted.js');
const game=require('./original-game.js').loadOriginalGame();
const J=x=>JSON.parse(game.run('JSON.stringify('+x+')'));
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const stages=J('Object.keys(HARD).map(Number)'),trees=J('SKILL_TREE.map(b=>b.skills.map(x=>x.id))');

ok('every stage of Chapters 2 to 4 where skills count has a Brutal version that says what it changes, on free squares of its own board',()=>{
  assert.deepStrictEqual([...stages].sort((a,b)=>a-b),J('CAMPAIGN_CHAPTERS.slice(1).flatMap(ch=>ch.levels).filter(i=>specialLimit(i)>=0)').sort((a,b)=>a-b));
  for(const i of stages){
    const lv=J('campaignStage('+i+',"hard")');
    assert(lv.hard&&lv.hardNote&&!lv.easy,lv.name);
    const at=[...lv.white,...lv.black,...lv.obstacles.map(([r,c])=>({r,c}))].map(p=>p.r+','+p.c);
    assert.strictEqual(new Set(at).size,at.length,lv.name);
    assert(lv.white.some(p=>p.type==='king'||(lv.swarm||lv.loot)&&p.hero)&&(!lv.par||lv.par<=lv.turnLimit),lv.name);
    const s=E.newGame({seed:1,level:lv});
    for(const p of s.board)assert(!p||p.hp>0&&p.hp<=p.maxHp,lv.name);
    const shut=new Set(lv.obstacles.map(String));
    for(const w of lv.waves||[]){
      const land=w.units.map(([,r,c])=>r+','+c);
      assert.strictEqual(new Set(land).size,land.length,lv.name);
      assert(w.turn<(lv.surviveTurns||lv.turnLimit)&&land.every(x=>!shut.has(x)),lv.name);
    }
    if(lv.swarm&&lv.winType==='defeat')assert.strictEqual(lv.defeat,lv.black.length+lv.waves.reduce((k,w)=>k+w.units.length,0),lv.name);
    if(lv.waves&&lv.winType==='hold'&&!lv.swarm){
      assert(lv.defeat<lv.waves.reduce((k,w)=>k+w.units.length,0)&&lv.goal.includes('beat '+lv.defeat),lv.name);
      assert(lv.hardNote.includes(String(lv.defeat)),lv.name);
    }
  }
});
ok('it opens once its own chapter is won, and a stage without Brutal is played on Hard',()=>{
  const progress=list=>game.run('loadCampaignProgress=()=>('+JSON.stringify(Object.fromEntries(list.map(i=>[i,1])))+');hardPicked=()=>true;easyPicked=()=>false;');
  const three=J('CAMPAIGN_CHAPTERS[2].levels');
  progress(three.slice(1));assert.strictEqual(game.run('stagePick('+three[1]+')'),false);
  progress(three);assert.strictEqual(game.run('stagePick('+three[1]+')'),'hard');
  assert.strictEqual(game.run('stagePick(21)'),false);
  progress(J('CAMPAIGN_PATH'));assert.strictEqual(game.run('stagePick(21)'),'hard');
  assert.strictEqual(game.run('stagePick(0)'),false);
});
ok('the blue star is for Brutal, with any skills; the bonus stage still counts them',()=>{
  const earn=(i,pick,spent)=>game.run('campaignLevel=campaignStage('+i+','+JSON.stringify(pick)+');campaignLevelId='+i+';campaignSkillSpent='+spent+';earnSpecialStar('+i+')');
  assert.strictEqual(earn(16,'hard',160),true);
  assert.strictEqual(earn(16,false,0),false);
  assert.strictEqual(earn(21,'hard',160),true);
  assert.strictEqual(earn(21,false,0),false);
  assert.strictEqual(earn(6,false,0),true);
  assert.strictEqual(earn(6,false,2),false);
  game.run('campaignLevel=campaignStage(16,"hard");campaignUndone=true;');
  assert.strictEqual(game.run('earnSpecialStar(16)'),false);   // nor with Undo
  game.run('campaignUndone=false;');
});
ok('holding the ground is not enough: so many have to be beaten too, in the engine and in the browser',()=>{
  for(const beaten of [2,3]){
    game.run('setupLevel(campaignLevel=campaignStage(16,"hard"));whiteTurnCount=12;campaignEntered='+beaten+';pieces[24]={type:"rook",color:"w",hp:4,maxHp:4};');
    assert.strictEqual(game.run('checkCampaignWin()'),beaten<3?'lose':'win');
    const s=E.newGame({seed:1,level:J('campaignStage(16,"hard")')});
    s.turnCount.w=11;s.entered=beaten;s.board[24]={type:'rook',color:'w',hp:4,maxHp:4};
    E.step(s,{type:'skip'});
    assert.strictEqual(s.winner,beaten<3?'b':'w');
  }
});
ok('skipping every turn never wins, nor does a piece parked on the goal, with any one tree',()=>{
  const sets=[[],...trees,trees.flat()];
  for(const [a,x] of trees.entries())for(const y of trees.slice(a+1))sets.push([...x,...y],[...x,...y.slice(0,4)],[...x.slice(0,4),...y]);
  for(const i of stages)for(const have of sets){
    const lv=J('withSkills(campaignStage('+i+',"hard"),'+JSON.stringify(have)+')'),prof=lv.enemy==='master'?S.pickProfile(null,lv.strategy):null;
    const goals=(lv.squares||[]).map(([r,c])=>r*lv.cols+c);
    for(const park of goals.length?[false,true]:[false])for(let seed=1;seed<=(prof?1:3);seed++){
      const s=E.newGame({seed,level:lv});
      let who=Math.max(s.board.findIndex(p=>p&&p.color==='w'&&p.hero),-1);
      if(who<0)who=s.board.findIndex(p=>p&&p.color==='w'&&p.type!=='king');
      for(let g=0;!s.over&&g<400;g++){
        if(s.turn==='b'){if(prof)S.playTurn(s,{profile:prof});else E.botTurn(s);continue;}
        const to=goals.slice().sort((a,b)=>E.cheb(s,who,a)-E.cheb(s,who,b))[0];
        const go=park&&!goals.includes(who)&&E.legalActions(s).filter(a=>a.type==='move'&&a.from===who).sort((a,b)=>E.cheb(s,a.to,to)-E.cheb(s,b.to,to))[0];
        if(go)who=go.to;
        E.step(s,go||{type:'skip'});
      }
      // with two whole trees a piece parked well may last now and then
      if(!park||game.run('skillsSpent('+JSON.stringify(have)+')')<=36)assert.strictEqual(s.winner,'b',lv.name+(park?', parked':'')+' with '+have.join()+', seed '+seed);
    }
  }
});
console.log(n+'/'+n+' checks passed');
