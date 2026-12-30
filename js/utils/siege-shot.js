// ── THE SIEGE'S SHOT ─────────────────────────────────────────────────────────
// As big a moment as the Mage's meteor (the user, 2026-12-29: "as visually dynamic as meteor"). The tower braces, the gun
// on its roof goes off in a tongue of flame and a cloud of smoke, the burning shell climbs over the board with its
// shadow under it and comes down harder than it went up, and it bursts with the meteor's own blast (meteorBlast in
// js/utils/meteor.js), a little smaller. The board jolts, fire runs out to the eight squares its splash catches
// (siegeSplash in js/combat.js), and whoever still stands there is thrown a hop.
// The damage is dealt (cb) as the fire reaches those squares; the rest plays out by itself.
const SIEGE_BRACE=130,SIEGE_FLY=600;   // ms: until it fires, and in the air (js/utils/realtime.js waits for it too)
STRIKES.siege=function(i,at,a,t,cb){
  const q=sqPx,svg=document.getElementById('wep-overlay'),gun={x:a.sx+q*.27,y:a.sy-q*.38},dx=t.sx-a.sx,side=dx<0?-1:1;
  // it sinks as the fuse burns, jumps back with the shot, and rocks to rest
  fxBody(i,[{transform:'none'},{transform:'scale(1.08,.88)',offset:.17},{transform:fxMove(-dx*.07-side*q*.05,q*.03,-side*11,'.95,1.1'),offset:.25},
    {transform:fxMove(side*q*.03,0,side*5),offset:.45},{transform:fxMove(0,0,-side*2),offset:.65},{transform:'none'}],760);
  const fuse=fxEl('circle',{cx:gun.x-q*.3,cy:gun.y+q*.12,r:q*.05,fill:'#FFE08A'});
  fxRun(SIEGE_BRACE,k=>fuse.setAttribute('r',q*(.04+.05*Math.abs(Math.sin(k*14)))),()=>{fuse.remove();siegeFire(gun,q);siegeFlight(svg,gun,a,t,q,()=>siegeBurst(svg,at,t,q,cb));});
};
// the muzzle: a tongue of flame the way the gun points, a flash, and smoke rolling off
function siegeFire(gun,q){
  SFX.cannon();
  const g=fxEl('g',{});
  [['#FF5A1E',1,.3],['#FFA63A',.75,.2],['#FFF0B8',.48,.11]].forEach(([fill,len,w])=>fxEl('path',{d:'M0 '+-q*w*.5+' Q'+q*len*.5+' '+-q*w*1.5+' '+q*len+' 0 Q'+q*len*.5+' '+q*w*1.5+' 0 '+q*w*.5+'Z',fill},g));
  fxRun(210,k=>{g.setAttribute('transform','translate('+gun.x+','+gun.y+') rotate(-28) scale('+(.5+.7*Math.sqrt(k)).toFixed(2)+','+(1-.5*k).toFixed(2)+')');g.setAttribute('opacity',1-k*k);},()=>g.remove());
  fxStar(gun.x+q*.12,gun.y-q*.06,.6,'#FFF3C4',200);
  fxPuffs(gun.x+q*.15,gun.y-q*.05,{n:9,spread:.6,flat:.7,r:.15,ms:760,up:.45,fill:'#A9A29A',op:.7});
  fxRing(gun.x+q*.1,gun.y,.7,'#FFD28A',260);
}
function siegeFlight(svg,gun,a,t,q,then){
  const shadow=fxEl('ellipse',{fill:'#000',opacity:0}),trail=fxEl('g',{}),g=fxEl('g',{}),tail=fxEl('g',{},g),R=q*.21,arc=q*1.75;
  const flames=[['#FF5A1E',.62,1.1,4.6],['#FF9A2E',.8,.84,3.3],['#FFE08A',.92,.54,2.1]].map(([fill,opacity,w,len])=>({e:fxEl('path',{fill,opacity},tail),w:w*R,len:len*R}));
  const ball=fxEl('g',{},g);
  fxEl('circle',{r:R,fill:'#3B3940',stroke:'#FF8A35','stroke-width':Math.max(2,q*.045)},ball);
  fxEl('path',{d:'M'+-R*.6+' '+R*.25+' Q0 '+R*.95+' '+R*.65+' '+R*.05,fill:'none',stroke:'#FFC04A','stroke-width':Math.max(1.5,q*.05),'stroke-linecap':'round'},ball);
  fxEl('ellipse',{cx:-R*.35,cy:-R*.4,rx:R*.3,ry:R*.18,fill:'#fff',opacity:.45},ball);
  const go=s=>s<.5?s*(1.12-.24*s):1-(1-s)*(1-s)*2,at=s=>{const u=go(s);return[gun.x+(t.sx-gun.x)*u,gun.y+(t.sy-gun.y)*u-4*u*(1-u)*arc];};   // slows at the top, then drops
  let left=0;
  fxRun(SIEGE_FLY,s=>{
    const u=go(s),[x,y]=at(s),[bx,by]=at(Math.max(0,s-.03)),[nx,ny]=at(Math.min(1,s+.03)),high=4*u*(1-u),now=s*1000;
    g.setAttribute('transform',fxAt(x,y,0,.85+.65*high));                     // nearer the eye the higher it is
    tail.setAttribute('transform','rotate('+(Math.atan2(ny-by,nx-bx)*180/Math.PI+90)+')');
    ball.setAttribute('transform','rotate('+s*540+')');
    flames.forEach((f,k)=>{const len=f.len*(.75+.4*s)*(1+.14*Math.sin(now/22+k*2.1)),w=f.w;f.e.setAttribute('d','M'+-w+' 0 Q'+-w*.9+' '+len*.5+' '+w*.25*Math.sin(now/31+k)+' '+len+' Q'+w*.9+' '+len*.5+' '+w+' 0 A'+w+' '+w+' 0 0 0 '+-w+' 0Z');});
    shadow.setAttribute('cx',a.sx+(t.sx-a.sx)*u);shadow.setAttribute('cy',a.sy+(t.sy-a.sy)*u+q*.28);
    shadow.setAttribute('rx',q*(.36-.16*high));shadow.setAttribute('ry',q*(.17-.08*high));shadow.setAttribute('opacity',.42-.2*high);
    for(;left<=s*13;left++){                                                   // smoke and embers strung out behind it
      const e=fxEl('circle',{cx:x,cy:y,fill:left%3?'#6E625A':'#FFB040'},trail),r=q*(left%3?.1:.05),n=left;
      fxRun(520,k=>{e.setAttribute('r',r*(1+(n%3?1.1*k:-.5*k)));e.setAttribute('cy',y+(n%3?-q*.12:q*.3)*k);e.setAttribute('opacity',(n%3?.5:.95)*(1-k));},()=>{e.remove();if(!trail.childNodes.length&&!g.isConnected)trail.remove();});
    }
  },()=>{g.remove();shadow.remove();then();});
}
function siegeBurst(svg,at,t,q,cb){
  const el=(tag,attrs,into)=>fxEl(tag,attrs,into);
  meteorBlast(svg,el,{x:t.sx,y:t.sy,n:at%7},q*.74);
  meteorShake(q*.75);SFX.shellHit();
  // the fire: one tall flame where it struck, and one running out along the ground to each square around it
  const fires=[{e:svgFlameShape(svg,q*.62),x:t.sx,y:t.sy,wait:0,run:0}];
  for(const j of adj8(at)){const c=sqCenter(j),diag=c.sx!==t.sx&&c.sy!==t.sy;fires.push({e:svgFlameShape(svg,q*.46),x:c.sx,y:c.sy,wait:diag?45:0,run:120});}
  const all=1000;let told=false;
  fxRun(all,k=>{
    const ms=k*all;
    if(ms>=120&&!told){told=true;cb();siegeThrow(at);}
    fires.forEach((f,n)=>{
      const r=fxPart(ms,f.wait,f.wait+f.run||1),b=ms-f.wait-f.run,end=fxPart(b,430+90*meteorNoise(n),760);
      const x=t.sx+(f.x-t.sx)*r,y=t.sy+(f.y-t.sy)*r,sc=(b<0?.4+.3*r:.7+.45*fxPart(b,0,110)+.09*Math.sin(b/48+n))*(1-.5*end);
      f.e.setAttribute('transform','translate('+x.toFixed(1)+','+(y+q*.1).toFixed(1)+') rotate('+(5*Math.sin(b/70+n*2)).toFixed(1)+') scale('+sc.toFixed(3)+')');
      f.e.setAttribute('opacity',ms<f.wait?0:.95*(1-end));
    });
  },()=>{fires.forEach(f=>f.e.remove());if(!told)cb();});
}
// those left standing around it are lifted off their feet, away from the blast
function siegeThrow(at){
  setTimeout(()=>{
    const c=sqCenter(at);
    for(const j of [at,...adj8(at)]){
      if(!pieces[j]||!squareSeen(j))continue;
      const p=sqCenter(j),x=(p.sx-c.sx)*.13,y=(p.sy-c.sy)*.13,r=(x||y)<0?-12:12;
      fxBody(j,[{transform:'none'},{transform:fxMove(x,y-sqPx*.22,r),offset:.32},{transform:fxMove(x*.5,y*.5,-r*.4,'1.07,.9'),offset:.68},{transform:'none'}],420);
    }
  },0);   // over the board as it stands after the damage
}
