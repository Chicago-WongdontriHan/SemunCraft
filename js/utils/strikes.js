// ── HOW EACH PIECE STRIKES ───────────────────────────────────────────────────
// Every blow is drawn from what the piece carries (the user, 2026-12-29: "more visually matching with the pieces"):
// the pawn's sword (attackAnim in js/combat.js), the horse's hooves, the tower's stones, the green light of the
// bishop's crook, lightning from the Queen's sceptre, the King's own sceptre. Drawn on #wep-overlay, under the fog.
// Nothing here may call Math.random: the parity tests seed it for the game's own draws (meteorNoise instead).
const FX_LINE='#3A2614';
function fxEl(tag,attrs,into){
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const k in attrs)e.setAttribute(k,attrs[k]+'');
  (into||document.getElementById('wep-overlay')).appendChild(e);return e;
}
// calls draw(k) for k from 0 to 1 over `dur` ms, then done()
function fxRun(dur,draw,done){
  const start=performance.now();
  const step=ts=>{
    const k=Math.max(0,Math.min(1,(ts-start)/dur));
    draw(k);
    if(k<1)requestAnimationFrame(step);else if(done)done();
  };
  requestAnimationFrame(step);
}
const fxPart=(k,a,b)=>Math.max(0,Math.min(1,(k-a)/(b-a)));   // how far k has come between a and b
const fxAt=(x,y,rot,s)=>'translate('+x.toFixed(1)+','+y.toFixed(1)+')'+(rot?' rotate('+rot.toFixed(1)+')':'')+(s===undefined?'':' scale('+s.toFixed(3)+')');
// the piece itself moving with its blow, on its own square: over its neighbours, under the fog
function fxBody(i,frames,dur){
  const el=sqElAt(i),art=el&&el.querySelector('.piece-art');
  if(!art||!art.animate||calm())return;
  art.style.zIndex='7';
  art.animate(frames,{duration:dur,easing:'ease-out'}).finished.then(()=>{art.style.zIndex='1';},()=>{});
}
const fxMove=(x,y,rot,sc)=>'translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) rotate('+(rot||0)+'deg)'+(sc?' scale('+sc+')':'');
// a gun or a sling kicking back, away from what it fires at
function fxRecoil(i,a,t,far){
  const d=Math.hypot(t.sx-a.sx,t.sy-a.sy)||1,x=(t.sx-a.sx)/d*sqPx,y=(t.sy-a.sy)/d*sqPx;
  fxBody(i,[{transform:'none'},{transform:fxMove(-x*far,-y*far,x<0?4:-4,'1.03,.95'),offset:.22},{transform:fxMove(x*far*.25,y*far*.25),offset:.6},{transform:'none'}],360);
}
// round puffs going out and up: dust, smoke
function fxPuffs(x,y,o){
  const g=fxEl('g',{}),n=o.n||6,ps=[];
  for(let k=0;k<n;k++){
    const a=(k+meteorNoise(k*3+n))/n*Math.PI*2,d=sqPx*(o.spread||.35)*(.6+.6*meteorNoise(k*7+1));
    ps.push({e:fxEl('circle',{fill:o.fill||'#D8C7A2',opacity:0},g),dx:Math.cos(a)*d,dy:Math.sin(a)*d*(o.flat||.6),r:sqPx*(o.r||.09)*(.7+.6*meteorNoise(k*5+2))});
  }
  fxRun(o.ms||380,k=>{const e=1-(1-k)*(1-k);ps.forEach(p=>{
    p.e.setAttribute('cx',x+p.dx*e);p.e.setAttribute('cy',y+p.dy*e-sqPx*(o.up||.1)*e);
    p.e.setAttribute('r',p.r*(.5+.9*e));p.e.setAttribute('opacity',(o.op||.75)*(1-k));});},()=>g.remove());
}
// bits thrown up and falling back: chips of stone, sparks
function fxChips(x,y,o){
  const g=fxEl('g',{}),n=o.n||7,ps=[];
  for(let k=0;k<n;k++){
    const r=sqPx*(o.r||.07)*(.7+.7*meteorNoise(k+3));
    ps.push({e:fxEl('polygon',{points:[-r,-r*.5,r*.4,-r,r,r*.4,-r*.3,r].join(' '),fill:o.fill||'#CDBCA2',stroke:o.line||FX_LINE,'stroke-width':Math.max(1,sqPx*.018),'stroke-linejoin':'round'},g),
      vx:(k/(n-1)-.5)*sqPx*(o.spread||1.3),vy:sqPx*(.45+.45*meteorNoise(k*9)),spin:(meteorNoise(k*4)-.5)*700});
  }
  fxRun(o.ms||420,k=>ps.forEach(p=>{p.e.setAttribute('transform',fxAt(x+p.vx*k,y-p.vy*4*k*(1-k)*.8+sqPx*.2*k,p.spin*k));p.e.setAttribute('opacity',1-fxPart(k,.65,1));}),()=>g.remove());
}
// a ring running out over the ground
function fxRing(x,y,to,color,ms,flat){
  const e=fxEl('ellipse',{cx:x,cy:y,fill:'none',stroke:color});
  fxRun(ms||320,k=>{const r=sqPx*to*(1-(1-k)*(1-k));e.setAttribute('rx',r);e.setAttribute('ry',r*(flat||1));
    e.setAttribute('stroke-width',Math.max(.5,sqPx*.07*(1-k)));e.setAttribute('opacity',.9*(1-k));},()=>e.remove());
}
// a glint: a star of four long points that opens and shuts
const fxStarPath=r=>{const s=r*.16;return'M0 '+-r+' L'+s+' '+-s+' L'+r+' 0 L'+s+' '+s+' L0 '+r+' L'+-s+' '+s+' L'+-r+' 0 L'+-s+' '+-s+' Z';};
function fxStar(x,y,r,fill,ms,rot){
  const e=fxEl('path',{d:fxStarPath(sqPx*r),fill,opacity:0});
  fxRun(ms||300,k=>{e.setAttribute('transform',fxAt(x,y,(rot||0)+k*30,Math.sin(k*Math.PI)));e.setAttribute('opacity',Math.min(1,2.4*Math.sin(k*Math.PI)));},()=>e.remove());
}
// the pale crescent a blade leaves in the air, curving round (x,y) and facing `ang` (radians)
function fxSlash(x,y,ang,r,color,ms){
  const R=sqPx*r,a=Math.PI*.42,c=Math.cos(a)*R,s=Math.sin(a)*R;
  const e=fxEl('path',{d:'M'+c+' '+-s+' A'+R+' '+R+' 0 0 1 '+c+' '+s+' A'+R*1.5+' '+R*1.5+' 0 0 0 '+c+' '+-s+' Z',fill:color,stroke:'#fff','stroke-width':Math.max(1,sqPx*.02),opacity:0});
  const cx=x-Math.cos(ang)*R*.75,cy=y-Math.sin(ang)*R*.75,deg=ang*180/Math.PI;
  fxRun(ms||230,k=>{e.setAttribute('transform',fxAt(cx,cy,deg-55+85*Math.min(1,k*1.8),.75+.35*k));e.setAttribute('opacity',Math.min(1,k*6)*(1-fxPart(k,.45,1)));},()=>e.remove());
}
// a cross of light, on what the King's blow lands on
function fxCross(x,y,r,color,ms){
  const R=sqPx*r,w=R*.3,g=fxEl('g',{opacity:0});
  fxEl('path',{d:'M'+-w+' '+-R+'H'+w+'V'+-w*1.6+'H'+R*.75+'V'+w*.4+'H'+w+'V'+R+'H'+-w+'V'+w*.4+'H'+-R*.75+'V'+-w*1.6+'H'+-w+'Z',fill:color,stroke:'#fff','stroke-width':Math.max(1,sqPx*.03),'stroke-linejoin':'round'},g);
  fxRun(ms||340,k=>{g.setAttribute('transform',fxAt(x,y,0,.5+.7*(1-(1-k)*(1-k))));g.setAttribute('opacity',Math.min(1,k*7)*(1-fxPart(k,.4,1)));},()=>g.remove());
}
// where the head of the crook or the sceptre is, up at the right of the drawing
const fxTip=c=>({x:c.sx+sqPx*.27,y:c.sy-sqPx*.22});

