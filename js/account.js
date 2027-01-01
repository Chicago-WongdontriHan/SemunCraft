// ── ACCOUNTS: GOOGLE SIGN-IN (FIREBASE) ─────────────────────────────────────
// Optional: a player who signs in with Google keeps one name, theirs alone, a friends list and their
// campaign and tutorial progress (js/utils/progress.js) on every device; anyone else plays as a guest under the name they typed (pvpDeviceName in pvp.js),
// and opponents see "(guest)" beside it. Firebase Authentication does the Google sign-in (a pop-up
// window) and keeps the player signed in on this browser; the match server (server/) checks the
// token Firebase gives (server/utils/auth.js) and holds the account's name (Players).
// Firebase's code comes from Google's servers only when sign-in is offered (once on a first visit,
// acctWelcome; the account box; the Multiplayer lobby), or just
// after the page for a player who was signed in last time (acctResume: friends see them online and
// can invite them), so the game never waits on it; without it (offline, blocked) all play as guests.
// FIREBASE_CONFIG is the web app's config from the Firebase console (Project settings → Your apps):
// public identifiers, not secrets; null hides sign-in altogether.
const FIREBASE_CONFIG={
  apiKey:'AIzaSyCbbvCOqQ4rb5RWolM4bLB9dMG6buuioCI',
  authDomain:'semuncraft.firebaseapp.com',
  projectId:'semuncraft',
  storageBucket:'semuncraft.firebasestorage.app',
  messagingSenderId:'704281934319',
  appId:'1:704281934319:web:4f4e3e2bc5b83678e21e1a',
};
const FIREBASE_SDK='https://www.gstatic.com/firebasejs/13.4.0/';

// where sign-in stands: 'off' (no config), 'loading', 'unavailable' (Firebase or the server can't be
// reached), 'guest', 'naming' (signed in, no name chosen yet), 'in' (signed in and named)
let acctState=FIREBASE_CONFIG?'loading':'off';
let acctFb=null,acctUser=null,acctName=null,acctRenaming=false;
let acctLoading=null,acctReadyResolve=null;
const acctReady=new Promise(r=>{ acctReadyResolve=r; if(!FIREBASE_CONFIG)r(); });

function acctHttp(){ return onlineServer().replace(/^ws/,'http'); }

// the lobby's first opening: load Firebase, then learn who is signed in (onAuthStateChanged answers
// at once with the player this browser remembers, or none)
function acctLoad(){
  if(!FIREBASE_CONFIG||acctLoading)return acctLoading;
  acctLoading=(async()=>{
    try{
      const [app,auth]=await Promise.all([import(FIREBASE_SDK+'firebase-app.js'),import(FIREBASE_SDK+'firebase-auth.js')]);
      acctFb={auth:auth.getAuth(app.initializeApp(FIREBASE_CONFIG)),mod:auth};
      auth.onAuthStateChanged(acctFb.auth,acctChanged);
    }catch(e){
      acctState='unavailable'; acctExpected=false; acctRender('Sign-in isn’t available right now; you can still play as a guest.'); acctReadyResolve();
    }
  })();
  return acctLoading;
}

// run once the page is up: a player signed in last time is signed in again without opening the lobby
const ACCT_STORE='semuncraft-signed-in';
function acctResume(){
  let was=null; try{ was=localStorage.getItem(ACCT_STORE); }catch(e){}
  acctExpected=!!was;
  if(was)acctLoad();
  acctMenus();
}

