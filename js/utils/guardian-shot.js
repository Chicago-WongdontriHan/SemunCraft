// ── THE GUARDIAN'S TWO BLOWS ─────────────────────────────────────────────────
// Its spiked iron ball strikes two ways, and each is drawn its own way (the user, 2026-12-29: "different animation for
// straight and L attack", with the Siege's weight). Straight, the ball is hurled along the ground and ploughs through
// everyone on the line (cardinalPath), tearing the earth open behind it, and crashes at the far end. For the L it is
// swung round over the tower on its chain, let go high into the air, and drops on the one square, which cracks under
// it. Iron and earth, never fire: that is the Siege's and the Mage's.
const GUARD_BRACE=130,GUARD_ROLL=520,GUARD_SWING=250,GUARD_LOB=470;   // ms
STRIKES.guardian=function(i,at,a,t,cb){
  const path=cardinalPath(i,at);
  if(path&&path.length)guardianPlough(i,a,path,cb);else guardianDrop(i,at,a,t,cb);
};
// a big iron ball with eight spikes standing off it, `R` across the iron
function spikedBall(into,R){
  const g=fxEl('g',{},into),turn=fxEl('g',{},g),line=Math.max(1.4,sqPx*.026),half=R*.4,tip=R*1.75,b=R*.8;
  for(let k=0;k<8;k++){const an=(k*45+22.5)*Math.PI/180,c=Math.cos(an),s=Math.sin(an);
    fxEl('polygon',{points:[c*b-s*half,s*b+c*half,c*tip,s*tip,c*b+s*half,s*b-c*half].map(v=>v.toFixed(2)).join(' '),fill:'#B4B6C6',stroke:'#1E1E26','stroke-width':line,'stroke-linejoin':'round'},turn);}
  fxEl('circle',{r:R,fill:'#565865',stroke:'#1E1E26','stroke-width':line*1.3},g);
  fxEl('path',{d:'M'+-R*.75+' '+R*.3+' Q0 '+R*1.05+' '+R*.75+' '+R*.3,fill:'none',stroke:'#33343D','stroke-width':R*.22,'stroke-linecap':'round'},g);
  fxEl('ellipse',{cx:-R*.34,cy:-R*.4,rx:R*.36,ry:R*.22,fill:'#fff',opacity:.5,transform:'rotate(-30 '+-R*.34+' '+-R*.4+')'},g);
  return{g,turn};
}
// the ground broken open round (x,y): jagged cracks running out, which close again after a while
function fxCracks(x,y,len,n,seed){
  const g=fxEl('g',{fill:'none','stroke-linejoin':'round','stroke-linecap':'round'}),lines=[];
  for(let k=0;k<n;k++){
    const an=(k+.6*meteorNoise(k+seed))/n*Math.PI*2,L=sqPx*len*(.65+.5*meteorNoise(k*3+seed));let d='M0 0';
    for(let j=1;j<=4;j++){const w=(meteorNoise(k*7+j*3+seed)-.5)*.62,r=L*j/4;d+=' L'+(Math.cos(an+w)*r).toFixed(1)+' '+(Math.sin(an+w)*r*.8).toFixed(1);}
    for(const[c,w]of[['#E9D9B0',.085],['#2B1B10',.045]])lines.push(fxEl('path',{d,stroke:c,'stroke-width':sqPx*w,pathLength:100,'stroke-dasharray':'100 100'},g));
  }
  g.setAttribute('transform','translate('+x+','+y+')');
  fxRun(820,k=>{const o=100*(1-Math.min(1,k*5));lines.forEach(l=>l.setAttribute('stroke-dashoffset',o));g.setAttribute('opacity',1-fxPart(k,.55,1));},()=>g.remove());
}
// the crash of iron on the ground
function guardianCrash(c,big,seed){
  fxCracks(c.sx,c.sy+sqPx*.12,.75*big,8,seed);
  fxRing(c.sx,c.sy+sqPx*.15,1.35*big,'#F3E6C4',420,.62);setTimeout(()=>fxRing(c.sx,c.sy+sqPx*.15,.95*big,'#B4B6C6',380,.62),70);
  fxChips(c.sx,c.sy+sqPx*.1,{n:12,r:.085,spread:2.1*big,fill:'#7A5A3A',ms:560});fxChips(c.sx,c.sy,{n:7,r:.05,spread:1.5*big,fill:'#E9D9B0',ms:460});
  fxPuffs(c.sx,c.sy+sqPx*.25,{n:12,spread:.95*big,flat:.45,r:.15,ms:620,up:.18,op:.7});
  fxStar(c.sx,c.sy,.75*big,'#FFF7DC',200);
}
// straight: along the ground, through all of them
function guardianPlough(i,a,path,cb){
  const q=sqPx,stops=path.map(j=>({j,c:sqCenter(j),done:false})),end=stops[stops.length-1].c;
  const dx=end.sx-a.sx,dy=end.sy-a.sy,D=Math.hypot(dx,dy)||1,ux=dx/D,uy=dy/D,ends=end.sx+ux*q*.12,endy=end.sy+uy*q*.12,side=ux<-.1?-1:1;
  fxBody(i,[{transform:'none'},{transform:fxMove(-ux*q*.14,-uy*q*.14,-side*9,'1.05,.93'),offset:.2},{transform:fxMove(ux*q*.17,uy*q*.17,side*11),offset:.34},{transform:'none'}],620);
  setTimeout(()=>{
    SFX.plough();fxPuffs(a.sx+ux*q*.3,a.sy+uy*q*.3+q*.2,{n:6,spread:.4,flat:.5,r:.11,ms:420});
    // the furrow: a torn dark line, pale at its lips, that follows the ball
    let d='M'+(a.sx+ux*q*.35)+' '+(a.sy+uy*q*.35);const steps=Math.max(5,Math.round(D/q*5));
    for(let k=1;k<=steps;k++){const f=.35*q+(D-.35*q)*k/steps,w=k===steps?0:(meteorNoise(k*5+i)-.5)*q*.2;d+=' L'+(a.sx+ux*f-uy*w).toFixed(1)+' '+(a.sy+uy*f+ux*w).toFixed(1);}
    const rut=[['#E9D9B0',.24],['#5A3A20',.17],['#2B1B10',.08]].map(([c,w])=>fxEl('path',{d,fill:'none',stroke:c,'stroke-width':q*w,'stroke-linejoin':'round','stroke-linecap':'round',pathLength:100,'stroke-dasharray':'100 101','stroke-dashoffset':100,transform:'translate(0,'+q*.27+')'}));   // at their feet
    const shade=fxEl('ellipse',{rx:q*.36,ry:q*.14,fill:'#000',opacity:.32}),R=q*.23,ball=spikedBall(null,R);
    let dirt=0;
    fxRun(GUARD_ROLL,k=>{
      const u=.35*k+.65*k*k,f=u*D,x=a.sx+(ends-a.sx)*u,y=a.sy+(endy-a.sy)*u,hop=Math.abs(Math.sin(f/q*Math.PI))*q*.07;
      ball.g.setAttribute('transform',fxAt(x,y-hop));ball.turn.setAttribute('transform','rotate('+side*f/R*42+')');
      shade.setAttribute('cx',x);shade.setAttribute('cy',y+q*.26);
      rut.forEach(r=>r.setAttribute('stroke-dashoffset',100*(1-fxPart(u,.35*q/D,1))));
      if(f>dirt*q*.42+q*.3){dirt++;fxChips(x-ux*q*.2,y+q*.12,{n:5,r:.06,spread:1.1,fill:'#7A5A3A',ms:380});}
      for(const s of stops)if(!s.done&&Math.hypot(s.c.sx-a.sx,s.c.sy-a.sy)<=f+q*.25){
        s.done=true;const p=pieces[s.j];
        if(!isFoe(p,pieces[i]?pieces[i].color:viewColor()))continue;
        fxStar(s.c.sx,s.c.sy,.6,'#FFF3C4',220);fxRing(s.c.sx,s.c.sy,.6,'#fff',240);   // knocked aside as it goes through
        if(squareSeen(s.j))fxBody(s.j,[{transform:'none'},{transform:fxMove(-uy*q*.2+ux*q*.1,ux*q*.2+uy*q*.1-q*.12,20),offset:.35},{transform:'none'}],340);
      }
    },()=>{
      SFX.crash();guardianCrash({sx:ends,sy:endy},.85,i);meteorShake(q*.6);
      fxRun(240,k=>ball.g.setAttribute('opacity',1-k),()=>{ball.g.remove();shade.remove();});
      fxRun(700,k=>rut.forEach(r=>r.setAttribute('opacity',1-fxPart(k,.3,1))),()=>rut.forEach(r=>r.remove()));
      setTimeout(cb,70);
    });
  },GUARD_BRACE);
}
// the L: round on its chain, up, and straight down on them
function guardianDrop(i,at,a,t,cb){
  const q=sqPx,top={x:a.sx,y:a.sy-q*.3},R=q*.23,side=t.sx<a.sx?-1:1,spin=q*.62;
  const chain=fxEl('line',{stroke:'#1E1E26','stroke-width':q*.075,'stroke-linecap':'round'}),links=fxEl('line',{stroke:'#B4B6C6','stroke-width':q*.04,'stroke-dasharray':q*.07+' '+q*.05});
  const blur=fxEl('ellipse',{cx:top.x,cy:top.y,rx:spin,ry:spin*.42,fill:'none',stroke:'#DDE0EC','stroke-width':q*.06,opacity:0});
  const ball=spikedBall(null,R),turns=Math.PI*3;
  const round=k=>{const an=(side>0?Math.PI:0)+side*turns*k*k*.5+side*turns*k*.5;return[top.x+Math.cos(an)*spin*Math.min(1,k*3),top.y+Math.sin(an)*spin*.42*Math.min(1,k*3)-q*.12*k];};
  fxBody(i,[{transform:'none'},{transform:'rotate(-5deg)',offset:.12},{transform:'rotate(6deg)',offset:.26},{transform:fxMove(0,-q*.06,side*9,'.97,1.06'),offset:.42},{transform:'none'}],620);
  SFX.whirlChain();
  const hold=(x,y)=>[chain,links].forEach(l=>{l.setAttribute('x1',top.x);l.setAttribute('y1',top.y);l.setAttribute('x2',x);l.setAttribute('y2',y);});
  fxRun(GUARD_SWING,k=>{const[x,y]=round(k);hold(x,y);ball.g.setAttribute('transform',fxAt(x,y,0,.55+.4*k));ball.turn.setAttribute('transform','rotate('+k*300+')');blur.setAttribute('opacity',.5*Math.min(1,k*3));},()=>{
    chain.remove();links.remove();fxRun(160,k=>blur.setAttribute('opacity',.5*(1-k)),()=>blur.remove());
    const[x0,y0]=round(1),arc=q*2.1,shade=fxEl('ellipse',{cx:t.sx,cy:t.sy+q*.24,fill:'#000',opacity:0}),streak=fxEl('path',{fill:'#DDE0EC',opacity:0});
    streak.parentNode.insertBefore(ball.g,null);   // the ball over its own shadow and streak
    fxRun(GUARD_LOB,k=>{
      const u=k<.5?k*(1.2-.4*k):1-2*(1-k)*(1-k),h=4*u*(1-u),along=1-Math.pow(1-Math.min(1,k/.72),2),x=x0+(t.sx-x0)*along,y=y0+(t.sy-y0)*(k<.72?along*.6:.6+.4*fxPart(k,.72,1))-h*arc,fall=fxPart(k,.62,1);
      ball.g.setAttribute('transform',fxAt(x,y,0,.95+.7*h));ball.turn.setAttribute('transform','rotate('+k*520*side+')');
      shade.setAttribute('rx',q*(.12+.34*k));shade.setAttribute('ry',q*(.05+.14*k));shade.setAttribute('opacity',.45*k);   // it grows on the square it will hit
      streak.setAttribute('d','M'+(x-R*.8)+' '+y+' L'+x+' '+(y-q*1.5*fall)+' L'+(x+R*.8)+' '+y+'Z');streak.setAttribute('opacity',.55*fall);
    },()=>{
      streak.remove();SFX.crash();guardianCrash(t,1.1,at);meteorShake(q*.75);
      if(squareSeen(at))fxBody(at,[{transform:'scale(1.25,.55)'},{transform:'scale(1.12,.78)',offset:.45},{transform:'none'}],300);   // flattened under it
      fxRun(300,k=>{ball.g.setAttribute('transform',fxAt(t.sx,t.sy-q*.12*Math.sin(Math.min(1,k*1.6)*Math.PI),0,.95));ball.g.setAttribute('opacity',1-fxPart(k,.45,1));shade.setAttribute('opacity',.45*(1-k));},()=>{ball.g.remove();shade.remove();});
      setTimeout(cb,150);
    });
  });
}
