// ── THE FILM'S LITTLE BOARD ──────────────────────────────────────────────────
// After a merge the film (js/utils/merge-film.js) shows what the new piece can reach and then lets it strike (the user,
// 2027-01-01: "after merge, show how it attacks and the range in the video"). The lit squares are asked of the game's
// own rules (encyReach in js/utils/encyclopedia.js); the blow is a small drawing in the manner of js/utils/strikes.js,
// since the real ones are drawn on the board being played.
// `foes` are the enemies in the order they are hit, counted in rows and columns from the piece; `size` the squares across,
// `longer` the ms a second blow needs
const FILM_SHOW={
  bishop:{say:()=>'Strikes '+BISHOP_REACH+' squares diagonally',foes:[[-3,3]]},
  queen:{say:()=>'Strikes 2 squares, all 8 ways',foes:[[-2,0]]},
  rook:{say:()=>'Strikes 3 squares straight',foes:[[0,3]]},
  siege:{say:()=>'Shells far, and all around it',foes:[[-3,0],[-3,1],[-4,-1]],splash:true,size:9},
  guardian:{say:()=>'Strikes a whole line, or in an L',foes:[[0,1],[0,2],[0,3],[-2,-1]],longer:900},   // the line, then the L
  paladin:{say:()=>'One hit destroys any piece',foes:[[-2,1]],foe:'queen'},
  mage:{say:()=>'Burns everyone on a bent line',foes:[[-1,0],[-2,1],[-3,2]]},
};
const FILM_BLOW=520;   // ms, from the start of a blow until it lands
function filmBoard(type){
  const show=FILM_SHOW[type],n=show.size||7,mid=n>>1,off=(ENCY_BOARD-n)/2,{hit}=encyReach({type}),u=100/n;
  let sq='';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++){
    const x=c*10,y=r*10,lit=hit.includes((r+off)*ENCY_BOARD+c+off),far=Math.max(Math.abs(r-mid),Math.abs(c-mid));
    sq+='<rect x="'+x+'" y="'+y+'" width="10" height="10" fill="'+((r+c)%2?'#5d8a3c':'#76a84d')+'"/>'
      +(lit?'<rect class="film-hit" style="animation-delay:'+far*90+'ms" x="'+(x+.5)+'" y="'+(y+.5)+'" width="9" height="9" rx="1.2"/>':'');
  }
  const at=(r,c,cls,art)=>'<i class="'+cls+'" style="left:'+(mid+c)*u+'%;top:'+(mid+r)*u+'%;width:'+u+'%;height:'+u+'%">'+art+'</i>';
  const view='viewBox="0 0 '+n*10+' '+n*10+'"';
  return '<div class="film-board"><svg '+view+'>'+sq+'</svg>'
    +show.foes.map(([r,c])=>at(r,c,'film-foe',pieceSVG(show.foe||'pawn','b',mapTheme,48,true))).join('')
    +at(0,0,'film-me',pieceSVG(type,'w',mapTheme,48,true))+'<svg class="film-fx" '+view+'></svg></div>';
}
// the blow, on the board filmBoard made
function filmStrike(type,board){
  const show=FILM_SHOW[type],n=show.size||7,o=(n>>1)*10+5,into=board.querySelector('.film-fx'),me=board.querySelector('.film-me');
  const foes=[...board.querySelectorAll('.film-foe')],spot=([r,c])=>({x:o+c*10,y:o+r*10}),pts=show.foes.map(spot),end=pts[pts.length-1];
  const fall=k=>{
    const p=pts[k],ring=fxEl('circle',{cx:p.x,cy:p.y,fill:'none',stroke:'#fff'},into);
    fxRun(340,t=>{ring.setAttribute('r',2+5*t);ring.setAttribute('stroke-width',1.6*(1-t)+.1);ring.setAttribute('opacity',1-t);},()=>ring.remove());
    foes[k].animate([{transform:'none',filter:'brightness(3)'},{transform:'rotate(18deg) scale(1.1)',opacity:1,offset:.3},{transform:'rotate(50deg) scale(.4)',opacity:0}],{duration:420,fill:'forwards'});
  };
  // something thrown from the piece to (to), rising `arc` on the way; `pass` is told how far it has come
  const fly=(el,to,arc,spin,done,pass)=>fxRun(FILM_BLOW,t=>{
    el.setAttribute('transform','translate('+(o+(to.x-o)*t)+','+(o+(to.y-o)*t-Math.sin(t*Math.PI)*arc)+') rotate('+spin*t+')');if(pass)pass(t);},()=>{el.remove();done();});
  const ink={stroke:'#3A2614','stroke-width':.6,'stroke-linejoin':'round'};
  if(type==='bishop'){
    const g=fxEl('g',{},into);
    fxEl('path',{d:'M4 0 L0 -1.6 L-6 0 L0 1.6 Z',fill:'#E4FFEC',stroke:'#2FBF62','stroke-width':.9,transform:'rotate('+Math.atan2(end.y-o,end.x-o)*180/Math.PI+')'},g);
    fly(g,end,0,0,()=>fall(0));
  }else if(type==='queen'){
    const far=Math.hypot(end.x-o,end.y-o),ux=(end.x-o)/far,uy=(end.y-o)/far;
    const bolt=[0,1,2,3,4,5,6].map(k=>{const side=k%6?(k%2?2.2:-2.2):0;return(o+ux*far*k/6-uy*side)+','+(o+uy*far*k/6+ux*side);}).join(' ');
    const b=[['#FFC93C',2.4],['#FFFBE0',1]].map(([c,w])=>fxEl('polyline',{points:bolt,fill:'none',stroke:c,'stroke-width':w,'stroke-linejoin':'round'},into));
    setTimeout(()=>fall(0),160);
    fxRun(FILM_BLOW,t=>b.forEach(e=>e.setAttribute('opacity',t>.7?(1-t)/.3:Math.floor(t*12)%3?1:.35)),()=>b.forEach(e=>e.remove()));
  }else if(type==='rook'){
    fly(fxEl('polygon',{points:'-2,-1.4 -.4,-2 1.8,-1.5 2,1 .6,1.9 -1.7,1.4',fill:'#D9C7AC',...ink},into),end,5,400,()=>fall(0));
  }else if(type==='siege'){
    fly(fxEl('circle',{r:1.9,fill:'#3b3b44',...ink},into),pts[0],12,0,()=>{
      const burst=fxEl('circle',{cx:pts[0].x,cy:pts[0].y,fill:'#FF9A3C',stroke:'#FFF3C4','stroke-width':1},into);   // over the 3x3 it hits
      fxRun(420,t=>{burst.setAttribute('r',3+12*(1-(1-t)*(1-t)));burst.setAttribute('opacity',.8*(1-t));},()=>burst.remove());
      pts.forEach((p,k)=>fall(k));
    });
  }else if(type==='guardian'){
    const ball=(to,pass,done)=>{
      const g=fxEl('g',{},into);
      for(let k=0;k<8;k++)fxEl('path',{d:'M-.8 -2 L0 -3.8 L.8 -2 Z',fill:'#8b93a1',...ink,transform:'rotate('+k*45+')'},g);
      fxEl('circle',{r:2.3,fill:'#6b7280',...ink},g);
      fly(g,to,0,540,done,pass);
    };
    const line=pts.slice(0,3),down=new Set();
    ball(line[2],t=>line.forEach((p,k)=>{if(t>=(k+1)/3-.02&&!down.has(k)){down.add(k);fall(k);}}),()=>setTimeout(()=>ball(pts[3],null,()=>fall(3)),500));
  }else if(type==='mage'){
    pts.forEach((p,k)=>setTimeout(()=>{
      const g=fxEl('g',{},into);
      [['#D93A12',1],['#FF7A22',.75],['#FFD257',.45]].forEach(([c,s])=>fxEl('path',{d:'M0 -6 C2 -3 4 -1 3.4 2 C3 5 -3 5 -3.4 2 C-3.8 0 -1.5 -1 -1.6 -3 C-.8 -3 0 -4 0 -6 Z',fill:c,transform:'translate(0,'+(1-s)*3+') scale('+s+')'},g));
      fall(k);
      fxRun(760,t=>{g.setAttribute('transform','translate('+p.x+','+p.y+') scale('+Math.min(1,t*6)*(1+.08*Math.sin(t*30))+')');g.setAttribute('opacity',t>.7?(1-t)/.3:1);},()=>g.remove());
    },k*170));
  }else{   // the paladin leaps onto the square it has cleared
    const [r,c]=show.foes[0];
    me.animate([{transform:'none'},{transform:'translate('+c*50+'%,'+(r*50-70)+'%) scale(1.15)',offset:.5},{transform:'translate('+c*100+'%,'+r*100+'%)'}],{duration:FILM_BLOW,easing:'ease-in-out',fill:'forwards'});
    setTimeout(()=>fall(0),FILM_BLOW*.85);
  }
}
