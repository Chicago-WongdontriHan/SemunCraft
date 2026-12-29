// ── ONTO THE HOME SCREEN ─────────────────────────────────────────────────────
// A new player on a phone is shown how to put the game on the home screen, instead of playing in the browser that a
// chat app opens over itself (the user, 2026-12-29). A page can't install itself from inside such an app, so there
// the guide leads out to the phone's own browser first; in that browser it shows the steps, or on Android the
// browser's own Install button. "Play here" is always there, and the title screen's Get the app opens it again.
// This script comes before all the others: inside a chat app it takes a link's room, friend or replay out of the
// address, so that the pop-up doesn't join the game that the real browser is about to join; Play here puts it back.
const INSTALL_SEEN='semuncraft_install_seen',INSTALL_STAY='semuncraft_install_stay';
const CHAT_APPS=/FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram|WhatsApp|Slack|\bLine\/|KAKAOTALK|Twitter|Snapchat|TikTok|musical_ly|Bytedance|LinkedInApp|Discord|Telegram|MicroMessenger|NAVER|Pinterest|\bGSA\//i;
// {os:'ios'|'android', chat: inside another app} on a phone or tablet, or null: a computer, or already the installed app
function installWay(ua,touches,standalone){
  if(standalone)return null;
  const ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&touches>1),android=/Android/.test(ua);
  if(!ios&&!android)return null;
  // a page inside an app's own window: Android says "; wv)", and an iPhone leaves out the "Safari/" of real browsers
  return {os:ios?'ios':'android',chat:CHAT_APPS.test(ua)||(android?/; wv\)/.test(ua):!/Safari\//.test(ua))};
}
const installHere=installWay(navigator.userAgent,navigator.maxTouchPoints||0,
  navigator.standalone===true||matchMedia('(display-mode: standalone)').matches);
const installLink=location.href;
const installAimed=/[?&](room|friend|replay)=/.test(location.search)||location.hash.startsWith('#replay=');
let installPrompt=null;   // Android's own install question, once the browser offers it

function installGet(store,key){try{return store.getItem(key);}catch(e){return null;}}
function installSet(store,key){try{store.setItem(key,'1');}catch(e){}}
// in a chat app every time, until Play here; in a real browser once, to someone who hasn't played, and never in the
// way of a link to a room, a friend or a replay
function installDue(){
  if(!installHere)return false;
  if(installHere.chat)return !installGet(sessionStorage,INSTALL_STAY);
  return !installAimed&&!installGet(localStorage,INSTALL_SEEN)
    &&!installGet(localStorage,'semuncraft_campaign')&&!installGet(localStorage,'semuncraft-tutorial-passed');
}
const installFirst=installDue();
if(installFirst&&installHere.chat&&installAimed)history.replaceState(null,'',location.pathname);

const INSTALL_SHARE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7l4-3.8L16 7M7.5 10.5H5v10h14v-10h-2.5"/></svg>';
function installSteps(way){
  if(way.chat)return [installCanOpen(way)?'Tap <b>Open in '+(way.os==='ios'?'Safari':'Chrome')+'</b> below.':'Tap <b>Copy the link</b> below and paste it in your browser.',
    (installCanOpen(way)?'If nothing happens':'Or')+', open this app’s menu ('+(way.os==='ios'?'<b>⋯</b>, <b>'+INSTALL_SHARE+'</b> or the compass':'<b>⋮</b>')+') and choose <b>Open in browser</b>'+(installCanOpen(way)?', or copy the link and paste it there.':'.'),
    installAimed?'The game, friend or replay you were sent opens there.':'There you can add SemunCraft to your home screen.'];
  if(way.os==='ios')return ['Tap <b>Share '+INSTALL_SHARE+'</b>. If you don’t see it, tap <b>⋯</b> first.',
    'Scroll down and choose <b>Add to Home Screen</b>. If it isn’t there, tap the compass to open Safari first.',
    'Tap <b>Add</b>, then open SemunCraft from its icon.'];
  if(installPrompt)return ['Tap <b>Install</b> below.','Open SemunCraft from its icon on your home screen.'];
  return ['Tap the browser’s menu <b>⋮</b>. If it says <b>Open in Chrome</b>, choose that first.',
    'Choose <b>Add to Home screen</b> or <b>Install app</b>.','Open SemunCraft from its icon on your home screen.'];
}
// a replay kept in the link itself (#replay=) can't be handed to Chrome this way, only copied
function installCanOpen(way){return way.os==='ios'||!installLink.includes('#replay=');}
// the same page in the phone's own browser, link and all
function installOutLink(os,href){
  if(os==='ios')return 'x-safari-'+href;
  const u=new URL(href);
  return 'intent://'+u.host+u.pathname+u.search+'#Intent;scheme='+u.protocol.slice(0,-1)+';package=com.android.chrome;end';
}
function renderInstall(){
  const way=installHere;if(!way)return;
  document.getElementById('install-title').textContent=way.chat&&installAimed?'Open it in your browser':'Get the app';
  document.getElementById('install-text').textContent=way.chat&&installAimed?'This window belongs to the chat app, and the game doesn’t work well in it.'
    :'Free, full screen, and always the newest version. No app store needed.';
  document.getElementById('install-steps').innerHTML=installSteps(way).map(s=>'<li>'+s+'</li>').join('');
  const go=document.getElementById('install-go');
  go.style.display=way.chat?(installCanOpen(way)?'':'none'):installPrompt?'':'none';
  go.textContent=way.chat?(way.os==='ios'?'Open in Safari':'Open in Chrome'):'Install';
  document.getElementById('install-copy').style.display=way.chat?'':'none';
}
function showInstall(){renderInstall();document.getElementById('install').classList.add('show');}
function installGo(){
  if(installHere.chat){location.href=installOutLink(installHere.os,installLink);return;}
  if(!installPrompt)return;
  const ask=installPrompt;installPrompt=null;
  ask.prompt();
  ask.userChoice.then(c=>{if(c.outcome==='accepted')installPlay();else renderInstall();}).catch(()=>{});
}
async function installCopy(){
  const b=document.getElementById('install-copy');
  try{await navigator.clipboard.writeText(installLink);b.textContent='Copied';}
  catch(e){   // an app's window may refuse the clipboard: the old way
    const t=document.createElement('textarea');t.value=installLink;document.body.append(t);t.select();
    let ok=false;try{ok=document.execCommand('copy');}catch(e2){}
    t.remove();b.textContent=ok?'Copied':'Copying is blocked here';
  }
  setTimeout(()=>{b.textContent='Copy the link';},2500);
}
function installPlay(){
  document.getElementById('install').classList.remove('show');
  installSet(localStorage,INSTALL_SEEN);installSet(sessionStorage,INSTALL_STAY);
  if(installFirst&&installHere.chat&&installAimed&&location.href!==installLink)
    location.replace(installLink);   // now join, befriend or watch (a #replay= opens without a reload: hashchange in js/utils/replay-view.js)
}
window.addEventListener('beforeinstallprompt',e=>{
  if(!installHere||installHere.os!=='android')return;   // a computer's browser keeps its own way of offering it
  e.preventDefault();installPrompt=e;
  const box=document.getElementById('install');if(box&&box.classList.contains('show'))renderInstall();
});
window.addEventListener('appinstalled',()=>{installPrompt=null;installSet(localStorage,INSTALL_SEEN);});
window.addEventListener('DOMContentLoaded',()=>{
  if(!installHere)return;
  document.getElementById('intro-install').style.display='';
  if(installFirst)showInstall();
});
