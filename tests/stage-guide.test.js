// The guide on 1-1 and 1-3 (js/utils/stage-guide.js), followed to the letter: node tests/stage-guide.test.js
'use strict';
const assert=require('assert'),E=require('../js/engine.js');
const game=require('./original-game.js').loadOriginalGame();
const J=x=>JSON.parse(game.run('JSON.stringify('+x+')'));
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const step=(id,s)=>{
  game.ctx.__b=JSON.stringify(s.board);
  return J('((b)=>guideStep('+id+',b,i=>[-1,1].flatMap(r=>[-1,1].map(c=>[Math.floor(i/5)+r,i%5+c])).filter(([r,c])=>r>=0&&r<3&&c>=0&&c<5).map(([r,c])=>r*5+c)))(JSON.parse(__b))');
};
// 2-1, with the engine saying what can be struck and merged, as getDragDests does in the browser
const gold=(s,helpers)=>{
  const at=t=>{const o={};for(const a of E.legalActions(s))if(a.type===t)(o[a.from]=o[a.from]||[]).push(a.to);return o;};
  game.ctx.__b=JSON.stringify({b:s.board,g:Math.floor(E.spawnRemaining(s,'w')),h:!!helpers,t:at('target'),m:at('merge')});
  return J('(x=>guideStep(12,x.b,()=>[],{gold:x.g,helpers:x.h,strikes:i=>x.t[i]||[],merges:i=>x.m[i]||[]}))(JSON.parse(__b))');
};
const act=g=>({move:{type:'move',from:g.from,to:g.to},ambush:{type:'order',from:g.from,to:g.to,turns:1},attack:{type:'target',from:g.from,to:g.to},skip:{type:'skip'}})[g.do];
const follow=(id,seed,until)=>{
  const s=E.newGame({seed,level:J('campaignStage('+id+',true)')}),did=[];
  for(let k=0;k<20&&!s.over&&!until(s);k++){
    const g=step(id,s);assert(g,'no step on '+JSON.stringify(s.board));did.push(g.do);
    const a=act(g);assert(E.legalActions(s).some(x=>JSON.stringify(x)===JSON.stringify(a)),JSON.stringify(a));
    E.step(s,a);if(!s.over)E.botTurn(s);
  }
  return{s,did};
};
ok('1-1: move, attack, skip, attack twice, skip until the ambush lands, attack, and it is won',()=>{
  for(let seed=1;seed<=40;seed++){
    const{s,did}=follow(0,seed,()=>false);
    assert.strictEqual(s.winner,'w');assert.deepStrictEqual(did,['move','attack','skip','attack','attack','skip','skip','attack']);
  }
});
ok('1-3: two ambushes kill the bishop, two more steps the knight, and nobody is lost',()=>{
  for(let seed=1;seed<=40;seed++){
    const{s,did}=follow(2,seed,()=>false);assert.strictEqual(s.winner,'w');
    assert.deepStrictEqual(did,['ambush','ambush','move','ambush']);assert.strictEqual(s.board.filter(p=>p&&p.color==='w').length,3);
  }
});
ok('2-1: spawn, spawn, merge, spawn, fortify on the 4 Gold there is, then it is won, with any skill that brings no friend',()=>{
  const trees=J('SKILL_TREE.flatMap(b=>b.skills.map((s,k)=>skillPath(b,k).map(j=>b.skills[j].id)))');let won=0;
  for(const have of [[],...trees]){
    const lv=J('withSkills(campaignStage(12,true),'+JSON.stringify(have)+')');
    if(lv.white.length>1){assert.strictEqual(gold(E.newGame({seed:1,level:lv}),true).do,'tip');continue;}
    for(let seed=1;seed<=(have.length?8:40);seed++){
      const s=E.newGame({seed,level:lv}),did=[];
      for(let k=0;k<34&&!s.over;k++){
        const g=gold(s);did.push(g.do);
        const L=E.legalActions(s),a=g.do==='attack'||g.do==='skip'?act(g):L.find(a=>a.type===g.do&&a.from===g.from&&(g.do!=='merge'||a.to===g.to));
        assert(a,g.do+' cannot be done');E.step(s,a);if(!s.over)E.botTurn(s);
      }
      assert.strictEqual(s.winner,'w',have.join()+' seed '+seed+' '+did);won++;
      if(!have.length)assert.deepStrictEqual(did.slice(0,5),['spawn','spawn','merge','spawn','fortify']);
    }
  }
  assert(won>100);
});
ok('on Hard: 1-1 and 1-3 are won step by step, and 2-1 with its 3 Gold',()=>{
  const hard=(id,seed)=>{const s=E.newGame({seed,level:J('campaignStage('+id+',false)')}),did=[];
    for(let k=0;k<30&&!s.over;k++){const g=id===12?gold(s):step(id,s);assert(g,id+': no step on '+JSON.stringify(s.board));did.push(g.do);
      const L=E.legalActions(s),a=['spawn','fortify','merge'].includes(g.do)?L.find(a=>a.type===g.do&&a.from===g.from&&(g.do!=='merge'||a.to===g.to)):act(g);
      assert(a&&L.some(x=>JSON.stringify(x)===JSON.stringify(a)),id+' cannot '+JSON.stringify(g));E.step(s,a);if(!s.over)E.botTurn(s);}
    assert.strictEqual(s.winner,'w',id+' seed '+seed+' '+did);return did;};
  for(let seed=1;seed<=40;seed++){
    assert.deepStrictEqual(hard(0,seed),['move','attack','ambush','skip','attack','ambush']);
    assert.deepStrictEqual(hard(2,seed),['move','ambush','move','ambush','ambush']);
    assert.deepStrictEqual(hard(12,seed).slice(0,4),['spawn','spawn','merge','spawn']);
  }
});
ok('the words lie on the board, clear of the square to tap and of the piece in hand',()=>{
  for(const[cols,rows,px]of[[5,3,73],[5,5,73],[7,7,52],[7,7,90],[12,12,60]])for(let at=0;at<cols*rows;at++)for(const held of[at,(at+cols)%(cols*rows)]){
    const tiles=Array.from({length:cols*rows},(_,i)=>({left:i%cols*px,top:Math.floor(i/cols)*px,right:(i%cols+1)*px,bottom:(Math.floor(i/cols)+1)*px,cost:i===at||i===held?90:i%3?.3:8}));
    const clip={left:0,top:0,right:cols*px,bottom:rows*px},b=J('notePlace([{w:190,h:70},{w:260,h:52}],'+JSON.stringify(clip)+','+JSON.stringify(tiles)+','+JSON.stringify(tiles[at])+')');
    assert(b.left>=0&&b.top>=0&&b.left+b.w<=clip.right+.01&&b.top+b.h<=clip.bottom+.01);
    for(const i of[at,held]){const q=tiles[i],a=Math.min(b.left+b.w,q.right)-Math.max(b.left,q.left),c=Math.min(b.top+b.h,q.bottom)-Math.max(b.top,q.top);
      assert(a<=0||c<=0||a*c/px/px<.12,cols+'x'+rows+' '+at+' '+held+' covered '+a*c/px/px);}
  }
});
ok('every guide names a stage in play, and pieces that are there',()=>{
  for(const id in J('NEW_HERE')){
    assert(J('CAMPAIGN_PATH').includes(+id));
    for(const pick of ['true','false'])for(const[kind,name]of J('NEW_HERE')[id]){
      const lv=J('campaignStage('+id+','+pick+')'),has=t=>lv.white.some(p=>p.type===t);
      if(kind==='say'||kind==='see')assert(J('NEW_SEE')[name].text);
      if(kind==='hide')assert(J('typeof NEW_HIDE.'+name)==='function'&&lv.tiles.some(t=>t[2]==='undergrowth'));
      if(kind==='use')assert(J('NEW_USE')[name].text);
      if(kind==='see'&&['knight','rook','bishop','queen','paladin'].includes(name))assert(has(name),id+' '+name);
      if(kind==='hold')assert(lv.tiles.some(t=>t[2]===name));
    }
  }
});
ok('1-6 explains hiding and being found out, each on the turn it happens, and never where the unseen one is',()=>{
  const say=(turn,foe,mine)=>J("(()=>{const B=Array(25).fill(null);B[6]={type:'queen',color:'b'};B[16]={type:'knight',color:'w'};B[21]={type:'rook',color:'w'};"
    +"return newStep(NEW_HERE[8].slice(0,4),{board:B,turn:"+turn+",held:-1,hiding:i=>i===6?'"+foe+"':i===16?'"+mine+"':''},hideDone);})()");
  game.run('var hideDone=new Set()');
  assert.strictEqual(say(0,'',''),null);
  const a=say(1,'hidden','');assert(/enemy hides/.test(a.text)&&a.about===undefined);assert.deepStrictEqual(say(1,'hidden','hidden'),a);
  const b=say(2,'hidden','hidden');assert(/Your knight is hidden/.test(b.text));assert.strictEqual(b.about,16);
  const c=say(3,'shown','shown');assert(/pale figure/.test(c.text));assert.strictEqual(c.about,6);
  assert(/enemy sees it now/.test(say(4,'shown','shown').text));assert.strictEqual(say(5,'hidden','hidden'),null);
});
ok('the skill tree opens with 2-1, or for whoever picked skills before',()=>{
  game.run('saveCampaignProgress({0:2,1:2})');assert.strictEqual(J('skillsOpen()'),false);
  game.run('saveCampaignProgress({0:2,1:2,12:2})');assert.strictEqual(J('skillsOpen()'),true);assert.strictEqual(J('treeGuideDue()'),true);
  game.run('saveSkills(["purse"])');assert.strictEqual(J('treeGuideDue()'),false);
  game.run('saveCampaignProgress({0:2,1:2})');assert.strictEqual(J('skillsOpen()'),true);
  game.run('saveCampaignProgress({})');
});
ok('shown until the stage is won, on any difficulty, and nothing merges in Chapter 1',()=>{
  for(const pick of ['true','false'])for(const[won,want]of[['{}',true],['{0:1}',false]]){
    game.run('saveCampaignProgress('+won+');setupLevel(campaignLevel=campaignStage(0,'+pick+'));turn="w";over=false;thinking=false;turnPlaying=false;dragging=false;');
    assert.strictEqual(!!J('guideNow()'),want);
  }
  for(const id of J('CAMPAIGN_CHAPTERS[0].levels'))for(const pick of ['true','false']){
    const lv=J('campaignStage('+id+','+pick+')');assert(lv.noMerge);
    for(const p of [...lv.white,...lv.black])assert(['pawn','knight','bishop','rook','queen','warden'].includes(p.type),lv.name+' has a '+p.type);   // only basic pieces in Chapter 1
    assert(!E.legalActions(E.newGame({seed:1,level:lv})).some(a=>a.type==='merge'));
  }
});
console.log(n+'/'+n+' checks passed');
