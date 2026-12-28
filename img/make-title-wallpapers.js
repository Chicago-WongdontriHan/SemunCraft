// Draws the title-screen wallpapers from the game's own pieces and board stickers:
//   img/title-wide.svg  Battle Lines — two armies face off under their castles (landscape screens)
//   img/title-tall.svg  The Clash    — the armies meet mid-battle (portrait screens)
// Run: node img/make-title-wallpapers.js
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'..');
const ctx={console};vm.createContext(ctx);
for(const f of ['pieces/pieces.js','pieces/forest.js'])vm.runInContext(fs.readFileSync(path.join(ROOT,f),'utf8'),ctx,{filename:f});
vm.runInContext(fs.readFileSync(path.join(ROOT,'js/scenery.js'),'utf8')+';this.__T=TERRAIN_ART;',ctx);
// the combined units (Guardian, Paladin, Mage) are designs drawn by pieces/combined/make.js
const {unitMarkup,BOX}=require(path.join(ROOT,'pieces/combined/make.js'));
const UNIT_NAMES={guardian:'Guardian',paladin:'Paladin',mage:'Mage'};
const n2=v=>(+(+v).toFixed(1)).toString();

// ── drawing helpers ──────────────────────────────────────────────────────────
function makeScene(){
  const defs=new Map();
  // a piece stands with its feet at (gx, gy); size is its art box, as on the board
  const piece=(type,color,gx,gy,size,flip)=>{
    if(UNIT_NAMES[type])return unit(UNIT_NAMES[type],color,gx,gy,size,flip);
    const id='p-'+type+color;
    if(!defs.has(id))defs.set(id,'<g id="'+id+'">'+ctx.pieceSVG(type,color,'forest',100).replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'')+'</g>');
    const x=gx-size/2,y=gy-.86*size,k=size/100;
    return '<use href="#'+id+'" transform="translate('+n2(flip?x+size:x)+','+n2(y)+') scale('+(flip?-k:k).toFixed(4)+','+k.toFixed(4)+')"/>';
  };
  // a combined unit lives in a 120-unit square where a normal piece's box is drawn BOX.scale times
  const unit=(name,color,gx,gy,size,flip)=>{
    const id='u-'+name+color;
    if(!defs.has(id))defs.set(id,'<g id="'+id+'">'+unitMarkup(name,color,'forest')+'</g>');
    const k=size/(100*BOX.scale),y=gy-BOX.feet*k;
    return '<use href="#'+id+'" transform="translate('+n2(flip?gx+BOX.mid*k:gx-BOX.mid*k)+','+n2(y)+') scale('+(flip?-k:k).toFixed(4)+','+k.toFixed(4)+')"/>';
  };
  return{defs,piece};
}
const blob=(cs,fill,ink,ow)=>cs.map(([x,y,r])=>'<circle cx="'+n2(x)+'" cy="'+n2(y)+'" r="'+n2(r+ow)+'" fill="'+ink+'"/>').join('')
  +cs.map(([x,y,r])=>'<circle cx="'+n2(x)+'" cy="'+n2(y)+'" r="'+n2(r)+'" fill="'+fill+'"/>').join('');
const cloud=(x,y,s)=>blob([[x,y,s*.5],[x+s*.55,y-s*.22,s*.6],[x+s*1.15,y,s*.48],[x+s*.55,y+s*.12,s*.5]],'#fff','#5E7C8A',Math.max(2,s*.07));
const puff=(x,y,s)=>blob([[x,y,s*.42],[x+s*.42,y-s*.18,s*.5],[x+s*.9,y,s*.4],[x+s*.45,y+s*.14,s*.42]],'#F2EFE8','#7A746A',Math.max(1.5,s*.06));

