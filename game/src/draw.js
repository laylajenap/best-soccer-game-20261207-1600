// All rendering: stadium, crowd, pitch, players, HUD and overlays.
import { PITCH, GOAL, DIFFICULTIES } from './ai.js';
import { TEAMS } from './engine.js';

const W = 1280;
const H = 800;

// Deterministic pseudo-random for crowd / grass texture.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const crowdDots = (() => {
  const rand = rng(20261207);
  const colors = ['#e8e3d8', '#c94f4f', '#4f7dc9', '#e0b34f', '#7ac98a', '#b48ce0', '#e07b4f', '#d8d8e8'];
  const dots = [];
  for (let i = 0; i < 2600; i++) {
    const top = rand() < 0.5;
    dots.push({
      x: 20 + rand() * (W - 40),
      y: top ? 8 + rand() * 62 : H - 70 + rand() * 62,
      r: 2.2 + rand() * 2.4,
      color: colors[Math.floor(rand() * colors.length)],
      phase: rand() * 6.28,
    });
  }
  return dots;
})();

const grassNoise = (() => {
  const rand = rng(777);
  const dots = [];
  for (let i = 0; i < 900; i++) {
    dots.push({
      x: PITCH.x + rand() * PITCH.w,
      y: PITCH.y + rand() * PITCH.h,
      r: 1 + rand() * 2,
      light: rand() < 0.5,
    });
  }
  return dots;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStadium(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0b1d33');
  grad.addColorStop(0.5, '#0a2e1a');
  grad.addColorStop(1, '#081a2b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Crowd banks with a travelling wave; excitement makes them bounce.
  const bounce = 1.5 + game.crowdExcite * 7;
  for (const d of crowdDots) {
    const wave = Math.sin(game.time * (2 + game.crowdExcite * 5) + d.x * 0.012 + d.phase);
    ctx.fillStyle = d.color;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(d.x, d.y + wave * bounce * 0.35, d.r, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Ad boards.
  const boards = ['FLOODLIGHT DERBY', 'DERBY COLA', 'NIGHT LEAGUE', 'TURBO BOOTS', 'FLOODLIGHT DERBY', 'MOONLIGHT MOTORS'];
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const bw = W / boards.length;
  boards.forEach((text, i) => {
    ctx.fillStyle = i % 2 ? '#10294d' : '#3d0f16';
    ctx.fillRect(i * bw + 2, 74, bw - 4, 30);
    ctx.fillRect(i * bw + 2, H - 104, bw - 4, 30);
    ctx.fillStyle = '#f5f0dc';
    ctx.fillText(text, i * bw + bw / 2, 90);
    ctx.fillText(text, i * bw + bw / 2, H - 88);
  });

  // Floodlight glow in the four corners.
  for (const [x, y] of [[40, 40], [W - 40, 40], [40, H - 40], [W - 40, H - 40]]) {
    const glow = ctx.createRadialGradient(x, y, 4, x, y, 330);
    glow.addColorStop(0, 'rgba(255,250,210,0.5)');
    glow.addColorStop(0.25, 'rgba(255,250,210,0.16)');
    glow.addColorStop(1, 'rgba(255,250,210,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 330, y - 330, 660, 660);
    ctx.fillStyle = '#fff8d6';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, 6.29);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes.
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 ? '#1d7a3a' : '#229544';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  for (const d of grassNoise) {
    ctx.fillStyle = d.light ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, 6.29);
    ctx.fill();
  }
  // Apron shading.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 10;
  ctx.strokeRect(x - 5, y - 5, w + 10, h + 10);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 92, 0, 6.29);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 5, 0, 6.29);
  ctx.fill();

  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    // Penalty box and six-yard box.
    ctx.strokeRect(side === 0 ? gx : gx - 165, 400 - 185, 165, 370);
    ctx.strokeRect(side === 0 ? gx : gx - 62, 400 - 92, 62, 184);
    // Penalty spot + arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 118, 400, 4.5, 0, 6.29);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 118, 400, 74, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const dir = side === 0 ? -1 : 1;
  const back = gx + dir * GOAL.depth;
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  const left = Math.min(gx, back);
  for (let i = 0; i <= 5; i++) {
    const nx = left + (GOAL.depth / 5) * i;
    ctx.beginPath();
    ctx.moveTo(nx, GOAL.top);
    ctx.lineTo(nx, GOAL.bottom);
    ctx.stroke();
  }
  for (let i = 0; i <= 10; i++) {
    const ny = GOAL.top + ((GOAL.bottom - GOAL.top) / 10) * i;
    ctx.beginPath();
    ctx.moveTo(left, ny);
    ctx.lineTo(left + GOAL.depth, ny);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(left, GOAL.top, GOAL.depth, GOAL.bottom - GOAL.top);
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx, GOAL.top);
  ctx.lineTo(back, GOAL.top);
  ctx.lineTo(back, GOAL.bottom);
  ctx.lineTo(gx, GOAL.bottom);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const py of [GOAL.top, GOAL.bottom]) {
    ctx.beginPath();
    ctx.arc(gx, py, 5.5, 0, 6.29);
    ctx.fill();
  }
}

function drawBall(ctx, game) {
  const b = game.ball;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x + 3, b.y + 7, 10, 4.5, 0, 0, 6.29);
  ctx.fill();
  // Body.
  const grad = ctx.createRadialGradient(b.x - 3, b.y - 3, 2, b.x, b.y, 10);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#c9ced6');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(b.x, b.y, 9, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Pentagon patches, rotating with travel.
  const rot = (b.x + b.y) * 0.02;
  ctx.fillStyle = '#1b2430';
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * 6.283;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 5.6, b.y + Math.sin(a) * 5.6, 2.3, 0, 6.29);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(b.x, b.y, 2.6, 0, 6.29);
  ctx.fill();
}

