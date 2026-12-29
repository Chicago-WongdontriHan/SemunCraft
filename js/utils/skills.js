// ── THE SKILL TREE (the campaign only) ───────────────────────────────────────
// Every star won on a campaign level is a skill point (the user, 2026-12-28). Points buy skills in four trees,
// each skill opening the ones its arrows lead to (SKILL_NEEDS); Reset gives every point back, as often as you like. A skill changes
// what a level gives you at its start (withSkills), never a rule, so js/engine.js and the enemy's AI play the same
// level you do. They work on the levels with a King of yours, Chapters 2 to 4 and the bonus: Chapter 1's small fights
// are puzzles, and with a little more Health skipping every turn won five of them. The picks are kept in this browser (SKILLS_STORE) with the time they were made (SKILLS_AT), and
// on the account when signed in (js/utils/progress.js); the points are counted from the stars each time.
const SKILLS_STORE='semuncraft_skills',SKILLS_AT='semuncraft_skills_at';
// Three small skills open a tree and three strong ones close it (the user, 2026-12-28: small ones first, so that the
// tree doesn't make Chapter 2 too easy, while Chapter 3 is really hard without the strong ones). 40 points a tree, 160
// for everything, of 75 stars. All the upgrades that other games research are here, so the campaign has no research of
// its own (the user, 2026-12-28).
const SKILL_COST=[2,4,4,8,10,12];
const SKILL_NEEDS=[[],[0],[0],[1,2],[1,2],[3,4]];   // which skills of its tree each one needs
const SKILL_TREE=[
  {name:'Treasury',tint:'amber',skills:[
    {id:'purse',name:'Loose Change',art:'pawn',icon:'coin',text:'Start with ½ more Gold. In Chapter 2, where Gold never grows, a whole one.',line:'+½ Gold',fixedLine:'+1 Gold'},
    {id:'pocket',name:'Pocket Gold',art:'fortified',icon:'coin',text:'Another ½ Gold at the start, or a whole one in Chapter 2.',line:'+½ Gold',fixedLine:'+1 Gold'},
    {id:'flask',name:'Elixir Drop',art:'guardian',icon:'extract',text:'Start with 1 more Elixir.',line:'+1 Elixir'},
    {id:'vault',name:'Royal Purse',art:'king',icon:'coin',text:'Another 2 Gold at the start.',line:'+2 Gold'},
    {id:'mines',name:'Deep Mine',up:'deepMine',icon:'deepMine',text:'Every gold mine you hold pays double.',line:'mines pay double'},
    {id:'masonry',name:'Masonry',art:'rook',icon:'masonry',text:'Your King can spawn a Knight for 3 Gold or a Rook for 4, not only pawns.',line:'your King spawns Knights and Rooks'}]},
  {name:'Army',tint:'red',skills:[
    {id:'crown',name:'Thick Crown',art:'king',icon:'healthUp',text:'Your King has 1 more Health.',line:'King +1 Health'},
    {id:'shields',name:'Sturdy Pawns',art:'pawn',icon:'healthUp',text:'The pawns you start a stage with have 1 more Health.',line:'starting pawns +1 Health'},
    {id:'veterans',name:'Veterans',art:'bishop',icon:'healthUp',text:'The other pieces you start with, all but the King, have 1 more Health.',line:'starting pieces +1 Health'},
    {id:'guard',name:'Royal Guard',art:'knight',icon:'spawn',text:'A Knight stands by your King from the start.',line:'a Knight by your King'},
    {id:'horses',name:'Health +1',up:'health',icon:'healthUp',text:'Every piece of yours but pawns and the King has 1 more Health, those you make later too.',line:'pieces +1 Health'},
    {id:'keep',name:'Royal Tower',art:'rook',icon:'spawn',text:'A Rook stands by your King from the start.',line:'a Rook by your King'}]},
  {name:'Tactics',tint:'blue',skills:[
    {id:'watch',name:'Lookout',art:'mage',icon:'scry',text:'Waves show 1 turn sooner.',line:'waves seen sooner'},
    {id:'view',name:'Long View',art:'mage',icon:'delay',text:'5 more turns on every stage that has to be won in time.',line:'+5 turns'},
    {id:'strip',name:'Swift Strip',art:'bishop',icon:'swiftStrip',text:'Your Bishops strip two helmets a turn instead of one, 1 mana each.',line:'Swift Strip'},
    {id:'stride',name:'Long Stride',up:'longStride',icon:'longStride',text:'Your Rooks, Bishops and Queens move any distance along their lines, as far as you can see. Their attacks stay the same.',line:'Long Stride'},
    {id:'lances',name:'Sharp Lances',art:'knight',icon:'attackUp',text:'Attack +1: your Knights and Bishops hit for 2.',line:'Knights and Bishops hit for 2'},
    {id:'stones',name:'Heavy Stones',art:'rook',icon:'attackUp',text:'Attack +1: your Rooks, Queens, Guardians and Mages hit for 2.',line:'Rooks, Queens, Guardians and Mages hit for 2'}]},
  // Pip, the pawn of the story, as a hero who fights beside the King (the user, 2026-12-28): makeHero
  {name:'Hero',tint:'green',skills:[
    {id:'pip',name:'Pip Joins',art:'pip',icon:'spawn',text:'A pawn with 2 Health by your King, who never merges. If he falls, he is back on the next stage.',line:'Pip joins'},
    {id:'pipmeal',name:'Big Breakfast',art:'pip',icon:'healthUp',text:'Pip has 1 more Health.',line:'Pip +1 Health'},
    {id:'pipboots',name:'Stout Boots',art:'pip',icon:'healthUp',text:'Pip has 1 more Health.',line:'Pip +1 Health'},
    {id:'pipshield',name:'Pip’s Shield',art:'pip-s',icon:'healthUp',text:'Pip has 2 more Health: 6 in all.',line:'Pip +2 Health'},
    {id:'pipsword',name:'Pip’s Sword',art:'pip-w',icon:'attackUp',text:'Pip hits for 2.',line:'Pip hits for 2'},
    {id:'captain',name:'Captain Pip',art:'pip-swc',icon:'attackUp',text:'Pip strikes in all 8 directions, not only diagonally.',line:'Pip strikes all round'}]},
];

