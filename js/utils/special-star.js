// ── THE SPECIAL STAR ─────────────────────────────────────────────────────────
// A fourth star on a campaign stage, blue: win it with no skills learned, or with no more points of them than the
// stage allows (the user, 2026-12-28). `special` on a chapter (js/utils/chapters.js) is that many points: none for
// Chapter 2 and the bonus, 12 for Chapter 4 (a whole line). Chapter 3's is 'hard': won on
// Hard with any skills (js/utils/hard.js; the user, 2026-12-29). Those won there before, with 10 points or fewer, stay.
// Simulated without any skills, a player who looks ahead won every stage at least 78 times in 100 and a plainer one
// 43, so none of these asks for the impossible. Stages without a King of yours have none: skills do nothing there.
// It is an honour, not a skill point. What counts is the skills the stage was started with.
const SPECIAL_STORE='semuncraft_campaign_special';   // {place in CAMPAIGN_LEVELS: true}
let campaignSkillSpent=0;                            // the points in skills as this stage was started (startCampaignLevel)

// the most points of skills it may be won with (Infinity where it asks for Hard instead), or -1 for a stage that has no special star
function specialLimit(i){
  const ch=CAMPAIGN_CHAPTERS[chapterOf(i)],lv=CAMPAIGN_LEVELS[i];
  return ch&&ch.special!==undefined&&(lv.white||[]).some(p=>p.type==='king')?(ch.special==='hard'?Infinity:ch.special):-1;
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
  return n===Infinity?'Special star: win on Hard':n?'Special star: win with '+n+' points of skills or fewer':'Special star: win with no skills learned';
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