// a rolling hill across the width; surface(x) gives its top at x, so things can stand on it
function hill(W,H,y,amp,phase,fill,ink,lw){
  const seg=(W+40)/8,top=k=>y-amp*Math.sin((k+1)/8*Math.PI*1.3+phase);
  let d='M-20 '+n2(H+20)+' L-20 '+n2(y);
  for(let k=0;k<8;k++){
    const x0=-20+k*seg,yc=y-amp*Math.sin((k+.5)/8*Math.PI*1.3+phase)-amp*.25;
    d+=' Q'+n2(x0+seg/2)+' '+n2(yc)+' '+n2(x0+seg)+' '+n2(top(k));
  }
  const path='<path d="'+d+' L'+n2(W+20)+' '+n2(H+20)+' Z" fill="'+fill+'" stroke="'+ink+'" stroke-width="'+lw+'" stroke-linejoin="round"/>';
  const surface=x=>{
    const k=Math.max(0,Math.min(7,Math.floor((x+20)/seg))),t=(x+20-k*seg)/seg;
    const y0=k===0?y:top(k-1),yc=y-amp*Math.sin((k+.5)/8*Math.PI*1.3+phase)-amp*.25,y2=top(k);
    return (1-t)*(1-t)*y0+2*(1-t)*t*yc+t*t*y2;
  };
  return{path,surface};
}
const tower=(x,base,w,h,fill,ink,lw,win)=>{
  const top=base-h,m=w*.25,g=w*.125,cr=w*.22;
  let s='<path d="M'+n2(x)+' '+n2(base)+' V'+n2(top)+' h'+n2(m)+' v'+n2(cr)+' h'+n2(g)+' v'+n2(-cr)+' h'+n2(m)+' v'+n2(cr)+' h'+n2(g)+' v'+n2(-cr)+' h'+n2(m)+' V'+n2(base)+' Z" fill="'+fill+'" stroke="'+ink+'" stroke-width="'+lw+'" stroke-linejoin="round"/>';
  const ww=w*.22,wh=h*.16,wx=x+w/2-ww/2,wy=top+h*.34;
  s+='<path d="M'+n2(wx)+' '+n2(wy+wh)+' V'+n2(wy+ww/2)+' A'+n2(ww/2)+' '+n2(ww/2)+' 0 0 1 '+n2(wx+ww)+' '+n2(wy+ww/2)+' V'+n2(wy+wh)+' Z" fill="'+win+'" stroke="'+ink+'" stroke-width="'+n2(lw*.6)+'"/>';
  return s;
};
const flag=(x,y,h,color,ink,lw)=>'<path d="M'+n2(x)+' '+n2(y)+' V'+n2(y-h)+'" stroke="'+ink+'" stroke-width="'+n2(lw)+'" stroke-linecap="round"/>'
  +'<path d="M'+n2(x)+' '+n2(y-h)+' L'+n2(x+h*.55)+' '+n2(y-h*.8)+' L'+n2(x)+' '+n2(y-h*.6)+' Z" fill="'+color+'" stroke="'+ink+'" stroke-width="'+n2(lw*.8)+'" stroke-linejoin="round"/>';
// a castle standing on a hill: its base goes to the lowest point of the ground under it, so it never floats;
// ruler(x, feetY, size), if given, stands on the wall walk between the centre tower and the side tower
// (side -1 the left one, +1 the right one); it is drawn before the wall so the parapet hides its feet
function castle(cx,w,ground,fill,ink,lw,win,banner,ruler,side){
  let base=0;for(let k=0;k<=8;k++)base=Math.max(base,ground(cx-w/2+w*k/8));
  base+=w*.03;
  const tw=w*.2,th=w*.5,wallH=th*.62,rulerSize=w*.26;
  let s=ruler?ruler(cx+(side||-1)*w*.2,base-wallH+rulerSize*.16,rulerSize):'';
  s+='<path d="M'+n2(cx-w/2+tw/2)+' '+n2(base)+' V'+n2(base-wallH)+' H'+n2(cx+w/2-tw/2)+' V'+n2(base)+' Z" fill="'+fill+'" stroke="'+ink+'" stroke-width="'+lw+'"/>';
  const merl=8,mw=(w-tw)/(merl*2-1);
  for(let k=0;k<merl;k++)s+='<rect x="'+n2(cx-w/2+tw/2+k*2*mw)+'" y="'+n2(base-wallH-mw*.8)+'" width="'+n2(mw)+'" height="'+n2(mw*.8+lw)+'" fill="'+fill+'" stroke="'+ink+'" stroke-width="'+lw+'"/>';
  const gw=w*.14,gh=wallH*.62;
  s+='<path d="M'+n2(cx-gw/2)+' '+n2(base)+' V'+n2(base-gh+gw/2)+' A'+n2(gw/2)+' '+n2(gw/2)+' 0 0 1 '+n2(cx+gw/2)+' '+n2(base-gh+gw/2)+' V'+n2(base)+' Z" fill="#3A2A1A" stroke="'+ink+'" stroke-width="'+lw+'"/>';
  s+=tower(cx-w/2,base,tw,th,fill,ink,lw,win)+tower(cx+w/2-tw,base,tw,th,fill,ink,lw,win)+tower(cx-tw/2,base-wallH*.35,tw,th*1.05,fill,ink,lw,win);
  s+=flag(cx-w/2+tw/2,base-th,w*.16,banner,ink,lw*.8)+flag(cx+w/2-tw/2,base-th,w*.16,banner,ink,lw*.8)
    +flag(cx,base-wallH*.35-th*1.05,w*.2,banner,ink,lw*.8);
  return s;
}
const burst=(x,y,s)=>{let d='';for(let k=0;k<16;k++){const a=k*Math.PI/8,rr=k%2?s*.45:s;d+=(k?'L':'M')+n2(x+rr*Math.cos(a))+' '+n2(y+rr*Math.sin(a));}
  return '<path d="'+d+'Z" fill="#FFD84D" stroke="#8A4A10" stroke-width="'+n2(Math.max(1.5,s*.12))+'" stroke-linejoin="round"/>';};
