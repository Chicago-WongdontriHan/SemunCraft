// ── HARD ─────────────────────────────────────────────────────────────────────
// A third way to play a stage, beside Easy and Normal (js/utils/easy.js), once every stage of its chapter is won (the
// user, 2026-12-29: "beatable by using the skills appropriately, almost impossible without any skills"). Chapter 3 has
// it so far; `special:'hard'` on a chapter (js/utils/chapters.js) gives the blue star for winning on Hard, with any
// skills. Hard changes what comes and when, not the rules or the enemy AI: waves from the first turn, and stronger
// ones. On a stage that is held more enemies are not enough, since only the last turn counts and a careful player hides
// until then: there `defeat` asks for that many of them beaten too.
// They go for whoever stands on the goal, as on Easy and Normal (js/utils/press-goal.js).
// After any change here, simulate: a player who plays each move on for some turns should almost never win without
// skills, and mostly win with the Army or the Hero tree (36 points). Nor may a piece parked on the goal win it with 36.
const holdGoal=(what,turns,n)=>({defeat:n,goal:'Hold '+what+' for '+turns+' turns, and beat '+n+' enemies'});
const HARD={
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
};

function hardPicked(){try{return localStorage.getItem(EASY_STORE)==='2';}catch(e){return false;}}
// open once its whole chapter is won, on Easy or Normal; a bonus stage is not asked for
function hardOpen(i){
  const progress=loadCampaignProgress(),ch=CAMPAIGN_CHAPTERS[chapterOf(i)];
  return !!HARD[i]&&!!ch&&ch.levels.every(j=>progress[j]);
}
// how this stage is played now: 'hard', true for Easy or false for Normal, which a stage without Hard falls back to
function stagePick(i){return hardPicked()&&hardOpen(i)?'hard':easyPicked();}
// the objective in the panel beside the board, counting: 'Hold the mine for 12 turns, beaten 2 of 3'. On a phone it is one
// line, cut where it ends, so the count takes the place of the words it stands for.
function countedGoal(lv){
  if(lv.swarm)return 'Beat the swarm: '+Math.min(campaignBeaten(),lv.defeat)+' of '+lv.defeat;   // js/utils/swarm.js
  return lv.hard&&lv.defeat?levelGoal(lv).replace(/, and beat .*/,', beaten '+Math.min(campaignBeaten(),lv.defeat)+' of '+lv.defeat):levelGoal(lv);
}
