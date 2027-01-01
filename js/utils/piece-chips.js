// ── A PIECE'S OPTIONS, RIGHT ABOVE IT ────────────────────────────────────────
// Whatever the piece in hand can do besides moving and striking sits in one row over its own head (the user,
// 2026-12-29: "right above the piece, just like pawn's delay"): a pawn's Ambush and Fortify, a bishop's Scry, a Mage's
// Meteor, Pip's Powers, the King's Spawn and Move. Until then each had a box of its own past the piece's reach.
// Big enough for a thumb, but never over more than a quarter of a neighbouring tile (CHIP_OVER), so every tile
// beside it can still be tapped (the user: "never cover them more than 20-30%").
const CHIP_OVER=.25;
let pieceChips=null,kingChooser=null;   // the row on the board; the King's choice while it is open, {mode, pick}

// Where `n` buttons go over a square: `r` its box, `clip` the board's. Kept apart from the drawing so that the tests
// can hold it to the rule above.
function chipBox(r,clip,n){
  const s=r.height,rows=n>3?2:1,row=Math.max(s*.3,Math.min(s*.68,32));
  const H=rows===1?row:Math.min(s*(1+CHIP_OVER)*.92,row*2+3),room=Math.max(0,r.top-clip.top);
  const up=Math.min(s*CHIP_OVER,room,Math.max(0,H-s*.3)),down=H-up;
  const side=n===1?0:Math.min(s*.6,s*s*CHIP_OVER/down);
  const left=Math.max(clip.left,r.left-side),right=Math.min(clip.right,r.right+side);
  return{left,top:r.top-up,width:right-left,height:H,rows,down};
}
// a question's two answers, one under the other over the piece it is about: 15% onto the tiles around it, for a finger
function askBox(r,clip){
  const s=r.height,out=Math.min(s*.15,12),left=Math.max(clip.left,r.left-out),top=Math.max(clip.top,r.top-out);
  return{left,top,width:Math.min(clip.right,r.right+out)-left,height:Math.min(clip.bottom,r.bottom+out)-top};
}
// a price: the coin of the resource panel before the number, so that it cannot be taken for a count (the user, 2026-12-29)
function goldCost(n){return '<span class="cost">'+(typeof RES_GOLD==='string'?RES_GOLD:'')+n+'</span>';}
// a piece as the board draws it, not a chess symbol (the user, 2026-12-29)
function chipArt(type,color){return '<i class="chip-art">'+pieceSVG(type,color,mapTheme,20,true)+'</i>';}
function kingChips(ki){
  const {mode,pick}=kingChooser,left=Math.floor(spawnRemaining()),opens=!pick&&kingBuilds();   // Spawn asks what to spawn
  return (pick?[['pawn','','Pawn, 1 Gold','spawn',left>0,1],['knight','','Knight, '+RECRUIT_COST.knight+' Gold','knight',!recruitBlock('knight'),RECRUIT_COST.knight],
      ['rook','','Rook, '+RECRUIT_COST.rook+' Gold','rook',!recruitBlock('rook'),RECRUIT_COST.rook],['','','Cancel','cancel',true]]
    :[['pawn','Spawn',opens?'Spawn':'Spawn a pawn, 1 Gold','spawn',left>0,opens?0:1],['king','Move','Move the King','move',true]]).map(([piece,text,name,m,enabled,gold])=>({
      art:piece&&chipArt(piece,pieces[ki].color),icon:piece?'':'cancel',text,short:'',gold,name,enabled,on:m===mode&&!(opens&&m==='spawn'),act:()=>{
        if(m==='cancel')setKingMode(ki,left>0?'spawn':'move');
        else if(m==='spawn'&&opens)setKingMode(ki,m,true);
        else if(m!==mode)setKingMode(ki,m,pick);
      }}));
}
// the free square beside the King that Spawn itself would take: the one nearest the enemy King, or -1
function spawnSquare(ki){
  const foe=pieces.findIndex(p=>isFoe(p,pieces[ki].color)&&p.type==='king'),free=adj8(ki).filter(i=>!pieces[i]&&!isTileBlocked(i));
  return !free.length?-1:foe<0?free[0]:free.reduce((a,b)=>cheb(a,foe)<cheb(b,foe)?a:b);
}
function pieceOptions(i){
  const p=pieces[i],out=[],hero=p.hero,add=(icon,text,short,name,enabled,act,more)=>out.push(Object.assign({icon,text,short,name,enabled,act},more));
  if(canDelay(i))add('ambush','Ambush','','Ambush: '+(orderTurns?'on':'off'),true,bumpDelay,{on:orderTurns>0});
  // part of the turn spent on an order: another pawn's order is all there is (ordersOnly)
  if(ordersOnly(p.color))return out;
  const hold=start=>()=>{selectedPieces=new Set([i]);start();};
  if(hero){
    if(hero.stance&&!hero.captain)add(p.cross?'stanceX':'stancePlus',stanceLabel(p),'',stanceLabel(p),true,()=>switchStance(i));
    if(hero.whirl)add('whirl','Whirlwind','','Whirlwind',!whirlWait(i),()=>castWhirl(i),{wait:whirlWait(i)});   // js/utils/swarm.js
    if(hero.blink)add('blink','Blink','','Blink',!blinkWait(i)&&!p.landed,hold(startBlink),{wait:blinkWait(i)});
  }else if(p.type==='pawn'){
    if(p.stripped)add('strip','','','Helmet stripped: it cannot be fortified again',false,()=>{});   // says why there's no Fortify
    else if(!p.fortified&&goldAllowed())add('fortify','Fortify','','Fortify, 1 Gold',spawnRemaining()>=1,()=>fortifyAt(i),{gold:1});
  }else if(p.type==='bishop'||p.type==='mage'){
    const meteor=p.type==='mage',cost=meteor?METEOR_MANA:2,mana=p.mana||0,ready=mana>=cost,word=meteor?'Meteor':'Scry';
    add(meteor?'meteor':'scry',ready?word:'Mana '+mana+'/'+cost,ready?'':mana+'/'+cost,ready?word+', '+cost+' mana':word+': '+mana+' of '+cost+' mana',ready,hold(meteor?startMeteor:startScry));
  }
  return out;
}
function dropPieceChips(){
  document.querySelectorAll('.sq.chip-room').forEach(q=>q.classList.remove('chip-room','chip-small'));
  if(pieceChips){pieceChips.remove();pieceChips=null;}
}
function closePieceChooser(){dropPieceChips();}
function closeKingChooser(){kingChooser=null;dropPieceChips();}
function kingBuilds(){return hasUpgrade(myColor(),'masonry');}   // Masonry (js/utils/upgrades.js)
function showKingChooser(ki,mode,pick){
  // on a stage with no spawning he only moves (he could spawn there until 2026-12-29)
  kingChooser=sqElAt(ki)&&goldAllowed()?{mode,pick}:null;
  syncPieceChooser();
}
// the buttons' contents and places; `stack`: one under the other with their words, for a question (showDropChoice)
function layChips(box,list,r,clip,stack){
  const n=list.length,s=r.height,b=stack?askBox(r,clip):chipBox(r,clip,n);
  const cols=stack?1:b.rows>1?2:n,words=stack||(n===1&&s>=64)||(n===2&&s>=76);
  const h=stack?b.height/n:b.height/b.rows,font=stack?Math.min(17,s*.34):words?Math.max(12,Math.min(17,s*.155)):Math.min(18,h*.62,b.width/cols/(list.some(c=>c.gold)?2.8:list.some(c=>c.wait||String(c.short))?2.3:1.3));
  const key=JSON.stringify([words,list.map(c=>[c.icon,c.art,c.text,c.short,c.gold,c.enabled,c.on,c.wait])]);
  if(box.dataset.key!==key){              // rebuilt only when what it offers changes, so a tap in progress survives a re-render
    box.dataset.key=key;box.innerHTML='';
    list.forEach((c,k)=>{
      const e=document.createElement('button'),say=String(words?c.text:c.short);
      e.className='chip'+(c.on?' on':'');e.disabled=!c.enabled;
      const tip=stack?'':c.gold&&c.art||c.text==='Spawn'?'spawn':chipTip(c);
      if(tip)e.dataset.tip=tip;else e.title=c.name;   // the card says more than the small label would, and not both
      e.setAttribute('aria-label',c.name+(c.wait?', ready in '+c.wait:''));
      if(c.on!==undefined)e.setAttribute('aria-pressed',!!c.on);
      e.innerHTML=(c.wait?'<b class="wait-turns">'+c.wait+'</b>':c.art||'')+uiLabel(c.wait&&words||stack&&s<64?'':c.icon,say)+(c.gold?goldCost(c.gold):'');
      e.onclick=ev=>{if(ev)ev.stopPropagation();const now=box.list[k];if(now&&(stack||!over&&!thinking&&isMyTurn()))now.act();};
      box.appendChild(e);
    });
  }
  box.list=list;
  const st=box.style;
  st.left=b.left+'px';st.top=b.top+'px';st.width=b.width+'px';st.height=b.height+'px';st.fontSize=font+'px';
  st.gridTemplateColumns=n===1?'minmax(0,auto)':words&&!stack?'repeat('+cols+',auto)':'repeat('+cols+',minmax(0,1fr))';
  box.classList.toggle('whole',!words||stack);   // each button fills its share, for a finger
  return b;
}
// called after every render, and as the board is slid or zoomed: the row stays only while the piece is in hand
function syncPieceChooser(){
  if(typeof syncSkillTip==='function')syncSkillTip();   // js/utils/skill-tip.js
  const free=!dragging&&!over&&!thinking&&isMyTurn(),mc=myColor();
  let i=selectedPieces.size===1&&!kingSelected?[...selectedPieces][0]:-1,list=[];
  if(kingSelected)i=pieces.findIndex(q=>q&&q.color===mc&&q.type==='king');
  const p=i>=0?pieces[i]:null;
  if(!p||p.type!=='king'||!free)kingChooser=null;
  if(p&&p.color===mc&&free){
    // Scry and Blink are called off where they were called for (Meteor's corners are too near its button)
    if(scryMode||blinkMode)list=[{icon:'cancel',text:'Cancel',short:'',name:'Cancel',enabled:true,act:cancelSkill}];
    else if(!skillPending())list=kingChooser?kingChips(i):p.type==='king'?[]:pieceOptions(i);
  }
  if(typeof stepChips==='function')list=stepChips(i,list);   // js/utils/first-battle.js
  const sq=list.length?sqElAt(i):null;
  if(!sq){dropPieceChips();return;}
  const r=sq.getBoundingClientRect(),clip=document.getElementById('board-clip').getBoundingClientRect();
  // zoomed in and panned away: nothing floats outside the board
  if(r.top<clip.top-2||r.left<clip.left-2||r.right>clip.right+2||r.top+r.height*.3>clip.bottom){dropPieceChips();return;}
  if(!pieceChips){pieceChips=document.createElement('div');pieceChips.id='piece-chips';document.body.appendChild(pieceChips);}
  const b=layChips(pieceChips,list,r,clip);
  document.querySelectorAll('.sq.chip-room').forEach(q=>{if(q!==sq)q.classList.remove('chip-room','chip-small');});
  sq.classList.add('chip-room');sq.classList.toggle('chip-small',b.down>r.height*.35);   // the piece stands a little smaller below it
  if(typeof syncStageGuide==='function')syncStageGuide();   // it rings these buttons and keeps clear of them
}

// ── A CHOICE WHERE A PIECE WAS DROPPED ──────────────────────────────────────
// A bishop dropped on a knight can merge or heal: the question comes up on the square it was dropped on, over the
// piece there, and a tap anywhere else puts it away.
const DROP_WORDS={heal:'Heal',merge:'Merge'};
function showDropChoice(at,choices){
  choices=rtChoices(choices);
  const old=document.getElementById('bishop-choice');if(old)old.remove();
  const sq=sqElAt(at);if(!sq)return;
  const box=document.createElement('div');box.id='bishop-choice';
  document.body.appendChild(box);
  layChips(box,choices.map(([icon,name,act])=>({icon,text:DROP_WORDS[icon]||name,short:'',name,enabled:true,act:()=>{box.remove();act();}})),sq.getBoundingClientRect(),document.getElementById('board-clip').getBoundingClientRect(),true);
  setTimeout(()=>document.addEventListener('pointerdown',function h(e){
    if(!box.contains(e.target)){box.remove();document.removeEventListener('pointerdown',h,true);}
  },true),10);
}
