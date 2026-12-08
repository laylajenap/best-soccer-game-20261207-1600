# Floodlight Derby

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/laylajenap/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/laylajenap/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A 6-a-side arcade soccer game under the floodlights. You play **DERBY** (red)
against the AI **ROVERS** (blue) in a two-minute match (90 match minutes on the
clock). Everything is drawn with canvas code and every sound is synthesized with
WebAudio — no external libraries, fonts, images, or network requests.

## Features

- Full striped pitch with penalty boxes, arcs, corner flags areas, netted goals,
  animated crowd, ad boards, floodlight glow, and a night vignette.
- Twelve animated players with jersey numbers, run cycles, shadows, and a
  highlighted active player with a stamina bar.
- Ball physics with friction, spin curve, and post rebounds.
- AI team shape that slides with the ball, pressing, support runs, dribbling,
  passing, shooting, and goalkeepers who track play and dive at shots.
- Three difficulties (Easy / Normal / Hard) affecting AI speed, reaction,
  pressing, tackle success, and shot accuracy.
- Throw-ins, corners, goal kicks, fouls for tackles from behind, kickoff resets,
  goal banners with confetti, pause screen, and full-time statistics
  (shots, shots on target, possession).
- Synthesized kick, pass, tackle, post, whistle, save, and goal-cheer sounds.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move the active player |
| Shift | Sprint (drains stamina; empty stamina means slower running) |
| Hold Space or J | Charge a shot; release to shoot |
| Space or J (no ball) | Tackle / lunge |
| K or X | Pass to the best-placed teammate in your aim direction |
| L | Through ball into space |
| Q or Tab | Switch to the teammate nearest the ball |
| Mouse | Aim shots and passes; click also charges a shot |
| 1 / 2 / 3 or D (menu) | Choose difficulty |
| Enter / click | Kick off from the menu |
| P or Esc | Pause / resume |
| M | Mute / unmute |
| R | Restart (from pause or full time) |

## Run it

Requires Node.js 22 or newer (for TypeScript type stripping).

```sh
node serve.ts
# open http://localhost:5173/
```

Build the submission dossier (copies `game/` and `screenshots/` to the output
directory and writes `dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=/tmp/floodlight-output node main.ts
```

## Structure

- `game/index.html` — page shell and canvas.
- `game/src/boot.js` — entry point, global keys, scene staging (`?scene=menu|attack|goal|fulltime`).
- `game/src/engine.js` — match simulation: physics, possession, set pieces, stats.
- `game/src/ai.js` — formation, team shape, difficulty tuning.
- `game/src/draw.js` — stadium, pitch, players, HUD, menus.
- `game/src/input.js` — keyboard and mouse state.
- `game/src/audio.js` — WebAudio sound synthesis.
- `main.ts` — dossier builder. `serve.ts` — local static server.
- `screenshots/` — menu, attack, goal, and full-time captures (1280x800).
