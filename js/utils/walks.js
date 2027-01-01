// ── HOW EACH PIECE MOVES ─────────────────────────────────────────────────────
// Pawns hop along, horses leap, towers grind over the ground in their own dust, the bishop and the Mage float on their
// light, the Queen glides, the King sways (the user, 2026-12-29). Only the look: when the move counts is the caller's.
const WALK_KIND={knight:'leap',paladin:'charge',rook:'grind',siege:'grind',guardian:'grind',bishop:'float',mage:'float',queen:'glide',king:'sway',pawn:'hop',pip:'hop'};
const WALK_UP={leap:.75,charge:1.05};   // how high, in squares
const WALK_MS={leap:270,charge:360,grind:270,float:250,glide:230,sway:260,hop:220};
const walkKind=type=>WALK_KIND[type]||(/^(pawn|fort|pip|magpie|strip)/.test(type)?'hop':'');
// where the piece is drawn at k (0..1) of its way: [how far along, sideways, up (in squares), degrees, stretch]
function walkPose(kind,k,steps,right){
  const s=right?1:-1,ease=1-Math.pow(1-k,2);
  if(WALK_UP[kind])return[k*k*(3-2*k),0,Math.sin(k*Math.PI)*WALK_UP[kind],s*(-20*Math.cos(k*Math.PI)*Math.sin(Math.min(1,k*4)*Math.PI/2)*(k<.94?1:(1-k)/.06)),k<.1||k>.94?'1.05,.93':'.98,1.04'];
  if(kind==='hop'){const h=Math.abs(Math.sin(k*steps*Math.PI));return[k,0,h*.17,s*5*Math.sin(k*steps*Math.PI*2),h<.25?'1.05,.94':'1,1'];}
  if(kind==='grind')return[k*k*(3-2*k),k>0&&k<1?Math.sin(k*46)*.018:0,0,k>0&&k<1?Math.sin(k*31)*1.8-s*1.5:0,'1,1'];
  if(kind==='float')return[ease,0,Math.sin(k*Math.PI)*.13,s*5*Math.sin(k*Math.PI),'1,1'];
  if(kind==='glide')return[ease,Math.sin(k*Math.PI*2)*.04,Math.sin(k*Math.PI)*.05,s*4*Math.sin(k*Math.PI),'1,1'];
  if(kind==='sway')return[k,0,Math.abs(Math.sin(k*steps*Math.PI))*.05,4.5*Math.sin(k*steps*Math.PI*2),'1,1'];
  return[ease,0,0,0,'1,1'];
}
// what it leaves on its way
function walkTrail(kind,type,a,t,dur){
  const at=k=>[a.sx+(t.sx-a.sx)*k,a.sy+(t.sy-a.sy)*k],n=Math.max(2,Math.round(Math.hypot(t.sx-a.sx,t.sy-a.sy)/sqPx*2));
  const land=()=>fxPuffs(t.sx,t.sy+sqPx*.32,{n:6,spread:.38,flat:.35,ms:300});
  // the Paladin: gold sparks along his arc, and a heavier landing than a Knight's (his blow: paladinCharge in js/utils/strikes.js)
  if(kind==='charge'){
    fxPuffs(a.sx,a.sy+sqPx*.32,{n:7,spread:.45,flat:.35,ms:320});
    for(let k=1;k<9;k++)setTimeout(()=>{const u=k/9,[x,y]=at(u*u*(3-2*u));fxStar(x+(meteorNoise(k*7)-.5)*sqPx*.35,y-Math.sin(u*Math.PI)*sqPx*WALK_UP.charge+(meteorNoise(k*5+1)-.3)*sqPx*.3,.2,k%2?'#FFD75A':'#FFF3B0',380,k*20);},dur*k/9);
    setTimeout(()=>{land();fxRing(t.sx,t.sy+sqPx*.25,.9,'#FFD75A',360,.5);},dur);return;}
  if(kind==='leap'){fxPuffs(a.sx,a.sy+sqPx*.32,{n:5,spread:.3,flat:.35,ms:280});setTimeout(land,dur);return;}
  if(kind==='grind'){for(let k=0;k<=n;k++)setTimeout(()=>{const[x,y]=at(k/n);fxPuffs(x,y+sqPx*.34,{n:3,spread:.26,flat:.3,r:.075,ms:340,op:.6});},dur*k/n);return;}
  if(kind!=='float'&&kind!=='glide')return;
  const fill=type==='mage'?'#FFB04A':type==='queen'?'#FFE27A':'#A8FFC0';
  for(let k=0;k<n*2;k++)setTimeout(()=>{const[x,y]=at(k/(n*2));fxStar(x+(meteorNoise(k*7)-.5)*sqPx*.4,y+(meteorNoise(k*5+1)-.1)*sqPx*.35,.13,fill,320,k*20);},dur*k/(n*2));
}
function animatePieceMove(fromIdx,toIdx,pieceType,pieceColor,isBlack,cb,dur){
  if(fastPlay()){if(cb)cb();return;}      // at speed the piece simply appears where it went
  const kind=walkKind(pieceType);
  dur=dur||WALK_MS[kind]||180;
  if(kind==='charge'&&dur===180)dur=260;   // the AIs give every piece but the knight 180
  // an enemy walking into, out of or through the fog isn't drawn sliding: it is simply there, or gone
  if(pieceColor!==viewColor()&&!(squareSeen(fromIdx)&&squareSeen(toIdx))){setTimeout(cb,dur+16);return;}
  const fc=sqCenter(fromIdx),tc=sqCenter(toIdx),sz=Math.max(14,Math.floor(sqPx*artScale(pieceType)));
  const el=document.createElement('div');
  el.style.cssText='position:fixed;pointer-events:none;z-index:350;left:'+(fc.x-sz/2)+'px;top:'+(fc.y-sz/2)+'px;width:'+sz+'px;height:'+sz+'px;transform-origin:50% 90%;';
  el.innerHTML=pieceSVG(typeArt(pieceType,pieceColor),pieceColor,mapTheme,sz);
  document.body.appendChild(el);
  // the piece on the board makes way for the one walking: on the square it leaves, or, when the board already shows
  // the move, on the one it is coming to
  const home=sqElAt(pieces[fromIdx]?fromIdx:toIdx),still=home&&home.querySelector('.piece-art');
  if(still)still.style.opacity='0';
  const done=()=>{el.remove();if(still)still.style.opacity='';if(cb)cb();};
  const plain=calm(),steps=Math.max(1,cheb(fromIdx,toIdx)),right=tc.x>=fc.x,N=plain?1:16,frames=[];
  for(let n=0;n<=N;n++){
    const[f,side,up,rot,sc]=n===N?[1,0,0,0,'1,1']:walkPose(plain?'':kind,n/N,steps,right);
    frames.push({transform:'translate('+((tc.x-fc.x)*f+side*sqPx).toFixed(1)+'px,'+((tc.y-fc.y)*f-up*sqPx).toFixed(1)+'px) rotate('+rot.toFixed(1)+'deg) scale('+sc+')'});
  }
  el.animate(frames,{duration:dur,fill:'forwards'});
  if(!plain)walkTrail(kind,pieceType,fc,tc,dur);
  setTimeout(done,dur+16);
}