function drawPlayer(ctx, game, p) {
  const team = TEAMS[p.team];
  const isActive = p === game.active && game.mode === 'play';
  const running = Math.min(1, p.speedNow / 220);
  const bob = Math.abs(Math.sin(p.runPhase)) * 3 * running;
  const lean = clamp(p.vx * 0.02, -5, 5);
  const diveOffset = p.dive > 0 ? Math.sin(p.dive * Math.PI) * 26 : 0;
  const x = p.x;
  const y = p.y - bob + (p.dive > 0 ? p.diveDir * diveOffset * 0.4 : 0);

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 16, 15, 6, 0, 0, 6.29);
  ctx.fill();

  if (isActive) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 15, 20 + Math.sin(game.time * 6) * 2, 8, 0, 0, 6.29);
    ctx.stroke();
    // Arrow above the head.
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(x, y - 34 + Math.sin(game.time * 6) * 2);
    ctx.lineTo(x - 7, y - 45 + Math.sin(game.time * 6) * 2);
    ctx.lineTo(x + 7, y - 45 + Math.sin(game.time * 6) * 2);
    ctx.closePath();
    ctx.fill();
    // Stamina bar.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 17, y - 58, 34, 5);
    ctx.fillStyle = p.stamina > 0.25 ? '#37d67a' : '#ff5a4f';
    ctx.fillRect(x - 16, y - 57, 32 * p.stamina, 3);
  }

  ctx.save();
  ctx.translate(x + lean, y);
  if (p.dive > 0) ctx.rotate(p.diveDir * Math.sin(p.dive * Math.PI) * 1.15);
  ctx.scale(p.face, 1);

  // Legs with run swing.
  const swing = Math.sin(p.runPhase) * 9 * running;
  ctx.strokeStyle = team.skin[p.slot];
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3, 6);
  ctx.lineTo(-3 + swing, 17);
  ctx.moveTo(4, 6);
  ctx.lineTo(4 - swing, 17);
  ctx.stroke();
  // Socks + boots.
  ctx.strokeStyle = team.socks;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-3 + swing * 0.7, 13);
  ctx.lineTo(-3 + swing, 17);
  ctx.moveTo(4 - swing * 0.7, 13);
  ctx.lineTo(4 - swing, 17);
  ctx.stroke();
  ctx.fillStyle = '#14181f';
  ctx.fillRect(-7 + swing, 16, 9, 4);
  ctx.fillRect(1 - swing, 16, 9, 4);

  // Shorts.
  ctx.fillStyle = team.shorts;
  roundRect(ctx, -9, 0, 19, 10, 3);
  ctx.fill();

  // Arms.
  ctx.strokeStyle = team.skin[p.slot];
  ctx.lineWidth = 4.5;
  const armSwing = Math.sin(p.runPhase) * 7 * running;
  ctx.beginPath();
  ctx.moveTo(-8, -12);
  ctx.lineTo(-13, -2 - armSwing * 0.5);
  ctx.moveTo(9, -12);
  ctx.lineTo(14, -2 + armSwing * 0.5);
  ctx.stroke();

  // Jersey torso with trim stripe.
  ctx.fillStyle = team.shirt;
  roundRect(ctx, -10, -20, 21, 22, 6);
  ctx.fill();
  ctx.fillStyle = team.trim;
  ctx.fillRect(-10, -4, 21, 3.5);
  // Sleeves.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(-9, -14, 5, 0, 6.29);
  ctx.arc(10, -14, 5, 0, 6.29);
  ctx.fill();

  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), 0, -13);

  // Head + hair.
  ctx.fillStyle = team.skin[p.slot];
  ctx.beginPath();
  ctx.arc(1, -27, 7.5, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = p.slot % 2 ? '#241a12' : '#4a2f18';
  ctx.beginPath();
  ctx.arc(0, -30, 7, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.restore();
}

function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

function drawHUD(ctx, game) {
  // Score bug.
  ctx.fillStyle = 'rgba(6,14,24,0.88)';
  roundRect(ctx, 24, 18, 372, 52, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(40, 32, 22, 24);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(TEAMS[0].short + ' ' + game.score[0], 70, 45);
  ctx.fillStyle = '#9fb4c8';
  ctx.fillText('-', 168, 45);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(196, 32, 22, 24);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(TEAMS[1].short + ' ' + game.score[1], 226, 45);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'right';
  const minute = String(game.minute).padStart(2, '0');
  ctx.fillText(minute + "'", 382, 45);

  // Difficulty + mute hint, top right.
  ctx.fillStyle = 'rgba(6,14,24,0.8)';
  roundRect(ctx, W - 252, 18, 228, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(DIFFICULTIES[game.difficulty].name.toUpperCase(), W - 138, 36);
  ctx.fillStyle = '#9fb4c8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(game.sound.muted ? 'M: sound off' : 'M: sound on  ·  P: pause', W - 138, 58);

  // Controls footer during play.
  if (game.mode === 'play') {
    ctx.fillStyle = 'rgba(6,14,24,0.72)';
    roundRect(ctx, 240, H - 42, 800, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#dbe7f3';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('WASD move · Shift sprint · hold Space shoot / tackle · K pass · L through · Q switch · mouse aim', W / 2, H - 26);
  }

  // Shot power bar.
  if (game.charging) {
    const p = game.active;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    roundRect(ctx, p.x - 42, p.y - 78, 84, 13, 6);
    ctx.fill();
    const grad = ctx.createLinearGradient(p.x - 40, 0, p.x + 40, 0);
    grad.addColorStop(0, '#37d67a');
    grad.addColorStop(0.65, '#ffd23f');
    grad.addColorStop(1, '#ff5a4f');
    ctx.fillStyle = grad;
    roundRect(ctx, p.x - 40, p.y - 76, 80 * game.charge, 9, 4);
    ctx.fill();
  }

  // Banner (goal / set piece / kickoff).
  if (game.banner && game.mode !== 'menu') {
    const big = game.banner.text === 'GOAL!';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = big ? '#ffd23f' : '#ffffff';
    ctx.font = '900 ' + (big ? 118 : 54) + 'px system-ui, sans-serif';
    const scale = big ? 1 + Math.sin(game.time * 8) * 0.03 : 1;
    ctx.translate(W / 2, big ? 300 : 250);
    ctx.scale(scale, scale);
    ctx.fillText(game.banner.text, 0, 0);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(game.banner.sub, 0, big ? 78 : 52);
    ctx.restore();
  }
}

function drawConfetti(ctx, game) {
  for (const c of game.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = Math.min(1, c.life);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(5,16,28,0.88)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawMenu(ctx, game) {
  ctx.fillStyle = 'rgba(4,12,20,0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 118, 700, 470);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.fillText('FLOODLIGHT', W / 2, 192);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('DERBY', W / 2, 268);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#cfe0ef';
  ctx.fillText('DERBY (red) vs ROVERS (blue) · 6-a-side under the lights', W / 2, 322);

  // Difficulty buttons.
  DIFFICULTIES.forEach((d, i) => {
    const bx = 400 + i * 170;
    const selected = game.difficulty === i;
    ctx.fillStyle = selected ? '#ffd23f' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, bx, 352, 150, 52, 12);
    ctx.fill();
    ctx.fillStyle = selected ? '#1a1405' : '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText((i + 1) + '  ' + d.name, bx + 75, 379);
  });

  ctx.fillStyle = '#dbe7f3';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · Shift sprint · hold Space to charge a shot', W / 2, 448);
  ctx.fillText('K pass · L through ball · Space tackles without the ball · Q switch', W / 2, 476);
  ctx.fillText('Mouse aims shots and passes · P pause · M mute', W / 2, 504);

  const pulse = 0.75 + Math.sin(game.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#37d67a';
  ctx.font = 'bold 27px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to kick off', W / 2, 552);
  ctx.globalAlpha = 1;
}

function drawPause(ctx, game) {
  ctx.fillStyle = 'rgba(4,12,20,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 390, 220, 500, 330);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, 285);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#dbe7f3';
  const poss = possession(game);
  ctx.fillText('DERBY ' + game.score[0] + ' - ' + game.score[1] + ' ROVERS · ' + game.minute + "'", W / 2, 345);
  ctx.fillText('Shots ' + game.stats.shots[0] + ' - ' + game.stats.shots[1] +
    ' · On target ' + game.stats.onTarget[0] + ' - ' + game.stats.onTarget[1], W / 2, 385);
  ctx.fillText('Possession ' + poss[0] + '% - ' + poss[1] + '%', W / 2, 425);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('P / Esc resume · R restart · D difficulty', W / 2, 492);
}

function possession(game) {
  const total = game.stats.possession[0] + game.stats.possession[1];
  if (total <= 0) return [50, 50];
  const a = Math.round((game.stats.possession[0] / total) * 100);
  return [a, 100 - a];
}

function drawFulltime(ctx, game) {
  ctx.fillStyle = 'rgba(4,12,20,0.5)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 300, 150, 680, 460);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 68px system-ui, sans-serif';
  ctx.fillText('FULL TIME', W / 2, 228);
  const winner = game.score[0] === game.score[1]
    ? 'Honours even under the lights'
    : TEAMS[game.score[0] > game.score[1] ? 0 : 1].name + ' take the derby!';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText(game.score[0] + ' - ' + game.score[1], W / 2, 322);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#cfe0ef';
  ctx.fillText('DERBY vs ROVERS · ' + winner, W / 2, 382);
  const poss = possession(game);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#dbe7f3';
  ctx.fillText('Shots            ' + game.stats.shots[0] + '  -  ' + game.stats.shots[1], W / 2, 438);
  ctx.fillText('On target        ' + game.stats.onTarget[0] + '  -  ' + game.stats.onTarget[1], W / 2, 472);
  ctx.fillText('Possession       ' + poss[0] + '%  -  ' + poss[1] + '%', W / 2, 506);
  const pulse = 0.75 + Math.sin(game.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#37d67a';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.fillText('Press R or click for a rematch', W / 2, 566);
  ctx.globalAlpha = 1;
}

export function draw(ctx, game) {
  drawStadium(ctx, game);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);

  // Players sorted by y for simple depth, ball drawn with them.
  const sorted = [...game.players].sort((a, b) => a.y - b.y);
  let ballDrawn = false;
  for (const p of sorted) {
    if (!ballDrawn && game.ball.y < p.y) {
      drawBall(ctx, game);
      ballDrawn = true;
    }
    drawPlayer(ctx, game, p);
  }
  if (!ballDrawn) drawBall(ctx, game);

  // Night vignette.
  const vig = ctx.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 880);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,10,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  drawConfetti(ctx, game);
  if (game.mode !== 'menu') drawHUD(ctx, game);
  if (game.mode === 'menu') drawMenu(ctx, game);
  if (game.mode === 'fulltime') drawFulltime(ctx, game);
  if (game.paused && game.mode === 'play') drawPause(ctx, game);
}
