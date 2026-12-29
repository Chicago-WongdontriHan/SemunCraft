// ── A COMMENT TO THE DEVELOPER ───────────────────────────────────────────────
// Settings → Comment (the user, 2026-12-29). The words go to the match server (server/utils/comments.js) with the player's
// name and the game's version, and the box says so. What was typed stays in the box until it has been sent.
const COMMENT_NOTE=()=>'Sent with your name, '+pvpName()+', and the game’s version. You won’t get a reply here.';
const COMMENT_ERRORS={empty:'Write something first.',toolong:'That is too long: 1000 letters at most.',soon:'That was quick. Try again in a minute.',
  busy:'Too many comments today. Please try again tomorrow.',lost:'It could not be sent. Your words are still here, so try again.'};
let commentSending=false;

function commentSay(text,bad){
  const say=document.getElementById('cm-say');
  say.textContent=text;say.classList.toggle('bad',!!bad);
  document.getElementById('cm-send').disabled=commentSending||!document.getElementById('cm-words').value.trim();
}
function commentTyped(){if(!commentSending)commentSay(COMMENT_NOTE());}
// opened over Settings, which is there again when it closes (closeMenu in js/ui.js)
function openComment(){
  if(!commentSending)commentSay(COMMENT_NOTE());
  document.getElementById('comment').classList.add('show');
  document.getElementById('cm-words').focus();
}
async function commentSend(){
  const box=document.getElementById('cm-words'),words=box.value.trim();
  if(commentSending||!words)return;
  commentSending=true;box.readOnly=true;commentSay('Sending…');
  let answer;
  try{
    const headers={'Content-Type':'application/json'};
    if(acctState==='in'&&acctUser)headers.Authorization='Bearer '+await acctUser.getIdToken();
    const res=await fetch(acctHttp()+'/comment',{method:'POST',headers,body:JSON.stringify({words,name:pvpName(),version:NETAI_VERSION}),signal:AbortSignal.timeout(15000)});
    answer=await res.json();
  }catch(e){answer={error:'lost'};}
  commentSending=false;box.readOnly=false;
  if(answer.sent)box.value='';
  commentSay(answer.sent?'Sent. Thank you!':COMMENT_ERRORS[answer.error]||COMMENT_ERRORS.lost,!answer.sent);
}
// the arrow keys move pieces and Esc lets go of one (js/resize.js): not while writing
document.getElementById('comment').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')closeMenu('comment');});