// ── points and picks ─────────────────────────────────────────────────────────
// (stars on levels no longer in the campaign don't count: they are no longer shown either)
function skillPoints(){
  const progress=loadCampaignProgress();
  return CAMPAIGN_CHAPTERS.reduce((n,ch)=>n+[...ch.levels,ch.bonus].reduce((m,i)=>m+(progress[i]||0),0),0);
}
// what is learned, in tree order: nothing without the ones it needs, or past the points there are (another
// account's stars can take the place of these: js/utils/progress.js)
function skillsLearned(){
  let picks;
  try{picks=JSON.parse(localStorage.getItem(SKILLS_STORE)||'[]');}catch(e){picks=[];}
  if(!Array.isArray(picks))return [];
  const out=[];let left=skillPoints();
  for(const b of SKILL_TREE)b.skills.forEach((s,k)=>{
    if(!picks.includes(s.id)||SKILL_COST[k]>left||!SKILL_NEEDS[k].every(j=>out.includes(b.skills[j].id)))return;
    out.push(s.id);left-=SKILL_COST[k];
  });
  return out;
}
function skillsSpent(have){
  return SKILL_TREE.reduce((n,b)=>n+b.skills.reduce((m,s,k)=>m+(have.includes(s.id)?SKILL_COST[k]:0),0),0);
}
function skillPointsLeft(){return skillPoints()-skillsSpent(skillsLearned());}
function writeSkillPicks(list,at){
  try{
    localStorage.setItem(SKILLS_STORE,JSON.stringify(list));
    if(at)localStorage.setItem(SKILLS_AT,String(at));else localStorage.removeItem(SKILLS_AT);
  }catch(e){}
}
// {skills, skillsAt} for the account: 0 when none were ever picked here, 1 for picks made before the time was noted
function skillPicks(){
  let skills=[],skillsAt=0;
  try{skills=JSON.parse(localStorage.getItem(SKILLS_STORE)||'[]');skillsAt=+localStorage.getItem(SKILLS_AT)||0;}catch(e){}
  if(!Array.isArray(skills))skills=[];
  return {skills,skillsAt:skillsAt||(skills.length?1:0)};
}
// picked or reset by the player: later than any pick before it, whatever this device's clock says
function saveSkills(list){
  writeSkillPicks(list,Math.max(Date.now(),skillPicks().skillsAt+1));
  if(typeof progressEarned==='function')progressEarned();
}

