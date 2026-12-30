// ── THE CAMPAIGN'S CHAPTERS ──────────────────────────────────────────────────
// Four chapters, each adding one thing to the last (the user's plan, 2026-12-28): small fights with the pieces
// given; a King who makes pawns; mines and springs to hold against waves; and the enemy King. All
// four are whole since 2026-12-28 (`more:true` on a chapter says further stages are on the way).
// `levels` and `bonus` are places in CAMPAIGN_LEVELS (js/campaign.js). A level's place there never changes, since
// the stars are kept by it, in the browser and on the account: a new level goes at the end of that list, and this
// one says where it is played. Within a chapter they are mixed (the user, 2026-12-29: "so that the player does not feel
// the same contents is being repeated in a row"): no more than two of a kind together, and what a stage teaches before
// the stage that needs it. `special` is the special star's limit (js/utils/special-star.js). A bonus opens when its chapter is won and nothing waits for it.
const CAMPAIGN_CHAPTERS=[
  {name:'Small Fights',art:'pawn',theme:'forest',desc:'No King, no Gold: win with the pieces you have.',levels:[0,1,2,3,33,8,4,9,10],bonus:6,special:0},
  {name:'The King Returns',art:'king',theme:'desert',desc:'The King makes pawns again. Spend his Gold well.',levels:[12,5,13,32,14,27,15],special:'hard'},
  {name:'Hold the Land',art:'guardian',theme:'jungle',desc:'Hold mines and springs against wave after wave. Bring strong skills.',levels:[16,17,34,18,25,19,20],special:'hard'},
  {name:'Take His Crown',art:'queen',theme:'ocean',desc:'He has a King too: bring him down.',levels:[21,30,22,26,23,29,28,31,24],special:'hard'},
];
// the levels in the order they are played, bonuses left out
const CAMPAIGN_PATH=CAMPAIGN_CHAPTERS.flatMap(ch=>ch.levels);

function chapterOf(i){return CAMPAIGN_CHAPTERS.findIndex(ch=>ch.levels.includes(i)||ch.bonus===i);}
// '1-6', or 'Bonus'
function levelLabel(i){
  const c=chapterOf(i),ch=CAMPAIGN_CHAPTERS[c];
  return !ch||ch.bonus===i?'Bonus':(c+1)+'-'+(ch.levels.indexOf(i)+1);
}
// the first level is open; each opens the next; a level once won stays open, whatever order it was won in
function levelUnlocked(i,progress){
  if(progress[i])return true;
  const ch=CAMPAIGN_CHAPTERS[chapterOf(i)];
  if(ch&&ch.bonus===i)return ch.levels.every(j=>progress[j]);
  const at=CAMPAIGN_PATH.indexOf(i);
  return at===0||(at>0&&!!progress[CAMPAIGN_PATH[at-1]]);
}
// the level after this one, or -1 (a bonus leads nowhere)
function levelAfter(i){
  const at=CAMPAIGN_PATH.indexOf(i);
  return at<0||at===CAMPAIGN_PATH.length-1?-1:CAMPAIGN_PATH[at+1];
}
// the level the title screen's gold Continue button names (renderIntroMenu in js/ui.js) and the campaign page
// marks as next: the first one that is unlocked and not yet won, or -1 once every level but the bonuses is
function campaignNextLevel(){
  const progress=loadCampaignProgress();
  const next=CAMPAIGN_PATH.find(i=>!progress[i]&&levelUnlocked(i,progress));
  return next===undefined?-1:next;
}

