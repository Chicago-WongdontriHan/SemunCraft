// ── THE CAMP: A BREAK BETWEEN TWO STAGES ─────────────────────────────────────
// After a stage is won, the way on leads through the King's camp (the user, 2026-12-29: "give user break, by introducing
// a story or a time to allocate the points"): a few lines by the fire, the skill points still to spend, and then the
// next stage's briefing. The first camp of a chapter names it. The title's board and music are behind it.
// CAMPS is what is said there, by the place in CAMPAIGN_LEVELS of the stage just WON. It never speaks of what the next
// stage is, so a stage can be put in between; one without words of its own gets CAMP_ANY.
const CAMPS={
  0:{where:'A fallen log, out of the wind.',say:[['pip','Do they dream, sire? The ones with my face?'],['king','I hope so. It would mean there is someone in there.']]},
  1:{where:'A cold camp under Grey Ridge.',say:[['pip','This helmet smells of somebody else.'],['king','Then wear it kindly. They lost more than a hat.']]},
  2:{where:'The thorn wood, after dark.',say:[['king','When the Gold went, the presses stopped. I can count everyone I have left.'],['pip','I counted too, sire. Twice, in case.']]},
  3:{where:'Past the gate, under the last big oak.',say:[['pip','What was it like, having Gold?'],['king','Loud. Everyone wanted some. I miss the loud.']]},
  4:{where:'One lantern, and a lot of bandages.',say:[['king','You have patched everyone. Who patches you, Wren?'],['wren','Ask me again when we find a spring.']]},
  8:{where:'Green dark, and frogs.',say:[['pip','I thought every leaf was one of them.'],['wren','Tonight it is only leaves. Sleep.']]},
  9:{where:'Warm ash. It makes a good bed.',say:[['king','You kept that drop hidden a long time, Wren.'],['wren','I was waiting for a king who would ask before he spent it.']]},
  10:{where:'The edge of the trees. No more shade after this.',say:[['pip','Is that the desert? It is just more and more of nothing.'],['king','The Mint is under that nothing. So is our Gold.']]},
  12:{where:'The far side of a dune.',say:[['pip','The new ones asked me what to do, sire. Me! I said stand close, and do not be first.'],['king','I could not have put it better. I am the King, and I have tried.']]},
  5:{where:'The Mint, with the presses still warm.',say:[['wren','He could have broken these. He only emptied them.'],['king','He means to use them. You do not burn a house you want to live in.']]},
  13:{where:'The yard wall, out of the wind.',say:[['pip','Three coins today. What if tomorrow it is two?'],['king','Then two of you will do something nobody expects.']]},
  14:{where:'On top of a fort that is ours now.',say:[['wren','You can see her from here, at the toll gate. She never sits down.'],['king','I had a queen who stood like that.']]},
  15:{where:'The last of the sand.',say:[['pip','There is sand in everything I own, sire. I own one helmet.'],['king','Shake it out. We have a long way to go.']]},
  27:{where:'By the tomb, with the lid closed.',say:[['pip','I left him my second blanket, sire. In case he gets up again.'],['king','He is wrapped quite well already, Pip. But that was kind.']]},
  16:{where:'Beside the mine, by lamplight.',say:[['pip','My hands are gold, sire. It does not wash off.'],['king','It never quite does, Pip.']]},
  17:{where:'The spring, when it is quiet.',say:[['king','You kept this from every king before me. Why show me?'],['wren','The others asked how much there was. You asked how it was.']]},
  18:{where:'Where the two roads meet.',say:[['king','He sends them in pairs, so that one can run back and tell him.'],['pip','I hope one did, sire. I hope he told him we are still here.']]},
  19:{where:'A hill of empty helmets.',say:[['pip','They all fit me. Every single one.'],['wren','They were all made for you. That is what a mirror does.']]},
  20:{where:'Dawn, and the smell of salt.',say:[['pip','I can\'t swim, sire.'],['king','Neither can I. Neither can he. That is why he thinks he is safe out there.']]},
  21:{where:'A beach covered in broken glass.',say:[['pip','If that was a reflection, how do I know you are the real one?'],['king','He has never once asked what his pawns think.']]},
  30:{where:'Round a fire made of somebody\'s mast.',say:[['pip','Can I keep the hat, sire?'],['king','Wear it at sea. On land you are a pawn of the crown.']]},
  22:{where:'In the lee of his wall.',say:[['wren','Walls, towers, more walls. Who is he so afraid of?'],['king','The same man I am.']]},
  23:{where:'The sand below the gate, at low water.',say:[['king','You walked all this way, Pip. I never carried you.'],['pip','Then I will walk the last of it too, sire.']]},
  29:{where:'A dry rock, and wet boots.',say:[['pip','Nine arms, sire. I have decided.'],['wren','Eight. One of them was you, holding on.']]},
  25:{where:'Magpie\'s old hideout, full of spoons.',say:[['pip','He wears the hood I used to wear, sire.'],['king','Then you can both see who has grown out of it.']]},
  26:{where:'A quiet cove, away from the wall.',say:[['wren','Did you have to let him keep the cushion?'],['king','A thief with a cushion sits down sooner.']]},
  27:{where:'Outside the tomb. The lid is shut, twice.',say:[['pip','He only wanted his Gold back, sire. Like us.'],['king','Then he will understand why we did not stay.']]},
  32:{where:'Two dunes away, with the lantern covered.',say:[['king','You could have been caught, Pip.'],['pip','I was, sire. Twice. They just couldn\'t keep me.']]},
  33:{where:'Just inside the gate, out of breath.',say:[['wren','Sit still, that needs a bandage.'],['pip','It is only a scratch. It is only four scratches.']]},
  34:{where:'The far bank. Somebody has cut the ropes.',say:[['king','Nobody will follow us over that now.'],['pip','Good. I would like to sit down until tomorrow.']]},
  31:{where:'The gate, from the inside. Pip is asleep on his feet.',say:[['king','All of them, and one of you.'],['pip','There was only one of me to send, sire.']]},
  28:{where:'Under the arch of the gate, out of the wind.',say:[['wren','He has nobody better to send, sire.'],['king','Then he will send everybody.']]},
};
const CAMP_ANY={where:'A small fire, and a quiet hour.',say:[['wren','Everyone is fed. Everyone is counted.'],['king','Then rest. We go on when you are ready.']]};
let campWon=-1,campNext=-1;

