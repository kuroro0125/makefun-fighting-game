// Ember Clash engine: game states, fighter physics, combat, rounds and
// the best-of-3 match flow. No libraries — plain canvas + requestAnimationFrame.
'use strict';

const EmberGame = (function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = 960, H = 540, GROUND = 462;
  const ROUND_TIME = 60 * 60;

  let state = 'title'; // title | select | fight | roundEnd | matchEnd
  let paused = false;
  let showHelp = false;
  let mode = 'versus'; // versus | cpu
  let cpu = null;
  let cpuInput = { left: false, right: false, jump: false, attack: false, special: false, block: false };
  let fighters = [];
  let projectiles = [];
  let sparks = [];
  let floats = [];
  let round = 1;
  let wins = [0, 0];
  let timer = ROUND_TIME;
  let introTimer = 0;
  let endTimer = 0;
  let hitstop = 0;
  let shake = 0;
  let time = 0;
  let sel = [0, 1]; // selected fighter index per player
  let selLocked = [false, false];
  let selCursor = [0, 1];
  let winner = -1;
  let lastTime = 0;
  let frozen = false; // staged screenshot renders: draw but do not advance

  function makeFighter(def, slot, x) {
    return {
      def, slot, x, y: GROUND, vx: 0, vy: 0, facing: slot === 0 ? 1 : -1,
      hp: def.hp, state: 'idle', stateTimer: 0, attack: null, hitDone: false,
      specialCooldown: 0, flash: 0, onGround: true,
    };
  }

  function startMatch() {
    fighters = [makeFighter(FIGHTERS[sel[0]], 0, 300), makeFighter(FIGHTERS[sel[1]], 1, 660)];
    projectiles = []; sparks = []; floats = [];
    round = 1; wins = [0, 0]; winner = -1;
    startRound();
    state = 'fight';
  }

  // RESTART MATCH: start a fresh best-of-3 from the match-end screen.
  // Called by the PLAY AGAIN button, the R key, and Enter.
  function restartMatch() {
    selLocked = [false, false];
    startMatch();
    SoundFX.select();
  }

  function startRound() {
    fighters[0].x = 300; fighters[1].x = 660;
    for (const f of fighters) {
      f.y = GROUND; f.vx = 0; f.vy = 0; f.hp = f.def.hp;
      f.state = 'idle'; f.attack = null; f.specialCooldown = 0; f.flash = 0;
    }
    projectiles = []; sparks = [];
    timer = ROUND_TIME;
    introTimer = 110;
    endTimer = 0;
    hitstop = 0; shake = 0;
    SoundFX.round();
  }

  function bodyBox(f) {
    return { x: f.x - f.def.width / 2, y: f.y - f.def.height, w: f.def.width, h: f.def.height };
  }

  function boxesOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function addSpark(x, y, color, size) {
    sparks.push({ x, y, color: color || '#ffe066', size: size || 26, rot: Math.random() * Math.PI, life: 14, maxLife: 14 });
  }

  function addFloat(x, y, text, color) {
    floats.push({ x, y, text, color: color || '#ffe9c9', life: 40 });
  }

  function startAttack(f, kind) {
    const spec = kind === 'special' ? f.def.special : null;
    const data = kind === 'special' ? SPECIAL_DATA[spec.kind] : LIGHT_ATTACK;
    f.attack = { kind, data, frame: 0, specKind: spec ? spec.kind : null };
    f.state = 'attack';
    f.stateTimer = 0;
    if (kind === 'special') {
      f.specialCooldown = f.def.special.cooldown;
      SoundFX.special();
    } else {
      SoundFX.whiff();
    }
    if (kind === 'special' && spec.kind === 'dash') f.vx = f.facing * 9;
    if (kind === 'special' && spec.kind === 'slam') { f.vy = -6; f.y -= 2; }
  }

  function applyHit(att, def, rawDamage, isChip) {
    const blocking = def.state === 'block' && def.onGround;
    if (blocking) {
      def.hp = Math.max(1, def.hp - (isChip ? rawDamage : LIGHT_ATTACK.chip));
      def.state = 'blockstun';
      def.stateTimer = def.attack && def.attack.kind === 'special' ? 16 : 8;
      def.vx = att.facing * 3.5;
      addSpark(def.x - att.facing * def.def.width / 2, def.y - 60, '#7df9ff', 20);
      SoundFX.block();
    } else {
      def.hp = Math.max(0, def.hp - rawDamage);
      def.state = 'hit';
      def.stateTimer = att.attack && att.attack.kind === 'special' ? 24 : 14;
      def.vx = att.facing * (5.5 / def.def.weight);
      def.flash = 8;
      addSpark(def.x - att.facing * def.def.width / 2, def.y - 62, '#ffe066', 30);
      addFloat(def.x, def.y - def.def.height - 12, '-' + rawDamage, '#ffb03c');
      hitstop = att.attack && att.attack.kind === 'special' ? 7 : 4;
      shake = att.attack && att.attack.kind === 'special' ? 9 : 5;
      SoundFX.hit(att.attack && att.attack.kind === 'special');
    }
    if (def.hp <= 0) endRound(att.slot);
  }

  function attackHitBox(f) {
    const reach = f.attack.kind === 'special' ? f.def.special.range : f.def.reach;
    const x0 = f.facing === 1 ? f.x : f.x - reach;
    return { x: x0, y: f.y - f.def.height + 8, w: reach, h: 62 };
  }

  function updateFighter(f, foe, input) {
    if (f.flash > 0) f.flash--;
    if (f.specialCooldown > 0) f.specialCooldown--;
    if (f.state === 'hit' || f.state === 'blockstun') {
      f.stateTimer--;
      if (f.stateTimer <= 0) f.state = 'idle';
    }
    const busy = f.state === 'hit' || f.state === 'blockstun' || f.state === 'attack';
    // Facing: always turn toward the opponent while free.
    if (!busy) f.facing = foe.x >= f.x ? 1 : -1;

    if (!busy && introTimer <= 0) {
      const wantBlock = input.block || Input.blocking(f.slot, f.facing);
      if (wantBlock && f.onGround) {
        f.state = 'block';
      } else {
        if (input.left) { f.vx = -f.def.speed; f.state = 'walk'; }
        else if (input.right) { f.vx = f.def.speed; f.state = 'walk'; }
        else { f.vx = 0; if (f.onGround) f.state = 'idle'; }
        if (input.jump && f.onGround) {
          f.vy = -f.def.jump; f.onGround = false; f.state = 'jump';
          SoundFX.jump();
        }
        if (input.attack && f.onGround) startAttack(f, 'light');
        else if (input.special && f.onGround && f.specialCooldown <= 0) startAttack(f, 'special');
      }
      if (f.state === 'block' && !wantBlock) f.state = 'idle';
    }

    if (f.state === 'attack' && f.attack) {
      const a = f.attack;
      a.frame++;
      const total = a.data.startup + a.data.active + a.data.recovery;
      if (a.frame >= a.data.startup && a.frame < a.data.startup + a.data.active && !f.hitDone) {
        if (boxesOverlap(attackHitBox(f), bodyBox(foe))) {
          f.hitDone = true;
          const dmg = a.kind === 'special' ? f.def.special.damage : f.def.damage;
          applyHit(f, foe, dmg, false);
          if (a.specKind === 'slam') {
            shake = 14; hitstop = 9;
            addSpark(foe.x, GROUND, '#ff5a3c', 40);
          }
        }
      }
      if (a.specKind === 'projectile' && a.frame === a.data.startup) {
        projectiles.push({
          x: f.x + f.facing * 40, y: f.y - 70, vx: f.facing * 8,
          owner: f.slot, damage: f.def.special.damage, color: f.def.special.color, life: 120,
        });
      }
      if (a.frame >= total) { f.attack = null; f.state = 'idle'; f.hitDone = false; }
    } else {
      f.hitDone = false;
    }

    // Physics.
    f.x += f.vx;
    if (!f.onGround || f.vy !== 0) {
      f.vy += 0.65;
      f.y += f.vy;
      if (f.y >= GROUND) { f.y = GROUND; f.vy = 0; f.onGround = true; if (f.state === 'jump') f.state = 'idle'; }
    }
    if (f.state === 'hit' || f.state === 'blockstun') { f.x += f.vx * 0.4; f.vx *= 0.86; }
    f.x = Math.max(40, Math.min(W - 40, f.x));
  }

  function updateProjectiles() {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += p.vx;
      p.life--;
      const foe = fighters[1 - p.owner];
      if (boxesOverlap({ x: p.x - 14, y: p.y - 14, w: 28, h: 28 }, bodyBox(foe))) {
        const fake = { facing: p.vx > 0 ? 1 : -1, slot: p.owner, attack: { kind: 'special' } };
        applyHit(fake, foe, p.damage, false);
        projectiles.splice(i, 1);
        continue;
      }
      if (p.life <= 0 || p.x < -30 || p.x > W + 30) projectiles.splice(i, 1);
    }
  }

  function endRound(winnerSlot) {
    winner = winnerSlot;
    wins[winnerSlot]++;
    state = 'roundEnd';
    endTimer = 150;
    SoundFX.ko();
    shake = 12;
    addSpark(fighters[1 - winnerSlot].x, fighters[1 - winnerSlot].y - 60, '#ff5a3c', 46);
  }

  function updateFight() {
    if (introTimer > 0) { introTimer--; return; }
    if (hitstop > 0) { hitstop--; return; }
    timer--;
    if (timer <= 0) {
      const w = fighters[0].hp === fighters[1].hp ? (fighters[0].x > fighters[1].x ? 0 : 1)
        : (fighters[0].hp > fighters[1].hp ? 0 : 1);
      endRound(w);
      return;
    }
    const in0 = {
      left: Input.held(0, 'left'), right: Input.held(0, 'right'),
      jump: Input.wasPressed(0, 'jump'), attack: Input.wasPressed(0, 'attack'),
      special: Input.wasPressed(0, 'special'), block: false,
    };
    let in1;
    if (mode === 'cpu') {
      cpu.update(fighters[1], fighters[0], cpuInput);
      in1 = {
        left: cpuInput.left, right: cpuInput.right,
        jump: cpuInput.jump, attack: cpuInput.attack, special: cpuInput.special,
        block: cpuInput.block,
      };
      // CPU edge inputs: convert held attack/special into single presses.
      if (in1.attack && fighters[1].state === 'attack') in1.attack = false;
      if (in1.special && fighters[1].state === 'attack') in1.special = false;
    } else {
      in1 = {
        left: Input.held(1, 'left'), right: Input.held(1, 'right'),
        jump: Input.wasPressed(1, 'jump'), attack: Input.wasPressed(1, 'attack'),
        special: Input.wasPressed(1, 'special'), block: false,
      };
    }
    updateFighter(fighters[0], fighters[1], in0);
    if (state !== 'fight') return;
    updateFighter(fighters[1], fighters[0], in1);
    if (state !== 'fight') return;
    // Keep fighters from walking through each other.
    const a = fighters[0], b = fighters[1];
    const minDist = (a.def.width + b.def.width) / 2 + 4;
    const dx = b.x - a.x;
    if (Math.abs(dx) < minDist && Math.abs(a.y - b.y) < 60) {
      const push = (minDist - Math.abs(dx)) / 2;
      const s = dx >= 0 ? 1 : -1;
      a.x = Math.max(40, a.x - push * s);
      b.x = Math.min(W - 40, b.x + push * s);
    }
    updateProjectiles();
    for (const s of sparks) { s.life--; s.x += (Math.random() - 0.5) * 2; }
    sparks = sparks.filter((s) => s.life > 0);
    for (const fl of floats) { fl.life--; fl.y -= 1; }
    floats = floats.filter((f) => f.life > 0);
    if (shake > 0) shake *= 0.85;
  }

  function updateRoundEnd() {
    endTimer--;
    if (shake > 0) shake *= 0.9;
    for (const s of sparks) s.life--;
    sparks = sparks.filter((s) => s.life > 0);
    if (endTimer <= 0) {
      if (wins[winner] >= 2) {
        state = 'matchEnd';
        endTimer = 0;
      } else {
        round++;
        startRound();
        state = 'fight';
      }
    }
  }

  function drawSelect(ctx) {
    Renderer.drawStage(ctx, time, 0, 0);
    Renderer.centerText(ctx, 'CHOOSE YOUR FIGHTER', 90, 44, '#ffe9c9', true);
    const cw = 250, gap = 40, total = cw * 3 + gap * 2, x0 = (W - total) / 2;
    FIGHTERS.forEach((def, i) => {
      const x = x0 + i * (cw + gap), y = 128;
      ctx.fillStyle = 'rgba(20,10,16,0.72)';
      ctx.fillRect(x, y, cw, 296);
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, cw, 296);
      // Mini portrait: reuse the fighter drawing on a fake fighter object.
      const fake = { def, x: x + cw / 2, y: 330, facing: 1, state: 'idle', slot: i, flash: 0 };
      Renderer.drawFighter(ctx, fake, time);
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
      ctx.fillStyle = def.color;
      ctx.fillText(def.name, x + cw / 2, y + 36);
      ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ffe9c9';
      ctx.fillText(def.title, x + cw / 2, y + 58);
      ctx.font = '13px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#d8c0a8';
      wrapText(ctx, def.blurb, x + cw / 2, 352, cw - 24, 17);
      ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ffd23c';
      ctx.fillText('HP ' + def.hp + '  ·  SPD ' + def.speed.toFixed(1) + '  ·  ' + def.special.name, x + cw / 2, y + 282);
      // Cursors.
      if (selCursor[0] === i) {
        ctx.strokeStyle = '#2fd4c4'; ctx.lineWidth = 5;
        ctx.strokeRect(x - 8, y - 8, cw + 16, 312);
        ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#2fd4c4';
        ctx.fillText(selLocked[0] ? 'P1 LOCKED ✓' : 'P1 ◀ ▶ + F', x + cw / 2, y + 318);
      }
      if (selCursor[1] === i) {
        ctx.strokeStyle = '#ff7a3c'; ctx.lineWidth = 5;
        ctx.strokeRect(x - 14, y - 14, cw + 28, 324);
        ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#ff7a3c';
        ctx.fillText(selLocked[1] ? 'P2 LOCKED ✓' : 'P2 ◀ ▶ + K', x + cw / 2, y + 336);
      }
    });
    Renderer.centerText(ctx, mode === 'cpu' ? 'P2 is the CPU — pick your fighter, P1!' : 'P1: A/D + F to lock in · P2: ←/→ + K to lock in', 505, 18, '#ffe9c9', false);
  }

  function wrapText(ctx, text, x, y, maxW, lh) {
    const words = text.split(' ');
    let line = '', yy = y;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += lh; }
      else line = test;
    }
    ctx.fillText(line, x, yy);
  }

  function drawTitle(ctx) {
    Renderer.drawStage(ctx, time, 0, 0);
    // Two demo fighters facing off at the edges, clear of the menu panel.
    const fa = { def: FIGHTERS[0], x: 205, y: GROUND, facing: 1, state: 'idle', slot: 0, flash: 0 };
    const fb = { def: FIGHTERS[1], x: 755, y: GROUND, facing: -1, state: 'idle', slot: 1, flash: 0 };
    Renderer.drawFighter(ctx, fa, time);
    Renderer.drawFighter(ctx, fb, time);
    Renderer.centerText(ctx, 'EMBER CLASH', 150, 84, '#ffe066', true);
    Renderer.centerText(ctx, 'A TWO-PLAYER FIGHTING GAME', 196, 24, '#ffe9c9', true);
    Renderer.centerText(ctx, 'Best of 3 rounds · 60 seconds · Block by holding back', 240, 19, '#ffd9a0', false);
    // Dark panel so the menu reads against the bright sunset.
    ctx.fillStyle = 'rgba(12,6,10,0.62)';
    ctx.fillRect(W / 2 - 260, 292, 520, 118);
    ctx.strokeStyle = 'rgba(255,233,201,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(W / 2 - 260, 292, 520, 118);
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#7df9ff';
    ctx.fillText('[1]  VS CPU (single player)', W / 2, 330);
    ctx.fillStyle = '#ff9a5a';
    ctx.fillText('[2]  2 PLAYERS — one keyboard', W / 2, 372);
    Renderer.centerText(ctx, 'Press 1 or 2 to begin', 440, 20, '#ffe9c9', false);
    Renderer.centerText(ctx, 'P1: WASD move · F punch · G special      P2: Arrows · K punch · L special', 476, 16, '#ffe9c9', false);
    Renderer.centerText(ctx, 'H help · P pause · M mute', 504, 15, '#ffe9c9', false);
  }

  function drawHelp(ctx) {
    ctx.fillStyle = 'rgba(10,5,8,0.88)';
    ctx.fillRect(0, 0, W, H);
    Renderer.centerText(ctx, 'HOW TO PLAY', 80, 40, '#ffe066', true);
    const lines = [
      'PLAYER 1 — A/D move · W jump · F punch · G special · hold A (away) to block',
      'PLAYER 2 — ←/→ move · ↑ jump · K punch · L special · hold ← (away) to block',
      'First to win 2 rounds takes the match. 60-second rounds.',
      'Blocking stops most damage (1 chip). Specials: Kira dashes, Bruno slams,',
      'Vex hurls a fire wisp. Watch the SPC meter under each health bar.',
      'Touch buttons on phones drive Player 1.',
      '',
      'ENTER start · P pause · H close this help · M mute · ESC title',
    ];
    ctx.font = '18px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9c9';
    lines.forEach((l, i) => ctx.fillText(l, W / 2, 140 + i * 32));
  }

  function draw() {
    const sx = shake > 0.5 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0.5 ? (Math.random() - 0.5) * shake : 0;
    ctx.clearRect(0, 0, W, H);
    if (state === 'title') drawTitle(ctx);
    else if (state === 'select') drawSelect(ctx);
    else {
      Renderer.drawStage(ctx, time, sx, sy);
      if (fighters.length === 2) {
        Renderer.drawFighter(ctx, fighters[0], time);
        Renderer.drawFighter(ctx, fighters[1], time);
        Renderer.drawProjectiles(ctx, projectiles);
        Renderer.drawEffects(ctx, sparks, floats);
        Renderer.drawHUD(ctx, { fighters, wins, round, timer });
      }
      if (state === 'fight' && introTimer > 0) {
        Renderer.centerText(ctx, introTimer > 55 ? 'ROUND ' + round : 'FIGHT!', 250, 64, introTimer > 55 ? '#ffe9c9' : '#ffe066', true);
      }
      if (state === 'roundEnd') {
        Renderer.centerText(ctx, fighters[winner].def.name + ' TAKES ROUND ' + round, 220, 52, '#ffe066', true);
        Renderer.centerText(ctx, wins[0] + ' — ' + wins[1], 280, 30, '#ffe9c9', false);
      }
      if (state === 'matchEnd') {
        ctx.fillStyle = 'rgba(10,5,8,0.55)';
        ctx.fillRect(0, 0, W, H);
        Renderer.centerText(ctx, 'VICTORY — ' + fighters[winner].def.name + ' WINS!', 190, 72, '#ffe066', true);
        Renderer.centerText(ctx, 'Final score  ' + wins[0] + ' — ' + wins[1], 250, 26, '#ffe9c9', false);
        // PLAY AGAIN button (clickable; also R key / Enter). Geometry is
        // shared with the canvas click handler in start().
        const bx = W / 2 - 130, by = 300, bw = 260, bh = 58;
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = '#1a0e14';
        ctx.lineWidth = 3;
        ctx.strokeRect(bx, by, bw, bh);
        ctx.textAlign = 'center';
        ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#1a0e14';
        ctx.fillText('PLAY AGAIN', W / 2, by + 39);
        Renderer.centerText(ctx, 'R — RESTART MATCH  ·  ENTER rematch  ·  ESC title', 400, 20, '#c9a37e', false);
      }
    }
    if (paused && state === 'fight') {
      ctx.fillStyle = 'rgba(10,5,8,0.6)';
      ctx.fillRect(0, 0, W, H);
      Renderer.centerText(ctx, 'PAUSED', 260, 56, '#ffe9c9', true);
      Renderer.centerText(ctx, 'P resume · H help · ESC title', 320, 20, '#c9a37e', false);
    }
    if (showHelp) drawHelp(ctx);
  }

  function update() {
    time += 16;
    // Global keys.
    if (Input.anyPressed(['KeyM'])) SoundFX.toggleMute();
    if (Input.anyPressed(['KeyH'])) { showHelp = !showHelp; SoundFX.select(); }
    if (Input.anyPressed(['Escape'])) {
      if (showHelp) showHelp = false;
      else if (state !== 'title') { state = 'title'; paused = false; }
    }
    if (showHelp) return;
    if (Input.anyPressed(['KeyP']) && (state === 'fight' || state === 'roundEnd')) paused = !paused;
    if (paused) return;

    if (state === 'title') {
      if (Input.anyPressed(['Digit1', 'Numpad1'])) { mode = 'cpu'; cpu = makeCPU('normal'); state = 'select'; selLocked = [false, false]; selCursor = [0, 1]; SoundFX.select(); }
      if (Input.anyPressed(['Digit2', 'Numpad2', 'Enter'])) { mode = 'versus'; state = 'select'; selLocked = [false, false]; selCursor = [0, 1]; SoundFX.select(); }
    } else if (state === 'select') {
      if (Input.wasPressed(0, 'left')) selCursor[0] = (selCursor[0] + 2) % 3;
      if (Input.wasPressed(0, 'right')) selCursor[0] = (selCursor[0] + 1) % 3;
      if (Input.wasPressed(1, 'left')) selCursor[1] = (selCursor[1] + 2) % 3;
      if (Input.wasPressed(1, 'right')) selCursor[1] = (selCursor[1] + 1) % 3;
      if (Input.wasPressed(0, 'attack')) { sel[0] = selCursor[0]; selLocked[0] = true; SoundFX.select(); }
      if (Input.wasPressed(1, 'attack')) { sel[1] = selCursor[1]; selLocked[1] = true; SoundFX.select(); }
      if (mode === 'cpu' && selLocked[0] && !selLocked[1]) {
        sel[1] = Math.floor(Math.random() * 3);
        selLocked[1] = true;
      }
      if (selLocked[0] && selLocked[1]) startMatch();
    } else if (state === 'fight') {
      updateFight();
    } else if (state === 'roundEnd') {
      updateRoundEnd();
    } else if (state === 'matchEnd') {
      if (Input.anyPressed(['Enter', 'NumpadEnter', 'KeyR'])) restartMatch();
    }
  }

  function loop(ts) {
    requestAnimationFrame(loop);
    if (!frozen) update();
    draw();
    Input.endFrame();
  }

  // Screenshot hooks: ?shot=title|select|fight|ko stages a real render of the
  // game for the maker's screenshots. ?mode=cpu preselects single-player.
  function applyShotParam() {
    const q = new URLSearchParams(location.search);
    const shot = q.get('shot');
    const m = q.get('mode');
    if (m === 'cpu') { mode = 'cpu'; cpu = makeCPU('normal'); }
    if (!shot) return;
    if (shot === 'select') {
      state = 'select'; selCursor = [0, 1]; selLocked = [false, false];
    } else if (shot === 'fight' || shot === 'ko') {
      sel = [0, 1];
      startMatch();
      introTimer = 0;
      if (shot === 'fight') {
        fighters[1].hp = 52;
        fighters[0].x = 430; fighters[1].x = 520;
        fighters[0].state = 'attack';
        fighters[0].attack = { kind: 'light', data: LIGHT_ATTACK, frame: 8, specKind: null };
        addSpark(505, 400, '#ffe066', 32);
        sparks[0].life = 9999; sparks[0].maxLife = 9999;
        addFloat(520, 340, '-6', '#d81e1e');
        floats[0].life = 9999;
        frozen = true; // hold this exact frame for the screenshot
      } else {
        // Stage a genuine match-end: play the real round flow twice so the
        // HUD is consistent — ROUND 2, clock run down from 60, score 2–0.
        endRound(0); // round 1 KO: wins [1,0], state roundEnd
        round = 2;
        startRound(); // round 2: fresh HP, timer back to 60
        state = 'fight';
        timer = 32 * 60; // final round ended with 32 seconds left on the clock
        fighters[0].hp = 61; // winner took hits in round 2, like a real fight
        fighters[1].hp = 0;
        endRound(0); // round 2 KO: wins [2,0]
        state = 'matchEnd';
        endTimer = 0;
      }
    }
  }

  function start() {
    Input.bindTouch();
    // Clicking the PLAY AGAIN button on the match-end screen restarts.
    // Button rect mirrors the one drawn in draw(): x 350..610, y 300..358
    // in the 960x540 canvas space.
    canvas.addEventListener('click', (e) => {
      if (state !== 'matchEnd') return;
      const r = canvas.getBoundingClientRect();
      const cx = (e.clientX - r.left) * (W / r.width);
      const cy = (e.clientY - r.top) * (H / r.height);
      if (cx >= W / 2 - 130 && cx <= W / 2 + 130 && cy >= 300 && cy <= 358) restartMatch();
    });
    applyShotParam();
    requestAnimationFrame(loop);
  }

  // Debug handle for headless play-testing (read-only state + forced input).
  window.__ember = {
    get state() { return state; },
    get fighters() { return fighters; },
    get wins() { return wins; },
    get timer() { return timer; },
    get mode() { return mode; },
    startMatch, endRound, restartMatch,
  };

  return { start };
})();
