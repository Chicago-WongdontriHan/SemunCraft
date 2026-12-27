// ── THE METEOR'S FALL ────────────────────────────────────────────────────────
// A meteor that comes due falls first and hurts after (the user, 2026-12-27): the turn waits while the rock comes
// down over its 2x2, and the damage (runMeteors in js/game.js) is dealt at the moment it hits the ground. Drawn on
// #wep-overlay. Nothing here may call Math.random: the parity tests seed it for the game's own draws.
const METEOR_FALL_MS=1150;
const meteorNoise=n=>{const x=Math.sin(n*127.1+11.7)*43758.5453;return x-Math.floor(x);};   // 0..1, the same for the same n

// Drops a rock on each 2x2 of `boxes` together and calls `cb` as they strike; the blast then plays out by itself.
function meteorFall(boxes,cb,ms){
  const svg=document.getElementById('wep-overlay'),board=document.getElementById('board');
  if(!svg||!board||!boxes.length){cb();return;}
  const dur=ms||METEOR_FALL_MS,q=(board.offsetWidth||board.getBoundingClientRect().width)/COLS;
  const el=(tag,attrs,into)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const k in attrs)e.setAttribute(k,attrs[k]+'');into.appendChild(e);return e;};
  const falls=boxes.map((tiles,n)=>{
    const x=tiles.reduce((a,j)=>a+COL(j)+.5,0)/tiles.length*q,y=tiles.reduce((a,j)=>a+ROW(j)+.5,0)/tiles.length*q;
    // it comes in from above and to the right, from out of the frame wherever on the board it lands
    const high=Math.max(y+q*2.5,q*6),dx=high*.42,R=q*.62;
    const shadow=el('ellipse',{cx:x,cy:y,rx:1,ry:1,fill:'#000',opacity:0},svg);
    const g=el('g',{opacity:0},svg);
    const tail=el('g',{transform:'rotate('+(Math.atan2(dx,high)*180/Math.PI)+')'},g);
    const flames=[['#FF5A1E',.62,1.12,3.9],['#FF9A2E',.78,.86,2.9],['#FFE08A',.9,.56,1.9]].map(([fill,opacity,w,len])=>
      ({e:el('path',{fill,opacity},tail),w:w*R,len:len*R}));
    const rock=el('g',{},g),pts=[];
    for(let k=0;k<11;k++){const a=k/11*Math.PI*2,r=R*(.86+.2*meteorNoise(k+n*20));pts.push((Math.cos(a)*r).toFixed(1)+','+(Math.sin(a)*r).toFixed(1));}
    el('polygon',{points:pts.join(' '),fill:'#5A3421',stroke:'#FF8A35','stroke-width':Math.max(2,q*.06),'stroke-linejoin':'round'},rock);
    [[-.3,-.2,.24],[.3,.25,.19],[.12,-.45,.13],[-.28,.42,.14]].forEach(([a,b,r])=>el('circle',{cx:a*R,cy:b*R,r:r*R,fill:'#38200F'},rock));
    el('path',{d:'M'+(-.7*R)+' '+(.2*R)+' Q0 '+(.95*R)+' '+(.72*R)+' '+(.1*R),fill:'none',stroke:'#FFC04A','stroke-width':Math.max(2,q*.07),opacity:.75,'stroke-linecap':'round'},rock);
    return{x,y,high,dx,shadow,g,flames,rock,n};
  });
  SFX.meteorFall(dur/1000);
  const start=performance.now();
  const step=ts=>{
    const s=Math.max(0,Math.min(1,(ts-start)/dur)),ease=Math.pow(s,2.1);   // it gathers speed
    for(const f of falls){
      f.g.setAttribute('transform','translate('+(f.x+f.dx*(1-ease))+','+(f.y-f.high*(1-ease))+') scale('+(.75+.25*ease)+')');
      f.g.setAttribute('opacity',Math.min(1,s*6));
      f.rock.setAttribute('transform','rotate('+(-s*200)+')');
      f.flames.forEach((fl,k)=>{const len=fl.len*(.55+.6*ease)*(1+.13*Math.sin(ts/38+k*2.1)),w=fl.w;
        fl.e.setAttribute('d','M'+(-w)+' 0 Q'+(-w*.9)+' '+(-len*.5)+' '+(w*.22*Math.sin(ts/55+k))+' '+(-len)+' Q'+(w*.9)+' '+(-len*.5)+' '+w+' 0 A'+w+' '+w+' 0 0 1 '+(-w)+' 0Z');});
      f.shadow.setAttribute('rx',q*(.25+.75*ease));f.shadow.setAttribute('ry',q*(.2+.62*ease));f.shadow.setAttribute('opacity',.12+.45*ease);
    }
    if(s<1){requestAnimationFrame(step);return;}
    falls.forEach(f=>{svg.removeChild(f.g);svg.removeChild(f.shadow);meteorBlast(svg,el,f,q);});
    SFX.meteorHit();meteorShake(q);
    cb();
  };
  requestAnimationFrame(step);
}