function openCamp(won,next){
  goIntro();   // the finished board goes, and the title's music comes back
  campWon=won;campNext=next;
  mapTheme=CAMPAIGN_LEVELS[won].theme;   // the portraits in the set they fought in, as on a briefing
  const news=chapterOf(next)!==chapterOf(won),c=chapterOf(next),ch=CAMPAIGN_CHAPTERS[c];
  document.getElementById('camp-title').textContent=news?'Chapter '+(c+1)+': '+ch.name:'The King’s Camp';
  document.getElementById('camp-chapter').textContent=news?ch.desc:'';
  document.getElementById('camp-scene').innerHTML=campScene();
  document.getElementById('camp-next').innerHTML='▶ '+levelLabel(next)+' · '+CAMPAIGN_LEVELS[next].name;
  drawCamp(document.getElementById('camp-story'),won);
  renderCampPoints();
  document.getElementById('camp').classList.add('show');
  fitCamp();
  document.getElementById('camp-box').scrollTop=0;
}
function drawCamp(box,won){
  const at=CAMPS[won]||CAMP_ANY;
  box.innerHTML='<div class="camp-where">'+at.where+'</div>'+storyLines(at.say);
}
// as tall as the longest talk (js/utils/fit-size.js)
function fitCamp(){keepSize(document.getElementById('camp-story'),'',[...Object.keys(CAMPS),-1],drawCamp);}
// the points left, and whether one of the skills can be had for them; again when the skill tree closes
function renderCampPoints(){
  const n=skillPointsLeft(),open=skillsOpen(),can=open&&SKILL_TREE.some(b=>b.skills.some((s,k)=>!skillBlock(b,k)));
  document.getElementById('camp-points').innerHTML=!open?'You have <b>'+pointsText(n)+'</b> saved. '+skillsShutText()+'.':can?'You have <b>'+pointsText(n)+'</b> to spend. A good time to learn something.'
    :n?'You have <b>'+pointsText(n)+'</b>, not enough for a new skill yet.':'Your skill points are all spent.';
  const b=document.getElementById('camp-skills');
  b.style.display=open?'':'none';
  b.classList.toggle('primary',can);b.classList.toggle('secondary',!can);
  const go=document.getElementById('camp-next');
  go.classList.toggle('primary',!can);go.classList.toggle('secondary',can);
  campGuide();
}
function campGo(){closeMenu('camp');showBriefing(campNext);}
function campStages(){closeMenu('camp');chapterOpen=chapterOf(campNext);showCampaignSelect();}
// the fire, with the three of them around it
function campScene(){
  const who=(type,px)=>'<span class="camp-who">'+pieceSVG(type,'w',mapTheme,px,true)+'</span>';
  return who('king',58)+who('bishop',52)
    +'<svg class="camp-fire" viewBox="0 0 60 60" width="60" height="60" aria-hidden="true"><ellipse cx="30" cy="50" rx="26" ry="7" fill="#FFB347" opacity=".25"/>'
    +'<g class="camp-flame"><path d="M30 8 C40 20 46 28 42 40 A13 11 0 0 1 18 40 C14 30 24 26 30 8 Z" fill="#E8622A" stroke="#3A1808" stroke-width="2.4" stroke-linejoin="round"/>'
    +'<path d="M30 25 C36 32 37 37 35 42 A6 5.5 0 0 1 25 42 C23 36 28 34 30 25 Z" fill="#FFD75A"/></g>'
    +'<path d="M12 46 L48 54 M48 46 L12 54" stroke="#3A2614" stroke-width="8" stroke-linecap="round"/><path d="M12 46 L48 54 M48 46 L12 54" stroke="#8A5A2E" stroke-width="4.5" stroke-linecap="round"/></svg>'
    +who('pip',48);
}