// ── what they do ─────────────────────────────────────────────────────────────
// The level as these skills start it: the level itself when there are none, or a copy with more Gold, Elixir and
// turns, `plus` health on pieces, a Knight more, and upgrades already made (`startUpgrades`), all read by setupLevel
// (js/campaign.js) and newGame (js/engine.js) alike
function withSkills(lv,have){
  have=have||skillsLearned();
  const king=(lv.white||[]).find(p=>p.type==='king');
  if(!have.length||!king)return lv;
  const has=id=>have.includes(id),out=Object.assign({},lv);
  // Loose Change and Pocket Gold are a whole Gold each on a purse that never grows, where a half would buy nothing (the user, 2026-12-28)
  const gold=(has('purse')+has('pocket'))*(lv.spawnLimit?1:.5)+2*has('vault'),elixir=+has('flask');
  if(lv.allowSpawn&&gold){
    if(lv.spawnLimit)out.spawnLimit=lv.spawnLimit+gold;
    else out.gold=(lv.gold!=null?lv.gold:GOLD_START)+gold;
  }
  if(elixir)out.elixir=(lv.elixir||0)+elixir;
  out.white=(lv.white||[]).map(p=>{
    const plus=p.type==='king'?+has('crown'):p.type==='pawn'?+has('shields'):+has('veterans');
    return plus?Object.assign({},p,{plus}):p;
  });
  // a stage that a skill would win by standing still sends more of them when you have it (`skillFoes`)
  for(const id in lv.skillFoes||{})if(has(id))out.black=out.black.concat(lv.skillFoes[id]);
  if(has('pip')&&!lv.chessMoves){   // not in Chapter 1's bonus, whose two courts are even
    const at=guardSquare(out,king,true);
    if(at)out.white=out.white.concat(Object.assign({type:'pawn'},at,{hero:{hp:2+has('pipmeal')+has('pipboots')+2*has('pipshield'),shield:has('pipshield'),sword:has('pipsword'),captain:has('captain')}}));
  }
  for(const[id,type]of[['guard','knight'],['keep','rook']]){
    const at=has(id)&&guardSquare(out,king);
    if(at)out.white=out.white.concat(Object.assign({type},at,has('veterans')?{plus:1}:{}));
  }
  if(has('view')&&lv.turnLimit&&!lv.waves)out.turnLimit=lv.turnLimit+5;
  if(has('watch'))out.notice=1;
  const up={};
  if(has('strip'))up.swiftStrip=true;
  if(has('mines'))up.deepMine=true;
  if(has('masonry'))up.masonry=true;
  if(has('stride'))up.longStride=true;
  // Health and Attack +1 for whole lists of pieces, where the Upgrades panel names one at a time (upgradeFor)
  if(has('horses'))up.healths=HEALTH_PIECES;
  const attacks=[...(has('lances')?['knight','bishop']:[]),...(has('stones')?['rook','queen','guardian','mage']:[])];
  if(attacks.length)up.attacks=attacks;
  if(Object.keys(up).length)out.startUpgrades=up;
  return out;
}
// Pip's Health (`hero.hp`), and the flags his skills set on the piece; the rules read them (makeHero in js/engine.js, pawnRange,
// hitDamage, mergeResultType)
function makeHero(p,hero){p.hero=hero;p.hp=p.maxHp=hero.hp;}
function heroName(color){return color==='b'?'Magpie':'Pip';}   // the enemy's hero is Magpie: `hero` on a level's black pieces
function heroText(h,color){return heroName(color)+': hits for '+(h.sword?2:1)+(h.captain?' in every direction':', diagonally')+', never merges';}
// the free square nearest the King, behind him first, or in front of him first (`front`); never a mine, a spring or a goal
function guardSquare(lv,king,front){
  const taken=new Set([...lv.white,...(lv.black||[])].map(p=>p.r+','+p.c)
    .concat((lv.obstacles||[]).map(o=>o[0]+','+o[1]),(lv.tiles||[]).map(t=>t[0]+','+t[1]),(lv.squares||[]).map(s=>s[0]+','+s[1])));
  let best=null,bd=Infinity;
  for(let k=0;k<lv.rows;k++)for(let c=0;c<lv.cols;c++){
    const r=front?k:lv.rows-1-k;
    if(taken.has(r+','+c))continue;
    const d=(r-king.r)**2+(c-king.c)**2;
    if(d<bd){bd=d;best={r,c};}
  }
  return bd<=8?best:null;
}
// 'King +2 Health · Knights hit for 2', for the briefing
function skillsLine(lv){
  const have=skillsLearned();
  if(!(lv.white||[]).some(p=>p.type==='king'))return have.length?'rest in Chapter 1: they work on stages with a King':'';
  const trees=lv.chessMoves?SKILL_TREE.filter(b=>b.name!=='Hero'):SKILL_TREE;
  const lines=trees.flatMap(b=>b.skills).filter(s=>have.includes(s.id)).map(s=>lv.spawnLimit&&s.fixedLine||s.line);
  if(Object.keys(lv.skillFoes||{}).some(id=>have.includes(id)))lines.push('more enemies come too');
  return [...new Set(lines)].map(x=>x+(lines.filter(y=>y===x).length>1?' ×2':'')).join(' · ');
}