const shot=(x1,y1,x2,y2,h,s)=>'<path d="M'+n2(x1)+' '+n2(y1)+' Q'+n2((x1+x2)/2)+' '+n2(Math.min(y1,y2)-h)+' '+n2(x2)+' '+n2(y2)+'" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="'+n2(s*.22)+'" stroke-dasharray="'+n2(s*.5)+' '+n2(s*.45)+'" stroke-linecap="round"/>'
  +'<circle cx="'+n2(x2)+'" cy="'+n2(y2)+'" r="'+n2(s*.5)+'" fill="#3A3A44" stroke="#15151A" stroke-width="'+n2(s*.16)+'"/>'
  +'<circle cx="'+n2(x2-s*.16)+'" cy="'+n2(y2-s*.16)+'" r="'+n2(s*.14)+'" fill="#9A9AA8"/>';
const rng=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const lerpHex=(a,b,t)=>{const pa=[1,3,5].map(i=>parseInt(a.slice(i,i+2),16)),pb=[1,3,5].map(i=>parseInt(b.slice(i,i+2),16));
  return '#'+pa.map((v,i)=>Math.round(v+(pb[i]-v)*t).toString(16).padStart(2,'0')).join('');};

// ── distance ─────────────────────────────────────────────────────────────────
// far things fade into the air: hazed(sc, t, svg) blends a group toward the sky's haze, t = 0 near … 1 gone
const HAZE='#CFE9EE';
function hazed(sc,t,svg){
  const p=Math.round(t*20)*5;                    // steps of 5 %, so rows share their filters
  if(!p)return svg;
  const id='hz'+p,k=1-p/100,c=[1,3,5].map(i=>(parseInt(HAZE.slice(i,i+2),16)/255*p/100).toFixed(3));
  if(!sc.defs.has(id))sc.defs.set(id,'<filter id="'+id+'" color-interpolation-filters="sRGB" x="-5%" y="-5%" width="110%" height="110%"><feColorMatrix values="'
    +k+' 0 0 0 '+c[0]+' 0 '+k+' 0 0 '+c[1]+' 0 0 '+k+' 0 '+c[2]+' 0 0 0 1 0"/></filter>');
  return '<g filter="url(#'+id+')">'+svg+'</g>';
}
// a mountain range: peaks [x, height, half-width] over a base line, each with a shaded side away from the sun
function range(W,base,peaks,fill,shade,snow){
  return peaks.map(([x,h,w])=>{
    const P=(dx,dy)=>n2(x+dx*w)+' '+n2(base-dy*h);
    return '<path d="M'+P(-1,0)+' L'+P(-.42,.52)+' L'+P(-.3,.56)+' L'+P(0,1)+' L'+P(.26,.66)+' L'+P(.4,.6)+' L'+P(1,0)+' Z" fill="'+fill+'"/>'
      +'<path d="M'+P(-1,0)+' L'+P(-.42,.52)+' L'+P(-.3,.56)+' L'+P(0,1)+' L'+P(-.08,.66)+' L'+P(.06,.4)+' L'+P(-.1,0)+' Z" fill="'+shade+'"/>'
      +(snow?'<path d="M'+P(0,1)+' L'+P(.2,.74)+' L'+P(.1,.77)+' L'+P(.02,.7)+' L'+P(-.08,.78)+' L'+P(-.19,.72)+' Z" fill="'+snow+'"/>':'');
  }).join('');
}
// a wood along a hill: round trees standing on its surface, the ones further back drawn first
function wood(surface,xs,size,fill,ink,seed){
  const r=rng(seed);
  return xs.map(x=>{const s=size*(.75+r()*.5),y=surface(x)+size*.15;
    return '<path d="M'+n2(x)+' '+n2(y)+' V'+n2(y-s*.5)+'" stroke="'+ink+'" stroke-width="'+n2(s*.16)+'"/>'
      +blob([[x-s*.24,y-s*.62,s*.27],[x+s*.24,y-s*.6,s*.26],[x,y-s*.88,s*.32]],fill,ink,s*.05);}).join('');
}
const span=(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1));

