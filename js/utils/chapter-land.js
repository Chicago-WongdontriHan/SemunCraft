// ── THE CHAPTERS' LANDS ──────────────────────────────────────────────────────
// Each chapter of the campaign's page looks like the land its stages are fought in (the user, 2026-12-29: "each chapter
// tab should have proper design based on the map design"): the page takes the land's colours (`land-<theme>` in
// SemunCraft.html, the same tokens as the map's own panels), and the tabs and the chapter's heading show its scenery.
// A tab's scene is 320x90; a heading's 540x90, its landmarks at the two sides, clear of the words.
const LAND_SCENES=(()=>{
  const ink='#22160A',st='stroke="'+ink+'" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"';
  const at=(x,y,s,body)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+body+'</g>';
  // each stands on 0,0
  const oak='<path d="M-3 0 V-14 H3 V0 Z" fill="#7A4E26" '+st+'/><path d="M-15 -14 C-23 -20 -18 -32 -9 -31 C-6 -41 8 -41 10 -31 C20 -31 22 -18 14 -14 C8 -9 -8 -9 -15 -14 Z" fill="#5FA03A" '+st+'/><path d="M-9 -24 C-6 -30 0 -32 4 -31" fill="none" stroke="#A9D86E" stroke-width="2.4" stroke-linecap="round"/>';
  const pine='<path d="M-2.5 0 V-8 H2.5 V0 Z" fill="#6B4320" '+st+'/><path d="M-15 -7 L0 -24 L15 -7 Z" fill="#2F6B34" '+st+'/><path d="M-12 -18 L0 -34 L12 -18 Z" fill="#3A7D3E" '+st+'/><path d="M-8 -29 L0 -43 L8 -29 Z" fill="#4C9449" '+st+'/>';
  const cactus='<path d="M-4 0 V-30 C-4 -36 4 -36 4 -30 V-15 H9 V-22 C9 -26 15 -26 15 -22 V-12 C15 -9 13 -8 11 -8 H4 V0 Z" fill="#4F8F45" '+st+'/><path d="M-4 -10 H-10 C-13 -10 -15 -12 -15 -15 V-24 C-15 -28 -9 -28 -9 -24 V-17 H-4 Z" fill="#4F8F45" '+st+'/>';
  const pyramid='<path d="M-34 0 L0 -40 L34 0 Z" fill="#E0B45C" '+st+'/><path d="M0 -40 L34 0 H10 Z" fill="#B98737" '+st+'/><path d="M-22 -14 H-4 M-13 -25 H-3 M-14 -7 H2" stroke="#A8792E" stroke-width="2" stroke-linecap="round"/>';
  const palm='<path d="M-3 0 C0 -14 -1 -26 4 -36 L8 -34 C4 -24 6 -12 4 0 Z" fill="#8A5E30" '+st+'/>'
    +['M6 -36 C-4 -48 -16 -44 -22 -32 C-13 -37 -4 -36 6 -34 Z','M6 -36 C16 -50 28 -44 32 -32 C24 -37 15 -36 6 -34 Z','M6 -36 C2 -52 12 -60 22 -56 C15 -52 11 -44 7 -35 Z','M6 -36 C-4 -46 -8 -54 -4 -60 C4 -56 8 -46 7 -35 Z'].map(d=>'<path d="'+d+'" fill="#2F8F4E" '+st+'/>').join('');
  const fern='<path d="M0 0 C-4 -12 -14 -18 -22 -16 C-16 -12 -10 -6 -6 0 Z M0 0 C-3 -14 -4 -24 1 -30 C6 -22 5 -12 4 0 Z M2 0 C6 -12 16 -18 24 -15 C17 -11 12 -6 8 0 Z" fill="#3FA35A" '+st+'/>';
  const temple='<path d="M-32 0 V-10 H-24 V-20 H-16 V-30 H16 V-20 H24 V-10 H32 V0 Z" fill="#8C9A7A" '+st+'/><path d="M-13 -30 V-42 H13 V-30 Z" fill="#A3B08D" '+st+'/><path d="M-6 0 V-24 H6 V0 Z" fill="#26352A" '+st+'/><path d="M-5 -42 V-35 M5 -42 V-32 M-28 -10 V-4 M20 -20 V-12" stroke="#3FA35A" stroke-width="3" stroke-linecap="round"/>';
  const isle='<path d="M-34 4 C-28 -8 -18 -8 -14 -18 L-4 -14 L4 -24 L14 -10 C24 -10 30 -4 36 4 Z" fill="#5C6A80" '+st+'/>';
  const citadel='<path d="M-22 0 V-26 H-17 V-22 H-13 V-26 H-8 V-14 H-6 V-40 H-2 V-36 H2 V-40 H6 V-14 H8 V-26 H13 V-22 H17 V-26 H22 V0 Z" fill="#3E4C68" '+st+'/><path d="M-4 0 V-7 C-4 -12 4 -12 4 -7 V0 Z M-1.5 -30 h3 v5 h-3 Z M-16.5 -16 h3 v5 h-3 Z M13.5 -16 h3 v5 h-3 Z" fill="#FFD75A"/><path d="M0 -40 V-52 L11 -48 L0 -44" fill="#C23B4E" '+st+'/>';
  const ship='<path d="M-20 -8 H20 C18 -1 12 2 0 2 C-12 2 -18 -1 -20 -8 Z" fill="#7A4E26" '+st+'/><path d="M0 -8 V-36" '+st+'/><path d="M-2 -33 C-15 -29 -17 -18 -13 -12 H-2 Z M2 -31 C13 -27 15 -18 12 -12 H2 Z" fill="#EFE6CF" '+st+'/>';
  const cloud=(x,y,s,c)=>at(x,y,s,'<path d="M-22 0 C-28 -8 -18 -16 -11 -11 C-7 -22 10 -21 11 -11 C20 -15 28 -4 20 0 Z" fill="'+c+'"/>');
  const sun='<circle cx="0" cy="0" r="13" fill="#FFF0B8" stroke="#F7C65A" stroke-width="3"/>';
  const moon='<path d="M4 -11 A11.5 11.5 0 1 0 11 5 A9.5 9.5 0 0 1 4 -11 Z" fill="#F4F0D6"/>';
  const stars=[[-52,-8],[-20,4],[30,-10],[58,6]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="1.5" fill="#F4F0D6"/>').join('');
  const vines='<path d="M-10 0 C-14 14 -6 20 -10 32 M6 0 C10 9 2 16 6 24" fill="none" stroke="#1E5B34" stroke-width="3" stroke-linecap="round"/>';
  const white='#FFFFFF';
  // sky [top, bottom]; `back` and `front`, the ground drawn before and after `far`, level from 130 to 410 on a heading (see
  // landBanner); then what stands there: [drawing, height on the ground, size, places on a tab, places on a heading]
  return {
    forest:{sky:['#6FB7DC','#D3EDC8'],
      back:['M0 58 C40 40 90 48 130 58 H410 C450 40 500 42 540 58','M0 58 C50 38 90 48 130 56 C180 36 240 40 320 58','#8FC279'],
      front:['M0 70 C50 60 90 64 130 72 H410 C450 60 500 62 540 70','M0 70 C70 56 130 66 170 70 C220 60 270 60 320 70','#6FAF4A'],
      far:[[cloud(0,0,.8,white),24,1,[60],[70,330]],[cloud(0,0,1,white),20,1,[238],[190,470]]],
      near:[[pine,76,1,[22,298],[22,518]],[oak,81,.95,[52,204],[56,484]],[pine,75,.82,[90,232],[90,450]],[oak,83,1,[118,264],[122,418]]]},
    desert:{sky:['#F0954A','#FBE0A0'],
      back:['M0 62 C40 50 90 58 130 60 H410 C450 50 500 54 540 60','M0 62 C60 46 110 60 160 60 C220 44 270 54 320 60','#EBC277'],
      front:['M0 72 C40 62 90 72 130 72 H410 C450 64 500 72 540 68','M0 72 C50 60 110 74 170 70 C230 60 280 74 320 68','#DDA24A'],
      far:[[sun,28,1,[222],[430]],[pyramid,68,1.05,[92],[78]],[pyramid,67,.72,[262],[126,492]]],
      near:[[cactus,82,1,[28,214],[24,516]],[cactus,82,.8,[300],[448]]]},
    jungle:{sky:['#2C7F72','#A8D9A0'],
      back:['M0 44 C20 30 34 46 50 38 C70 22 100 36 130 40 H410 C430 26 460 46 480 36 C500 26 520 44 540 34','M0 44 C20 30 34 46 50 38 C70 22 92 44 112 36 C136 26 150 46 172 38 C196 24 216 46 240 36 C262 26 284 46 320 34','#3B8263'],
      front:['M0 74 C50 66 90 74 130 74 H410 C450 66 500 74 540 70','M0 74 C60 66 110 74 160 74 C220 66 270 74 320 70','#2C7043'],
      far:[[temple,73,.95,[112],[92]],[vines,0,1,[160],[170,380]]],
      near:[[palm,82,1.05,[26,290],[26,512]],[palm,82,.95,[200],[446]],[fern,85,.8,[64,240],[58,480]],[fern,86,.65,[166],[134,410]]]},
    ocean:{sky:['#0F2148','#5B86B8'],
      far:[[stars,18,1,[66,250],[60,190,350,480]],[moon,20,1,[212],[452]],[isle,66,1.1,[104],[84]],[citadel,50,.85,[104],[84]],[isle,66,.6,[276],[506]]],
      near:[[ship,75,.9,[222],[452]],[ship,77,.65,[36],[24]]]},
  };
})();
// one scene: `wide` for the 540 of a heading, or the 320 of a tab
let landNo=0;
function landArt(theme,wide){
  const L=LAND_SCENES[theme]||LAND_SCENES.forest,w=wide?540:320,id='land-sky-'+(++landNo);   // an id of its own: a hidden copy's gradient would not draw
  const ground=(g,line)=>g?'<path d="'+g[wide?0:1]+' V90 H0 Z" fill="'+g[2]+'"'+(line?' stroke="#22160A" stroke-width="2.2"':'')+'/>':'';
  const wave=(y,fill,line)=>'<path d="M0 '+y+' q5 -5 10 0'+' t10 0'.repeat(w/10-1)+' V90 H0 Z" fill="'+fill+'" stroke="'+line+'" stroke-width="2"/>';
  const put=list=>list.map(([art,y,s,tab,head])=>(wide?head:tab).map(x=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+art+'</g>').join('')).join('');
  return '<linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+L.sky[0]+'"/><stop offset="1" stop-color="'+L.sky[1]+'"/></linearGradient><rect width="'+w+'" height="90" fill="url(#'+id+')"/>'
    +ground(L.back)+put(L.far)+(L.front?ground(L.front,true):wave(66,'#2F6AA3','#8FC4E8'))+put(L.near)+(L.front?'':wave(79,'#1F4F86','#6FA9D6'));
}
// a tab's, cut to fit from the bottom middle
function landScene(theme){
  return '<svg class="land-scene" viewBox="0 0 320 90" preserveAspectRatio="xMidYMax slice" aria-hidden="true">'+landArt(theme)+'</svg>';
}
// a heading's, in two halves held at its two ends, so a narrow screen loses the empty middle and not the landmarks
function landBanner(theme){
  const half=(cls,from,fit)=>'<svg class="land-scene '+cls+'" viewBox="'+from+' 0 270 90" preserveAspectRatio="'+fit+'YMax slice" aria-hidden="true">'+landArt(theme,true)+'</svg>';
  return half('left',0,'xMin')+half('right',270,'xMax');
}
// the page, or one tab, in the colours of a land
function setLand(el,theme){
  el.classList.remove(...Object.keys(LAND_SCENES).map(t=>'land-'+t));
  el.classList.add('land-'+theme);
}
