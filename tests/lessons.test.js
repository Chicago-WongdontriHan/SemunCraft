// The tutorial's lessons (js/utils/lessons.js): short, and laid out on boards that can hold them. Run: node tests/lessons.test.js
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'../js/utils/lessons.js'),'utf8').replace(/\r/g,'');
const box=vm.createContext({});
vm.runInContext(src+'\nthis.L=TUT_LESSONS;this.G=TUT_GROUPS;',box);
const {L,G}=box;
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const words=t=>t.replace(/<[^>]+>/g,' ').trim().split(/\s+/).length;
ok('the first battle is one board of six steps, and a practice board has three at most',()=>{
  assert.strictEqual(L[0].id,'first');assert.strictEqual(L[0].stages.length,1);assert.strictEqual(L[0].stages[0].prompts.length,6);
  for(const l of L.slice(1))assert(l.stages[0].prompts.length<=3&&!l.stages[0].check,l.id);
});
ok('whatever a step says is 15 words at most, and a challenge 20',()=>{
  const said=src.split('\n').filter(x=>/guide:|gWalk|gSkip|text:/.test(x)&&!/^\s*(\/\/|check:|text:|hint:)/.test(x)).flatMap(x=>x.match(/'[^'\n]*[.!?]'/g)||[]).map(x=>x.slice(1,-1));
  assert(said.length>50,said.length+' found');
  for(const t of said)assert(words(t)<=15,words(t)+' words: '+t);
  for(const l of L)if(l.stages[1])assert(words(l.stages[1].check.text)<=20,l.id+': '+words(l.stages[1].check.text));
});
ok('every lesson is on a page, under an id an account can keep',()=>{
  assert.strictEqual(new Set(L.map(l=>l.id)).size,L.length);
  for(const l of L)assert(/^[a-z0-9-]{1,20}$/i.test(l.id)&&(l.group==='first'||G.some(g=>g.lessons.includes(l))),l.id);
  for(const id of ['attack','health','masonry','deepMine','longStride','farSight','doubleMove'])assert(G[2].lessons.some(l=>l.id===id),'no board for '+id);
});
ok('pieces stand on the board, one to a free square',()=>{
  for(const l of L)for(const st of l.stages){
    const b=st.board,all=[...st.white,...st.black].map(p=>[p.r,p.c]).concat(b.obstacles||[]);
    for(const[r,c]of all.concat(b.tiles||[]))assert(r>=0&&r<b.rows&&c>=0&&c<b.cols,l.id+' '+r+','+c);
    assert.strictEqual(new Set(all.map(String)).size,all.length,l.id+': two on one square');
  }
});
ok('a challenge has a name, a turn limit and a hint',()=>{
  const c=L.filter(l=>l.stages[1]);assert.strictEqual(c.length,11);
  for(const l of c){const s=l.stages[1];assert(s.title&&s.check.turnLimit&&s.check.hint,l.id);}
});
console.log(n+' tests passed');
