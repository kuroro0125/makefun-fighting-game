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
  EmberGame.start();
})();
