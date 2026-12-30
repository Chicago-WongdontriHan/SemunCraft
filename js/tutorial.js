// ── TUTORIAL ─────────────────────────────────────────────────────────────────
// Learn to Play: six Basic lessons (`core`) and five Advanced ones, each on a small board of its own. A lesson is written
// as data in the same shape as a campaign level (js/campaign.js) and played through the campaign's own
// loader (setupLevel) and win check (checkCampaignWin, which asks a lesson's `judge` first), so it runs on
// the game's real rules and nothing in the rules knows about the tutorial.
//
// A lesson is a list of stages. A guided stage is a board and a few prompts, each finished by something the
// player does (its `done`, read off the board every 200 ms); the last stage is the check, a small puzzle with
// a turn limit that can only be solved with the lesson's rule. Failing a check restarts it with one more hint.
//
// Black is played by tutBlackTurn below: a piece holds and fires (`hold`, the default), walks at your
// nearest piece (`hunt`) or at your King (`march`), one piece a turn; a `dummy` is a target that never fires.
// A `pace` pawn (PACER) only walks to and fro at the back, slowly, so that the enemy's turn can be seen passing.
// A stage with an `intro` says it in a box before anything can be played (tutShowIntro).

const TUTORIAL_DONE_STORE='semuncraft-tutorial-done';      // the title screen stops putting the tutorial first
const TUTORIAL_PASSED_STORE='semuncraft-tutorial-passed';  // {lessonId: true} for every check passed

// ── helpers the lessons are written with ──
function tutAll(color,type){const o=[];pieces.forEach((p,i)=>{if(p&&p.color===color&&(!type||p.type===type))o.push(i);});return o;}
const tW=type=>tutAll('w',type), tB=type=>tutAll('b',type);
const tAt=(r,c)=>idx(r,c);
// a pawn of yours stands where it can hit square i: diagonally beside it (pawnRange in js/movement.js)
const tPawnAims=i=>pawnRange(i).some(j=>pieces[j]&&pieces[j].color==='w'&&pieces[j].type==='pawn');
// the check's own verdicts, alongside the campaign's (destroy_all, destroy_king, the turn limit)
const tNoLoss=msg=>()=>{if(campaignLost>0){campaignDefeat=msg;return 'lose';}return null;};
const DUMMY={dummy:true};
const PACER={dummy:true,ai:'pace'};
const tFoes=()=>tB().filter(i=>pieces[i].tutAi!=='pace');   // the enemies that count: a pacing pawn is no target
// a scarecrow board (board.scarecrows): the training ground's Scarecrow on every free square, belonging to
// neither side. It never falls and shows each hit it takes, so a few shots show where a piece can reach.
const tTaken=i=>{const p=pieces[i];return p&&p.type==='scarecrow'?(p.taken||0):0;};
// the Mage's lines (sangTrajectories in js/movement.js) burned end to end
// the farthest scarecrow straight ahead that a piece of yours can hit
const tFarthest=type=>{const s=tW(type)[0];if(s==null)return -1;
  const on=fireRange(s).filter(j=>pieces[j]&&pieces[j].type==='scarecrow'),line=on.filter(j=>COL(j)===COL(s));
  return (line.length?line:on).sort((a,b)=>cheb(b,s)-cheb(a,s))[0]??-1;};
const tLinesBurned=()=>{const s=tW('mage')[0];return s==null?0:sangTrajectories(s).filter(l=>l.every(j=>tTaken(j)>0)).length;};

