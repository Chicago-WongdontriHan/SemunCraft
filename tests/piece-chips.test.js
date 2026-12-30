// A piece's options over its head (js/utils/piece-chips.js): node tests/piece-chips.test.js
'use strict';
const assert=require('assert');
const game=require('./original-game.js').loadOriginalGame();
const J=x=>JSON.parse(game.run('JSON.stringify('+x+')'));
let n=0;const ok=(what,f)=>{f();n++;console.log('ok   '+what);};
const box=(s,c,r,cols,rows,k)=>J('chipBox('+JSON.stringify({left:c*s,right:(c+1)*s,top:r*s,bottom:(r+1)*s,height:s,width:s})+','+JSON.stringify({left:0,top:0,right:cols*s,bottom:rows*s})+','+k+')');

ok('the buttons never cover more than 25% of a neighbouring tile, nor leave the board',()=>{
  for(const s of [30,38,44,52,64,80,96,120])for(let k=1;k<=4;k++)for(const[c,r]of[[0,0],[4,4],[8,0],[8,8],[0,5]]){
    const b=box(s,c,r,9,9,k),R=b.left+b.width,B=b.top+b.height;
    assert(b.left>=-1e-6&&R<=9*s+1e-6&&b.top>=-1e-6);
    for(let y=r-1;y<=r+1;y++)for(let x=c-1;x<=c+1;x++){
      if(x===c&&y===r||x<0||y<0||x>8||y>8)continue;
      const w=Math.max(0,Math.min(R,(x+1)*s)-Math.max(b.left,x*s)),h=Math.max(0,Math.min(B,(y+1)*s)-Math.max(b.top,y*s));
      assert(w*h/s/s<=.25+1e-6,[s,k,c,r,x-c,y-r,w*h/s/s]+'');
    }
  }
});
ok('on a phone each is big enough for a thumb',()=>{
  for(let k=1;k<=4;k++){const b=box(44,4,4,9,9,k),cols=b.rows>1?2:k;assert(b.width/cols>=26&&b.height/b.rows>=22,k+': '+b.width/cols+'x'+b.height/b.rows);}
});
const names=i=>J('pieceOptions('+i+').map(o=>o.icon)');
ok('each piece is offered what it can do',()=>{
  game.run('gameMode="ai";initGame();over=false;thinking=false;turn="w"');
  const put=(i,p)=>game.run('pieces['+i+']='+JSON.stringify(Object.assign({color:'w',hp:1,maxHp:1},p)));
  put(40,{type:'pawn'});assert.deepStrictEqual(names(40),['ambush','fortify']);
  put(40,{type:'pawn',fortified:true});assert.deepStrictEqual(names(40),['ambush']);
  put(40,{type:'bishop',mana:2});assert.deepStrictEqual(names(40),['scry']);assert(J('pieceOptions(40)[0].enabled'));
  put(40,{type:'mage',mana:0});assert.deepStrictEqual(names(40),['meteor']);assert(!J('pieceOptions(40)[0].enabled'));
  put(40,{type:'pawn',hero:{name:'Pip',hp:4,blink:true,whirl:true}});assert.deepStrictEqual(names(40),['ambush','whirl','blink']);
  put(40,{type:'rook'});assert.deepStrictEqual(names(40),[]);
});
ok('every skill has a card that says what it does, and one being aimed is known by it',()=>{
  const tips=J('SKILL_TIPS()');
  for(const k of ['ambush','scry','meteor','blink','whirl','fortify'])assert(tips[k][1].length>40&&tips[k][1].length<190,k);
  assert(!/undefined|NaN/.test(JSON.stringify(tips)));
  for(const o of J("['ambush','scry','meteor','blink','whirl','fortify','stanceX'].map(icon=>chipTip({icon}))"))assert(tips[o]);
  game.run('pieces[40]={type:"pawn",color:"w",hp:1,maxHp:1};');assert.strictEqual(J('aimedSkill()'),'');
  game.run('selectedPieces=new Set([40]);orderTurns=1;thinking=false;over=false;');assert.strictEqual(J('aimedSkill()'),'ambush');
  game.run('orderTurns=0;scryMode=true;');assert.strictEqual(J('aimedSkill()'),'scry');game.run('scryMode=false;');
});
console.log(n+'/'+n+' checks passed');
