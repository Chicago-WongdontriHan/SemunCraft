// ── A GUIDE TO EACH NEW THING IN THE CAMPAIGN ────────────────────────────────
// Where a piece or a skill comes up for the first time, a guide shows it until the stage is won once, on any difficulty (the user, 2026-12-30: "any new skill
// should have a guide throughout the campaign"). It shares the card and the ring of js/utils/stage-guide.js, whose step by
// step stages come first. The kinds: `say`, a word on the first turn; `hide`, said on the turn somebody goes into a bush or is found out there; `see`, a piece to tap, whose squares it then explains; `make`, a merge, led to from
// the pawns up as far as the Gold and Elixir in hand go; and `use`, a skill's button. Each goes away once done.
const NEW_HERE={
  1:[['say','helmet']],3:[['see','knight']],33:[['see','pip']],8:[['hide','foe'],['hide','mine'],['hide','foeShown'],['hide','mineShown'],['see','rook'],['see','bush']],9:[['see','bishop']],10:[['see','queen']],
  13:[['make','bishop']],32:[['use','scry'],['use','blink']],14:[['make','siege'],['see','siege']],
  16:[['hold','mine']],17:[['hold','spring'],['make','guardian'],['see','guardian']],34:[['use','whirl']],19:[['make','bishop'],['see','strip']],
  28:[['make','guardian','near'],['make','mage','near'],['see','mage'],['use','meteor']],24:[['see','paladin']],
};
const plainPawn=p=>p.type==='pawn'&&!p.fortified&&!p.hero;
const NEW_SEE={
  helmet:{text:'A helmet gives a pawn 3 Health: it takes three hits. Two of you can share the work, one from each side.'},
  knight:{name:'your knight',text:'A knight jumps in an L, over anyone, and strikes those same squares. A rook cannot hit him there.'},
  pip:{is:p=>!!p.hero,name:'Pip',text:'Pip steps 1 square any way and strikes on the diagonals. Here he only has to reach the gate.'},
  rook:{name:'your rook',text:'A rook moves up to 2 squares straight and strikes up to 3, past any pieces in between.'},
  bush:{is:p=>p.type==='knight',name:'your knight',text:'Whoever stands in a bush is hidden. Send a piece into a bush beside it: it moves in, or strikes whoever hides there.'},
  mage:{name:'your Mage',text:'A Mage burns bent lines: 1 square straight, then 2 diagonally. Every enemy on the line is hit.'},
  guardian:{name:'your Guardian',text:'A Guardian strikes wherever a rook or a knight could. A straight shot hits every enemy on its line.'},
  bishop:{name:'your bishop',text:'A bishop strikes up to 3 squares diagonally, heals a wounded friend there, and takes helmets off nearby pawns by himself.'},
  siege:{name:'your Siege Tower',text:'It shells 2 to 4 squares straight, over walls, and splashes beside the target, your pieces too. It moves 1 square, and arrives next turn.'},
  strip:{is:p=>p.type==='bishop',name:'your bishop',text:'Keep him within 2 squares of a helmet: he takes it off at the end of your turn, for 1 mana.'},
  queen:{name:'your queen',text:'A queen moves and strikes up to 2 squares in all 8 directions, over anything in the way.'},
  paladin:{name:'your Paladin',text:'A Paladin jumps as a knight and destroys any piece in one hit, but never strikes by himself: you choose.'},
  // from the skill tree, on the first stage they are there
  masonry:{is:p=>p.type==='king',name:'your king',text:'Masonry: press Spawn and choose. A knight costs 3 Gold, a rook 4, a pawn still 1.'},
};
// hiding in a bush, each said on the turn it first happens (the user, 2026-12-30: "when an opponent piece hides ... and my piece in the
// bush, so explain how it works", "also revealing when attacking or attacked")
const NEW_HIDE={
  foe:()=>'An enemy hides in a bush. You can’t see it until it attacks or is hit. Aim a piece at a bush to strike whoever is in there.',
  mine:n=>'Your '+n+' is hidden in this bush. The enemy can’t see it or aim at it until it attacks or is hit.',
  foeShown:()=>'This enemy attacked or was hit, so it shows as a pale figure until it leaves the bush. You still have to aim at it yourself.',
  mineShown:n=>'Your '+n+' attacked or was hit, so the enemy sees it now. It is hidden again once it moves to another bush.',
};
const NEW_USE={
  meteor:{is:p=>p.type==='mage',name:'your Mage',btn:'#btn-special',say:'Meteor',text:'The Mage has the mana for a Meteor: it lands 2 turns later on 4 squares and does 2 damage.'},
  scry:{is:p=>p.type==='bishop',name:'Wren',btn:'#btn-special',say:'Scry',text:'It is dark. Wren can light up any 3x3 for 2 turns with Scry: look around the Gold.'},
  blink:{is:p=>!!p.hero,name:'Pip',btn:'#btn-special',say:'Blink',text:'Pip can Blink to any free square you can see, over walls and enemies. He then rests before the next one.'},
  whirl:{is:p=>!!p.hero,name:'Pip',btn:'#btn-stance',say:'Whirlwind',text:'Enemies are within 2 squares: the Whirlwind hits them all for 2 and heals Pip 1 for each that falls.'},
  stance:{is:p=>!!p.hero,name:'Pip',btn:'#btn-stance',say:'Strike',text:'Pip can change the squares he hits: straight or diagonal. It is free.'},
};
const NEW_COST={guardian:1,siege:1,mage:2,paladin:3};
// one step toward piece `want`, or null where the Gold, the Elixir or the room is missing. `c`: {board, cols, gold, elixir, moves(i), merges(i), room: a free square by the King}
function makeStep(want,c,own,near){   // `near`: only pieces that stand ready, no walking together
  const B=c.board,of=f=>own.filter(i=>f(B[i])),type=t=>of(p=>p.type===t),g=c.gold,pay='1 of your '+g+' Gold',king=type('king')[0];
  const plain=of(plainPawn).filter(i=>c.tiles[i]!=='mine'&&c.tiles[i]!=='spring'),helmets=of(p=>p.fortified),names={siege:'a Siege Tower',guardian:'a Guardian',mage:'a Mage',bishop:'a bishop',paladin:'a Paladin',knight:'a knight',rook:'a rook'};
  const cost=NEW_COST[want];if(cost&&c.elixir<cost)return null;
  const why=k=>k===want?'':' It is on the way to '+names[want]+'.';
  const far=(a,b)=>Math.max(Math.abs(Math.floor(a/c.cols)-Math.floor(b/c.cols)),Math.abs(a%c.cols-b%c.cols));
  // two pieces that make `into`: merge them, or bring them together
  const join=(as,bs,into,text)=>{
    for(const a of as)for(const b of bs)if(a!==b&&c.merges(a).includes(b))return{do:'merge',from:a,to:b,text};
    let best=null;const ways=[];   // every step that brings two of them nearer, for the judge to choose from (js/utils/guide-judge.js)
    if(!near)for(const a of as)for(const b of bs)if(a!==b)for(const[x,y]of[[a,b],[b,a]])for(const to of c.moves(x))if(far(to,y)<far(x,y)&&ways.push([x,to])&&(!best||far(to,y)<best.d))best={d:far(to,y),do:'move',from:x,to,text:'Bring them together: side by side they make '+names[into]+'.'};
    return best&&{do:best.do,from:best.from,to:best.to,ways,text:best.text};
  };
  const spawn=k=>king!==undefined&&g>=1&&c.room?{do:'spawn',from:king,text:'Spawn a pawn for '+pay+'.'+k}:null;
  const knight=()=>plain.length>1?join(plain,plain,'knight','Merge two pawns into a knight.'+why('knight')):spawn(' Two pawns make a knight.');
  const rook=()=>helmets.length?plain.length?join(helmets,plain,'rook','A helmet pawn and a plain one make a rook.'+why('rook')):spawn(' With your helmet pawn it makes a rook.')
    :plain.length?g>=(plain.length>1?1:2)?{do:'fortify',from:plain[0],text:'Fortify a pawn for '+pay+'. A helmet pawn and a plain one make a rook.'}:null:g>=3?spawn(' A rook takes a helmet pawn and a plain one: 3 Gold in all.'):null;
  const kn=type('knight'),ro=type('rook'),pays=cost?' It costs '+cost+' of your '+Math.floor(c.elixir)+' Elixir.':'';
  if(want==='bishop')return kn.length?plain.length?join(kn,plain,'bishop','Merge the knight and the pawn into a bishop.'):spawn(' A knight and a pawn make a bishop.'):knight();
  if(want==='siege')return ro.length>1?join(ro,ro,'siege','Merge your two rooks into a Siege Tower.'+pays):rook();
  if(want==='paladin')return kn.length>1?join(kn,kn,'paladin','Merge your two knights into a Paladin.'+pays):knight();
  if(near&&!(kn.length&&ro.length))return null;
  if(want==='guardian')return !kn.length?knight():!ro.length?rook():join(ro,kn,'guardian','Merge the rook and the knight into a Guardian.'+pays);
  if(want==='mage'){const bi=type('bishop');return bi.length&&ro.length?join(ro,bi,'mage','Merge the rook and the bishop into a Mage.'+pays):null;}
  return null;
}
// what to show now, or null. `done` is what this stage has shown already, and is added to; `c` as above, with `held` (the piece in
// hand), `turn`, `tiles` (the names of the squares) and `ready(skill, i)`
function newStep(list,c,done){
  const B=c.board,own=B.map((p,i)=>p&&p.color==='w'?i:-1).filter(i=>i>=0),find=x=>own.find(i=>(x.is||(p=>p.type===x.type))(B[i]));
  // ... and never the same step again on a later turn: two pieces that can't meet would be sent to and fro
  const again=g=>{if(!g||g.do!=='move')return g;const k='went'+g.from+'>'+g.to;if(done[k]!==undefined&&done[k]!==c.turn)return null;done[k]=c.turn;return g;};
  const judge=g=>again(g&&c.judge?c.judge(g):g);   // only when it is a good move as well (js/utils/guide-judge.js)
  for(const[kind,name,near]of list){
    const key=kind+name;
    if(done.has(key))continue;
    if(kind==='say'){
      if(c.turn===0)return{do:'tip',text:NEW_SEE[name].text};
      done.add(key);continue;
    }
    if(kind==='hide'){
      if(done.has('said'+name)){   // it stays up for that turn
        const s=done['said'+name];
        if(s.turn===c.turn)return s.step;
        done.add(key);continue;
      }
      const foe=name.startsWith('foe'),want=name.endsWith('Shown')?'shown':'hidden',i=B.findIndex((p,j)=>p&&(p.color!=='w')===foe&&c.hiding(j)===want);
      if(i<0)continue;
      const step={do:'tip',text:NEW_HIDE[name](B[i].hero?'Pip':B[i].type)};
      if(name!=='foe')step.about=i;   // where the unseen one is stays a secret
      done.add('said'+name);done['said'+name]={turn:c.turn,step};
      return step;
    }
    if(kind==='see'){
      const s=NEW_SEE[name],i=find(s.is?s:{type:name});
      if(i===undefined)continue;
      if(done.has('held'+name)&&done.turn!==c.turn){done.add(key);continue;}   // read, and a turn has gone by
      if(c.held===i){done.add('held'+name);done.turn=c.turn;return{do:'tip',text:s.text};}
      if(done.has('held'+name))return null;
      return{do:'look',from:i,name:s.name,text:'New here: '+s.name+'.'};
    }
    if(kind==='make'){
      if(own.some(i=>B[i].type===name)){done.add(key);continue;}
      if(c.busy)return null;   // somebody can be struck now: the merge can wait
      const s=judge(makeStep(name,c,own,near));
      if(s)return s;
    }
    if(kind==='hold'){
      const at=c.tiles.indexOf(name);
      if(at<0||own.some(i=>i===at&&plainPawn(B[i]))){done.add(key);continue;}
      const far=(a,b)=>Math.max(Math.abs(Math.floor(a/c.cols)-Math.floor(b/c.cols)),Math.abs(a%c.cols-b%c.cols));
      let best=null;const ways=[];
      for(const i of own)if(plainPawn(B[i]))for(const to of c.moves(i))if(far(to,at)<far(i,at)&&ways.push([i,to])&&(!best||far(to,at)<best.d))best={d:far(to,at),from:i,to};
      const s=judge(best&&{do:'move',from:best.from,to:best.to,ways,text:name==='mine'?'Walk a plain pawn onto the gold mine: while it stands there you earn Gold twice as fast.'
        :'Walk a plain pawn onto the spring: while it stands there it draws half an Elixir each turn.'});
      if(s)return s;
    }
    if(kind==='use'){
      const s=NEW_USE[name],i=find(s);
      if(i===undefined)continue;
      if(c.used(name,i)){done.add(key);continue;}
      if(c.ready(name,i))return{do:'use',from:i,btn:s.btn,name:s.name,press:s.say,text:s.text};
    }
  }
  return null;
}