// ── THE CAMPAIGN PAGE ────────────────────────────────────────────────────────
// Where the Campaign button leads (the user, 2026-12-28): how far you are, the skill tree, and the stages, laid out
// like Diablo 2's waypoint window: a tab for each chapter across the top, and under them the chapter's stages, each
// with a stone that glows once the stage is open. It starts on the chapter you are in.
let chapterOpen=-1;
function openCampaign(){chapterOpen=-1;showCampaignSelect();}
function showCampaignSelect(){
  if(chapterOpen<0)chapterOpen=Math.max(0,chapterOf(campaignNextLevel()));
  renderCampaignSelect();
  document.getElementById('campaign-select').classList.add('show');
  fitChapterAbout();
  showNextStage();
}
function hideCampaignSelect(){
  const overlay=document.getElementById('campaign-select');
  if(overlay)overlay.classList.remove('show');
  chapterOpen=-1;
}
function pickChapter(c){chapterOpen=c;renderCampaignSelect();document.getElementById('campaign-level-list').scrollTop=0;showNextStage();}
// a long chapter on a small screen: the stage to play next is in sight
function showNextStage(){
  const el=document.querySelector('#campaign-level-list .next');
  if(el)el.scrollIntoView({block:'nearest'});
}
function chapterStages(ch){return ch.bonus===undefined?ch.levels:[...ch.levels,ch.bonus];}
function campaignStages(){return CAMPAIGN_CHAPTERS.flatMap(chapterStages);}
function chapterAbout(c,open){
  return landBanner(CAMPAIGN_CHAPTERS[c].theme)+'<b>Chapter '+(c+1)+': '+CAMPAIGN_CHAPTERS[c].name+'</b>'
    +(open||!c?'<span>'+CAMPAIGN_CHAPTERS[c].desc+'</span>':'<span class="skill-need">Win every stage of '+CAMPAIGN_CHAPTERS[c-1].name+' to open this chapter.</span>');
}
// the same height on every chapter's tab (js/utils/fit-size.js); the page is on screen only after it is drawn
function fitChapterAbout(){
  keepSize(document.getElementById('chapter-about'),'',()=>CAMPAIGN_CHAPTERS.flatMap((ch,c)=>[chapterAbout(c,true),chapterAbout(c,false)]),(b,x)=>{b.innerHTML=x;});
}
function renderCampaignSelect(){
  const progress=loadCampaignProgress(),next=campaignNextLevel(),stages=campaignStages();
  const won=stages.filter(i=>progress[i]).length,stars=skillPoints(),pts=skillPointsLeft(),special=specialStars();
  const withSpecial=stages.filter(i=>specialLimit(i)>=0);
  const starsOf=n=>[1,2,3].map(k=>'<i'+(n>=k?' class="on"':'')+'>★</i>').join('');
  document.getElementById('campaign-progress').innerHTML='<span><b>★ '+stars+'</b> / '+3*stages.length+' stars</span><span class="special"><b>★ '+withSpecial.filter(i=>special[i]).length+'</b> / '+withSpecial.length+' special</span><span><b>'+won+'</b> / '+stages.length+' stages won</span>'
    +'<span class="campaign-bar"><span style="width:'+Math.round(100*won/stages.length)+'%"></span></span>';
  const sk=document.getElementById('campaign-skills');
  sk.disabled=!skillsOpen();   // js/utils/skill-guide.js
  sk.classList.toggle('has-points',!sk.disabled&&SKILL_TREE.some(b=>b.skills.some((s,k)=>!skillBlock(b,k))));
  sk.innerHTML='Skill Tree <small>'+(sk.disabled?'Opens after '+levelLabel(TREE_OPENS):pointsText(pts)+' to spend')+'</small>';
  document.getElementById('campaign-tabs').innerHTML=CAMPAIGN_CHAPTERS.map((ch,c)=>{
    const all=chapterStages(ch),open=all.some(i=>levelUnlocked(i,progress)),got=all.reduce((n,i)=>n+(progress[i]||0),0);
    return '<button type="button" role="tab" class="chapter-tab land-'+ch.theme+(open?'':' shut')+'" aria-selected="'+(chapterOpen===c)+'" onclick="pickChapter('+c+')" aria-label="Chapter '+(c+1)+', '+ch.name+(open?'':', locked')+'">'
      +landScene(ch.theme)+'<span class="chapter-art">'+pieceSVG(ch.art,'w',ch.theme,40,true)+'</span><b>'+['I','II','III','IV','V','VI'][c]+'</b><small>'+(open?'★ '+got+'/'+3*all.length:'Locked')+'</small></button>';
  }).join('');
  const ch=CAMPAIGN_CHAPTERS[chapterOpen];
  setLand(document.getElementById('campaign-select-box'),ch.theme);   // js/utils/chapter-land.js
  const open=chapterStages(ch).some(i=>levelUnlocked(i,progress));
  document.getElementById('chapter-about').innerHTML=chapterAbout(chapterOpen,open);
  fitChapterAbout();
  const list=document.getElementById('campaign-level-list');
  list.innerHTML='';
  chapterStages(ch).forEach(i=>{
    const lv=CAMPAIGN_LEVELS[i],on=levelUnlocked(i,progress),bonus=ch.bonus===i,b=document.createElement('button');
    b.type='button';b.className='stage-row'+(on?'':' shut')+(progress[i]?' won':'')+(i===next?' next':'')+(lv.finale||CHAPTER_ENDS[i]?' last':'');
    b.innerHTML='<span class="stage-stone">'+(bonus?'✦':lv.finale&&lv.finale.hp?'♛':ch.levels.indexOf(i)+1)+'</span>'
      +'<span class="stage-info"><b>'+lv.name+(i===next?' <em>Next</em>':'')+'</b>'
      +'<small>'+(on?(bonus?'Bonus · ':'')+lv.cols+'x'+lv.rows+' · '+levelGoal(lv):bonus?'Bonus: opens when the chapter is won':'Locked')+'</small></span>'
      +(on?'<span class="stage-stars" aria-label="'+(progress[i]||0)+' of 3 stars'+(specialLimit(i)<0?'':special[i]?', special star won':', special star not won')+'">'+starsOf(progress[i]||0)
        +(specialLimit(i)<0?'':'<i class="special'+(special[i]?' on':'')+'" title="'+specialText(i)+'">★</i>')+'</span>':'');
    if(on)b.onclick=()=>showBriefing(i);else b.disabled=true;
    list.appendChild(b);
  });
  if(ch.more){const p=document.createElement('p');p.className='chapter-more';p.textContent='More stages are on the way.';list.appendChild(p);}
}

// The stage's objective, above the resources in the left panel (the user, 2026-12-28), in the briefing's own
// words. A lesson of the tutorial borrows campaignLevel, and has its own card for what to do. Called by
// renderResources; the words are the stage's, not the turn's, so the box keeps its size.
function renderStageGoal(){
  renderBossBox();   // a monster's Health and what it is doing (js/utils/boss-art.js)
  const box=document.getElementById('stage-goal');if(!box)return;
  const lv=isTutorialActive()?null:campaignLevel;
  box.hidden=!lv;
  if(!lv)return;
  // which stage this is, all game long (the user, 2026-12-29): '1-3 · Horse and Mitre', and how hard it is played
  const name=document.getElementById('stage-name'),text=document.getElementById('stage-goal-text');
  name.innerHTML='<b>'+levelLabel(lv.id)+'</b> '+lv.name+' <small>'+(lv.easy?'Normal':lv.hard?'Brutal':'Hard')+'</small>';
  text.innerHTML=countedGoal(lv)+(levelTurnLimit(lv)&&!(lv.waves&&lv.surviveTurns)?' <small>within '+levelTurnLimit(lv)+' turns</small>':'');
  name.style.fontSize=text.style.fontSize=Math.max(10,Math.min(17,Math.floor((window.lastPf||10)*1.05)))+'px';
}
