// ── THE MAGE'S FIRE ──────────────────────────────────────────────────────────
// Redrawn at the user's word (2026-12-29: "make mage's attack fire on the tile effect more appealing, currently it is too
// simple"). mageFire is the blast: a ball of fire runs down the line, and every square it passes bursts into a bank of
// flames that sway, throw embers and end in smoke. burnMark is what stays for a turn on the squares of flareTiles
// (js/state.js), the meteor's too: scorched ground with glowing cracks and low flames. Neither may call Math.random
// (meteorNoise instead: js/utils/meteor.js).
// a tongue of flame standing on 0,0, `h` high; `lean` bends its tip
function flamePath(h,w,lean){
  const n=v=>v.toFixed(1),x=lean*h;
  return 'M0,'+n(h*.06)+' C'+n(-w*1.15)+','+n(h*.04)+' '+n(-w)+','+n(-h*.42)+' '+n(-w*.28+x*.4)+','+n(-h*.62)
    +' C'+n(-w*.1+x*.6)+','+n(-h*.74)+' '+n(x*.9-w*.1)+','+n(-h*.88)+' '+n(x)+','+n(-h)
    +' C'+n(x+w*.2)+','+n(-h*.78)+' '+n(w*.75+x*.3)+','+n(-h*.6)+' '+n(w*.9)+','+n(-h*.32)+' C'+n(w*1.1)+','+n(-h*.04)+' '+n(w*.6)+','+n(h*.06)+' 0,'+n(h*.06)+' Z';
}
const FLAME_LAYERS=[['#D93A12',1,1],['#FF7A22',.78,.8],['#FFC247',.54,.58],['#FFF3C4',.28,.32]];   // colour, height, width
const flameSVG=(h,w,lean)=>FLAME_LAYERS.map(([c,a,b])=>'<path d="'+flamePath(h*a,w*b,lean)+'" fill="'+c+'"/>').join('');
function mageFire(a,pts,cb){
  const g=fxEl('g',{}),q=sqPx,N=meteorNoise,step=105,start0=90,burn=620;
  SFX.fire();
  const ground=fxEl('g',{},g),back=fxEl('g',{},g),front=fxEl('g',{},g);
  const beds=pts.map((p,t)=>{
    const at=start0+t*step,n=t*40;
    const scorch=fxEl('ellipse',{cx:p.sx,cy:p.sy+q*.12,rx:q*.47,ry:q*.36,fill:'#2A120A',opacity:0},ground);
    const glow=fxEl('ellipse',{cx:p.sx,cy:p.sy+q*.12,rx:q*.44,ry:q*.33,fill:'#FF6A1E',opacity:0},ground);
    const ring=fxEl('ellipse',{cx:p.sx,cy:p.sy+q*.1,rx:1,ry:1,fill:'none',stroke:'#FFE2A0',opacity:0},ground);
    // seven tongues, the back row first; the middle of a row stands tallest
    const tongues=[[-.27,-.02,.62],[0,-.08,.86],[.27,-.02,.66],[-.36,.24,.4],[-.13,.3,.56],[.14,.29,.52],[.36,.24,.42]].map(([x,y,h],k)=>{
      const e=fxEl('g',{opacity:0},front),v=N(n+k);e.innerHTML=flameSVG(q*h*(.9+.25*v),q*(.12+.05*v),(v-.5)*.4);
      return{e,x:p.sx+x*q,y:p.sy+(y+.08)*q,lag:k%3*28,s:v*6.3,w:52+v*34};
    });
    const embers=[...Array(9)].map((_,k)=>{const v=N(n+k+10),u=N(n+k+20);
      return{x:p.sx+(v-.5)*q*.8,y:p.sy+q*.2,up:q*(.7+.8*u),sway:(u-.5)*q*.5,lag:40+v*260,e:fxEl('circle',{r:q*(.018+.022*u),fill:k%2?'#FFD36B':'#FF8A35',opacity:0},front)};});
    const smoke=[0,1,2].map(k=>({x:p.sx+(N(n+k+30)-.5)*q*.5,y:p.sy-q*.15,e:fxEl('circle',{fill:'#4A3B34',opacity:0},back)}));
    return{at,p,scorch,glow,ring,tongues,embers,smoke};
  });
  // the ball that lights them, with its trail
  const ball=[['#FF6A1E',.2],['#FFC247',.14],['#FFF6D8',.075]].map(([fill,r])=>fxEl('circle',{fill,r:q*r},g));
  const trail=[...Array(7)].map((_,k)=>fxEl('circle',{fill:k%2?'#FF7A22':'#FFC247',r:q*.13*(1-k/8),opacity:0},back));
  const path=[a,...pts],runs=start0+(pts.length-1)*step;
  const along=t=>{
    if(t<=0)return path[0];
    const u=t<start0?t/start0:Math.min(path.length-1,1+(t-start0)/step),k=Math.min(path.length-2,Math.floor(u)),f=u-k,A=path[k],B=path[k+1];
    return{sx:A.sx+(B.sx-A.sx)*f,sy:A.sy+(B.sy-A.sy)*f};
  };
  const total=runs+burn+230;
  fxRun(total,s=>{
    const t=s*total,o=along(t),lit=t<runs+60?1:Math.max(0,1-(t-runs-60)/90);
    ball.forEach(e=>{e.setAttribute('cx',o.sx);e.setAttribute('cy',o.sy);e.setAttribute('opacity',lit);});
    trail.forEach((e,k)=>{const b=along(t-(k+1)*16);e.setAttribute('cx',b.sx);e.setAttribute('cy',b.sy);e.setAttribute('opacity',lit*.75*(1-k/8));});
    beds.forEach(b=>{
      const l=t-b.at,on=Math.max(0,Math.min(1,l/110)),off=Math.max(0,Math.min(1,(l-burn+170)/300));   // catching, and dying down
      b.scorch.setAttribute('opacity',.6*on);b.glow.setAttribute('opacity',on*(.55+.12*Math.sin(l/45))*(1-off));
      const r=Math.max(0,Math.min(1,l/260));b.ring.setAttribute('rx',q*(.1+.5*r));b.ring.setAttribute('ry',q*(.08+.4*r));b.ring.setAttribute('stroke-width',Math.max(.5,q*.09*(1-r)));b.ring.setAttribute('opacity',l<0?0:1-r);
      b.tongues.forEach(f=>{
        const m=Math.max(0,Math.min(1,(l-f.lag)/130)),grow=m<1?1.28*Math.sin(m*Math.PI*.58)/Math.sin(Math.PI*.58):1+.28*Math.max(0,1-(l-f.lag-130)/120);
        const h=Math.max(.01,grow*(1+.13*Math.sin(l/f.w+f.s)))*(1-.6*off),w=(1-.09*Math.sin(l/f.w+f.s))*(1-.35*off);
        f.e.setAttribute('transform','translate('+f.x.toFixed(1)+','+f.y.toFixed(1)+') skewX('+(9*Math.sin(l/(f.w*1.4)+f.s)).toFixed(1)+') scale('+(w*Math.min(1,m*1.4)).toFixed(3)+','+h.toFixed(3)+')');
        f.e.setAttribute('opacity',m*(1-.3*off));
      });
      b.embers.forEach(p=>{const k=Math.max(0,Math.min(1,(l-p.lag)/520));p.e.setAttribute('cx',p.x+p.sway*Math.sin(k*4));p.e.setAttribute('cy',p.y-p.up*k);p.e.setAttribute('opacity',k>0?1-k*k:0);});
      b.smoke.forEach((p,j)=>{const k=Math.max(0,Math.min(1,(l-300-j*60)/500));p.e.setAttribute('cx',p.x);p.e.setAttribute('cy',p.y-q*.55*k);p.e.setAttribute('r',q*(.1+.16*k));p.e.setAttribute('opacity',k>0?.3*Math.sin(k*Math.PI):0);});
    });
  },()=>{g.remove();cb();});
}
// the ground that burns on: scorch, cracks and the flames at the back lie under a piece, two small flames at the edge before it.
// The board is drawn anew all the time, so each flame's place in its flicker comes from the clock, not from when it was drawn.
function burnMark(sq,i){
  sq.classList.add('flare-lit');
  const N=meteorNoise,now=performance.now();
  const flame=(x,y,h,k)=>{const v=N(i*7+k),d=620+v*380;
    return '<g transform="translate('+x+','+y+')"><g class="burn-flame" style="animation-duration:'+d.toFixed(0)+'ms;animation-delay:-'+((now+v*900)%d).toFixed(0)+'ms">'+flameSVG(h*(.85+.3*v),h*.3,(v-.5)*.4)+'</g></g>';};
  const ember=k=>{const v=N(i*11+k),d=1300+v*900;
    return '<circle class="burn-ember" cx="'+(18+64*v).toFixed(0)+'" cy="74" r="'+(1.6+1.6*N(i+k)).toFixed(1)+'" style="animation-duration:'+d.toFixed(0)+'ms;animation-delay:-'+((now+v*2000)%d).toFixed(0)+'ms"/>';};
  const cracks='M50 54 L36 47 L24 51 M50 54 L46 70 L34 80 M50 54 L66 48 L76 54 L88 50 M50 54 L58 70 L72 78 M36 47 L30 34 M66 48 L70 33';
  const turn=(i%4)*90,flip=i%3?1:-1;
  const layer=(cls,html)=>{const e=document.createElement('div');e.className='burn '+cls;e.innerHTML='<svg viewBox="0 0 100 100">'+html+'</svg>';sq.appendChild(e);};
  layer('burn-ground','<g transform="rotate('+turn+' 50 50) scale('+flip+',1) translate('+(flip<0?-100:0)+',0)">'
    +'<path d="M12 40 C6 20 28 8 46 13 C64 4 90 14 91 36 C99 54 92 80 72 86 C54 96 26 93 16 78 C3 68 5 52 12 40 Z" fill="rgba(38,16,8,.62)"/>'
    +'<g class="burn-crack" fill="none" stroke-linecap="round" stroke-linejoin="round" style="animation-delay:-'+(now%1600).toFixed(0)+'ms"><path d="'+cracks+'" stroke="#FF5A1A" stroke-width="5.5"/><path d="'+cracks+'" stroke="#FFD065" stroke-width="2"/></g></g>'
    +flame(22,44,30,1)+flame(78,42,33,2)+flame(50,34,25,3));
  layer('burn-front',flame(13,94,26,4)+flame(87,95,29,5)+ember(1)+ember(2)+ember(3));
}
