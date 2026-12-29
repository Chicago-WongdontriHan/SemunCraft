// ── THE SKILL TREE (the campaign only) ───────────────────────────────────────
// Every star won on a campaign level is a skill point (the user, 2026-12-28). Points buy skills in five trees (two share the Army tab, and two the Hero tab),
// each skill opening the ones its arrows lead to (skillNeeds); Reset gives every point back, as often as you like. A skill changes
// what a level gives you at its start (withSkills), never a rule, so js/engine.js and the enemy's AI play the same
// level you do. They work on the levels with a King of yours, Chapters 2 to 4 and the bonus: Chapter 1's small fights
// are puzzles, and with a little more Health skipping every turn won five of them. The picks are kept in this browser (SKILLS_STORE) with the time they were made (SKILLS_AT), and
// on the account when signed in (js/utils/progress.js); the points are counted from the stars each time.
const SKILLS_STORE='semuncraft_skills',SKILLS_AT='semuncraft_skills_at';
// Nine skills a tree (the user, 2026-12-29: "make some lines independent and 8-9 total on each tab"), branching over
// five rows as Diablo 2's do (the user, the same day: "skill tree branch is too simple. make it something like diablo
// 2"): a skill may open two, reach down past empty rows, need two others, or stand alone. `at` is its [column, row] on
// the stone, `needs` the skills its arrows come from; each has two or three ways in that need nothing. The deeper, the
// dearer. A tree's skills are listed row by row, so that whatever one needs stands before it. All the upgrades that
// other games research are here, so the campaign has no research of its own (the user, 2026-12-28).
const ROW_COST=[2,3,4,5,6];
const SKILL_TREE=[
  {name:'Treasury',tint:'amber',skills:[
    {id:'purse',at:[1,0],name:'Loose Change',art:'pawn',icon:'coin',text:'Start with ½ more Gold. In Chapter 2, where Gold never grows, a whole one.',line:'+½ Gold',fixedLine:'+1 Gold'},
    {id:'pocket',at:[0,1],needs:['purse'],name:'Pocket Gold',art:'fortified',icon:'coin',text:'Another ½ Gold at the start, or a whole one in Chapter 2.',line:'+½ Gold',fixedLine:'+1 Gold'},
    {id:'digger',at:[2,1],needs:['purse'],name:'Extra Hands',art:'pawn',icon:'spawn',text:'One more pawn stands by your King from the start.',line:'a pawn by your King'},
    {id:'flask',at:[1,1],name:'Elixir Drop',art:'guardian',icon:'extract',text:'Start with 1 more Elixir.',line:'+1 Elixir'},
    {id:'bottle',at:[1,2],needs:['flask'],name:'Elixir Bottle',art:'mage',icon:'extract',text:'Another 1 Elixir at the start.',line:'+1 Elixir'},
    {id:'mines',at:[2,2],needs:['digger'],name:'Deep Mine',up:'deepMine',icon:'deepMine',text:'Every gold mine you hold pays double.',line:'mines pay double'},
    {id:'vault',at:[0,3],needs:['pocket'],name:'Royal Purse',art:'king',icon:'coin',text:'Another 2 Gold at the start.',line:'+2 Gold'},
    {id:'barrel',at:[1,4],needs:['bottle'],name:'Elixir Barrel',art:'paladin',icon:'extract',text:'Another 2 Elixir at the start.',line:'+2 Elixir'},
    {id:'masonry',at:[2,4],needs:['mines'],name:'Masonry',art:'rook',icon:'masonry',text:'Your King can spawn a Knight for 3 Gold or a Rook for 4, not only pawns.',line:'your King spawns Knights and Rooks'}]},
  {name:'Army',group:'Army',tab:'Defense',tint:'red',skills:[
    {id:'crown',at:[1,0],name:'Thick Crown',art:'king',icon:'healthUp',text:'Your King has 1 more Health.',line:'King +1 Health'},
    {id:'squire',at:[2,0],name:'Squire',art:'fortified',icon:'spawn',text:'A pawn in a helmet stands by your King from the start.',line:'a helmet pawn by your King'},
    {id:'shields',at:[0,1],needs:['crown'],name:'Sturdy Pawns',art:'pawn',icon:'healthUp',text:'The pawns you start a stage with have 1 more Health.',line:'starting pawns +1 Health'},
    {id:'armor',at:[1,1],needs:['crown'],name:'Royal Armor',art:'king',icon:'healthUp',text:'Your King has another 1 Health.',line:'King +1 Health'},
    {id:'veterans',at:[0,2],needs:['shields'],name:'Veterans',art:'bishop',icon:'healthUp',text:'The other pieces you start with, all but the King, have 1 more Health.',line:'starting pieces +1 Health'},
    {id:'guard',at:[2,2],needs:['squire'],name:'Royal Guard',art:'knight',icon:'spawn',text:'A Knight stands by your King from the start.',line:'a Knight by your King'},
    {id:'kingsword',at:[1,3],needs:['armor','guard'],name:'King’s Sword',art:'king',icon:'attackUp',text:'Your King hits for 2.',line:'your King hits for 2'},
    {id:'horses',at:[0,4],needs:['veterans'],name:'Health +1',up:'health',icon:'healthUp',text:'Every piece of yours but pawns and the King has 1 more Health, those you make later too.',line:'pieces +1 Health'},
    {id:'keep',at:[2,4],needs:['guard'],name:'Royal Tower',art:'rook',icon:'spawn',text:'A Rook stands by your King from the start.',line:'a Rook by your King'}]},
  {name:'Tactics',group:'Army',tab:'Attack',tint:'blue',skills:[
    {id:'watch',at:[0,0],name:'Lookout',art:'mage',icon:'scry',text:'Waves show 1 turn sooner.',line:'waves seen sooner'},
    {id:'view',at:[2,0],name:'Long View',art:'mage',icon:'delay',text:'5 more turns on every stage that has to be won in time.',line:'+5 turns'},
    {id:'mud',at:[0,1],needs:['watch'],name:'Muddy Roads',art:'siege',icon:'delay',text:'Every wave comes 1 turn later, and an enemy King starts with 1 less Gold.',line:'the enemy is slowed down'},
    {id:'staff',at:[1,1],name:'Heavy Staff',art:'bishop',icon:'attackUp',text:'Your Bishops hit for 2.',line:'Bishops hit for 2'},
    {id:'lances',at:[1,2],needs:['staff'],name:'Sharp Lances',art:'knight',icon:'attackUp',text:'Your Knights hit for 2.',line:'Knights hit for 2'},
    {id:'strip',at:[2,2],needs:['staff'],name:'Swift Strip',art:'bishop',icon:'swiftStrip',text:'Your Bishops strip two helmets a turn instead of one, 1 mana each.',line:'Swift Strip'},
    {id:'blades',at:[0,3],needs:['lances'],name:'Sharp Swords',art:'pawn',icon:'attackUp',text:'Your pawns hit for 2, those in helmets too.',line:'pawns hit for 2'},
    {id:'stride',at:[2,3],needs:['strip'],name:'Long Stride',up:'longStride',icon:'longStride',text:'Your Rooks, Bishops and Queens move any distance along their lines, as far as you can see. Their attacks stay the same.',line:'Long Stride'},
    {id:'stones',at:[1,4],needs:['lances'],name:'Heavy Stones',art:'rook',icon:'attackUp',text:'Your Rooks, Queens, Guardians and Mages hit for 2.',line:'Rooks, Queens, Guardians and Mages hit for 2'}]},
  // Pip, the pawn of the story, as a hero who fights beside the King (the user, 2026-12-28): makeHero. His two lines
  // both start from him; the third is Wren's, the story's Bishop, and needs none of his
  {name:'Hero',group:'Hero',tab:'Party',tint:'green',skills:[
    {id:'pip',at:[0,0],name:'Pip Joins',art:'pip',icon:'spawn',text:'A pawn with 2 Health by your King, who never merges. If he falls, he is back on the next stage.',line:'Pip joins'},
    {id:'pipmeal',at:[0,1],needs:['pip'],name:'Big Breakfast',art:'pip',icon:'healthUp',text:'Pip has 1 more Health.',line:'Pip +1 Health'},
    {id:'pipsword',at:[1,1],needs:['pip'],name:'Pip’s Sword',art:'pip-w',icon:'attackUp',text:'Pip hits for 2.',line:'Pip hits for 2'},
    {id:'wren',at:[2,1],name:'Wren Joins',art:'bishop',icon:'spawn',text:'Wren, a Bishop, stands by your King from the start. If she falls, she is back on the next stage.',line:'Wren joins'},
    {id:'pipboots',at:[0,2],needs:['pipmeal'],name:'Stout Boots',art:'pip',icon:'healthUp',text:'Pip has 1 more Health.',line:'Pip +1 Health'},
    {id:'wrencharm',at:[2,2],needs:['wren'],name:'Wren’s Charm',art:'bishop',icon:'healthUp',text:'Wren has 2 more Health.',line:'Wren +2 Health'},
    {id:'captain',at:[1,3],needs:['pipsword','pipboots'],name:'Captain Pip',art:'pip-swc',icon:'attackUp',text:'Pip strikes in all 8 directions, not only diagonally.',line:'Pip strikes all round'},
    {id:'pipshield',at:[0,4],needs:['pipboots'],name:'Pip’s Shield',art:'pip-s',icon:'healthUp',text:'Pip has 2 more Health.',line:'Pip +2 Health'},
    {id:'apprentice',at:[2,4],needs:['wrencharm'],name:'Apprentice',art:'bishop',icon:'spawn',text:'Wren’s apprentice comes too: a second Bishop by your King.',line:'a second Bishop'}]},
  // what Pip can do besides (the user, 2026-12-29: splash, push, piercing, a change of stance, a teleport): js/utils/hero-rules.js.
  // The whole tree needs him (`needs` on the tree itself)
  {name:'Powers',group:'Hero',tab:'Powers',tint:'violet',needs:'pip',skills:[
    {id:'stance',at:[0,0],name:'Switch Stance',art:'pip-w',icon:'stancePlus',text:'A free button switches where Pip strikes: diagonally or straight. Captain Pip strikes all round and has no need of it.',line:'Pip changes stance'},
    {id:'cleave',at:[1,0],name:'Wide Swing',art:'pip-w',icon:'cleave',text:'Pip’s hit also deals 1 damage to enemies right beside his target, but not to those diagonal to it.',line:'Pip hits beside his target too'},
    {id:'pierce',at:[0,1],needs:['stance'],name:'Piercing Thrust',art:'pip-w',icon:'pierce',text:'Pip strikes 2 squares far, through anyone in the way. Every other enemy on that line takes 1 damage.',line:'Pip pierces 2 squares'},
    {id:'blink',at:[2,1],name:'Blink',art:'pip',icon:'blink',text:'As his move, Pip appears on any free square your team can see, over walls and enemies, but not in undergrowth. Ready again 5 turns later.',line:'Pip can Blink'},
    {id:'smash',at:[1,2],needs:['cleave'],name:'Smash',art:'pip-w',icon:'smash',text:'Pip’s hit pushes his target 1 square straight away from him, if that square is free. Monsters don’t budge.',line:'Pip pushes his target'},
    {id:'quick',at:[2,2],needs:['blink'],name:'Quick Blink',art:'pip',icon:'blink',text:'Blink is ready again after 3 turns, not 5.',line:'Blink every 3 turns'},
    {id:'far',at:[0,3],needs:['pierce','smash'],name:'Long Thrust',art:'pip-sw',icon:'pierce',text:'Piercing Thrust reaches 3 squares, as far as you can see.',line:'Pip pierces 3 squares'},
    {id:'crash',at:[1,4],needs:['smash'],name:'Crash',art:'pip-sw',icon:'crash',text:'A target that Smash can’t push takes 1 more damage, and so does an enemy standing right behind it.',line:'pushed into something: 1 more damage'},
    {id:'swap',at:[2,4],needs:['quick'],name:'Trade Places',art:'pip-s',icon:'refresh',text:'Pip can Blink onto a piece of yours too, even the King. They trade places, and that piece can still attack this turn.',line:'Pip can trade places'}]},
];
const skillCost=(b,k)=>ROW_COST[b.skills[k].at[1]];
// which skills of its tree this one needs learned first
const skillNeeds=(b,k)=>(b.skills[k].needs||[]).map(id=>b.skills.findIndex(x=>x.id===id));
const needsText=(b,need)=>need.map(j=>b.skills[j].name).join(' and ');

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
  // picks from before 2026-12-29 can lack a skill that now comes first: it is learned along with them, as far as the
  // points go, and the points of what is then too dear come back
  for(const b of SKILL_TREE)b.skills.forEach((s,k)=>{
    const want=b.skills.some((x,j)=>picks.includes(x.id)&&skillPath(b,j).includes(k)),need=skillNeeds(b,k);
    if(!want||skillCost(b,k)>left||(b.needs&&!out.includes(b.needs))||!need.every(j=>out.includes(b.skills[j].id)))return;
    out.push(s.id);left-=skillCost(b,k);
  });
  return out;
}
// a skill and all that come before it
function skillPath(b,k){return [...new Set([...skillNeeds(b,k).flatMap(j=>skillPath(b,j)),k])];}
function skillsSpent(have){
  return SKILL_TREE.reduce((n,b)=>n+b.skills.reduce((m,s,k)=>m+(have.includes(s.id)?skillCost(b,k):0),0),0);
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
  if(lv.swarm&&have.length)return Object.assign({},lv,{white:lv.white.map(p=>p.hero?Object.assign({},p,{hero:swarmHero(p.hero,have)}):p)});
  if(!have.length||!king)return lv;
  const has=id=>have.includes(id),out=Object.assign({},lv);
  // Loose Change and Pocket Gold are a whole Gold each on a purse that never grows, where a half would buy nothing (the user, 2026-12-28)
  const gold=(has('purse')+has('pocket'))*(lv.spawnLimit?1:.5)+2*has('vault'),elixir=has('flask')+has('bottle')+2*has('barrel');
  if(lv.allowSpawn&&gold){
    if(lv.spawnLimit)out.spawnLimit=lv.spawnLimit+gold;
    else out.gold=(lv.gold!=null?lv.gold:GOLD_START)+gold;
  }
  if(elixir)out.elixir=(lv.elixir||0)+elixir;
  out.white=(lv.white||[]).map(p=>{
    const plus=p.type==='king'?has('crown')+has('armor'):p.type==='pawn'?+has('shields'):+has('veterans');
    return plus?Object.assign({},p,{plus}):p;
  });
  // a stage that a skill would win by standing still sends more of them when you have it (`skillFoes`)
  for(const id in lv.skillFoes||{})if(has(id))out.black=out.black.concat(lv.skillFoes[id]);
  if(has('pip')&&!lv.chessMoves){   // not in Chapter 1's bonus, whose two courts are even
    const at=guardSquare(out,king,true);
    if(at)out.white=out.white.concat(Object.assign({type:'pawn'},at,{hero:{hp:2+has('pipmeal')+has('pipboots')+2*has('pipshield'),shield:has('pipshield'),sword:has('pipsword'),captain:has('captain'),...Object.fromEntries(SKILL_TREE.find(b=>b.needs==='pip').skills.filter(s=>has(s.id)).map(s=>[s.id,true]))}}));
  }
  const friends=[['guard','knight'],['keep','rook'],['squire','pawn'],['digger','pawn']];
  if(!lv.chessMoves)friends.unshift(['wren','bishop'],['apprentice','bishop']);
  for(const[id,type]of friends){
    const at=has(id)&&guardSquare(out,king);
    if(!at)continue;
    const plus=(type==='pawn'?+has('shields'):+has('veterans'))+(id==='wren'?2*has('wrencharm'):0);
    out.white=out.white.concat(Object.assign({type},at,id==='squire'?{fortified:true}:{},plus?{plus}:{}));
  }
  if(has('view')&&lv.turnLimit&&!lv.waves)out.turnLimit=lv.turnLimit+5;
  if(has('watch'))out.notice=1;
  if(has('mud')){
    if(lv.waves)out.waves=lv.waves.map(w=>Object.assign({},w,{turn:w.turn+1}));
    if(lv.enemyGold)out.enemyGold=Math.max(0,lv.enemyGold-1);
  }
  const up={};
  if(has('strip'))up.swiftStrip=true;
  if(has('mines'))up.deepMine=true;
  if(has('masonry'))up.masonry=true;
  if(has('stride'))up.longStride=true;
  // Health and Attack +1 for whole lists of pieces, where the Upgrades panel names one at a time (upgradeFor)
  if(has('horses'))up.healths=HEALTH_PIECES;
  const attacks=[...(has('staff')?['bishop']:[]),...(has('lances')?['knight']:[]),...(has('blades')?['pawn']:[]),...(has('kingsword')?['king']:[]),...(has('stones')?['rook','queen','guardian','mage']:[])];
  if(attacks.length)up.attacks=attacks;
  if(Object.keys(up).length)out.startUpgrades=up;
  return out;
}
// Pip where he stands alone (the user, 2026-12-29: "I expected more abilities by the hero ... even after I allocate skill
// points"): what the stage gives him, and on top of it the Health of the Hero tree and everything the Powers teach
const SWARM_HEALTH={pipmeal:1,pipboots:1,pipshield:2};
function swarmHero(hero,have){
  const powers=SKILL_TREE.find(b=>b.needs==='pip').skills.filter(s=>have.includes(s.id)).map(s=>[s.id,true]);
  return {...hero,...Object.fromEntries(powers),hp:hero.hp+have.reduce((n,id)=>n+(SWARM_HEALTH[id]||0),0)};
}
// Pip's Health (`hero.hp`), and the flags his skills set on the piece; the rules read them (makeHero in js/engine.js, pawnRange,
// hitDamage, mergeResultType)
function makeHero(p,hero){p.hero=hero;p.hp=p.maxHp=hero.hp;}
function heroName(color){return color==='b'?'Magpie':'Pip';}   // the enemy's hero is Magpie: `hero` on a level's black pieces
// `p`, the piece, tells his stance
function heroText(h,color,p){return heroName(color)+': hits for '+(h.sword?2:1)+(h.captain?' in every direction':p&&p.cross?', straight':', diagonally')+(h.far?' through 3 squares':h.pierce?' through 2 squares':'')
  +(h.cleave?' · also beside his target':'')+(h.smash?' · pushes it':'')+(h.whirl?' · Whirlwind: 2 damage to all within 2 squares':'')+' · never merges';}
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
// the same where Pip stands alone: what he has there, his Health with the skills' own, and what they add
function swarmLine(lv,have){
  const adds=SKILL_TREE.find(b=>b.needs==='pip').skills.filter(s=>have.includes(s.id)&&!['stance','blink','swap'].includes(s.id)).map(s=>s.name);
  return ['Pip has '+lv.white.find(p=>p.hero).hero.hp+' Health, hits for 2 all round, Whirlwind, Blink',...adds].join(' · ')+(adds.length?'':'. More from the Hero tab');
}
// 'King +2 Health · Knights hit for 2', for the briefing
function skillsLine(lv){
  const have=skillsLearned();
  if(!(lv.white||[]).some(p=>p.type==='king')){
    if(lv.swarm)return swarmLine(lv,have);
    return have.length?'rest here: they work on stages with a King':'';
  }
  const trees=lv.chessMoves?SKILL_TREE.filter(b=>b.name!=='Hero'&&!b.needs):SKILL_TREE;
  const lines=trees.flatMap(b=>b.skills).filter(s=>have.includes(s.id)).map(s=>lv.spawnLimit&&s.fixedLine||s.line);
  if(Object.keys(lv.skillFoes||{}).some(id=>have.includes(id)))lines.push('more enemies come too');
  return [...new Set(lines)].map(x=>x+(lines.filter(y=>y===x).length>1?' ×2':'')).join(' · ');
}

