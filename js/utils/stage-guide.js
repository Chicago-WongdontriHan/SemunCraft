// ── A GUIDE ON THE FIRST STAGES ──────────────────────────────────────────────
// Until a stage is won for the first time, on any difficulty (the user, 2026-12-30: "available to new users, regardless of difficulty"; it was
// Normal only for a few hours), 1-1 and 1-3 say what to do next, move by move, and ring what to tap (the user, 2026-12-30: "for 1-1 normal
// only, give a guide of pawn move. two tiles right, attack, and skip turn ..." and "1-3, add guide of smash attack to kill
// the bishop", by which Ambush was meant). The step is read off the board each time, not counted, so Undo and Restart
// need nothing; a player who goes another way is left to it. 2-1 teaches the Gold the same way: spawn, spawn, merge, spawn, fortify,
// strike (the user, the same day: "pawn summon and merge to knight", "also fortify", "considering the gold status"). All three win every time (tests/stage-guide.test.js, which
// plays them); after any change to these stages or to the enemy AI, run it.

// 2-1: what the Gold in hand buys next. `more`: {gold, strikes(i) and merges(i) the squares a piece can strike and merge on, helpers}
function guideGold(board,mine,more){
  const g=more.gold,left='You have '+g+' Gold',pay=g===1?'your last Gold':'1 of your '+g+' Gold';
  // friends brought by the skill tree stand where the plan needs room, so there it only says what Gold can do
  if(more.helpers)return g<1?null:{do:'tip',text:left+'. A pawn costs 1 (tap your King, then Spawn), a helmet costs 1 (tap a pawn, then Fortify), and merging two pawns into a knight is free.'};
  const is=f=>mine.filter(i=>f(board[i])),plain=is(p=>p.type==='pawn'&&!p.fortified&&!p.stripped),helmets=is(p=>p.fortified),knight=is(p=>p.type==='knight').length>0;
  const king=is(p=>p.type==='king')[0],spawn=text=>({do:'spawn',from:king,text});
  if(!knight){
    for(const from of plain){const to=more.merges(from).find(j=>plain.includes(j));if(to!==undefined)return{do:'merge',from,to,text:'Merge your two pawns into a knight. Merging is free: it costs no Gold.'};}
    if(g>=1&&plain.length<2)return spawn(plain.length?'Spawn a second pawn for '+pay+'. Two pawns make a knight.':'Spawn a pawn beside your King for '+pay+'.');
  }else if(!helmets.length&&g>=1){
    if(plain.length)return{do:'fortify',from:plain[0],text:'Fortify your pawn for '+pay+': a helmet gives it 3 Health.'};
    return spawn('Spawn one more pawn for '+pay+(g>1?', and keep 1 for its helmet.':'.'));
  }
  const spare=g>=1?' '+left+' left for more pawns.':' Your Gold is spent, so make each piece count.';
  const hits=mine.flatMap(from=>more.strikes(from).map(to=>({from,to}))).sort((a,b)=>board[a.to].hp-board[b.to].hp||(a.from===king)-(b.from===king));
  if(hits.length)return{do:'attack',...hits[0],text:'Strike the enemy in reach.'+spare};
  return{do:'skip',text:'Nobody is in reach. Skip your turn and let them come.'+spare};
}
// what to do on this board, or null: {do: move | ambush | attack | spawn | fortify | merge | skip | tip, from, to, text}. `reach` gives
// the squares a pawn strikes
function guideStep(id,board,reach,more){
  const mine=[],foes=[];
  board.forEach((p,i)=>{if(p)(p.color==='w'?mine:foes).push(i);});
  if(id===0){
    if(mine.length!==1)return null;
    const me=mine[0];
    // on Hard he starts in the middle, with no helmet and no tree beside him
    if(me===5&&foes.length===1&&foes[0]===9&&board[me].firstMove!==false)return{do:'move',from:5,to:7,text:'Move your pawn 2 squares to the right.'};
    if(me===7){
      const hit=foes.find(i=>reach(me).includes(i));
      if(hit!==undefined)return{do:'attack',from:me,to:hit,text:'It stepped in close, on a diagonal, where pawns strike. Attack it!'};
      if(foes.includes(4)&&foes.includes(14))return{do:'ambush',from:7,to:3,text:'Two at once. Set an Ambush on the square the top one wants: your pawn strikes first.'};
      if(foes.length===1&&foes[0]===14)return{do:'skip',text:'Nobody is close enough to hit. Skip your turn and let it come.'};
      if(foes.length===1&&foes[0]===9)return{do:'ambush',from:7,to:3,text:'This one uses Ambush too. Set yours on a diagonal beside it, and land first.'};
      return null;
    }
    if(me===0&&board[me].firstMove!==false)return{do:'move',from:0,to:2,text:'Move your pawn 2 squares to the right.'};
    if(me!==2)return null;
    const near=foes.find(i=>reach(me).includes(i));
    if(near!==undefined)return{do:'attack',from:me,to:near,text:'It stepped in close, on a diagonal, where pawns strike. Attack it!'};
    return{do:'skip',text:foes.some(i=>board[i].order)?'This one uses Ambush: it lands on the glowing square. Skip your turn and be ready.'
      :'Nobody is close enough to hit. Skip your turn and let them come: whoever steps in close gets hit first.'};
  }
  if(id===2){
    const has=l=>l.length===mine.length&&l.every(i=>mine.includes(i)),bishop=foes.find(i=>board[i].type==='bishop');
    const knight=foes.find(i=>board[i].type==='knight'),full=foes.some(i=>board[i].type==='knight'&&board[i].maxHp>2);
    if(full||has([2,10,12])){   // on Hard the knight has all his Health
      if(has([0,5,10])&&bishop===4&&knight===9)return{do:'move',from:0,to:1,text:'Move the top pawn 1 square right, to draw the knight in.'};
      if(has([1,5,10])&&bishop===4&&knight===2)return{do:'ambush',from:5,to:7,text:'Ambush with the middle pawn, 2 squares right. It lands after the enemy moves.'};
      if(has([1,7,10])&&bishop===4&&knight===13)return{do:'move',from:1,to:2,text:'Move the top pawn 1 square right, above the middle one.'};
      if(has([2,7,10])&&bishop===4&&knight===6)return{do:'ambush',from:7,to:12,text:'Ambush with the middle pawn, 1 square down. The bishop will step out.'};
      if(has([2,10,12])&&bishop===8&&knight===undefined)return{do:'ambush',from:12,to:8,text:'The knight is down! A pawn that just landed can’t move, but it can Ambush: aim at the bishop.'};
      return null;
    }
    if(bishop===4&&has([0,5,10]))return{do:'ambush',from:5,to:7,text:'Ambush with the middle pawn, 2 squares right. It lands after the enemy moves.'};
    if(bishop===4&&has([0,7,10]))return{do:'ambush',from:0,to:2,text:'Now the top pawn, 2 squares right. The bishop steps out, and you strike first.'};
    // on to the knight (until 2027-01-01 it left off here with a hint, over two of the pawns; the user: "looks little bit off")
    if(bishop===undefined&&knight===12&&has([2,7,10]))return{do:'move',from:10,to:11,text:'The bishop is down! Move the bottom pawn 1 square right.'};
    if(bishop===undefined&&knight===3&&has([2,7,11]))return{do:'ambush',from:2,to:8,text:'The middle pawn can hit the knight. Ambush with the top pawn to finish it.'};
    if(bishop===undefined&&foes.length===1&&mine.length>1)return{do:'tip',text:'Now the knight: strike it on a diagonal.'};
  }
  if(id===12&&mine.some(i=>board[i].type==='king')){const g=guideGold(board,mine,more);return more.judge?more.judge(g,true):g;}
  return null;
}
// a stage not won yet, on any difficulty; and whether it has a guide at all
function guideFirst(id){return !loadCampaignProgress()[id];}
function hasGuide(id){return [0,2,12].includes(id)||!!NEW_HERE[id];}
const GUIDE_AGAIN='You can learn it again any time in the Tutorial, on the title screen.';
// the step now, for the stage being played
function guideNow(){
  if(isTutorialActive())return over||thinking||dragging||turnPlaying||turn!=='w'?null:tutGuideNow();   // a lesson's own steps (js/utils/lessons.js)
  if(!campaignLevel||over||thinking||dragging||turnPlaying||turn!=='w')return null;
  const step=guideFirst(campaignLevel.id)&&guideStep(campaignLevel.id,pieces,pawnRange,{gold:Math.floor(spawnRemaining()),helpers:campaignLevel.white.length>1,
    strikes:i=>[...getDragDests(i).attack],merges:i=>[...getDragDests(i).merge],judge:typeof judgedStep==='function'?judgedStep:undefined});
  return step||newGuideNow();   // js/utils/new-guide.js: what the stage brings in
}
// what to tap next for it: a square, or a button of the panel
function guideTap(s){
  if(s.do==='skip')return{at:'#btn-skip',say:'Press <b>Skip turn</b>.'};
  if(s.do==='tip')return null;
  if(s.do==='show')return{at:s.to,say:''};   // only pointed out, in red: nothing to tap
  if(s.do==='research')return guideResearch(s);
  const held=pieceInHand()===s.from,names={siege:'Siege Tower',guardian:'Guardian',mage:'Mage',paladin:'Paladin'};
  if(s.corner!==undefined&&meteorMode)return{at:guideCorner(s.corner),say:'Tap where the four squares meet.'};
  if(s.then!==undefined&&scryMode)return{at:s.then,say:'Tap the ringed square.'};
  if(s.do==='look')return{at:s.from,say:'Tap '+s.name+'.'};
  if(s.do==='use')return held?{at:s.btn,say:'Press <b>'+s.press+'</b>.'}:{at:s.from,say:'Tap '+s.name+'.'};
  if(!held)return{at:s.from,say:'Tap your '+(names[pieces[s.from].type]||pieces[s.from].type)+'.'};
  if(s.do==='move'&&kingSelected)return{at:'#piece-chips .chip[aria-label^="Move"]',say:'Press <b>Move</b>.'};   // the King comes up ready to spawn
  if(s.do==='recruit')return guideRecruit(s);
  if(s.do==='spawn'){const to=kingSelected?s.to??spawnSquare(s.from):-1;return to>=0?{at:to,say:'Tap the pale pawn.'}:{at:'#btn-spawn',say:'Press <b>Spawn</b>.'};}
  if(s.do==='fortify')return{at:'#btn-fortify',say:'Press <b>Fortify</b>.'};
  if(s.do==='merge')return{at:s.to,say:'Tap the '+pieces[s.to].type+' to merge with.'};
  if(s.do==='ambush'&&!orderTurns)return{at:'#btn-delay',say:'Press <b>Ambush</b>.'};
  return{at:s.to,say:s.say?s.say:s.do==='attack'?'Tap the enemy.':'Tap the ringed square.'};
}
// the corner a Meteor is aimed by, as something to ring: the middle of its 2x2
function guideCorner(a){
  const box=()=>{const p=sqElAt(a).getBoundingClientRect(),q=sqElAt(a+COLS+1).getBoundingClientRect(),x=(p.right+q.left)/2,y=(p.bottom+q.top)/2,h=p.width*.3;
    return{left:x-h,top:y-h,right:x+h,bottom:y+h,width:2*h,height:2*h};};
  return{offsetWidth:1,getBoundingClientRect:box};
}
// an upgrade: its box, then on its card the piece, then Research
function guideResearch(s){
  const name=UPGRADE_TEXT[s.id].name,card=upgradePinned&&upgradeCardId===s.id?'#upgrade-card ':'';
  if(!card)return{at:'.up-btn[data-up="'+s.id+'"]',say:'Tap <b>'+name+'</b>.'};
  if(s.piece&&upgradePick!==s.piece)return{at:card+'.up-pick[onclick*="'+s.piece+'"]',say:'Tap <b>'+cap1(s.piece)+'</b>.'};
  return{at:card+'.up-row .king-choice-btn',say:'Press <b>Research</b>.'};
}
// Masonry: the King in hand, Spawn, what to make, and where
function guideRecruit(s){
  const name=cap1(s.piece);
  if(kingRecruit===s.piece){const to=spawnSquare(s.from);return to<0?null:{at:to,say:'Tap the pale '+s.piece+'.'};}
  if(kingChooser&&kingChooser.pick)return{at:'#piece-chips .chip[aria-label^="'+name+'"]',say:'Press the <b>'+name+'</b>.'};
  return{at:'#btn-spawn',say:'Press <b>Spawn</b>.'};
}
// Where the guide's words go: on the board itself, beside what is to be tapped (the user, 2026-12-30: "guide should appear on
// the board, so that players don't miss"). `tiles` are {left,top,right,bottom,cost}, the cost of covering each; `sizes` the
// shapes the words can take. The cheapest place wins, a near one before a far one. Kept apart from the page for the tests.
function notePlace(sizes,clip,tiles,target){
  let best=null;
  const mid=r=>[(r.left+r.right)/2,(r.top+r.bottom)/2],unit=tiles.length?tiles[0].bottom-tiles[0].top:1;
  for(const {w,h} of sizes){
    const right=Math.max(clip.left,clip.right-w),bottom=Math.max(clip.top,clip.bottom-h),step=Math.max(4,unit/6);
    for(let y=clip.top;;y=Math.min(bottom,y+step)){
      for(let x=clip.left;;x=Math.min(right,x+step)){
        let cost=0;
        for(const t of tiles){
          const a=Math.min(x+w,t.right)-Math.max(x,t.left),b=Math.min(y+h,t.bottom)-Math.max(y,t.top);
          if(a>0&&b>0)cost+=t.cost*a*b/((t.right-t.left)*(t.bottom-t.top));
        }
        if(target){
          const[tx,ty]=mid(target);
          cost+=Math.hypot(Math.max(x-tx,0,tx-x-w),Math.max(y-ty,0,ty-y-h))/unit*.5+Math.abs(x+w/2-tx)/unit*.1;
        }
        if(!best||cost<best.cost-1e-6)best={left:x,top:y,w,h,cost};
        if(x>=right)break;
      }
      if(y>=bottom)break;
    }
  }
  return best;
}
// the button of a skill: the one over the piece on the board where there is one, not its twin in the panel
function guideButton(at){
  const b=document.querySelector(at),k=b&&!b.closest('#piece-chips')&&tipKey(b);
  return k&&pieceChips&&pieceChips.querySelector('.chip[data-tip="'+k+'"]')||b;
}
let noteSizes={};
function placeGuideNote(note,s,tap,el){
  const wrap=document.getElementById('board-clip').getBoundingClientRect(),sq0=sqElAt(0),st=note.style;
  if(!sq0||!wrap.width)return;
  const px=sq0.getBoundingClientRect().height,clip={left:Math.max(wrap.left,0)+3,top:Math.max(wrap.top,0)+3,right:Math.min(wrap.right,innerWidth)-3,bottom:Math.min(wrap.bottom,innerHeight)-3};
  const wide=clip.right-clip.left,font=Math.max(14,Math.min(18,px*.2)),key=[note.dataset.key,wide|0,font].join();
  st.fontSize=font+'px';
  if(noteSizes.key!==key)noteSizes={key,list:[...new Set((pieces.length>40?[13,18,24]:[10,13,16,18,21,24]).map(k=>k*font).map(w=>Math.min(wide,Math.round(w))))].map(w=>{st.width=w+'px';return{w,h:note.offsetHeight};})};
  const held=pieceInHand(),tiles=[];
  for(let i=0;i<pieces.length;i++){
    const q=sqElAt(i);if(!q)continue;
    const r=q.getBoundingClientRect(),mine=i===held||i===s.from||i===s.to||i===s.about||tap&&tap.at===i;
    tiles.push({left:r.left,top:r.top,right:r.right,bottom:r.bottom,cost:mine?90:!q.classList.contains('fog')&&q.querySelector('.piece')?24:q.querySelector('.guide')?1.5:.3});
  }
  document.querySelectorAll('#piece-chips .chip').forEach(c=>{const r=c.getBoundingClientRect();tiles.push({left:r.left,top:r.top,right:r.right,bottom:r.bottom,cost:90});});
  if(tap&&typeof tap.at==='object'){const r=el.getBoundingClientRect();tiles.push({left:r.left,top:r.top,right:r.right,bottom:r.bottom,cost:90});}   // a corner to tap, not a square
  const about=el||(s.about!==undefined?sqElAt(s.about):null)||(held>=0?sqElAt(held):null),t=about&&about.getBoundingClientRect(),b=notePlace(noteSizes.list,clip,tiles,t);
  st.width=b.w+'px';st.left=b.left+'px';st.top=b.top+'px';
  // the tail points at it
  const tail=note.querySelector('.tail');
  if(!tail)return;   // no real page (the tests)
  const x=t?(t.left+t.right)/2-b.left:0,y=t?(t.top+t.bottom)/2-b.top:0,side=!t?'':y>b.h?'down':y<0?'up':x<0?'left':x>b.w?'right':'';
  tail.className='tail '+side;
  tail.style.left=side==='down'||side==='up'?Math.max(12,Math.min(b.w-24,x-7))+'px':'';
  tail.style.top=side==='left'||side==='right'?Math.max(8,Math.min(b.h-22,y-7))+'px':'';
}
// called after every render and once a piece's buttons are drawn; tells whether there is a guide now
function syncStageGuide(){
  const s=guideNow(),tap=s&&guideTap(s);
  let ring=document.getElementById('guide-ring'),note=document.getElementById('guide-note');
  let el=tap&&(typeof tap.at==='string'?guideButton(tap.at):typeof tap.at==='object'?tap.at:sqElAt(tap.at));
  if(el&&!el.offsetWidth)el=null;
  if(el&&typeof tap.at==='number'){   // zoomed in and slid away: nothing to ring
    const r=el.getBoundingClientRect(),c=document.getElementById('board-clip').getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
    if(x<c.left||x>c.right||y<c.top||y>c.bottom)el=null;
  }
  if(!el){if(ring)ring.hidden=true;}
  else{
    if(!ring){ring=document.createElement('div');ring.id='guide-ring';ring.setAttribute('aria-hidden','true');document.body.appendChild(ring);}
    ring.classList.toggle('foe',s.do==='show');
    const r=el.getBoundingClientRect(),st=ring.style;
    st.left=r.left-3+'px';st.top=r.top-3+'px';st.width=r.width+6+'px';st.height=r.height+6+'px';ring.hidden=false;
  }
  if(!s){if(note)note.hidden=true;return false;}
  if(!note){note=document.createElement('div');note.id='guide-note';note.setAttribute('role','status');document.body.appendChild(note);}
  const key=s.text+(tap?tap.say:'');
  if(note.dataset.key!==key){note.dataset.key=key;note.innerHTML='<p>'+s.text+(tap&&tap.say?' <i>'+tap.say+'</i>':'')+'</p><span class="tail"></span>';}
  note.hidden=false;
  placeGuideNote(note,s,tap,el);
  return true;
}
