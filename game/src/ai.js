// CPU opponent for Ember Clash single-player mode. A small state machine:
// approach when far, strike in range, block sometimes, jump over projectiles,
// and spend the special when it is off cooldown. Difficulty scales its
// reaction speed and aggression. A short cooldown after every attack or
// special keeps it from mashing.
'use strict';

function makeCPU(difficulty) {
  const cfg = {
    easy: { react: 26, aggression: 0.45, blockChance: 0.12, jumpChance: 0.05 },
    normal: { react: 16, aggression: 0.65, blockChance: 0.25, jumpChance: 0.12 },
    hard: { react: 9, aggression: 0.85, blockChance: 0.38, jumpChance: 0.2 },
  }[difficulty || 'normal'];

  let thinkTimer = 0;
  let plan = 'approach'; // approach | attack | retreat | block | jump | special
  let planTimer = 0;
  let coolTimer = 0; // frames of enforced calm right after an attack/special

  function decide(me, foe, projectiles) {
    thinkTimer--;
    if (thinkTimer > 0) return plan;
    thinkTimer = cfg.react + Math.floor(Math.random() * 10);
    const dist = Math.abs(foe.x - me.x);
    const foeAttacking = foe.attack && foe.attack.frame < foe.attack.data.startup + foe.attack.data.active;
    const roll = Math.random();
    if (coolTimer > 0) {
      plan = dist > me.def.reach + 10 ? 'approach' : 'block';
    } else if (foeAttacking && dist < 130 && roll < cfg.blockChance) plan = 'block';
    else if (projectiles && projectiles.length && roll < cfg.jumpChance + 0.25) plan = 'jump';
    else if (dist > me.def.reach + 40 && me.specialCooldown <= 0 && me.def.special.kind === 'projectile' && roll < 0.4) plan = 'special';
    else if (dist > me.def.reach + 10) plan = 'approach';
    else if (dist < 46 && roll < 0.3) plan = 'retreat';
    else if (me.specialCooldown <= 0 && roll < cfg.aggression * 0.35) plan = 'special';
    else if (roll < cfg.aggression) plan = 'attack';
    else plan = 'block';
    planTimer = 10 + Math.floor(Math.random() * 14);
    return plan;
  }

  // Fills a virtual input object {left,right,jump,attack,special,block} that
  // the engine reads exactly like keyboard input. `projectiles` is the live
  // projectile list from the engine, so the CPU can jump over real wisps.
  function update(me, foe, out, projectiles) {
    const planNow = decide(me, foe, projectiles);
    planTimer--;
    if (coolTimer > 0) coolTimer--;
    if (planTimer <= 0) {
      if (planNow === 'attack' || planNow === 'special') coolTimer = 24 + Math.floor(Math.random() * 14);
      thinkTimer = 0;
    }
    const dir = foe.x > me.x ? 1 : -1;
    out.left = out.right = out.jump = out.attack = out.special = out.block = false;
    if (planNow === 'approach') { if (dir === 1) out.right = true; else out.left = true; }
    else if (planNow === 'retreat') { if (dir === 1) out.left = true; else out.right = true; }
    else if (planNow === 'attack') out.attack = true;
    else if (planNow === 'special') out.special = true;
    else if (planNow === 'jump') { out.jump = true; if (dir === 1) out.right = true; else out.left = true; }
    else if (planNow === 'block') out.block = true;
    return out;
  }

  return { update };
}
