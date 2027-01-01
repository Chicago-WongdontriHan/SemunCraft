// The tutorial's lessons (js/utils/lessons.js): short, and laid out on boards that can hold them. Run: node tests/lessons.test.js
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'../js/utils/lessons.js'),'utf8').replace(/\r/g,'');
const box=vm.createContext({});
vm.runInContext(src+'\nthis.L=TUT_LESSONS;this.G=TUT_GROUPS;',box);
const {L,G}=box;
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const words=t=>t.replace(/<[^>]+>/g,' ').trim().split(/\s+/).length;
ok('the first battle is one board of seven steps, and a practice board has three at most',()=>{
  assert.strictEqual(L[0].id,'first');assert.strictEqual(L[0].stages.length,1);assert.strictEqual(L[0].stages[0].prompts.filter(p=>!p.opening).length,7);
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
  for(const id of ['attack','health','masonry','deepMine','longStride','farSight','doubleMove'])assert(G[3].lessons.some(l=>l.id===id),'no board for '+id);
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
ok('on a board with fog nobody of Black\'s is in sight at the start',()=>{
  let fogs=0;
  for(const l of L)for(const st of l.stages)if(st.board.fog){
    fogs++;
    for(const b of st.black)for(const w of st.white){
      const r=Math.abs(b.r-w.r),c=Math.abs(b.c-w.c);
      assert(Math.max(r,c)>(w.type==='guardian'?3:2)&&!(w.type==='bishop'&&r===3&&c===3),l.id+': '+w.type+' sees '+b.type);
    }
  }
  assert(fogs>=3);
});
ok('Next goes through the pieces, the moves, the Elixir pieces and the upgrades',()=>{
  assert.strictEqual(G.map(g=>g.id).join(),'pieces,moves,elixir,upgrades');
  assert(G[1].lessons[G[1].lessons.length-1].stages[0].film==='elixir'&&G[2].lessons[0].stages[0].before==='elixir');
});
ok('the button after a film starts a lesson that is there',()=>{
  const line=fs.readFileSync(path.join(__dirname,'../js/tutorial.js'),'utf8').match(/const TUT_TRY=.*/)[0],b=vm.createContext({});
  vm.runInContext(line+'\nthis.T=TUT_TRY;',b);
  for(const l of L)for(const st of l.stages)if(st.film)assert(L.some(x=>x.id===b.T[st.film].id&&['pieces','elixir'].includes(x.group)),st.film);
});
ok('the merging film shows the merges the game makes, each one once',()=>{
  const film=fs.readFileSync(path.join(__dirname,'../js/utils/merge-film.js'),'utf8'),act=fs.readFileSync(path.join(__dirname,'../js/actions.js'),'utf8').replace(/\r/g,'');
  const b=vm.createContext({elixir:{w:9},elixirCost:()=>0});
  const rule=act.slice(act.indexOf('function mergeResultType('),act.indexOf('\n}\n',act.indexOf('function mergeResultType('))+3);
  vm.runInContext(film+rule+'\nthis.F=MERGE_FILM;this.R=mergeResultType;',b);
  const p=t=>({color:'w',type:t==='helmet'?'pawn':t,fortified:t==='helmet'});
  for(const[a,c,to]of b.F)assert.strictEqual(b.R(p(a),p(c)),to,a+' + '+c);
  assert.strictEqual(new Set(b.F.map(f=>f[2])).size,8);
});
console.log(n+' tests passed');
