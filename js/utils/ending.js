// ── THE ENDING ───────────────────────────────────────────────────────────────
// The last stage won, the Victory card leads here instead of to the camp (the user, 2026-12-29: "some special page for
// the finish of the story, congrat and notes for thanking the player"): how the story ends, what the player did, and a
// thank-you. It opens again whenever that stage is won again.
const ENDING={
  where:'Home. Morning, and the gate is open.',
  say:[['king','The Gold is back in the crown. It is heavier than I remember.'],
    ['wren','So spend it, King Semun. Boots, bread and a roof for everyone who walked.'],
    ['magpie','I brought the spoons back. Most of them. Is the locksmith job still open?'],
    ['pip','And I have a house! It has a door, sire, and a step to sit on.'],
    ['king','Then sit, Pip. Nobody has to march today.']],
  thanks:'Thank you for playing. You marched with King Semun and Pip from the first two squares of the wood to the Mirror King’s own table, and this story was made for somebody to finish it. We are glad it was you.',
};

function openEnding(){
  goIntro();   // the finished board goes, and the title's music comes back
  mapTheme='forest';   // home, where it began
  const progress=loadCampaignProgress(),stages=campaignStages(),special=specialStars();
  const won=stages.filter(i=>progress[i]).length,blue=stages.filter(i=>specialLimit(i)>=0),got=blue.filter(i=>special[i]).length;
  const stat=(n,of,what)=>'<span><b>'+n+'</b> / '+of+'<small>'+what+'</small></span>';
  document.getElementById('ending-scene').innerHTML=endingScene();
  document.getElementById('ending-story').innerHTML='<div class="camp-where">'+ENDING.where+'</div>'+storyLines(ENDING.say);
  document.getElementById('ending-stats').innerHTML=stat(won,stages.length,'stages')+stat(skillPoints(),3*stages.length,'stars')+stat(got,blue.length,'special stars');
  document.getElementById('ending-more').textContent=won===stages.length&&skillPoints()===3*stages.length&&got===blue.length
    ?'Every stage, every star. There is nothing left to win here: you did all of it.':'There are stars left to win, whenever you feel like marching again.';
  document.getElementById('ending-thanks').textContent=ENDING.thanks;
  document.getElementById('ending').classList.add('show');
  document.getElementById('ending-box').scrollTop=0;
}
function endingStages(){closeMenu('ending');chapterOpen=CAMPAIGN_CHAPTERS.length-1;showCampaignSelect();}
// the five of them in front of the rising sun
function endingScene(){
  const who=(type,color,px)=>'<span class="ending-who">'+pieceSVG(type,color,mapTheme,px,true)+'</span>';
  const rays=Array.from({length:9},(_,k)=>{const a=Math.PI*(k+.5)/9,x=Math.cos(a),y=Math.sin(a);
    return '<path d="M'+(100+46*x).toFixed(1)+' '+(80-46*y).toFixed(1)+' L'+(100+62*x).toFixed(1)+' '+(80-62*y).toFixed(1)+'"/>';}).join('');
  return '<svg class="ending-sun" viewBox="0 0 200 80" aria-hidden="true"><g stroke="#FFD75A" stroke-width="5" stroke-linecap="round">'+rays+'</g>'
    +'<circle cx="100" cy="80" r="37" fill="#FFD75A" stroke="#3A1808" stroke-width="3"/></svg>'
    +who('magpie','b',42)+who('bishop','w',50)+who('king','w',62)+who('pip','w',48)+who('knight','w',48);
}