// ── THE LESSONS ──────────────────────────────────────────────────────────────
// board: cols, rows, theme, obstacles [[r,c]], tiles [[r,c,tile]], fog, gold (a purse that grows 1/6 a turn;
// null = no Gold), elixir, scarecrows, upgrades (the ones that can be researched, true for all; without it
// the Upgrades panel is away), upgradePick (the one piece an Attack or Health may be picked for) and has (the ones already researched; ['health','bishop'] for a picked piece). A stage's `reach` names your piece whose range is marked. Pieces: {type, r, c} plus hp, mana, fortified, first:false (no 2-square first
// move), dummy, ai. A prompt: text, focus (the square to ring, or a CSS selector for a button), done(c) where c.ev(type) lists the events
// since the prompt began, c.turns counts the turns since then and c.ready says your turn has settled.
const TUT_LESSONS=[
  // ── CORE 1 ──
  {id:'fire',core:true,title:'One move, then everyone fires',sub:'Auto-fire, and why a piece that moves holds its shot',
   stages:[
    {title:'One move, then everyone fires',board:{cols:5,rows:5},
     white:[{type:'pawn',r:3,c:1},{type:'pawn',r:4,c:3}],
     black:[{type:'pawn',r:2,c:0,...DUMMY},{type:'pawn',r:2,c:3,...DUMMY}],
     prompts:[
      {text:'Your pieces <b>fire on their own</b>. At the end of your turn, every piece with an enemy in reach shoots it, for 1 damage. A <b>pawn</b> hits only the 4 squares <b>diagonally</b> beside it, and your pawn on <b>b2</b> already has a target there: press <b>Skip turn</b>.',
       focus:()=>tAt(3,1),done:c=>!pieces[tAt(2,0)]&&c.ready},
      {text:'Now walk the other pawn to a square <b>diagonally</b> below the second target: straight below it, it couldn\'t hit it. Watch closely: the piece that <b>moves</b> does not fire that turn.',
       focus:()=>tW('pawn').find(i=>i!==tAt(3,1))??tAt(4,3),
       done:c=>(!pieces[tAt(2,3)])||(c.ev('move').length>0&&tPawnAims(tAt(2,3))&&c.ready),
       onDone:()=>{const i=pawnRange(tAt(2,3)).find(j=>pieces[j]&&pieces[j].color==='w');if(i!==undefined&&pieces[tAt(2,3)])showFloatingMessage('Moved: no shot',i);}},
      {text:'It held its shot because it moved. Press <b>Skip turn</b>: this time it stands still, so it fires.',
       focus:()=>tAt(2,3),done:c=>!pieces[tAt(2,3)]&&c.ready},
     ],
     outro:'That is the whole loop: <b>one action a turn</b>, then every piece that didn\'t move fires. Dragging a piece onto an enemy <b>aims</b> it there (that is the turn\'s action, and it still fires); with a mouse, right-click a piece and then an enemy to aim it for free.'},
    {title:'Check: The Duel',board:{cols:5,rows:5},
     white:[{type:'pawn',r:4,c:2}],
     black:[{type:'pawn',r:0,c:2,ai:'hunt'}],
     check:{turnLimit:6,judge:tNoLoss('Your pawn stepped in and was shot first.'),
      text:'An enemy pawn is coming for yours. Destroy it <b>without losing your pawn</b>.',
      hint:'Pawns hit diagonally, and whoever steps into that reach can\'t fire that turn, so it is shot first. Press Skip turn and let it come to you.'}},
   ]},
  // ── CORE 2 ──
  {id:'king',core:true,title:'The King and Gold',sub:'Spawning pawns, Gold, and how a game is won',
   stages:[
    {title:'The King and Gold',board:{cols:5,rows:6,gold:3},
     white:[{type:'king',r:5,c:2}],black:[],
     prompts:[
      {text:'The <b>King</b> makes your army. Tap him, then a ghost pawn beside him. A pawn costs <b>1 Gold</b> (your Gold is in the panel), and spawning is the King\'s action for the turn.',
       focus:()=>tW('king')[0],done:c=>tW('pawn').length>=1&&c.ready},
      {text:'A pawn\'s <b>first</b> move may go 2 squares: straight ahead, or 2 along its row. Move your pawn 2 squares up.',
       focus:()=>tW('pawn')[0],done:c=>c.ev('move').some(e=>e.piece==='pawn'&&cheb(e.info.from,e.info.to)===2)&&c.ready},
      {text:'Gold grows by 1/6 every turn. Spawn a second pawn.',
       focus:()=>tW('king')[0],done:c=>tW('pawn').length>=2&&c.ready},
     ],
     outro:'You win by destroying the enemy <b>King</b>, and lose if yours falls.'},
    {title:'Check: Three shots',board:{cols:3,rows:7,gold:3},
     white:[{type:'king',r:6,c:1}],
     black:[{type:'king',r:0,c:1,hp:3,ai:'march'}],
     // (his shot at your King loses too: until 2026-12-28 the two Kings could simply trade shots, and skipping won)
     check:{turnLimit:8,judge:()=>{if(campaignKingHit){campaignDefeat='He shot your King first: one shot a turn is too slow.';return 'lose';}return tNoLoss('A pawn fell: he had a shot left.')();},
      text:'The enemy King marches on yours with <b>3 HP</b>. Destroy him <b>before he shoots</b> your King or a pawn: it takes three shots in the same turn. Your <b>King</b> shoots too, at any of the 8 squares beside him.',
      hint:'Spawn a pawn on each side of the row in front of your King, then move your King up between them. The enemy walks into all three: the pawns hit him diagonally, your King straight ahead.'}},
   ]},
  // ── CORE 3 ──
  {id:'merge',core:true,title:'Merging',sub:'Knight, Bishop and Queen; healing',
   stages:[
    {title:'The Knight',board:{cols:6,rows:6,obstacles:[[3,0],[3,1],[3,2],[3,3],[3,4],[3,5]]},
     white:[{type:'pawn',r:5,c:1},{type:'pawn',r:5,c:2}],black:[],
     prompts:[
      {text:'<b>Merging</b> makes stronger pieces. Drag one pawn onto the other: two pawns make a <b>Knight</b> (4 HP).',
       focus:()=>tW('pawn')[0],done:c=>tW('knight').length>=1&&c.ready},
      {text:'A Knight jumps in an <b>L</b> (2 squares one way, 1 to the side) right over anything in the way, and shoots the same L. Get it past the trees.',
       focus:()=>tW('knight')[0],done:c=>tW('knight').some(i=>ROW(i)<3)&&c.ready},
     ],
     outro:'A merge spends the turn, and the new piece holds its fire that turn. Next: what a Knight merges into.'},
    {title:'The Bishop',board:{cols:6,rows:6},
     white:[{type:'knight',r:4,c:2},{type:'pawn',r:5,c:4},{type:'knight',r:3,c:2,hp:2}],black:[],
     prompts:[
      {text:'<b>Pawn + Knight</b> make a <b>Bishop</b>. A Knight can merge with a piece one L away, and that merge <b>doesn\'t use your turn</b>. Drag the Knight onto the pawn.',
       focus:()=>tAt(4,2),done:c=>tW('bishop').length>=1&&c.ready},
      {text:'A Bishop moves diagonally up to 2 squares, and shoots up to <b>3</b>. It also <b>heals</b>: drag it onto the wounded Knight. A heal costs 1 mana (the blue dots) and gives back 2 HP; mana refills 1 every 3 turns.',
       focus:()=>tW('bishop')[0],done:c=>tW('knight').every(i=>pieces[i].hp===pieces[i].maxHp)&&c.ready},
     ],
     outro:'A Bishop holds at most 2 mana. Standing next to a friend it could also merge with, it asks which you meant.'},
    {title:'The Queen',board:{cols:5,rows:5,obstacles:[[2,2]]},
     white:[{type:'bishop',r:4,c:1,mana:1},{type:'knight',r:3,c:2,hp:3}],
     black:[{type:'pawn',r:1,c:2,...DUMMY}],
     prompts:[
      {text:'<b>Knight + Bishop</b> make the <b>Queen</b>. Drag the Bishop onto the Knight: it asks whether to heal or merge. Pick <b>Merge</b>.',
       focus:()=>tW('bishop')[0],done:c=>tW('queen').length>=1&&c.ready},
      {text:'The Queen moves and shoots up to 2 squares in any of the 8 directions, and her shots fly <b>over</b> trees. A merged piece holds its fire the turn it is made: press <b>Skip turn</b>.',
       focus:()=>tW('queen')[0],done:c=>!tB().length&&c.ready},
     ],
     outro:'Knights and Queens shoot over obstacles; Bishops and Rooks are stopped by them.'},
    {title:'Check: Three shapes',board:{cols:6,rows:6,obstacles:[[3,1],[3,2]]},
     white:[{type:'knight',r:5,c:1},{type:'queen',r:5,c:2},{type:'bishop',r:5,c:4}],
     black:[{type:'pawn',r:1,c:1,...DUMMY},{type:'pawn',r:2,c:2,...DUMMY},{type:'pawn',r:2,c:5,...DUMMY}],
     check:{turnLimit:5,winType:'destroy_all',
      text:'Clear the three targets in <b>5 turns</b>. None of your pieces reaches one yet: each needs a move.',
      hint:'Move one piece a turn; the others fire. Knight: an L over the trees. Bishop: a diagonal. Queen: 2 squares any way, over the trees.'}},
   ]},
  // ── CORE 4 ──
  {id:'rook',core:true,title:'Helmets and Rooks',sub:'Fortify, the Rook, and aiming a shot',
   stages:[
    {title:'Helmets and Rooks',board:{cols:6,rows:6,gold:2},
     white:[{type:'king',r:5,c:1},{type:'pawn',r:4,c:3,first:false},{type:'pawn',r:4,c:4,first:false}],black:[],
     prompts:[
      {text:'<b>Fortify</b>: tap a pawn and pick <b>Fortify (1 Gold)</b>. It gets a helmet and <b>3 HP</b>, and mends 1 HP five turns after its last hit. A helmeted pawn can\'t work mines or springs.',
       focus:()=>tAt(4,3),done:c=>tW('pawn').some(i=>pieces[i].fortified)&&c.ready},
      {text:'A <b>helmet + a plain pawn</b> make a <b>Rook</b>. It is the only way to get one: two plain pawns still make a Knight. Drag one onto the other.',
       focus:()=>tW('pawn').find(i=>pieces[i].fortified)??-1,done:c=>tW('rook').length>=1&&c.ready},
      {text:'A Rook moves up to 2 squares straight. Move it.',
       focus:()=>tW('rook')[0],done:c=>c.ev('move').some(e=>e.piece==='rook')&&c.ready},
     ],
     outro:'A Rook shoots 3 squares straight, and its shot flies <b>through</b> pieces in the way.'},
    {title:'Check: Behind the wall',board:{cols:6,rows:6},
     white:[{type:'rook',r:5,c:2}],
     black:[{type:'pawn',r:2,c:1},{type:'pawn',r:2,c:2},{type:'pawn',r:2,c:3},{type:'bishop',r:1,c:2}],
     check:{turnLimit:4,judge:()=>tB('bishop').length?null:'win',
      text:'Destroy the enemy <b>Bishop</b> behind its pawns within <b>4 turns</b>. Your Rook shoots through pieces, but it shoots the <b>weakest</b> enemy it can reach unless you aim it.',
      hint:'Move the Rook 1 square up (not 2: the pawns would shoot it), then drag it onto the Bishop to aim it. The aim stays until the target dies or leaves its reach.'}},
   ]},
  // ── CORE 5 ──
  {id:'fog',core:true,title:'Fog',sub:'Sight, spotters and Scry',
   stages:[
    {title:'Fog',board:{cols:7,rows:7,fog:true},
     white:[{type:'rook',r:5,c:3},{type:'pawn',r:5,c:2,first:false},{type:'bishop',r:6,c:5}],
     black:[{type:'pawn',r:2,c:3,...DUMMY},{type:'pawn',r:1,c:5,...DUMMY}],
     prompts:[
      {text:'<b>Fog</b>: you only see 2 squares around your pieces. Grey is never seen; a veil was seen before (the ground shows, enemies don\'t). An enemy hides 3 squares above your Rook: in its reach, but no one sees it, and nothing can shoot what no one sees. Walk the pawn one square up to look.',
       focus:()=>tW('pawn')[0],done:c=>!pieces[tAt(2,3)]&&c.ready},
      {text:'Seen, and shot: the pawn was the Rook\'s eyes. Now <b>Scry</b>: tap the Bishop, pick <b>Scry (2 mana)</b>, then tap a square in the top-right corner. The 3x3 around it lights up for this turn and the next, however far away.',
       focus:()=>tW('bishop')[0],done:c=>c.ev('scry').length>0&&c.ready},
     ],
     outro:'Every real game starts in fog, and the AI plays by the same sight: it can only shoot what it sees.'},
    {title:'Check: Find them',board:{cols:7,rows:7,fog:true,obstacles:[[2,3],[4,6]]},
     white:[{type:'rook',r:5,c:1},{type:'bishop',r:5,c:5},{type:'pawn',r:6,c:3,first:false}],
     black:[{type:'pawn',r:1,c:1},{type:'pawn',r:1,c:5}],
     check:{turnLimit:8,winType:'destroy_all',
      text:'Two enemy pawns hide in the fog. Destroy both within <b>8 turns</b>.',
      hint:'A piece sees 2 squares. Bring one within 2 of an enemy, or Scry where it might be, and keep a shooter in reach. A piece that has just moved doesn\'t fire that turn.'}},
   ]},
  // ── CORE 6 ──
  {id:'economy',core:true,title:'Mines and Springs',sub:'Gold income, Elixir, and the Siege Tower',
   stages:[
    {title:'Mines and Springs',board:{cols:7,rows:7,gold:2,tiles:[[4,2,'mine'],[4,4,'spring']]},
     white:[{type:'king',r:6,c:1},{type:'pawn',r:5,c:2,first:false},{type:'pawn',r:5,c:4,first:false}],black:[],
     prompts:[
      {text:'A <b>gold mine</b> (the gold ring) pays for being held. Move a pawn onto it: every turn it ends there, your Gold grows by another 1/6. Watch the Gold line.',
       focus:()=>tAt(4,2),done:c=>minesHeld('w')>=1&&mineTurns.w>=1&&c.ready},
      {text:'An <b>Elixir spring</b> (the green ring) pays <b>+0.5 Elixir</b> a turn to a plain pawn standing on it. Move the other pawn onto it and stay until you have <b>1 Elixir</b>.',
       focus:()=>tAt(4,4),done:c=>elixir.w>=1&&c.ready},
     ],
     outro:'A spring holds 3 Elixir (the X/3 badge) and drips 1 back every 5 turns it is left alone. Only <b>plain pawns</b> work mines and springs. Elixir buys the top tier: <b>Siege Tower 1, Guardian 1, Mage 2, Paladin 3</b>.'},
    {title:'Check: Buy a Siege',board:{cols:7,rows:7,elixir:0.5,tiles:[[3,5,'spring']],obstacles:[[5,1],[5,2],[5,3],[5,4]]},
     white:[{type:'rook',r:6,c:2},{type:'rook',r:6,c:3},{type:'pawn',r:4,c:4,first:false}],
     black:[{type:'pawn',r:2,c:2,...DUMMY},{type:'pawn',r:2,c:3,...DUMMY},{type:'pawn',r:1,c:3,...DUMMY}],
     check:{turnLimit:6,judge:tNoLoss('The shell\'s splash hit your own pawn.'),
      text:'The trees block your Rooks. You have half an Elixir: one turn on the spring makes it 1. Then merge the Rooks into a <b>Siege Tower</b> (1 Elixir), and shell the three targets within <b>6 turns</b>, losing nothing. A Siege shoots 2 to 4 squares straight, over everything: 2 damage, and <b>1 on all 8 squares around</b>, yours too.',
      hint:'Walk the pawn onto the spring: it pays 0.5 at the end of that turn. Next turn drag one Rook onto the other; the tower holds its fire the turn it is built, then shells. Keep the pawn away from the targets.'}},
   ],
   end:'You know enough to play. The <b>Advanced</b> lessons go on from here: delayed orders, Strip, the top-tier pieces and the <b>upgrades</b>. Or start the <b>Campaign</b> now; they stay in 📖 Tutorial.'},

  // ── ADVANCED 1 ──
  {id:'orders',title:'Delayed orders',sub:'Orders, one a turn, holding fire',
   stages:[
    {title:'Delayed orders',board:{cols:6,rows:6},
     white:[{type:'pawn',r:4,c:1},{type:'pawn',r:4,c:4}],
     black:[{type:'pawn',r:1,c:0,...DUMMY},{type:'pawn',r:1,c:5,...DUMMY},{type:'pawn',r:0,c:2,...PACER}],
     prompts:[
      {text:'An <b>order</b> is a move written down for later. Tap a pawn, press <b>Delay</b> (above its head, or in the panel) so it reads <b>1</b>, then drag the pawn 2 squares up. It doesn\'t move yet: the <b>enemy plays first</b>. Watch his pawn at the back take a step, and only then does yours land.',
       focus:()=>tAt(4,1),done:c=>c.ev('order').length>=1&&c.ready},
      {text:'The enemy moved, then your pawn <b>landed and fired at once</b>, before your turn began. That was the delay of 1 turn. A pawn that has just landed can\'t move again that turn, but your other pieces can. Order the other pawn 2 squares up too (Delay 1) and watch it do the same.',
       focus:()=>tAt(4,4),done:c=>!tFoes().length&&c.ready},
     ],
     outro:'Order, enemy\'s turn, then it lands and fires before you do anything. It can\'t move again that turn, but it can be given its next order. While it waits to go, a pawn holds its fire. Only pawns, helmeted or not, can be delayed, and by 1 turn at most. While Delay is on, the pawn can\'t merge. An order onto an enemy diagonally beside the pawn strikes it; onto a friend, or an enemy straight ahead, it lapses.'},
    {title:'Check: The Duel, reversed',board:{cols:5,rows:5},
     white:[{type:'pawn',r:4,c:2}],
     black:[{type:'pawn',r:1,c:1},{type:'pawn',r:0,c:3,...PACER}],
     check:{turnLimit:5,judge:()=>tNoLoss('It walked in, couldn\'t fire, and the guard shot first.')()||(tFoes().length?null:'win'),
      text:'The enemy pawn <b>in front</b> guards its square and won\'t come to you; the one at the back only paces, and is harmless. Destroy the guard <b>without losing your pawn</b>, within <b>5 turns</b>.',
      hint:'A pawn that walks into reach can\'t fire that turn. Order it 2 squares up instead (Delay 1), diagonally beside the guard: it lands at the start of your turn and fires at once, before the guard gets a shot.'}},
   ]},
  // ── ADVANCED 2 ──
  {id:'strip',title:'Stripping helmets',sub:'The Bishop\'s answer to a helmet march',
   stages:[
    {title:'Strip',board:{cols:6,rows:6},
     white:[{type:'bishop',r:4,c:2}],
     black:[{type:'pawn',r:2,c:2,fortified:true,...DUMMY}],
     prompts:[
      {text:'A helmet makes a pawn 3 HP, but a <b>Bishop</b> takes it off <b>by himself</b>. At the end of your turn he strips one enemy helmet within 2 squares, for 1 mana. Press <b>Skip turn</b> and watch.',
       focus:()=>tB('pawn')[0]??-1,done:c=>c.ev('strip').length>0&&c.ready},
      {text:'Stripped for good: a 1-HP pawn again, with a cracked helmet. It can never wear one again, or become a Rook. Now finish it: drag the Bishop one square up and to the side, diagonal to the pawn, then press <b>Skip turn</b>.',
       focus:()=>tW('bishop')[0]??-1,done:c=>!tB().length&&c.ready},
     ],
     outro:'A strip costs mana but <b>no turn</b>: the Bishop can still move, and shoot. With 1 mana every 3 turns, keep some for it: a Scry takes both.'},
    {title:'Check: The helmet march',board:{cols:7,rows:7},
     // the Bishop starts out of reach of their road, so he has to be walked over: until 2026-12-28 skipping won
     white:[{type:'king',r:6,c:5},{type:'bishop',r:6,c:0},{type:'pawn',r:5,c:4,first:false},{type:'pawn',r:5,c:6,first:false}],
     black:[{type:'pawn',r:1,c:4,fortified:true,ai:'march'},{type:'pawn',r:1,c:5,fortified:true,ai:'march'},{type:'pawn',r:1,c:6,fortified:true,ai:'march'}],
     check:{turnLimit:16,winType:'destroy_all',judge:()=>{if(campaignKingHit){campaignDefeat='A helmet reached your King.';return 'lose';}return null;},
      text:'Three helmets march on your King. Your Bishop strips one a turn, but he is <b>too far away</b>. Bring him over and shoot all three <b>before one hits your King</b>.',
      hint:'Walk the Bishop to your King first: he moves up to 2 squares diagonally. A helmet comes off as it gets within 2 squares of the Bishop; your pieces shoot the bare pawn right after. Mana refills 1 every 3 turns.'}},
   ]},
  // ── ADVANCED 3 ──
  {id:'tower',title:'Siege and Guardian',sub:'The Rook family\'s Elixir pieces',
   stages:[
    {title:'The Siege Tower',board:{cols:7,rows:7,elixir:1},
     white:[{type:'rook',r:6,c:2},{type:'rook',r:6,c:3}],
     black:[{type:'pawn',r:3,c:2,...DUMMY},{type:'pawn',r:3,c:3,...DUMMY},{type:'pawn',r:0,c:5,...PACER}],
     prompts:[
      {text:'<b>Rook + Rook</b> make a <b>Siege Tower</b> for 1 Elixir (you have it). Drag one Rook onto the other.',
       focus:()=>tW('rook')[0],done:c=>tW('siege').length>=1&&c.ready},
      {text:'It shoots 2 to 4 squares straight, never the square beside it, lobbed over everything: <b>2 damage</b> where it lands and <b>1 on all 8 squares around</b>, yours included. A new piece holds its fire the turn it is made: press <b>Skip turn</b>.',
       focus:()=>tW('siege')[0],done:c=>!tFoes().length&&c.ready},
      {text:'It moves one square at a time, and only by order, a turn ahead: tap it, then a square beside it. It doesn\'t roll yet: the <b>enemy plays first</b>. Watch his pawn at the back take a step, and only then does your tower roll.',
       focus:()=>tW('siege')[0],done:c=>c.ev('order').length>0&&c.ready},
      {text:'The enemy moved, then your tower <b>rolled</b>. With an enemy in reach it would fire when you end this turn; on the turn you give the order it holds its fire. To get your Rooks back, <b>unsiege</b> it: right-click it, or tap it twice. Each Rook keeps the tower\'s HP.',
       focus:()=>tW('siege')[0]??-1,done:c=>!tW('siege').length&&c.ready},
     ],
     outro:'The Rook family\'s other Elixir piece is the <b>Guardian</b>.'},
    {title:'The Guardian\'s reach',board:{cols:7,rows:7,elixir:1,scarecrows:4},reach:'guardian',
     white:[{type:'rook',r:5,c:3},{type:'knight',r:6,c:2}],
     prompts:[
      {text:'<b>Rook + Knight</b> make a <b>Guardian</b> for 1 Elixir (you have it). Drag the Knight onto the Rook.',
       focus:()=>tW('knight')[0]??-1,done:c=>tW('guardian').length>=1&&c.ready},
      {text:'The <b>marked squares</b> are all it can hit: <b>3 squares straight</b> each way, like a Rook, and the 8 jumps of a Knight. A scarecrow never falls, and shows every hit it takes. Aim as far as it goes: drag the Guardian onto the <b>ringed</b> scarecrow.',
       focus:()=>tFarthest('guardian'),done:c=>{const f=tFarthest('guardian');return tTaken(f)>0&&[...c.ev('attack'),...c.ev('lock')].some(e=>e.info.to===f)&&c.ready;}},   // dragged, or aimed by right-click
     ],
     outro:'It shot 3 squares away, and through <b>every scarecrow on the line</b>: line enemies up and one straight shot hits them all. A Knight\'s-jump shot hits only the one. It also sees 3 squares, not 2.'},
    {title:'Check: Guardian',board:{cols:7,rows:7,elixir:1},
     white:[{type:'rook',r:5,c:2},{type:'knight',r:6,c:1}],
     black:[{type:'pawn',r:2,c:2,...DUMMY},{type:'pawn',r:3,c:2,...DUMMY},{type:'pawn',r:4,c:2,...DUMMY}],
     check:{turnLimit:2,winType:'destroy_all',
      text:'Make a <b>Guardian</b> (Rook + Knight, 1 Elixir) and destroy the three targets within <b>2 turns</b>: the Rook alone kills one a turn.',
      hint:'Drag the Knight onto the Rook, so the Guardian stands in line with the targets, then press Skip turn.'}},
   ]},
  // ── ADVANCED 4 ──
  {id:'lance',title:'Paladin and Mage',sub:'The lance, fire lines and the Meteor',
   stages:[
    {title:'The Paladin',board:{cols:7,rows:7,elixir:3},
     white:[{type:'knight',r:5,c:3},{type:'knight',r:6,c:3}],
     black:[{type:'queen',r:3,c:4}],
     prompts:[
      {text:'<b>Knight + Knight</b> make a <b>Paladin</b> for 3 Elixir (you have it). Drag the back Knight onto the front one.',
       focus:()=>tAt(6,3),done:c=>tW('paladin').length>=1&&c.ready},
      {text:'Its lance <b>always kills</b> what it hits, then it leaps onto that square. But a Paladin <b>never fires on its own</b>. The Queen is in its reach: press <b>Skip turn</b> and watch it hold.',
       focus:()=>tW('paladin')[0]??-1,done:c=>c.turns>=1&&c.ready},
      {text:'Now aim it: drag the Paladin onto the Queen (with a mouse, right-click it and then the Queen to aim for free).',
       focus:()=>tW('paladin')[0]??-1,done:c=>!tB('queen').length&&c.ready},
     ],
     outro:'Any piece it reaches dies, whatever its HP. Look where it will land before you aim: the leap can carry it into danger.'},
    {title:'The Mage',board:{cols:7,rows:7,elixir:2},
     white:[{type:'bishop',r:5,c:2,mana:1},{type:'rook',r:5,c:3}],
     black:[{type:'pawn',r:3,c:2,...DUMMY},{type:'pawn',r:2,c:1,...DUMMY}],
     prompts:[
      {text:'<b>Bishop + Rook</b> make a <b>Mage</b> for 2 Elixir. Drag the Bishop onto the Rook and pick <b>Merge → Mage</b>.',
       focus:()=>tW('bishop')[0]??-1,done:c=>tW('mage').length>=1&&c.ready},
      {text:'A Mage shoots along 8 fire lines, one square straight and then two on the diagonal, and a hit burns <b>the whole line</b>. It also sees along its lines, through fog. Press <b>Skip turn</b>.',
       focus:()=>tW('mage')[0]??-1,done:c=>!tB().length&&c.ready},
     ],
     outro:'Next, a board of scarecrows shows exactly where its lines reach.'},
    {title:'The Mage\'s reach',board:{cols:7,rows:7,scarecrows:true},reach:'mage',
     white:[{type:'mage',r:3,c:3}],
     prompts:[
      {text:'The <b>marked squares</b> are the Mage\'s 8 fire lines: one square straight, then two on the diagonal. Nothing else is in reach: not the square diagonally beside it, not two squares straight ahead. Press <b>Skip turn</b>.',
       focus:()=>tW('mage')[0]??-1,done:c=>c.turns>=1&&c.ready},
      {text:'It hit one scarecrow and burned <b>all three</b> squares of its line. Aim down another: drag the Mage onto the ringed scarecrow at the end of a line.',
       focus:()=>tAt(6,5),done:c=>tLinesBurned()>=2&&c.ready},
     ],
     outro:'A Mage has mana as a Bishop does, up to 2, refilling 1 every 3 turns. It spends it on the <b>Meteor</b>.'},
    {title:'Check: Meteor',board:{cols:7,rows:7},
     white:[{type:'mage',r:5,c:3,mana:2},{type:'pawn',r:3,c:2,first:false}],
     black:[{type:'knight',r:2,c:2,hp:2,...DUMMY},{type:'knight',r:2,c:3,hp:2,...DUMMY},{type:'knight',r:3,c:3,hp:2,...DUMMY}],
     check:{turnLimit:4,judge:tNoLoss('The meteor fell on your own pawn.'),
      text:'For 2 mana a Mage drops a <b>Meteor</b> on a 2x2 within 3 squares. It lands 2 of your turns later, for 2 damage to <b>everyone</b> on it. Destroy the three targets with one, and keep your pawn alive (<b>4 turns</b>).',
      hint:'Tap the Mage, press Meteor above its head, and tap the corner where the four squares meet. Then walk your pawn out before it lands.'}},
   ]},
  // ── ADVANCED 5 ──
  {id:'upgrades',title:'Upgrades',sub:'Attack +1, Health +1, Masonry, Deep Mine, Long Stride and Far Sight',
   stages:[
    {title:'Attack +1',board:{cols:7,rows:7,gold:3,upgrades:['attack'],upgradePick:'knight'},
     white:[{type:'king',r:6,c:1},{type:'knight',r:6,c:4}],
     black:[{type:'pawn',r:2,c:4,fortified:true,...DUMMY}],
     prompts:[
      {text:'An <b>upgrade</b> makes your whole side better for the rest of the game. The six of them are in the <b>Upgrades</b> panel. Tap the ringed one, <b>Attack +1</b>. It is for <b>one kind of piece</b>, and you pick which: tap <b>Knight</b>, then <b>Research</b>.',
       focus:()=>'.up-btn[data-up="attack"]',done:c=>(!!research.w||hasUpgrade('w','attack'))&&c.ready},
      {text:'That cost <b>3 Gold</b> and your <b>whole turn</b>. The number on the picture is the turns left. In a game you play on while it runs, but you can only research one at a time. Here, press <b>Skip turn</b> until it shows a <b>tick</b>.',
       focus:()=>'.up-btn[data-up="attack"]',done:c=>hasUpgrade('w','attack')&&c.ready},
      {text:'It is ready: every Knight of yours, now and later, deals <b>2 damage</b>. The 3 HP of this helmet last two shots, not three. Move the Knight to the ringed square, then press <b>Skip turn</b> until the pawn falls.',
       focus:()=>kJumps(tAt(2,4)).some(j=>pieces[j]&&pieces[j].type==='knight')?(tB()[0]??-1):tAt(4,3),done:c=>!tB().length&&c.ready},
     ],
     outro:'The pick is <b>for good</b>, and a kind of piece gets +1 only <b>once a game</b>. When it is ready you can research Attack one last time, for <b>4 Gold</b>, for a <b>second kind</b> of piece.<br><br>Your opponent is told what you pick. Only a side with its <b>King</b> can research.'},
    {title:'Masonry',board:{cols:7,rows:7,gold:4,upgrades:[],has:['masonry']},
     white:[{type:'king',r:5,c:3}],black:[],
     prompts:[
      {text:'With <b>Masonry</b> (2 Gold, 5 turns) your King can recruit a finished piece. Tap the <b>King</b> and press <b>Spawn</b>: it now asks what to make. Pick <b>Knight</b> (3 Gold) or <b>Rook</b> (4 Gold), then tap a free square beside him.',
       focus:()=>tW('king')[0]??-1,done:c=>tW('knight').length+tW('rook').length>0&&c.ready},
     ],
     outro:'A recruit costs <b>1 Gold more</b> than building the piece from pawns, but takes <b>one turn</b> instead of several. It holds its fire the turn it arrives.'},
    {title:'Deep Mine',board:{cols:6,rows:6,gold:1,upgrades:[],has:['deepMine'],tiles:[[3,2,'mine']]},
     white:[{type:'king',r:5,c:0},{type:'pawn',r:4,c:2,first:false}],black:[],
     prompts:[
      {text:'A pawn on a <b>gold mine</b> earns you another 1/6 Gold a turn. With <b>Deep Mine</b> (2 Gold, 4 turns), every mine you hold pays <b>double</b>. It is already researched here: move the pawn onto the mine.',
       focus:()=>tAt(3,2),done:c=>minesHeld('w')>=1&&mineTurns.w>=2&&c.ready},
      {text:'The badge says <b>+0.33</b>, not +0.16, and your Gold line now grows by <b>0.50</b> a turn. Press <b>Skip turn</b> until you have <b>2 Gold</b>.',
       focus:()=>tAt(3,2),done:c=>spawnRemaining()>=2&&c.ready},
     ],
     outro:'Deep Mine pays nothing without a pawn on a mine, so hold your mines and <b>raid the enemy\'s</b>. It is worth most early in a game.'},
    {title:'Long Stride',board:{cols:7,rows:7,upgrades:[],has:['longStride']},
     white:[{type:'king',r:6,c:6},{type:'rook',r:6,c:1},{type:'pawn',r:2,c:2,first:false}],black:[],
     prompts:[
      {text:'A Rook, a Bishop or a Queen moves 2 squares. With <b>Long Stride</b> (2 Gold, 4 turns) they move <b>any distance</b>, as in chess, but only as far as your side can <b>see</b> (with Map Cheat on, that is the whole line). It is already researched here: your pawn lights the way, so send the Rook up to the ringed square in one move.',
       focus:()=>tAt(1,1),done:c=>tW('rook').some(i=>ROW(i)<=2)&&c.ready},
     ],
     outro:'They still stop at the first piece or obstacle in the way, and a piece that moves still <b>holds its fire</b> that turn. Their attacks reach no farther than before. Keep pawns ahead to open the lines.'},
    {title:'Far Sight',board:{cols:7,rows:7,fog:true,upgrades:[],has:['farSight']},
     white:[{type:'king',r:6,c:0},{type:'rook',r:5,c:3}],black:[{type:'pawn',r:2,c:3,...DUMMY}],
     prompts:[
      {text:'A Rook shoots 3 squares but sees only 2, so it often needs a friend to look for it. With <b>Far Sight</b> (2 Gold, 4 turns) <b>every piece</b> of yours sees 1 square farther. It is already researched here, and your Rook sees the pawn 3 squares above it. Press <b>Skip turn</b>.',
       focus:()=>tAt(2,3),done:c=>!tB().length&&c.ready},
     ],
     outro:'What a piece can hit stays the same. It helps Rooks and Siege Towers most, since they shoot farther than they see, and it shows you what is coming a turn earlier.'},
    {title:'Double March',board:{cols:7,rows:7,upgrades:[],has:['doubleMove']},
     white:[{type:'king',r:6,c:0},{type:'pawn',r:5,c:2,first:false},{type:'pawn',r:5,c:4,first:false}],black:[],
     prompts:[
      {text:'With <b>Double March</b> (4 Gold, 5 turns) you may move <b>two pieces</b> in one turn. It is already researched here. Move one pawn up: the turn does not end. Then move the <b>other</b> pawn up too.',
       focus:()=>tW('pawn').find(i=>!pieces[i].marched)??-1,done:c=>tW('pawn').filter(i=>ROW(i)<=4).length>1&&c.ready},
     ],
     outro:'One move is enough if you like: press <b>End turn</b> after it. Neither piece <b>fires</b> that turn, and only plain moves count: a merge, a spawn or an order still takes the whole turn.'},
    {title:'Health +1',board:{cols:6,rows:6,upgrades:[],has:[['health','bishop']]},
     white:[{type:'king',r:5,c:0},{type:'bishop',r:3,c:1},{type:'knight',r:4,c:3},{type:'pawn',r:4,c:4}],black:[],
     prompts:[
      {text:'<b>Health +1</b> (2 Gold, 4 turns) also asks for one kind of piece. Here it was the <b>Bishop</b>: the one you have shows <b>4</b> bars, not 3. New ones get it too. Make one: drag the Knight onto the pawn.',
       focus:()=>tW('knight')[0]??-1,done:c=>tW('bishop').length>=2&&c.ready},
     ],
     outro:'Like Attack, Health can be researched <b>twice a game</b>: a second time for <b>3 Gold</b>, for another kind of piece, never the same one again. Pawns and the King can\'t be picked. Now pick the right upgrade yourself.'},
    {title:'Check: The right upgrade',board:{cols:7,rows:7,gold:3,upgrades:true,obstacles:[[5,0],[5,1],[6,1],[5,5]]},
     white:[{type:'king',r:6,c:0},{type:'knight',r:4,c:3},{type:'bishop',r:6,c:6}],
     black:[{type:'rook',r:2,c:2,...DUMMY},{type:'rook',r:2,c:4,...DUMMY}],
     check:{turnLimit:7,winType:'destroy_all',
      text:'Destroy both Rooks (4 HP each) within <b>7 turns</b>. Your Knight reaches them both, but at 1 damage a turn that takes 8. You have 3 Gold: pick the right upgrade, for the right piece.',
      hint:'Only the Knight does any shooting: the Bishop is walled in. Research Attack +1 for Knights on your first turn, then press Skip turn: the Knight fires every turn, even while the research runs.'}},
   ]},
];
const TUT_CORE=TUT_LESSONS.filter(l=>l.core), TUT_ADVANCED=TUT_LESSONS.filter(l=>!l.core);