// ── the battlefield: a checkerboard that rolls with the ground ───────────────
// Squares shrink toward a vanishing point above the horizon, and every row of squares bends with the
// same gentle waves, so the board follows the terrain. A piece stands on one square, sized to it.
//   backY  where the field meets the far hill      By  the front row's lower edge (just off screen)
//   vy     vanishing height                        Wb  square width at By
//   a      square depth as a share of its width    A, lambda, phase  the waves (A at the front)
function battlefield(W,H,o){
  const Vx=W/2,depth=y=>(y-o.vy)/(o.By-o.vy);
  const wave=(x,y)=>y+o.A*depth(y)*Math.sin(2*Math.PI*x/o.lambda+o.phase);
  const ys=[o.By];
  while(ys[ys.length-1]>o.backY)ys.push(ys[ys.length-1]-o.a*o.Wb*depth(ys[ys.length-1]));
  ys.reverse();
  const rows=ys.length-1,J=Math.ceil(W/2/(o.Wb*depth(ys[0])))+2;
  const P=(j,y)=>{const x=Vx+j*o.Wb*depth(y);return [x,wave(x,y)];};
  // an edge along a row's curve, as a quadratic through the curve's midpoint
  const edge=(a,b,y)=>{const mx=(a[0]+b[0])/2,my=wave(mx,y);return n2(mx)+' '+n2(2*my-(a[1]+b[1])/2)+' '+n2(b[0])+' '+n2(b[1]);};
  let svg='';const tiles=[];
  for(let k=0;k<rows;k++){
    const t=rows>1?k/(rows-1):1,light=lerpHex(o.farLight,o.nearLight,t),dark=lerpHex(o.farDark,o.nearDark,t);
    for(let j=-J;j<J;j++){
      const A=P(j,ys[k]),B=P(j+1,ys[k]),C=P(j+1,ys[k+1]),D=P(j,ys[k+1]);
      if(Math.max(B[0],C[0])<-10||Math.min(A[0],D[0])>W+10)continue;
      const fill=((j+k)%2+2)%2?dark:light;
      // a hairline of the square's own colour closes the seams between neighbours
      svg+='<path d="M'+n2(A[0])+' '+n2(A[1])+' Q'+edge(A,B,ys[k])+' L'+n2(C[0])+' '+n2(C[1])+' Q'+edge(C,D,ys[k+1])+' Z" fill="'+fill+'" stroke="'+fill+'" stroke-width="1"/>';
      tiles.push({j,k,rows,cx:(A[0]+B[0]+C[0]+D[0])/4,cy:(A[1]+B[1]+C[1]+D[1])/4,w:((B[0]-A[0])+(C[0]-D[0]))/2,h:((D[1]-A[1])+(C[1]-B[1]))/2});
    }
  }
  let back='M-20 '+n2(wave(-20,ys[0]));
  for(let x=0;x<=W+20;x+=16)back+=' L'+n2(x)+' '+n2(wave(x,ys[0]));
  svg+='<path d="'+back+'" fill="none" stroke="'+o.edge+'" stroke-width="'+o.lw+'" stroke-linejoin="round"/>';
  return{svg,tiles};
}
// the pieces on their squares, drawn back to front; side(tile, rng) says whose piece stands there, if any.
// Each casts a shadow away from the sun, and the further rows are hazier (haze at the back row, none in front).
function troops(sc,tiles,side,seed,weights,haze){
  const r=rng(seed),total=weights.reduce((a,w)=>a+w[1],0),rows=[];
  for(const t of tiles){
    const who=side(t,r);if(!who)continue;
    let pick=r()*total,type=weights[0][0];
    for(const [ty,w] of weights){if((pick-=w)<0){type=ty;break;}}
    (rows[t.k]=rows[t.k]||[]).push({t,who,type});
  }
  return rows.map((row,k)=>{
    row.sort((a,b)=>a.t.cy-b.t.cy);
    const near=k/(row[0].t.rows-1),feet=t=>t.cy+t.h*.3;
    const shadows=row.map(({t})=>'<ellipse cx="'+n2(t.cx-t.w*.2)+'" cy="'+n2(feet(t)+t.w*.01)+'" rx="'+n2(t.w*.46)+'" ry="'+n2(t.w*.11)+'"/>').join('');
    return hazed(sc,haze*Math.pow(1-near,1.3),'<g fill="#16351A" fill-opacity=".38">'+shadows+'</g>'
      +row.map(({t,who,type})=>sc.piece(type,who,t.cx,feet(t),t.w*.98,who==='b')).join(''));
  }).join('');
}