const STRIKES={
  // the horse springs at its enemy, rears over it and comes down with both hooves
  knight(i,at,a,t,cb){
    const dx=t.sx-a.sx,dy=t.sy-a.sy,up=sqPx*.55,back=dx<0?1:-1,MS=480;
    fxBody(i,[{transform:'none'},{transform:fxMove(-dx*.08,-dy*.08,back*-5,'1.04,.92'),offset:.14},
      {transform:fxMove(dx*.5,dy*.5-up,back*22),offset:.42},{transform:fxMove(dx*.66,dy*.66,back*-16),offset:.58},
      {transform:fxMove(dx*.6,dy*.6,back*-6),offset:.7},{transform:'none'}],MS);
    SFX.hooves();
    setTimeout(()=>{
      [-1,1].forEach(s=>{const e=fxEl('path',{d:'M-5 6 C-9 -7 9 -7 5 6',fill:'none',stroke:'#fff','stroke-width':3.4,'stroke-linecap':'round'});   // a horseshoe either side
        fxRun(340,k=>{e.setAttribute('transform',fxAt(t.sx+s*sqPx*.17,t.sy+s*sqPx*.05,s*14,sqPx/60*(1.25-.25*Math.min(1,k*5))));e.setAttribute('opacity',1-fxPart(k,.4,1));},()=>e.remove());});
      fxPuffs(t.sx,t.sy+sqPx*.25,{n:7,spread:.45});fxRing(t.sx,t.sy+sqPx*.2,.55,'#F3E3B4',300,.5);
    },MS*.57);
    setTimeout(cb,MS);
  },
  // two horses at the gallop: the same, harder, with the ground shaking (the leap itself: paladinCharge)
  paladin(i,at,a,t,cb){STRIKES.knight(i,at,a,t,cb);setTimeout(()=>paladinStomp(t),280);},
  // a stone of its own wall, heaved from the battlements, that breaks on what it hits
  rook(i,at,a,t,cb){
    const x0=a.sx,y0=a.sy-sqPx*.35,g=fxEl('g',{}),R=sqPx*.19,arc=Math.max(sqPx*.12,Math.min(sqPx*.6,(y0+t.sy)/2-sqPx*.25));   // (never up off the board)
    fxEl('polygon',{points:[-R,-R*.7,-R*.2,-R*.95,R*.9,-R*.75,R,R*.5,R*.3,R*.9,-R*.85,R*.7].join(' '),fill:'#D9C7AC',stroke:FX_LINE,'stroke-width':Math.max(1.5,sqPx*.035),'stroke-linejoin':'round'},g);
    fxEl('path',{d:'M'+-R*.6+' '+-R*.1+' L'+R*.1+' '+R*.1+' L'+R*.2+' '+R*.6+' M'+R*.1+' '+R*.1+' L'+R*.6+' '+-R*.3,fill:'none',stroke:'#8C765A','stroke-width':Math.max(1,sqPx*.022)},g);
    fxBody(i,[{transform:'none'},{transform:'scale(1.05,.9)',offset:.2},{transform:'scale(.97,1.06)',offset:.42},{transform:'none'}],340);
    fxPuffs(x0,y0,{n:4,spread:.2,r:.06,ms:260});
    fxRun(400,k=>{g.setAttribute('transform',fxAt(x0+(t.sx-x0)*k,y0+(t.sy-y0)*k-Math.sin(k*Math.PI)*arc,k*420*(t.sx<a.sx?-1:1),.7+.3*Math.min(1,k*4)));},()=>{
      g.remove();SFX.stone();
      fxChips(t.sx,t.sy,{n:8,fill:'#D9C7AC'});fxPuffs(t.sx,t.sy+sqPx*.1,{n:7,spread:.45});
      setTimeout(cb,90);
    });
  },
  // he draws back and thrusts the crook at the enemy: a blade of green light darts off it and breaks into splinters.
  // Nothing like the heal below, and no + in it, which is the heal's own sign (the user, 2026-12-29)
  bishop(i,at,a,t,cb){
    const p=fxTip(a),d=Math.hypot(t.sx-p.x,t.sy-p.y)||1,ux=(t.sx-p.x)/d,uy=(t.sy-p.y)/d,deg=Math.atan2(uy,ux)*180/Math.PI,q=sqPx,side=ux<0?-1:1;
    fxBody(i,[{transform:'none'},{transform:fxMove(-ux*q*.14,-uy*q*.14,-side*13),offset:.3},{transform:fxMove(ux*q*.24,uy*q*.24,side*17),offset:.48},{transform:fxMove(ux*q*.18,uy*q*.18,side*11),offset:.68},{transform:'none'}],460);
    const g=fxEl('g',{opacity:0});
    fxEl('path',{d:'M'+q*.3+' 0 L'+-q*.05+' '+-q*.11+' L'+-q*.7+' 0 L'+-q*.05+' '+q*.11+' Z',fill:'#2FBF62',opacity:.75},g);
    fxEl('path',{d:'M'+q*.24+' 0 L0 '+-q*.05+' L'+-q*.4+' 0 L0 '+q*.05+' Z',fill:'#E4FFEC'},g);
    let sung=false;
    fxRun(400,k=>{                           // it leaves as the crook comes forward
      const f=fxPart(k,.46,1);if(f<=0)return;
      if(!sung){sung=true;SFX.bolt();}
      g.setAttribute('opacity',1);g.setAttribute('transform',fxAt(p.x+ux*d*f,p.y+uy*d*f,deg,1));
    },()=>{
      g.remove();fxRing(t.sx,t.sy,.45,'#8CFFB0',260);
      const bits=[-70,-42,-18,12,38,66].map((o,n)=>({r:(deg+o)*Math.PI/180,o:deg+o,l:.3+.2*meteorNoise(n*3+1),e:fxEl('path',{d:'M'+q*.16+' 0 L0 '+-q*.04+' L'+-q*.1+' 0 L0 '+q*.04+' Z',fill:n%2?'#5CF088':'#E4FFEC'})}));   // splinters, on past what it struck
      fxRun(300,k=>{const e=1-(1-k)*(1-k);bits.forEach(b=>{b.e.setAttribute('transform',fxAt(t.sx+Math.cos(b.r)*q*(.08+b.l*e),t.sy+Math.sin(b.r)*q*(.08+b.l*e),b.o,1.25-.7*k));b.e.setAttribute('opacity',1-fxPart(k,.55,1));});},()=>bits.forEach(b=>b.e.remove()));
      setTimeout(cb,90);
    });
  },
  // he stands tall and holds the crook up, and light comes down on the friend, small crosses rising through it
  heal(i,at,a,t,cb){
    const p=fxTip(a),g=fxEl('g',{opacity:0}),w=sqPx*.34;
    fxEl('path',{d:'M'+(t.sx-w*.6)+' '+(t.sy-sqPx*.95)+' H'+(t.sx+w*.6)+' L'+(t.sx+w)+' '+(t.sy+sqPx*.35)+' H'+(t.sx-w)+' Z',fill:'#8CFFB0',opacity:.4},g);
    fxEl('ellipse',{cx:t.sx,cy:t.sy+sqPx*.35,rx:w*1.15,ry:w*.4,fill:'#B9FFCB',opacity:.6},g);
    const signs=[0,1,2,3,4].map(k=>({e:fxEl('path',{d:'M0 -5V5M-5 0H5',stroke:'#fff','stroke-width':3.6,'stroke-linecap':'round'},g),x:t.sx+(k/4-.5)*w*1.7,off:meteorNoise(k*13)}));
    fxBody(i,[{transform:'none'},{transform:'translate(0,-10%) scale(1.04,1.08)',offset:.3},{transform:'translate(0,-10%) scale(1.04,1.08)',offset:.7},{transform:'none'}],600);
    const halo=fxEl('circle',{cx:p.x,cy:p.y,r:1,fill:'#DFFFE8'});
    let told=false;
    fxRun(620,k=>{
      const f=fxPart(k,0,.3),o=1-fxPart(k,.65,.9);halo.setAttribute('cy',p.y-sqPx*.1*f);halo.setAttribute('r',sqPx*(.06+.16*f));halo.setAttribute('opacity',.7*f*o);
      g.setAttribute('opacity',fxPart(k,.2,.36)*(1-fxPart(k,.78,1)));
      signs.forEach(s=>{const u=(fxPart(k,.2,1)*1.4+s.off)%1;s.e.setAttribute('transform',fxAt(s.x,t.sy+sqPx*(.3-1.05*u),0,sqPx/62));s.e.setAttribute('opacity',Math.sin(u*Math.PI));});
      if(k>.62&&!told){told=true;flashSq(at,'heal-flash');cb();}
    },()=>{halo.remove();g.remove();if(!told)cb();});
  },
  // the stone of her sceptre gathers light and looses a fork of lightning
  queen(i,at,a,t,cb){
    const p=fxTip(a),g=fxEl('g',{'stroke-linejoin':'round','stroke-linecap':'round',fill:'none'}),orb=fxEl('circle',{cx:p.x,cy:p.y,r:1,fill:'#D8FFE0',opacity:.9},g);
    const d=Math.hypot(t.sx-p.x,t.sy-p.y)||1,nx=-(t.sy-p.y)/d,ny=(t.sx-p.x)/d,n=Math.max(4,Math.round(d/sqPx*4));
    const main=['#FFC928','#FFF3B0','#fff'].map((c,k)=>fxEl('path',{stroke:c,'stroke-width':sqPx*[.13,.07,.03][k],opacity:0},g));
    const fork=fxEl('path',{stroke:'#FFE27A','stroke-width':sqPx*.03,opacity:0},g);
    fxBody(i,[{transform:'none'},{transform:'translate(0,-6%) scale(1.04)',offset:.35},{transform:'none'}],380);
    let shape=-1;
    fxRun(380,k=>{
      const c=fxPart(k,0,.34);orb.setAttribute('r',sqPx*(.05+.15*c)*(1-fxPart(k,.5,1)));
      if(k<.34)return;
      const now=Math.floor((k-.34)/.17);
      if(now!==shape){                     // the bolt jumps to a new path a few times
        if(shape<0)SFX.zap();
        shape=now;
        const q=j=>j===0||j===n?0:(meteorNoise(j*3.7+now*17+i)-.5)*sqPx*.42,pt=j=>[p.x+(t.sx-p.x)*j/n+nx*q(j),p.y+(t.sy-p.y)*j/n+ny*q(j)];
        let path='M'+p.x+' '+p.y;for(let j=1;j<=n;j++)path+=' L'+pt(j).map(v=>v.toFixed(1)).join(' ');
        main.forEach(e=>e.setAttribute('d',path));
        const[fx,fy]=pt(Math.floor(n/2)),s=now%2?1:-1;
        fork.setAttribute('d','M'+fx+' '+fy+' l'+(nx*s*sqPx*.22+(t.sx-p.x)/d*sqPx*.1)+' '+(ny*s*sqPx*.22+(t.sy-p.y)/d*sqPx*.1)+' l'+(t.sx-p.x)/d*sqPx*.22+' '+(t.sy-p.y)/d*sqPx*.22);
        fxStar(t.sx,t.sy,.38,'#FFF3B0',170,now*25);
      }
      const o=.6+.4*Math.cos(k*60);main.forEach(e=>e.setAttribute('opacity',o));fork.setAttribute('opacity',o*.9);
    },()=>{g.remove();fxChips(t.sx,t.sy,{n:6,r:.045,fill:'#7CFFA0',line:'#FFC928',ms:300});cb();});
  },
  // he raises the sceptre and brings it down
  king(i,at,a,t,cb){
    const dir=Math.atan2(t.sy-a.sy,t.sx-a.sx),side=t.sx<a.sx?-1:1,L=Math.min(sqPx*.95,Math.hypot(t.sx-a.sx,t.sy-a.sy)*.85),W=sqPx*.075;
    const hx=a.sx+Math.cos(dir)*sqPx*.18,hy=a.sy+Math.sin(dir)*sqPx*.18,g=fxEl('g',{opacity:0,'stroke-linejoin':'round'}),line={stroke:FX_LINE,'stroke-width':Math.max(1.5,sqPx*.03)};
    fxEl('rect',{x:0,y:-W/2,width:L*.84,height:W,rx:W/2,fill:'#F0C34A',...line},g);
    fxEl('circle',{cx:L*.86,cy:0,r:sqPx*.085,fill:'#3FCB6B',...line},g);
    fxEl('path',{d:'M'+(L*.86+sqPx*.08)+' 0h'+sqPx*.17+'M'+(L*.86+sqPx*.17)+' '+-sqPx*.06+'v'+sqPx*.12,stroke:'#F0C34A','stroke-width':sqPx*.055,'stroke-linecap':'round'},g);
    const dx=Math.cos(dir)*sqPx,dy=Math.sin(dir)*sqPx,MS=480;
    fxBody(i,[{transform:'none'},{transform:fxMove(-dx*.1,-dy*.1-sqPx*.05,-side*6),offset:.35},{transform:fxMove(dx*.2,dy*.2,side*8),offset:.6},{transform:'none'}],MS);
    let hit=false;
    fxRun(MS,k=>{
      const up=1-Math.pow(1-fxPart(k,0,.36),2),down=Math.pow(fxPart(k,.38,.58),2);
      g.setAttribute('transform',fxAt(hx,hy,dir*180/Math.PI-side*(115*up-115*down)));
      g.setAttribute('opacity',fxPart(k,0,.12)*(1-fxPart(k,.8,1)));
      if(!hit&&k>=.58){hit=true;SFX.smite();fxCross(t.sx,t.sy,.45,'#FFD75A',360);fxRing(t.sx,t.sy,.6,'#FFE9A0',340);}
    },()=>{g.remove();cb();});
  },
};
// The Paladin's leap, which ends on the square of whoever it felled (executeActions in js/combat.js). One blow of his
// fells anyone, and he is two knights and 3 Elixir, so it has to look like far more than a Knight's (the user, 2027-01-01:
// "paladin needs upgraded effect than a knight"): he gathers gold light, goes higher and longer behind a lance of light,
// with a broad band of gold after him, and where he lands the ground cracks under a burst.
const PALADIN_MS=460;
function paladinCharge(from,to,ms){
  if(fastPlay()||calm())return;
  const a=sqCenter(from),t=sqCenter(to),d=Math.hypot(t.sx-a.sx,t.sy-a.sy)||1,nx=-(t.sy-a.sy)/d,ny=(t.sx-a.sx)/d,q=sqPx;
  const at=k=>{const e=k*k*(3-2*k);return[a.sx+(t.sx-a.sx)*e,a.sy+(t.sy-a.sy)*e-Math.sin(k*Math.PI)*q*WALK_UP.charge];};   // the way he is drawn (walkPose)
  SFX.hooves();
  fxRing(a.sx,a.sy+q*.25,.8,'#FFD75A',300,.5);fxStar(a.sx+q*.2,a.sy-q*.3,.4,'#FFF3B0',240);
  const tail=160,g=fxEl('g',{fill:'none','stroke-linecap':'round','stroke-linejoin':'round'});
  const bands=[['#FFB52E',.5,.3,0],['#FFE27A',.26,.5,0],['#FFD75A',.06,.95,-.27],['#FFD75A',.06,.95,.27],['#fff',.07,.95,0]].map(([c,w,o,side])=>({e:fxEl('path',{stroke:c,'stroke-width':q*w},g),o,side}));
  fxRun(ms+tail,k=>{
    const T=k*(ms+tail)/ms,f=Math.min(1,T),b=Math.max(0,Math.min(1,T-.5));
    for(const{e,o,side}of bands){let p='';
      for(let n=0;n<=10;n++){const[x,y]=at(b+(f-b)*n/10);p+=(n?'L':'M')+(x+nx*side*q).toFixed(1)+' '+(y+ny*side*q).toFixed(1);}
      e.setAttribute('d',p);e.setAttribute('opacity',o*(1-fxPart(k,.72,1)));}
  },()=>g.remove());
  // the lance goes before him and comes down on the enemy
  const l=fxEl('g',{opacity:0});
  fxEl('path',{d:'M'+q*.95+' 0 L'+q*.2+' '+-q*.13+' L'+-q*.35+' '+-q*.05+' V'+q*.05+' L'+q*.2+' '+q*.13+' Z',fill:'#FFC93A',opacity:.8},l);
  fxEl('path',{d:'M'+q*.85+' 0 L'+q*.2+' '+-q*.05+' H'+-q*.3+' V'+q*.05+' H'+q*.2+' Z',fill:'#FFFBE6'},l);
  fxRun(ms,k=>{
    const[x,y]=at(k),[x0,y0]=at(Math.max(0,k-.06)),[x1,y1]=at(Math.min(1,k+.06)),s=.7+.3*fxPart(k,.3,.9);
    l.setAttribute('transform',fxAt(x,y-q*.05,Math.atan2(y1-y0,x1-x0)*180/Math.PI,s));l.setAttribute('opacity',fxPart(k,.18,.35));
  },()=>l.remove());
  setTimeout(()=>paladinStomp(t),ms*.94);
}
function paladinStomp(t){
  const q=sqPx,x=t.sx,y=t.sy,low=y+q*.25;
  SFX.smite();
  if(typeof fxCracks==='function')fxCracks(x,low,.8,7,3);
  // light standing up out of the ground, and a flash
  const fade=fxEl('linearGradient',{id:'paladin-beam',x1:0,y1:1,x2:0,y2:0});
  fxEl('stop',{offset:0,'stop-color':'#FFE27A'},fade);fxEl('stop',{offset:1,'stop-color':'#FFE27A','stop-opacity':0},fade);
  const beam=fxEl('path',{d:'M'+(x-q*.3)+' '+low+' L'+(x-q*.44)+' '+(y-q*1.1)+' H'+(x+q*.44)+' L'+(x+q*.3)+' '+low+' Z',fill:'url(#paladin-beam)'}),flash=fxEl('circle',{cx:x,cy:y,fill:'#FFFBE6'});
  fxRun(420,k=>{beam.setAttribute('opacity',.85*(1-k)*(1-k));flash.setAttribute('r',q*(.3+.5*Math.min(1,k*3)));flash.setAttribute('opacity',.9*(1-fxPart(k,0,.5)));},()=>{beam.remove();flash.remove();fade.remove();});
  fxRing(x,low,1.3,'#FFD75A',460,.5);setTimeout(()=>fxRing(x,low,.85,'#FFF3B0',380,.5),90);
  fxStar(x,y,1,'#FFD75A',380);fxStar(x,y,.62,'#fff',300,45);
  fxChips(x,y,{n:10,spread:2,r:.06,fill:'#FFD75A',ms:520});
  fxPuffs(x,y+q*.3,{n:12,spread:.95,flat:.4,r:.11,ms:480});
}

// a sword's mark where a pawn's swing lands; Pip's is wider, and shows on everyone his Powers let it reach
function swordMarks(attacker,target,a,t){
  const p=pieces[attacker],ang=Math.atan2(t.sy-a.sy,t.sx-a.sx);
  if(!p||!p.hero){fxSlash(t.sx,t.sy,ang,.42,'#EAF2FF');return;}
  fxSlash(t.sx,t.sy,ang,.6,'#BFD8FF',280);fxStar(t.sx,t.sy,.3,'#fff',240);
  for(const j of SemunHero.also(bossView(),attacker,target)){const c=sqCenter(j);if(isFoe(pieces[j],p.color))setTimeout(()=>fxSlash(c.sx,c.sy,Math.atan2(c.sy-a.sy,c.sx-a.sx),.5,'#BFD8FF',240),60);}
  if(p.hero.smash)fxRing(t.sx,t.sy,.7,'#BFD8FF',320);
}