// ── THE ACCOUNT BOX ──────────────────────────────────────────────────────────
// Sign-in on the title screen: asked once on each device before the first game (Play as a guest is
// always there), and behind the line under the main menu and Settings after that. The lobby's account
// row (#pvp-acct) does the work in both places: it moves to whichever is open.
const ACCT_ASKED='semuncraft-sign-in-asked';
let acctExpected=false;     // signed in last time: being signed in again
let acctWelcoming=false;    // ask as soon as sign-in is ready and the title screen is free
let acctAsking=false;       // the box is open to sign in: it closes once that is done
function acctWelcome(){
  let asked=null; try{ asked=localStorage.getItem(ACCT_ASKED); }catch(e){ return; }
  if(!FIREBASE_CONFIG||asked&&!acctExpected)return;
  acctWelcoming=true;
  acctLoad();
}
function acctOpenBox(){
  if(!FIREBASE_CONFIG)return;
  closeMenu('settings-modal');
  acctWelcoming=false; acctAsking=acctState!=='in';
  try{ localStorage.setItem(ACCT_ASKED,'1'); }catch(e){}
  document.getElementById('acct-slot').append(document.getElementById('pvp-acct'));
  document.getElementById('acct-box').classList.add('show');
  acctRender('');
  acctLoad();
}
function acctToLobby(){ document.getElementById('pvp-name-row').after(document.getElementById('pvp-acct')); }
// everything outside the row that shows who you are: the box, the main menu's line, Settings
function acctMenus(){
  const box=document.getElementById('acct-box'),el=id=>document.getElementById(id);
  const inNow=acctState==='in',signed=inNow||acctState==='naming',free=!el('intro').classList.contains('hidden')
    &&!MENUS.some(id=>getComputedStyle(el(id)).display!=='none');
  if(acctWelcoming&&inNow)acctWelcoming=false;
  if(acctWelcoming&&free&&(acctState==='guest'||acctState==='naming')){ acctOpenBox(); return; }
  if(inNow&&acctAsking){ acctAsking=false; closeMenu('acct-box'); }
  el('acct-title').textContent=inNow?'Your account':acctState==='naming'?'Choose your ID':'Sign in';
  el('acct-why').textContent=signed?'':'Get an ID of your own and keep your campaign and tutorial progress on every device, and a friends list to play with.';
  el('acct-guest').textContent=inNow?'Done':signed?'Later':'Play as a guest';
  const off=acctState==='off',busy=acctExpected&&acctState==='loading';
  el('intro-acct').style.display=el('set-acct').style.display=off?'none':'';
  if(inNow)withIcon(el('intro-acct'),acctIcon,'✓ '+acctName);
  else el('intro-acct').textContent=busy?'Signing in…':acctState==='naming'?'Choose your ID':'Playing as a guest · Sign in';
  if(inNow)withIcon(el('set-acct-text'),acctIcon,'Signed in as '+acctName);
  else el('set-acct-text').textContent=busy?'Signing in…':signed?'Signed in, no ID yet':'Playing as a guest';
  const out=signed||!!acctUser;
  el('set-signout').style.display=out?'':'none';
  el('set-signin').style.display=out||busy?'none':'';
  el('set-read').style.display=el('set-players').style.display=el('set-matches').style.display=inNow&&acctReader?'':'none';
  el('set-reset').disabled=busy;   // whose progress it is isn't known yet
}

// signed in or out (here or in another tab): ask the match server for the account's name, then open
// or close the friends' line (frSync, js/utils/friends.js)
let acctReader=false;   // the developer's own account, which may read the comments and see the players (js/utils/comments.js, players-list.js)
async function acctChanged(user){
  acctReader=false;
  acctUser=user; acctName=null; acctIcon=undefined; closeMenu('icon-box'); acctRenaming=false; acctExpected=!!user;
  try{ if(user)localStorage.setItem(ACCT_STORE,'1');else localStorage.removeItem(ACCT_STORE); }catch(e){}
  if(!user){ acctState='guest'; frSync(); acctRender(''); acctReadyResolve(); return; }
  acctState='loading'; frSync(); acctRender('');
  const res=await acctRequest('GET','/me');
  if(user!==acctUser)return;
  if(res&&res.ok){
    acctReader=!!res.body.reader; acctName=res.body.name; acctIcon=res.body.icon; acctState=acctName?'in':'naming';
    progressSync();
    // a first name to keep or change: the one typed as a guest, or else the Google account's first name
    const guestName=pvpDeviceName(),google=pvpCleanName(String(user.displayName||'').split(' ')[0]);
    document.getElementById('pvp-claim-input').value=/^Player \d+$/.test(guestName)&&google.length>=2?google:guestName;
    acctRender('');
  }
  else{ acctState='unavailable'; acctRender('Signed in, but the match server can’t be reached. You can play as a guest for now.'); }
  acctReadyResolve();
  frSync();
}

// the account's own requests to the match server, with a fresh token: {ok, status, body}, or null
// if the server can't be reached
async function acctRequest(method,path,body,leaving){   // leaving: to arrive even if the page is being closed
  try{
    const token=await acctUser.getIdToken();
    const res=await fetch(acctHttp()+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),keepalive:!!leaving});
    return {ok:res.ok,status:res.status,body:await res.json().catch(()=>({}))};
  }catch(e){ return null; }
}

// what a WebSocket offers (onlineOpen, pvpList): the game's protocol, and a signed-in, named
// player's token beside it. Waits a little for sign-in to settle, so a game joined the moment the
// lobby opens (an invite link) is joined under the account's name.
async function acctProtocols(){
  // no sign-in set up: offer nothing, since a server from before sign-in names no protocol back and the browser
  // would then refuse the connection
  if(!FIREBASE_CONFIG)return [];
  await Promise.race([acctReady,new Promise(r=>setTimeout(r,4000))]);
  if(acctState==='in'&&acctUser){
    try{ return ['semuncraft','auth.'+await acctUser.getIdToken()]; }catch(e){}
  }
  return ['semuncraft'];
}
// the name a signed-in player plays under (pvpName), else null
function acctPlayName(){ return acctState==='in'?acctName:null; }