// ── RUNNING A LESSON ─────────────────────────────────────────────────────────
let tutLesson=null;     // the lesson being played
let tutStage=0;         // which of its stages
let tutPrompt=0;        // which prompt of a guided stage
let tutState='play';    // 'play', 'done' (a guided stage finished), 'won' or 'lost' (a check decided)
let tutFails=0;         // checks failed in a row: the second try shows the hint
let tutEvents=[];       // what the player did this stage: {type, info, piece, turn, n}
let tutPromptFrom=0;    // the event count and turn the current prompt began at
let tutPromptTurn=0;
let tutTurnSeen=0;      // the White turn whose start has been fully played out (tutWhiteTurn)
let tutLastAct=0;       // when the player last did something (a merge ends its turn 0.7 s later)
let tutTimer=null;

function tutPassed(){try{return JSON.parse(localStorage.getItem(TUTORIAL_PASSED_STORE)||'{}')||{};}catch(e){return {};}}
function tutMarkPassed(id){const p=tutPassed();p[id]=true;try{localStorage.setItem(TUTORIAL_PASSED_STORE,JSON.stringify(p));}catch(e){}
  if(typeof progressEarned==='function')progressEarned();   // onto the account, when signed in (js/utils/progress.js)
}
function tutStageDef(){return tutLesson?tutLesson.stages[tutStage]:null;}
// your turn has settled: nothing is moving, the enemy has played, and your last action has finished
function tutReady(){return !over&&!thinking&&whiteTurnCount===tutTurnSeen&&Date.now()-tutLastAct>900;}

