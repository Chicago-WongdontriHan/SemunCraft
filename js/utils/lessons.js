// ── THE TUTORIAL'S LESSONS ───────────────────────────────────────────────────
// A first battle of seven steps, then the Advanced Tutorials: one small board for each thing worth trying, in any order (the user,
// 2027-01-01: "tutorial is lengthy and hard to follow, too many steps"; until then it was eleven lessons, 33 boards).
// js/tutorial.js runs them, through the campaign's own loader and on the game's real rules.
//
// What a lesson may say: one idea a step, 15 words at most (tests/lessons.test.js counts them), on the board beside
// what to tap. Prices and exceptions belong in the Encyclopedia.
//
// stages: the guided board, then, for some, a challenge: a puzzle with a turn limit, never asked for unless it is picked.
// board: cols, rows, theme, obstacles [[r,c]], tiles [[r,c,tile]], fog, gold (null = none), elixir, upgrades (the ones
// that can be researched, true for all; without it the panel is away), upgradePick and has (already researched). `reach`
// names your piece whose range is marked, `watch` a part of the page to light up,
// `film` the film after the win and `before` the one before the first step (js/utils/merge-film.js). Pieces: {type,r,c} plus hp, mana, fortified, first:false (no 2-square first
// move), dummy (never fires: only a challenge's targets are, so that nobody learns the enemy is harmless), ai ('hunt', 'march' or 'pace'; holds and fires without one).
// A prompt: guide(), the step to show as js/utils/stage-guide.js takes it ({do, from, to, text}), read off the board each
// time, so that another way round is followed too, or null when the board has gone past helping; and done(c), where
// c.ev(type) lists the events since the step began ('tap' is any touch), `opening` marks words that come before the first step, c.turns counts the turns, c.ms the time, and c.ready says your turn has settled.

// ── helpers the lessons are written with ──
function tutAll(color,type){const o=[];pieces.forEach((p,i)=>{if(p&&p.color===color&&(!type||p.type===type))o.push(i);});return o;}
const tW=type=>tutAll('w',type), tB=type=>tutAll('b',type);
const tFoes=()=>tB().filter(i=>pieces[i].tutAi!=='pace');   // a pacing pawn is no target
const tAt=(r,c)=>idx(r,c);
const tNoLoss=msg=>()=>{if(campaignLost>0){campaignDefeat=msg;return 'lose';}return null;};
const tHits=t=>at=>t!==undefined&&fireRange(at).includes(t);
const tAims=t=>tW().some(i=>tHits(t)(i));
const DUMMY={dummy:true};
const PACER={dummy:true,ai:'pace'};   // walks to and fro, so that the enemy's turn can be seen passing
// the shortest way for piece i to another square where ok(square) holds: {to: its first square, or -1, n: how many moves}
function tutTrip(i,ok){
  const p=pieces[i],first=p.firstMove,seen=new Set([i]),line=[[i,-1,0]];
  let found=-1,n=0;
  pieces[i]=null;
  for(let k=0;k<line.length&&found<0;k++){
    const [at,step,far]=line[k];
    pieces[at]=p;p.firstMove=first&&at===i;
    if(at!==i&&ok(at)){found=step;n=far;}
    else for(const j of getDragDests(at).move)if(!seen.has(j)){seen.add(j);line.push([j,step<0?j:step,far+1]);}
    pieces[at]=null;
  }
  pieces[i]=p;p.firstMove=first;
  return{to:found,n};
}
function tutWay(i,ok){return tutTrip(i,ok).to;}
// the kinds of step: walk there, merge those two (or bring them together), strike, end the turn
function gWalk(i,ok,text){const to=i===undefined?-1:tutWay(i,ok);return to<0?null:{do:'move',from:i,to,text};}
function gMerge(from,to,text){
  if(from===undefined||to===undefined||from===to)return null;
  if(getDragDests(from).merge.has(to))return{do:'merge',from,to,text};
  return gWalk(from,at=>getDragDests(at).merge.has(to),'Bring the two side by side first.');
}
// the two pawns to merge: the pair whose knight is the fewest jumps from striking `t`, or any two to bring together
function tutPair(t){
  const plain=tPlain();let best=null;
  for(const a of plain)for(const b of plain)if(a!==b&&getDragDests(a).merge.has(b)){
    const pa=pieces[a],pb=pieces[b];
    pieces[a]=null;pieces[b]=freshPiece('knight','w');
    const w=tHits(t)(b)?{to:b,n:0}:tutTrip(b,tHits(t));
    pieces[a]=pa;pieces[b]=pb;
    if(w.to>=0&&(!best||w.n<best.n))best={a,b,n:w.n};
  }
  return best?[best.a,best.b]:plain.slice(0,2);
}
const gKnight=(t,text)=>gMerge(...tutPair(t),text);
// the pawn to give a helmet: one the knight does not need, since a helmet pawn merges into a rook
function gHelmet(t,text){
  const plain=tPlain(),pair=tutPair(t),from=plain.find(i=>!pair.includes(i))??plain[0];
  return from===undefined||spawnRemaining()<1?null:{do:'fortify',from,text};
}
const gSkip=text=>({do:'skip',text});
// end the turn if `t` is in reach of a piece of this kind, and walk it there if not
const gShoot=(type,t,text)=>t===undefined?null:tAims(t)?gSkip(text):gWalk(tW(type)[0],tHits(t),'Move to where it can strike the enemy.');
const tPlain=()=>tW('pawn').filter(i=>!pieces[i].fortified);
const tHelmet=()=>tW('pawn').find(i=>pieces[i].fortified);

