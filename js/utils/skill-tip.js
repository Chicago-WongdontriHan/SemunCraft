// ── WHAT A SKILL DOES, SAID WHILE IT IS IN HAND ──────────────────────────────
// Press Ambush, Scry, Meteor or Blink and a card says how it works for as long as its square is being picked (the user,
// 2026-12-30: "when clicked ambush before choosing the tile, there must be a description in-game", "for any skills
// too"). A skill that acts at once has no such moment: its card comes up under the mouse, or under a finger held on the
// button (which then does not press it), and for some seconds after it is used.
// The card lies over the bars above the board, or over the side panel where there is no room there: never over a tile.
const SKILL_TIPS=()=>({
  ambush:['Ambush','Pick a square. After the enemy’s turn, your pawn lands there and fires first. Until then it stays where it is, in plain sight, and holds its fire.'],
  scry:['Scry','Pick any square. The 3x3 around it is lit up for '+SCRY_TURNS+' turns, even inside bushes. Costs 2 mana and your turn.'],
  meteor:['Meteor','Pick a corner where four squares meet. '+METEOR_TURNS+' turns later the meteor hits all four for '+METEOR_DAMAGE+' damage, your own pieces too. Costs '+METEOR_MANA+' mana and your turn.'],
  blink:['Blink','Pick a lit square and Pip is there at once. It takes your turn, and he rests before he can Blink again.'],
  whirl:['Whirlwind','Pip hits every enemy within 2 squares for '+SemunHero.WHIRL_HIT+' and heals 1 for each that falls. It takes your turn, and is ready again after '+SemunHero.WHIRL_REST+' turns.'],
  fortify:['Fortify','The pawn puts on a helmet and has '+FORTIFIED_HP+' Health. Costs 1 Gold and your turn. It can’t work a mine or a spring while it wears it.'],
  stance:['Strike','Pip changes the squares he hits: straight ahead and to the sides, or the diagonals. Free, as often as you like.'],
  merge:['Merge','Joins this piece with a friend beside it into a stronger one, with full Health. It takes your turn.'],
  spawn:['Spawn','Your King makes a new piece on a free square beside him. A pawn costs 1 Gold. It takes your turn.'],
});
const TIP_AT_ONCE=new Set(['whirl','fortify','stance','merge','spawn']),TIP_STAYS=5000,TIP_HOLD=400;
let tipOver=null,tipUntil=null,tipTimer=0;   // the button under the mouse or a held finger; {key, till} after a press

// the skill whose square is being picked now, or ''
function aimedSkill(){
  if(scryMode)return 'scry';if(meteorMode)return 'meteor';if(blinkMode)return 'blink';
  const i=pieceInHand();
  return orderTurns>0&&i>=0&&pieces[i].type==='pawn'&&!thinking&&!over?'ambush':'';
}
// which skill a button is for, on the board or in the panel
function tipKey(el){
  if(!el)return '';
  if(el.dataset.tip)return el.dataset.tip;
  const i=pieceInHand(),p=i>=0?pieces[i]:null;
  switch(el.id){
    case 'btn-delay':return 'ambush';
    case 'btn-fortify':return 'fortify';
    case 'btn-merge':return 'merge';
    case 'btn-spawn':return 'spawn';
    case 'btn-special':return p&&p.hero?'blink':p&&p.type==='mage'?'meteor':'scry';
    case 'btn-stance':return p&&p.hero&&p.hero.whirl?'whirl':'stance';
  }
  return '';
}
function chipTip(c){return c.icon==='stanceX'||c.icon==='stancePlus'?'stance':SKILL_TIPS()[c.icon]?c.icon:'';}
// called after every render
function syncSkillTip(){
  if(tipOver&&!tipOver.isConnected)tipOver=null;
  if(tipUntil&&Date.now()>=tipUntil.till)tipUntil=null;
  const guide=typeof syncStageGuide==='function'&&syncStageGuide();   // js/utils/stage-guide.js: its own words, on the board
  const key=tipKey(tipOver)||(guide&&isTutorialActive()?'':aimedSkill())||(tipUntil&&!guide?tipUntil.key:'');
  let box=document.getElementById('skill-tip');
  if(!key){if(box)box.hidden=true;return;}
  if(!box){box=document.createElement('div');box.id='skill-tip';box.setAttribute('role','status');document.body.appendChild(box);}
  const [name,text]=SKILL_TIPS()[key];
  if(box.dataset.key!==key){box.dataset.key=key;box.innerHTML=uiLabel(key==='stance'?'stancePlus':key,'')+'<p><b>'+name+'</b> '+text+'</p>';}
  box.hidden=false;
  placeSkillTip(box);
}
function placeSkillTip(box){
  const w=document.getElementById('board-wrap').getBoundingClientRect(),left=document.getElementById('left-panel').getBoundingClientRect(),st=box.style;
  const above=w.top>=44,r=above?{left:w.left,top:2,width:w.width,height:w.top-5}:{left:left.left,top:left.top,width:left.width,height:left.height};
  // the bars over a small board are wider than it is
  if(above&&r.width<440){const more=Math.min(440,innerWidth-8)-r.width;r.left=Math.max(4,Math.min(innerWidth-4-r.width-more,r.left-more/2));r.width+=more;}
  st.left=r.left+'px';st.top=r.top+'px';st.width=r.width+'px';st.height=r.height+'px';
  const p=box.querySelector('p');
  if(!p)return;   // no real page (the tests)
  for(let f=16;f>=10;f-=.5){st.fontSize=f+'px';if(p.scrollHeight<=box.clientHeight-6&&p.scrollWidth<=p.clientWidth+1)break;}
}
function afterSkill(key){
  tipUntil={key,till:Date.now()+TIP_STAYS};
  clearTimeout(tipTimer);tipTimer=setTimeout(syncSkillTip,TIP_STAYS+30);
  syncSkillTip();
}
(()=>{
  if(typeof document==='undefined'||!document.addEventListener)return;
  const at=e=>e.target&&e.target.closest?e.target.closest('#piece-chips .chip,#actions .act-btn'):null;
  let hold=0,held=false;
  document.addEventListener('pointerover',e=>{if(e.pointerType==='mouse'){const b=at(e),k=b&&tipKey(b)?b:null;if(k!==tipOver){tipOver=k;syncSkillTip();}}});
  document.addEventListener('pointerdown',e=>{
    held=false;clearTimeout(hold);
    if(e.pointerType==='mouse')return;
    const b=at(e);
    if(b&&tipKey(b))hold=setTimeout(()=>{held=true;tipOver=b;syncSkillTip();},TIP_HOLD);
  },true);
  const up=()=>{clearTimeout(hold);if(held&&tipOver){const k=tipKey(tipOver);tipOver=null;if(k)afterSkill(k);}};
  document.addEventListener('pointerup',up,true);document.addEventListener('pointercancel',up,true);
  document.addEventListener('click',e=>{
    if(held){held=false;if(at(e)){e.stopPropagation();e.preventDefault();return;}}   // it was held to be read, not pressed
    const b=at(e),k=b&&!b.disabled?tipKey(b):'';
    const told=isTutorialActive()&&!tutStageDef().check;   // a guided board has said it in its own words
    if(k&&TIP_AT_ONCE.has(k)&&!told)afterSkill(k);else tipUntil=null;
  },true);
  if(window.addEventListener)window.addEventListener('resize',()=>syncSkillTip());
  document.addEventListener('scroll',()=>{if(typeof syncStageGuide==='function')syncStageGuide();},true);
})();
