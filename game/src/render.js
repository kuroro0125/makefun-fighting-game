// All canvas drawing for Ember Clash: the sunset dojo stage, the three
// fighters (distinct silhouettes, weapons and poses), per-move effects,
// particles, HUD and menus.
'use strict';

const Renderer = (function () {
  const W = 960, H = 540, GROUND = 462;

  function drawStage(ctx, t, shakeX, shakeY, midX) {
    ctx.save();
    ctx.translate(shakeX, shakeY);
    // Sky: dusk gradient.
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, '#2b1055');
    sky.addColorStop(0.45, '#7597de');
    sky.addColorStop(0.75, '#ff9a5a');
    sky.addColorStop(1, '#ff6b6b');
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, W + 40, GROUND + 20);
    // Sun, gently bobbing.
    const sunX = 480, sunY = 300 + Math.sin(t / 3000) * 4;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 150);
    glow.addColorStop(0, 'rgba(255,236,170,0.95)');
    glow.addColorStop(0.35, 'rgba(255,170,90,0.55)');
    glow.addColorStop(1, 'rgba(255,120,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
    ctx.fillStyle = '#ffdf8a';
    ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,220,200,0.16)';
    for (let i = 0; i < 3; i++) {
      const cx = ((t / 60 + i * 380) % 1150) - 90;
      const cy = 90 + i * 52;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 64, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40, cy + 6, 44, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Parallax: the ridges drift slowly with time and with the fighters'
    // midpoint, so the stage feels deeper than a flat backdrop.
    const drift = midX === undefined ? 0 : (midX - W / 2) / (W / 2);
    const sway = Math.sin(t / 6000) * 6;
    ctx.save();
    ctx.translate(-drift * 14 + sway, 0);
    ctx.fillStyle = '#5a3a6e';
    ctx.beginPath();
    ctx.moveTo(-60, GROUND);
    ctx.lineTo(140, 330); ctx.lineTo(300, 410); ctx.lineTo(470, 320);
    ctx.lineTo(640, 415); ctx.lineTo(820, 335); ctx.lineTo(1020, 420);
    ctx.lineTo(1020, GROUND); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(-drift * 26 - sway * 0.6, 0);
    ctx.fillStyle = '#3a2350';
    ctx.beginPath();
    ctx.moveTo(-60, GROUND);
    ctx.lineTo(180, 395); ctx.lineTo(420, 440); ctx.lineTo(660, 390);
    ctx.lineTo(1020, 445); ctx.lineTo(1020, GROUND); ctx.closePath(); ctx.fill();
    ctx.restore();
    // Torii gate silhouette on the left, lantern on the right.
    ctx.save();
    ctx.translate(-drift * 8, 0);
    ctx.fillStyle = '#241428';
    ctx.fillRect(52, 300, 14, 162);
    ctx.fillRect(168, 300, 14, 162);
    ctx.fillRect(34, 288, 164, 14);
    ctx.fillRect(48, 316, 136, 9);
    ctx.restore();
    ctx.fillStyle = '#ff9a3c';
    ctx.fillRect(884, 392, 26, 40);
    ctx.fillStyle = '#241428';
    ctx.fillRect(880, 384, 34, 10);
    ctx.fillRect(893, 432, 8, 30);
    // Wooden floor.
    const floor = ctx.createLinearGradient(0, GROUND, 0, H);
    floor.addColorStop(0, '#7a4a2b');
    floor.addColorStop(1, '#4a2413');
    ctx.fillStyle = floor;
    ctx.fillRect(-20, GROUND, W + 40, H - GROUND + 20);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(-20, GROUND + 16 + i * 15); ctx.lineTo(W + 20, GROUND + 16 + i * 15); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(-20, GROUND, W + 40, 3);
    ctx.restore();
  }

  // One fighter, drawn in facing space (positive x = toward the opponent).
  // Each silhouette has its own body, weapon and poses: idle / walk /
  // attack / hit / block / fallen.
  function drawFighter(ctx, f, t) {
    const def = f.def;
    const x = f.x, y = f.y;
    const facing = f.facing;
    const h = def.height, w = def.width;
    const atk = f.attack;
    const total = atk ? atk.data.startup + atk.data.active + atk.data.recovery : 1;
    const active = atk && atk.frame >= atk.data.startup && atk.frame < atk.data.startup + atk.data.active;
    // ext: 0 at rest, ramps through startup, 1 while active, eases off.
    let ext = 0;
    if (atk) {
      if (atk.frame < atk.data.startup) ext = (atk.frame / atk.data.startup) * 0.6;
      else if (active) ext = 1;
      else ext = 1 - ((atk.frame - atk.data.startup - atk.data.active) / atk.data.recovery) * 0.7;
    }
    const isHit = f.state === 'hit';
    const isBlock = f.state === 'block';
    const isFallen = f.state === 'fallen';
    const isVictory = f.state === 'victory';
    const walkSwing = f.state === 'walk' ? Math.sin(t / 90 + f.slot * 2) * 9 : 0;
    const bob = f.state === 'idle' ? Math.sin(t / 300 + f.slot) * 2 : 0;
    const bounce = isVictory ? -Math.abs(Math.sin(t / 170)) * 10 : 0;
    const crouch = isBlock ? 8 : 0;
    const flash = f.flash > 0;
    const body = flash ? '#ffffff' : def.color;
    const dark = flash ? '#dddddd' : def.dark;
    // Per-side palette tint: P2 wears a hot-pink accent (set by the
    // engine) instead of the fighter's own, so a mirror match stays
    // readable. Match-end copies may also carry a scale (fallen loser).
    const accent = f.tint || def.accent;
    const sc = f.scale || 1;

    ctx.save();
    ctx.translate(x, y + bob + crouch + bounce);
    ctx.scale(facing * sc, sc);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, -bob - crouch - bounce, w * 0.75, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isFallen) {
      // Lying flat on the floor, head toward the winner (+x in facing
      // space): two legs, torso, a flopped arm, head with headband and a
      // dizzy star — a recognisable body, not a grey bar.
      ctx.rotate(0.05);
      if (f.bigFall) {
        // Warm halo behind the body so the loser reads at a glance.
        const hg = ctx.createRadialGradient(0, -12, 4, 0, -12, h * 0.62);
        hg.addColorStop(0, 'rgba(255,224,102,0.30)');
        hg.addColorStop(1, 'rgba(255,224,102,0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(0, -12, h * 0.62, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = dark; // legs, stretched out
      ctx.fillRect(-h * 0.74, -13, h * 0.36, 7);
      ctx.fillRect(-h * 0.74, -4, h * 0.36, 7);
      ctx.fillStyle = body; // torso
      ctx.fillRect(-h * 0.40, -16, h * 0.74, 16);
      if (f.bigFall) {
        // Contrasting outline on the torso.
        ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3;
        ctx.strokeRect(-h * 0.40, -16, h * 0.74, 16);
      }
      ctx.fillStyle = accent; // belt
      ctx.fillRect(-h * 0.40, -6, h * 0.74, 4);
      ctx.fillStyle = dark; // arm flopped up from the chest
      ctx.fillRect(h * 0.02, -28, 7, 14);
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(h * 0.05, -30, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = body; // head
      ctx.beginPath(); ctx.arc(h * 0.44, -8, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = accent; // headband
      ctx.fillRect(h * 0.44 - 13, -20, 26, 5);
      ctx.fillStyle = '#1a0e14'; // closed eye
      ctx.fillRect(h * 0.44 - 2, -11, 8, 2);
      ctx.fillStyle = '#ffe066'; // dizzy star above the head
      ctx.beginPath();
      ctx.arc(h * 0.44 + 2, -28, f.bigFall ? 7 : 4, 0, Math.PI * 2); ctx.fill();
      if (f.bigFall) {
        // Two more large stars circling the head.
        ctx.beginPath(); ctx.arc(h * 0.44 - 16, -36, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(h * 0.44 + 24, -38, 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (isHit) ctx.rotate(-0.16); // knocked backward
    if (isBlock) ctx.rotate(0.05);

    if (def.silhouette === 'bulky') {
      // BRUNO — wide torso, huge shoulders, oversized fists.
      const slam = atk && atk.specKind === 'slam';
      const armUp = isVictory || (slam && atk.frame < atk.data.startup) ? 1 : 0;
      const armDown = slam && active ? 1 : 0;
      ctx.fillStyle = dark; // thick legs
      ctx.fillRect(-w / 2 + 4 + walkSwing * 0.4, -34, 13, 34);
      ctx.fillRect(w / 2 - 17 - walkSwing * 0.4, -34, 13, 34);
      ctx.fillStyle = body; // wide torso
      ctx.fillRect(-w / 2 - 4, -80, w + 8, 48);
      ctx.fillStyle = dark; // belt
      ctx.fillRect(-w / 2 - 4, -40, w + 8, 7);
      ctx.fillStyle = body; // huge shoulders
      ctx.beginPath(); ctx.arc(-w / 2 - 2, -74, 15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w / 2 + 2, -74, 15, 0, Math.PI * 2); ctx.fill();
      // Back arm + fist.
      ctx.fillStyle = dark;
      ctx.fillRect(-w / 2 - 14, -72, 13, 38);
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(-w / 2 - 8, -30, 11, 0, Math.PI * 2); ctx.fill();
      // Front arm: raised overhead while the slam winds up, crashing down
      // on the active frames, extended on a jab.
      ctx.fillStyle = dark;
      if (armUp) {
        ctx.fillRect(w / 2 - 2, -118, 13, 46);
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.arc(w / 2 + 4, -122, 13, 0, Math.PI * 2); ctx.fill();
      } else if (armDown) {
        ctx.fillRect(w / 2 - 2, -52, 13, 50);
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.arc(w / 2 + 4, 2, 14, 0, Math.PI * 2); ctx.fill();
        // Ground cracks where the fists land.
        ctx.strokeStyle = 'rgba(20,8,6,0.85)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) {
          const cx0 = w / 2 + 16 + i * 16;
          ctx.beginPath();
          ctx.moveTo(cx0, 0);
          ctx.lineTo(cx0 + 12, 10 + i * 3);
          ctx.lineTo(cx0 + 26, 6 + i * 4);
          ctx.stroke();
        }
      } else {
        ctx.fillRect(w / 2 - 2, -72 + ext * 4, 26 + ext * 22, 14);
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.arc(w / 2 + 26 + ext * 22, -65 + ext * 4, 13, 0, Math.PI * 2); ctx.fill();
      }
      // Head + headband.
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(4, -92, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(-11, -104, 30, 6);
    } else if (def.silhouette === 'hooded') {
      // VEX — cloak, hood, staff with a glowing orb, wisp trail.
      const sway = Math.sin(t / 240 + f.slot) * 3;
      const thrust = isVictory ? 1 : ext; // staff raised high on victory
      // Wisp trail drifting behind her.
      for (let i = 0; i < 3; i++) {
        const wy = -58 - i * 14 + Math.sin(t / 200 + i * 2) * 5;
        const wx = -w / 2 - 8 - i * 14 - (f.state === 'walk' ? walkSwing * 0.3 : 0);
        ctx.globalAlpha = 0.55 - i * 0.15;
        ctx.fillStyle = accent;
        ctx.beginPath(); ctx.arc(wx, wy, 6 - i, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Cloak: flares when hit, sways when idle.
      ctx.fillStyle = body;
      ctx.beginPath();
      const flare = isHit ? 10 : 0;
      ctx.moveTo(-w / 2 - 6 - flare, -6);
      ctx.lineTo(sway * 0.4, -h - 4);
      ctx.lineTo(w / 2 + 6 + flare, -6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark; // cloak hem
      ctx.fillRect(-w / 2 - 6 - flare, -12, w + 12 + flare * 2, 7);
      // Hood + glowing eyes.
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(2, -h + 12, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(2, -h + 12, 13, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(-1, -h + 12, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(6, -h + 12, 2.4, 0, Math.PI * 2); ctx.fill();
      // Staff: vertical at rest, thrust forward on attack, orb flares.
      const sx0 = w / 2 + 4 + thrust * 18, sy0 = -66 + thrust * 10;
      const sx1 = w / 2 + 12 + thrust * 26, sy1 = -98 + thrust * 26;
      ctx.strokeStyle = dark;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(sx0, sy0 + 26); ctx.lineTo(sx1, sy1); ctx.stroke();
      const orbR = 5 + thrust * 4 + (active ? 3 : 0);
      const og = ctx.createRadialGradient(sx1, sy1, 1, sx1, sy1, orbR + 8);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.4, accent);
      og.addColorStop(1, 'rgba(125,249,255,0)');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(sx1, sy1, orbR + 8, 0, Math.PI * 2); ctx.fill();
    } else {
      // KIRA — slim striker with a katana.
      const reach = 26 + ext * 24;
      ctx.fillStyle = dark; // slim legs
      ctx.fillRect(-w / 2 + 5 + walkSwing * 0.4, -34, 8, 34);
      ctx.fillRect(w / 2 - 13 - walkSwing * 0.4, -34, 8, 34);
      ctx.fillStyle = body; // narrow torso
      ctx.fillRect(-w / 2 + 4, -h + 14, w - 8, 50);
      ctx.fillStyle = accent; // sash
      ctx.fillRect(-w / 2 + 4, -46, w - 8, 5);
      // Back arm.
      ctx.fillStyle = dark;
      ctx.fillRect(-w / 2 - 6, -h + 22, 10, 32);
      if (isVictory) {
        // Victory: front arm raised high, katana pointing at the sky,
        // with a sparkle above the blade.
        ctx.fillStyle = dark;
        ctx.fillRect(w / 2 - 2, -h - 4, 10, 30);
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.arc(w / 2 + 3, -h - 8, 6, 0, Math.PI * 2); ctx.fill();
        const hx = w / 2 + 3, hy = -h - 8;
        ctx.strokeStyle = '#f4f8ff';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 10, hy - 50); ctx.stroke();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(hx - 2, hy + 8); ctx.lineTo(hx, hy); ctx.stroke();
        ctx.fillStyle = '#ffe066';
        ctx.beginPath(); ctx.arc(hx + 12, hy - 56, 4, 0, Math.PI * 2); ctx.fill();
      } else {
        // Front arm + fist, extended on attack.
        ctx.fillStyle = dark;
        ctx.fillRect(w / 2 - 4, -h + 22 + ext * 2, reach, 10);
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.arc(w / 2 - 4 + reach, -h + 27 + ext * 2, 6, 0, Math.PI * 2); ctx.fill();
        // Katana in the front hand: held low at rest, sweeping up through
        // the active frames. Blade angle swings with the attack.
        const hx = w / 2 - 4 + reach, hy = -h + 27 + ext * 2;
        const ang = atk ? (-1.1 + (atk.frame / total) * 2.0) : -0.5;
        const bx = hx + Math.cos(ang) * 46, by = hy + Math.sin(ang) * 46;
        ctx.strokeStyle = '#f4f8ff';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(bx, by); ctx.stroke();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(hx - Math.cos(ang) * 8, hy - Math.sin(ang) * 8); ctx.lineTo(hx, hy); ctx.stroke();
        // Slash arc while the blade is active.
        if (active) {
          ctx.strokeStyle = 'rgba(255,224,102,0.9)';
          ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(hx - 6, hy + 6, 56, -1.3, 0.7); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(hx - 6, hy + 6, 46, -1.1, 0.5); ctx.stroke();
        }
      }
      // Head + headband with fluttering tails.
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(2, -h + 4, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(-11, -h - 6, 26, 5);
      ctx.fillRect(-18, -h - 2, 8, 18 + Math.sin(t / 120) * 4);
    }
    // Guard stance: arms up in front + a bright cyan shield.
    if (isBlock) {
      ctx.strokeStyle = dark;
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(2, -58); ctx.lineTo(w / 2 + 10, -78); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, -48); ctx.lineTo(w / 2 + 12, -34); ctx.stroke();
      ctx.fillStyle = 'rgba(125,249,255,0.30)';
      ctx.strokeStyle = 'rgba(125,249,255,0.95)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(w / 2 + 14, -54, 30, -Math.PI / 2 - 0.5, Math.PI / 2 + 0.5); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w / 2 + 14, -84);
      ctx.arc(w / 2 + 14, -54, 30, -Math.PI / 2 - 0.5, Math.PI / 2 + 0.5);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawProjectiles(ctx, list) {
    for (const p of list) {
      // Fading wisp trail behind the travelling bolt.
      for (let i = 4; i >= 1; i--) {
        ctx.globalAlpha = 0.28 - i * 0.05;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x - p.vx * i * 3, p.y, 12 - i * 1.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, p.color);
      g.addColorStop(1, 'rgba(180,90,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // Per-move hit effects. spark.kind: 'slash' | 'shock' | 'wisp' |
  // 'guard' | 'star'. Damage floats are large with a dark outline: hits in
  // warm orange (#ffb03c), chip in cyan (#7df9ff).
  function drawEffects(ctx, sparks, floats) {
    for (const s of sparks) {
      const lifeFrac = Math.max(0, s.life / s.maxLife);
      const kind = s.kind || 'star';
      ctx.save();
      ctx.translate(s.x, s.y);
      if (kind === 'slash') {
        ctx.rotate(s.rot || 0);
        ctx.globalAlpha = lifeFrac;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(0, 0, s.size, -1.4, 0.8); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, s.size * 0.78, -1.2, 0.6); ctx.stroke();
      } else if (kind === 'shock') {
        const prog = 1 - lifeFrac;
        const r = 8 + prog * s.size * 1.7;
        ctx.globalAlpha = Math.max(0, 1 - prog);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.6, r * 0.18, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (kind === 'wisp') {
        ctx.globalAlpha = lifeFrac;
        const g = ctx.createRadialGradient(0, 0, 1, 0, 0, s.size);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.4, s.color);
        g.addColorStop(1, 'rgba(180,90,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, s.size, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = s.color;
        for (let i = 0; i < 3; i++) {
          ctx.globalAlpha = lifeFrac * (0.5 - i * 0.12);
          ctx.beginPath(); ctx.arc(-12 - i * 10, (i - 1) * 7, 5 - i, 0, Math.PI * 2); ctx.fill();
        }
      } else if (kind === 'guard') {
        ctx.globalAlpha = lifeFrac;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, s.size * (1.4 - lifeFrac * 0.4), 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.rotate(s.rot || 0);
        ctx.globalAlpha = lifeFrac;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const r = i % 2 === 0 ? s.size : s.size * 0.35;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const fl of floats) {
      // Full opacity for the first ~25 frames, then a fast fade; a small
      // scale-pop on spawn; a thicker dark outline so the number reads
      // against the bright sun and mountains.
      const age = (fl.maxLife || 40) - fl.life;
      const scale = age < 6 ? 1 + 0.35 * (1 - age / 6) : 1;
      ctx.save();
      ctx.translate(fl.x, fl.y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = fl.life > 15 ? 1 : Math.max(0, fl.life / 15);
      ctx.font = 'bold 28px "Trebuchet MS", sans-serif';
      ctx.lineWidth = 9;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1a0e14';
      ctx.strokeText(fl.text, 0, 0);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function bar(ctx, x, y, w, h, frac, color, flip, ghostFrac) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#3a0d0d';
    ctx.fillRect(x, y, w, h);
    // Ghost drain: a pale trailing bar shows where the health was a
    // moment ago, so damage reads as a drain instead of a snap.
    const gf = ghostFrac === undefined ? frac : ghostFrac;
    if (gf > frac) {
      const gw = Math.max(0, w * gf);
      ctx.fillStyle = 'rgba(255,233,201,0.9)';
      if (flip) ctx.fillRect(x + w - gw, y, gw, h);
      else ctx.fillRect(x, y, gw, h);
    }
    const fw = Math.max(0, w * frac);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, color);
    grad.addColorStop(1, '#ffe066');
    ctx.fillStyle = grad;
    if (flip) ctx.fillRect(x + w - fw, y, fw, h);
    else ctx.fillRect(x, y, fw, h);
    ctx.strokeStyle = '#ffe9c9';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);
  }

  // Thin cooldown bar under a health bar: fills as the special recharges.
  function cooldownBar(ctx, x, y, w, f, flip) {
    const frac = f.specialCooldown <= 0 ? 1 : 1 - f.specialCooldown / f.def.special.cooldown;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x - 1, y - 1, w + 2, 10);
    ctx.fillStyle = '#12222e';
    ctx.fillRect(x, y, w, 8);
    const fw = Math.max(0, w * Math.min(1, Math.max(0, frac)));
    ctx.fillStyle = f.specialCooldown <= 0 ? '#7df9ff' : '#2fa8c4';
    if (flip) ctx.fillRect(x + w - fw, y, fw, 8);
    else ctx.fillRect(x, y, fw, 8);
    ctx.strokeStyle = 'rgba(255,233,201,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 1, y - 1, w + 2, 10);
  }

  function drawHUD(ctx, game) {
    const a = game.fighters[0], b = game.fighters[1];
    ctx.textAlign = 'left';
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText(a.def.name, 24, 30);
    ctx.font = '15px "Trebuchet MS", sans-serif';
    ctx.fillText(a.def.title, 24, 50);
    ctx.textAlign = 'right';
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillText(b.def.name, W - 24, 30);
    ctx.font = '15px "Trebuchet MS", sans-serif';
    ctx.fillText(b.def.title, W - 24, 50);
    bar(ctx, 24, 58, 380, 20, a.hp / a.def.hp, a.def.color, false, a.ghostHp / a.def.hp);
    bar(ctx, W - 404, 58, 380, 20, b.hp / b.def.hp, b.def.color, true, b.ghostHp / b.def.hp);
    // Special cooldown as a real bar under each health bar.
    cooldownBar(ctx, 24, 82, 380, a, false);
    cooldownBar(ctx, W - 404, 82, 380, b, true);
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7df9ff';
    ctx.fillText(a.specialCooldown <= 0 ? 'SPC READY' : 'SPC ' + a.def.special.name.toUpperCase(), 24, 106);
    ctx.textAlign = 'right';
    ctx.fillText(b.specialCooldown <= 0 ? 'SPC READY' : 'SPC ' + b.def.special.name.toUpperCase(), W - 24, 106);
    // Round pips.
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < game.wins[0] ? '#ffe066' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(40 + i * 26, 122, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < game.wins[1] ? '#ffe066' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(W - 40 - i * 26, 122, 9, 0, Math.PI * 2); ctx.fill();
    }
    // Combo counter: "N HITS" under each side's pips while the link
    // window is still running.
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1a0e14';
    if (a.combo >= 2) {
      ctx.textAlign = 'left';
      ctx.strokeText(a.combo + ' HITS', 24, 150);
      ctx.fillStyle = '#ffe066';
      ctx.fillText(a.combo + ' HITS', 24, 150);
    }
    if (b.combo >= 2) {
      ctx.textAlign = 'right';
      ctx.strokeText(b.combo + ' HITS', W - 24, 150);
      ctx.fillStyle = '#ffe066';
      ctx.fillText(b.combo + ' HITS', W - 24, 150);
    }
    // Timer.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1a0e14';
    ctx.fillRect(W / 2 - 42, 44, 84, 48);
    ctx.strokeStyle = '#ffe9c9';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 42, 44, 84, 48);
    ctx.fillStyle = '#ffe9c9';
    ctx.font = 'bold 36px "Trebuchet MS", sans-serif';
    ctx.fillText(String(Math.max(0, Math.ceil(game.timer / 60))), W / 2, 80);
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffd23c';
    ctx.fillText('ROUND ' + game.round, W / 2, 110);
  }

  function centerText(ctx, text, y, size, color, outline) {
    ctx.font = 'bold ' + size + 'px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    if (outline) {
      ctx.lineWidth = 8;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1a0e14';
      ctx.strokeText(text, W / 2, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, W / 2, y);
  }

  return { W, H, GROUND, drawStage, drawFighter, drawProjectiles, drawEffects, drawHUD, centerText };
})();
