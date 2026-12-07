# Derby Senja

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Mumet69/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Mumet69/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

**Derby Senja** is an original 5 v 5 soccer game played at dusk under the
stands: **Senja United** (sunset orange) host **Teluk Rovers** (bay teal)
in a two-minute derby. You control the Senja player nearest the ball —
dribble, pass, shoot, sprint on a stamina budget — while your teammates
make support runs and the Rovers press, mark and dive to save.

## How to play

- **WASD / arrow keys** — move the controlled player (ringed, with a marker)
- **Space** or **click** in the attacking box — shoot
- **X** or **click** a teammate — pass (click anywhere to pass toward it)
- **Shift** — sprint (drains stamina, shown under your player)
- **R** — restart the match, **M** — mute

A goal stops play for a celebration while the crowd jumps and cheers, then
play restarts from kick-off. The clock counts down from 2:00; at 0:00 the
referee blows three times and the full-time screen shows the result and the
match stats.

## What is inside

- `game/index.html` — the page; everything is drawn on one canvas
- `game/src/config.js` — pitch, teams, formations and tuning
- `game/src/input.js` — keyboard and mouse intents
- `game/src/physics.js` — ball physics, tackles, goals and restarts
- `game/src/ai.js` — pressing, marking, support runs and goalkeeping
- `game/src/render.js` — pitch, kits, ball, crowd, scoreboard and banners
- `game/src/audio.js` — whistles, kicks and crowd noise, synthesised live
- `game/src/main.js` — the match: state machine, possession and the clock

No network requests, no libraries, no copied art or names — the game is
plain canvas JavaScript and runs offline from its own files.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand the entry in with `MAKEFUN_OUTPUT_DIR=out node main.ts`, which copies
`game/` and `screenshots/` and writes `out/dossier.json`.
