// ── THE CAMPAIGN'S CHAPTERS ──────────────────────────────────────────────────
// Four chapters, each adding one thing to the last (the user's plan, 2026-12-28): small fights with the pieces
// given; a King who makes pawns; mines and springs to hold against waves; and the enemy King, with upgrades. All
// four are whole since 2026-12-28 (`more:true` on a chapter says further stages are on the way).
// `levels` and `bonus` are places in CAMPAIGN_LEVELS (js/campaign.js). A level's place there never changes, since
// the stars are kept by it, in the browser and on the account: a new level goes at the end of that list, and this
// one says where it is played. A bonus opens when its chapter is won and nothing waits for it.
const CAMPAIGN_CHAPTERS=[
  {name:'Small Fights',art:'pawn',theme:'forest',desc:'No King, no Gold: win with the pieces you have.',levels:[0,1,2,3,4,8,9,10],bonus:6},
  {name:'The King Returns',art:'king',theme:'desert',desc:'The King makes pawns again. Spend his Gold well.',levels:[12,5,13,14,15]},
  {name:'Hold the Land',art:'guardian',theme:'jungle',desc:'Hold mines and springs against wave after wave.',levels:[16,17,18,19,20]},
  {name:'Take His Crown',art:'queen',theme:'ocean',desc:'Upgrades, and a King of his own to bring down.',levels:[21,22,23,24]},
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
// the level the title screen's gold Continue button opens (renderIntroMenu in js/ui.js): the first one that is
// unlocked and not yet won, or -1 once every level but the bonuses is
function campaignNextLevel(){
  const progress=loadCampaignProgress();
  const next=CAMPAIGN_PATH.find(i=>!progress[i]&&levelUnlocked(i,progress));
  return next===undefined?-1:next;
}

// ── THE CAMPAIGN MENU ────────────────────────────────────────────────────────
// The four chapters, one of them open with its levels under it: at first the one you are in
let chapterOpen=-1;
function showCampaignSelect(){
  const next=campaignNextLevel();
  if(chapterOpen<0)chapterOpen=Math.max(0,chapterOf(next));
  renderCampaignSelect();
  document.getElementById('campaign-select').classList.add('show');
}
function hideCampaignSelect(){
  const overlay=document.getElementById('campaign-select');
  if(overlay)overlay.classList.remove('show');
  chapterOpen=-1;
}
function toggleChapter(c){
  chapterOpen=chapterOpen===c?-2:c;   // -2: all closed, by choice
  renderCampaignSelect();
}
function renderCampaignSelect(){
  const progress=loadCampaignProgress(),list=document.getElementById('campaign-level-list');
  list.innerHTML='';
  const starsOf=n=>[1,2,3].map(k=>n>=k?'★':'☆').join('');
  const button=(cls,html,act)=>{
    const b=document.createElement('button');b.type='button';b.className=cls;b.innerHTML=html;
    if(act)b.onclick=act;else b.disabled=true;
    list.appendChild(b);
    return b;
  };
  const pts=skillPointsLeft();
  button('chapter-btn skill-open'+(pts>=2?' has-points':''),'<span class="chapter-art">'+pieceSVG('mage','w','forest',40,true)+'</span>'
    +'<span class="clb-info"><span class="clb-name">Skill Tree</span><span class="clb-size">Every star is a point. Spend them on lasting bonuses.</span></span>'
    +'<span class="chapter-side">★ '+pts+' to spend</span>',showSkillTree);
  CAMPAIGN_CHAPTERS.forEach((ch,c)=>{
    const all=ch.bonus===undefined?ch.levels:[...ch.levels,ch.bonus];
    const open=all.some(i=>levelUnlocked(i,progress)),got=all.reduce((n,i)=>n+(progress[i]||0),0);
    const side=!all.length?'Coming soon':'★ '+got+' / '+3*all.length;
    const b=button('chapter-btn'+(open?'':' locked')+(chapterOpen===c&&open?' open':''),
      '<span class="chapter-art">'+pieceSVG(ch.art,'w',ch.theme,40,true)+'</span>'
      +'<span class="clb-info"><span class="chapter-num">Chapter '+(c+1)+'</span><span class="clb-name">'+ch.name+'</span>'
      +'<span class="clb-size">'+ch.desc+'</span></span><span class="chapter-side">'+side+'</span>',open?()=>toggleChapter(c):null);
    if(!open)return;
    b.setAttribute('aria-expanded',chapterOpen===c);
    if(chapterOpen!==c)return;
    all.forEach(i=>{
      const lv=CAMPAIGN_LEVELS[i],on=levelUnlocked(i,progress),bonus=ch.bonus===i;
      button('campaign-level-btn'+(on?'':' locked')+(bonus?' bonus':''),
        '<span class="clb-num">'+(bonus?'✦':ch.levels.indexOf(i)+1)+'</span>'
        +'<span class="clb-info"><span class="clb-name">'+(bonus?'Bonus: ':'')+lv.name+'</span>'
        +'<span class="clb-size">'+(bonus&&!on?'Opens when the chapter is won':lv.cols+'x'+lv.rows+' · '+levelGoal(lv))+'</span></span>'
        +'<span class="clb-stars">'+starsOf(progress[i]||0)+'</span>',on?()=>showBriefing(i):null);
    });
    if(ch.more){const p=document.createElement('p');p.className='chapter-more';p.textContent='More stages are on the way.';list.appendChild(p);}
  });
}
