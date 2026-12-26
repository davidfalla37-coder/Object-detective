'use strict';
(()=>{
 const play='https://play.google.com/store/apps/details?id=com.objectdetective.app',canonical='https://davidfalla37-coder.github.io/Object-detective/';
 document.querySelectorAll('[data-play-source]').forEach(link=>{
  const source=link.dataset.playSource;
  if(!['hero','footer-link'].includes(source))return;
  link.href=play+'&referrer='+encodeURIComponent('utm_source=object_detective_website&utm_medium=organic&utm_campaign=mystery_challenge&utm_content='+source);
 });
 const tiles=[...document.querySelectorAll('[data-case]')],cards=tiles.map(t=>document.getElementById('case-'+t.dataset.case));
 const progress=document.getElementById('progress'),reset=document.getElementById('reset'),status=document.getElementById('share-status');
 const resolved=new Map();
 function update(){
  const count=resolved.size,correct=[...resolved.values()].filter(Boolean).length;
  progress.textContent=count===cards.length?'You got '+correct+' of '+cards.length+' right!':count+' of '+cards.length+' answered';
  reset.hidden=count===0;
 }
 cards.forEach((card,i)=>{
  const tile=tiles[i],done=card.querySelector('.done');
  tile.addEventListener('click',()=>{if(!card.open)card.showModal()});
  card.querySelector('.close-dialog').addEventListener('click',()=>card.close());
  done.addEventListener('click',()=>card.close());
  card.addEventListener('close',()=>tile.focus());
  card.querySelectorAll('[data-guess]').forEach(button=>button.addEventListener('click',()=>{
   if(resolved.has(card))return;
   const correct=button.dataset.guess===card.dataset.answer;
   resolved.set(card,correct);
   card.querySelectorAll('[data-guess]').forEach(choice=>{
    choice.disabled=true;
    if(choice.dataset.guess===card.dataset.answer)choice.classList.add('correct');
    if(choice===button&&!correct)choice.classList.add('incorrect');
   });
   const feedback=card.querySelector('.feedback');
   feedback.textContent=correct?'Correct!':'Not quite — here’s the answer.';feedback.hidden=false;
   card.querySelector('.answer').hidden=false;
   done.hidden=false;
   tile.classList.add(correct?'is-correct':'is-incorrect');
   tile.querySelector('.tile-state').textContent=correct?'Correct ✓':'Answered';
   tile.setAttribute('aria-label','Review mystery object '+(i+1)+', '+(correct?'correct':'answered'));
   update();done.focus();
  }));
 });
 reset.addEventListener('click',()=>{
  resolved.clear();
  cards.forEach((card,i)=>{
   if(card.open)card.close();
   card.querySelectorAll('[data-guess]').forEach(choice=>{choice.disabled=false;choice.classList.remove('correct','incorrect')});
   card.querySelector('.feedback').hidden=true;card.querySelector('.answer').hidden=true;card.querySelector('.done').hidden=true;
   const tile=tiles[i];tile.classList.remove('is-correct','is-incorrect');tile.querySelector('.tile-state').textContent='Guess ›';tile.setAttribute('aria-label','Guess mystery object '+(i+1));
  });
  status.textContent='';update();tiles[0].focus();
 });
 document.getElementById('share').addEventListener('click',async()=>{
  const correct=[...resolved.values()].filter(Boolean).length;
  const text=resolved.size===cards.length?'I got '+correct+'/3 on the Object Detective Challenge. Can you beat me?':'Can you name all three mystery objects in the Object Detective Challenge?';
  if(typeof navigator.share==='function'){try{await navigator.share({title:'Object Detective Challenge',text,url:canonical});status.textContent='';return}catch(error){if(error?.name==='AbortError')return}}
  if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(text+' '+canonical);status.textContent='Challenge link copied.';return}catch{}}
  status.textContent='Share this link: '+canonical;
 });
 update();
})();
