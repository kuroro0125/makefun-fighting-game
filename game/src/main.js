// Ember Clash boot: show the touch controls on coarse pointers or narrow
// screens, then hand over to the engine.
'use strict';

(function bootEmberClash() {
  function touchVisible() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return coarse || window.innerWidth < 760 || 'ontouchstart' in window;
  }
  function syncTouch() {
    document.getElementById('touch').classList.toggle('on', touchVisible());
  }
  window.addEventListener('resize', syncTouch);
  syncTouch();
  // On-screen mute / pause buttons (touch players have no M / P keys).
  // The engine hides the touch cluster outside the fight; these stay
  // available on every screen.
  const muteBtn = document.getElementById('muteBtn');
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      SoundFX.unlock();
      const m = SoundFX.toggleMute();
      muteBtn.textContent = m ? '✕' : '♪';
      muteBtn.classList.toggle('muted', m);
    });
  }
  const pauseBtn = document.getElementById('pauseBtn');
  if (pauseBtn) {
    pauseBtn.addEventListener('click', () => EmberGame.togglePause());
  }
  EmberGame.start();
})();
