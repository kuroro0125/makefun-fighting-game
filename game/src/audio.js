// WebAudio impact sounds for Ember Clash. Everything is synthesised with
// oscillators and noise — no audio files, no network.
'use strict';

const SoundFX = (function () {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;
  let musicBus = null;

  // ±10–15% random detune so repeated hits don't sound identical.
  function detune() { return 0.87 + Math.random() * 0.26; }

  // Quiet looping music bed: Am – F – C – G, a low root on each bar and a
  // soft triangle arpeggio over it. Subtle on purpose (vol ~0.03–0.05).
  const MUSIC_CHORDS = [
    [110.0, 220.0, 261.6, 329.6],
    [87.3, 174.6, 220.0, 261.6],
    [130.8, 261.6, 329.6, 392.0],
    [98.0, 196.0, 246.9, 293.7],
  ];
  function musicNote(freq, dur, vol, type) {
    if (!ctx || muted || !musicBus) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(musicBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function musicTick() {
    if (!ctx || muted) return;
    const chord = MUSIC_CHORDS[Math.floor(musicStep / 8) % MUSIC_CHORDS.length];
    if (musicStep % 8 === 0) musicNote(chord[0] / 2, 0.9, 0.05, 'sine');
    musicNote(chord[1 + (musicStep % 3)], 0.22, 0.028, 'triangle');
    musicStep++;
  }
  function startMusic() {
    const c = ensure();
    if (!c || musicTimer) return;
    musicBus = c.createGain();
    musicBus.gain.value = muted ? 0 : 1;
    musicBus.connect(c.destination);
    musicTimer = setInterval(musicTick, 240);
  }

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
    unlock() { ensure(); startMusic(); },
    toggleMute() {
      muted = !muted;
      if (musicBus) musicBus.gain.value = muted ? 0 : 1;
      return muted;
    },
    hit(light) { noise(0.09, light ? 0.2 : 0.32, (light ? 1400 : 700) * detune()); tone((light ? 220 : 140) * detune(), 0.1, 'square', 0.14, 60); },
    block() { tone(520 * detune(), 0.07, 'triangle', 0.12, 380); noise(0.05, 0.1, 2400 * detune()); },
    whiff() { noise(0.06, 0.08, 1800 * detune()); },
    // Bruno's slam: a lower, heavier thud than a normal hit.
    slam() { noise(0.18, 0.3, 300); tone(70, 0.22, 'sine', 0.22, 35); },
    // Short KO / win jingle on the match-end screen.
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.13), i * 110));
    },
    jump() { tone(300, 0.12, 'sine', 0.08, 620); },
    special() { tone(180, 0.25, 'sawtooth', 0.14, 720); noise(0.18, 0.12, 2600); },
    ko() { tone(90, 0.5, 'sawtooth', 0.2, 40); noise(0.4, 0.3, 500); },
    select() { tone(660, 0.08, 'triangle', 0.12, 880); },
    round() { tone(440, 0.12, 'square', 0.12); setTimeout(() => tone(660, 0.2, 'square', 0.12), 110); },
  };
})();