// the sky pales toward the horizon, and its clouds shrink and fade on the way down
function sky(sc,W,H,m,horizon){
  const at=v=>n2(v*horizon/H);
  return '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3FA9E0"/><stop offset="'+at(.55)+'" stop-color="#8ED6F2"/><stop offset="'+at(1)+'" stop-color="#E6F5EA"/></linearGradient></defs>'
    +'<rect width="'+W+'" height="'+H+'" fill="url(#sky)"/>'
    +'<circle cx="'+n2(W*.86)+'" cy="'+n2(H*.13)+'" r="'+n2(m*.11)+'" fill="#FFFFFF" fill-opacity=".22"/>'
    +'<circle cx="'+n2(W*.86)+'" cy="'+n2(H*.13)+'" r="'+n2(m*.065)+'" fill="#FFE066" stroke="#F2BC4A" stroke-width="'+n2(m*.008)+'"/>'
    +hazed(sc,.7,cloud(W*.3,horizon*.74,m*.045)+cloud(W*.8,horizon*.52,m*.045)+cloud(W*.47,horizon*.8,m*.035))
    +hazed(sc,.4,cloud(W*.63,horizon*.3,m*.075)+cloud(W*.27,horizon*.52,m*.06))
    +cloud(W*.05,horizon*.38,m*.11);
}
// everything between the sky and the field, far to near: two mountain ranges, a wooded ridge, and the
// castles' hill, where each king stands on his wall
function distance(sc,W,H,m,horizon,castleW,lw){
  const u=m/100,base=horizon+4*u;
  let s=range(W,base,[[W*.1,20*u,24*u],[W*.33,27*u,30*u],[W*.56,22*u,26*u],[W*.76,29*u,32*u],[W*.97,21*u,25*u]],'#BBD9E8','#AACDE0','#F2FAFC');
  s+=range(W,base,[[W*-.02,14*u,26*u],[W*.21,12*u,22*u],[W*.46,13*u,25*u],[W*.66,11*u,22*u],[W*.9,14*u,27*u]],'#98C4CB','#87B6C1');
  const ridge=hill(W,H,horizon+.5*u,2.2*u,2.4,'#92C7A4','#7DB494',lw*.5);
  s+=wood(ridge.surface,span(-10,W+10,Math.round(W/(2.6*u))),3.2*u,'#83BB9A','#6FA98A',5)+ridge.path;
  const near=hill(W,H,horizon+4*u,3.4*u,.2,'#A5D68A','#6E9F5C',lw*.7);
  s+=wood(near.surface,span(W*.3,W*.7,Math.round(W*.4/(4*u))),5*u,'#6FB06A','#4E8A55',9)+near.path;
  s+=hazed(sc,.25,castle(W*.13,castleW,near.surface,'#F4EAD2','#5A4630',n2(lw*.7),'#6B4A2A','#FFC93A',(x,y,size)=>sc.piece('king','w',x,y,size),-1)
    +castle(W*.87,castleW,near.surface,'#5A5670','#1E1B2C',n2(lw*.7),'#FFB84D','#C8324A',(x,y,size)=>sc.piece('king','b',x,y,size,true),1));
  return s;
}
// the shade at the viewer's feet: the lowest strip of the picture darkens, behind the front pieces
const footShade=(W,H,from)=>'<defs><linearGradient id="foot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#123A18" stop-opacity="0"/><stop offset="1" stop-color="#123A18" stop-opacity=".5"/></linearGradient></defs>'
  +'<rect y="'+n2(from)+'" width="'+W+'" height="'+n2(H-from)+'" fill="url(#foot)"/>';