// ── the menu ─────────────────────────────────────────────────────────────────
// Opened from the campaign's menu, and laid out like an old action RPG's (the user, 2026-12-28: "resemble that of
// diablo 2"): a tab at the side for each tree, square icons joined by arrows (in the game's own colours), and a
// box that describes the skill under the mouse. A tap on a skill keeps it in that box, where it is learned, so a
// tap to read never spends a point.
let skillShown=null,skillTab=0,skillTapped=0;
// the stone is 3 columns wide and 5 rows deep, 300 x 480 in the grooves' own units. A groove goes straight down to a
// skill in the same column, or out of the side of the one it comes from and down into the next column's; it is lit
// once that one is learned, and two of them can share the last stretch
function skillGrooveList(b){
  return b.skills.flatMap((s,k)=>skillNeeds(b,k).map(from=>{
    const [c,r]=s.at,[c0,r0]=b.skills[from].at,x=c*100+50,x0=c0*100+50,end=' V'+(r*96+1);
    return {from,d:c===c0?'M'+x+' '+(r0*96+73)+end:'M'+(x0+(c>c0?26:-26))+' '+(r0*96+30)+' H'+x+end};
  }));
}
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
  if(b.needs&&!have.includes(b.needs))return 'Requires '+skillNamed(b.needs);   // another tree's (Powers: Pip)
  const need=skillNeeds(b,k).filter(j=>!have.includes(b.skills[j].id));
  if(need.length)return 'Requires '+needsText(b,need);
  const short=skillCost(b,k)-left;
  return short>0?short+' more point'+(short===1?'':'s')+' needed':'';
}
function skillNamed(id){return SKILL_TREE.flatMap(b=>b.skills).find(s=>s.id===id).name;}
function pointsText(n){return n+' point'+(n===1?'':'s');}
function skillGrooves(b,have){
  const line=(g,cls)=>'<path class="'+cls+'" d="'+g.d+'"/>',on=g=>have.includes(b.skills[g.from].id),grooves=skillGrooveList(b).sort((x,y)=>on(x)-on(y));
  return '<svg class="skill-grooves" viewBox="0 0 300 480" preserveAspectRatio="none" aria-hidden="true"><defs>'
    +['off','on'].map(x=>'<marker id="skill-tip-'+x+'" viewBox="0 0 10 10" refX="4" refY="5" markerWidth="2.6" markerHeight="2.6" orient="auto"><path class="tip-'+x+'" d="M0 0 L10 5 L0 10 Z"/></marker>').join('')
    +'</defs>'+grooves.map(g=>line(g,'cut')).join('')
    +grooves.map(g=>line(g,'run'+(on(g)?' on':''))).join('')+'</svg>';
}
function renderSkillTree(){
  const left=skillPointsLeft(),have=skillsLearned(),b=SKILL_TREE[skillTab];
  document.getElementById('skill-points').innerHTML='<span>Points<br>left</span><b>'+left+'</b>';
  // trees of one `group` share a tab: its name on top and a half for each (the user, 2026-12-29: Hero and Powers are both his, Army and Tactics both the army's)
  const tab=(t,n)=>{
    const got=t.skills.filter(s=>have.includes(s.id)).length,can=t.skills.some((s,k)=>!skillBlock(t,k));
    return '<button type="button" role="tab" class="skill-tab" aria-selected="'+(n===skillTab)+'" onclick="pickSkillTab('+n+')">'
      +(t.tab||t.name)+'<small>'+got+' / '+t.skills.length+(can?' <i title="A skill here can be learned">✦</i>':'')+'</small></button>';
  };
  document.getElementById('skill-tabs').innerHTML=SKILL_TREE.map((t,n)=>{
    if(!t.group)return tab(t,n);
    const mates=SKILL_TREE.filter(x=>x.group===t.group);
    return mates[0]!==t?'':'<div class="skill-group'+(b.group===t.group?' on':'')+'" role="group" aria-label="'+t.group+'"><b>'+t.group+'</b><div>'
      +mates.map(x=>tab(x,SKILL_TREE.indexOf(x))).join('')+'</div></div>';
  }).join('');
  const stone=document.getElementById('skill-stone');
  stone.className='tint-'+b.tint;
  stone.innerHTML=skillGrooves(b,have)+b.skills.map((s,k)=>{
    const why=skillBlock(b,k),cls=why==='learned'?' learned':why?' shut':' open';
    return '<button type="button" class="skill-node'+cls+(skillShown===s.id?' shown':'')+'" style="left:'+(s.at[0]*100/3)+'%;top:'+(s.at[1]*20)+'%"'
      +' onclick="pickSkill(\''+s.id+'\')" onpointerenter="peekSkill(event,\''+s.id+'\')" onpointerleave="peekSkill(event)"'
      +' aria-label="'+s.name+', '+(why==='learned'?'learned':pointsText(skillCost(b,k)))+'">'
      +'<span class="skill-tile"><span class="skill-art">'+(s.up?'<svg viewBox="0 0 48 48">'+UPGRADE_ART[s.up]+'</svg>':pieceSVG(s.art,'w','forest',44,true))+'</span><i>'+uiLabel(s.icon,'')+'</i>'
      +'<span class="skill-num">'+(why==='learned'?'✓':skillCost(b,k))+'</span></span>'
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
    skillCardHtml(s.id,skillNeeds(b,k).length?'Requires '+needsText(b,skillNeeds(b,k)):'9 more points needed')))],(c,x)=>{c.innerHTML=x;});
}
function skillCardHtml(id,need){
  const b=SKILL_TREE.find(x=>x.skills.some(s=>s.id===id));
  if(!b)return '<p>Every star you win on a stage is a point: '+skillPoints()+' so far. The number on a skill is what it costs. Skills work wherever you have a King: from Chapter 2 on, and on the bonus stage. Double-click a skill to learn it.</p>';
  const k=b.skills.findIndex(s=>s.id===id),s=b.skills[k],why=need||skillBlock(b,k);
  return '<b>'+s.name+'</b><p>'+s.text+'</p>'
    +(why==='learned'?'<span class="skill-state">Learned</span>'
      :(why?'<span class="skill-need">'+why+'</span>':'')
        +'<button type="button" class="skill-btn" onclick="learnSkill(\''+s.id+'\')"'+(why?' disabled':'')+'>Learn · '+pointsText(skillCost(b,k))+'</button>');
}
function pickSkillTab(n){skillTab=n;skillShown=null;renderSkillTree();}
// a second tap on the same skill right after the first learns it, if it can be (the user, 2026-12-29); the tree is drawn
// again between the two, so a dblclick would never reach the button
const SKILL_DOUBLE_MS=400;
function pickSkill(id){
  const now=Date.now(),twice=skillShown===id&&now-skillTapped<SKILL_DOUBLE_MS;
  skillShown=id;skillTapped=twice?0:now;
  if(twice&&learnSkill(id))return;
  renderSkillTree();
}
// the mouse over a skill describes it, and leaving it goes back to the one picked (a finger only picks)
function peekSkill(e,id){if(e.pointerType==='mouse')renderSkillCard(id||skillShown);}
function learnSkill(id){
  const b=SKILL_TREE.find(x=>x.skills.some(s=>s.id===id));
  if(!b||skillBlock(b,b.skills.findIndex(s=>s.id===id)))return false;
  saveSkills([...skillsLearned(),id]);
  SFX.extract();
  renderSkillTree();
  return true;
}
function resetSkills(){saveSkills([]);renderSkillTree();}
