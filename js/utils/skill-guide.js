// ── THE SKILL TREE OPENS AFTER 2-1 ───────────────────────────────────────────
// The tree stays shut through Chapter 1 and 2-1, the points saved up, and opens when 2-1 is won (the user, 2026-12-30). The camp
// after it says so, and the first visit is led: the button, a skill, Learn, the other tabs, Back. The thing to press glows; nothing
// is forced. Shown until a first skill is learned and the tree is closed; whoever picked skills before is not led and never shut out.
const TREE_OPENS=12,TREE_GUIDED='semuncraft_tree_guided';   // TREE_OPENS: the place of 2-1 in CAMPAIGN_LEVELS
function skillsOpen(){return !!loadCampaignProgress()[TREE_OPENS]||skillPicks().skillsAt>0;}
function skillsShutText(){return 'The skill tree opens after '+levelLabel(TREE_OPENS)+' '+CAMPAIGN_LEVELS[TREE_OPENS].name;}
let treeLed=false,treeTabs=new Set();   // led now; the tabs looked at meanwhile
function treeGuideDue(){
  if(!skillsOpen())return false;
  if(treeLed)return true;
  let seen=true;try{seen=!!localStorage.getItem(TREE_GUIDED);}catch(e){}
  return !seen&&skillPicks().skillsAt===0&&skillPointsLeft()>0;
}
const skillsCanLearn=()=>SKILL_TREE.some(b=>b.skills.some((s,k)=>!skillBlock(b,k)));
function treeGlow(el){
  document.querySelectorAll('.guide-glow').forEach(x=>x.classList.remove('guide-glow'));
  if(el)el.classList.add('guide-glow');
}
// after the camp's points are drawn (renderCampPoints in js/utils/camp.js)
function campGuide(){
  if(!treeGuideDue()){treeGlow(null);return;}
  document.getElementById('camp-points').innerHTML='<b>New: the skill tree!</b> Your stars earned <b>'+pointsText(skillPointsLeft())+'</b>. Spend them on skills that stay with you.';
  treeGlow(document.getElementById('camp-skills'));
}
// what the box under the tree says while nothing is picked in it, or '' for its usual words (skillCardHtml in js/utils/skills.js)
function treeGuideText(){
  if(!treeLed)return '';
  const n=skillPointsLeft();
  if(!skillsLearned().length)return '<p>You have <b>'+pointsText(n)+'</b>. The number on a skill is what it costs. Tap one to read what it does. '+SKILL_TREE[0].skills[0].name+' is a good first one: it gives you 2 more Gold on each stage of Chapter 2.</p>';
  return skillsCanLearn()?'<p>Learned! You have <b>'+pointsText(n)+'</b> left. Look through the other tabs: a ✦ marks one with a skill you can learn now. You can take any skill back for its points. Press Back when you are done.</p>'
    :'<p>Learned! You have <b>'+pointsText(n)+'</b> left, and each star you win adds one more. Press Back to go on.</p>';
}
// after the tree is drawn (renderSkillTree)
function treeGuide(){
  if(!treeLed)return;
  treeTabs.add(skillTab);
  const have=skillsLearned(),b=SKILL_TREE[skillTab],k=b.skills.findIndex(s=>s.id===skillShown),$=q=>document.querySelector(q);
  if(k>=0&&!skillBlock(b,k))return treeGlow($('#skill-card .skill-btn'));
  if(!have.length)return treeGlow(skillTab===0&&k<0?$('#skill-stone .skill-node'):null);
  if(!skillsCanLearn())return treeGlow($('#skill-btns .skill-btn'));
  const n=SKILL_TREE.findIndex((t,i)=>!treeTabs.has(i)&&t.skills.some((s,j)=>!skillBlock(t,j)));
  treeGlow(n>=0?document.querySelectorAll('#skill-tabs .skill-tab')[n]:null);
}
function treeGuideStart(){if(treeGuideDue()&&!treeLed){treeLed=true;treeTabs=new Set();skillTab=0;}}
function treeGuideEnd(){
  if(!treeLed)return;
  treeLed=false;treeGlow(null);
  if(skillsLearned().length)try{localStorage.setItem(TREE_GUIDED,'1');}catch(e){}
}
