// Who is shown the home-screen guide, and which steps (js/utils/install.js): node tests/install.test.js
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'..','js/utils/install.js'),'utf8');
const IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ',AND='Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) ';
const UA={safari:IOS+'Version/18.1 Mobile/15E148 Safari/604.1',iosChrome:IOS+'CriOS/131.0 Mobile/15E148 Safari/604.1',webview:IOS+'Mobile/15E148',
  messengerIos:IOS+'Mobile/15E148 [FBAN/MessengerForiOS;FBAV/480.0]',instagramIos:IOS+'Mobile/15E148 Instagram 350.0',slackIos:IOS+'Mobile/15E148 Safari/604.1 Slack/24.11',
  chrome:AND+'Chrome/131.0.0.0 Mobile Safari/537.36',messenger:AND.replace('Pixel 9','Pixel 9; wv')+'Version/4.0 Chrome/131.0 Mobile Safari/537.36 [FB_IAB/Orca-Android;FBAV/480.0]',
  slack:AND.replace('Pixel 9','Pixel 9; wv')+'Version/4.0 Chrome/131.0 Mobile Safari/537.36',whatsapp:AND+'Chrome/131.0 Mobile Safari/537.36 WhatsApp/2.24',
  mac:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',windows:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'};
function page(ua,o={}){
  const at=new URL(o.url||'https://game.test/SemunCraft.html'),store=init=>{const m=new Map(Object.entries(init||{}));return{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v)};};
  const c={navigator:{userAgent:ua,maxTouchPoints:o.touches||0,standalone:!!o.app},matchMedia:()=>({matches:!!o.app}),URL,setTimeout,
    location:{get href(){return at.href;},get search(){return at.search;},get hash(){return at.hash;},get pathname(){return at.pathname;}},
    history:{replaceState:(a,b,to)=>{at.href=new URL(to,at.origin).href;}},localStorage:store(o.local),sessionStorage:store(o.session)};
  c.window={addEventListener(){}};vm.createContext(c);vm.runInContext(src,c);
  return x=>vm.runInContext(x,c);
}
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
ok('phones are told from computers, and chat apps from real browsers',()=>{
  const way=(ua,o)=>{const w=page(ua,o)('installHere');return w&&w.os+(w.chat?' chat':'');};
  for(const[k,want]of Object.entries({safari:'ios',iosChrome:'ios',webview:'ios chat',messengerIos:'ios chat',instagramIos:'ios chat',slackIos:'ios chat',chrome:'android',messenger:'android chat',slack:'android chat',whatsapp:'android chat',mac:null,windows:null}))assert.strictEqual(way(UA[k]),want,k);
  assert.strictEqual(way(UA.mac,{touches:5}),'ios');   // an iPad says it is a Mac
  assert.strictEqual(way(UA.safari,{app:true}),null);assert.strictEqual(way(UA.webview,{app:true}),null);
});
ok('it shows itself to a new player once, and in a chat app until Play here',()=>{
  const due=(ua,o)=>page(ua,o)('installFirst');
  assert(due(UA.safari)&&due(UA.chrome)&&due(UA.slack)&&!due(UA.windows)&&!due(UA.safari,{app:true}));
  assert(!due(UA.safari,{local:{semuncraft_install_seen:'1'}})&&!due(UA.chrome,{local:{semuncraft_campaign:'[1]'}}));
  assert(due(UA.slack,{local:{semuncraft_install_seen:'1',semuncraft_campaign:'[1]'}})&&!due(UA.slack,{session:{semuncraft_install_stay:'1'}}));
});
ok('an invite goes straight to its game in a real browser, and waits in a chat app',()=>{
  for(const url of ['https://game.test/SemunCraft.html?room=ABCDE','https://game.test/SemunCraft.html?friend=Ann','https://game.test/SemunCraft.html?replay=abc','https://game.test/SemunCraft.html#replay=xyz']){
    assert(!page(UA.safari,{url})('installFirst'));
    const p=page(UA.webview,{url});assert(p('installFirst'));assert.strictEqual(p('location.href'),'https://game.test/SemunCraft.html');assert.strictEqual(p('installLink'),url);
    assert.strictEqual(page(UA.webview,{url,session:{semuncraft_install_stay:'1'}})('location.href'),url);
  }
});
ok('the way out keeps the link',()=>{
  const p=page(UA.slack);
  assert.strictEqual(p('installOutLink("ios","https://game.test/a.html?room=ABCDE")'),'x-safari-https://game.test/a.html?room=ABCDE');
  assert.strictEqual(p('installOutLink("android","https://game.test/a.html?room=ABCDE")'),'intent://game.test/a.html?room=ABCDE#Intent;scheme=https;package=com.android.chrome;end');
});
console.log(n+'/'+n+' checks passed');
