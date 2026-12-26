'use strict';
(() => {
  const play = 'https://play.google.com/store/apps/details?id=com.objectdetective.app';
  const canonical = 'https://davidfalla37-coder.github.io/Object-detective/';
  // No cookies, analytics requests, photo uploads or API calls. The campaign tags
  // are sent only if a visitor clicks a Google Play link.
  document.querySelectorAll('[data-play-source]').forEach(link => {
    const source = link.dataset.playSource;
    if (!['header','hero','footer','footer-link'].includes(source)) return;
    link.href = play + '&referrer=' + encodeURIComponent('utm_source=object_detective_website&utm_medium=organic&utm_campaign=mystery_challenge&utm_content=' + source);
  });
  const cards = Array.from(document.querySelectorAll('.case'));
  const progress = document.getElementById('progress'), reset = document.getElementById('reset'), status = document.getElementById('share-status');
  const resolved = new Map();
  function update(){
    const answered = resolved.size, correct = Array.from(resolved.values()).filter(Boolean).length;
    progress.textContent = answered === cards.length ? 'You got ' + correct + ' of ' + cards.length + ' right!' : answered + ' of ' + cards.length + ' answered';
    reset.hidden = answered === 0;
  }
  cards.forEach(card => card.querySelectorAll('[data-guess]').forEach(button => button.addEventListener('click', () => {
    if (resolved.has(card)) return;
    const correct = button.dataset.guess === card.dataset.answer;
    resolved.set(card,correct);
    card.querySelectorAll('[data-guess]').forEach(choice => {
      choice.disabled = true;
      if(choice.dataset.guess === card.dataset.answer) choice.classList.add('correct');
      if(choice === button && !correct) choice.classList.add('incorrect');
    });
    const feedback = card.querySelector('.feedback');
    feedback.hidden = false; feedback.textContent = correct ? 'Correct!' : 'Not quite — here’s the answer.';
    card.querySelector('.answer').hidden = false;
    update();
  })));
  reset.addEventListener('click', () => {
    resolved.clear();
    cards.forEach(card => {
      card.querySelectorAll('[data-guess]').forEach(choice => {choice.disabled=false;choice.classList.remove('correct','incorrect');});
      card.querySelector('.feedback').hidden=true;card.querySelector('.answer').hidden=true;
    });
    status.textContent='';update();cards[0].querySelector('[data-guess]').focus();
  });
  document.getElementById('share').addEventListener('click', async () => {
    const correct = Array.from(resolved.values()).filter(Boolean).length;
    const text = resolved.size === cards.length ? 'I got '+correct+'/3 on the Object Detective Challenge. Can you beat me?' : 'Can you name all three mystery objects in the Object Detective Challenge?';
    if (typeof navigator.share === 'function') {
      try {await navigator.share({title:'Object Detective Challenge',text,url:canonical});status.textContent='';return;}
      catch(error){if(error?.name==='AbortError')return;}
    }
    if(navigator.clipboard?.writeText){
      try {await navigator.clipboard.writeText(text+' '+canonical);status.textContent='Challenge link copied. Paste it into a message or post.';return;}catch{}
    }
    // Do not pretend to copy if the browser has denied clipboard access.
    status.textContent='Share this link: '+canonical;
  });
  update();
})();
