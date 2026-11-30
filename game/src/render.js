// All canvas drawing for Ember Clash: the sunset dojo stage, the three
// fighters (distinct silhouettes and colours), particles, HUD and menus.
'use strict';

const Renderer = (function () {
  const W = 960, H = 540, GROUND = 462;

  function drawStage(ctx, t, shakeX, shakeY) {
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
    // Sun.
    const sunX = 480, sunY = 300;
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 150);
    glow.addColorStop(0, 'rgba(255,236,170,0.95)');
    glow.addColorStop(0.35, 'rgba(255,170,90,0.55)');
    glow.addColorStop(1, 'rgba(255,120,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
    ctx.fillStyle = '#ffdf8a';
    ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
    // Far mountains (parallax layer 1) and nearer hills (layer 2).
    ctx.fillStyle = '#5a3a6e';
    ctx.beginPath();
    ctx.moveTo(-20, GROUND);
    ctx.lineTo(140, 330); ctx.lineTo(300, 410); ctx.lineTo(470, 320);
    ctx.lineTo(640, 415); ctx.lineTo(820, 335); ctx.lineTo(980, 420);
    ctx.lineTo(980, GROUND); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2350';
    ctx.beginPath();
    ctx.moveTo(-20, GROUND);
    ctx.lineTo(180, 395); ctx.lineTo(420, 440); ctx.lineTo(660, 390);
    ctx.lineTo(980, 445); ctx.lineTo(980, GROUND); ctx.closePath(); ctx.fill();
    // Torii gate silhouette on the left, lantern on the right.
    ctx.fillStyle = '#241428';
    ctx.fillRect(52, 300, 14, 162);
    ctx.fillRect(168, 300, 14, 162);
    ctx.fillRect(34, 288, 164, 14);
    ctx.fillRect(48, 316, 136, 9);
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

  function drawFighter(ctx, f, t) {
    const def = f.def;
    const x = f.x, groundY = GROUND;
    const y = f.y; // y is the fighter's feet position
    const facing = f.facing;
    const h = def.height, w = def.width;
    const bob = f.state === 'idle' ? Math.sin(t / 300 + f.slot) * 2 : 0;
    const crouch = f.state === 'block' ? 8 : 0;
    ctx.save();
    ctx.translate(x, y + bob + crouch);
    ctx.scale(facing, 1);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, -bob - crouch, w * 0.75, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    const flash = f.flash > 0;
    const body = flash ? '#ffffff' : def.color;
    const dark = flash ? '#dddddd' : def.dark;
    const air = f.y < GROUND - 2;
    const legSwing = f.state === 'walk' ? Math.sin(t / 90) * 8 : 0;
    const lunge = f.attack ? Math.min(1, f.attack.frame / 4) * (f.attack.kind === 'special' && def.special.kind === 'dash' ? 16 : 8) : 0;
    // Legs.
    ctx.fillStyle = dark;
    ctx.fillRect(-w / 2 + 3 + legSwing * 0.4, -34, 9, 34);
    ctx.fillRect(w / 2 - 12 - legSwing * 0.4, -34, 9, 34);
    if (def.silhouette === 'bulky') {
      // Wide torso, big arms, headband.
      ctx.fillStyle = body;
      ctx.fillRect(-w / 2 - 4, -78, w + 8, 48);
      ctx.fillStyle = dark;
      ctx.fillRect(-w / 2 - 12, -74, 12, 40);
      ctx.fillRect(w / 2, -74 + lunge * 0.4, 30 + lunge, 13);
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(4, -90, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = def.accent;
      ctx.fillRect(-11, -102, 30, 6);
    } else if (def.silhouette === 'hooded') {
      // Cloak triangle, hood, glowing staff hand.
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 6, -8); ctx.lineTo(0, -h - 4); ctx.lineTo(w / 2 + 6, -8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(2, -h + 12, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(2, -h + 12, 13, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = def.accent;
      ctx.beginPath(); ctx.arc(6, -h + 12, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(w / 2 + 2, -70); ctx.lineTo(w / 2 + 16 + lunge, -96); ctx.stroke();
      ctx.fillStyle = def.accent;
      ctx.beginPath(); ctx.arc(w / 2 + 16 + lunge, -98, 5, 0, Math.PI * 2); ctx.fill();
    } else {
      // Slim striker: headband tails, extended punch arm.
      ctx.fillStyle = body;
      ctx.fillRect(-w / 2, -h + 14, w, 52);
      ctx.fillStyle = dark;
      ctx.fillRect(-w / 2 - 8, -h + 20, 10, 34);
      ctx.fillRect(w / 2 - 2, -h + 20 + lunge * 0.3, 26 + lunge, 11);
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(2, -h + 4, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = def.accent;
      ctx.fillRect(-11, -h - 6, 26, 5);
      ctx.fillRect(-18, -h - 2, 8, 18 + Math.sin(t / 120) * 4);
    }
    // Blocking guard shimmer.
    if (f.state === 'block') {
      ctx.strokeStyle = 'rgba(125,249,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(w / 2 + 8, -52, 26, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    }
    ctx.restore();
    // Attack arc / projectile origin marker is drawn by drawEffects.
  }

  function drawProjectiles(ctx, list) {
    for (const p of list) {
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
  }

  function drawEffects(ctx, sparks, floats) {
    for (const s of sparks) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? s.size : s.size * 0.35;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.textAlign = 'center';
    for (const fl of floats) {
      ctx.globalAlpha = Math.max(0, fl.life / 40);
      ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
  }

  function bar(ctx, x, y, w, h, frac, color, flip) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#3a0d0d';
    ctx.fillRect(x, y, w, h);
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

  function drawHUD(ctx, game) {
    const a = game.fighters[0], b = game.fighters[1];
    ctx.textAlign = 'left';
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffe9c9';
    ctx.fillText(a.def.name, 24, 30);
    ctx.fillText(a.def.title, 24, 52);
    ctx.textAlign = 'right';
    ctx.fillText(b.def.name, W - 24, 30);
    ctx.fillText(b.def.title, W - 24, 52);
    bar(ctx, 24, 58, 380, 20, a.hp / a.def.hp, a.def.color, false);
    bar(ctx, W - 404, 58, 380, 20, b.hp / b.def.hp, b.def.color, true);
    // Round pips.
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < game.wins[0] ? '#ffe066' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(40 + i * 26, 96, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < game.wins[1] ? '#ffe066' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(W - 40 - i * 26, 96, 9, 0, Math.PI * 2); ctx.fill();
    }
    // Timer.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1a0e14';
    ctx.fillRect(W / 2 - 42, 44, 84, 48);
    ctx.strokeStyle = '#ffe9c9';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 42, 44, 84, 48);
    ctx.fillStyle = '#ffe9c9';
    ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
    ctx.fillText(String(Math.max(0, Math.ceil(game.timer / 60))), W / 2, 80);
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffd23c';
    ctx.fillText('ROUND ' + game.round, W / 2, 110);
    // Special cooldown meters.
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = a.specialCooldown <= 0 ? '#7df9ff' : '#8a7a6a';
    ctx.fillText('SPC ' + (a.specialCooldown <= 0 ? 'READY' : Math.ceil(a.specialCooldown / 60) + 's'), 24, 128);
    ctx.textAlign = 'right';
    ctx.fillStyle = b.specialCooldown <= 0 ? '#7df9ff' : '#8a7a6a';
    ctx.fillText('SPC ' + (b.specialCooldown <= 0 ? 'READY' : Math.ceil(b.specialCooldown / 60) + 's'), W - 24, 128);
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
