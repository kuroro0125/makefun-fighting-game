// Fighter roster for Ember Clash: three original fighters with distinct
// speed, reach, health and special moves. Pure data + per-fighter draw specs.
'use strict';

const FIGHTERS = [
  {
    id: 'kira', name: 'KIRA', title: 'Swift Blade',
    color: '#2fd4c4', dark: '#0e7a70', accent: '#ffe066',
    speed: 4.6, jump: 13.5, hp: 95, reach: 62, damage: 6, weight: 1.0,
    height: 92, width: 34,
    special: { name: 'Ember Dash', kind: 'dash', damage: 12, range: 110, cooldown: 300, color: '#ffe066' },
    blurb: 'Fast light striker. Quick jabs, long dash slash.',
    silhouette: 'slim',
  },
  {
    id: 'bruno', name: 'BRUNO', title: 'Stone Fist',
    color: '#ff7a3c', dark: '#8a3410', accent: '#ffd23c',
    speed: 2.9, jump: 11.5, hp: 115, reach: 78, damage: 8, weight: 1.5,
    height: 104, width: 52,
    special: { name: 'Quake Slam', kind: 'slam', damage: 17, range: 95, cooldown: 420, color: '#ff5a3c' },
    blurb: 'Heavy bruiser. Slow, huge hits, ground-shaking slam.',
    silhouette: 'bulky',
  },
  {
    id: 'vex', name: 'VEX', title: 'Spark Witch',
    color: '#b678ff', dark: '#5c2a9e', accent: '#7df9ff',
    speed: 3.6, jump: 12.5, hp: 100, reach: 56, damage: 7, weight: 0.9,
    height: 88, width: 32,
    special: { name: 'Wisp Bolt', kind: 'projectile', damage: 9, range: 999, cooldown: 360, color: '#c98aff' },
    blurb: 'Ranged trickster. Weak jabs, but hurls fire wisps.',
    silhouette: 'hooded',
  },
];

// Per-fighter light-attack frame data: startup / active / recovery in 60fps
// frames. Kira is fast with short recovery, Bruno is slow and punishable,
// Vex sits between. Light hitstun is 24f; a jab is plus on hit by
// 24 − (active + recovery), so Kira (+12) and Vex (+7) link into a second
// jab or a special, and Bruno (+7 after his recovery was cut 16 → 12) too.
const LIGHT_ATTACKS = {
  kira: { startup: 5, active: 4, recovery: 8, chip: 1, hitstun: 24, blockstun: 12 },
  bruno: { startup: 9, active: 5, recovery: 12, chip: 1, hitstun: 24, blockstun: 12 },
  vex: { startup: 6, active: 5, recovery: 12, chip: 1, hitstun: 24, blockstun: 12 },
};
// Back-compat alias used by older call sites: Kira's table.
const LIGHT_ATTACK = LIGHT_ATTACKS.kira;
const SPECIAL_DATA = {
  dash: { startup: 9, active: 8, recovery: 18, hitstun: 20, blockstun: 12, chip: 2 },
  slam: { startup: 16, active: 6, recovery: 26, hitstun: 26, blockstun: 16, chip: 3 },
  projectile: { startup: 12, active: 4, recovery: 20, hitstun: 16, blockstun: 10, chip: 2 },
};