// ── the menu ─────────────────────────────────────────────────────────────────
// Opened from the campaign's menu, and laid out like an old action RPG's (the user, 2026-12-28: "resemble that of
// diablo 2"): a tab at the side for each tree, square icons joined by arrows (in the game's own colours), and a
// box that describes the skill under the mouse. A tap on a skill keeps it in that box, where it is learned, so a
// tap to read never spends a point.
let skillShown=null,skillTab=0;
const SKILL_AT=[[1,0],[0,1],[2,1],[0,2],[2,2],[1,3]];   // [column, row] of each skill on the 3 x 4 stone
// the grooves, in hundredths of a square of that stone, each lit once every skill in `from` is learned: the first skill
// out to the two under it, those two into one stem down the middle (both are needed) and out to the next two, and
// those down and in to the last
const SKILL_GROOVES=[
  {from:[0],d:'M116 40 H50 V95'},{from:[0],d:'M184 40 H250 V95'},
  {from:[1],d:'M94 140 H150',stem:true},{from:[2],d:'M206 140 H150',stem:true},
  {from:[1,2],d:'M150 134 V240 H106'},{from:[1,2],d:'M150 134 V240 H194'},
  {from:[3],d:'M50 290 V340 H106'},{from:[4],d:'M250 290 V340 H194'}];
