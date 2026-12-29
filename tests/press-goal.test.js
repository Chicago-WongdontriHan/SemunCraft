// Chapter 3's enemies go for whoever stands on the goal (js/utils/press-goal.js): node tests/press-goal.test.js
'use strict';
const assert=require('assert'),E=require('../js/engine.js');
const game=require('./original-game.js').loadOriginalGame();
const J=x=>JSON.parse(game.run('JSON.stringify('+x+')'));
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const HELD=[16,17,18,19,20];
// a stage of its own with these pieces, Black to move
const at=(white,black,more)=>{
  const s=E.newGame({seed:1,level:{cols:7,rows:7,allowSpawn:false,gold:0,turnLimit:30,winType:'hold',surviveTurns:30,squares:[[3,3]],toGoal:true,obstacles:[],tiles:[[3,3,'mine']],white,black,...more}});
  s.turn='b';return s;
};
const where=(s,type)=>s.board.findIndex(p=>p&&p.color==='b'&&p.type===type);

ok('the held stages of Chapter 3 play by it on every difficulty, and no other stage does',()=>{
  for(let i=0;i<J('CAMPAIGN_LEVELS.length');i++)for(const pick of [true,false,'hard'])assert.strictEqual(!!J('campaignStage('+i+','+JSON.stringify(pick)+')').toGoal,HELD.includes(i),'stage '+i);
});
ok('a rook goes where it can hit the piece on the goal, not at the King',()=>{
  const s=at([{type:'king',r:6,c:0},{type:'pawn',r:3,c:3}],[{type:'rook',r:0,c:6}]);
  E.botTurn(s);E.step(s,{type:'skip'});E.botTurn(s);
  const i=where(s,'rook');assert(Math.floor(i/7)===3||i%7===3,'at '+i);
});
ok('it leaves a target in reach for the one on the goal, and does not run from a hit',()=>{
  const s=at([{type:'king',r:3,c:3},{type:'pawn',r:0,c:2}],[{type:'rook',r:0,c:0}]);
  E.botTurn(s);assert.notStrictEqual(where(s,'rook'),0);
  const t=at([{type:'king',r:6,c:6},{type:'rook',r:3,c:3}],[{type:'rook',r:3,c:1}]);
  E.botTurn(t);assert.strictEqual(where(t,'rook'),3*7+1);   // it can hit from here: it stays and does
  assert.strictEqual(t.board[24].hp,3);
});
ok('with nobody on the goal the stage\'s own enemy plays on',()=>{
  const play=toGoal=>{const s=at([{type:'king',r:6,c:6},{type:'rook',r:6,c:2}],[{type:'rook',r:0,c:0},{type:'knight',r:0,c:4}],{toGoal});E.botTurn(s);return JSON.stringify(s.board);};
  assert.strictEqual(play(true),play(false));
});
ok('no skills: a piece left on the goal never wins, the King neither, on any difficulty',()=>{
  for(const i of HELD)for(const pick of [true,false,'hard']){
    const lv=J('campaignStage('+i+','+JSON.stringify(pick)+')');
    for(const goal of lv.squares.map(([r,c])=>r*lv.cols+c))for(const piece of lv.white)for(let seed=1;seed<=6;seed++){
      const s=E.newGame({seed,level:lv});let who=piece.r*lv.cols+piece.c;
      for(let g=0;!s.over&&g<400;g++){
        if(s.turn==='b'){E.botTurn(s);continue;}
        const go=who!==goal&&E.legalActions(s).filter(a=>a.type==='move'&&a.from===who).sort((a,b)=>E.cheb(s,a.to,goal)-E.cheb(s,b.to,goal))[0];
        if(go)who=go.to;
        E.step(s,go||{type:'skip'});
      }
      assert.strictEqual(s.winner,'b',lv.name+' '+pick+', '+piece.type+' parked, seed '+seed);
    }
  }
});
console.log(n+'/'+n+' checks passed');