// ── THE LOBBY'S ACCOUNT ROW ──
// Sign in with Google opens Google's own window; it must open straight from the tap, so Firebase is
// loaded before the button is shown
function acctSignIn(){
  if(!acctFb)return;
  const {mod,auth}=acctFb;
  acctRender('Signing in…');
  mod.signInWithPopup(auth,new mod.GoogleAuthProvider()).catch(e=>acctRender(acctErrorText(e)));
}
function acctErrorText(e){
  const code=(e&&e.code)||'';
  if(code==='auth/popup-closed-by-user'||code==='auth/cancelled-popup-request'||code==='auth/user-cancelled')return '';
  if(code==='auth/popup-blocked')return 'Your browser blocked Google’s sign-in window. Allow pop-ups for this site and try again.';
  if(code==='auth/unauthorized-domain')return 'Sign-in isn’t set up for this address of the game.';
  if(code==='auth/network-request-failed')return 'Couldn’t reach Google. Check your internet connection.';
  return 'Sign-in didn’t work ('+(code||'unknown error')+').';
}
function acctSignOut(){
  if(acctFb)acctFb.mod.signOut(acctFb.auth);
}
// choosing a name: the first time after signing in, or Change name
function acctRename(){
  acctRenaming=true;
  const box=document.getElementById('pvp-claim-input');
  box.value=acctName||'';
  acctRender('');
  box.focus(); box.select();
}
function acctCancelRename(){ acctRenaming=false; acctRender(''); }
async function acctSaveName(){
  const box=document.getElementById('pvp-claim-input');
  const typed=pvpCleanName(box.value);
  if(typed.length<2){ acctRender('An ID needs at least 2 letters or numbers.',true); return; }
  acctRender('Saving…');
  const res=await acctRequest('POST','/me/name',{name:typed});
  if(!res){ acctRender('Couldn’t reach the match server. Try again.',true); return; }
  if(res.body.error==='taken'){ acctRender('Someone already has the ID '+typed+'. Pick another.',true); return; }
  if(res.body.error){ acctRender('That ID can’t be used: at least 2 letters or numbers, and not “Guest…” or “Player”.',true); return; }
  acctName=res.body.name; acctState='in'; acctRenaming=false;
  acctRender('You play as '+acctName+' on every device you sign in on.');
  frSync();
}
// Delete account: the match server forgets the name, then Firebase forgets the account. Google asks
// the player to confirm in its window first (a recent sign-in, which Firebase needs to delete one).
function acctDelete(){
  if(!acctFb||!acctUser)return;
  if(!confirm('Delete your SemunCraft account?\n\nYour ID ('+(acctName||'none yet')+') is freed for anyone to take, your friends list and saved progress are deleted, and you are signed out. The progress in this browser stays. You can sign in again later as a new player.'))return;
  const {mod}=acctFb,user=acctUser;
  acctRender('Confirm with Google to delete…');
  mod.reauthenticateWithPopup(user,new mod.GoogleAuthProvider()).then(async()=>{
    progressHeld=true;
    const res=await acctRequest('POST','/me/delete');
    if(!res||!res.ok){ progressHeld=false; acctRender('Couldn’t reach the match server, so nothing was deleted. Try again.',true); return; }
    progressRelease(user.uid);
    await mod.deleteUser(user);
    acctRender('Your account is deleted.');
  }).catch(e=>acctRender(acctErrorText(e)||'Nothing was deleted.',true)).finally(()=>{ progressHeld=false; });
}

// the account row as sign-in stands; note: a line under it (an error in red when err)
function acctRender(note,err){
  const row=document.getElementById('pvp-acct');
  if(!row)return;
  row.style.display=acctState==='off'?'none':'';
  const show=(id,on)=>{ document.getElementById(id).style.display=on?'':'none'; };
  const naming=acctState==='naming'||(acctState==='in'&&acctRenaming);
  const signedIn=acctState==='in'||acctState==='naming';
  show('pvp-name-row',!signedIn);
  show('pvp-claim-row',naming);
  show('pvp-signin',acctState==='guest');
  show('pvp-rename',acctState==='in'&&!acctRenaming);
  show('pvp-icon',acctState==='in'&&!acctRenaming&&acctIcon!==undefined);   // hidden with a match server that knows no icons
  document.getElementById('pvp-icon').textContent=acctIcon?'Change icon':'Pick an icon';
  show('pvp-rename-cancel',acctState==='in'&&acctRenaming);
  show('pvp-signout',signedIn||(acctState==='unavailable'&&!!acctUser));
  show('pvp-delete',signedIn);
  const text=acctState==='loading'?'Checking sign-in…'
    :acctState==='guest'?'Playing as a guest. Sign in to keep an ID and your progress on every device.'
    :acctState==='naming'&&!acctRenaming?'Signed in with Google. Choose the ID others will see; it’s yours alone.'
    :acctState==='in'?'✓ Signed in as '+acctName
    :acctState==='unavailable'?''
    :'';
  const line=document.getElementById('pvp-acct-text');
  if(acctState==='in')withIcon(line,acctIcon,text);else line.textContent=text;
  line.classList.toggle('in',acctState==='in'&&!acctRenaming);
  if(note!==undefined){
    const n=document.getElementById('pvp-acct-note');
    n.textContent=note; n.style.color=err?PVP_ERROR:'';
  }
  acctMenus();
}