function tutStartLesson(id){
  const l=TUT_LESSONS.find(x=>x.id===id);if(!l)return;
  tutHideList();
  hideGameOver();
  if(trainingMode&&typeof leaveTraining==='function')leaveTraining();
  if(typeof stopAiVsAi==='function'&&gameMode==='aivsai')stopAiVsAi();
  document.getElementById('intro').classList.add('hidden');
  document.getElementById('tutorial-overlay').classList.add('show');
  tutLesson=l;tutStage=0;tutFails=0;
  tutLoadStage();
  if(!tutTimer)tutTimer=setInterval(tutPoll,200);
}

// lays the current stage's board out through the campaign's loader, then gives the pieces what a level
// can't say (wounds, helmets, mana, the scripted enemy) and resets the turn's own state
function tutLoadStage(again){
  const st=tutStageDef();if(!st)return;
  tutHideCleared();
  const b=st.board||{},ck=st.check||null;
  const lv={name:tutLesson.title,desc:st.title,cols:b.cols||5,rows:b.rows||5,theme:b.theme||'forest',
    obstacles:b.obstacles||[],tiles:b.tiles||[],white:st.white||[],black:st.black||[],
    allowSpawn:b.gold!=null,gold:b.gold!=null?b.gold:null,elixir:b.elixir||0,upgrades:b.upgrades,upgradePick:b.upgradePick,mapCheatDefault:!b.fog,
    winType:ck?(ck.winType||'destroy_all'):'guided',judge:ck?()=>tutJudge(ck):null};
  campaignLevel=lv;campaignLevelId=-1;
  over=true;thinking=false;
  closeKingChooser();closePieceChooser();closeUpgradeCard();
  const bc=document.getElementById('bishop-choice');if(bc)bc.remove();
  scryMode=false;meteorMode=false;blinkMode=false;targetMode=false;targetSrc=-1;scrySrc=-1;meteorSrc=-1;
  setupLevel(lv);
  gameMode='tutorial';difficulty='tutorial';
  (b.has||[]).forEach(h=>{
    const[id,piece]=[].concat(h);
    upgrades.w[id]=piece||true;
    if(id==='health')pieces.forEach(p=>{if(p&&p.color==='w'&&p.type===piece){p.maxHp++;p.hp++;}});   // as tickResearch does
  });
  orderTurns=0;movedGroup=[];blackActed=new Set();blackLastFrom=-1;blackLastTo=-1;
  [['w',lv.white],['b',lv.black]].forEach(([color,list])=>list.forEach(pd=>{
    const p=pieces[idx(pd.r,pd.c)];if(!p)return;
    if(pd.fortified){p.fortified=true;p.hp=p.maxHp=FORTIFIED_HP;}
    if(pd.hp!=null)p.hp=pd.hp;
    if(pd.mana!=null)p.mana=pd.mana;
    if(pd.first===false)p.firstMove=false;
    if(pd.dummy)p.dummy=true;
    if(pd.ai)p.tutAi=pd.ai;
  }));
  if(b.scarecrows)for(let i=0;i<(b.scarecrows===true?ROWS:b.scarecrows)*COLS;i++)   // true: the whole board; a number: that many rows from the top
    if(!pieces[i]&&!isTileBlocked(i))pieces[i]={type:'scarecrow',color:NEUTRAL,hp:STATS.scarecrow.hp,maxHp:STATS.scarecrow.maxHp};
  tutState='play';tutPrompt=0;tutEvents=[];tutPromptFrom=0;tutPromptTurn=whiteTurnCount;
  tutTurnSeen=whiteTurnCount;tutLastAct=0;
  resetView();syncUI();render();resizeBoard();render();
  setStatus(ck?'Check — '+st.title.replace(/^Check: /,''):"White's turn");
  tutRenderCard();
  if(st.intro&&!again)tutShowIntro(st);
}

