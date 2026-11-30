// WebAudio impact sounds for Ember Clash. Everything is synthesised with
// oscillators and noise — no audio files, no network.
'use strict';

const SoundFX = (function () {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, low) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = low || 900;
    const g = c.createGain();
    g.gain.setValueAtTime(vol || 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    hit(light) { noise(0.09, light ? 0.2 : 0.32, light ? 1400 : 700); tone(light ? 220 : 140, 0.1, 'square', 0.14, 60); },
    block() { tone(520, 0.07, 'triangle', 0.12, 380); noise(0.05, 0.1, 2400); },
    whiff() { noise(0.06, 0.08, 1800); },
    jump() { tone(300, 0.12, 'sine', 0.08, 620); },
    special() { tone(180, 0.25, 'sawtooth', 0.14, 720); noise(0.18, 0.12, 2600); },
    ko() { tone(90, 0.5, 'sawtooth', 0.2, 40); noise(0.4, 0.3, 500); },
    select() { tone(660, 0.08, 'triangle', 0.12, 880); },
    round() { tone(440, 0.12, 'square', 0.12); setTimeout(() => tone(660, 0.2, 'square', 0.12), 110); },
  };
})();
