// The pirates' boats sail in from the edge of the map to the beach, a square a turn (js/utils/pirates.js): node tests/boats.test.js
'use strict';
const assert=require('assert');
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const g=require('./original-game.js').loadOriginalGame(),J=x=>JSON.parse(g.run('JSON.stringify('+x+')'));
// (the harness leaves drawing out: only the part about the boats is wanted here)
const src=require('fs').readFileSync(require('path').join(__dirname,'../js/utils/pirates.js'),'utf8');
g.run(src.slice(src.indexOf('// Each boat comes from')));
const start=pick=>g.run('campaignLevel=campaignStage(CAMPAIGN_LEVELS.findIndex(l=>l.pirates),'+pick+');gameMode="campaign";over=false;setupLevel(campaignLevel)');
const boats=t=>J('(whiteTurnCount='+t+',[...boatMarks()])');
const C=()=>J('COLS'),near=(a,b)=>Math.abs(Math.floor(a/C())-Math.floor(b/C()))+Math.abs(a%C()-b%C())===1;
for(const pick of ['false','true','"hard"'])ok('every boat comes in at the top, sails a square a turn and ends beside its landing: '+pick,()=>{
  start(pick);
  const waves=J('campaignLevel.waves'),last=waves[waves.length-1].turn;
  for(const w of waves)for(const[,r,c]of w.units){
    const way=J('boatWay('+r+','+c+')');assert(way.length>1);
    assert(near(way[0],r*C()+c));assert(way[way.length-1]<C(),'it starts at the top');
    way.forEach((j,k)=>{assert.strictEqual(J('tileData['+j+']'),'sea');if(k)assert(near(j,way[k-1]));});
  }
  for(let t=0;t<=last;t++){
    const now=boats(t),sails=waves.flatMap(w=>w.units.map(([,r,c])=>({left:w.turn-t,len:J('boatWay('+r+','+c+').length')}))).filter(x=>x.left>0&&x.left<=x.len);
    assert.strictEqual(now.filter(b=>b[1].left).length,sails.length,'two boats on one square on turn '+t);
    if(!t)continue;
    const was=boats(t-1).map(b=>b[0]);   // where each was a turn ago, or just in at the top
    for(const[i,b]of now)assert(b.from<0?i<C():was.includes(b.from)&&(b.left?near(i,b.from):i===b.from),'a boat out of nowhere on turn '+t);
  }
});
console.log('\n'+n+'/3 checks passed');