function showSkillTree(){
  skillShown=null;
  renderSkillTree();
  document.getElementById('skill-tree').classList.add('show');
  renderSkillCard(null);   // sized now that it is on screen
}
function hideSkillTree(){
  document.getElementById('skill-tree').classList.remove('show');
  if(document.getElementById('campaign-select').classList.contains('show'))renderCampaignSelect();   // its points
  if(document.getElementById('camp').classList.contains('show'))renderCampPoints();
}
// where a skill stands: 'learned', '' when it can be learned now, or what it still needs
function skillBlock(b,k){
  const have=skillsLearned(),s=b.skills[k],left=skillPointsLeft();
  if(have.includes(s.id))return 'learned';
  const need=SKILL_NEEDS[k].map(j=>b.skills[j]).filter(x=>!have.includes(x.id)).map(x=>x.name);
  if(need.length)return 'Requires '+need.join(' and ');
  const short=SKILL_COST[k]-left;
  return short>0?short+' more point'+(short===1?'':'s')+' needed':'';
}
function pointsText(n){return n+' point'+(n===1?'':'s');}
function skillGrooves(b,have){
  const line=(g,cls)=>'<path class="'+cls+'" d="'+g.d+'"/>';
  return '<svg class="skill-grooves" viewBox="0 0 300 400" aria-hidden="true"><defs>'
    +['off','on'].map(x=>'<marker id="skill-tip-'+x+'" viewBox="0 0 10 10" refX="4" refY="5" markerWidth="2.6" markerHeight="2.6" orient="auto"><path class="tip-'+x+'" d="M0 0 L10 5 L0 10 Z"/></marker>').join('')
    +'</defs>'+SKILL_GROOVES.map(g=>line(g,'cut')).join('')
    +SKILL_GROOVES.map(g=>line(g,'run'+(g.stem?' stem':'')+(g.from.every(k=>have.includes(b.skills[k].id))?' on':''))).join('')+'</svg>';
}
function renderSkillTree(){
  const left=skillPointsLeft(),have=skillsLearned(),b=SKILL_TREE[skillTab];
  document.getElementById('skill-points').innerHTML='<span>Skill choices<br>remaining</span><b>'+left+'</b>';
  document.getElementById('skill-tabs').innerHTML=SKILL_TREE.map((t,n)=>{
    const got=t.skills.filter(s=>have.includes(s.id)).length,can=t.skills.some((s,k)=>!skillBlock(t,k));
    return '<button type="button" role="tab" class="skill-tab" aria-selected="'+(n===skillTab)+'" onclick="pickSkillTab('+n+')">'
      +t.name+'<small>'+got+' / '+t.skills.length+(can?' <i title="A skill here can be learned">✦</i>':'')+'</small></button>';
  }).join('');
  const stone=document.getElementById('skill-stone');
  stone.className='tint-'+b.tint;
  stone.innerHTML=skillGrooves(b,have)+b.skills.map((s,k)=>{
    const why=skillBlock(b,k),cls=why==='learned'?' learned':why?' shut':' open';
    return '<button type="button" class="skill-node'+cls+(skillShown===s.id?' shown':'')+'" style="left:'+(SKILL_AT[k][0]*100/3)+'%;top:'+(SKILL_AT[k][1]*25)+'%"'
      +' onclick="pickSkill(\''+s.id+'\')" onpointerenter="peekSkill(event,\''+s.id+'\')" onpointerleave="peekSkill(event)"'
      +' aria-label="'+s.name+', '+(why==='learned'?'learned':pointsText(SKILL_COST[k]))+'">'
      +'<span class="skill-tile"><span class="skill-art">'+(s.up?'<svg viewBox="0 0 48 48">'+UPGRADE_ART[s.up]+'</svg>':pieceSVG(s.art,'w','forest',44,true))+'</span><i>'+uiLabel(s.icon,'')+'</i>'
      +'<span class="skill-num">'+(why==='learned'?'✓':SKILL_COST[k])+'</span></span>'
      +'<span class="skill-name">'+s.name+'</span></button>';
  }).join('');
  renderSkillCard(skillShown);
  document.getElementById('skill-reset').disabled=!have.length;
}
function renderSkillCard(id){
  const card=document.getElementById('skill-card');
  card.innerHTML=skillCardHtml(id);
  // as tall as the longest skill's, still locked (js/utils/fit-size.js)
  keepSize(card,'',()=>[skillCardHtml(null),...SKILL_TREE.flatMap(b=>b.skills.map((s,k)=>
    skillCardHtml(s.id,k?'Requires '+SKILL_NEEDS[k].map(j=>b.skills[j].name).join(' and '):'9 more points needed')))],(c,x)=>{c.innerHTML=x;});
}
function skillCardHtml(id,need){
  const b=SKILL_TREE.find(x=>x.skills.some(s=>s.id===id));
  if(!b)return '<p>Every star you win on a stage is a point: '+skillPoints()+' so far. The number on a skill is what it costs. Skills work wherever you have a King: from Chapter 2 on, and on the bonus stage.</p>';
  const k=b.skills.findIndex(s=>s.id===id),s=b.skills[k],why=need||skillBlock(b,k);
  return '<b>'+s.name+'</b><p>'+s.text+'</p>'
    +(why==='learned'?'<span class="skill-state">Learned</span>'
      :(why?'<span class="skill-need">'+why+'</span>':'')
        +'<button type="button" class="skill-btn" onclick="learnSkill(\''+s.id+'\')"'+(why?' disabled':'')+'>Learn · '+pointsText(SKILL_COST[k])+'</button>');
}
function pickSkillTab(n){skillTab=n;skillShown=null;renderSkillTree();}
function pickSkill(id){skillShown=id;renderSkillTree();}
// the mouse over a skill describes it, and leaving it goes back to the one picked (a finger only picks)
function peekSkill(e,id){if(e.pointerType==='mouse')renderSkillCard(id||skillShown);}
function learnSkill(id){
  const b=SKILL_TREE.find(x=>x.skills.some(s=>s.id===id));
  if(!b||skillBlock(b,b.skills.findIndex(s=>s.id===id)))return;
  saveSkills([...skillsLearned(),id]);
  SFX.extract();
  renderSkillTree();
}
function resetSkills(){saveSkills([]);renderSkillTree();}
