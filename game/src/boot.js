// Entry point: wire input, sound, simulation and rendering together.
import { Game } from './engine.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { draw } from './draw.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();
const game = new Game(sound);
const input = new Input(canvas);
input.onFirstGesture = () => sound.ensure();

// Deterministic scene staging for screenshots: ?scene=menu|attack|goal|fulltime
const scene = new URLSearchParams(window.location.search).get('scene');
if (scene) game.stage(scene);

function handleGlobalKeys() {
  if (input.hit('m')) {
    sound.toggleMute();
    if (!sound.muted) sound.click();
  }
  if (game.mode === 'menu') {
    if (input.hit('1')) { game.difficulty = 0; sound.click(); }
    if (input.hit('2')) { game.difficulty = 1; sound.click(); }
    if (input.hit('3')) { game.difficulty = 2; sound.click(); }
    if (input.hit('d')) game.cycleDifficulty(1);
    if (input.hit('enter') || input.mouse.clicked) {
      // Clicking a difficulty button selects it instead of starting.
      const mx = input.mouse.x;
      const my = input.mouse.y;
      let picked = false;
      if (input.mouse.clicked && my >= 352 && my <= 404) {
        for (let i = 0; i < 3; i++) {
          const bx = 400 + i * 170;
          if (mx >= bx && mx <= bx + 150) {
            game.difficulty = i;
            sound.click();
            picked = true;
          }
        }
      }
      if (!picked) game.startMatch();
    }
    return;
  }
  if (game.mode === 'fulltime') {
    if (input.hit('r', 'enter') || input.mouse.clicked) game.startMatch();
    return;
  }
  if (input.hit('p', 'escape')) {
    game.paused = !game.paused;
    sound.click();
  }
  if (game.paused) {
    if (input.hit('r')) { game.paused = false; game.startMatch(); }
    if (input.hit('d')) game.cycleDifficulty(1);
  }
}

let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  dt = Math.min(dt, 1 / 30);
  handleGlobalKeys();
  if (!game.paused) game.update(dt, input);
  else game.time += dt;
  draw(ctx, game);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
