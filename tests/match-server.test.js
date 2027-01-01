// Checks the match server (server/), local or deployed: plays both players of each way in over
// real WebSockets: Invite a Friend and joining by code, a full room, a wrong code, Find Match,
// Open Rooms and players' names, room titles and passwords, waiting rooms and observers, Google sign-in (accounts' names and icons, checked
// tokens, guests marked as guests), progress kept on the account, friends and their invites, the keep-alive ping, and the check that only the game's pages may
// connect.
// The turn clock is tested in full only against `wrangler dev --var TEST_TIMERS:1` (turnClock).
// Run: node tests/match-server.test.js [server]   (default ws://127.0.0.1:8787, from `wrangler dev`)
// Sign-in is tested in full only against `wrangler dev`, which (server/.dev.vars) trusts the test key
// in tests/fixtures/auth-test-key.json; a deployed server must refuse every token signed with it.
'use strict';
const http=require('http'),https=require('https'),crypto=require('crypto'),fs=require('fs'),path=require('path');

const SERVER=(process.argv[2]||'ws://127.0.0.1:8787').replace(/\/$/,'');
let failures=0,checks=0;
function check(ok,what){checks++;if(!ok){failures++;console.log('FAIL',what);}}

// a player: a WebSocket and the messages it has had, with a way to wait for the next one that fits;
// protocols as the page offers them (['semuncraft'], and 'auth.<token>' when signed in)
function connect(path,protocols){
  const ws=protocols?new WebSocket(SERVER+path,protocols):new WebSocket(SERVER+path),inbox=[],waiters=[];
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
  check(hs.opponent==='Player'&&gs.opponent==='Player','a player who gave no name is called Player');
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

// Open Rooms: a host's room shows on everyone's list while their line is open, under their name
async function openRooms(){
  const looker=connect('/rooms');
  check(Array.isArray((await looker.event('rooms')).rooms),'Open Rooms sends the list at once');
  const typed='  Ana<b>  Bell \u{1F642} the Long-Named ';   // a name to tidy: tags, an emoji, too long
  const host=connect('/room/new?name='+encodeURIComponent(typed));
  const {code}=await host.event('joined');
  const listing=connect('/rooms/host?code='+code+'&theme=desert&map='+encodeURIComponent('<i>Iron</i>wall')+'&blocked=27.29.29.80.81.x.-1&name='+encodeURIComponent(typed));
  await listing.event('listed');
  const shown=(await looker.next(m=>m.event==='rooms'&&m.rooms.some(r=>r.code===code))).rooms.find(r=>r.code===code);
  check(shown.name==='Anab Bell the Lo'&&shown.theme==='desert'&&shown.waited>=0,'a listed room shows its host\'s tidied name and map: '+JSON.stringify(shown));
  check(shown.map==='iIroniwall'&&JSON.stringify(shown.blocked)==='[27,29,80]','and its map\'s tidied name and obstacles: '+JSON.stringify([shown.map,shown.blocked]));
  // the same room listed twice, and a code that isn't one, are turned away
  const twice=connect('/rooms/host?code='+code);
  check((await twice.event('taken')).code===code,'a room already listed can\'t be listed again');
  const bogus=connect('/rooms/host?code=HELLO1');
  check(!!(await bogus.event('error')),'a listing with no proper code is refused');
  // an unknown map falls back to the first, and a second room shows too
  const host2=connect('/room/new');
  const code2=(await host2.event('joined')).code;
  const listing2=connect('/rooms/host?code='+code2+'&theme=moon&map=Random%20Forest');
  await listing2.event('listed');
  const both=(await looker.next(m=>m.event==='rooms'&&m.rooms.some(r=>r.code===code2))).rooms;
  const second=both.find(r=>r.code===code2);
  check(second.theme==='forest'&&second.name==='Player','an unknown map is Forest, no name is Player');
  check(second.map==='Random Forest'&&second.blocked===null,'a Random map has no layout yet');
  check(shown.title==='Anab Bell the Lo’s room'&&second.title==='Player’s room'&&!shown.locked&&!second.locked,
    'a room with no title is named after its host, and with no password it is open: '+JSON.stringify([shown.title,second.title]));
  check(both.findIndex(r=>r.code===code)<both.findIndex(r=>r.code===code2),'the room waiting longest is listed first');
  // a player picks the room: both learn the other's name; the host takes the room off the list
  const guest=connect('/room/'+code+'?role=guest&name=Bo');
  const [hs,gs]=await Promise.all([host.event('start'),guest.event('start')]);
  check(hs.opponent==='Bo'&&gs.opponent==='Anab Bell the Lo','each player is told the other\'s name');
  listing.ws.close();
  const after=await looker.next(m=>m.event==='rooms'&&!m.rooms.some(r=>r.code===code));
  check(after.rooms.some(r=>r.code===code2),'a room that started leaves the list; the others stay');
  // a host who goes takes their room off the list with them
  listing2.ws.close();host2.ws.close();
  await looker.next(m=>m.event==='rooms'&&!m.rooms.some(r=>r.code===code2));
  check(true,'a host who leaves takes their room off the list');
  looker.ws.send('ping');
  check((await looker.next(m=>m.pong)).pong,'the list line answers pings too');
  for(const p of [looker,host,guest])p.ws.close();
}

// a hosted room's title and password: the list shows the title and a lock, never the password; a
// guest is let in only with the host's password, and being turned away tells the host nothing
async function lockedRooms(){
  const looker=connect('/rooms');
  await looker.event('rooms');
  const host=connect('/room/new?name=Cy&pw='+encodeURIComponent('  open sesame '));
  const {code}=await host.event('joined');
  const title='  Knights <only>! & a very long title ';
  const listing=connect('/rooms/host?code='+code+'&name=Cy&locked=1&title='+encodeURIComponent(title));
  await listing.event('listed');
  const shown=(await looker.next(m=>m.event==='rooms'&&m.rooms.some(r=>r.code===code))).rooms.find(r=>r.code===code);
  check(shown.title==='Knights only! & a very l'&&shown.locked===true,'a room shows its tidied title and a lock: '+JSON.stringify(shown));
  check(!JSON.stringify(shown).includes('sesame'),'the list never carries the password');
  const none=connect('/room/'+code+'?role=guest&name=Di');
  check((await none.event('password')).wrong===false,'a guest with no password is asked for one');
  const wrong=connect('/room/'+code+'?role=guest&name=Di&pw=open');
  check((await wrong.event('password')).wrong===true,'a wrong password is turned away as wrong');
  await quiet(300);
  check(!host.inbox.some(m=>m.event==='left'||m.event==='start'),'guests turned away at the door tell the host nothing');
  const right=connect('/room/'+code+'?role=guest&name=Di&pw='+encodeURIComponent('open sesame'));
  const [hs,gs]=await Promise.all([host.event('start'),right.event('start')]);
  check(hs.opponent==='Di'&&gs.opponent==='Cy','the right password (spaces at the ends aside) lets the guest in');
  // a room hosted with no password lets in a guest who gives one anyway
  const open=connect('/room/new?name=Ed');
  const code2=(await open.event('joined')).code;
  const anyone=connect('/room/'+code2+'?role=guest&pw=whatever');
  check((await anyone.event('start')).opponent==='Ed','an open room takes anyone, password or not');
  for(const p of [looker,host,listing,right,open,anyone])p.ws.close();
}

// a hosted room is a waiting room: seats and observers, the host's start, and observers who come later
async function waitingRoom(){
  const say=(p,m)=>p.ws.send(JSON.stringify(m)),lobby=(p,fits)=>p.next(m=>m.event==='lobby'&&fits(m));
  const seats=m=>m.members.map(x=>x.name+':'+x.seat).join(' ');
  const host=connect('/room/new?lobby=1&clock=1&timer=0&name=Ana&title=Duel&theme=desert&map=Ironwall&blocked=27.29');
  const j=await host.event('joined'),code=j.code;
  check(j.lobby===true,'a host\'s page that knows it gets a waiting room');
  const alone=await lobby(host,()=>true);
  check(alone.title==='Duel'&&alone.map==='Ironwall'&&JSON.stringify(alone.blocked)==='[27,29]'&&seats(alone)==='Ana:w'&&alone.members[0].host&&alone.you===alone.members[0].id,'it shows the title, the map and the host as White: '+JSON.stringify(alone));
  const join=(name,more='')=>connect('/room/'+code+'?role=guest&lobby=1&clock=1&name='+name+more);
  check(!!(await connect('/room/'+code+'?role=guest&name=Old').event('full')),'a page from before waiting rooms is turned away');
  const bo=join('Bo');check(seats(await lobby(bo,m=>m.members.length===2))==='Ana:w Bo:b','the second to come sits as Black');
  const cy=join('Cy');check(seats(await lobby(cy,m=>m.members.length===3))==='Ana:w Bo:b Cy:watch','the third observes');
  const di=join('Di','&watch=1');await lobby(di,m=>m.members.length===4);
  await quiet(300);check(!host.inbox.some(m=>m.event==='start'),'nothing starts by itself');
  // moving
  say(cy,{type:'seat',seat:'b'});say(cy,{type:'seat',seat:'x'});await quiet(200);
  say(bo,{type:'seat',seat:'watch'});await lobby(host,m=>/Bo:watch/.test(seats(m)));
  say(host,{type:'start'});await quiet(300);check(!host.inbox.some(m=>m.event==='start'),'the host can\'t start with a seat empty');
  say(cy,{type:'seat',seat:'b'});const full=await lobby(host,m=>/Cy:b/.test(seats(m)));
  check(seats(full)==='Ana:w Bo:watch Cy:b Di:watch','an observer takes the seat left empty: '+seats(full));
  say(bo,{type:'state',turn:'b'});say(cy,{type:'start'});await quiet(300);
  check(!host.inbox.some(m=>m.type==='state'||m.event==='start'),'nobody but the host starts, and no board is passed on before');
  // on Open Rooms, as the host's page says it stands
  const looker=connect('/rooms');await looker.event('rooms');
  const listing=connect('/rooms/host?code='+code+'&name=Ana&title=Duel');await listing.event('listed');
  say(listing,{type:'status',players:2,watching:2,playing:true});
  const row=(await looker.next(m=>m.event==='rooms'&&m.rooms.some(r=>r.code===code&&r.playing))).rooms.find(r=>r.code===code);
  check(row.players===2&&row.seats===2&&row.watching===2,'Open Rooms shows a room being played: '+JSON.stringify(row));
  looker.ws.close();listing.ws.close();
  // starting
  say(host,{type:'start'});
  const [hs,cs,bs]=await Promise.all([host.event('start'),cy.event('start'),bo.event('start')]);
  check(hs.role==='host'&&hs.opponent==='Cy'&&cs.role==='guest'&&cs.opponent==='Ana'&&bs.role==='watch','each is told their side or that they observe');
  check(bs.sides.w.name==='Ana'&&bs.sides.b.name==='Cy'&&hs.map.theme==='desert'&&hs.map.blocked.length===2,'with the players and the map');
  say(host,{type:'state',turn:'b',n:1});await Promise.all([cy,bo,di].map(p=>p.next(m=>m.n===1)));
  say(cy,{type:'state',turn:'w',n:2});await Promise.all([host,bo,di].map(p=>p.next(m=>m.n===2)));
  say(bo,{type:'state',turn:'b',n:9});say(bo,{type:'seat',seat:'w'});say(bo,{type:'rematch'});await quiet(300);
  check(!host.inbox.concat(cy.inbox).some(m=>m.n===9||m.type==='rematch'),'nothing an observer sends reaches the players');
  // coming late
  const ed=join('Ed'),es=await ed.event('start');
  check(es.role==='watch'&&es.sides.b.name==='Cy','whoever comes later observes');
  const b1=await ed.next(m=>m.type==='state'),b2=await ed.next(m=>m.type==='state');
  check(b1.n===1&&b2.n===2,'and is sent the game as it stands, each side\'s last board in order');
  di.ws.close();await lobby(host,m=>m.members.length===4&&!/Di/.test(seats(m)));
  check(!host.inbox.some(m=>m.event==='left'),'an observer who goes ends nothing');
  say(cy,{type:'state',turn:'w',over:true,n:3});await ed.next(m=>m.n===3);
  say(host,{type:'state',turn:'w',n:4});await ed.next(m=>m.n===4);
  const flo=join('Flo');check((await flo.next(m=>m.type==='state')).n===4,'after a rematch only the new game is sent');
  cy.ws.close();
  const [l1,l2]=await Promise.all([host.event('left'),ed.event('left')]);
  check(l1.name==='Cy'&&l1.seat==='b'&&l2.name==='Cy','everyone is told which player left');
  for(const p of [host,bo,ed,flo])p.ws.close();
  // the host leaving before the match closes the room
  const h2=connect('/room/new?lobby=1&name=Hal&pw=key'),c2=(await h2.event('joined')).code;
  check(!!(await connect('/room/'+c2+'?role=guest&lobby=1').event('password')),'a waiting room keeps its password');
  const ivy=connect('/room/'+c2+'?role=guest&lobby=1&name=Ivy&pw=key');await lobby(ivy,m=>m.members.length===2&&m.locked&&!JSON.stringify(m).includes('key'));
  h2.ws.close();check((await ivy.event('hostleft')).name==='Hal','the host leaving closes the room');
  ivy.ws.close();
}

// three and four players: seats, teams, and playing on when one leaves
// AIs in a waiting room: members whose lines their player's page holds (js/utils/ai-seats.js)
async function aiSeats(){
  const say=(p,m)=>p.ws.send(JSON.stringify(m)),lobby=(p,fits)=>p.next(m=>m.event==='lobby'&&fits(m)),who=m=>m.members.map(x=>x.name+':'+x.seat+(x.ai?':'+x.ai+':'+x.by:'')).join(' ');
  const host=connect('/room/new?lobby=1&big=1&clock=1&timer=45&name=Ana&title=Bots&pw=key'),code=(await host.event('joined')).code;
  check((await lobby(host,()=>true)).ais===true,'the room says it takes AIs');
  const ai=(level,seat,by,more='&pw=key')=>connect('/room/'+code+'?role=guest&lobby=1&big=1&clock=1&name=Me&ai='+level+'&seat='+seat+'&by='+by+more);
  check(!!(await ai('easy','b',1,'').event('password')),'an AI needs the password as anyone does');
  check(!!(await ai('easy','w',1).event('full')),'it can\'t take a seat that is taken');
  check(!!(await ai('easy','watch',1).event('full')),'nor observe');
  check(!!(await ai('easy','r',1).event('full')),'nor sit where there is no seat');
  say(host,{type:'size',size:4});await lobby(host,m=>m.seats.length===4);
  const bo=connect('/room/'+code+'?role=guest&lobby=1&big=1&clock=1&name=Bo&pw=key');await lobby(bo,m=>m.members.length===2);
  const one=ai('hard','u',1);check(who(await lobby(bo,m=>m.members.length===3))==='Ana:w Bo:b Hard AI:u:hard:1','the host adds one where it was asked for, and it is named by its level');
  const two=ai('hard','r',2),full=await lobby(host,m=>m.members.length===4);
  check(/Hard AI 2:r:hard:2/.test(who(full))&&full.ready&&full.members[3].account===null,'a player adds another: '+who(full));
  say(bo,{type:'aiout',id:3});say(bo,{type:'aiout',id:1});await quiet(200);check(!one.inbox.some(m=>m.event==='removed'),'a player can\'t send the host\'s away');
  host.inbox.length=0;say(bo,{type:'aiout',id:4});await two.event('removed');check(who(await lobby(host,m=>m.members.length===3))==='Ana:w Bo:b Hard AI:u:hard:1','but can their own');
  const three=ai('master','r',2);await lobby(host,m=>m.members.length===4);
  host.inbox.length=0;say(host,{type:'aiout',id:(await lobby(bo,m=>/Master/.test(who(m)))).members.find(m=>m.ai==='master').id});await three.event('removed');check(true,'the host can send any away');
  ai('easy','r',1);await lobby(host,m=>/Easy AI:r/.test(who(m)));
  say(host,{type:'start'});const st=await one.event('start');check(st.seat==='u'&&st.sides.r.name==='Easy AI'&&st.sides.r.account===null,'an AI is told of the start as any player');
  check(!!(await ai('easy','b',1).event('full')),'none comes once the match is on');
  bo.ws.close();await one.event('left');check(who(await lobby(one,m=>m.members.length===3)).includes('Ana:w'),'and it sees who is still there');
  host.ws.close();const alone=await lobby(one,m=>m.members.length===2);check(alone.members.every(m=>m.ai),'or that nobody is but AIs: '+who(alone));
  one.ws.close();
}
async function bigRooms(){
  const say=(p,m)=>p.ws.send(JSON.stringify(m)),lobby=(p,fits)=>p.next(m=>m.event==='lobby'&&fits(m));
  const seats=m=>m.members.map(x=>x.name+':'+x.seat).join(' '),teams=m=>JSON.stringify(m.teams);
  const host=connect('/room/new?lobby=1&big=1&clock=1&timer=45&name=Ana&title=Four'),code=(await host.event('joined')).code;
  const join=(name,more='&big=1')=>connect('/room/'+code+'?role=guest&lobby=1&clock=1&name='+name+more);
  check((await lobby(host,()=>true)).teams===null,'a room begins with two seats and no teams');
  check(!!(await join('Old','').event('full')),'a page that knows nothing of such games is turned away');
  const bo=join('Bo');await lobby(bo,m=>m.members.length===2);
  say(bo,{type:'size',size:4});say(host,{type:'size',size:5});say(host,{type:'teams',count:2});await quiet(200);
  say(host,{type:'size',size:4});
  const four=await lobby(host,m=>m.seats.length===4);
  check(four.seats.join('')==='wbru'&&teams(four)==='{"w":1,"b":2,"r":3,"u":4}'&&four.count===4&&!four.ready,'the host makes it four, each their own team: '+JSON.stringify(four));
  const cy=join('Cy');check(seats(await lobby(cy,m=>m.members.length===3))==='Ana:w Bo:b Cy:r','the third to come plays');
  const di=join('Di');check((await lobby(di,m=>m.members.length===4)).ready===true,'with four it can start');
  const ed=join('Ed');check(/Ed:watch/.test(seats(await lobby(ed,m=>m.members.length===5))),'the fifth observes');
  say(host,{type:'teams',count:2});check(teams(await lobby(host,m=>m.teams&&m.count===2))==='{"w":1,"b":2,"r":1,"u":2}','two teams');
  say(bo,{type:'team',seat:'r',team:2});say(bo,{type:'team',seat:'b',team:3});say(ed,{type:'team',seat:'b',team:1});say(bo,{type:'teams',count:3});await quiet(200);
  say(bo,{type:'team',seat:'b',team:1});check(teams(await lobby(host,m=>m.teams&&m.teams.b===1))==='{"w":1,"b":1,"r":1,"u":2}','a player changes only their own team');
  say(di,{type:'team',seat:'u',team:1});check((await lobby(host,m=>m.teams&&m.teams.u===1)).ready===false,'an empty team can\'t start');
  say(host,{type:'start'});await quiet(200);check(!host.inbox.some(m=>m.event==='start'),'nor does it');
  host.inbox.length=0;say(host,{type:'team',seat:'r',team:2});say(host,{type:'team',seat:'u',team:2});const set=await lobby(host,m=>m.ready&&m.teams&&m.teams.u===2);
  // Map Cheat: allowed until the host, and only the host, says no
  check(set.cheat===true,'Map Cheat is allowed at first');
  host.inbox.length=0;say(bo,{type:'cheat',on:false});say(host,{type:'cheat',on:'no'});await quiet(200);check(!host.inbox.some(m=>m.event==='lobby'),'a player can\'t turn it off');
  say(host,{type:'cheat',on:false});check((await lobby(host,()=>true)).cheat===false,'the host can');
  // down to three and up again
  host.inbox.length=0;say(host,{type:'size',size:3});const three=await lobby(host,m=>m.seats.length===3);
  check(/Di:watch/.test(seats(three))&&three.count===3,'with a seat less its player observes');
  host.inbox.length=0;say(host,{type:'size',size:4});await lobby(host,m=>m.seats.length===4);host.inbox.length=0;say(di,{type:'seat',seat:'u'});await lobby(host,m=>m.ready);
  host.inbox.length=0;say(host,{type:'teams',count:2});await lobby(host,m=>m.teams&&m.count===2);
  say(host,{type:'start'});
  const [hs,cs,es]=await Promise.all([host.event('start'),cy.event('start'),ed.event('start')]);
  check(hs.role==='host'&&hs.seat==='w'&&cs.role==='guest'&&cs.seat==='r'&&es.role==='watch'&&cs.sides.u.name==='Di'&&JSON.stringify(cs.teams)==='{"w":1,"b":2,"r":1,"u":2}','each is told their seat, the teams and who plays');
  check(hs.cheat===false&&cs.cheat===false&&es.cheat===false,'the match begins with it off');
  for(const [p,turn,n] of [[host,'b',1],[bo,'r',2],[cy,'u',3]]){say(p,{type:'state',turn,n});await di.next(m=>m.n===n);const c=await di.next(m=>m.event==='clock'&&m.turn===turn);check(c.left>40000,'the clock runs for '+turn);}
  // one leaves: the others play on
  cy.ws.close();const l=await host.event('left');check(l.seat==='r'&&l.name==='Cy','the others are told who left');
  say(di,{type:'state',turn:'w',n:4});await host.next(m=>m.n===4);
  const flo=join('Flo'),fs=await flo.event('start');check(fs.gone.join()==='r','an observer who comes later is told who is gone');
  const late=[];for(let k=0;k<4;k++)late.push((await flo.next(m=>m.type==='state')).n);
  check(late.sort().join()==='1,2,3,4'&&!host.inbox.some(m=>m.event==='hostleft'),'and is sent every side\'s last board');
  host.ws.close();await bo.event('left');bo.ws.close();await di.next(m=>m.event==='left'&&m.seat==='b');
  di.ws.close();check((await ed.next(m=>m.event==='left'&&m.seat==='u')).name==='Di','the last to leave ends the room');
  ed.ws.close();flo.ws.close();await quiet(300);
  check(!!(await join('Gus').event('notfound')),'which is gone then');
}

// ── SIGN-IN ──
// a Firebase-style ID token for the test project, signed with the test key (or a claim changed)
const HTTP=SERVER.replace(/^ws/,'http');
const LOCAL=/^ws:\/\/(127\.0\.0\.1|localhost)[:/]/.test(SERVER+'/');
const TEST_KEY=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','auth-test-key.json'),'utf8')).key;
const b64url=x=>Buffer.from(typeof x==='string'?x:JSON.stringify(x)).toString('base64url');
function idToken(uid,change){
  const now=Math.floor(Date.now()/1000);
  const claims={iss:'https://securetoken.google.com/semuncraft-test',aud:'semuncraft-test',sub:uid,iat:now,exp:now+3600,auth_time:now,...change};
  const signed=b64url({alg:'RS256',kid:TEST_KEY.kid,typ:'JWT'})+'.'+b64url(claims);
  return signed+'.'+crypto.sign('sha256',Buffer.from(signed),crypto.createPrivateKey({key:TEST_KEY,format:'jwk'})).toString('base64url');
}
// the account's own requests, as the page makes them
async function account(method,pathname,token,body,origin){
  const headers={'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  if(origin)headers.Origin=origin;
  const res=await fetch(HTTP+pathname,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  return {status:res.status,headers:res.headers,body:await res.json().catch(()=>null)};
}
async function accounts(){
  // the server names the page's protocol back, and answers the page's questions from its own site only
  const plain=connect('/rooms',['semuncraft']);
  await plain.event('rooms');
  check(plain.ws.protocol==='semuncraft','the server names the protocol the page offered back');
  plain.ws.close();
  const pre=await fetch(HTTP+'/me',{method:'OPTIONS',headers:{Origin:'https://chicago-wongdontrihan.github.io','Access-Control-Request-Method':'GET','Access-Control-Request-Headers':'authorization'}});
  check(pre.status===204&&pre.headers.get('access-control-allow-origin')==='https://chicago-wongdontrihan.github.io'&&/authorization/i.test(pre.headers.get('access-control-allow-headers')||''),
    'the game\'s page may ask with its token (CORS)');
  check((await account('GET','/me',null,undefined,'https://example.com')).status===403,'another site may not ask');
  check((await account('GET','/me')).status===401,'/me without a sign-in is refused');
  const run=Math.random().toString(36).slice(2,7),uidA='test-a-'+run,uidB='test-b-'+run;
  const a=idToken(uidA),b=idToken(uidB);
  check((await account('GET','/me',idToken(uidA,{aud:'semuncraft-other',iss:'https://securetoken.google.com/semuncraft-other'}))).status===401,'another project\'s token is refused');
  check((await account('GET','/me',idToken(uidA,{iat:Math.floor(Date.now()/1000)-7200,exp:Math.floor(Date.now()/1000)-3600}))).status===401,'an expired token is refused');
  check((await account('GET','/me',a.split('.')[0]+'.'+b.split('.')[1]+'.'+a.split('.')[2])).status===401,'a token whose claims were changed is refused');
  if(!LOCAL){
    check((await account('GET','/me',a)).status===401,'a deployed server refuses the test key');
    return;
  }
  // names: one per account, unique whatever the case or spacing, never a guest's or 'Player'
  check((await account('GET','/me',a)).body.name===null,'a new account has no name yet');
  const nameA='Zed '+run;
  check((await account('POST','/me/name',a,{name:'  '+nameA+'  '})).body.name===nameA,'an account takes a name, tidied');
  check((await account('GET','/me',a)).body.name===nameA,'and keeps it');
  const twin=await account('POST','/me/name',b,{name:'zed_'+run.toUpperCase()});
  check(twin.status===200&&twin.body.error==='taken','another account can\'t take it in other letters or spacing');
  for(const bad of ['x','Guest 7','PLAYER','<>'])check((await account('POST','/me/name',b,{name:bad})).body.error==='invalid','not a name an account may take: '+bad);
  check((await account('POST','/me/name',b,{name:'Yan '+run})).body.name==='Yan '+run,'a second account takes a name of its own');
  // an icon from the pool, or none; it goes wherever the account's name does
  const icon=(token,id)=>account('POST','/me/icon',token,{icon:id}).then(r=>r.body);
  check((await account('GET','/me',a)).body.icon===null,'a new account has no icon');
  check((await icon(null,'w-king')).error==='signin','an icon without a sign-in is refused');
  check((await icon(idToken('test-n-'+run),'w-king')).error==='noname','an account without a name can\'t pick an icon');
  for(const bad of ['w-dragon','<img>',7,undefined])check((await icon(a,bad)).error==='invalid','not an icon of the pool: '+bad);
  check((await icon(a,'b-mage')).icon==='b-mage','an account picks an icon');
  check((await account('GET','/me',a)).body.icon==='b-mage','and keeps it');
  check((await icon(b,'w-pip')).icon==='w-pip'&&(await icon(b,null)).icon===null,'an icon can be taken off again');
  // in a room an account's name is the one shown, whatever the page typed; a guest is a guest
  const looker=connect('/rooms');
  await looker.event('rooms');
  const host=connect('/room/new?name=Impostor',['semuncraft','auth.'+a]);
  const {code}=await host.event('joined');
  check(host.ws.protocol==='semuncraft','a signed-in line gets the protocol back too');
  const listing=connect('/rooms/host?code='+code+'&name=Impostor&acct=0&icon=w-king',['semuncraft','auth.'+a]);
  await listing.event('listed');
  const shown=(await looker.next(m=>m.event==='rooms'&&m.rooms.some(r=>r.code===code))).rooms.find(r=>r.code===code);
  check(shown.name===nameA&&shown.account===true&&shown.icon==='b-mage','Open Rooms shows a signed-in host by their account\'s name, marked: '+JSON.stringify(shown));
  const guest=connect('/room/'+code+'?role=guest&acct=1&icon=w-king&name='+encodeURIComponent(nameA));
  const [hs,gs]=await Promise.all([host.event('start'),guest.event('start')]);
  check(gs.opponent===nameA&&gs.opponentAccount===true&&gs.opponentIcon==='b-mage','the guest is told the host\'s account name, marked as an account');
  check(hs.opponent===nameA&&hs.opponentAccount===false&&hs.opponentIcon===null,'a guest typing that name, and acct=1, is still told to the host as a guest');
  for(const p of [looker,host,listing,guest])p.ws.close();
  // campaign and tutorial progress: the best of every device, whatever order it comes in, one account's own
  const syncAll=(token,p)=>account('POST','/me/progress',token,p).then(r=>r.body);
  const sync=async(token,p)=>{const{reset,...rest}=await syncAll(token,p);return rest;};   // without the count of resets
  const same=(got,want,what)=>check(JSON.stringify(got)===JSON.stringify(want),what+': '+JSON.stringify(got));
  same(await sync(a,{stars:[3,1],lessons:['fire'],left:true}),{stars:[3,1],lessons:['fire'],left:true,skills:[],skillsAt:0},'a device\'s progress is kept');
  same(await sync(a,{stars:[1,2,1],lessons:['king','fire'],left:false}),{stars:[3,2,1],lessons:['fire','king'],left:true,skills:[],skillsAt:0},'a second device\'s is put together with it');
  same(await sync(a,{}),{stars:[3,2,1],lessons:['fire','king'],left:true,skills:[],skillsAt:0},'a new device gets the whole, and takes nothing away');
  same(await sync(b,{}),{stars:[],lessons:[],left:false,skills:[],skillsAt:0},'another account has its own');
  same(await sync(b,{stars:[9,-1,'3',2,null],lessons:[7,'<b>','rook'],left:'yes'}),{stars:[0,0,0,2,0],lessons:['rook'],left:false,skills:[],skillsAt:0},'what isn\'t progress is left out');
  same(await sync(b,'x'.repeat(20000)),{error:'toolong'},'too much is refused');
  check((await account('POST','/me/progress',null,{stars:[3]})).status===401,'progress without a sign-in is refused');
  // the skill tree's picks: the newest choice stands whole, a reset too, and an older page changes nothing
  const picks=async(token,p)=>{const r=await sync(token,p);return [r.skills,r.skillsAt];};
  same(await picks(a,{skills:['purse','crown'],skillsAt:1000}),[['purse','crown'],1000],'skill picks are kept');
  same(await picks(a,{skills:['view'],skillsAt:900}),[['purse','crown'],1000],'an older choice does not replace them');
  same(await picks(a,{stars:[1]}),[['purse','crown'],1000],'a page that sends no skills changes none');
  same(await picks(a,{skills:['view'],skillsAt:2000}),[['view'],2000],'a newer choice replaces them whole');
  same(await picks(a,{skills:[],skillsAt:3000}),[[],3000],'so does a reset');
  same(await picks(b,{skills:['purse',7,'<b>','purse'],skillsAt:5}),[['purse'],5],'what isn\'t a skill is left out');
  const ahead=await sync(b,{skills:['crown'],skillsAt:Date.now()+9e9});
  check(ahead.skillsAt<Date.now()+60000&&ahead.skills[0]==='crown','a clock running ahead is held to the server\'s: '+ahead.skillsAt);
  // Reset progress: erased for every device; what a device still has from before doesn't come back
  const empty={stars:[],lessons:[],left:false,skills:[],skillsAt:0};
  await syncAll(a,{stars:[3,3],lessons:['fire'],left:true,skills:['crown'],skillsAt:4000,reset:0});
  same(await syncAll(a,{clear:true}),{...empty,reset:1},'a reset erases the account\'s progress');
  same(await syncAll(a,{stars:[3,3],lessons:['fire'],left:true,skills:['crown'],skillsAt:4000,reset:0}),{...empty,reset:1},'another device\'s from before the reset is left out');
  same(await syncAll(a,{stars:[3],skills:['crown'],skillsAt:4000}),{...empty,reset:1},'an older page\'s too');
  same(await syncAll(a,{stars:[2],lessons:[],left:false,skills:[],skillsAt:0,reset:1}),{...empty,stars:[2],reset:1},'what is earned after it is kept');
  same(await syncAll(a,{stars:[1,1],lessons:['king'],reset:-1}),{...empty,stars:[2,1],lessons:['king'],reset:1},'a guest\'s progress still joins the account');
  same(await syncAll(a,{clear:true}),{...empty,reset:2},'it can be reset again');
  check((await sync(b,{})).skills[0]==='crown','another account\'s stays');
  check((await account('POST','/me/progress',null,{clear:true})).status===401,'a reset without a sign-in is refused');
  // a deleted account's name is free again
  check((await account('POST','/me/delete',a)).body.deleted===true,'an account can be deleted');
  check((await account('GET','/me',a)).body.name===null,'a deleted account has no name');
  same(await sync(a,{}),{stars:[],lessons:[],left:false,skills:[],skillsAt:0},'nor any progress');
  await account('POST','/me/delete',a);
  check((await account('POST','/me/name',b,{name:nameA})).body.name===nameA,'a deleted account\'s name is free again');
  await account('POST','/me/delete',b);
}

// friends: asking, accepting, declining, who is online, invites, and what a deleted or renamed account does
async function friends(){
  const refused=connect('/me/live',['semuncraft']);
  check(await refused.opened().then(()=>false,()=>true),'the friends line needs a sign-in');
  if(!LOCAL)return;
  const run=Math.random().toString(36).slice(2,7);
  const player=async letter=>{
    const token=idToken('fr-'+letter+'-'+run),name=letter+' '+run;
    const noName=letter==='A'?connect('/me/live',['semuncraft','auth.'+token]):null;
    if(noName)check(await noName.opened().then(()=>false,()=>true),'nor can an account without a name use it');
    await account('POST','/me/name',token,{name});
    const live=()=>connect('/me/live?uid=fr-Z-'+run,['semuncraft','auth.'+token]);   // the page's uid must not count
    const line=live();
    const first=await line.event('friends');
    check(!first.friends.length&&!first.incoming.length&&!first.outgoing.length,'a new player has no friends');
    return {token,name,line,live,
      send:m=>line.ws.send(JSON.stringify(m)),
      ask:async m=>{line.ws.send(JSON.stringify(m));return line.event('result');},
      list:fits=>line.next(m=>m.event==='friends'&&fits(m))};
  };
  const a=await player('A'),b=await player('B'),c=await player('C');
  // asking
  check((await a.ask({type:'add',name:'Nobody '+run})).error==='unknown','a name nobody has is unknown');
  check((await a.ask({type:'add',name:a.name})).error==='self','nobody can add themselves');
  check((await a.ask({type:'add',name:b.name.toLowerCase()})).state==='pending','a request goes out, whatever the case typed');
  check((await a.list(m=>m.outgoing.length)).outgoing[0]===b.name,'the asker sees it as sent');
  const asked=await b.list(m=>m.incoming.length);
  check(asked.incoming[0]===a.name&&!asked.friends.length,'the other sees a request, not a friend');
  check(!JSON.stringify(asked).includes('fr-A'),'account IDs are never sent');
  check((await a.ask({type:'accept',name:b.name})).error==='gone','the asker can\'t accept for the other');
  check((await a.ask({type:'invite',name:b.name,code:'ABCDE'})).error==='notfriends','no invites before it is accepted');
  // accepting, and who is online
  check((await b.ask({type:'accept',name:a.name})).state==='friends','accepting makes friends');
  check((await a.list(m=>m.friends.length)).friends[0].status==='online','and each sees the other online');
  await account('POST','/me/icon',a.token,{icon:'w-queen'});
  check((await b.list(m=>m.icons[a.name])).icons[a.name]==='w-queen','a friend\'s new icon is shown at once');
  check((await a.ask({type:'add',name:b.name})).error==='already','a friend can\'t be asked again');
  b.send({type:'busy',busy:true});
  await a.list(m=>m.friends.some(f=>f.status==='playing'));
  check((await a.ask({type:'invite',name:b.name,code:'ABCDE'})).error==='playing','a friend in a match can\'t be invited');
  b.send({type:'busy',busy:false});
  await a.list(m=>m.friends.some(f=>f.status==='online'));
  // inviting into a real room
  const host=connect('/room/new',['semuncraft','auth.'+a.token]);
  const {code}=await host.event('joined');
  const b2=b.live();await b2.event('friends');   // a second page of the same player
  check((await a.ask({type:'invite',name:b.name,code})).state==='invited','a friend online is invited');
  const inv=await b.line.event('invite');
  check(inv.icon==='w-queen','an invite carries the icon');
  check(inv.name===a.name&&inv.code===code&&(await b2.event('invite')).code===code,'on every page they have open, with who and the code');
  c.send({type:'answer',name:a.name,code,join:false});await quiet(200);
  check(!a.line.inbox.some(m=>m.event==='declined'),'nobody else can answer it');
  b.send({type:'answer',name:a.name,code,join:true});
  check((await b2.event('uninvited')).code===code,'their other page drops it once they join');
  const guest=connect('/room/'+code+'?role=guest',['semuncraft','auth.'+b.token]);
  check((await host.event('start')).opponent===b.name&&(await guest.event('start')).opponent===a.name,'and the code seats them together');
  host.ws.close();guest.ws.close();b2.ws.close();
  await a.ask({type:'invite',name:b.name,code});await b.line.event('invite');
  b.send({type:'answer',name:a.name,code,join:false});
  check((await a.line.event('declined')).name===b.name,'Not now reaches the one who asked');
  await a.ask({type:'invite',name:b.name,code});await b.line.event('invite');
  a.send({type:'uninvite'});
  check((await b.line.event('uninvited')).code===code,'an invite taken back disappears');
  // declining: gone for both, no asking again at once, but the one who declined may ask
  await c.ask({type:'add',name:a.name});await a.list(m=>m.incoming.length);
  await a.ask({type:'remove',name:c.name});
  check((await c.ask({type:'add',name:a.name})).error==='wait','someone just turned down can\'t ask again at once');
  check((await a.ask({type:'add',name:c.name})).state==='pending','the one who declined can still ask');
  check((await c.ask({type:'add',name:a.name})).state==='friends','two who asked each other are friends');
  await a.list(m=>m.friends.length===2);
  // rename, going offline, coming back, removing, deleting
  await account('POST','/me/name',b.token,{name:'Bee '+run});
  check(!!await a.list(m=>m.friends.some(f=>f.name==='Bee '+run)),'a renamed friend is still a friend, under the new name');
  await a.ask({type:'invite',name:'Bee '+run,code});await b.line.event('invite');
  b.line.ws.close();
  await a.list(m=>m.friends.some(f=>f.name==='Bee '+run&&f.status==='offline'));
  check((await a.ask({type:'invite',name:'Bee '+run,code})).error==='offline','a friend with the game closed is offline');
  const back=b.live(),kept=await back.event('friends');
  check(kept.friends.length===1&&kept.friends[0].name===a.name,'the list is still there next time');
  await a.ask({type:'remove',name:'Bee '+run});
  check(!!await back.next(m=>m.event==='friends'&&!m.friends.length),'removing a friend removes it for both');
  await account('POST','/me/delete',c.token);
  check(!!await a.list(m=>!m.friends.length),'a deleted account leaves its friends\' lists');
  await Promise.race([c.line.closed,quiet(3000).then(()=>{throw new Error('a deleted account kept its line');})]);
  a.line.ws.send('{bad');a.send({type:'nonsense'});a.line.ws.send('null');
  check((await a.ask({type:'add',name:''})).error==='unknown','nonsense does no harm');
  for(const p of [a,b])await account('POST','/me/delete',p.token);
}

// shared replays (server/utils/replays.js): held under a code for anyone with it, sent to friends only, gone with the account
async function replays(){
  const data='1'+'A'.repeat(50000);
  check((await account('GET','/replay/ABCDEFGH')).status===404,'a code with no replay is not found');
  check((await account('POST','/me/replay',undefined,{data})).status===401,'sharing by a short code needs a sign-in');
  if(!LOCAL)return;
  const run=Math.random().toString(36).slice(2,7),token=l=>idToken('rp-'+l+'-'+run),a=token('A'),b=token('B');
  for(const [t,l] of [[a,'Ra '],[b,'Rb ']])await account('POST','/me/name',t,{name:l+run});
  check((await account('POST','/me/replay',a,{data:'<b>'})).body.error==='invalid','only a packed replay is held');
  const {code}=(await account('POST','/me/replay',a,{data})).body;
  check(/^[A-HJKMNP-Z2-9]{8}$/.test(code),'a shared replay has a code: '+code);
  check((await account('GET','/replay/'+code)).body.data===data,'anyone can fetch it, whole');
  check((await account('POST','/me/progress',a,{x:'y'.repeat(20000)})).status===413,'other requests stay small');
  const A=connect('/me/live',['semuncraft','auth.'+a]),B=connect('/me/live',['semuncraft','auth.'+b]);
  check(Array.isArray((await A.event('friends')).replays)&&!!await B.event('friends'),'the list says the server holds replays');
  const say=async(p,m)=>{p.ws.send(JSON.stringify(m));return p.event('result');};
  check((await say(A,{type:'replay',name:'Rb '+run,code})).error==='notfriends','only friends can be sent one');
  await say(A,{type:'add',name:'Rb '+run});await say(B,{type:'accept',name:'Ra '+run});
  check((await say(A,{type:'replay',name:'Rb '+run,code})).state==='sent','a friend is sent one');
  check((await B.event('replay')).name==='Ra '+run,'and told at once');
  const got=await B.next(m=>m.event==='friends'&&m.replays.length);
  check(got.replays[0].code===code&&got.replays[0].name==='Ra '+run,'and has it on their list');
  B.inbox.length=0;B.ws.send(JSON.stringify({type:'replay-drop',code}));
  check(!(await B.event('friends')).replays.length,'until they take it off');
  await account('POST','/me/delete',a);
  check((await account('GET','/replay/'+code)).status===404,'a deleted account leaves no replays');
  await account('POST','/me/delete',b);A.ws.close();B.ws.close();
}

// a room in real time (server/utils/realtime.js): orders stamped and in the order they came, the referee's boards for
// everyone, the beat, and another referee when that page goes
async function realTime(){
  const say=(p,m)=>p.ws.send(JSON.stringify(m)),lobby=(p,fits)=>p.next(m=>m.event==='lobby'&&fits(m)),Q='&lobby=1&clock=1&big=1';
  const host=connect('/room/new?timer=45&name=Ana&rt=1'+Q),code=(await host.event('joined')).code;
  check((await lobby(host,()=>true)).pace===0,'a room is in turns until its host says otherwise');
  const old=connect('/room/'+code+'?role=guest&name=Old'+Q);
  check((await lobby(host,m=>m.members.length===2)).pace===undefined,'real time isn\'t offered with an older page in the room');
  say(host,{type:'pace',secs:4});await quiet(200);check(!host.inbox.some(m=>m.pace),'nor taken');
  old.ws.close();await lobby(host,m=>m.members.length===1);
  const join=n=>connect('/room/'+code+'?role=guest&rt=1&name='+n+Q),bo=join('Bo');await lobby(bo,()=>true);
  say(bo,{type:'pace',secs:4});say(host,{type:'pace',secs:3});say(host,{type:'pace',secs:4});
  check((await lobby(bo,m=>m.pace)).pace===4&&!host.inbox.some(m=>m.pace===3),'only the host sets it, to a pace there is');
  check(!!(await connect('/room/'+code+'?role=guest&name=Old'+Q).event('full')),'an older page is turned away from it');
  say(host,{type:'size',size:3});const cy=join('Cy');await lobby(cy,m=>m.members.length===3);
  const di=join('Di');await lobby(di,m=>m.members.length===4);
  say(host,{type:'start'});
  const st=await Promise.all([host,bo,cy,di].map(p=>p.event('start')));
  check(st.every(m=>m.pace===4&&m.timer===0&&m.at>0)&&st.map(m=>m.referee).join()==='true,false,false,false','the start tells the pace, and one page that it referees');
  // orders go to the referee alone, stamped by the server whatever they claim
  say(bo,{type:'order',k:'skip',id:1,by:'w',at:5});say(cy,{type:'order',k:'skip',id:2});say(host,{type:'order',k:'skip',id:3});say(di,{type:'order',k:'skip',id:4});
  const got=[];for(let i=0;i<3;i++)got.push(await host.next(m=>m.type==='order'));
  check(got.map(o=>o.by+o.id).sort().join()==='b1,r2,w3'&&got.every((o,i)=>o.at>1e12&&(!i||o.at>=got[i-1].at)),'every order comes with its side and time, the host\'s too: '+JSON.stringify(got));
  await quiet(200);check(![host,bo,cy,di].some(p=>p.inbox.some(m=>m.type==='order')),'an observer\'s is dropped, and nobody else is sent any');
  // boards
  say(bo,{type:'state',turn:'b',x:'forged'});say(host,{type:'state',turn:'w',x:1});
  const boards=await Promise.all([host,bo,cy,di].map(p=>p.next(m=>m.type==='state')));
  check(boards.every(b=>b.x===1),'the referee\'s boards reach everyone, its own page too, and nobody else\'s do');
  const t0=Date.now();
  say(host,{type:'rtno',to:'r',id:2,why:'taken'});check((await cy.next(m=>m.type==='rtno')).id===2&&!bo.inbox.some(m=>m.type==='rtno'),'a refusal goes to the one it is for');
  const late=join('Ed');check((await late.event('start')).role==='watch'&&(await late.next(m=>m.type==='state')).x===1,'who comes later observes, from the last board');
  await host.event('beat',6000);const one=Date.now()-t0;await host.event('beat',6000);const two=Date.now()-t0;
  check(one>3500&&one<5000&&two-one>3500&&two-one<4500,'the beat comes every 4 seconds: '+one+', '+(two-one));
  check(!bo.inbox.some(m=>m.event==='beat'),'to the referee alone');
  // the host goes
  host.ws.close();
  check((await bo.event('referee')).at>0,'another page is named referee');
  check((await cy.event('left')).seat==='w'&&!cy.inbox.some(m=>m.event==='referee'),'the others are told who left');
  await bo.event('beat',6000);
  say(bo,{type:'state',over:true});await cy.next(m=>m.over);await quiet(4600);
  check(!bo.inbox.some(m=>m.event==='beat'),'no beat once the game is over');
  say(cy,{type:'rematch'});check((await bo.next(m=>m.type==='rematch')).at>0,'a rematch is asked of the referee');
  [bo,cy,di,late].forEach(p=>p.ws.close());
}

// the turn clock: short turns are only given by `wrangler dev --var TEST_TIMERS:1`; elsewhere this checks
// the choice and the first countdown
async function turnClock(){
  const seat=async(hostQuery,guestQuery)=>{
    const host=connect('/room/new?'+hostQuery),{code}=await host.event('joined');
    const guest=connect('/room/'+code+'?role=guest'+guestQuery);
    const [hs,gs]=await Promise.all([host.event('start'),guest.event('start')]);
    check(hs.timer===gs.timer,'both are told the same timer');
    return {host,guest,timer:hs.timer,send:(p,m)=>p.ws.send(JSON.stringify(m)),end:()=>{host.ws.close();guest.ws.close();}};
  };
  const state=(turn,over)=>({type:'state',turn,over:!!over});
  const choices=async()=>{
    for(const [q,g,want,what] of [['clock=1&timer=90','&clock=1',90,'a host picks 90'],['clock=1','&clock=1',45,'45 unless the host says'],
      ['clock=1&timer=0','&clock=1',0,'a host may turn it off'],['clock=1&timer=7777','&clock=1',45,'an odd number gets 45'],
      ['clock=1&timer=45','',0,'none with an older page'],['timer=45','&clock=1',0,'none for an older host']]){
      const m=await seat(q,g);check(m.timer===want,what+': '+m.timer);
      m.send(m.host,state('w'));await m.guest.next(x=>x.type==='state');
      if(want){const c=await m.guest.event('clock');check(c.turn==='w'&&c.left>(want-2)*1000&&c.left<=want*1000,'White is timed first, in full: '+c.left);}
      else{await quiet(200);check(!m.guest.inbox.some(x=>x.event==='clock'),'no timer, no countdown');}
      m.end();
    }
  };
  const probe=await seat('clock=1&timer=1','&clock=1'),short=probe.timer===1;probe.end();
  const plays=async()=>{   // turns pass, a played turn stops the clock, a decided game too, a rematch starts it
    const m=await seat('clock=1&timer=2','&clock=1');
    m.send(m.host,state('w'));await m.host.event('clock');
    m.send(m.guest,{type:'acted'});await quiet(200);
    check(!m.host.inbox.some(x=>x.event==='clock'),'the player waiting can\'t stop the clock');
    m.send(m.host,{type:'acted'});
    const stopped=await m.guest.next(x=>x.event==='clock'&&x.left===null);
    check(stopped.turn==='w'&&stopped.left===null,'a played turn stops the clock');
    check(!m.guest.inbox.some(x=>x.type==='acted'),'that is not passed on to the other player');
    await quiet(4200);
    check(!m.host.inbox.concat(m.guest.inbox).some(x=>x.event==='timeup'),'a long volley is not a miss');
    m.send(m.host,state('b'));
    const up=await m.guest.event('timeup');
    check(up.turn==='b'&&up.missed===1&&up.of===3,'Black runs out of time: '+JSON.stringify(up));
    m.send(m.guest,{type:'acted',skipped:true});m.send(m.guest,state('w'));
    await quiet(100);m.send(m.host,{type:'acted'});m.send(m.host,state('b'));
    check((await m.guest.event('timeup')).missed===2,'a second miss in a row counts on');
    m.send(m.guest,{type:'acted',skipped:true});m.send(m.guest,state('w'));
    await quiet(100);m.send(m.host,{type:'acted'});m.send(m.host,state('b'));
    await quiet(100);m.send(m.guest,{type:'acted'});m.send(m.guest,state('w'));   // plays in time
    await quiet(100);m.send(m.host,{type:'acted'});m.send(m.host,state('b'));
    check((await m.guest.event('timeup')).missed===1,'a turn played in time clears the misses');
    m.send(m.guest,state('w',true));await quiet(4000);
    check(!m.host.inbox.some(x=>x.event==='timeup'&&x.turn==='w'),'a decided game is not timed');
    m.host.inbox.length=0;m.send(m.host,state('w'));
    check((await m.host.event('clock')).turn==='w','a rematch is timed again');
    m.end();
  };
  const asleep=async()=>{  // a page that never answers loses; then a rematch counts from nothing
    const m=await seat('clock=1&timer=1','&clock=1');
    m.send(m.host,state('w'));
    const [a,b]=await Promise.all([m.host.event('forfeit',12000),m.guest.event('forfeit',12000)]);
    check(a.loser==='w'&&b.loser==='w','three misses in a row lose the game');
    check(m.guest.inbox.filter(x=>x.event==='timeup').length===2,'after two warnings');
    m.host.inbox.length=0;m.send(m.host,state('w'));
    check((await m.host.event('timeup')).missed===1,'a rematch starts with no misses');
    m.guest.ws.close();await m.host.event('left');m.host.inbox.length=0;await quiet(3000);
    check(!m.host.inbox.some(x=>x.event==='timeup'),'the clock goes when a player leaves');
    m.host.ws.close();
  };
  await Promise.all([choices(),...(short?[plays(),asleep()]:[])]);
  if(!short)console.log('(short turns not tested: the server was not started with TEST_TIMERS)');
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
// comments to the developer (server/utils/comments.js): last but one, since only four a minute are taken from here
async function comments(){
  // reading them: the account in the table comment_reader only. For the second half, once on this wrangler dev, in server/:
  //   wrangler d1 execute semuncraft-comments --local --command "CREATE TABLE IF NOT EXISTS comment_reader (name TEXT NOT NULL, uid TEXT); INSERT INTO comment_reader (name) VALUES ('Reader Test')"
  const boss=idToken('test-reader'),other=idToken('com-other');
  await account('POST','/me/name',boss,{name:'Reader Test'});
  check((await account('GET','/comments')).status===401,'a guest may not read the comments');
  const no=await account('GET','/comments',other);
  check(no.status===403&&!no.body.comments,'nor may another account');
  check(!(await account('GET','/me',other)).body.reader,'which is not told it could');
  const me=(await account('GET','/me',boss)).body;
  if(!me.reader)console.log('note: no comment_reader here, so reading them was not tried');
  else{
    check(Array.isArray((await account('GET','/comments',boss)).body.comments),'the developer\'s account reads them');
    await account('POST','/me/name',boss,{name:'Reader Moved'});await account('POST','/me/name',other,{name:'Reader Test'});
    check((await account('GET','/comments',other)).status===403,'taking the developer\'s old name does not open them');
    check((await account('GET','/comments',boss)).status===200,'and the developer still reads them under a new one');
    await account('POST','/me/delete',other);await account('POST','/me/name',boss,{name:'Reader Test'});
  }
  const send=(body,token,origin)=>account('POST','/comment',token,body,origin);
  const run=crypto.randomBytes(3).toString('hex'),a=idToken('com-'+run),name='Com '+run;
  await account('POST','/me/name',a,{name});
  check((await send({words:'   '})).body.error==='empty','a comment of nothing is refused');
  check((await send({words:'x'.repeat(1001)})).body.error==='toolong','and one that is too long');
  const res=await send({words:'Hello '+run+'\nsecond line',name:'Me',version:'v'},undefined,'https://chicago-wongdontrihan.github.io');
  check(res.body.sent===true&&res.headers.get('access-control-allow-origin')==='https://chicago-wongdontrihan.github.io','a guest\'s comment is taken, and the game\'s page may read the answer');
  check((await send({words:'Signed '+run,name:'Someone else'},a)).body.sent===true,'and a signed-in player\'s');
  check((await send({words:'again'})).body.error==='soon','a fifth within a minute has to wait');
  check((await send({words:'x'},undefined,'https://example.com')).status===403,'another site may not send any');
  check((await account('POST','/me/delete',a)).body.deleted,'an account with a comment can be deleted');
}
// time played, and the developer's list of players (server/utils/playtime.js); like comments(), the second half needs a comment_reader
async function playersList(){
  const boss=idToken('test-reader'),run=crypto.randomBytes(3).toString('hex'),a=idToken('time-'+run),name='Time '+run;
  check((await account('GET','/players')).status===401,'a guest may not see the players');
  const no=await account('GET','/players',a);
  check(no.status===403&&!no.body.players,'nor may another account');
  await account('POST','/me/name',a,{name});
  const send=played=>account('POST','/me/progress',a,{stars:[3,2],lessons:['basics'],played});
  const got=(await send(100)).body;
  check(got.stars&&got.stars[1]===2&&got.played===undefined,'progress sent with time played is answered as before');
  await send(5000);                                  // moments later: no more than has gone by, and a little
  for(const bad of [-50,'60',1.5,null])await send(bad);
  await account('POST','/me/name',boss,{name:'Reader Test'});
  const list=await account('GET','/players',boss);
  if(list.status===403){console.log('note: no comment_reader here, so the list of players was not tried');await account('POST','/me/delete',a);return;}
  const me=list.body.players.find(p=>p.name===name);
  check(!!me&&me.stars[0]===3&&me.lessons[0]==='basics'&&me.since>0,'the developer sees a player and their progress');
  check(!!me&&me.secs>=100&&me.secs<=140,'and the time played, no more than can have gone by ('+(me&&me.secs)+')');
  check(list.body.total>=list.body.players.length&&!JSON.stringify(list.body).includes('time-'+run),'without anybody\'s account ID');
  await account('POST','/me/delete',a);
  check(!(await account('GET','/players',boss)).body.players.some(p=>p.name===name),'a deleted account is off the list');
}
// online matches saved for the developer (server/utils/matches.js): only when both players agreed, and only for the developer
async function savedMatches(){
  const boss=idToken('test-reader'),run=crypto.randomBytes(3).toString('hex'),a=idToken('match-'+run),name='Mat '+run,guest='Gus '+run;
  const data=n=>'0'+Buffer.from(JSON.stringify({run,n,pad:'x'.repeat(40)})).toString('base64url');
  check((await account('GET','/matches')).status===401,'a guest may not see the matches');
  const no=await account('GET','/matches',a);
  check(no.status===403&&!no.body.matches,'nor may another account');
  check((await account('GET','/matches/1',a)).status===403,'nor one of them');
  const pre=await fetch(HTTP+'/matches/1',{method:'OPTIONS',headers:{Origin:'https://chicago-wongdontrihan.github.io'}});
  check(pre.status===204,'the game\'s page may ask for one (CORS)');
  await account('POST','/me/name',a,{name});
  const send=(p,n,more)=>p.ws.send(JSON.stringify({type:'match-save',data:data(n),win:'w',turns:12,theme:'desert',...more}));
  const signed=['semuncraft','auth.'+a];
  // Find Match's kind of room; White signed in, Black a guest
  const pair=async(hostMore,guestMore)=>{
    const host=connect('/room/new?name=Nobody&uid=forged'+hostMore,signed),{code}=await host.event('joined');
    const other=connect('/room/'+code+'?role=guest&name='+encodeURIComponent(guest)+guestMore);
    const starts=await Promise.all([host.event('start'),other.event('start')]);
    return {host,other,saves:starts.map(s=>s.saves)};
  };
  const both=await pair('&save=1','&save=1');
  check(both.saves.every(s=>s===true),'both agreed: both are told the match is to be saved');
  send(both.host,'both');send(both.host,'twice');
  await quiet(300);
  check(!both.other.inbox.some(m=>m.type==='match-save'),'the other player is not sent the saved match');
  const one=await pair('&save=1','');
  check(one.saves.every(s=>!s),'one did not agree: neither page is to send it');
  send(one.host,'one');
  const neither=await pair('','');send(neither.host,'neither');
  // a waiting room: White leaves, and Black sends it after the room has forgotten the match
  const h=connect('/room/new?lobby=1&save=1&name=Hana'+run,['semuncraft']),{code}=await h.event('joined');
  const g=connect('/room/'+code+'?role=guest&lobby=1&save=1',signed);await g.event('joined');
  const w=connect('/room/'+code+'?role=guest&lobby=1&save=1&watch=1');await w.event('joined');
  h.ws.send(JSON.stringify({type:'start'}));
  const started=await g.event('start');await w.event('start');
  check(started.saves===true,'a hosted match is saved too');
  send(w,'watcher');
  h.ws.close();await g.event('left');
  send(g,'left',{win:'b',turns:-4,theme:'moon'});send(both.host,'bad',{data:'<b>'});
  await quiet(500);
  for(const p of [both.host,both.other,one.host,one.other,neither.host,neither.other,g,w])p.ws.close();
  await account('POST','/me/name',boss,{name:'Reader Test'});
  const list=await account('GET','/matches',boss);
  if(list.status===403){console.log('note: no comment_reader here, so the list of matches was not tried');await account('POST','/me/delete',a);return;}
  const mine=list.body.matches.filter(m=>m.w===name||m.b===name);
  check(mine.length===2,'only the matches both agreed to are kept, each once ('+mine.length+')');
  const [late,first]=mine;
  check(first&&first.w===name&&!first.wGuest&&first.b===guest&&first.bGuest&&first.win==='w'&&first.turns===12&&first.theme==='desert','under the names the server knows: '+JSON.stringify(first));
  check(late&&late.b===name&&late.w==='Hana'+run&&late.win==='b'&&late.turns===1&&late.theme==='forest','and one sent after the other left, tidied: '+JSON.stringify(late));
  check(!/match-|forged|"data"/.test(JSON.stringify(list.body)),'the list has no account IDs and no games');
  check((await account('GET','/matches/'+first.id,boss)).body.data===data('both'),'the developer reads one');
  check((await account('GET','/matches/999999999',boss)).status===404,'one that is not there is gone');
  await account('POST','/me/delete',a);
  check(!(await account('GET','/matches',boss)).body.matches.some(m=>m.w===name||m.b===name),'deleting an account deletes its matches');
}
async function origins(){
  check(await upgradeStatus('https://example.com')===403,'another site is refused');
  check(await upgradeStatus('https://chicago-wongdontrihan.github.io')===101,'the GitHub Pages site may connect');
  check(await upgradeStatus('http://127.0.0.1:8765')===101,'a local preview may connect');
}

(async()=>{
  for(const [name,t] of [['invite and join',inviteAndJoin],['wrong code',wrongCode],['find match',findMatch],['open rooms',openRooms],['room passwords',lockedRooms],['real time',realTime],['waiting room',waitingRoom],['three and four',bigRooms],['AI seats',aiSeats],['accounts',accounts],['friends',friends],['replays',replays],['saved matches',savedMatches],['turn clock',turnClock],['players',playersList],['comments',comments],['origins',origins]]){
    try{await t();}catch(e){failures++;console.log('FAIL',name+':',e.message);}
  }
  console.log((failures?failures+' of ':'all ')+checks+' checks'+(failures?' failed':' passed')+' against '+SERVER);
  process.exit(failures?1:0);
})();
