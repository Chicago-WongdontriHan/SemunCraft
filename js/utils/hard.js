// ── HARD ─────────────────────────────────────────────────────────────────────
// A third way to play a stage, beside Easy and Normal (js/utils/easy.js), once every stage of its chapter is won (the
// user, 2026-12-29: "beatable by using the skills appropriately, almost impossible without any skills"). Chapters 2
// to 4 have it, but for the stages where skills do nothing: those without a King, as all of Chapter 1, the Mummy and the
// Kraken, unless Pip stands alone (`swarm`); `special:'hard'` on a chapter
// (js/utils/chapters.js) gives the blue star for winning on Hard, with any skills. Hard changes what comes, when, and
// what you have against it, not the rules or the enemy AI.
// On a stage that is held more enemies are not enough, since only the last turn counts and a careful player hides until
// then: there `defeat` asks for that many of them beaten too.
// They go for whoever stands on the goal, as on Easy and Normal (js/utils/press-goal.js).
// After any change here, simulate: a player who plays each move on for some turns should almost never win without
// skills, and mostly win with the Army or the Hero tree (36 points). Nor may a piece parked on the goal win it with 36.
const holdGoal=(what,turns,n)=>({defeat:n,goal:'Be on '+what.replace('or the ','or ')+' when turn '+turns+' ends, and beat '+n+' enemies'});
const foe=(type,r,c,more)=>Object.assign({type,r,c},more),helmFoe=(r,c)=>foe('pawn',r,c,{fortified:true});
const HARD={
  // Chapter 2: more and stronger enemies, less Gold and fewer turns. A Siege Tower never walks, so one behind the others
  // keeps a strong King from winning by waiting for them. `skillFoes` (more enemies for some skills) are not needed here.
  12:()=>({skillFoes:{},turnLimit:17,hardNote:'a queen, two rooks, two knights and a Siege Tower, and 7 turns fewer',
    black:[foe('siege',0,0),foe('rook',0,1),foe('queen',0,2),foe('rook',0,3),foe('knight',0,4),foe('knight',1,2)]}),
  5:()=>({...holdGoal('the Mint floor',10,4),hardNote:'two knights more, and you have to beat 4 of them, by turn 14 at the latest',
    black:CAMPAIGN_LEVELS[5].black.concat(foe('knight',0,1),foe('knight',0,3))}),
  13:()=>({spawnLimit:2,turnLimit:28,hardNote:'1 less Gold and 12 turns fewer, against a queen, two rooks and a Siege Tower too',
    desc:'Two Gold and no more. Two pawns merge into a Knight, and a third makes it a Bishop.',
    black:[foe('bishop',0,1),foe('queen',0,2),foe('rook',0,3),foe('rook',0,4),foe('siege',0,5),foe('knight',1,1),foe('knight',1,4)],
    story:Object.assign({},CAMPAIGN_LEVELS[13].story,{
      before:[['wren','That is all of it, sire. Two coins, and seven of them.'],['king','Then no coin is spent alone, and everything we have learned comes along.']],
      win:[['king','Seven of theirs, for two coins. That is what Gold is for.']],
      lose:[['mirror','Two coins. I would not cross the yard for two coins.']]})}),
  14:()=>({spawnLimit:3,turnLimit:28,hardNote:'1 less Gold and 17 turns fewer, against three rooks and a queen between the towers',
    black:[foe('siege',0,6),foe('knight',1,5),foe('rook',1,6),foe('rook',2,5),foe('queen',2,6),foe('knight',3,5),foe('rook',3,6),foe('siege',4,6)],
    story:Object.assign({},CAMPAIGN_LEVELS[14].story,{
      before:[['king','Two forts, a Siege Tower in each, and his queen on the road between. We have one rook.'],['pip','And three Gold, sire. A helmet and a pawn make another rook. Two rooks make a tower of our own.']]})}),
  15:()=>({skillFoes:{},spawnLimit:7,turnLimit:42,hardNote:'2 less Gold and 8 turns fewer, against three queens, three rooks, two knights and a Siege Tower with the helmets',
    desc:'Everyone he has is at the gate. Hold near your King, then strike back.',
    black:[foe('queen',0,0),foe('rook',0,1),foe('queen',0,2),foe('siege',0,3),foe('queen',0,4),foe('rook',0,5),foe('rook',0,6),
      foe('knight',1,1),helmFoe(1,2),helmFoe(1,3),helmFoe(1,4),foe('knight',1,5)],
    story:Object.assign({},CAMPAIGN_LEVELS[15].story,{
      before:[['mirror','The toll is one crown, Semun. Pay my queens, and go home.'],['king','I have seven Gold, and I am spending it on people. Stand with me, Pip.']]})}),
  // Chapter 3: waves from the first turn
  16:()=>({...holdGoal('the mine',12,3),hardNote:'they come from the first turn, with a queen at the end, and you have to beat 3 of them',
    waves:[{turn:1,units:[['knight',0,2],['knight',2,6]]},{turn:3,units:[['rook',0,3],['pawn',0,2,true]]},{turn:5,units:[['rook',3,0],['rook',3,6]]},{turn:7,units:[['queen',0,3],['rook',3,0],['rook',3,6]]}]}),
  17:()=>({...holdGoal('the spring',15,4),hardNote:'they come from the first turn, two queens among them, and you have to beat 4',
    waves:[{turn:1,units:[['knight',0,2],['knight',0,4],['rook',4,0]]},{turn:3,units:[['rook',0,3],['bishop',4,6],['rook',1,0]]},{turn:6,units:[['rook',3,0],['rook',4,6]]},{turn:9,units:[['queen',0,3],['rook',4,6]]},{turn:11,units:[['queen',1,0],['rook',3,0],['rook',3,6]]}]}),
  18:()=>({...holdGoal('the mine or the spring',18,8),hardNote:'both roads are attacked from the first turn, queens come last, and you have to beat 8',
    waves:[{turn:1,units:[['knight',3,0],['knight',4,0],['knight',2,6]]},{turn:4,units:[['rook',3,6],['rook',4,6]]},{turn:7,units:[['rook',3,0],['rook',4,0]]},{turn:10,units:[['queen',2,6],['rook',2,0]]},{turn:14,units:[['queen',4,0],['queen',3,6],['rook',3,0]]}]}),
  19:()=>({...holdGoal('the mine',18,7),hardNote:'knights, rooks and queens march with the helmets, and you have to beat 7',
    waves:[{turn:1,units:[['pawn',0,0,true],['pawn',0,3,true],['pawn',0,1,true],['knight',1,3]]},{turn:4,units:[['rook',0,2],['rook',0,4],['pawn',0,3,true]]},{turn:8,units:[['queen',0,3],['rook',1,6],['pawn',0,4,true]]},{turn:13,units:[['queen',0,2],['queen',0,4],['rook',0,3],['pawn',1,3,true]]}],
    story:Object.assign({},CAMPAIGN_LEVELS[19].story,{win:[['pip','They brought their queens for one mine, sire. We should charge them rent.']]})}),
  25:()=>({gold:2,hardNote:'1 less Gold; Magpie has a helm, a shield and 10 Health, and strikes all round, with two queens and another knight to guard him',
    desc:'He spent the Gold on armor and friends. Beat him, and his guards don\'t matter.',
    black:[{type:'pawn',r:0,c:3,hero:{hp:10,shield:true,sword:true,captain:true}},{type:'queen',r:0,c:1},{type:'rook',r:0,c:2},{type:'queen',r:0,c:4},{type:'knight',r:1,c:2},{type:'knight',r:1,c:4},{type:'pawn',r:1,c:3,fortified:true}]}),
  20:()=>({...holdGoal('the mine or the spring',25,9),hardNote:'they come from the first turn, with a queen in each of the last three waves, and you have to beat 9',
    waves:[{turn:1,units:[['knight',0,2],['knight',0,4],['knight',3,0]]},{turn:4,units:[['rook',4,0],['rook',4,6],['knight',2,1]]},{turn:7,units:[['bishop',0,3],['rook',2,6]]},{turn:11,units:[['queen',4,0]]},{turn:15,units:[['queen',0,3],['knight',3,0],['rook',4,6]]},{turn:20,units:[['knight',0,3],['queen',4,0],['rook',4,6]]}]}),
  // Chapter 4: his army is bigger and richer, yours has less Gold and fewer turns
  21:()=>({gold:6,enemyGold:8,turnLimit:30,obstacles:[[2,3]],hardNote:'3 less Gold and half the turns; he has 6 more Gold, two queens, a rook and helmets, and a rock in front of his King',
    black:[foe('king',0,3,{plus:2}),foe('queen',0,1),foe('rook',0,2),foe('queen',0,4),helmFoe(1,2),foe('knight',1,3),helmFoe(1,4)]}),
  32:()=>({hardNote:'a rook walks where a knight did, another rook guards the Gold, and you have 11 turns fewer. Only his own skills help Pip here',turnLimit:24,
    black:CAMPAIGN_LEVELS[32].black.map((p,k)=>k===0?Object.assign({},p,{type:'rook'}):p).concat(foe('rook',1,1))}),
  34:()=>({hardNote:'Pip starts with 1 less Health, and more of them come, with a queen at the end. Only his own skills help him here',
    white:[foe('pawn',3,3,{hero:Object.assign({},CAMPAIGN_LEVELS[34].white[0].hero,{hp:7})})],
    waves:CAMPAIGN_LEVELS[34].waves.map((w,k)=>k<3?w:{turn:w.turn,units:[[k===4?'queen':'rook',0,1],...w.units]})}),
  30:()=>({skillFoes:{},hardNote:'the first boats land after your first turn, and there are more rooks and queens in them',
    waves:[{turn:1,units:[['knight',2,2],['rook',2,4]]},{turn:3,units:[['rook',2,3],['knight',3,1]]},{turn:6,units:[['siege',2,3],['queen',3,5]]},{turn:8,units:[['rook',5,1],['rook',2,4],['knight',2,2]]},{turn:11,units:[['queen',2,2],['queen',4,5]]},{turn:14,units:[['siege',2,3],['rook',6,5],['queen',2,1]]},{turn:17,units:[['queen',2,4],['queen',4,1],['rook',6,5]]}]}),
  22:()=>({enemyGold:9,par:30,turnLimit:36,hardNote:'34 turns fewer; he has 7 more Gold, two Siege Towers, a queen, another rook and helmets',
    desc:'The only gap in the wall is the middle, and his towers are built already.',
    black:[foe('king',0,3),foe('queen',0,1),foe('siege',0,2),foe('siege',0,4),foe('rook',0,5),helmFoe(1,2),foe('rook',1,3),helmFoe(1,4)],
    story:Object.assign({},CAMPAIGN_LEVELS[22].story,{
      before:[['king','He has built his towers behind that wall already. Two of them.'],['wren','Then go early, sire, before he builds two more.']]})}),
  26:()=>({skillFoes:{},gold:7,enemyGold:9,par:22,turnLimit:28,hardNote:'1 less Gold and 32 turns fewer; Magpie has 10 Health and 6 more Gold, and three queens and three rooks to guard him',
    black:[foe('pawn',0,3,{hero:{hp:10,shield:true,sword:true,captain:true}}),foe('queen',0,1),foe('queen',0,2),foe('rook',0,4),foe('queen',0,5),foe('rook',0,6),foe('rook',1,1),foe('knight',1,2),helmFoe(1,3),foe('bishop',1,4)]}),
  23:()=>({gold:5,enemyGold:3,turnLimit:42,hardNote:'5 less Gold, one bishop fewer and 33 turns fewer; he has 2 more Gold, two queens, two rooks and five helmets, and his King has 3 more Health',
    white:CAMPAIGN_LEVELS[23].white.filter(p=>!(p.type==='bishop'&&p.r===7)),
    black:[foe('king',0,4,{plus:3}),foe('rook',0,1),foe('queen',0,2),foe('knight',0,3),foe('rook',0,5),foe('queen',0,6),helmFoe(1,2),helmFoe(1,3),helmFoe(1,4),helmFoe(1,5),helmFoe(1,6)],
    story:Object.assign({},CAMPAIGN_LEVELS[23].story,{
      before:[['mirror','You are slow, and the tide is not. Neither am I.'],['king','Let him come. Wren, you have a beach full of helmets.']]})}),
  28:()=>({spawnLimit:6,turnLimit:28,goal:'Defeat every one of them',hardNote:'2 less Gold and 27 turns fewer; the three have another Mage, a queen, two rooks and a Siege Tower with them',
    desc:'His three best, and their friends. Your Gold does not grow: spend it, and your 3 Elixir, well.',
    black:CAMPAIGN_LEVELS[28].black.concat(foe('siege',0,3),foe('rook',1,1),foe('rook',1,2),foe('queen',1,4),foe('mage',1,5)),
    story:Object.assign({},CAMPAIGN_LEVELS[28].story,{
      before:[['mirror','My three best, and everyone who wanted to watch. Do knock.'],['wren','We know how each of them is made, sire. We have Elixir enough to answer.']]})}),
  // the swarm of Normal, with a queen first in each of its last two waves
  31:()=>({challenge:{type:'heroHealth',n:3},hardNote:'Pip starts with 3 less Health, and a queen comes with each of the last two waves. Only his own skills help him here',
    white:[foe('pawn',3,3,{hero:Object.assign({},CAMPAIGN_LEVELS[31].white[0].hero,{hp:7})})],
    waves:CAMPAIGN_LEVELS[31].waves.map((w,k,all)=>k<all.length-2?w:{turn:w.turn,units:[['queen',0,3],...w.units.slice(1)]})}),
  24:()=>({turnLimit:80,par:50,finale:Object.assign({},CAMPAIGN_LEVELS[24].finale,{hp:55,rain:2}),
    white:CAMPAIGN_LEVELS[24].white.map(({plus,...p})=>p.type==='king'?Object.assign(p,{plus:5}):p),
    hardNote:'your pieces lose their extra Health, his Glass Rain falls in two places, he has 10 more Health once his mirror breaks, and you have 30 turns fewer'}),
};