// a check's own verdict, then its turn limit. The limit is kept off the level (its turnLimit) and read once
// White's volley is over, as Black's turn begins (runBlack in js/game.js sets `thinking` just before it
// asks). It was written so while the campaign's win check still called a level lost at the first kill of
// its last turn; since 2026-12-06 a kill asks checkCampaignWin(true), which leaves the deadline alone.
function tutJudge(ck){
  if(ck.judge){const r=ck.judge();if(r)return r;}
  if(ck.turnLimit&&whiteTurnCount>=ck.turnLimit&&thinking&&!turnPlaying){campaignDefeat='Out of turns';return 'lose';}
  return null;
}

// the card: what to do now, and the buttons for what comes next
function tutRenderCard(){
  const st=tutStageDef();if(!st)return;
  const core=!!tutLesson.core,list=core?TUT_CORE:TUT_ADVANCED,n=list.indexOf(tutLesson)+1;
  const parts=tutLesson.stages.length;
  document.getElementById('tut-step').textContent=(core?'Basic ':'Advanced ')+n+' / '+list.length+(parts>1?' · '+(tutStage+1)+' of '+parts:'');
  document.getElementById('tut-title').textContent=st.title;
  const desc=document.getElementById('tut-desc'),hint=document.getElementById('tut-hint'),next=document.getElementById('tut-next');
  const lit=on=>next.classList.toggle('tut-primary',on);   // gold once there's somewhere to go
  if(st.check){
    if(tutState==='won'){
      const last=tutStage===parts-1;
      desc.innerHTML='<b>Passed.</b> '+(last&&tutLesson.end?tutLesson.end:'');
      hint.textContent='';
      next.textContent=tutNextLabel();lit(true);
    }else if(tutState==='lost'){
      desc.innerHTML='<b>Not this time:</b> '+(campaignDefeat||'the check was lost')+'<br>'+st.check.text;
      hint.innerHTML='Hint: '+st.check.hint;
      next.textContent='↺ Try again';lit(true);
    }else{
      desc.innerHTML=st.check.text;
      hint.innerHTML=tutFails>0?'Hint: '+st.check.hint:tutTurnLine();
      next.textContent='Skip step ›';lit(false);
    }
  }else if(tutState==='lost'){
    desc.innerHTML='<b>That went wrong:</b> '+(campaignDefeat||'your pieces are gone')+'. Try the step again.';
    hint.textContent='';next.textContent='↺ Try again';lit(true);
  }else if(tutState==='done'){
    desc.innerHTML=st.outro||'Done.';
    hint.textContent='';next.textContent='Next ›';lit(true);
  }else{
    const pr=st.prompts[tutPrompt];
    desc.innerHTML=pr?pr.text:'';
    hint.textContent='Step '+(tutPrompt+1)+' of '+st.prompts.length;
    next.textContent='Skip step ›';lit(false);
  }
  document.getElementById('tut-campaign').style.display=tutBasicDone()?'':'none';
  requestAnimationFrame(()=>tutPositionCard());
}
function tutTurnLine(){
  const ck=tutStageDef().check;
  return ck.turnLimit?'Turn '+Math.min(whiteTurnCount+1,ck.turnLimit)+' of '+ck.turnLimit:'';
}
function tutNextLabel(){
  const list=tutLesson.core?TUT_CORE:TUT_ADVANCED,i=list.indexOf(tutLesson);
  if(tutStage<tutLesson.stages.length-1)return 'Next ›';
  if(tutLesson.core)return i<list.length-1?'Next lesson ›':'Advanced lessons ›';
  return i<list.length-1?'Next lesson ›':'☰ Lessons';
}

