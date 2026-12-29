// ── WHAT A SKILL LOOKS LIKE ──────────────────────────────────────────────────
// skillFx(kind, from, to) draws a skill as it is used, once the board shows what it did; nothing waits for it. An
// enemy's is drawn only as far as you can see the squares it touches (squareSeen in js/state.js).
const HELMET_ART='<path d="M-14 6 C-14 -12 14 -12 14 6 Z" fill="#AEB8C4" stroke="#3A2614" stroke-width="3" stroke-linejoin="round"/><path d="M0 -8 V6" stroke="#6F7B88" stroke-width="2.4"/><path d="M-16 6 H16" stroke="#3A2614" stroke-width="6" stroke-linecap="round"/><path d="M-15 6 H15" stroke="#8792A0" stroke-width="2.6" stroke-linecap="round"/>';
const SKILL_FX={
  // the bishop's crook sends a thread of light, and an eye opens over the squares it lights
  scry(from,to){
    const c=sqCenter(to),q=sqPx,g=fxEl('g',{opacity:0}),W=q*1.15,H=q*.68;
    const lid=fxEl('g',{},g);
    fxEl('path',{d:'M'+-W+' 0 Q0 '+-H*1.7+' '+W+' 0 Q0 '+H*1.7+' '+-W+' 0Z',fill:'#7FC8FF','fill-opacity':.28,stroke:'#DFF3FF','stroke-width':q*.07,'stroke-linejoin':'round'},lid);
    fxEl('circle',{r:q*.36,fill:'#4FA8F0','fill-opacity':.75,stroke:'#DFF3FF','stroke-width':q*.05},lid);fxEl('circle',{r:q*.15,fill:'#0E2A4A'},lid);fxEl('circle',{cx:-q*.09,cy:-q*.1,r:q*.06,fill:'#fff'},lid);
    if(squareSeen(from)){const p=fxTip(sqCenter(from)),l=fxEl('line',{x1:p.x,y1:p.y,x2:p.x,y2:p.y,stroke:'#CDEBFF','stroke-width':q*.05,'stroke-linecap':'round'});
      fxStar(p.x,p.y,.28,'#DFF3FF',300);
      fxRun(420,k=>{const f=fxPart(k,0,.5),b=fxPart(k,.45,1);l.setAttribute('x1',p.x+(c.sx-p.x)*b);l.setAttribute('y1',p.y+(c.sy-p.y)*b);l.setAttribute('x2',p.x+(c.sx-p.x)*f);l.setAttribute('y2',p.y+(c.sy-p.y)*f);},()=>l.remove());}
    setTimeout(()=>fxRing(c.sx,c.sy,1.7,'#BFE6FF',520),260);
    fxRun(1100,k=>{const o=fxPart(k,.16,.38),s=1-fxPart(k,.8,.95);g.setAttribute('opacity',Math.min(1,o*2)*(1-fxPart(k,.86,1)));
      lid.setAttribute('transform','translate('+c.sx+','+c.sy+') scale(1,'+Math.max(.04,o*(2-o)*s).toFixed(3)+')');},()=>g.remove());
  },
  // light from the crook catches the helmet and pulls it off the pawn's head
  strip(from,to){
    const a=sqCenter(from),t=sqCenter(to),p=fxTip(a),s=sqPx/52,side=t.sx<a.sx?-1:1;
    if(squareSeen(from)){const l=fxEl('path',{fill:'none',stroke:'#8CFFB0','stroke-width':sqPx*.06,'stroke-linecap':'round'});
      fxRun(320,k=>{const f=Math.min(1,k*2.2),x=p.x+(t.sx-p.x)*f,y=p.y+(t.sy-sqPx*.25-p.y)*f;l.setAttribute('d','M'+p.x+' '+p.y+' Q'+(p.x+x)/2+' '+(Math.min(p.y,y)-sqPx*.4)+' '+x+' '+y);l.setAttribute('opacity',1-fxPart(k,.55,1));},()=>l.remove());
      fxStar(p.x,p.y,.24,'#CFFFDC',240);}
    const h=fxEl('g',{});h.innerHTML=HELMET_ART;
    fxRun(720,k=>{const u=fxPart(k,.18,1);h.setAttribute('transform',fxAt(t.sx+side*sqPx*.75*u,t.sy-sqPx*.2-sqPx*2.6*u*(1-u)+sqPx*.45*u*u,side*400*u,s));h.setAttribute('opacity',1-fxPart(k,.75,1));},()=>h.remove());
    setTimeout(()=>fxChips(t.sx,t.sy-sqPx*.2,{n:5,r:.04,fill:'#E8EEF5',ms:300,spread:.9}),130);
  },
  // a helmet comes down on the pawn's head, and rings
  fortify(i){
    const c=sqCenter(i),h=fxEl('g',{}),s=sqPx/52;h.innerHTML=HELMET_ART;
    fxRun(280,k=>{h.setAttribute('transform',fxAt(c.sx,c.sy-sqPx*(.17+.95*(1-k*k)),0,s));h.setAttribute('opacity',Math.min(1,k*4));},()=>{
      h.remove();fxRing(c.sx,c.sy-sqPx*.1,.55,'#FFE9A0',300);
      [[-.32,-.28],[.34,-.2],[.05,-.5]].forEach(([x,y],k)=>setTimeout(()=>fxStar(c.sx+x*sqPx,c.sy+y*sqPx,.18,'#FFF7D0',260),k*60));
      fxBody(i,[{transform:'none'},{transform:'scale(1.08,.88)',offset:.3},{transform:'scale(.97,1.05)',offset:.65},{transform:'none'}],260);
    });
  },
  // embers gather at the Mage's crook and a spark goes up to call the rock down
  meteor(from){
    if(!squareSeen(from))return;
    const p=fxTip(sqCenter(from)),bits=[];
    for(let k=0;k<8;k++)bits.push(fxEl('circle',{r:sqPx*.05,fill:k%2?'#FFB04A':'#FF6A2E',opacity:0}));
    fxBody(from,[{transform:'none'},{transform:'translate(0,-7%) scale(1.04)',offset:.45},{transform:'none'}],520);
    fxRun(320,k=>bits.forEach((b,n)=>{const a=n/8*Math.PI*2+k*3,r=sqPx*.55*(1-k);b.setAttribute('cx',p.x+Math.cos(a)*r);b.setAttribute('cy',p.y+Math.sin(a)*r);b.setAttribute('opacity',Math.min(1,k*3));}),()=>{
      bits.forEach(b=>b.remove());fxStar(p.x,p.y,.4,'#FFD28A',260);SFX.fire();
      const g=fxEl('g',{}),far=p.y+sqPx*2,tail=svgFlameShape(g,sqPx*.3);tail.setAttribute('opacity','1');tail.setAttribute('transform','rotate(180) scale(1,2.2)');fxEl('circle',{r:sqPx*.1,fill:'#FFF1A8'},g);
      fxRun(420,k=>{const e=k*k;g.setAttribute('transform',fxAt(p.x+e*far*.3,p.y-e*far,17));g.setAttribute('opacity',1-fxPart(k,.7,1));},()=>g.remove());
    });
  },
  // Pip folds into a point of light on one square and springs out of it on the other
  blink(from,to){
    const a=sqCenter(from),t=sqCenter(to),q=sqPx;
    const flash=(c,ms,open)=>{const e=fxEl('ellipse',{cx:c.sx,cy:c.sy,fill:'#CFE0FF',opacity:0});
      fxRun(ms,k=>{const u=open?k:1-k;e.setAttribute('rx',q*(.05+.3*u));e.setAttribute('ry',q*(.75-.35*u));e.setAttribute('opacity',.85*Math.sin(k*Math.PI));},()=>e.remove());};
    const motes=(c,out)=>{for(let n=0;n<8;n++){const an=n/8*Math.PI*2+.3,e=fxEl('path',{d:fxStarPath(q*.09),fill:n%2?'#9FC2FF':'#fff',opacity:0});
      fxRun(340,k=>{const r=q*.6*(out?1-(1-k)*(1-k):1-k);e.setAttribute('transform',fxAt(c.sx+Math.cos(an)*r,c.sy+Math.sin(an)*r,k*180));e.setAttribute('opacity',Math.sin(k*Math.PI));},()=>e.remove());}};
    flash(a,260,false);motes(a,false);
    fxBody(to,[{transform:'scale(.05,1.5)',opacity:0},{transform:'scale(.05,1.5)',opacity:0,offset:.35},{transform:'scale(1.15,.9)',opacity:1,offset:.7},{transform:'none',opacity:1}],480);
    setTimeout(()=>{flash(t,300,true);motes(t,true);fxRing(t.sx,t.sy,.7,'#9FC2FF',340);},170);
  },
  // three blades' light going round Pip, out to the squares he strikes
  whirl(i){
    const c=sqCenter(i),g=fxEl('g',{}),arcs=[];
    for(let n=0;n<3;n++)for(const[r,w,o]of[[2.25,.34,.75],[1.35,.26,.55]]){
      const R=sqPx*r,A=1.35,x=Math.cos(A)*R,y=Math.sin(A)*R,In=R-sqPx*w;
      arcs.push(fxEl('path',{d:'M'+R+' 0 A'+R+' '+R+' 0 0 1 '+x+' '+y+' A'+In*1.02+' '+In*1.02+' 0 0 0 '+R+' 0Z',fill:'#DCE9FF',stroke:'#fff','stroke-width':1.5,opacity:o,transform:'rotate('+(n*120+(r<2?60:0))+')'},g));
    }
    fxRun(560,k=>{const e=1-(1-k)*(1-k);g.setAttribute('transform',fxAt(c.sx,c.sy,-e*500,.35+.65*Math.min(1,e*1.4)));g.setAttribute('opacity',Math.min(1,k*8)*(1-fxPart(k,.6,1)));},()=>g.remove());
    fxPuffs(c.sx,c.sy,{n:12,spread:2,flat:1,r:.08,ms:560,up:0,op:.5});
  },
  heal(from,to){attackAnim(from,to,'heal',()=>{});},
};
function skillFx(kind,from,to){
  if(fastPlay()||calm()||!SKILL_FX[kind])return;
  const p=pieces[to===undefined||kind==='blink'?(to===undefined?from:to):from];
  if((!p||p.color!==viewColor())&&!squareSeen(to===undefined?from:to))return;
  setTimeout(()=>SKILL_FX[kind](from,to),0);   // over the board as it is drawn next
}
