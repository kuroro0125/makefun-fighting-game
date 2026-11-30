[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/kuroro0125/makefun-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/kuroro0125/makefun-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

# Ember Clash — Two-Player Fighting Game

A complete, original two-player fighting game that runs offline in a desktop
browser from static files. Three fighters, one keyboard, one sunset dojo.

## Play

Open `game/index.html` (or serve `game/` with any static server) and press
**1** for VS CPU or **2** for 2 players, then pick a fighter each.

| | Player 1 | Player 2 |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Punch | F | K |
| Special | G | L |
| Block | hold away from opponent | hold away from opponent |

On phones, on-screen touch buttons drive Player 1: tap a row on the title
screen to choose the mode, tap a fighter and LOCK on the select screen,
then fight with the buttons below the arena (◀ ▶ jump, ATK, SPC, BLK).
On the victory screen, PLAY AGAIN rematches with the same fighters (R key)
or CHANGE FIGHTER returns to character select (C key). The ♪ / II buttons
at the top right mute and pause — phones have no M / P keys.

## Fighters

- **Kira, the Swift Blade** — fast light striker; special: Ember Dash, a lunging slash.
- **Bruno, the Stone Fist** — heavy bruiser with huge reach; special: Quake Slam.
- **Vex, the Spark Witch** — ranged trickster; special: Wisp Bolt, a travelling fireball.

## Rules

Best of 3 rounds, 60 seconds a round. Light attacks differ per fighter —
Kira 5/4/8, Bruno 9/5/12, Vex 6/5/12 (startup/active/recovery frames) — with
distinct reach, damage and hitstun, so a jab links into a second jab or a
special. Specials have cooldowns (Kira 5s, Vex 6s, Bruno 7s) shown as a bar
under each health bar. Blocking stops most damage (small chip) — but chip
damage can finish you, so turtling at low health loses. Hits cause
hitstun, knockback, hitstop and screen shake, and a round ends by KO or by
the timer, with the higher health winning; equal health at the bell is a
drawn round and is replayed. Inputs pressed during stun, recovery or the
round intro are buffered for 8 frames instead of being dropped — including
inputs pressed while holding block, which fire when the fighter is free.
Single-player mode plays against a CPU opponent (easy / normal / hard —
press 3 on the title or select screen to change; the select-screen choice
takes effect immediately) that approaches, strikes, blocks
and jumps. A quiet bass/arpeggio music bed loops under the fight.

## Tech

Vanilla JavaScript + Canvas 2D, no libraries. Hand-written engine split by
job: `src/fighters.js` (roster + frame data), `src/game.js` (states, physics,
combat, rounds), `src/render.js` (stage, fighters, effects, HUD),
`src/screens.js` (title, select, help, match-end screens), `src/input.js`
(keyboard + touch), `src/ai.js` (CPU opponent), `src/audio.js`
(synthesised WebAudio impacts), `src/main.js` (boot + touch controls).
No network requests; all art is drawn in code and all sounds are synthesised.

## Entry

Built for the [make.fun best two-player fighting game bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).
`main.ts` (Node 22) copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the vendored make.fun library.

## License

MIT — see [LICENSE](LICENSE).
