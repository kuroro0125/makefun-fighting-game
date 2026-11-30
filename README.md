[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/kuroro0125/makefun-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/kuroro0125/makefun-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

# Ember Clash — Two-Player Fighting Game

A complete, original two-player fighting game that runs offline in a desktop
browser from static files. Two fighters, one keyboard, one sunset dojo.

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

On phones, on-screen touch buttons drive Player 1.

## Fighters

- **Kira, the Swift Blade** — fast light striker; special: Ember Dash, a lunging slash.
- **Bruno, the Stone Fist** — heavy bruiser with huge reach; special: Quake Slam.
- **Vex, the Spark Witch** — ranged trickster; special: Wisp Bolt, a travelling fireball.

## Rules

Best of 3 rounds, 60 seconds a round. Punches have distinct reach and
recovery, specials have cooldowns, blocking stops most damage (1 chip),
hits cause hitstun, knockback, hitstop and screen shake, and a round ends
by KO or by the timer, with the higher health winning. Single-player mode
plays against a CPU opponent that approaches, strikes, blocks and jumps.

## Tech

Vanilla JavaScript + Canvas 2D, no libraries. Hand-written engine split by
job: `src/fighters.js` (roster + frame data), `src/game.js` (states, physics,
combat, rounds), `src/render.js` (stage, fighters, HUD), `src/input.js`
(keyboard + touch), `src/ai.js` (CPU opponent), `src/audio.js`
(synthesised WebAudio impacts). No network requests; all art is drawn in
code and all sounds are synthesised.

## Entry

Built for the [make.fun best two-player fighting game bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).
`main.ts` (Node 22) copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the vendored make.fun library.

## License

MIT — see [LICENSE](LICENSE).