// ── in the browser ───────────────────────────────────────────────────────────
let newFor=null,newDone=new Set();   // what the stage being played has shown; a new stage starts afresh
const TREE_NEW='semuncraft_guided';   // the skill tree's own, each shown until it has been done once
function treeGuided(){try{return JSON.parse(localStorage.getItem(TREE_NEW))||[];}catch(e){return [];}}
function treeNew(){
  const seen=treeGuided(),hero=pieces.find(p=>p&&p.color==='w'&&p.hero),out=[];
  if(hero&&hero.hero.blink&&!NEW_HERE_HAS('blink'))out.push(['use','blink']);
  if(hero&&hero.hero.stance&&!hero.hero.captain&&!hero.hero.whirl)out.push(['use','stance']);
  if(goldAllowed()&&hasUpgrade('w','masonry')&&campaignLevel.allowSpawn)out.push(['see','masonry']);
  return out.filter(x=>!seen.includes(x[1]));
}
function NEW_HERE_HAS(name){return(NEW_HERE[campaignLevel.id]||[]).some(x=>x[1]===name);}
function newGuideNow(){
  if(newFor!==campaignLevel){newFor=campaignLevel;newDone=new Set();}
  const tree=treeNew(),c={board:pieces,cols:COLS,gold:goldAllowed()?Math.floor(spawnRemaining()):0,elixir:elixir.w,busy:pieces.some((p,i)=>p&&p.color==='w'&&getDragDests(i).attack.size),room:pieces.some((p,i)=>p&&p.color==='w'&&p.type==='king'&&adj8(i).some(j=>!pieces[j]&&!isTileBlocked(j))),turn:whiteTurnCount,held:pieceInHand(),tiles:tileData,
    // in a bush: 'hidden' or 'shown'; an enemy that went in out of sight is not told of
    hiding:i=>tileData[i]!=='undergrowth'?'':pieces[i].color==='w'?(pieces[i].exposedAt===i?'shown':'hidden')
      :!mapCheat&&!isTileVisible(i)?'':hiddenFromView(i,'w')?'hidden':'shown',
    moves:i=>[...getDragDests(i).move],merges:i=>[...getDragDests(i).merge],
    judge:typeof judgedStep==='function'?g=>judgedStep(g):undefined,
    used:(k,i)=>k==='meteor'?meteors.length>0:k==='scry'?scans.length>0:k==='blink'?pieces[i].blinked!==undefined:k==='whirl'?pieces[i].whirled!==undefined:!!pieces[i].cross,
    ready:(k,i)=>k==='meteor'?(pieces[i].mana||0)>=2&&pieces.some((p,j)=>isFoe(p,'w')&&cheb(i,j)<=METEOR_REACH&&(mapCheat||isTileVisible(j))):k==='scry'?(pieces[i].mana||0)>=2:k==='blink'?blinkWait(i)===0&&!pieces[i].landed
      :k==='whirl'?whirlWait(i)===0&&pieces.some((p,j)=>isFoe(p,'w')&&cheb(i,j)<=2):!ordersOnly('w')};
  const step=newStep((guideFirst(campaignLevel.id)&&NEW_HERE[campaignLevel.id]||[]).concat(tree),c,newDone);
  const learned=tree.filter(x=>newDone.has(x[0]+x[1])).map(x=>x[1]);
  if(learned.length)try{localStorage.setItem(TREE_NEW,JSON.stringify(treeGuided().concat(learned)));}catch(e){}
  return step;
}
