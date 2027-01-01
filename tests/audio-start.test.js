// The music on a phone: every touch lets held-back audio go, the first one and any after the phone
// has taken the sound away again. Run: node tests/audio-start.test.js
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
function app(){
  const on={},listen=(e,f)=>(on[e]=on[e]||[]).push(f);
  const w={now:1000,touch:false,ctx:null,stops:0};
  const param=()=>({value:0,setTargetAtTime(){}});
  class AudioContext{
    constructor(){this.state='suspended';this.currentTime=0;w.ctx=this;}
    createGain(){return {gain:param(),connect(){}};}
    resume(){if(!w.touch)return Promise.reject(new Error('not allowed'));this.state='running';return Promise.resolve();}
    suspend(){w.stops++;this.state='suspended';return Promise.resolve();}
  }
  const document={visibilityState:'visible',addEventListener:listen,removeEventListener(e,f){on[e]=(on[e]||[]).filter(g=>g!==f);}};
  const box=vm.createContext({window:{AudioContext,addEventListener:listen},document,performance:{now:()=>w.now},setTimeout,console});
  vm.runInContext('function startBgm(){bgmPlaying=true;getAudioCtx();}\n'+fs.readFileSync(path.join(__dirname,'../js/audio.js'),'utf8'),box);
  // `counts`: whether the phone takes this event as a real touch
  w.fire=(e,counts=true)=>{w.touch=counts;(on[e]||[]).slice().forEach(f=>f({}));w.touch=false;};
  box.bgmAutoStart();
  return w;
}
let a=app();
assert.equal(a.ctx.state,'suspended');
a.fire('touchstart',false);assert.equal(a.ctx.state,'suspended');
a.fire('touchend');assert.equal(a.ctx.state,'running','a tap with no click starts the music');
for(const state of ['suspended','interrupted']){
  a.ctx.state=state;a.fire('visibilitychange',false);assert.equal(a.ctx.state,state);
  a.fire('touchend');assert.equal(a.ctx.state,'running','the first touch after coming back: '+state);
}
// running, but the clock stands still: freed by a touch; a clock that moves is left alone
a=app();a.fire('touchend');a.now+=1000;a.fire('touchend');
assert.equal(a.stops,1);assert.equal(a.ctx.state,'running');
a.now+=1000;a.ctx.currentTime=1;a.fire('touchend');assert.equal(a.stops,1);
console.log('audio start: all passed');
