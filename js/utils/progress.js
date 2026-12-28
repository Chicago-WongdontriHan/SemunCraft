// ── PROGRESS THAT FOLLOWS THE ACCOUNT ────────────────────────────────────────
// Campaign stars, the skill tree's picks and tutorial lessons are kept in this browser (js/campaign.js,
// js/utils/skills.js, js/tutorial.js), for guests too. While a player is signed in they are also kept on their
// account: this device's progress is sent to the match server, which puts it together with what the account has
// (server/utils/progress.js: the best stars, every lesson passed, the newest skill picks) and sends back the
// whole. That happens on signing in, whenever something is earned or picked, and on coming back to the page or
// online, so the other devices' progress arrives too.
// Whose progress is in this browser is noted (PROGRESS_OWNER). A guest's goes to the first account signed in
// here; when another account signs in after that, its own takes the place of the first one's, which is put
// aside (PROGRESS_ASIDE) and sent the next time its owner signs in here.
const PROGRESS_OWNER='semuncraft-progress-of';
const PROGRESS_ASIDE='semuncraft-progress-aside:';
const PROGRESS_EVERY=30000;     // coming back to the page asks again after this long
let progressBusy=false,progressAgain=false,progressAsked=0;
let progressHeld=false;         // the account is being deleted: nothing may be written back to it

function progressHere(){
  let left=false; try{ left=!!localStorage.getItem(TUTORIAL_DONE_STORE); }catch(e){}
  return {stars:Array.from(loadCampaignProgress(),n=>n||0),lessons:Object.keys(tutPassed()),left,...skillPicks()};
}
function progressBoth(a,b){
  const s=(b.skillsAt||0)>(a.skillsAt||0)?b:a;   // skills are a choice: the newest stands, whole (an older server sends none)
  return {stars:Array.from({length:Math.max(a.stars.length,b.stars.length)},(_,i)=>Math.max(a.stars[i]||0,b.stars[i]||0)),
    lessons:[...new Set([...a.lessons,...b.lessons])],left:a.left||b.left,skills:s.skills||[],skillsAt:s.skillsAt||0};
}
function progressWrite(p){
  try{
    localStorage.setItem('semuncraft_campaign',JSON.stringify(p.stars));
    localStorage.setItem(TUTORIAL_PASSED_STORE,JSON.stringify(Object.fromEntries(p.lessons.map(id=>[id,true]))));
    writeSkillPicks(p.skills||[],p.skillsAt||0);
    if(p.left)localStorage.setItem(TUTORIAL_DONE_STORE,'1');else localStorage.removeItem(TUTORIAL_DONE_STORE);
  }catch(e){}
}
// make this browser's progress this account's, before anything is sent
function progressClaim(uid){
  const owner=localStorage.getItem(PROGRESS_OWNER);
  if(owner===uid)return;
  if(owner){
    localStorage.setItem(PROGRESS_ASIDE+owner,JSON.stringify(progressHere()));
    const mine=JSON.parse(localStorage.getItem(PROGRESS_ASIDE+uid)||'null');
    progressWrite(mine||{stars:[],lessons:[],left:false});
    progressShow();
  }
  localStorage.removeItem(PROGRESS_ASIDE+uid);
  localStorage.setItem(PROGRESS_OWNER,uid);
}

// send this device's progress and take the account's (called when signed in: acctChanged in js/account.js)
async function progressSync(){
  const user=typeof acctUser!=='undefined'&&acctUser;
  if(!user||progressHeld)return;
  if(progressBusy){ progressAgain=true; return; }
  try{ progressClaim(user.uid); }catch(e){ return; }   // no storage in this browser: nothing to keep
  progressBusy=true; progressAgain=false; progressAsked=Date.now();
  const res=await acctRequest('POST','/me/progress',progressHere());
  progressBusy=false;
  if(user===acctUser&&res&&res.ok&&Array.isArray(res.body.stars)){
    // whatever was earned while the answer was on its way is kept
    const had=progressHere(),now=progressBoth(had,res.body);
    if(JSON.stringify(now)!==JSON.stringify(had)){ progressWrite(now); progressShow(); }
  }
  if(progressAgain||(acctUser&&user!==acctUser))progressSync();
}
// something was earned (saveCampaignProgress, tutMarkPassed, tutEnd), or skills picked (saveSkills)
function progressEarned(){ progressSync(); }
// what is on screen and shows progress
function progressShow(){
  const open=id=>{ const el=document.getElementById(id); return !!el&&el.classList.contains('show'); };
  renderIntroMenu();
  if(open('campaign-select'))showCampaignSelect();
  if(open('skill-tree'))renderSkillTree();
}
// the account is deleted: what is in this browser stays, as a guest's
function progressRelease(uid){
  try{
    if(localStorage.getItem(PROGRESS_OWNER)===uid)localStorage.removeItem(PROGRESS_OWNER);
    localStorage.removeItem(PROGRESS_ASIDE+uid);
  }catch(e){}
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible'&&Date.now()-progressAsked>PROGRESS_EVERY)progressSync();
});
window.addEventListener('online',()=>progressSync());
