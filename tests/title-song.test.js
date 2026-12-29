// The title song as written: every part fills its bars, the melody sits on its chords, and it loops without a gap:
// node tests/title-song.test.js
'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const box=vm.createContext({console});
for(const f of ['js/music.js','js/utils/title-song.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),box);
const run=s=>vm.runInContext(s,box);
const parts=run('TITLE_PARTS'),chords=run('TITLE_CHORDS'),semis=run('titleSemis'),BAR=run('TITLE_BAR');

ok('each part has a chord for every bar, a melody of exactly its length, and drums that exist',()=>{
  for(const p of parts){
    assert.strictEqual(p.chords.length,p.bars,p.name);
    assert.strictEqual(p.notes.reduce((s,[,len])=>s+len,0),p.bars*BAR,p.name);
    assert(run('TITLE_LEADS')[p.lead],p.lead);
    for(const bar of run('TITLE_DRUMS')[p.drums])for(const [at,hit,v] of bar)
      assert(run('TITLE_HITS')[hit]&&at>=0&&at<BAR&&v>0&&v<=1,p.name+' '+hit+' '+at);
  }
});
ok('every held note (a dotted quarter or longer) belongs to the chord under it',()=>{
  for(const p of parts){
    let pos=0;
    for(const [deg,len] of p.notes){
      const names=[].concat(p.chords[Math.floor(pos/BAR)]),name=names[Math.floor((pos%BAR)/BAR*names.length)];
      if(deg!==null&&len>=3)assert(chords[name].notes.some(c=>(c-semis(deg))%12===0),`${p.name}: degree ${deg} at ${pos} over ${name}`);
      pos+=len;
    }
  }
});
ok('the song is whole steps long, and the steps follow each other to the end of the last part',()=>{
  const bars=parts.reduce((s,p)=>s+p.bars,0),steps=run('MEDIEVAL_TUNES.title.steps');
  assert.strictEqual(steps*run('TITLE_STEP'),bars);
  const last=run(`titlePart(${bars-1})`);
  assert.strictEqual(last.part,parts[parts.length-1]);
  assert.strictEqual(last.bar,last.part.bars-1);
});
console.log(n+' tests passed');
