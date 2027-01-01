// ── THE MERGING FILM ─────────────────────────────────────────────────────────
// Which two pieces make which, played as a short film with the game's own pieces: the two slide together, the new
// one stands there, its range lights up and it strikes (js/utils/film-board.js), while the row under them fills up (the user, 2027-01-01: "show that more advanced pieces can be
// merged by video"). Drawn on the spot, so there is no video file to load. There are two
// (the user, the same day: all at once "is too much"): the first battle's win shows the bishop, queen and rook (the
// knight is made in the battle itself), and the pieces that cost Elixir wait for the Mine and Spring board, where
// Elixir is met (`film` in js/utils/lessons.js). Advanced: Pieces and Advanced: Elixir Pieces open them again.
// It stays on a piece, showing the merge, its range and its blow again and again, until the button is pressed (the user: "the video
// should not change until user presses next button"). The button goes on to the next merge, and closes only after the last;
// a piece in the row above it goes to that piece, back or ahead
// (the user, the same day: "the video ends only after bishop when I press Got it, let it show through").
// With reduced motion asked for, nothing slides: each pair simply stands beside what it makes.
const MERGE_FILM=[['pawn','pawn','knight'],['knight','pawn','bishop'],['knight','bishop','queen'],['helmet','pawn','rook'],
  ['rook','rook','siege'],['rook','knight','guardian'],['knight','knight','paladin'],['rook','bishop','mage']];
const FILM_NAMES={helmet:'Helmet pawn',siege:'Siege Tower'},FILM_JOIN=850,FILM_RANGE=1700,FILM_HIT=1200,FILM_AGAIN=3600;   // ms: joined, its range; from there its blow, and all of it again
const filmName=t=>FILM_NAMES[t]||t[0].toUpperCase()+t.slice(1);
const filmPiece=(t,size)=>pieceSVG(t==='helmet'?pieceArt({type:'pawn',fortified:true}):t,'w',mapTheme,size,true);
let filmAt=0,filmTimers=[],filmDone=null,filmList=[];
const FILMS={basic:{title:'Keep merging!',text:'Merge again for more power.'},
  elixir:{title:'Elixir pieces',text:'These merges cost Elixir too.'}};
const filmMerges=which=>MERGE_FILM.filter(f=>f[2]!=='knight'&&(which==='elixir')===(f[2] in ELIXIR_COST));
function filmOpen(){const el=document.getElementById('merge-film');return !!el&&el.classList.contains('show');}
function showMergeFilm(which,done=null){
  let el=document.getElementById('merge-film');
  if(!el){
    el=document.createElement('div');el.id='merge-film';
    el.innerHTML='<div id="film-box" role="dialog" aria-modal="true" aria-labelledby="film-title"><h2 id="film-title"></h2>'
      +'<p id="film-text"></p><div id="film-stage" aria-hidden="true"></div><div id="film-say"></div>'
      +'<div id="film-row"></div>'
      +'<button class="go-btn primary" id="film-next" onclick="filmNext()"></button></div>';
    document.body.append(el);
  }
  filmDone=done;filmList=filmMerges(which);
  document.getElementById('film-title').textContent=FILMS[which].title;document.getElementById('film-text').textContent=FILMS[which].text;
  const row=document.getElementById('film-row');
  row.style.gridTemplateColumns='repeat('+filmList.length+',1fr)';
  row.innerHTML=filmList.map(([a,b,c],k)=>'<button type="button" onclick="filmScene('+k+')" aria-label="'+filmName(a)+' and '+filmName(b)+' make '+filmName(c)+'">'+filmPiece(c,40)+'</button>').join('');
  el.classList.add('show');
  filmScene(0);
  document.getElementById('film-next').focus({preventScroll:true});
}
function filmNext(){if(filmAt<filmList.length-1)filmScene(filmAt+1);else closeMergeFilm();}
function filmScene(k,again){
  filmAt=k;
  document.getElementById('film-next').textContent=k<filmList.length-1?'Next ›':'Got it ›';
  filmTimers.forEach(clearTimeout);filmTimers=[];
  const [a,b,c]=filmList[k],stage=document.getElementById('film-stage'),row=document.getElementById('film-row').children,still=calm();
  if(!again)[...row].forEach((s,j)=>{if(j<k)s.classList.add('lit');s.classList.remove('now');});
  stage.className=still?'still':'';
  stage.innerHTML='<i class="film-a">'+filmPiece(a,84)+'</i><i class="film-b">'+filmPiece(b,84)+'</i><i class="film-c">'+filmPiece(c,104)+'</i>';
  document.getElementById('film-say').innerHTML=filmName(a)+' + '+filmName(b).toLowerCase()+' = <b>'+filmName(c)+'</b>'+(ELIXIR_COST[c]?' · 💧'+ELIXIR_COST[c]:'');
  const made=()=>{row[k].classList.add('lit','now');};
  if(still)made();else filmTimers.push(setTimeout(made,FILM_JOIN));
  filmTimers.push(setTimeout(()=>{
    stage.innerHTML=filmBoard(c);
    document.getElementById('film-say').innerHTML='<b>'+filmName(c)+'</b>: '+FILM_SHOW[c].say().replace(/^./,x=>x.toLowerCase());
    if(!still)filmTimers.push(setTimeout(()=>filmStrike(c,stage.firstChild),FILM_HIT),setTimeout(()=>filmScene(k,true),FILM_AGAIN+(FILM_SHOW[c].longer||0)));
  },FILM_RANGE));
}
// quiet: the lesson is being left, so nothing follows the film
function closeMergeFilm(quiet){
  filmTimers.forEach(clearTimeout);filmTimers=[];
  const el=document.getElementById('merge-film'),done=filmDone;filmDone=null;
  if(el)el.classList.remove('show');
  if(done&&!quiet)done();
}
