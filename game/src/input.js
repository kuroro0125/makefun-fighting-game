// Keyboard + touch input for Ember Clash. Two fighters share one keyboard;
// touch buttons drive player 1 on phones.
'use strict';

const Input = (function () {
  const keys = {};
  const pressed = {}; // edge-triggered, consumed once per frame

  const P1_MAP = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', attack: 'KeyF', special: 'KeyG' };
  const P2_MAP = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', attack: 'KeyK', special: 'KeyL' };

  function codeFor(player, action) {
    return (player === 0 ? P1_MAP : P2_MAP)[action];
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed[e.code] = true;
    keys[e.code] = true;
    SoundFX.unlock();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  // Touch buttons: each button maps to a P1 action. Pointer events keep the
  // button "held" until release, so holding left walks and tapping attacks.
  const touchHeld = {};
  const touchPressed = {};
  function bindTouch() {
    document.querySelectorAll('#touch button').forEach((btn) => {
      const action = btn.dataset.k;
      const down = (e) => {
        e.preventDefault();
        SoundFX.unlock();
        touchHeld[action] = true;
        touchPressed[action] = true;
        btn.classList.add('held');
      };
      const up = (e) => {
        e.preventDefault();
        touchHeld[action] = false;
        btn.classList.remove('held');
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  function held(player, action) {
    if (player === 0 && touchHeld[action]) return true;
    return !!keys[codeFor(player, action)];
  }

  function wasPressed(player, action) {
    if (player === 0 && touchPressed[action]) return true;
    return !!pressed[codeFor(player, action)];
  }

  function anyPressed(codes) {
    return codes.some((c) => !!pressed[c]);
  }

  function endFrame() {
    for (const k in pressed) pressed[k] = false;
    for (const k in touchPressed) touchPressed[k] = false;
  }

  // Blocking = holding AWAY from the opponent, or holding the BLK touch
  // button (player 1 on phones).
  function blocking(player, facing) {
    if (player === 0 && touchHeld['block']) return true;
    const away = facing === 1 ? 'left' : 'right';
    return held(player, away);
  }

  return { bindTouch, held, wasPressed, anyPressed, endFrame, blocking, keys };
})();
