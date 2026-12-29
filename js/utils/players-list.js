// ── THE PLAYERS, for the developer's account only ────────────────────────────
// Settings → Players (the user, 2026-12-29: "can I track how long time each person spent and their progress?"): everyone
// with an account, how far they are and how long they have played. The server decides who may read it (GET /players in
// server/match-server.js); hiding the button is only tidiness. Guests are not on it: nothing of theirs is sent.
function playedText(secs){
  const m=Math.round(secs/60);
  return secs<=0?'no time yet':m<1?'under a minute':m<60?m+' min':Math.floor(m/60)+' h '+m%60+' min';
}
// a player's progress in a few words, from the stars by a stage's place and the lessons with the special stars among them
function playerProgress(p){
  const all=campaignStages(),won=all.filter(i=>p.stars[i]>0),far=CAMPAIGN_PATH.filter(i=>p.stars[i]>0).pop();
  const lessons=TUT_LESSONS.filter(l=>p.lessons.includes(l.id)).length,special=specialPlaces(p.lessons).length,stars=won.reduce((n,i)=>n+p.stars[i],0);
  return {won:won.length,share:won.length/all.length,text:[
    far===undefined?'Campaign not begun':'Reached '+levelLabel(far)+', '+CAMPAIGN_LEVELS[far].name,
    won.length+' of '+all.length+' stages, '+stars+(stars===1?' star':' stars')+(special?' and '+special+' special':''),
    lessons+' of '+TUT_LESSONS.length+' lessons'].join(' · ')};
}
async function openPlayers(){
  const list=document.getElementById('pl-list'),sum=document.getElementById('pl-sum'),user=acctUser;
  const put=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};   // names are players' words: only ever text
  const note=t=>{sum.textContent=' ';list.replaceChildren(put('p','',t));};
  note('Loading…');document.getElementById('players').classList.add('show');
  const res=user?await acctRequest('GET','/players'):null;
  if(user!==acctUser)return note('Sign in again to see them.');
  if(!res||!res.ok||!Array.isArray(res.body.players))return note(res&&res.status===403?'Only the developer can see these.':'They could not be loaded. Try again.');
  const all=res.body.players;
  if(!all.length)return note('No players yet.');
  const timed=all.filter(p=>p.secs>0).map(p=>p.secs).sort((a,b)=>a-b);
  sum.textContent=res.body.total+(res.body.total===1?' player':' players')+(timed.length?' · '+playedText(timed.reduce((a,b)=>a+b,0))+' in all · half played '+playedText(timed[timed.length>>1])+' or more':'');
  list.replaceChildren(...all.map(p=>{
    const card=put('article','',''),head=put('div','cr-head',''),got=playerProgress(p),bar=put('div','pl-bar',''),fill=document.createElement('i');
    fill.style.width=Math.round(got.share*100)+'%';bar.append(fill);
    head.append(put('b','',p.name||'No ID yet'),put('span','',playedText(p.secs)));
    card.append(head,bar,put('p','',got.text),put('p','pl-when','Last seen '+new Date(p.last).toLocaleDateString([],{dateStyle:'medium'})+(p.since?' · joined '+new Date(p.since).toLocaleDateString([],{dateStyle:'medium'}):'')));
    return card;
  }));
  list.scrollTop=0;
}