function hardPicked(){try{return localStorage.getItem(EASY_STORE)==='2';}catch(e){return false;}}
// open once its whole chapter is won, on Easy or Normal; a bonus stage is not asked for
function hardOpen(i){
  const progress=loadCampaignProgress(),ch=CAMPAIGN_CHAPTERS[chapterOf(i)];
  return !!HARD[i]&&!!ch&&ch.levels.every(j=>progress[j]);
}
// how this stage is played now: 'hard', true for Easy or false for Normal, which a stage without Hard falls back to
function stagePick(i){return hardPicked()&&hardOpen(i)?'hard':easyPicked();}
// the objective in the panel beside the board, counting: 'Be on the mine when turn 12 ends, beaten 2 of 3'. On a phone it is one
// line, cut where it ends, so the count takes the place of the words it stands for.
function countedGoal(lv){
  if(lv.loot)return SemunGuards.holder(pieces)>=0?'Get out with the Gold':'Take the Gold';   // js/utils/guards.js
  if(lv.swarm&&lv.winType==='defeat')return 'Beat the swarm: '+Math.min(campaignBeaten(),lv.defeat)+' of '+lv.defeat;   // js/utils/swarm.js
  return lv.hard&&lv.defeat?levelGoal(lv).replace(/, and beat .*/,', beaten '+Math.min(campaignBeaten(),lv.defeat)+' of '+lv.defeat):levelGoal(lv);
}
