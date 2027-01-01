// ── THE SKILL TREE (the campaign only) ───────────────────────────────────────
// Every star won on a campaign level is a skill point (the user, 2026-12-28). Points buy skills in three trees,
// each skill opening the ones its arrows lead to (skillNeeds); Reset gives every point back, as often as you like. A skill changes
// what a level gives you at its start (withSkills), never a rule, so js/engine.js and the enemy's AI play the same
// level you do. They work on the levels with a King of yours, Chapters 2 to 4 and the bonus: Chapter 1's small fights
// are puzzles, and with a little more Health skipping every turn won five of them. The picks are kept in this browser (SKILLS_STORE) with the time they were made (SKILLS_AT), and
// on the account when signed in (js/utils/progress.js); the points are counted from the stars each time.
const SKILLS_STORE='semuncraft_skills',SKILLS_AT='semuncraft_skills_at';
// Three trees of 8 to 12 skills, one a tab (the user, 2026-12-29: "I don't like one tab has small tabs in the skill and so
// many skills": 45 in five trees became 30 (32 with Far Sight and Double March), weak ones merged or left out), branching as Diablo 2's do over six rows (the
// user, the same day, after a few hours as short lines: "the skill tree branch should look like more of diablo 2"): a
// skill forks into others, an arrow reaches down past empty rows, two of them meet in one skill, and a few stand alone.
// `at` is a skill's [column, row] on the stone, `needs` the ones its arrows come from, `cost` its points; whatever comes
// later on a branch costs no less than the first. A tree's skills are listed row by row, so that whatever one needs
// stands before it. All the upgrades that other games research are here, so the campaign has no research of its own (the
// user, 2026-12-28).
// `power` is something Pip can do besides (splash, push, piercing, a teleport: js/utils/hero-rules.js): a flag on his
// `hero`, as are the ones in `also`.
const SKILL_TREE=[
  {name:'Treasury',tint:'amber',skills:[
    {id:'purse',at:[0,0],cost:3,name:'Loose Change',art:'pawn',icon:'coin',text:'Start with 1 more Gold. In Chapter 2, where Gold never grows, 2 more.',line:'+1 Gold',fixedLine:'+2 Gold'},
    {id:'flask',at:[2,0],cost:3,name:'Elixir Flask',art:'guardian',icon:'extract',text:'Start with 2 more Elixir.',line:'+2 Elixir'},
    {id:'digger',at:[1,1],cost:3,needs:['purse'],name:'Extra Hands',art:'pawn',icon:'spawn',text:'One more pawn stands by your King from the start.',line:'a pawn by your King'},
    {id:'vault',at:[0,2],cost:5,needs:['purse'],name:'Royal Purse',art:'king',icon:'coin',text:'Another 2 Gold at the start.',line:'+2 Gold'},
    {id:'barrel',at:[2,2],cost:5,needs:['flask'],name:'Elixir Barrel',art:'paladin',icon:'extract',text:'Another 2 Elixir at the start.',line:'+2 Elixir'},
    {id:'mines',at:[1,3],cost:4,needs:['digger'],name:'Deep Mine',up:'deepMine',icon:'deepMine',text:'Every gold mine you hold pays double.',line:'mines pay double'},
    {id:'mud',at:[2,4],cost:4,needs:['mines'],name:'Muddy Roads',art:'siege',icon:'delay',text:'Every wave comes 1 turn later, and an enemy King starts with 1 less Gold.',line:'the enemy is slowed down'},
    {id:'masonry',at:[0,5],cost:6,needs:['vault','mines'],name:'Masonry',up:'masonry',icon:'masonry',text:'Your King can spawn a Knight for 3 Gold or a Rook for 4, not only pawns.',line:'your King spawns Knights and Rooks'}]},
  {name:'Army',tint:'red',skills:[
    {id:'armor',at:[1,0],cost:4,name:'Royal Armor',art:'king',icon:'healthUp',text:'Your King has 2 more Health.',line:'King +2 Health'},
    {id:'squire',at:[2,0],cost:3,name:'Squire',art:'fortified',icon:'spawn',text:'A pawn in a helmet stands by your King from the start.',line:'a helmet pawn by your King'},
    {id:'guard',at:[2,1],cost:5,needs:['squire'],name:'Royal Guard',art:'knight',icon:'spawn',text:'A Knight stands by your King from the start.',line:'a Knight by your King'},
    {id:'horses',at:[0,2],cost:6,needs:['armor'],name:'Health +1',up:'health',icon:'healthUp',text:'Every piece of yours but pawns and the King has 1 more Health, those you make later too.',line:'pieces +1 Health'},
    {id:'march',at:[0,3],cost:6,needs:['horses'],name:'Double March',up:'doubleMove',icon:'doubleMove',text:'After you move a piece, you may move another one in the same turn. Neither fires that turn.',line:'move two pieces a turn'},
    {id:'kingsword',at:[1,3],cost:5,needs:['armor','guard'],name:'King’s Sword',art:'king',icon:'attackUp',text:'Your King hits for 2.',line:'your King hits for 2'},
    {id:'keep',at:[2,3],cost:6,needs:['guard'],name:'Royal Tower',art:'rook',icon:'spawn',text:'A Rook stands by your King from the start.',line:'a Rook by your King'},
    {id:'lances',at:[0,4],cost:5,name:'Sharp Lances',art:'knight',icon:'attackUp',text:'Your Knights and Bishops hit for 2.',line:'Knights and Bishops hit for 2'},
    {id:'sight',at:[2,4],cost:4,name:'Far Sight',up:'farSight',icon:'farSight',text:'Every piece of yours sees 1 square farther. What it can hit stays the same. No use with Map Cheat on.',line:'pieces see 1 farther'},
    {id:'blades',at:[0,5],cost:5,needs:['lances'],name:'Sharp Swords',art:'pawn',icon:'attackUp',text:'Your pawns hit for 2, those in helmets too.',line:'pawns hit for 2'},
    {id:'stones',at:[1,5],cost:6,needs:['lances'],name:'Heavy Stones',art:'rook',icon:'attackUp',text:'Your Rooks, Queens, Guardians and Mages hit for 2.',line:'Rooks, Queens, Guardians and Mages hit for 2'},
    {id:'stride',at:[2,5],cost:5,name:'Long Stride',up:'longStride',icon:'longStride',text:'Your Rooks, Bishops and Queens move any distance along their lines, as far as you can see (the whole board with Map Cheat on). Their attacks stay the same.',line:'Long Stride'}]},
  // Pip, the pawn of the story, as a hero who fights beside the King (the user, 2026-12-28): makeHero. Wren, the story's
  // Bishop, needs none of his
  {name:'Hero',tint:'green',skills:[
    {id:'pip',at:[1,0],cost:2,name:'Pip Joins',art:'pip',icon:'spawn',text:'A pawn with 2 Health by your King, who never merges. If he falls, he is back on the next stage.',line:'Pip joins'},
    {id:'pipmeal',at:[0,1],cost:4,needs:['pip'],name:'Big Breakfast',art:'pip',icon:'healthUp',text:'Pip has 2 more Health.',line:'Pip +2 Health'},
    {id:'pipsword',at:[1,1],cost:3,needs:['pip'],name:'Pip’s Sword',art:'pip-w',icon:'attackUp',text:'Pip hits for 2.',line:'Pip hits for 2'},
    {id:'blink',at:[2,1],cost:4,needs:['pip'],power:true,name:'Blink',art:'pip',icon:'blink',text:'As his move, Pip appears on any free square your team can see (any at all with Map Cheat on), over walls and enemies, but not in undergrowth. Ready again 5 turns later.',line:'Pip can Blink'},
    {id:'pipshield',at:[0,2],cost:5,needs:['pipmeal'],name:'Pip’s Shield',art:'pip-s',icon:'healthUp',text:'Pip has another 2 Health.',line:'Pip +2 Health'},
    {id:'quick',at:[2,2],cost:4,needs:['blink'],power:true,name:'Quick Blink',art:'pip',icon:'blink',text:'Blink is ready again after 3 turns, not 5.',line:'Blink every 3 turns'},
    {id:'cleave',at:[1,3],cost:3,needs:['pipsword'],power:true,name:'Wide Swing',art:'pip-w',icon:'cleave',text:'Pip’s hit also deals 1 damage to enemies right beside his target, but not to those diagonal to it.',line:'Pip hits beside his target too'},
    {id:'wren',at:[0,4],cost:5,name:'Wren Joins',art:'bishop',icon:'spawn',text:'Wren, a Bishop with 2 more Health, stands by your King from the start. If she falls, she is back on the next stage.',line:'Wren joins'},
    {id:'captain',at:[2,4],cost:5,needs:['cleave'],name:'Captain Pip',art:'pip-swc',icon:'attackUp',text:'Pip strikes in all 8 directions, not only diagonally.',line:'Pip strikes all round'},
    {id:'apprentice',at:[0,5],cost:6,needs:['wren'],name:'Apprentice',art:'bishop',icon:'spawn',text:'Wren’s apprentice comes too: a second Bishop by your King.',line:'a second Bishop'},
    {id:'pierce',at:[1,5],cost:5,needs:['cleave','captain'],power:true,also:['far'],name:'Piercing Thrust',art:'pip-sw',icon:'pierce',text:'Pip strikes 3 squares far, as far as you can see, through anyone in the way. Every other enemy on that line takes 1 damage.',line:'Pip pierces 3 squares'},
    {id:'smash',at:[2,5],cost:5,needs:['captain'],power:true,also:['crash'],name:'Smash',art:'pip-w',icon:'smash',text:'Pip’s hit pushes his target 1 square straight away. If something is in the way, the target and an enemy behind it take 1 more damage. Monsters don’t budge.',line:'Pip pushes his target'}]},
];
const skillCost=(b,k)=>b.skills[k].cost;
// which skills of its tree this one needs learned first
const skillNeeds=(b,k)=>(b.skills[k].needs||[]).map(id=>b.skills.findIndex(x=>x.id===id));
// what a skill of the 45 is now, for picks made before: those left out give their points back (Lookout, Long View, Swift
// Strip, Sturdy Pawns, Veterans, Switch Stance, Trade Places)
const SKILL_MERGED={pocket:'purse',bottle:'flask',crown:'armor',staff:'lances',pipboots:'pipmeal',wrencharm:'wren',far:'pierce',crash:'smash'};
// the flags of Pip's powers among these skills
const powerFlags=have=>Object.fromEntries(SKILL_TREE.flatMap(b=>b.skills).filter(s=>s.power&&have.includes(s.id)).flatMap(s=>[s.id,...(s.also||[])]).map(id=>[id,true]));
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
  picks=picks.map(id=>SKILL_MERGED[id]||id);
  const out=[];let left=skillPoints();
  // picks from before 2026-12-29 can lack a skill that now comes first: it is learned along with them, as far as the
  // points go, and the points of what is then too dear come back
  for(const b of SKILL_TREE)b.skills.forEach((s,k)=>{
    const want=b.skills.some((x,j)=>picks.includes(x.id)&&skillPath(b,j).includes(k)),need=skillNeeds(b,k);
    if(!want||skillCost(b,k)>left||!need.every(j=>out.includes(b.skills[j].id)))return;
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
// Clash in the Dunes starts as chess does (the user, 2026-12-29: "should not start with additional pieces but just regular
// chess"): no piece more, no Pip, no Masonry; only what makes the pieces already there stronger counts
const CHESS_SKILLS=['armor','horses','kingsword','lances','blades','stones'];
function skillsFor(lv,have){return lv.chessMoves?have.filter(id=>CHESS_SKILLS.includes(id)):have;}
function withSkills(lv,have){
  have=skillsFor(lv,have||skillsLearned());
  const king=(lv.white||[]).find(p=>p.type==='king');
  if(pipAlone(lv)&&have.length)return Object.assign({},lv,{white:lv.white.map(p=>p.hero?Object.assign({},p,{hero:swarmHero(p.hero,have)}):p)});
  if(!have.length||!king)return lv;
  const has=id=>have.includes(id),out=Object.assign({},lv);
  // Loose Change is worth more on a purse that never grows
  const gold=has('purse')*(lv.spawnLimit?2:1)+2*has('vault'),elixir=2*has('flask')+2*has('barrel');
  if(lv.allowSpawn&&gold){
    if(lv.spawnLimit)out.spawnLimit=lv.spawnLimit+gold;
    else out.gold=(lv.gold!=null?lv.gold:GOLD_START)+gold;
  }
  if(elixir)out.elixir=(lv.elixir||0)+elixir;
  if(has('armor'))out.white=lv.white.map(p=>p.type==='king'?Object.assign({},p,{plus:2}):p);
  // a stage that a skill would win by standing still sends more of them when you have it (`skillFoes`)
  for(const id in lv.skillFoes||{})if(has(id))out.black=out.black.concat(lv.skillFoes[id]);
  if(has('pip')){
    const at=guardSquare(out,king,true);
    if(at)out.white=out.white.concat(Object.assign({type:'pawn'},at,{hero:{hp:2+2*has('pipmeal')+2*has('pipshield'),shield:has('pipshield'),sword:has('pipsword'),captain:has('captain'),...powerFlags(have)}}));
  }
  const friends=[['wren','bishop'],['apprentice','bishop'],['guard','knight'],['keep','rook'],['squire','pawn'],['digger','pawn']];
  for(const[id,type]of friends){
    const at=has(id)&&guardSquare(out,king);
    if(!at)continue;
    out.white=out.white.concat(Object.assign({type},at,id==='squire'?{fortified:true}:{},id==='wren'?{plus:2}:{}));
  }
  if(has('mud')){
    if(lv.waves)out.waves=lv.waves.map(w=>Object.assign({},w,{turn:w.turn+1}));
    if(lv.enemyGold)out.enemyGold=Math.max(0,lv.enemyGold-1);
  }
  const up={};
  if(has('mines'))up.deepMine=true;
  if(has('masonry'))up.masonry=true;
  if(has('stride'))up.longStride=true;
  if(has('sight'))up.farSight=true;
  if(has('march'))up.doubleMove=true;
  // Health and Attack +1 for whole lists of pieces, where the Upgrades panel names one at a time (upgradeFor)
  if(has('horses'))up.healths=HEALTH_PIECES;
  const attacks=[...(has('lances')?['knight','bishop']:[]),...(has('blades')?['pawn']:[]),...(has('kingsword')?['king']:[]),...(has('stones')?['rook','queen','guardian','mage']:[])];
  if(attacks.length)up.attacks=attacks;
  if(Object.keys(up).length)out.startUpgrades=up;
  return out;
}
// Pip where he stands alone (the user, 2026-12-29: "I expected more abilities by the hero ... even after I allocate skill
// points"): what the stage gives him, and on top of it the Health of the Hero tree and all his powers
// a stage of Pip's own, where his skills count without a King: the swarm, the bridge and the thief's night
function pipAlone(lv){return !!(lv.swarm||lv.loot);}
const SWARM_HEALTH={pipmeal:2,pipshield:2};
function swarmHero(hero,have){
  const party={...(have.includes('pipsword')&&{sword:true}),...(have.includes('captain')&&{captain:true})};
  return {...hero,...party,...powerFlags(have),hp:hero.hp+have.reduce((n,id)=>n+(SWARM_HEALTH[id]||0),0)};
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
  const kit=lv.white.find(p=>p.hero).hero;
  const adds=SKILL_TREE.flatMap(b=>b.skills).filter(s=>s.power&&have.includes(s.id)&&!(s.id==='blink'&&kit.blink)).map(s=>s.name);
  return ['Pip has '+kit.hp+' Health, '+(kit.sword?'hits for 2':'hits for 1')+(kit.captain?' all round':'')+(kit.whirl?', Whirlwind':'')+(kit.blink?', Blink':''),...adds].join(' · ')+(adds.length?'':'. More from the Hero tab');
}
// 'King +2 Health · Knights hit for 2', for the briefing
function skillsLine(lv){
  const have=skillsFor(lv,skillsLearned());
  if(!(lv.white||[]).some(p=>p.type==='king')){
    if(pipAlone(lv))return swarmLine(lv,have);
    return have.length?'rest here: they work on stages with a King':'';
  }
  const lines=SKILL_TREE.flatMap(b=>b.skills).filter(s=>have.includes(s.id)).map(s=>lv.spawnLimit&&s.fixedLine||s.line);
  if(Object.keys(lv.skillFoes||{}).some(id=>have.includes(id)))lines.push('more enemies come too');
  return [...new Set(lines)].map(x=>x+(lines.filter(y=>y===x).length>1?' ×2':'')).join(' · ');
}

// ── the menu ─────────────────────────────────────────────────────────────────
// Opened from the campaign's menu, and laid out like an old action RPG's (the user, 2026-12-28: "resemble that of
// diablo 2"): a tab at the side for each tree, square icons joined by arrows (in the game's own colours), and a
// box that describes the skill under the mouse. A tap on a skill keeps it in that box, where it is learned, so a
// tap to read never spends a point.
let skillShown=null,skillTab=0,skillTapped=0;
// the stone is 3 columns wide and 6 rows deep, 300 x 480 in the grooves' own units. A groove goes straight down to a
// skill in the same column, or out of the side of the one it comes from and down into the next column's; it is lit
// once that one is learned. Every sideways stretch has an arrowhead of its own (`tip`), and where two skills lead to one
// each keeps its own line down to it, side by side (the user, 2026-12-29: "explicitly show horizontal arrows to show
// which is required to which")
const GROOVE_LANE=10;
function skillGrooveList(b){
  return b.skills.flatMap((s,k)=>skillNeeds(b,k).map(from=>{
    const [c,r]=s.at,[c0,r0]=b.skills[from].at,both=s.needs.length>1,side=Math.sign(c0-c);
    // of two that meet, the one from beside takes the lane on its own side, and the one from above the other
    const other=both?s.needs.map(id=>b.skills.find(x=>x.id===id).at[0]-c).find(d=>d):0;
    const x=c*100+50+(both?GROOVE_LANE*(side||-Math.sign(other)):0),x0=c0*100+50-side*26,y=r0*80+25,end=' V'+(r*80+1);
    if(!side)return {from,d:'M'+x+' '+(r0*80+62)+end};
    const m=(x0+x)/2,w=-side*10;
    return {from,d:'M'+x0+' '+y+' H'+x+end,tip:'M'+(m-w)+' '+(y-10)+' L'+(m+w)+' '+y+' L'+(m-w)+' '+(y+10)+' Z'};
  }));
}
function showSkillTree(){
  if(!skillsOpen())return;   // js/utils/skill-guide.js, which leads the first visit too
  treeGuideStart();
  skillShown=null;
  renderSkillTree();
  document.getElementById('skill-tree').classList.add('show');
  renderSkillCard(null);   // sized now that it is on screen
}
function hideSkillTree(){
  document.getElementById('skill-tree').classList.remove('show');
  treeGuideEnd();
  if(document.getElementById('campaign-select').classList.contains('show'))renderCampaignSelect();   // its points
  if(document.getElementById('camp').classList.contains('show'))renderCampPoints();
}
// where a skill stands: 'learned', '' when it can be learned now, or what it still needs
function skillBlock(b,k){
  const have=skillsLearned(),s=b.skills[k],left=skillPointsLeft();
  if(have.includes(s.id))return 'learned';
  const need=skillNeeds(b,k).filter(j=>!have.includes(b.skills[j].id));
  if(need.length)return 'Requires '+needsText(b,need);
  const short=skillCost(b,k)-left;
  return short>0?short+' more point'+(short===1?'':'s')+' needed':'';
}
function pointsText(n){return n+' point'+(n===1?'':'s');}
function skillGrooves(b,have){
  const line=(g,cls)=>'<path class="'+cls+'" d="'+g.d+'"/>',on=g=>have.includes(b.skills[g.from].id),grooves=skillGrooveList(b).sort((x,y)=>on(x)-on(y));
  return '<svg class="skill-grooves" viewBox="0 0 300 480" preserveAspectRatio="none" aria-hidden="true"><defs>'
    +['off','on'].map(x=>'<marker id="skill-tip-'+x+'" viewBox="0 0 10 10" refX="4" refY="5" markerWidth="2.6" markerHeight="2.6" orient="auto"><path class="tip-'+x+'" d="M0 0 L10 5 L0 10 Z"/></marker>').join('')
    +'</defs>'+grooves.map(g=>line(g,'cut')).join('')
    +grooves.map(g=>line(g,'run'+(on(g)?' on':''))).join('')
    +grooves.filter(g=>g.tip).map(g=>'<path class="side-tip tip-'+(on(g)?'on':'off')+'" d="'+g.tip+'"/>').join('')+'</svg>';
}
function renderSkillTree(){
  const left=skillPointsLeft(),have=skillsLearned(),b=SKILL_TREE[skillTab];
  document.getElementById('skill-points').innerHTML='<span>Points<br>left</span><b>'+left+'</b>';
  document.getElementById('skill-tabs').innerHTML=SKILL_TREE.map((t,n)=>{
    const got=t.skills.filter(s=>have.includes(s.id)).length,can=t.skills.some((s,k)=>!skillBlock(t,k));
    return '<button type="button" role="tab" class="skill-tab" aria-selected="'+(n===skillTab)+'" onclick="pickSkillTab('+n+')">'
      +t.name+'<small>'+got+' / '+t.skills.length+(can?' <i title="A skill here can be learned">✦</i>':'')+'</small></button>';
  }).join('');
  const stone=document.getElementById('skill-stone');
  stone.className='tint-'+b.tint;
  stone.innerHTML=skillGrooves(b,have)+b.skills.map((s,k)=>{
    const why=skillBlock(b,k),cls=why==='learned'?' learned':why?' shut':' open';
    return '<button type="button" class="skill-node'+cls+(skillShown===s.id?' shown':'')+'" style="left:'+(s.at[0]*100/3)+'%;top:'+(s.at[1]*100/6)+'%"'
      +' onclick="pickSkill(\''+s.id+'\')" onpointerenter="peekSkill(event,\''+s.id+'\')" onpointerleave="peekSkill(event)"'
      +' aria-label="'+s.name+', '+(why==='learned'?'learned':pointsText(skillCost(b,k)))+'">'
      +'<span class="skill-tile"><span class="skill-art">'+(s.up?'<svg viewBox="0 0 48 48">'+UPGRADE_ART[s.up]+'</svg>':pieceSVG(s.art,'w','forest',44,true))+'</span><i>'+uiLabel(s.icon,'')+'</i>'
      +'<span class="skill-num">'+(why==='learned'?'✓':skillCost(b,k))+'</span></span>'
      +'<span class="skill-name">'+s.name+'</span></button>';
  }).join('');
  renderSkillCard(skillShown);
  document.getElementById('skill-reset').disabled=!have.length;
  treeGuide();
}
function renderSkillCard(id){
  const card=document.getElementById('skill-card');
  card.innerHTML=skillCardHtml(id);
  // as tall as the longest skill's, still locked (js/utils/fit-size.js)
  keepSize(card,'',()=>[skillCardHtml(null),...SKILL_TREE.flatMap(b=>b.skills.map((s,k)=>
    skillCardHtml(s.id,skillNeeds(b,k).length?'Requires '+needsText(b,skillNeeds(b,k)):'9 more points needed'))),...SKILL_TREE.flatMap(b=>b.skills.map(s=>skillCardHtml(s.id,'',true)))],(c,x)=>{c.innerHTML=x;});
}
function skillCardHtml(id,need,all){   // `all`: as if every skill were learned, to measure the box
  const b=SKILL_TREE.find(x=>x.skills.some(s=>s.id===id));
  if(!b)return treeGuideText()||'<p>Every star you win on a stage is a point: '+skillPoints()+' so far. The number on a skill is what it costs. Skills work wherever you have a King: from Chapter 2 on, and on the bonus stage. Double-click a skill to learn it, or to take it back.</p>';
  const k=b.skills.findIndex(s=>s.id===id),s=b.skills[k],why=all?'learned':need||skillBlock(b,k);
  const falls=why==='learned'?skillFalls(b,k,all?b.skills.map(x=>x.id):skillsLearned()):[],others=falls.filter(x=>x!==s).map(x=>x.name);
  return '<b>'+s.name+'</b><p>'+s.text+'</p>'
    +(why==='learned'?(others.length?'<span class="skill-need">Also takes back '+others.join(', ').replace(/, ([^,]*)$/,' and $1')+'</span>':'<span class="skill-state">Learned</span>')
      +'<button type="button" class="skill-btn" onclick="unlearnSkill(\''+s.id+'\')">Take back · +'+pointsText(falls.reduce((n,x)=>n+x.cost,0))+'</button>'
      :(why?'<span class="skill-need">'+why+'</span>':'')
        +'<button type="button" class="skill-btn" onclick="learnSkill(\''+s.id+'\')"'+(why?' disabled':'')+'>Learn · '+pointsText(skillCost(b,k))+'</button>');
}
function pickSkillTab(n){skillTab=n;skillShown=null;renderSkillTree();}
// a second tap on the same skill right after the first learns it, if it can be, or takes a learned one back (the user, 2026-12-29); the tree is drawn
// again between the two, so a dblclick would never reach the button
const SKILL_DOUBLE_MS=400;
function pickSkill(id){
  const now=Date.now(),twice=skillShown===id&&now-skillTapped<SKILL_DOUBLE_MS;
  skillShown=id;skillTapped=twice?0:now;
  if(twice&&(learnSkill(id)||unlearnSkill(id)))return;
  renderSkillTree();
}
// the mouse over a skill describes it, and leaving it goes back to the one picked (a finger only picks)
function peekSkill(e,id){if(e.pointerType==='mouse')renderSkillCard(id||skillShown);}
function learnSkill(id){
  const b=SKILL_TREE.find(x=>x.skills.some(s=>s.id===id));
  if(!b||skillBlock(b,b.skills.findIndex(s=>s.id===id)))return false;
  saveSkills([...skillsLearned(),id]);
  SFX.extract();
  if(treeLed)skillShown=null;   // the guide goes on in the box
  renderSkillTree();
  return true;
}
// a learned skill and the learned ones that can't stand without it, which all go back together
function skillFalls(b,k,have){return b.skills.filter((s,j)=>have.includes(s.id)&&skillPath(b,j).includes(k));}
// takes a learned skill back, for all its points: by the button in the box, or a double-click (the user, 2026-12-29)
function unlearnSkill(id){
  const have=skillsLearned(),b=SKILL_TREE.find(x=>x.skills.some(s=>s.id===id));
  if(!b||!have.includes(id))return false;
  const gone=skillFalls(b,b.skills.findIndex(s=>s.id===id),have).map(s=>s.id);
  saveSkills(have.filter(x=>!gone.includes(x)));
  SFX.select();
  renderSkillTree();
  return true;
}
function resetSkills(){saveSkills([]);renderSkillTree();}