// the gold button: Next, Try again, Next lesson, or (while a stage is still being played) Skip step
function tutPrimary(){tutWhenIdle(()=>{
  if(!tutLesson)return;
  if(tutState==='lost'){tutLoadStage();return;}
  const last=tutStage===tutLesson.stages.length-1;
  if(!last){tutStage++;tutFails=0;tutLoadStage();return;}
  const list=tutLesson.core?TUT_CORE:TUT_ADVANCED,i=list.indexOf(tutLesson);
  if(i<list.length-1){tutStartLesson(list[i+1].id);return;}
  // the Basic lessons are done: on to the Advanced ones, or the campaign by the button beside (tutToCampaign)
  if(tutLesson.core){tutStartLesson(TUT_ADVANCED[0].id);return;}
  tutShowList();
});}
// the last Basic lesson has been passed: the campaign is offered beside the Advanced lessons
function tutBasicDone(){return !!tutLesson&&!!tutLesson.core&&tutState==='won'&&tutLesson===TUT_CORE[TUT_CORE.length-1]&&tutStage===tutLesson.stages.length-1;}
function tutToCampaign(){tutWhenIdle(()=>{
  goIntro();
  openCampaign();
});}
function tutRedo(){tutWhenIdle(()=>{if(tutLesson)tutLoadStage(true);});}

// While a turn is still being played out (the volley, Black's move, a merge's delayed end of turn), its
// timers are still to run, so the board isn't swapped from under them: a button pressed then does its job
// as soon as the turn has finished, and a second press meanwhile is dropped.
let tutQueued=null;
function tutBusy(){
  if(!tutLesson)return false;
  if(over)return Date.now()-tutLastAct<900&&tutState==='play';
  return thinking||whiteTurnCount!==tutTurnSeen||Date.now()-tutLastAct<900;
}
function tutWhenIdle(fn){
  if(tutQueued)return;
  if(!tutBusy()){fn();return;}
  tutQueued=setInterval(()=>{if(tutBusy())return;clearInterval(tutQueued);tutQueued=null;fn();},150);
}

// every 200 ms: a prompt finished, the turn line, the ring around the square that matters
function tutPoll(){
  if(!tutLesson||!isTutorialActive())return;
  const st=tutStageDef();if(!st)return;
  if(tutState==='play'&&!st.check){
    const pr=st.prompts[tutPrompt];
    const c={ev:t=>tutEvents.slice(tutPromptFrom).filter(e=>e.type===t),turns:whiteTurnCount-tutPromptTurn,ready:tutReady()};
    if(pr&&pr.done(c)){
      if(pr.onDone)pr.onDone();
      tutPrompt++;tutPromptFrom=tutEvents.length;tutPromptTurn=whiteTurnCount;
      if(tutPrompt>=st.prompts.length)tutState='done';
      tutRenderCard();
      if(tutState==='done')tutShowResult();
    }
  }else if(tutState==='play'&&st.check&&!tutFails){
    const h=document.getElementById('tut-hint'),t=tutTurnLine();if(h&&h.textContent!==t)h.textContent=t;
  }
  let f=-1;
  if(tutState==='play'&&!st.check){const pr=st.prompts[tutPrompt];if(pr&&pr.focus)f=pr.focus();}
  tutHighlightPiece(f);
  if(window.innerHeight>window.innerWidth)tutPositionCard();   // a piece in hand adds buttons above the card
}