// where it struck: a white flash, a fireball, two rings running out over the ground, and rubble and smoke thrown up
function meteorBlast(svg,el,f,q){
  const g=el('g',{},svg),{x,y,n}=f,total=1000;
  const rings=[[0,3.1,'#FFE9B0',.13],[90,2.3,'#FF8A35',.2]].map(([at,r,stroke,w])=>({at,r,w,e:el('circle',{cx:x,cy:y,r:1,fill:'none',stroke,opacity:0},g)}));
  const smoke=[...Array(8)].map((_,k)=>{const a=k/8*Math.PI*2+meteorNoise(k+50);return{a,d:.7+.7*meteorNoise(k+60+n),e:el('circle',{fill:'#4A3B34',opacity:0},g)};});
  const fire=['#FF5A1E','#FFA63A','#FFF0B8'].map((fill,k)=>({r:1.35-.36*k,e:el('circle',{cx:x,cy:y,r:1,fill},g)}));
  const rubble=[...Array(18)].map((_,k)=>{const v=meteorNoise(k+n*30),r=q*(.05+.08*meteorNoise(k+90));
    return{a:k/18*Math.PI*2+v*.3,d:1.1+1.7*v,up:.7+1.3*meteorNoise(k+130),e:el('polygon',{points:[-r,-r*.6,r*.7,-r,r,r*.5,-r*.3,r].join(' '),fill:k%3?'#5A3421':'#FFB040'},g)};});
  const flash=el('circle',{cx:x,cy:y,r:q*2,fill:'#fff'},g);
  const start=performance.now();
  const step=ts=>{
    const t=Math.max(0,ts-start),s=Math.min(1,t/total),out=1-Math.pow(1-s,3);
    flash.setAttribute('opacity',Math.max(0,.85*(1-t/170)));
    fire.forEach(({e,r})=>{const k=Math.min(1,t/480);e.setAttribute('r',q*r*(.45+.55*Math.sqrt(k)));e.setAttribute('opacity',.95*(1-k*k));});
    rings.forEach(({at,r,w,e})=>{const k=Math.min(1,Math.max(0,(t-at)/620)),o=1-Math.pow(1-k,2);e.setAttribute('r',q*r*o+1);e.setAttribute('stroke-width',Math.max(.5,q*w*(1-k)));e.setAttribute('opacity',t<at?0:1-k);});
    rubble.forEach(({a,d,up,e},k)=>{e.setAttribute('transform','translate('+(x+Math.cos(a)*d*q*out)+','+(y+Math.sin(a)*d*q*.8*out-Math.sin(s*Math.PI)*up*q)+') rotate('+(s*(k%2?520:-430))+')');e.setAttribute('opacity',s<.7?1:(1-s)/.3);});
    smoke.forEach(({a,d,e})=>{e.setAttribute('cx',x+Math.cos(a)*d*q*out);e.setAttribute('cy',y+Math.sin(a)*d*q*.7*out-s*q*.5);e.setAttribute('r',q*(.2+.32*s));e.setAttribute('opacity',.5*Math.min(1,s*5)*(1-s));});
    if(s<1)requestAnimationFrame(step);else svg.removeChild(g);
  };
  requestAnimationFrame(step);
}
// the whole board jolts with it, unless the player's device asks for less motion
function meteorShake(q){
  const b=document.getElementById('board-wrap');
  if(!b||!b.animate||(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches))return;
  const a=Math.min(11,q*.15);
  b.animate([0,1,-.85,.65,-.45,.28,-.14,0].map((k,i)=>({transform:'translate('+(k*a*(i%2?.7:-.5)).toFixed(1)+'px,'+(k*a).toFixed(1)+'px)'})),{duration:460,easing:'ease-out'});
}

// ── the turn waits for it ────────────────────────────────────────────────────
// The head of `color`'s turn: with a meteor of its own about to land, nobody can act until it has, then `then` runs
// (which deals the damage, through runMeteors); with none, `then` runs at once. A new game begun meanwhile drops it.
function landMeteors(color,then){
  const boxes=meteors.filter(m=>m.color===color&&m.turns<=1).map(m=>m.tiles);
  if(!boxes.length){then();return;}
  // online, the other player is sent the board as it stood, to see the same fall over it (broadcastState)
  if(pvpActive)meteorFell={boxes,pieces:JSON.parse(JSON.stringify(pieces))};
  const strike=()=>{then();boxes.forEach(b=>b.forEach(j=>flashSq(j,'hit-flash')));};   // after its render, which redraws the squares
  if(fastPlay()){strike();return;}
  const board=pieces,was=thinking;
  lockTurn();render();setStatus('A meteor is falling!');
  meteorFall(boxes,()=>{
    if(pieces!==board)return;
    thinking=was;turnPlaying=false;
    strike();
  });
}
let meteorFell=null;   // what landed as this turn passed, until it has been sent (js/pvp.js)
// the receiving end: the fall over the board as it stood, then `then` brings in the board after it
function meteorsSeenFalling(fell,then){
  const board=pieces=fell.pieces.map(p=>p?{...p}:null);
  thinking=true;render();
  meteorFall(fell.boxes,()=>{
    if(pieces!==board||!pvpActive)return;
    thinking=false;then();
    fell.boxes.forEach(b=>b.forEach(j=>{
      flashSq(j,'hit-flash');
      if(board[j]&&!pieces[j]){showDeath(j,board[j].color,board[j].type);SFX.fall(board[j].type);}
    }));
  });
}
