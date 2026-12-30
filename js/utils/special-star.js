// ── THE SPECIAL STAR ─────────────────────────────────────────────────────────
// A fourth star on a campaign stage, blue: won on Brutal, with any skills (js/utils/hard.js; the user, 2026-12-29), where
// `special` on its chapter (js/utils/chapters.js) is 'hard', in Chapters 2 to 4. Where it is a number, as for Chapter
// 1's bonus, the stage is won with no more points of skills than that (the user, 2026-12-28). It was a number in every
// chapter at first, and the stars won that way stay. Stages without a King of yours have none, as skills do nothing there, but
// for the one where Pip stands alone.
// It is an honour, not a skill point. What counts is the skills the stage was started with.
const SPECIAL_STORE='semuncraft_campaign_special';   // {place in CAMPAIGN_LEVELS: true}
let campaignSkillSpent=0;                            // the points in skills as this stage was started (startCampaignLevel)

// the most points of skills it may be won with (Infinity where it asks for Brutal instead), or -1 for a stage that has no special star
function specialLimit(i){
  const ch=CAMPAIGN_CHAPTERS[chapterOf(i)],lv=CAMPAIGN_LEVELS[i];
  return ch&&ch.special!==undefined&&(pipAlone(lv)||(lv.white||[]).some(p=>p.type==='king'))?(ch.special==='hard'?Infinity:ch.special):-1;
}
function specialStars(){
  try{return JSON.parse(localStorage.getItem(SPECIAL_STORE)||'{}')||{};}catch(e){return {};}
}
function writeSpecialStars(places){
  try{localStorage.setItem(SPECIAL_STORE,JSON.stringify(Object.fromEntries(places.map(i=>[i,true]))));}catch(e){}
}
// this stage was just won: keep its special star if it was earned (before saveCampaignProgress, which sends it on)
function earnSpecialStar(i){
  const n=specialLimit(i);
  if(n<0||n===Infinity&&!campaignLevel.hard||campaignSkillSpent>n||campaignAssist())return false;   // nor with Undo or a costly Map Cheat
  writeSpecialStars([...Object.keys(specialStars()),i]);
  return true;
}
function specialText(i){
  const n=specialLimit(i);
  return n===Infinity?'Special star: win on Brutal':n?'Special star: win with '+n+' points of skills or fewer':'Special star: win with no skills learned';
}
// its line on the briefing, with what you have learned when that is too much
function specialBriefing(i){
  if(specialLimit(i)<0)return '';
  const spent=skillsSpent(skillsLearned());
  return '<div class="briefing-star special">'+(specialStars()[i]?'★':'☆')+' '+specialText(i)
    +(spent>specialLimit(i)?' <span class="story-dim">(yours: '+spent+')</span>':'')+'</div>';
}
// and on the card of a stage just won
function specialResult(i,met){
  return specialLimit(i)<0?'':'<div class="'+(met?'go-star-on special':'go-star-off')+'">'+(met?'★':'☆')+' '+specialText(i)+'</div>';
}

// On the account they travel among the tutorial's lessons, as `special-12`: the server keeps every lesson it is
// sent and forgets them on a reset, which is just what these need (js/utils/progress.js)
function specialIds(){return Object.keys(specialStars()).map(i=>'special-'+i);}
function specialPlaces(ids){return ids.filter(id=>/^special-\d+$/.test(id)).map(id=>+id.slice(8));}