const TUT_LESSONS=[
  {id:'first',group:'first',title:'Your First Battle',sub:'Seven steps to a win',
   // laid out as a regular game is, on a smaller board (the user, 2027-01-01): the King in his corner, three pawns on the
   // enemy's side of him, and the enemy the same across from him. They play for real (the user, the same day: with nobody
   // ever struck, it gave the "false impression that enemy never attacks me"): one pawn comes at you, the others strike
   // whoever steps in, as the knight must. Only their King is weaker, 2 Health
   stages:[{board:{cols:5,rows:5,gold:8},
     white:[{type:'king',r:4,c:0},{type:'pawn',r:3,c:0},{type:'pawn',r:3,c:1},{type:'pawn',r:4,c:1}],
     black:[{type:'king',r:0,c:4,hp:2},{type:'pawn',r:0,c:3},{type:'pawn',r:1,c:3,ai:'hunt'},{type:'pawn',r:1,c:4}],
     film:'basic',   // the film after the win (js/utils/merge-film.js)
     goal:'Your goal: destroy the black King.',   // on the card all through, and said first (the user, 2027-01-01)
     outro:'Destroy the black King and you win. That is the whole game.',
     prompts:[
      // said, not tapped (the user: "tap the black king for what? that is confusing"): it goes on by itself, or at any touch
      {opening:true,guide:()=>tB('king').length?{do:'show',to:tB('king')[0],text:'Your goal: destroy the black King.'}:null,
       done:c=>c.ms>4500||c.ev('tap').length>0},
      {guide:()=>{const from=pieces[tAt(3,1)]&&pieces[tAt(3,1)].type==='pawn'?tAt(3,1):tW('pawn')[0];
         return gWalk(from,at=>at===tAt(2,1)||from!==tAt(3,1),'You move one piece a turn. Take this pawn to the ringed square.');},
       done:c=>c.turns>=1&&c.ready},
      {guide:()=>gSkip(tB('pawn').some(tAims)?'An enemy came close, on a diagonal. End your turn: your pawn strikes first.':'Let them come to you. End your turn.'),
       done:c=>tB('pawn').length<3&&c.ready},
      {guide:()=>{const k=tW('king')[0];return k!==undefined&&spawnRemaining()>=1?{do:'spawn',from:k,text:'Your King makes pawns, for 1 Gold each. Make one.'}:null;},
       done:c=>(c.ev('spawn').length>0||tW('knight').length>0||tW('king').length>0&&spawnSquare(tW('king')[0])<0)&&c.ready},
      // Fortify comes before the merge (the user, 2027-01-01)
      {guide:()=>gHelmet(tB('king')[0],'Fortify this pawn: a helmet gives it 3 Health, for 1 Gold.'),
       done:c=>(tHelmet()!==undefined||c.ev('fortify').length>0||tW('knight').length>0)&&c.ready},
      {guide:()=>tPlain().length<2&&tW('king').length&&spawnRemaining()>=1?{do:'spawn',from:tW('king')[0],text:'A knight takes two pawns. Make one more.'}
         :gKnight(tB('king')[0],'Two pawns side by side make a knight. Merge them.'),
       done:c=>tW('knight').length>0&&c.ready},
      {guide:()=>gWalk(tW('knight')[0],tHits(tB('king')[0]),'A knight jumps in an L. Jump toward the black King.'),
       done:c=>tW('knight').some(tHits(tB('king')[0]))&&c.ready},
      {guide:()=>gShoot('knight',tB('king')[0],tB('king').some(i=>pieces[i].hp<2)?'Their King has 1 Health left. End your turn and win!'
         :tW('knight').some(i=>pieces[i].hp<pieces[i].maxHp)?'Ouch! Their pawn hit your knight. Strike back: end your turn.':'Knights strike in an L too. End your turn.'),
       done:c=>!tB('king').length&&c.ready},
     ]}]},

  // ── MOVES ──
  {id:'fire',group:'moves',title:'Hold Your Ground',sub:'Who strikes first',
   stages:[{board:{cols:5,rows:5},
     white:[{type:'pawn',r:4,c:2}],black:[{type:'pawn',r:1,c:1,ai:'hunt'}],
     prompts:[
      {guide:()=>gSkip('A piece that moves cannot strike that turn. So let them come.'),done:c=>!tB().length||tAims(tB()[0])&&c.ready},
      {guide:()=>gSkip('It moved beside you, so you strike first. End your turn.'),done:c=>!tB().length&&c.ready},
     ]},
    {title:'The Duel',board:{cols:5,rows:5},
     white:[{type:'pawn',r:4,c:2}],black:[{type:'pawn',r:0,c:2,ai:'hunt'}],
     check:{turnLimit:6,judge:tNoLoss('Your pawn stepped in and was shot first.'),
      text:'Destroy the enemy pawn <b>without losing yours</b>.',
      hint:'Whoever steps in close is hit first. Skip your turn and let it come.'}}]},
  {id:'king',group:'moves',title:'The King Fights',sub:'He strikes all around him',
   stages:[{board:{cols:5,rows:5},
     white:[{type:'king',r:3,c:2}],black:[{type:'pawn',r:2,c:2}],
     prompts:[{guide:()=>gShoot('king',tB()[0],'Your King strikes all 8 squares beside him. End your turn.'),done:c=>!tB().length&&c.ready}]},
    {title:'Three Shots',board:{cols:3,rows:7,gold:3},
     white:[{type:'king',r:6,c:1}],black:[{type:'king',r:0,c:1,hp:3,ai:'march'}],
     check:{turnLimit:8,judge:()=>{if(campaignKingHit){campaignDefeat='He shot your King first: one shot a turn is too slow.';return 'lose';}return tNoLoss('A pawn fell: he had a shot left.')();},
      text:'The enemy King has <b>3 Health</b>. Hit him three times in one turn, before he strikes.',
      hint:'Spawn a pawn on each side, one row ahead, then move your King up between them.'}}]},
  {id:'orders',group:'moves',title:'Ambush',sub:'Land after them and strike first',
   stages:[{board:{cols:5,rows:5},
     white:[{type:'pawn',r:4,c:1}],black:[{type:'pawn',r:1,c:0},{type:'pawn',r:0,c:2,...PACER}],
     prompts:[{guide:()=>{const s=gWalk(tW('pawn')[0],tHits(tFoes()[0]),'An ambush lands after the enemy’s turn, and strikes at once.');return s&&{...s,do:'ambush'};},
       done:c=>!tFoes().length&&c.ready}]},
    {title:'The Guard',board:{cols:5,rows:5},
     white:[{type:'pawn',r:4,c:2}],black:[{type:'pawn',r:1,c:1},{type:'pawn',r:0,c:3,...PACER}],
     check:{turnLimit:5,judge:()=>tNoLoss('It walked in, could not fire, and the guard shot first.')()||(tFoes().length?null:'win'),
      text:'The front pawn stands guard and will not come. Destroy it <b>without losing yours</b>.',
      hint:'Ambush the square 2 up, diagonally beside the guard: you land and strike first.'}}]},
  {id:'fog',group:'moves',title:'Fog',sub:'You strike only what you see',
   stages:[{board:{cols:5,rows:6,fog:true},
     white:[{type:'rook',r:5,c:2},{type:'pawn',r:5,c:1,first:false}],black:[{type:'pawn',r:2,c:2}],
     prompts:[{guide:()=>gWalk(tW('pawn')[0],at=>cheb(at,tAt(2,2))<=2,'Your rook strikes farther than it sees. Walk the pawn up to look.')||gSkip('Now your rook can see it. End your turn.'),
       done:c=>!tB().length&&c.ready}]},
    {title:'Find Them',board:{cols:7,rows:7,fog:true,obstacles:[[2,3],[4,6]]},
     white:[{type:'rook',r:5,c:1},{type:'bishop',r:5,c:5},{type:'pawn',r:6,c:3,first:false}],
     black:[{type:'pawn',r:1,c:1},{type:'pawn',r:1,c:5}],
     check:{turnLimit:8,winType:'destroy_all',text:'Two enemy pawns hide in the fog. Destroy both.',
      hint:'A piece sees 2 squares. Walk one close, or use Scry, and keep a shooter in reach.'}}]},
  {id:'scry',group:'moves',title:'Scry',sub:'A bishop lights up the dark',
   stages:[{board:{cols:5,rows:6,fog:true},
     // the pawn is out of sight until the Scry: not on the bishop's diagonals either, along which it sees 3 squares (the user, 2027-01-01)
     white:[{type:'bishop',r:5,c:1},{type:'rook',r:5,c:3}],black:[{type:'pawn',r:2,c:3}],
     prompts:[{guide:()=>{const b=tW('bishop')[0];return b===undefined?null:(pieces[b].mana||0)<2?gSkip('Scry needs 2 mana. End your turn until it is back.')
         :{do:'use',from:b,btn:'#btn-special',name:'your bishop',press:'Scry',then:tAt(2,3),text:'Scry lights up a 3x3 for 2 turns. It costs 2 mana.'};},
       done:c=>c.ev('scry').length>0&&c.ready}]}]},
  {id:'economy',group:'moves',title:'Mine and Spring',sub:'More Gold, and Elixir',
   stages:[{film:'elixir',watch:'#resources',board:{cols:5,rows:5,gold:1,tiles:[[2,1,'mine'],[2,3,'spring']]},
     white:[{type:'king',r:4,c:0},{type:'pawn',r:3,c:1,first:false},{type:'pawn',r:3,c:3,first:false}],black:[],
     prompts:[
      {guide:()=>pieces[tAt(2,1)]?gSkip('End your turn and watch your Gold grow in the glowing panel.'):gWalk(tPlain().find(i=>i!==tAt(2,3)),at=>at===tAt(2,1),'A pawn on a gold mine earns more Gold. Watch the glowing panel.'),
       done:c=>minesHeld('w')>=1&&mineTurns.w>=1&&c.ready},
      {guide:()=>pieces[tAt(2,3)]?gSkip('End your turn and watch your Elixir grow in the glowing panel.'):gWalk(tPlain().find(i=>i!==tAt(2,1)),at=>at===tAt(2,3),'Now the spring: Elixir buys the strongest pieces. Watch the glowing panel.'),
       done:c=>elixir.w>0&&c.ready},
     ]},
    {title:'Buy a Siege Tower',board:{cols:7,rows:7,elixir:0.5,tiles:[[3,5,'spring']],obstacles:[[5,1],[5,2],[5,3],[5,4]]},
     white:[{type:'rook',r:6,c:2},{type:'rook',r:6,c:3},{type:'pawn',r:4,c:4,first:false}],
     black:[{type:'pawn',r:2,c:2,...DUMMY},{type:'pawn',r:2,c:3,...DUMMY},{type:'pawn',r:1,c:3,...DUMMY}],
     check:{turnLimit:6,judge:tNoLoss('The shell’s splash hit your own pawn.'),
      text:'Earn half an Elixir, merge your rooks into a <b>Siege Tower</b>, and shell all three. Lose nothing.',
      hint:'Pawn onto the spring, merge next turn, then skip. Keep the pawn away from the targets.'}}]},

  // ── PIECES ──
  {id:'bishop',group:'pieces',title:'Bishop',sub:'Knight + pawn. Heals friends',
   stages:[{board:{cols:6,rows:6},
     white:[{type:'knight',r:4,c:1},{type:'pawn',r:4,c:2},{type:'knight',r:2,c:4,hp:2}],black:[],
     prompts:[
      {guide:()=>gMerge(tW('knight').find(i=>pieces[i].hp===pieces[i].maxHp),tW('pawn')[0],'A knight and a pawn make a bishop. Merge them.'),done:c=>tW('bishop').length>0&&c.ready},
      {guide:()=>{const b=tW('bishop')[0],k=tW('knight')[0];if(b===undefined||k===undefined)return null;
         if(!(pieces[b].mana>0))return gSkip('Healing needs 1 mana. End your turn until it is back.');
         return getDragDests(b).heal.has(k)?{do:'heal',from:b,to:k,say:'Tap the wounded knight.',text:'A bishop heals wounded friends on his diagonals, for 1 mana.'}
           :gWalk(b,at=>getDragDests(at).heal.has(k),'Move to a diagonal of the wounded knight.');},
       done:c=>tW('knight').length>0&&tW('knight').every(i=>pieces[i].hp===pieces[i].maxHp)&&c.ready},
     ]}]},
  {id:'queen',group:'pieces',title:'Queen',sub:'Knight + bishop. Strikes every way',
   stages:[{board:{cols:5,rows:6},
     white:[{type:'bishop',r:4,c:1,mana:1},{type:'knight',r:3,c:2}],black:[{type:'pawn',r:2,c:3}],
     prompts:[
      {guide:()=>gMerge(tW('knight')[0],tW('bishop')[0],'A knight and a bishop make a queen. Merge them.'),done:c=>tW('queen').length>0&&c.ready},
      {guide:()=>gShoot('queen',tB()[0],'She strikes 2 squares in every direction. End your turn.'),done:c=>!tB().length&&c.ready},
     ]},
    {title:'Three Shapes',board:{cols:6,rows:6,obstacles:[[3,1],[3,2]]},
     white:[{type:'knight',r:5,c:1},{type:'queen',r:5,c:2},{type:'bishop',r:5,c:4}],
     black:[{type:'pawn',r:1,c:1,...DUMMY},{type:'pawn',r:2,c:2,...DUMMY},{type:'pawn',r:2,c:5,...DUMMY}],
     check:{turnLimit:5,winType:'destroy_all',text:'Clear the three targets. Each of your pieces needs one move.',
      hint:'Move one piece a turn; the others fire. Knights and queens strike over trees.'}}]},
  {id:'rook',group:'pieces',title:'Rook',sub:'Helmet pawn + pawn. Strikes far',
   stages:[{board:{cols:6,rows:6,gold:1},
     white:[{type:'king',r:5,c:1},{type:'pawn',r:4,c:3,first:false},{type:'pawn',r:4,c:4,first:false}],
     black:[{type:'pawn',r:1,c:3},{type:'pawn',r:1,c:4}],
     prompts:[
      {guide:()=>tPlain().length&&spawnRemaining()>=1?{do:'fortify',from:tPlain()[0],text:'A helmet gives a pawn 3 Health, for 1 Gold.'}:null,done:c=>(tHelmet()!==undefined||tW('rook').length>0)&&c.ready},
      {guide:()=>gMerge(tHelmet(),tPlain()[0],'A helmet pawn and a plain pawn make a rook. Merge them.'),done:c=>tW('rook').length>0&&c.ready},
      {guide:()=>gShoot('rook',tB().find(tAims)??tB()[0],'A rook strikes 3 squares straight, past anyone between. End your turn.'),done:c=>tB().length<2&&c.ready},
     ]},
    {title:'Behind the Wall',board:{cols:6,rows:6},
     white:[{type:'rook',r:5,c:2}],
     black:[{type:'pawn',r:2,c:1},{type:'pawn',r:2,c:2},{type:'pawn',r:2,c:3},{type:'bishop',r:1,c:2}],
     check:{turnLimit:4,judge:()=>tB('bishop').length?null:'win',text:'Destroy the <b>bishop</b> behind the pawns.',
      hint:'Move the rook 1 square up, not 2. Then tap the rook and the bishop to aim at him.'}}]},
  {id:'strip',group:'pieces',title:'Against Helmets',sub:'A bishop takes them off',
   stages:[{board:{cols:6,rows:6},
     white:[{type:'bishop',r:4,c:2}],black:[{type:'pawn',r:2,c:2,fortified:true}],
     prompts:[
      {guide:()=>gSkip('A bishop takes off helmets within 2 squares, by himself. End your turn.'),done:c=>(c.ev('strip').length>0||!tB().length)&&c.ready},
      {guide:()=>gShoot('bishop',tB()[0],'It has 1 Health again. End your turn and strike it.'),done:c=>!tB().length&&c.ready},
     ]},
    {title:'The Helmet March',board:{cols:7,rows:7},
     white:[{type:'king',r:6,c:5},{type:'bishop',r:6,c:0},{type:'pawn',r:5,c:4,first:false},{type:'pawn',r:5,c:6,first:false}],
     black:[{type:'pawn',r:1,c:4,fortified:true,ai:'march'},{type:'pawn',r:1,c:5,fortified:true,ai:'march'},{type:'pawn',r:1,c:6,fortified:true,ai:'march'}],
     check:{turnLimit:16,winType:'destroy_all',judge:()=>{if(campaignKingHit){campaignDefeat='A helmet reached your King.';return 'lose';}return null;},
      text:'Three helmets march on your King. Destroy them <b>before one hits him</b>.',
      hint:'Walk the bishop to your King first. He takes off one helmet a turn, and your pieces do the rest.'}}]},
  {id:'tower',group:'elixir',title:'Siege Tower',sub:'Two rooks. Shells over walls',
   stages:[{before:'elixir',board:{cols:6,rows:6,elixir:1},   // the four Elixir pieces are shown before the first is tried (the user, 2027-01-01)
     white:[{type:'rook',r:5,c:2},{type:'rook',r:5,c:3}],black:[{type:'pawn',r:1,c:2},{type:'pawn',r:1,c:3}],
     prompts:[
      {guide:()=>gMerge(tW('rook')[0],tW('rook')[1],'Two rooks make a Siege Tower, for 1 Elixir. Merge them.'),done:c=>tW('siege').length>0&&c.ready},
      {guide:()=>tW('siege').length?gSkip('It shells 2 to 4 squares away, and splashes around. End your turn.'):null,done:c=>!tB().length&&c.ready},
      {guide:()=>{const s=tW('siege')[0],to=s===undefined?undefined:adj8(s).find(j=>!pieces[j]&&!isTileBlocked(j));return to===undefined?null:{do:'move',from:s,to,text:'It rolls 1 square, and arrives after the enemy’s turn.'};},
       done:c=>c.ev('order').length>0&&c.ready},
     ]}]},
  {id:'guardian',group:'elixir',title:'Guardian',sub:'Rook + knight. Hits a line, or an L',
   stages:[{board:{cols:6,rows:6,elixir:1},reach:'guardian',
     white:[{type:'rook',r:5,c:2},{type:'knight',r:5,c:1}],black:[{type:'pawn',r:2,c:2},{type:'pawn',r:3,c:2},{type:'pawn',r:3,c:4}],   // the last one for the L
     prompts:[
      {guide:()=>gMerge(tW('knight')[0],tW('rook')[0],'A rook and a knight make a Guardian, for 1 Elixir. Merge them.'),done:c=>tW('guardian').length>0&&c.ready},
      {guide:()=>gShoot('guardian',tB().find(i=>COL(i)===2),'It strikes everyone on a straight line at once. End your turn.'),done:c=>!tB().some(i=>COL(i)===2)&&c.ready},
      {guide:()=>{const g=tW('guardian')[0],t=tB()[0],ell=at=>kJumps(at).includes(t);if(g===undefined||t===undefined)return null;
         return ell(g)?gSkip('The pawn is an L away. End your turn.'):gWalk(g,ell,'It also strikes in an L, like a knight. Move an L away.');},
       done:c=>!tB().length&&c.ready},
     ]},
    {title:'One Line',board:{cols:7,rows:7,elixir:1},
     white:[{type:'rook',r:5,c:2},{type:'knight',r:6,c:1}],
     black:[{type:'pawn',r:2,c:2,...DUMMY},{type:'pawn',r:3,c:2,...DUMMY},{type:'pawn',r:4,c:2,...DUMMY}],
     check:{turnLimit:2,winType:'destroy_all',text:'Destroy the three targets in <b>2 turns</b>.',
      hint:'Merge the knight onto the rook, so the Guardian stands in line with them. Then skip.'}}]},
  {id:'paladin',group:'elixir',title:'Paladin',sub:'Two knights. Kills in one hit',
   stages:[{board:{cols:6,rows:6,elixir:3},
     white:[{type:'knight',r:4,c:2},{type:'knight',r:5,c:2}],black:[{type:'queen',r:2,c:3}],
     prompts:[
      {guide:()=>gMerge(tW('knight')[1],tW('knight')[0],'Two knights make a Paladin, for 3 Elixir. Merge them.'),done:c=>tW('paladin').length>0&&c.ready},
      {guide:()=>{const p=tW('paladin')[0],q=tB()[0];if(p===undefined||q===undefined)return null;
         return tHits(q)(p)?{do:'attack',from:p,to:q,text:'It kills in one hit, but only when you tell it to.'}:gWalk(p,tHits(q),'Jump to where it can strike the queen.');},
       done:c=>!tB().length&&c.ready},
     ]}]},
  {id:'mage',group:'elixir',title:'Mage',sub:'Rook + bishop. Burns a bent line',
   stages:[{board:{cols:6,rows:6,elixir:2},reach:'mage',
     white:[{type:'bishop',r:5,c:3},{type:'rook',r:5,c:2}],black:[{type:'pawn',r:3,c:2},{type:'pawn',r:2,c:1}],
     prompts:[
      {guide:()=>gMerge(tW('rook')[0],tW('bishop')[0],'A rook and a bishop make a Mage, for 2 Elixir. Merge them.'),done:c=>tW('mage').length>0&&c.ready},
      {guide:()=>gShoot('mage',tB()[0],'Its fire bends, and burns everyone on the line. End your turn.'),done:c=>!tB().length&&c.ready},
     ]}]},
  {id:'meteor',group:'elixir',title:'Meteor',sub:'The Mage’s own skill',
   stages:[{board:{cols:6,rows:6},
     white:[{type:'mage',r:4,c:2,mana:2}],black:[{type:'knight',r:1,c:2,hp:2},{type:'knight',r:2,c:2,hp:2}],
     prompts:[
      {guide:()=>{const m=tW('mage')[0],a=tAt(1,2);if(m===undefined)return null;if((pieces[m].mana||0)<2)return gSkip('A Meteor needs 2 mana. End your turn until it is back.');
         return meteorReach(m,a)?{do:'use',from:m,btn:'#btn-special',name:'your Mage',press:'Meteor',corner:a,text:'A Meteor hits 4 squares for 2 damage. It costs 2 mana.'}:null;},
       done:c=>c.ev('meteor').length>0&&c.ready},
      {guide:()=>gSkip('It falls 2 turns later, on your own pieces too. End your turn.'),done:c=>!meteors.length&&c.ready},
     ]},
    {title:'Out From Under It',board:{cols:7,rows:7},
     white:[{type:'mage',r:5,c:3,mana:2},{type:'pawn',r:3,c:2,first:false}],
     black:[{type:'knight',r:2,c:2,hp:2,...DUMMY},{type:'knight',r:2,c:3,hp:2,...DUMMY},{type:'knight',r:3,c:3,hp:2,...DUMMY}],
     check:{turnLimit:4,judge:tNoLoss('The meteor fell on your own pawn.'),text:'Destroy all three with one <b>Meteor</b>, and keep your pawn alive.',
      hint:'Aim at the corner where the four squares meet. Then walk your pawn out before it lands.'}}]},

  // ── UPGRADES ── (off in the campaign, so these are where they are learned)
  {id:'attack',group:'upgrades',title:'Attack +1',sub:'How to research an upgrade',
   stages:[{board:{cols:6,rows:6,gold:3,upgrades:['attack'],upgradePick:'knight'},
     white:[{type:'king',r:5,c:0},{type:'knight',r:4,c:3}],black:[],
     prompts:[
      {guide:()=>({do:'research',id:'attack',piece:'knight',text:'Attack +1 makes one kind of piece hit harder, for 3 Gold.'}),done:c=>(!!research.w||hasUpgrade('w','attack'))&&c.ready},
      {guide:()=>gSkip(research.w?'Ready in '+turnsText(research.w.turns)+'. Play on meanwhile: here, end your turn.':'End your turn.'),done:c=>hasUpgrade('w','attack')&&c.ready},
     ]},
    {title:'The Right Upgrade',board:{cols:7,rows:7,gold:3,upgrades:true,obstacles:[[5,0],[5,1],[6,1],[5,5]]},
     white:[{type:'king',r:6,c:0},{type:'knight',r:4,c:3},{type:'bishop',r:6,c:6}],
     black:[{type:'rook',r:2,c:2,...DUMMY},{type:'rook',r:2,c:4,...DUMMY}],
     check:{turnLimit:7,winType:'destroy_all',text:'Destroy both rooks in <b>7 turns</b>. Your 3 Gold buys one upgrade: pick the right one.',
      hint:'Only the knight can reach them. Research Attack +1 for knights at once, then keep skipping.'}}]},
  {id:'health',group:'upgrades',title:'Health +1',sub:'One kind of piece lasts longer',
   stages:[{board:{cols:5,rows:5,upgrades:[],has:[['health','bishop']]},
     white:[{type:'king',r:4,c:0},{type:'knight',r:3,c:2},{type:'pawn',r:3,c:3}],black:[],
     prompts:[{guide:()=>gMerge(tW('knight')[0],tW('pawn')[0],'Your bishops have 1 more Health now. Make one: it has 4.'),done:c=>tW('bishop').length>0&&c.ready}]}]},
  {id:'masonry',group:'upgrades',title:'Masonry',sub:'The King makes knights and rooks',
   stages:[{board:{cols:5,rows:5,gold:4,upgrades:[],has:['masonry']},
     white:[{type:'king',r:3,c:2}],black:[],
     prompts:[{guide:()=>({do:'recruit',from:tW('king')[0],piece:'knight',text:'Your King can make a knight for 3 Gold, or a rook for 4.'}),done:c=>tW('knight').length+tW('rook').length>0&&c.ready}]}]},
  {id:'deepMine',group:'upgrades',title:'Deep Mine',sub:'Mines pay double',
   stages:[{board:{cols:5,rows:5,gold:1,upgrades:[],has:['deepMine'],tiles:[[2,2,'mine']]},
     white:[{type:'king',r:4,c:0},{type:'pawn',r:3,c:2,first:false}],black:[],
     prompts:[{guide:()=>pieces[tAt(2,2)]?gSkip('End your turn: the mine pays while the pawn stays.'):gWalk(tW('pawn')[0],at=>at===tAt(2,2),'Every gold mine you hold pays double now. Stand on it.'),
       done:c=>minesHeld('w')>=1&&mineTurns.w>=1&&c.ready}]}]},
  {id:'longStride',group:'upgrades',title:'Long Stride',sub:'Rooks, bishops and queens go far',
   stages:[{board:{cols:5,rows:6,upgrades:[],has:['longStride']},
     white:[{type:'king',r:5,c:4},{type:'rook',r:5,c:1}],black:[],
     prompts:[{guide:()=>gWalk(tW('rook')[0],at=>ROW(at)===0,'Rooks, bishops and queens now move as far as you can see.'),done:c=>tW('rook').some(i=>ROW(i)===0)&&c.ready}]}]},
  {id:'farSight',group:'upgrades',title:'Far Sight',sub:'Everyone sees 1 square farther',
   stages:[{board:{cols:5,rows:6,fog:true,upgrades:[],has:['farSight']},
     white:[{type:'king',r:5,c:0},{type:'rook',r:5,c:3}],black:[{type:'pawn',r:2,c:3}],
     prompts:[{guide:()=>gShoot('rook',tB().find(tAims)??tB()[0],'Everyone sees 3 squares, so your rook needs no help. End your turn.'),done:c=>!tB().length&&c.ready}]}]},
  {id:'doubleMove',group:'upgrades',title:'Double March',sub:'Any two pieces move in one turn',
   stages:[{board:{cols:5,rows:5,upgrades:[],has:['doubleMove']},
     white:[{type:'king',r:4,c:0},{type:'pawn',r:3,c:1,first:false},{type:'knight',r:4,c:3}],black:[],   // two kinds: it is not only for pawns (the user)
     prompts:[
      {guide:()=>gWalk(tW('pawn')[0],at=>ROW(at)===2,'Any two of your pieces may move in one turn. Move the pawn.'),done:c=>c.ev('move').length>0&&c.ready},
      {guide:()=>{const k=tW('knight')[0];return pieces[k]&&!pieces[k].marched?gWalk(k,at=>ROW(at)===2,'Same turn: now the knight. Any kind of piece can go.')
         :gWalk(tW('pawn')[0],at=>ROW(at)<3,'Same turn: now the pawn. Any kind of piece can go.');},done:c=>c.ev('move').length>0&&c.ready},
     ]}]},
];
// The four pages of Advanced Tutorials, in the order they are best taken: Next goes from each page on to the following one
// (the user, 2027-01-01: "if I follow them, I cannot learn moves", "maybe moves after introducing bishop, rook, queen?")
const TUT_GROUPS=[
  {id:'pieces',name:'Pieces',icon:'♛',sub:'Bishop, queen and rook'},
  {id:'moves',name:'Moves',icon:'♟',sub:'Ambush, Fog, Gold and Elixir'},
  {id:'elixir',name:'Elixir Pieces',icon:'♜',sub:'Siege Tower, Guardian, Paladin, Mage'},
  {id:'upgrades',name:'Upgrades',icon:'⬆',sub:'All seven, for games outside the campaign'},
].map(g=>({...g,lessons:TUT_LESSONS.filter(l=>l.group===g.id)}));
