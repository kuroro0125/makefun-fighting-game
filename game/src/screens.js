// Ember Clash screens: title, fighter select, help and match-end drawing.
// Kept apart from game.js so the engine file stays states / physics /
// combat / rounds only. Geometry helpers are the single source of truth
// for the canvas click handler in game.js (tap targets = drawn rects).
'use strict';

const Screens = (function () {
  const W = 960, H = 540, GROUND = 462;

  function inRect(cx, cy, r) {
    return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
  }

  // Tap targets on the title screen: the two menu rows.
  function titleModeRect(which) {
    return { x: W / 2 - 260, y: which === 'cpu' ? 305 : 350, w: 520, h: 44 };
  }

  // Fighter-card rects on the select screen (shared with drawSelect).
  // In portrait the cards stack vertically, full-width, with larger text.
  function isPortrait() {
    return typeof window !== 'undefined' && window.innerWidth < window.innerHeight;
  }

  function selectCardRect(i) {
    if (isPortrait()) {
      return { x: 70, y: 84 + i * 132, w: 820, h: 122 };
    }
    const cw = 250, gap = 40, total = cw * 3 + gap * 2, x0 = (W - total) / 2;
    return { x: x0 + i * (cw + gap), y: 120, w: cw, h: 280 };
  }

  // LOCK button on the select screen.
  function selectLockRect() {
    if (isPortrait()) return { x: W / 2 - 110, y: 486, w: 220, h: 40 };
    return { x: W / 2 - 110, y: 448, w: 220, h: 40 };
  }

  // Match-end buttons (shared with drawMatchEnd and the click handler).
  function matchEndButtonRect(which) {
    return { x: which === 'change' ? 500 : 200, y: 300, w: 260, h: 58 };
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

  function diffLabel(difficulty) {
    return { easy: 'EASY', normal: 'NORMAL', hard: 'HARD' }[difficulty] || 'NORMAL';
  }

  function drawTitle(ctx, s) {
    Renderer.drawStage(ctx, s.time, 0, 0);
    // Two demo fighters flanking the menu panel, fully clear of it (and
    // of the menu text on narrow screens).
    const fa = { def: FIGHTERS[0], x: 110, y: GROUND, facing: 1, state: 'idle', slot: 0, flash: 0 };
    const fb = { def: FIGHTERS[1], x: 850, y: GROUND, facing: -1, state: 'idle', slot: 1, flash: 0 };
    Renderer.drawFighter(ctx, fa, s.time);
    Renderer.drawFighter(ctx, fb, s.time);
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
    // Two short lines instead of one long one, so nothing is clipped at
    // the edges on a narrow phone screen.
    Renderer.centerText(ctx, 'CPU difficulty: ' + diffLabel(s.difficulty) + ' — press 3 to change', 436, 18, '#ffe9c9', false);
    Renderer.centerText(ctx, 'tap a row to choose', 458, 18, '#ffe9c9', false);
    Renderer.centerText(ctx, 'P1: WASD move · F punch · G special      P2: Arrows · K punch · L special', 484, 16, '#ffe9c9', false);
    Renderer.centerText(ctx, 'H help · P pause · M mute', 508, 15, '#ffe9c9', false);
  }

  function drawSelect(ctx, s) {
    Renderer.drawStage(ctx, s.time, 0, 0);
    const portrait = isPortrait();
    if (portrait) {
      Renderer.centerText(ctx, 'CHOOSE YOUR FIGHTER' + (s.mode === 'cpu' ? ' — CPU ' + diffLabel(s.difficulty) : ''), 62, 40, '#ffe9c9', true);
    } else {
      Renderer.centerText(ctx, 'CHOOSE YOUR FIGHTER', 90, 44, '#ffe9c9', true);
    }
    const cw = 250;
    FIGHTERS.forEach((def, i) => {
      const r = selectCardRect(i);
      const x = r.x, y = r.y;
      ctx.fillStyle = 'rgba(20,10,16,0.72)';
      ctx.fillRect(x, y, r.w, r.h);
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, r.w, r.h);
      if (portrait) {
        // Wide stacked card: portrait left, text right, larger type.
        const fake = { def, x: x + 66, y: y + 116, facing: 1, state: 'idle', slot: i, flash: 0 };
        Renderer.drawFighter(ctx, fake, s.time);
        ctx.textAlign = 'left';
        ctx.font = 'bold 28px "Trebuchet MS", sans-serif';
        ctx.fillStyle = def.color;
        ctx.fillText(def.name, x + 132, y + 38);
        ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#ffe9c9';
        ctx.fillText(def.title, x + 132, y + 62);
        ctx.font = '15px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#d8c0a8';
        wrapText(ctx, def.blurb, x + 132, y + 88, 520, 18);
        ctx.textAlign = 'right';
        ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#ffd23c';
        ctx.fillText('HP ' + def.hp + '  ·  SPD ' + def.speed.toFixed(1), x + r.w - 16, y + 38);
        ctx.fillText(def.special.name, x + r.w - 16, y + 62);
        if (s.selCursor[0] === i) {
          ctx.strokeStyle = '#2fd4c4'; ctx.lineWidth = 5;
          ctx.strokeRect(x - 6, y - 6, r.w + 12, r.h + 12);
          ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
          ctx.fillStyle = '#2fd4c4';
          ctx.fillText(s.selLocked[0] ? 'P1 LOCKED ✓' : 'P1 ◀ ▶ + F', x + r.w - 16, y + 88);
        }
        // In CPU mode there is no P2: hide the P2 cursor, outline and key
        // hints entirely (P2 is the CPU and is picked randomly).
        if (s.mode !== 'cpu' && s.selCursor[1] === i) {
          ctx.strokeStyle = '#ff7a3c'; ctx.lineWidth = 5;
          ctx.strokeRect(x - 6, y - 6, r.w + 12, r.h + 12);
          ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
          ctx.fillStyle = '#ff7a3c';
          ctx.fillText(s.selLocked[1] ? 'P2 LOCKED ✓' : 'P2 ◀ ▶ + K', x + r.w - 16, y + 110);
        }
        return;
      }
      // Mini portrait: reuse the fighter drawing on a fake fighter object.
      const fake = { def, x: x + cw / 2, y: 310, facing: 1, state: 'idle', slot: i, flash: 0 };
      Renderer.drawFighter(ctx, fake, s.time);
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
      ctx.fillStyle = def.color;
      ctx.fillText(def.name, x + cw / 2, y + 36);
      ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ffe9c9';
      ctx.fillText(def.title, x + cw / 2, y + 58);
      ctx.font = '13px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#d8c0a8';
      wrapText(ctx, def.blurb, x + cw / 2, 336, cw - 24, 17);
      ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ffd23c';
      ctx.fillText('HP ' + def.hp + '  ·  SPD ' + def.speed.toFixed(1) + '  ·  ' + def.special.name, x + cw / 2, y + 258);
      // Cursors.
      if (s.selCursor[0] === i) {
        ctx.strokeStyle = '#2fd4c4'; ctx.lineWidth = 5;
        ctx.strokeRect(x - 8, y - 8, cw + 16, 296);
        ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#2fd4c4';
        ctx.fillText(s.selLocked[0] ? 'P1 LOCKED ✓' : 'P1 ◀ ▶ + F', x + cw / 2, y + 296);
      }
      // In CPU mode there is no P2: hide the P2 cursor, outline and key
      // hints entirely (P2 is the CPU and is picked randomly).
      if (s.mode !== 'cpu' && s.selCursor[1] === i) {
        ctx.strokeStyle = '#ff7a3c'; ctx.lineWidth = 5;
        ctx.strokeRect(x - 14, y - 14, cw + 28, 308);
        ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
        ctx.fillStyle = '#ff7a3c';
        ctx.fillText(s.selLocked[1] ? 'P2 LOCKED ✓' : 'P2 ◀ ▶ + K', x + cw / 2, y + 314);
      }
    });
    // LOCK button (tap target for touch users; keyboard users use F / K).
    const lockLabel = s.mode === 'cpu' ? 'LOCK IN — P1'
      : (s.selLocked[0] ? 'LOCK IN — P2' : 'LOCK IN — P1');
    const lr = selectLockRect();
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(lr.x, lr.y, lr.w, lr.h);
    ctx.strokeStyle = '#1a0e14';
    ctx.lineWidth = 3;
    ctx.strokeRect(lr.x, lr.y, lr.w, lr.h);
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#1a0e14';
    ctx.fillText(lockLabel, W / 2, lr.y + 28);
    if (!portrait) {
      Renderer.centerText(ctx, 'CPU: ' + diffLabel(s.difficulty) + ' (press 3) · ' +
        (s.mode === 'cpu' ? 'P2 is the CPU — pick your fighter, P1!' : 'Tap a fighter, then LOCK · P1: A/D + F · P2: ←/→ + K'), 516, 16, '#ffe9c9', false);
    }
  }

  function drawHelp(ctx) {
    ctx.fillStyle = 'rgba(10,5,8,0.88)';
    ctx.fillRect(0, 0, W, H);
    Renderer.centerText(ctx, 'HOW TO PLAY', 80, 40, '#ffe066', true);
    const lines = [
      'PLAYER 1 — A/D move · W jump · F punch · G special · hold A (away) to block',
      'PLAYER 2 — ←/→ move · ↑ jump · K punch · L special · hold ← (away) to block',
      'First to win 2 rounds takes the match. 60-second rounds.',
      'Blocking stops most damage (small chip) — but chip damage can',
      'finish you, so holding block forever is a losing plan. Specials: Kira dashes, Bruno slams,',
      'Vex hurls a fire wisp. Watch the SPC bar under each health bar.',
      'Touch buttons on phones drive Player 1; tap a row on the title screen,',
      'tap a fighter and LOCK on the select screen.',
      '',
      'ENTER start · P pause · H close this help · M mute · ESC title · C change fighter',
    ];
    ctx.font = '18px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9c9';
    lines.forEach((l, i) => ctx.fillText(l, W / 2, 140 + i * 32));
  }

  function drawMatchEnd(ctx, s) {
    // Light veil so the text reads while the re-centred fighters stay visible.
    ctx.fillStyle = 'rgba(10,5,8,0.35)';
    ctx.fillRect(0, 0, W, H);
    Renderer.centerText(ctx, 'VICTORY — ' + s.winnerName + ' WINS!', 190, 72, '#ffe066', true);
    Renderer.centerText(ctx, 'Final score  ' + s.wins[0] + ' — ' + s.wins[1], 250, 26, '#ffe9c9', false);
    // Two buttons, side by side and clear of the fighters (winner x=160,
    // loser x=800, both on the floor below y=358). Geometry is shared
    // with the canvas click handler in game.js.
    const again = matchEndButtonRect('again');
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(again.x, again.y, again.w, again.h);
    ctx.strokeStyle = '#1a0e14';
    ctx.lineWidth = 3;
    ctx.strokeRect(again.x, again.y, again.w, again.h);
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#1a0e14';
    ctx.fillText('PLAY AGAIN', W / 2 - 150, again.y + 39);
    const change = matchEndButtonRect('change');
    ctx.fillStyle = '#2fd4c4';
    ctx.fillRect(change.x, change.y, change.w, change.h);
    ctx.strokeStyle = '#1a0e14';
    ctx.lineWidth = 3;
    ctx.strokeRect(change.x, change.y, change.w, change.h);
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#1a0e14';
    ctx.fillText('CHANGE FIGHTER', W / 2 + 150, change.y + 38);
    // Restart line sits on the floor below the fighters (y=505), clear
    // of both bodies and of the buttons above.
    Renderer.centerText(ctx, 'R — RESTART MATCH  ·  C — CHANGE FIGHTER  ·  ESC title', 505, 20, '#c9a37e', false);
  }

  return { drawTitle, drawSelect, drawHelp, drawMatchEnd, titleModeRect, selectCardRect, selectLockRect, matchEndButtonRect, inRect };
})();
