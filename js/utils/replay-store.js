// ── REPLAYS: KEEPING AND SHARING THEM ────────────────────────────────────────
// On this device, in the browser's own database (IndexedDB: replays are too big for localStorage): the latest
// REPLAY_RECENT games by themselves, the oldest making room for the newest, and up to REPLAY_KEPT that the player
// marked to keep, which stay until deleted. Each is one record: what the list shows, and the replay packed (data).
// Packed, a replay is its JSON compressed and written in letters a link can carry: '1' and gzip, or '0' and plain where
// the browser can't compress. A link carries the whole game after its # (which browsers send to no server), so it works
// for anyone, signed in or not. Signed-in players get a short link and can send one to a friend, once the match server
// says it can hold them (server/utils/replays.js; `replays` in its friends list).
const REPLAY_RECENT=50,REPLAY_KEPT=100;
let replayDb=null,replayMemory=null;   // memory: where there is no database (some private windows), for this visit only

function replayOpenDb(){
  if(!replayDb)replayDb=new Promise((ok,no)=>{
    const q=indexedDB.open('semuncraft-replays',1);
    q.onupgradeneeded=()=>q.result.createObjectStore('replays',{keyPath:'id'});
    q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);
  });
  return replayDb;
}
async function replayDo(mode,work){
  if(!replayMemory)try{
    const db=await replayOpenDb();
    return await new Promise((ok,no)=>{
      const tx=db.transaction('replays',mode),q=work(tx.objectStore('replays'));
      tx.oncomplete=()=>ok(q&&q.result);tx.onerror=tx.onabort=()=>no(tx.error);
    });
  }catch(e){if(mode==='readonly')replayMemory=new Map();else throw e;}
  const m=replayMemory,q=work({getAll:()=>({result:[...m.values()]}),get:id=>({result:m.get(id)}),put:x=>{m.set(x.id,x);},delete:id=>{m.delete(id);}});
  return q&&q.result;
}
async function replayAll(){return (await replayDo('readonly',s=>s.getAll())).sort((a,b)=>b.at-a.at);}
function replayGet(id){return replayDo('readonly',s=>s.get(id));}
function replayDelete(id){return replayDo('readwrite',s=>{s.delete(id);});}

// what the list shows of a replay, with the replay packed
async function replayRecord(r,kept){
  return {id:r.id,at:r.at,me:r.me,w:r.w,b:r.b,win:r.win,turns:r.turns,theme:r.theme,kept:!!kept,data:await replayPack(r)};
}
// one that is there already keeps its mark
async function replaySave(r,kept){
  const was=await replayGet(r.id);
  const rec=await replayRecord(r,kept||was&&was.kept);
  await replayDo('readwrite',s=>{s.put(rec);});
  await replayTrim();
  return rec;
}
async function replayTrim(){
  const old=(await replayAll()).filter(r=>!r.kept).slice(REPLAY_RECENT);
  if(old.length)await replayDo('readwrite',s=>{old.forEach(r=>s.delete(r.id));});
}
// mark one to keep, or not: false when a hundred are kept already
async function replayKeep(id,on){
  const all=await replayAll(),rec=all.find(r=>r.id===id);
  if(!rec)return false;
  if(on&&!rec.kept&&all.filter(r=>r.kept).length>=REPLAY_KEPT)return false;
  rec.kept=on;
  await replayDo('readwrite',s=>{s.put(rec);});
  if(!on)await replayTrim();
  return true;
}

// ── PACKING ──────────────────────────────────────────────────────────────────
const REPLAY_MAX_PACKED=400000,REPLAY_MAX_OPEN=6000000;   // letters packed, bytes unpacked: far above any real game
function replayLetters(bytes){
  let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function replayBytes(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));}
async function replayPump(bytes,stream,most){
  const writer=stream.writable.getWriter();
  writer.write(bytes).catch(()=>{});writer.close().catch(()=>{});
  const reader=stream.readable.getReader(),parts=[];let size=0;
  for(;;){
    const {done,value}=await reader.read();if(done)break;
    size+=value.length;if(size>most){reader.cancel().catch(()=>{});throw new Error('too big');}
    parts.push(value);
  }
  const out=new Uint8Array(size);let at=0;for(const p of parts){out.set(p,at);at+=p.length;}
  return out;
}
async function replayPack(r){
  const plain=new TextEncoder().encode(JSON.stringify(r));
  if(typeof CompressionStream==='undefined')return '0'+replayLetters(plain);
  return '1'+replayLetters(await replayPump(plain,new CompressionStream('gzip'),REPLAY_MAX_OPEN));
}
// the replay in a packed text, gone over (replayCheck); null if it isn't one
async function replayUnpack(data){
  try{
    data=String(data).trim();
    if(data.length>REPLAY_MAX_PACKED||!/^[01][\w-]+$/.test(data))return null;
    let bytes=replayBytes(data.slice(1));
    if(data[0]==='1')bytes=await replayPump(bytes,new DecompressionStream('gzip'),REPLAY_MAX_OPEN);
    return replayCheck(JSON.parse(new TextDecoder().decode(bytes)));
  }catch(e){return null;}
}

// ── SHARING ──────────────────────────────────────────────────────────────────
function replayPageLink(){
  const u=new URL(location.href),server=u.searchParams.get('server');
  u.search='';u.hash='';
  if(server)u.searchParams.set('server',server);
  return u;
}
const replayLongLink=data=>replayPageLink()+'#replay='+data;
function replayServed(){return !!(frOn()&&frList&&frList.replays);}   // the match server holds replays, and you are signed in
const replayCodes=new Map();   // each one is sent up once a visit
// a short code for it on the match server, or null
async function replayUpload(rec){
  if(!replayServed())return null;
  if(!replayCodes.has(rec.id)){
    const res=await acctRequest('POST','/me/replay',{data:rec.data});
    if(!res||!res.ok||!res.body.code)return null;
    replayCodes.set(rec.id,res.body.code);
  }
  return replayCodes.get(rec.id);
}
async function replayLink(rec){
  const code=await replayUpload(rec);
  if(!code)return replayLongLink(rec.data);
  const u=replayPageLink();u.searchParams.set('replay',code);
  return u.toString();
}
async function replayFetch(code){
  try{
    const res=await fetch(acctHttp()+'/replay/'+encodeURIComponent(code));
    return res.ok?(await res.json()).data:null;
  }catch(e){return null;}
}
