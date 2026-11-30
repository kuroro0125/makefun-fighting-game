// Ember Clash engine: game states, fighter physics, combat, rounds and
// the best-of-3 match flow. No libraries — plain canvas + requestAnimationFrame.
// Screen drawing lives in screens.js; this file is states, physics, combat
// and rounds only.
'use strict';

const EmberGame = (function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = 960, H = 540, GROUND = 462;
  const ROUND_TIME = 60 * 60;
  const BUFFER_FRAMES = 8; // inputs pressed while busy are held this long

  let state = 'title'; // title | select | fight | roundEnd | matchEnd
  let paused = false;
  let showHelp = false;
  let mode = 'versus'; // versus | cpu
  let difficulty = 'normal'; // easy | normal | hard (CPU)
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
  let frameNo = 0;
  let sel = [0, 1]; // selected fighter index per player
  let selLocked = [false, false];
  let selCursor = [0, 1];
  let winner = -1;
  let drawn = false; // the last round ended in a timer draw
  let koSlow = 0; // slow-mo frames left after a KO

  function makeFighter(def, slot, x) {
    return {
      def, slot, x, y: GROUND, vx: 0, vy: 0, facing: slot === 0 ? 1 : -1,
      hp: def.hp, state: 'idle', stateTimer: 0, attack: null, hitDone: false,
      specialCooldown: 0, flash: 0, onGround: true, buffer: [],
    };
  }

  function startMatch() {
    fighters = [makeFighter(FIGHTERS[sel[0]], 0, 300), makeFighter(FIGHTERS[sel[1]], 1, 660)];
    projectiles = []; sparks = []; floats = [];
    round = 1; wins = [0, 0]; winner = -1; drawn = false;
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
      f.buffer = [];
    }
    projectiles = []; sparks = [];
    timer = ROUND_TIME;
    introTimer = 75;
    endTimer = 0;
    hitstop = 0; shake = 0; koSlow = 0; drawn = false;
    SoundFX.round();
  }

  function bodyBox(f) {
    return { x: f.x - f.def.width / 2, y: f.y - f.def.height, w: f.def.width, h: f.def.height };
  }

  function boxesOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  // Per-move hit effect for a fighter: Kira slashes, Bruno shakes the
  // ground, Vex bursts into wisps.
  function effectKind(f) {
    if (f.def.id === 'kira') return 'slash';
    if (f.def.id === 'bruno') return 'shock';
    return 'wisp';
  }

  function addSpark(x, y, color, size, kind) {
    const maxLife = kind === 'shock' ? 18 : kind === 'wisp' ? 16 : kind === 'guard' ? 12 : 14;
    sparks.push({ x, y, color: color || '#ffe066', size: size || 26, kind: kind || 'star', rot: Math.random() * Math.PI, life: maxLife, maxLife });
  }

  function addFloat(x, y, text, color) {
    floats.push({ x, y, text, color: color || '#ffe9c9', life: 40, maxLife: 40 });
  }

  // Input buffer: presses made while a fighter is busy (hitstun, blockstun,
  // attack recovery, round intro, hitstop) are held for BUFFER_FRAMES and
  // fired the moment the fighter is free, instead of being dropped.
  function bufferInput(f, input) {
    for (const a of ['jump', 'attack', 'special']) {
      if (input[a]) {
        f.buffer = f.buffer.filter((e) => e.action !== a);
        f.buffer.push({ action: a, until: frameNo + BUFFER_FRAMES });
      }
    }
  }

  function consumeBuffer(f) {
    const out = { jump: false, attack: false, special: false };
    f.buffer = f.buffer.filter((e) => {
      if (e.until < frameNo) return false;
      out[e.action] = true;
      return false;
    });
    return out;
  }

  function startAttack(f, kind) {
    const spec = kind === 'special' ? f.def.special : null;
    const data = kind === 'special' ? SPECIAL_DATA[spec.kind] : LIGHT_ATTACKS[f.def.id];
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

  function applyHit(att, def, rawDamage, isChip, data, effect) {
    // Stun and chip come from the move's own frame data, never hardcoded.
    const d = data || (att.attack && att.attack.data) || SPECIAL_DATA.projectile;
    const blocking = def.state === 'block' && def.onGround;
    const hx = def.x - att.facing * def.def.width / 2;
    if (blocking) {
      const chip = isChip ? rawDamage : d.chip;
      // Chip damage can finish a fighter: holding block at 1 HP is a
      // losing plan, not a way to stall out the round.
      def.hp = Math.max(0, def.hp - chip);
      def.state = 'blockstun';
      def.stateTimer = d.blockstun;
      def.vx = att.facing * 3.5;
      addSpark(hx, def.y - 60, '#7df9ff', 22, 'guard');
      addFloat(def.x, def.y - def.def.height - 12, 'BLOCK', '#7df9ff');
      addFloat(def.x, def.y - def.def.height - 38, '-' + chip, '#7df9ff');
      hitstop = 2;
      shake = Math.max(shake, 3);
      SoundFX.block();
    } else {
      def.hp = Math.max(0, def.hp - rawDamage);
      def.state = 'hit';
      def.stateTimer = d.hitstun;
      def.vx = att.facing * (5.5 / def.def.weight);
      def.flash = 8;
      const kind = effect || (att.def ? effectKind(att) : 'wisp');
      if (kind === 'shock') addSpark(def.x, GROUND, '#ff5a3c', 40, 'shock');
      else addSpark(hx, def.y - 62, '#ffe066', 30, kind);
      addFloat(def.x, def.y - def.def.height - 12, '-' + rawDamage, '#ffb03c');
      hitstop = att.attack && att.attack.kind === 'special' ? 7 : 4;
      shake = att.attack && att.attack.kind === 'special' ? 9 : 5;
      if (att.attack && att.attack.specKind === 'slam') SoundFX.slam();
      else SoundFX.hit(att.attack && att.attack.kind === 'special');
    }
    if (def.hp <= 0) endRound(att.slot);
  }

  function attackHitBox(f) {
    const reach = f.attack.kind === 'special' ? f.def.special.range : f.def.reach;
    const x0 = f.facing === 1 ? f.x : f.x - reach;
    return { x: x0, y: f.y - f.def.height + 8, w: reach, h: 62 };
  }

  // Fire whatever the input buffer holds (jump / attack / special), the
  // same way whether the fighter was walking or blocking: an action
  // pressed while holding block fires instead of being swallowed.
  function fireBuffered(f) {
    const buf = consumeBuffer(f);
    if (buf.jump && f.onGround) {
      f.vy = -f.def.jump; f.onGround = false; f.state = 'jump';
      SoundFX.jump();
    }
    if (buf.attack && f.onGround) startAttack(f, 'light');
    else if (buf.special && f.onGround && f.specialCooldown <= 0) startAttack(f, 'special');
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
        fireBuffered(f);
      } else {
        if (input.left) { f.vx = -f.def.speed; f.state = 'walk'; }
        else if (input.right) { f.vx = f.def.speed; f.state = 'walk'; }
        else { f.vx = 0; if (f.onGround) f.state = 'idle'; }
        fireBuffered(f);
      }
      if (f.state === 'block' && !wantBlock) f.state = 'idle';
    }

    if (f.state === 'attack' && f.attack) {
      const a = f.attack;
      a.frame++;
      const total = a.data.startup + a.data.active + a.data.recovery;
      if (a.frame >= a.data.startup && a.frame < a.data.startup + a.data.active && !f.hitDone) {
        // Projectile specials never land a melee hit: their damage comes
        // from the travelling wisp alone (previously this double-hit).
        if (a.specKind !== 'projectile' && boxesOverlap(attackHitBox(f), bodyBox(foe))) {
          f.hitDone = true;
          const dmg = a.kind === 'special' ? f.def.special.damage : f.def.damage;
          applyHit(f, foe, dmg, false);
          if (a.specKind === 'slam') {
            shake = 14; hitstop = 9;
            addSpark(foe.x, GROUND, '#ff5a3c', 46, 'shock');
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

    // Physics. Kira's dash decays so it covers ~150px, not ~274px.
    if (f.state === 'attack' && f.attack && f.attack.specKind === 'dash') f.vx *= 0.95;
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
        const fake = { facing: p.vx > 0 ? 1 : -1, slot: p.owner, attack: { kind: 'special', data: SPECIAL_DATA.projectile } };
        applyHit(fake, foe, p.damage, false, SPECIAL_DATA.projectile, 'wisp');
        projectiles.splice(i, 1);
        continue;
      }
      if (p.life <= 0 || p.x < -30 || p.x > W + 30) projectiles.splice(i, 1);
    }
  }

  function endRound(winnerSlot, isDraw) {
    // Nothing from the fight may survive onto the banner / victory screen:
    // stale damage floats, sparks and projectiles freeze there otherwise
    // (their decay only runs inside updateFight).
    projectiles = []; sparks = []; floats = [];
    // The loser's hit-flash only decrements inside updateFighter, which
    // never runs in roundEnd/matchEnd — reset it here or the loser stays
    // white/grey on the victory screen.
    for (const f of fighters) f.flash = 0;
    if (isDraw) {
      winner = -1;
      drawn = true;
      state = 'roundEnd';
      endTimer = 150;
      SoundFX.round();
      return;
    }
    winner = winnerSlot;
    wins[winnerSlot]++;
    state = 'roundEnd';
    endTimer = 150;
    koSlow = 30; // brief slow-mo while the KO banner lands
    fighters[winnerSlot].state = 'idle';
    fighters[winnerSlot].attack = null;
    fighters[winnerSlot].vx = 0; fighters[winnerSlot].vy = 0;
    fighters[1 - winnerSlot].state = 'fallen';
    SoundFX.ko();
    shake = 12;
    addSpark(fighters[1 - winnerSlot].x, fighters[1 - winnerSlot].y - 60, '#ff5a3c', 46, 'star');
  }

  function updateFight() {
    const in0 = {
      left: Input.held(0, 'left'), right: Input.held(0, 'right'),
      jump: Input.wasPressed(0, 'jump'), attack: Input.wasPressed(0, 'attack'),
      special: Input.wasPressed(0, 'special'), block: false,
    };
    let in1;
    if (mode === 'cpu') {
      cpu.update(fighters[1], fighters[0], cpuInput, projectiles);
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
    // Buffer first: presses during the intro, hitstop or stun still count.
    bufferInput(fighters[0], in0);
    bufferInput(fighters[1], in1);
    if (introTimer > 0) { introTimer--; return; }
    if (hitstop > 0) { hitstop--; return; }
    timer--;
    if (timer <= 0) {
      // Equal health at the bell is a drawn round: replay it, no win.
      if (fighters[0].hp === fighters[1].hp) { endRound(-1, true); return; }
      endRound(fighters[0].hp > fighters[1].hp ? 0 : 1);
      return;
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
    if (koSlow > 0) { koSlow--; endTimer -= 0.5; }
    else endTimer--;
    if (shake > 0) shake *= 0.9;
    for (const s of sparks) s.life--;
    sparks = sparks.filter((s) => s.life > 0);
    if (endTimer <= 0) {
      if (drawn) {
        startRound();
        state = 'fight';
      } else if (wins[winner] >= 2) {
        // Clear any lingering effects before the victory screen draws.
        projectiles = []; sparks = []; floats = [];
        for (const f of fighters) f.flash = 0;
        state = 'matchEnd';
        endTimer = 0;
        SoundFX.win();
      } else {
        round++;
        startRound();
        state = 'fight';
      }
    }
  }

  function draw() {
    const sx = shake > 0.5 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0.5 ? (Math.random() - 0.5) * shake : 0;
    ctx.clearRect(0, 0, W, H);
    if (state === 'title') {
      Screens.drawTitle(ctx, { time, mode, difficulty });
    } else if (state === 'select') {
      Screens.drawSelect(ctx, { time, mode, difficulty, selCursor, selLocked });
    } else {
      const midX = fighters.length === 2 ? (fighters[0].x + fighters[1].x) / 2 : W / 2;
      // The shake translates the whole fight layer — stage, fighters,
      // projectiles and effects — not just the stage.
      ctx.save();
      ctx.translate(sx, sy);
      Renderer.drawStage(ctx, time, 0, 0, midX);
      if (fighters.length === 2) {
        if (state === 'matchEnd') {
          // Re-centre both fighters well clear of the buttons and the
          // restart line: winner left, loser right, both on the floor.
          const wF = Object.assign({}, fighters[winner], { x: 160, facing: 1, state: 'idle', flash: 0 });
          const lF = Object.assign({}, fighters[1 - winner], { x: 800, facing: -1, state: 'fallen', flash: 0 });
          Renderer.drawFighter(ctx, wF, time);
          Renderer.drawFighter(ctx, lF, time);
        } else {
          Renderer.drawFighter(ctx, fighters[0], time);
          Renderer.drawFighter(ctx, fighters[1], time);
        }
        Renderer.drawProjectiles(ctx, projectiles);
        Renderer.drawEffects(ctx, sparks, floats);
      }
      ctx.restore();
      // HUD stays put during the fight; on the victory screen it is hidden
      // (no timer or round label over the result).
      if (state !== 'matchEnd' && fighters.length === 2) {
        Renderer.drawHUD(ctx, { fighters, wins, round, timer });
      }
      if (state === 'fight' && introTimer > 0) {
        Renderer.centerText(ctx, introTimer > 38 ? 'ROUND ' + round : 'FIGHT!', 250, 64, introTimer > 38 ? '#ffe9c9' : '#ffe066', true);
      }
      if (state === 'roundEnd') {
        if (drawn) {
          Renderer.centerText(ctx, 'DRAW!', 200, 76, '#7df9ff', true);
          Renderer.centerText(ctx, 'ROUND REPLAY', 270, 40, '#ffe9c9', true);
        } else {
          Renderer.centerText(ctx, 'K.O.!', 200, 76, '#ff5a3c', true);
          Renderer.centerText(ctx, fighters[winner].def.name + ' TAKES ROUND ' + round, 270, 40, '#ffe066', true);
          Renderer.centerText(ctx, wins[0] + ' — ' + wins[1], 320, 30, '#ffe9c9', false);
        }
      }
      if (state === 'matchEnd') {
        Screens.drawMatchEnd(ctx, { winnerName: fighters[winner].def.name, wins });
      }
    }
    if (paused && state === 'fight') {
      ctx.fillStyle = 'rgba(10,5,8,0.6)';
      ctx.fillRect(0, 0, W, H);
      Renderer.centerText(ctx, 'PAUSED', 260, 56, '#ffe9c9', true);
      Renderer.centerText(ctx, 'P resume · H help · ESC title', 320, 20, '#c9a37e', false);
    }
    if (showHelp) Screens.drawHelp(ctx);
  }

  function cycleDifficulty() {
    const order = ['easy', 'normal', 'hard'];
    difficulty = order[(order.indexOf(difficulty) + 1) % 3];
    // The CPU object is built from the difficulty at match start, so
    // rebuild it here — otherwise pressing 3 on the select screen only
    // changes the label and the next match still uses the old CPU.
    if (mode === 'cpu') cpu = makeCPU(difficulty);
    SoundFX.select();
  }

  function toSelect() {
    state = 'select';
    selLocked = [false, false];
    selCursor = [0, 1];
    SoundFX.select();
  }

  // Which player the next tap/keyboard pick belongs to on the select screen.
  function currentSelectPlayer() {
    if (mode === 'cpu') return 0;
    return selLocked[0] ? 1 : 0;
  }

  function lockSelectPlayer(p) {
    sel[p] = selCursor[p];
    selLocked[p] = true;
    SoundFX.select();
  }

  function update() {
    frameNo++;
    time += 16;
    // Touch buttons only drive the fight: hide them on title / select /
    // victory, where they sit visible-but-dead.
    const touchEl = document.getElementById('touch');
    if (touchEl) touchEl.classList.toggle('in-fight', state === 'fight');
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
      if (Input.anyPressed(['Digit3', 'Numpad3'])) cycleDifficulty();
      if (Input.anyPressed(['Digit1', 'Numpad1'])) { mode = 'cpu'; cpu = makeCPU(difficulty); toSelect(); }
      if (Input.anyPressed(['Digit2', 'Numpad2', 'Enter'])) { mode = 'versus'; toSelect(); }
    } else if (state === 'select') {
      if (Input.anyPressed(['Digit3', 'Numpad3'])) cycleDifficulty();
      if (Input.wasPressed(0, 'left')) selCursor[0] = (selCursor[0] + 2) % 3;
      if (Input.wasPressed(0, 'right')) selCursor[0] = (selCursor[0] + 1) % 3;
      if (Input.wasPressed(1, 'left')) selCursor[1] = (selCursor[1] + 2) % 3;
      if (Input.wasPressed(1, 'right')) selCursor[1] = (selCursor[1] + 1) % 3;
      if (Input.wasPressed(0, 'attack')) lockSelectPlayer(0);
      if (Input.wasPressed(1, 'attack')) lockSelectPlayer(1);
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
      if (Input.anyPressed(['KeyC'])) toSelect();
    }
  }

  function loop(ts) {
    requestAnimationFrame(loop);
    update();
    draw();
    Input.endFrame();
  }

  function start() {
    Input.bindTouch();
    // Canvas taps: title rows choose the mode, select cards pick a fighter
    // and LOCK confirms, PLAY AGAIN restarts from the match-end screen.
    // All rects come from Screens so taps match what is drawn.
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      const cx = (e.clientX - r.left) * (W / r.width);
      const cy = (e.clientY - r.top) * (H / r.height);
      if (state === 'title') {
        if (Screens.inRect(cx, cy, Screens.titleModeRect('cpu'))) {
          mode = 'cpu'; cpu = makeCPU(difficulty); toSelect();
        } else if (Screens.inRect(cx, cy, Screens.titleModeRect('versus'))) {
          mode = 'versus'; toSelect();
        }
        return;
      }
      if (state === 'select') {
        for (let i = 0; i < 3; i++) {
          if (Screens.inRect(cx, cy, Screens.selectCardRect(i))) {
            selCursor[currentSelectPlayer()] = i;
            SoundFX.select();
            return;
          }
        }
        if (Screens.inRect(cx, cy, Screens.selectLockRect())) {
          lockSelectPlayer(currentSelectPlayer());
        }
        return;
      }
      if (state !== 'matchEnd') return;
      if (Screens.inRect(cx, cy, Screens.matchEndButtonRect('again'))) restartMatch();
      else if (Screens.inRect(cx, cy, Screens.matchEndButtonRect('change'))) toSelect();
    });
    requestAnimationFrame(loop);
  }

  // On-screen pause button (touch players have no P key).
  function togglePause() {
    if (state === 'fight' || state === 'roundEnd') paused = !paused;
  }

  return { start, togglePause };
})();
