// ── ONLINE MATCHES, SAVED FOR THE DEVELOPER ──────────────────────────────────
// A finished online match of two players goes to the match server (server/utils/matches.js), which only the developer's
// account can read: Settings → Match replays (the user, 2027-01-01). The lobby says so beside the switch that turns it
// off, and a match is saved only when both players have it on (the room decides: server/utils/room.js, `saves` in
// 'start'). Someone who has not had that line in front of them yet (an invite link goes straight to its game) isn't counted as agreeing.
const MATCH_SAVE_STORE='semuncraft_save_matches';   // '1' seen and left on, '0' off, nothing: not seen yet
let matchSaves=false,matchLine=null;   // this match is to be saved; the line kept open to send it after the other player left
function matchSaveSet(){try{return localStorage.getItem(MATCH_SAVE_STORE);}catch(e){return null;}}
function matchSavePut(v){try{localStorage.setItem(MATCH_SAVE_STORE,v);}catch(e){}}
function matchSaveQuery(){return matchSaveSet()==='1'?'&save=1':'';}   // onlineConnect, js/pvp.js
function matchSaveToggle(box){matchSavePut(box.checked?'1':'0');}
// the lobby's home is shown: once the line has been on screen long enough to be read, it counts as seen
let matchSaveWait=null;
function matchSaveShown(){
  const box=document.getElementById('pvp-save');box.checked=matchSaveSet()!=='0';
  clearInterval(matchSaveWait);if(matchSaveSet()!==null)return;
  let looks=0;
  matchSaveWait=setInterval(()=>{
    const open=pvpViewShown('pvp-home')&&document.getElementById('pvp-lobby').classList.contains('show');
    if(!open||matchSaveSet()!==null){clearInterval(matchSaveWait);return;}
    // its first and last words in sight, with nothing (the box scrolled, a pop-up) over them
    const row=document.getElementById('pvp-save-row'),r=row.getBoundingClientRect();
    const clear=y=>row.contains(document.elementFromPoint(r.left+r.width/2,y));
    looks=!document.hidden&&clear(r.top+3)&&clear(r.bottom-3)?looks+1:0;
    if(looks>=4){matchSavePut('1');clearInterval(matchSaveWait);}
  },400);
}
function matchSaveBegin(ev){matchSaves=ev.saves===true;}
// the other player left in the middle: the line outlives onlineClose until the match has gone up
function matchSaveHold(){
  if(!matchSaves||over||!onlineWs||onlineWs.readyState!==1)return;
  const ws=matchLine=onlineWs;onlineWs=null;clearInterval(onlinePing);
  setTimeout(()=>ws.close(1000),10000);
}
// a game has ended (replayAfterGame): White's page sends it, or whoever is left
async function matchSaveSend(r){
  const held=matchLine,ws=held||onlineWs;matchLine=null;
  if(!matchSaves||!ws||!held&&(!pvpActive||r.me!=='w'))return;
  try{
    const data=await replayPack(r);
    if(ws.readyState===1)ws.send(JSON.stringify({type:'match-save',data,win:r.win,turns:r.turns,theme:r.theme}));
  }catch(e){}   // not saved, and nothing the player needs to know
  if(held)held.close(1000);
}

// ── watching them: Settings → Match replays, which only the developer's account is shown ──
// The server decides; hiding the button is only tidiness.
async function openMatches(){
  const list=document.getElementById('mr-list'),sum=document.getElementById('mr-sum'),user=acctUser;
  const note=t=>{sum.textContent=' ';list.replaceChildren(frEl('p','',t));};
  note('Loading…');document.getElementById('matches').classList.add('show');
  const res=user?await acctRequest('GET','/matches'):null;
  if(user!==acctUser)return note('Sign in again to see them.');
  if(!res||!res.ok||!Array.isArray(res.body.matches))return note(res&&res.status===403?'Only the developer can see these.':'They could not be loaded. Try again.');
  const all=res.body.matches,won=c=>all.filter(m=>m.win===c).length;
  if(!all.length)return note('No matches saved yet.');
  sum.textContent=all.length+(all.length===1?' match':' matches')+' · White won '+won('w')+', Black '+won('b')+', no winner '+won('d');
  list.replaceChildren(...all.map(matchRow));
  list.scrollTop=0;
}
function matchRow(m){
  const row=frEl('div','replay-row'),words=frEl('div','replay-words'),btns=frEl('div','replay-btns');
  const w=m.w+(m.wGuest?' (guest)':''),b=m.b+(m.bGuest?' (guest)':'');
  words.append(frEl('b','',w+' vs '+b),frEl('small','',(PVP_THEME_ICONS[m.theme]||'')+' '+(m.win==='d'?'No winner':(m.win==='w'?'White':'Black')+' won')+' · '+m.turns+(m.turns===1?' turn':' turns')+' · '+replayWhen(m.at)));
  btns.append(replayButton('▶ Watch','Watch',()=>matchWatch(m),'gold'));
  row.append(words,btns);
  return row;
}
async function matchWatch(m){
  // closing a replay goes to the title screen, which would end a game that is on
  if(!document.getElementById('intro').classList.contains('hidden')){
    const res=await acctRequest('GET','/matches/'+m.id),r=res&&res.ok?await replayUnpack(res.body.data):null;
    if(!r)replayNote(res&&res.status===404?'That match is no longer kept.':'This match can’t be read.');
    else if(document.getElementById('matches').classList.contains('show'))replayWatchStart({...r,w:m.w,b:m.b},'matches');   // the names the server knows them by
  }else replayNote('Go to the main menu first: watching would end this game.');
}