// who marches: pawns most, then every other piece, the combined units and the cannon (the siege piece)
const ARMY=[['pawn',9],['knight',4],['bishop',2],['rook',3],['queen',1],['siege',2],['guardian',2],['paladin',2],['mage',2]];
// the field's greens: far squares pale and close together, near ones deep and well apart
const FIELD={farLight:'#BFE3AE',farDark:'#B3DBA6',nearLight:'#7CBB45',nearDark:'#559A32',edge:'#7FAF6C'};
// back is the back row's size as a share of the front row's: the smaller, the deeper the field looks
const deepField=(W,H,o)=>battlefield(W,H,Object.assign({vy:(o.backY-o.back*o.By)/(1-o.back)},FIELD,o));

// ── Battle Lines (wide) ──────────────────────────────────────────────────────
function battleLines(W,H){
  const sc=makeScene(),m=Math.min(W,H),lw=m*.007,horizon=H*.47;
  let s=sky(sc,W,H,m,horizon)+distance(sc,W,H,m,horizon,m*.2,lw);
  const field=deepField(W,H,{backY:H*.555,By:H*1.06,back:.15,Wb:m*.27,a:.4,A:H*.045,lambda:W*.8,phase:.7,lw:n2(lw*.6)});
  s+=field.svg+footShade(W,H,H*.72);
  // two armies with an empty strip between them
  const side=(t,r)=>{
    if(t.cx<-t.w*.3||t.cx>W+t.w*.3||Math.abs(t.cx-W/2)<t.w*(t.k<4?1.6:1.1))return null;
    if(r()>.84)return null;
    return t.cx<W/2?'w':'b';
  };
  s+=troops(sc,field.tiles,side,3,ARMY,.6);
  return{sc,body:s};
}

// ── The Clash (tall) ─────────────────────────────────────────────────────────
function theClash(W,H){
  const sc=makeScene(),m=Math.min(W,H),lw=m*.007,horizon=H*.57;
  let s=sky(sc,W,H,m,horizon)+distance(sc,W,H,m,horizon,m*.21,lw);
  const field=deepField(W,H,{backY:H*.625,By:H*1.04,back:.2,Wb:m*.36,a:.42,A:H*.025,lambda:W*.95,phase:.3,lw:n2(lw*.6)});
  s+=field.svg+footShade(W,H,H*.76);
  // the armies meet: the front line zig-zags row by row, and nearly every square is taken
  const front=rng(77),line=[];for(let k=0;k<60;k++)line.push((front()-.5)*1.6);
  const side=(t,r)=>{
    if(t.cx<-t.w*.3||t.cx>W+t.w*.3)return null;
    if(r()>.88)return null;
    return t.cx<W/2+line[t.k]*t.w?'w':'b';
  };
  s+=troops(sc,field.tiles,side,21,ARMY,.6);
  const k=m*.022;
  s+=shot(W*.1,H*.76,W*.66,H*.8,H*.08,k)+shot(W*.92,H*.75,W*.34,H*.86,H*.07,k);
  s+=burst(W*.5,H*.84,m*.07)+puff(W*.44,H*.8,m*.1)+puff(W*.55,H*.89,m*.09);
  return{sc,body:s};
}


function write(file,W,H,scene,title){
  const {sc,body}=scene(W,H);
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMax slice">'
    +'<title>'+title+'</title><defs>'+[...sc.defs.values()].join('')+'</defs>'+body+'</svg>';
  fs.writeFileSync(path.join(__dirname,file),svg);
  console.log(file,Math.round(svg.length/1024)+' KB');
}
write('title-wide.svg',1280,800,battleLines,'SemunCraft: Battle Lines');
write('title-tall.svg',390,844,theClash,'SemunCraft: The Clash');
