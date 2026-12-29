// ── TIME PLAYED ──────────────────────────────────────────────────────────────
// While a player is signed in, the time they play goes onto their account with their progress (js/utils/progress.js;
// server/utils/playtime.js), for the developer to see (the user, 2026-12-29). A guest's is not counted. Time counts while
// the page is on screen and something was pressed or moved in the last two minutes, so a page left open doesn't.
const PLAY_TICK=5000,PLAY_IDLE=120000,PLAY_SEND=300;   // counted every 5 s, sent every 5 minutes and on leaving the page
let playCount=0,playOf=null,playTouched=Date.now(),playLast=Date.now();

function playTick(){
  const now=Date.now(),gone=Math.min(now-playLast,PLAY_TICK*3);   // a page that slept wakes up long after
  playLast=now;
  const uid=typeof acctUser!=='undefined'&&acctUser?acctUser.uid:null;
  if(uid!==playOf){playOf=uid;playCount=0;}
  if(!uid||document.visibilityState!=='visible'||now-playTouched>PLAY_IDLE)return;
  playCount+=gone/1000;
  if(playCount>=PLAY_SEND&&now-progressAsked>60000)progressSync();   // again in a minute if it did not arrive
}
// what goes along with the progress, and what is left to send once it has arrived (progressSync)
function playSeconds(){return Math.floor(playCount);}
function playSent(n){playCount=Math.max(0,playCount-n);}

setInterval(playTick,PLAY_TICK);
for(const e of ['pointerdown','pointermove','keydown','wheel'])window.addEventListener(e,()=>{playTouched=Date.now();},{passive:true,capture:true});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'){if(playSeconds()>=10)progressSync();}
  else playLast=playTouched=Date.now();
});