// what the player did (js/actions.js calls this from every action): the prompts read it back
function tutCheckAction(type,info){
  if(!tutLesson)return;
  const from=info&&info.from!=null?info.from:info&&info.at!=null?info.at:-1;
  tutEvents.push({type,info:info||{},piece:from>=0&&pieces[from]?pieces[from].type:null,turn:whiteTurnCount,n:tutEvents.length});
  tutLastAct=Date.now();
}
// startWhiteTurn (js/game.js) has played the start of White's turn out: orders landed, meteors fell
function tutWhiteTurn(){tutTurnSeen=whiteTurnCount;}

// a stage's level was decided (handleCampaignEnd in js/campaign.js): a check won or lost, or a guided
// stage whose pieces were all lost. A call left over from a board since replaced finds nothing decided.
function tutLevelEnd(result){
  if(!tutLesson||tutState==='won'||tutState==='lost')return;
  const r=checkCampaignWin();
  if(!r&&!over)return;
  over=true;thinking=false;
  const st=tutStageDef();result=r||result;
  if(result==='win'){
    if(st.check){
      tutState='won';tutFails=0;SFX.win();
      if(tutStage===tutLesson.stages.length-1)tutMarkPassed(tutLesson.id);
    }else tutState='done';
  }else{
    tutState='lost';SFX.lose();
    if(st.check)tutFails++;
  }
  syncUI();render();tutRenderCard();
  tutShowResult();
}

// ── A STAGE CLEARED OR FAILED ────────────────────────────────────────────────
// A box asks what is next: the next stage (or lesson), this one again, or the main menu; after a failed stage it
// gives the reason and the hint, to try again or leave. It waits a moment, so the last shot is seen. ✕ closes it onto the finished board, where the card's buttons do the same things.
let tutClearTimer=null;
function tutShowResult(){
  clearTimeout(tutClearTimer);
  tutClearTimer=setTimeout(()=>{
    const st=tutStageDef();
    if(!st||tutState==='play'||document.getElementById('tut-select').classList.contains('show'))return;
    const last=tutStage===tutLesson.stages.length-1,lost=tutState==='lost';
    document.getElementById('tut-clear-title').textContent=lost?'Stage failed':last?'Lesson complete!':'Stage cleared!';
    document.getElementById('tut-clear-stage').textContent=tutLesson.title+' · '+(tutStage+1)+' of '+tutLesson.stages.length;
    const text=document.getElementById('tut-clear-text');
    text.innerHTML=tutResultText(tutLesson,st,lost,campaignDefeat);text.style.display=text.innerHTML?'':'none';
    document.getElementById('tut-clear-next').textContent=lost?'↺ Try again':last?tutNextLabel():'Next stage ›';
    document.getElementById('tut-clear').classList.remove('intro');
    document.getElementById('tut-clear').classList.toggle('lost',lost);
    document.getElementById('tut-clear-campaign').style.display=tutBasicDone()?'':'none';
    document.getElementById('tut-clear').classList.add('show');tutFitClear();
    document.getElementById('tut-clear-next').focus({preventScroll:true});
  },900);
}
// what a stage is about, read before it is played: the same box with one button
function tutShowIntro(st){
  const box=document.getElementById('tut-clear'),next=document.getElementById('tut-clear-next'),text=document.getElementById('tut-clear-text');
  box.classList.remove('lost');box.classList.add('intro');
  document.getElementById('tut-clear-title').textContent=st.title;
  document.getElementById('tut-clear-stage').textContent=tutLesson.title+' · '+(tutStage+1)+' of '+tutLesson.stages.length;
  text.innerHTML=st.intro;text.style.display='';
  next.textContent='Show me ›';
  document.getElementById('tut-clear-campaign').style.display='none';
  box.classList.add('show');tutFitClear();next.focus({preventScroll:true});
}
function tutResultText(lesson,st,lost,defeat){
  return lost?(defeat||'Your pieces are gone').replace(/\.?$/,'.')+(st.check?'<br><span class="tut-clear-hint">Hint: '+st.check.hint+'</span>':'')
    :(st.check?st===lesson.stages[lesson.stages.length-1]&&lesson.end:st.outro)||'';
}
// one size for every stage's box, cleared, failed or opening a stage (js/utils/fit-size.js)
const TUT_LONG_DEFEAT='The shell\'s splash hit your own pawn';   // about the longest there is
function tutLost(){return document.getElementById('tut-clear').classList.contains('lost');}
function tutFitClear(){
  const at=(b,id)=>b.querySelector('#tut-clear-'+id);
  keepSize(document.getElementById('tut-clear-box'),document.getElementById('tut-clear').className+at(document,'campaign').style.display,
    ()=>TUT_LESSONS.flatMap(l=>l.stages.flatMap(st=>[st.intro||'',tutResultText(l,st,false),tutResultText(l,st,true,TUT_LONG_DEFEAT)])),
    (b,x)=>{at(b,'text').innerHTML=x;at(b,'text').style.display=x?'':'none';
      at(b,'menu').style.display='block';if(!tutLost())at(b,'again').style.display='block';at(b,'campaign').style.display=tutBasicDone()?'':'none';});
}
function tutHideCleared(){clearTimeout(tutClearTimer);document.getElementById('tut-clear').classList.remove('show');}
function tutClearedPick(what){
  const intro=document.getElementById('tut-clear').classList.contains('intro');
  tutHideCleared();
  if(intro)return;   // read: now play it
  if(what==='next')tutPrimary();else if(what==='campaign')tutToCampaign();else if(what==='again')tutRedo();else tutLeave();
}

// ── BLACK'S TURN IN A LESSON ─────────────────────────────────────────────────
// One piece moves a turn: of the pieces that walk (`hunt` at your nearest piece, `march` at your King) and
// have nothing of yours in reach, the one farthest from its goal steps a square nearer, so a line of them
// arrives together. A piece with something to shoot stays and fires, as every other piece does.
// a pacing pawn's step, from its first square to the next and back, slow enough to be seen: false with none to take
function tutPace(){
  const i=tB().find(k=>pieces[k].tutAi==='pace');if(i===undefined)return false;
  const p=pieces[i];if(p.tutHome===undefined)p.tutHome=i;
  const to=i===p.tutHome?i+1:p.tutHome;
  if(pieces[to]||isTileBlocked(to))return false;
  setStatus('Enemy’s turn: his pawn moves');
  setTimeout(()=>{
    if(pieces[i]!==p||!tutLesson)return;   // the board has been replaced
    pieces[to]=p;pieces[i]=null;p.firstMove=false;
    blackLastFrom=i;blackLastTo=to;blackMovedThisTurn=to;
    render();
    animatePieceMove(i,to,pieceArt(p),'b',true,()=>{},600);
    setTimeout(()=>{if(tutLesson&&pieces[to]===p)finishBlackTurn();},1100);
  },500);
  return true;
}
function tutBlackTurn(){
  const movers=[];
  for(let i=0;i<ROWS*COLS;i++){
    const p=pieces[i];
    if(!p||p.color!=='b'||p.dummy||(p.tutAi!=='hunt'&&p.tutAi!=='march'))continue;
    if([...getDragDests(i).attack].some(j=>pieces[j]&&pieces[j].color==='w'))continue;
    const goal=tutGoalFor(i,p);if(goal<0)continue;
    const strike=p.type==='pawn'?pawnStrikeStep(i,goal):-1;   // a pawn has to stand diagonally beside what it hits
    const step=strike>=0?strike:tutStepToward(i,goal);if(step<0)continue;
    movers.push({i,step,d:cheb(i,goal)});
  }
  if(!movers.length){if(!tutPace())setTimeout(finishBlackTurn,250);return;}
  movers.sort((a,b)=>b.d-a.d||a.i-b.i);
  const{i,step}=movers[0],p=pieces[i];
  pieces[step]=p;pieces[i]=null;
  if(p.type==='pawn')p.firstMove=false;
  blackLastFrom=i;blackLastTo=step;blackMovedThisTurn=step;
  render();
  animatePieceMove(i,step,pieceArt(p),'b',true,()=>{},180);
  setTimeout(finishBlackTurn,280);
}
function tutGoalFor(i,p){
  if(p.tutAi==='march'){const k=tW('king')[0];if(k!==undefined)return k;}
  let best=-1,bd=99;
  for(const j of tW()){const d=cheb(i,j);if(d<bd){bd=d;best=j;}}
  return best;
}
// a square nearer the goal, straight ahead where there's a choice; none if every step leads away
function tutStepToward(i,goal){
  const man=j=>Math.abs(ROW(j)-ROW(goal))+Math.abs(COL(j)-COL(goal));
  const d0=cheb(i,goal),m0=man(i);
  let best=-1,bs=null;
  for(const j of adj8(i)){
    if(pieces[j]||isTileBlocked(j))continue;
    const d=cheb(j,goal),m=man(j);
    if(d>d0||(d===d0&&m>=m0))continue;
    const sc=[d,m,Math.abs(COL(j)-COL(i))];
    if(!bs||sc[0]<bs[0]||(sc[0]===bs[0]&&(sc[1]<bs[1]||(sc[1]===bs[1]&&sc[2]<bs[2])))){best=j;bs=sc;}
  }
  return best;
}

