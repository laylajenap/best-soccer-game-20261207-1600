# Floodlight Derby

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/laylajenap/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/laylajenap/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 6v6 arcade soccer game under the floodlights. You are **Floodlight** (teal),
attacking left to right against the **Derby Rovers** (coral). One city, one
derby, ninety minutes in about three.

Pure canvas, no libraries, no network requests, no asset files — the stadium,
crowd, kits and every sound are drawn and synthesized in code.

## Run it

```sh
node serve.ts
# open http://localhost:8123/
```

Any static file server pointed at `game/` works too.

## How to play

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Move the highlighted player |
| Shift | Sprint (drains stamina) |
| Hold Space / J, release | Charge and shoot (mouse aims) |
| K / X | Pass to the best teammate |
| L | Through ball / lob |
| Space / K while defending | Tackle and pressure |
| Q / Tab | Switch controlled player |
| Mouse | Aim shots; hold click to charge, release to shoot |
| P / Esc | Pause |
| M | Mute |

Pick Easy, Normal or Hard on the menu (click, or keys 1/2/3), then Kick Off.

## Features

- Full match: kickoff resets after goals, match clock, scoreboard HUD,
  full-time result screen with shots/tackles stats and play-again.
- Two 6-player teams including goalkeepers who track the ball, rush loose
  balls, and dive to save.
- AI teammates hold shape and make runs; opponents press, mark, dribble,
  pass and shoot. Difficulty changes opponent speed, reaction and keeping.
- Ball physics with friction, spin, lobs, post bounces, blocks and
  deflections; throw-ins, corners and goal kicks keep play flowing.
- Stadium backdrop with crowd, banners and floodlight glow, striped pitch,
  nets, player shadows, numbered kits, shot power meter with aim arrow,
  stamina and momentum bars, goal banner and confetti.
- WebAudio-synthesized whistle, kicks, tackles, post clang, saves and goal
  cheer. Silent until your first interaction; M mutes.
- Staged screenshot scenes via `?scene=menu|attack|goal|fulltime`.

## Layout

- `game/index.html` — page shell
- `game/src/main.js` — match logic, AI, input
- `game/src/render.js` — all drawing
- `game/src/audio.js` — synthesized sound
- `serve.ts` — tiny local static server
- `main.ts` — entry builder (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — make.fun's dossier library, copied unchanged

## License

MIT — see `LICENSE`.
