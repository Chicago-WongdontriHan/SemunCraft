// Checks the match server (server/), local or deployed: plays both players of each way in over
// real WebSockets: Invite a Friend and joining by code, a full room, a wrong code, Find Match,
// the keep-alive ping, and the check that only the game's pages may connect.
// Run: node tests/match-server.test.js [server]   (default ws://127.0.0.1:8787, from `wrangler dev`)
'use strict';
const http=require('http'),https=require('https');

const SERVER=(process.argv[2]||'ws://127.0.0.1:8787').replace(/\/$/,'');
let failures=0,checks=0;
function check(ok,what){checks++;if(!ok){failures++;console.log('FAIL',what);}}

// a player: a WebSocket and the messages it has had, with a way to wait for the next one that fits
function connect(path){
  const ws=new WebSocket(SERVER+path),inbox=[],waiters=[];
  ws.addEventListener('message',e=>{
    const msg=e.data==='pong'?{pong:true}:JSON.parse(e.data);
    const i=waiters.findIndex(w=>w.fits(msg));
    if(i>=0)waiters.splice(i,1)[0].resolve(msg);else inbox.push(msg);
  });
  const closed=new Promise(r=>ws.addEventListener('close',r));
  return {ws,inbox,closed,
    next(fits,ms=5000){
      const i=inbox.findIndex(fits);
      if(i>=0)return Promise.resolve(inbox.splice(i,1)[0]);
      return new Promise((resolve,reject)=>{
        const w={fits,resolve:m=>{clearTimeout(t);resolve(m);}};
        const t=setTimeout(()=>{waiters.splice(waiters.indexOf(w),1);reject(new Error('timed out on '+path));},ms);
        waiters.push(w);
      });
    },
    event(name,ms){return this.next(m=>m.type==='srv'&&m.event===name,ms);},
    opened(){return ws.readyState===1?Promise.resolve():new Promise((r,j)=>{ws.addEventListener('open',r);ws.addEventListener('error',j);});},
  };
}
const quiet=ms=>new Promise(r=>setTimeout(r,ms));

async function inviteAndJoin(){
  const host=connect('/room/new');
  const joined=await host.event('joined');
  check(joined.role==='host'&&/^[A-HJKMNP-Z2-9]{5}$/.test(joined.code),'invite gives a host seat and a 5-letter code: '+JSON.stringify(joined));
  const guest=connect('/room/'+joined.code.toLowerCase()+'?role=guest');   // a typed code may be lower case
  const [hs,gs]=await Promise.all([host.event('start'),guest.event('start')]);
  check(hs.role==='host'&&gs.role==='guest'&&gs.code===joined.code,'both are told start with their side');
  host.ws.send(JSON.stringify({type:'state',turn:'b'}));
  check((await guest.next(m=>m.type==='state')).turn==='b','the host\'s move reaches the guest');
  guest.ws.send(JSON.stringify({type:'rematch'}));
  check((await host.next(m=>m.type==='rematch')).type==='rematch','the guest\'s message reaches the host');
  check(!host.inbox.some(m=>m.type==='state'),'a player is not sent its own move');
  // a third player is turned away, and the two playing hear nothing of it
  const third=connect('/room/'+joined.code+'?role=guest');
  check((await third.event('full')).code===joined.code,'a third player is told the room is full');
  await third.closed;await quiet(300);
  check(!host.inbox.concat(guest.inbox).some(m=>m.event==='left'),'turning away a third player tells no one a player left');
  // the keep-alive
  guest.ws.send('ping');
  check((await guest.next(m=>m.pong)).pong,'ping is answered pong');
  // leaving
  guest.ws.close();
  await host.event('left');
  check(true,'the host is told when the guest leaves');
  host.ws.close();
}

async function wrongCode(){
  const lost=connect('/room/ABCDE?role=guest');
  check((await lost.event('notfound')).code==='ABCDE','a code with no game is notfound');
  await lost.closed;
  // an invalid code is refused before any room is made
  const bad=connect('/room/HELLO1?role=guest');
  const closed=await bad.closed;
  check(closed.code!==1000,'an invalid code is refused');
}

async function findMatch(){
  const a=connect('/match');
  await a.event('waiting');
  const b=connect('/match');
  const [ma,mb]=await Promise.all([a.event('matched'),b.event('matched')]);
  check(ma.code===mb.code&&ma.role==='host'&&mb.role==='guest','Find Match pairs the two, the one who waited as host');
  await Promise.all([a.closed,b.closed]);
  // in the room either may arrive first
  const guest=connect('/room/'+mb.code+'?role=guest&wait=1');
  await guest.event('joined');
  const host=connect('/room/'+ma.code+'?role=host&wait=1');
  const [hs,gs]=await Promise.all([host.event('start'),guest.event('start')]);
  check(hs.role==='host'&&gs.role==='guest','the matched pair start in their room');
  host.ws.close();
  await guest.event('left');
  guest.ws.close();
  // someone who searched and left is not paired with the next player
  const gone=connect('/match');
  await gone.event('waiting');gone.ws.close();await gone.closed;await quiet(300);
  const c=connect('/match');
  check((await c.event('waiting')).event==='waiting','a player who stopped searching is not matched');
  c.ws.close();
}

// only the game's pages may connect: the browser's Origin header says which page asks
function upgradeStatus(origin){
  const u=new URL(SERVER.replace(/^ws/,'http')+'/match');
  const lib=u.protocol==='https:'?https:http;
  return new Promise(resolve=>{
    const req=lib.request(u,{headers:{Connection:'Upgrade',Upgrade:'websocket','Sec-WebSocket-Version':'13','Sec-WebSocket-Key':'dGhlIHNhbXBsZSBub25jZQ==',Origin:origin}});
    req.on('upgrade',(res,socket)=>{socket.destroy();resolve(101);});
    req.on('response',res=>{res.resume();resolve(res.statusCode);});
    req.on('error',()=>resolve(0));
    req.end();
  });
}
async function origins(){
  check(await upgradeStatus('https://example.com')===403,'another site is refused');
  check(await upgradeStatus('https://chicago-wongdontrihan.github.io')===101,'the GitHub Pages site may connect');
  check(await upgradeStatus('http://127.0.0.1:8765')===101,'a local preview may connect');
}

(async()=>{
  for(const [name,t] of [['invite and join',inviteAndJoin],['wrong code',wrongCode],['find match',findMatch],['origins',origins]]){
    try{await t();}catch(e){failures++;console.log('FAIL',name+':',e.message);}
  }
  console.log((failures?failures+' of ':'all ')+checks+' checks'+(failures?' failed':' passed')+' against '+SERVER);
  process.exit(failures?1:0);
})();