// ── THE RING AND THE CARD ────────────────────────────────────────────────────
// a scarecrow board marks every square its piece can hit (render in js/render.js asks, square by square)
function tutReachAt(i){
  const st=tutLesson&&isTutorialActive()?tutStageDef():null;
  if(!st||!st.reach)return false;
  const s=tW(st.reach)[0];
  return s!=null&&fireRange(s).includes(i);
}
function tutHighlightPiece(i){
  const hl=document.getElementById('tut-highlight');if(!hl)return;
  const el=typeof i==='string'?document.querySelector(i):i>=0?sqElAt(i):null;
  if(!el){hl.style.display='none';return;}
  const rect=el.getBoundingClientRect();
  hl.style.display='';
  hl.style.left=(rect.left-3)+'px';
  hl.style.top=(rect.top-3)+'px';
  hl.style.width=(rect.width+6)+'px';
  hl.style.height=(rect.height+6)+'px';
}

// The card lies over the left panel's piece cards, under its Gold and Elixir, which the lessons talk about, so it
// covers none of the board, which a lesson uses right up to its corners; with no room there it sits at the top
// left, under the top bar and the Gold and Elixir (the logo stays clickable), and on a phone held upright
// the CSS puts it at the bottom, under the buttons
function tutPositionCard(){
  const card=document.getElementById('tut-card');
  if(!card)return;
  const s=card.style;
  s.top=s.left=s.bottom=s.right=s.width=s.minWidth=s.maxHeight=s.minHeight=s.overflowY='';card.classList.remove('tut-docked');
  card.querySelectorAll('p,.tut-hint').forEach(e=>e.style.fontSize='');
  const isMobilePortrait=window.innerWidth<=1024&&window.innerHeight>window.innerWidth;
  if(isMobilePortrait){   // never over the buttons: what doesn't fit under them scrolls
    s.maxHeight=Math.max(110,window.innerHeight-document.getElementById('right-panel').getBoundingClientRect().bottom-10)+'px';
    tutFitCard(card);
    return;
  }
  const lp=document.getElementById('left-panel'),r=lp&&lp.getBoundingClientRect();
  const under=Math.max(document.getElementById('top-bar').getBoundingClientRect().bottom,document.getElementById('resources').getBoundingClientRect().bottom)+6;
  if(r&&r.width>=200&&r.height>=300&&getComputedStyle(lp).visibility!=='hidden'){
    s.left=r.left+'px';s.top=under+'px';s.width=r.width+'px';s.maxHeight=(r.bottom-under)+'px';s.overflowY='auto';
    card.classList.add('tut-docked');tutFitText(card);tutFitCard(card,true);
  }else{   // a phone on its side: beside the board where there is room for it
    const room=document.getElementById('board-clip').getBoundingClientRect().left-18;
    s.top=under+'px';s.left='12px';s.maxHeight=(window.innerHeight-under-6)+'px';s.overflowY='auto';
    card.classList.add('tut-docked');
    if(room>=150&&room<card.offsetWidth){s.width=s.minWidth=room+'px';}
    tutFitCard(card);
  }
}
// A long lesson on a big screen: the text shrinks until the card needs no scrolling. It starts each time from the
// full size resizeBoard gave the card, so a shorter step gets its large text back.
// one size for the card through every step of every lesson (js/utils/fit-size.js), its buttons at the bottom of it
function tutFitCard(card,shrink){
  const at=(c,id)=>c.querySelector('#tut-'+id);
  keepSize(card,[card.style.maxHeight,card.style.fontSize,card.className,at(card,'campaign').style.display].join(),
    ()=>TUT_LESSONS.flatMap(l=>l.stages.flatMap(st=>[...(st.prompts||[]).map(p=>[st.title,p.text,'Step 1 of 2']),[st.title,st.outro||'',''],
      ...(st.check?[[st.title,st.check.text,'Hint: '+st.check.hint],[st.title,'<b>Not this time:</b> '+TUT_LONG_DEFEAT+'<br>'+st.check.text,'Hint: '+st.check.hint]]:[])])),
    (c,[title,text,hint])=>{at(c,'title').textContent=title;at(c,'desc').innerHTML=text;at(c,'hint').innerHTML=hint;if(shrink)tutFitText(c);});
}
function tutFitText(card){
  const full=parseFloat(card.style.fontSize)||13;
  for(let k=1;k>=.5;k-=.05){
    card.querySelectorAll('h3,p,.tut-hint,.tut-btn').forEach(e=>{
      e.style.fontSize=Math.max(11,Math.round(full*k*(e.tagName==='H3'?1.24:1)*10)/10)+'px';});
    if(card.scrollHeight<=card.clientHeight+1)break;
  }
}
window.addEventListener('resize',()=>requestAnimationFrame(()=>{if(isTutorialActive())tutPositionCard();}));   // after resizeBoard has laid the panels out

// ── THE TUTORIAL'S MENU ──
// Two steps in one box: Basic or Advanced (tutShowMenu: the title screen's Learn to Play and 📖 Tutorial), then
// that half's lessons (tutShowList; ☰ Lessons on the card opens the half being played). Back goes up a step.
const TUT_GROUPS=[
  {core:true,name:'Basic',icon:'♟',sub:'The rules, from the first shot to Elixir',lessons:TUT_CORE},
  {core:false,name:'Advanced',icon:'♛',sub:'Delayed orders, Strip, Siege, Guardian, Paladin, Mage and upgrades',lessons:TUT_ADVANCED},
];
function tutMenuRow(num,name,sub,tick,onclick){
  const b=document.createElement('div');
  b.className='campaign-level-btn';
  b.innerHTML='<div class="clb-num">'+num+'</div><div class="clb-info"><div class="clb-name">'+name+'</div>'
    +'<div class="clb-size">'+sub+'</div></div><div class="tut-tick">'+tick+'</div>';
  b.onclick=onclick;
  return b;
}
function tutOpenBox(title,rows,back){
  const box=document.getElementById('tut-lesson-list');if(!box)return;
  document.getElementById('tut-select-title').textContent=title;
  box.replaceChildren(...rows);
  document.getElementById('tut-select-back').onclick=back;
  document.getElementById('tut-select').classList.add('show');
}
function tutShowMenu(){
  const passed=tutPassed();
  tutOpenBox('📖 Tutorial',TUT_GROUPS.map(g=>tutMenuRow(g.icon,g.name,g.sub,
    g.lessons.filter(l=>passed[l.id]).length+' / '+g.lessons.length,()=>tutShowList(g.core))),tutHideList);
}
function tutShowList(core=!tutLesson||!!tutLesson.core){
  const g=TUT_GROUPS.find(x=>x.core===core),passed=tutPassed();
  tutOpenBox('📖 '+g.name,g.lessons.map((l,i)=>{
    const b=tutMenuRow(i+1,l.title,l.sub,passed[l.id]?'✓':'',()=>tutWhenIdle(()=>tutStartLesson(l.id)));
    if(tutLesson===l)b.classList.add('tut-current');
    return b;
  }),tutShowMenu);
}
function tutHideList(){const el=document.getElementById('tut-select');if(el)el.classList.remove('show');}

// leaving, any way (✕ Leave, the panel's Menu, the core path finished): the title screen stops putting the
// tutorial first (introNewPlayer in js/ui.js)
function tutLeave(){tutWhenIdle(goIntro);}
function tutEnd(){
  try{localStorage.setItem(TUTORIAL_DONE_STORE,'1');}catch(e){}
  if(typeof progressEarned==='function')progressEarned();
  document.getElementById('tutorial-overlay').classList.remove('show');
  tutHideList();tutHideCleared();
  tutHighlightPiece(-1);
  if(tutTimer){clearInterval(tutTimer);tutTimer=null;}
  if(tutQueued){clearInterval(tutQueued);tutQueued=null;}
  tutLesson=null;
  over=true;
}

function isTutorialActive(){return document.getElementById('tutorial-overlay')?.classList.contains('show');}
