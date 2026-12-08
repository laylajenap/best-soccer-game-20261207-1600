// Floodlight Derby — all drawing. Pure canvas, system fonts, no assets.
export const W = 1280;
export const H = 800;
export const PITCH = { x: 92, y: 138, w: 1096, h: 596 };
export const GOAL = { mouth: 168, depth: 34 };
export const TEAMS = [
  { name: 'FLOODLIGHT', short: 'FLD', kit: '#0fb5a8', kitDark: '#078478', shorts: '#0b2e3d', trim: '#e8fffb' },
  { name: 'DERBY ROVERS', short: 'DRB', kit: '#ff6a5e', kitDark: '#d63f34', shorts: '#33131f', trim: '#fff1e8' },
];

const FONT = '"Segoe UI", system-ui, -apple-system, Arial, sans-serif';
let crowdCache = null;

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function crowd() {
  if (crowdCache) return crowdCache;
  const c = document.createElement('canvas');
  c.width = W; c.height = 150;
  const g = c.getContext('2d');
  const rnd = seeded(20261208);
  const grad = g.createLinearGradient(0, 0, 0, 150);
  grad.addColorStop(0, '#0a1c30'); grad.addColorStop(1, '#12304d');
  g.fillStyle = grad; g.fillRect(0, 0, W, 150);
  const palette = ['#e8dcc8', '#9fd8d2', '#f2a49b', '#7fa8c9', '#e6c87a', '#c9b8e8', '#f4f4f4', '#5e8f86'];
  for (let row = 0; row < 9; row++) {
    const y = 14 + row * 15;
    for (let x = 6; x < W - 6; x += 13) {
      if (rnd() < 0.08) continue;
      const jx = x + (rnd() - 0.5) * 5;
      g.fillStyle = palette[(rnd() * palette.length) | 0];
      g.globalAlpha = 0.55 + rnd() * 0.45;
      g.beginPath(); g.arc(jx, y + (rnd() - 0.5) * 3, 3.4, 0, Math.PI * 2); g.fill();
      g.fillRect(jx - 3.4, y + 3, 6.8, 6);
    }
  }
  g.globalAlpha = 1;
  // banners
  const banners = [['FLOODLIGHT DERBY', '#0fb5a8'], ['COME ON FLOODLIGHT', '#e8fffb'], ['DERBY ROVERS', '#ff6a5e'], ['ONE CITY · ONE DERBY', '#e6c87a']];
  banners.forEach(([text, color], i) => {
    const bx = 70 + i * 305;
    g.fillStyle = 'rgba(4,18,30,0.88)';
    g.fillRect(bx, 96, 262, 34);
    g.strokeStyle = color; g.lineWidth = 2; g.strokeRect(bx, 96, 262, 34);
    g.fillStyle = color;
    g.font = `800 19px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, bx + 131, 114);
  });
  crowdCache = c;
  return c;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawStadium(g, t) {
  g.fillStyle = '#07131f'; g.fillRect(0, 0, W, H);
  g.drawImage(crowd(), 0, 0);
  // floodlight towers + glow
  for (const fx of [58, W - 58]) {
    const glow = g.createRadialGradient(fx, 46, 4, fx, 46, 260);
    glow.addColorStop(0, 'rgba(255,246,200,0.5)');
    glow.addColorStop(1, 'rgba(255,246,200,0)');
    g.fillStyle = glow; g.fillRect(fx - 260, 0, 520, 330);
    g.fillStyle = '#22384d'; g.fillRect(fx - 3, 52, 6, 92);
    g.fillStyle = '#16283a'; roundRect(g, fx - 30, 16, 60, 38, 6); g.fill();
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      g.fillStyle = (Math.sin(t * 2 + r + c) > -0.92) ? '#fff6c8' : '#d8cf9e';
      g.beginPath(); g.arc(fx - 20 + c * 13.5, 27 + r * 16, 4.6, 0, Math.PI * 2); g.fill();
    }
  }
  // ad boards along the bottom
  const boards = ['FLOODLIGHT DERBY', 'DERBY DAY', 'TEAL vs CORAL', 'FLOODLIGHT DERBY', 'DERBY DAY', 'TEAL vs CORAL'];
  boards.forEach((text, i) => {
    const bx = i * (W / 6);
    g.fillStyle = i % 2 ? '#0b2e3d' : '#0e4256';
    g.fillRect(bx, 748, W / 6, 52);
    g.fillStyle = i % 2 ? '#9fd8d2' : '#e8fffb';
    g.font = `800 21px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, bx + W / 12, 775);
  });
}

function drawPitch(g) {
  const { x, y, w, h } = PITCH;
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 ? '#2e9e57' : '#35ad62';
    g.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  const shade = g.createRadialGradient(W / 2, y + h / 2, 180, W / 2, y + h / 2, 820);
  shade.addColorStop(0, 'rgba(255,255,220,0.10)');
  shade.addColorStop(1, 'rgba(0,40,20,0.22)');
  g.fillStyle = shade; g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(255,255,255,0.92)';
  g.lineWidth = 3;
  g.strokeRect(x, y, w, h);
  g.beginPath(); g.moveTo(W / 2, y); g.lineTo(W / 2, y + h); g.stroke();
  g.beginPath(); g.arc(W / 2, y + h / 2, 82, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(W / 2, y + h / 2, 4.5, 0, Math.PI * 2); g.fill();
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    g.strokeRect(side === 0 ? gx : gx - 150, y + h / 2 - 165, 150, 330);
    g.strokeRect(side === 0 ? gx : gx - 62, y + h / 2 - 82, 62, 164);
    g.beginPath(); g.arc(gx + dir * 104, y + h / 2, 4, 0, Math.PI * 2); g.fill();
    g.beginPath();
    g.arc(gx + dir * 104, y + h / 2, 66, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    g.stroke();
    // corner arcs
    for (const cy of [y, y + h]) {
      const a0 = side === 0 ? (cy === y ? 0 : -Math.PI / 2) : (cy === y ? Math.PI / 2 : Math.PI);
      g.beginPath(); g.arc(gx, cy, 14, a0, a0 + Math.PI / 2); g.stroke();
    }
  }
}

function drawGoal(g, side) {
  const { x, y, w, h } = PITCH;
  const gx = side === 0 ? x : x + w;
  const dir = side === 0 ? -1 : 1;
  const top = y + h / 2 - GOAL.mouth / 2;
  const nx = gx + dir * GOAL.depth;
  g.fillStyle = 'rgba(240,248,255,0.16)';
  g.fillRect(Math.min(gx, nx), top, GOAL.depth, GOAL.mouth);
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(gx + dir * (GOAL.depth / 4) * i, top); g.lineTo(gx + dir * (GOAL.depth / 4) * i, top + GOAL.mouth); g.stroke();
  }
  for (let i = 0; i <= 8; i++) {
    g.beginPath(); g.moveTo(Math.min(gx, nx), top + (GOAL.mouth / 8) * i); g.lineTo(Math.max(gx, nx), top + (GOAL.mouth / 8) * i); g.stroke();
  }
  g.strokeStyle = '#ffffff'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(gx, top); g.lineTo(gx, top + GOAL.mouth); g.stroke();
  g.fillStyle = '#fff';
  for (const py of [top, top + GOAL.mouth]) { g.beginPath(); g.arc(gx, py, 5, 0, Math.PI * 2); g.fill(); }
}

function drawPlayer(g, p, G) {
  const team = TEAMS[p.team];
  const bob = Math.sin(G.t * 9 + p.phase) * (p.speedNow > 12 ? 1.6 : 0.5);
  // shadow
  g.fillStyle = 'rgba(0,30,15,0.35)';
  g.beginPath(); g.ellipse(p.x + 3, p.y + 17, 15, 5.5, 0, 0, Math.PI * 2); g.fill();
  if (p === G.controlled && G.state === 'play') {
    g.strokeStyle = '#ffe45e'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(p.x, p.y + 16, 19, 7.5, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffe45e';
    g.beginPath();
    g.moveTo(p.x - 7, p.y - 34 + bob); g.lineTo(p.x + 7, p.y - 34 + bob); g.lineTo(p.x, p.y - 25 + bob);
    g.closePath(); g.fill();
  }
  const dive = p.diveT > 0 ? Math.sign(p.diveDir || 1) : 0;
  g.save();
  g.translate(p.x, p.y + bob * 0.4);
  if (dive) g.rotate(dive * 0.85 * Math.min(1, p.diveT * 4));
  const runSwing = Math.sin(G.t * 11 + p.phase) * Math.min(1, p.speedNow / 160);
  // legs
  g.strokeStyle = team.shorts; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-4, 6); g.lineTo(-5 + runSwing * 7, 16); g.stroke();
  g.beginPath(); g.moveTo(4, 6); g.lineTo(5 - runSwing * 7, 16); g.stroke();
  // boots
  g.fillStyle = '#17202a';
  g.beginPath(); g.arc(-5 + runSwing * 7, 17, 3.4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(5 - runSwing * 7, 17, 3.4, 0, Math.PI * 2); g.fill();
  // shorts
  g.fillStyle = team.shorts; roundRect(g, -9, 0, 18, 10, 3); g.fill();
  // torso / kit with sash
  const kitGrad = g.createLinearGradient(0, -18, 0, 4);
  kitGrad.addColorStop(0, team.kit); kitGrad.addColorStop(1, team.kitDark);
  g.fillStyle = kitGrad; roundRect(g, -11, -18, 22, 21, 6); g.fill();
  g.save(); roundRect(g, -11, -18, 22, 21, 6); g.clip();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath(); g.moveTo(-11, -6); g.lineTo(11, -16); g.lineTo(11, -9); g.lineTo(-11, 1); g.closePath(); g.fill();
  g.restore();
  // arms
  g.strokeStyle = p.skin; g.lineWidth = 5;
  const armSwing = p.celebrate ? -14 : runSwing * 6;
  g.beginPath(); g.moveTo(-10, -13); g.lineTo(-15, -13 + (p.celebrate ? -12 : armSwing)); g.stroke();
  g.beginPath(); g.moveTo(10, -13); g.lineTo(15, -13 + (p.celebrate ? -12 : -armSwing)); g.stroke();
  if (p.role === 'GK') {
    g.fillStyle = '#ffe45e';
    g.beginPath(); g.arc(-15, -13 + (p.celebrate ? -12 : armSwing), 4.4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(15, -13 + (p.celebrate ? -12 : -armSwing), 4.4, 0, Math.PI * 2); g.fill();
  }
  // head + hair
  g.fillStyle = p.skin;
  g.beginPath(); g.arc(0, -25, 7.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = p.hair;
  g.beginPath(); g.arc(0, -27.5, 7.4, Math.PI * 1.02, Math.PI * 1.98); g.fill();
  g.fillRect(-7.4, -28.5, 14.8, 3.4);
  // number
  g.fillStyle = team.trim;
  g.font = `800 11px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(p.number), 0, -8.5);
  g.restore();
}

function drawBall(g, G) {
  const b = G.ball;
  const lift = Math.min(26, b.z * 0.55);
  g.fillStyle = 'rgba(0,30,15,0.4)';
  g.beginPath(); g.ellipse(b.x + 3 + lift * 0.4, b.y + 8, 9 - lift * 0.12, 3.6, 0, 0, Math.PI * 2); g.fill();
  const by = b.y - lift;
  const grad = g.createRadialGradient(b.x - 3, by - 3, 1, b.x, by, 10);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#c9d4dd');
  g.fillStyle = grad;
  g.beginPath(); g.arc(b.x, by, 9, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(20,35,50,0.5)'; g.lineWidth = 1; g.stroke();
  g.fillStyle = '#17202a';
  for (let i = 0; i < 5; i++) {
    const a = b.spin + (i / 5) * Math.PI * 2;
    g.beginPath(); g.arc(b.x + Math.cos(a) * 5.4, by + Math.sin(a) * 5.4, 2.1, 0, Math.PI * 2); g.fill();
  }
  g.beginPath(); g.arc(b.x, by, 2.6, 0, Math.PI * 2); g.fill();
}

function drawHud(g, G) {
  const mins = Math.floor(G.clock / 60);
  const secs = Math.floor(G.clock % 60);
  const clockText = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  g.fillStyle = 'rgba(4,18,30,0.88)';
  roundRect(g, W / 2 - 292, 8, 584, 54, 12); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1.5; roundRect(g, W / 2 - 292, 8, 584, 54, 12); g.stroke();
  g.textBaseline = 'middle';
  g.fillStyle = TEAMS[0].kit; roundRect(g, W / 2 - 278, 20, 30, 30, 6); g.fill();
  g.fillStyle = TEAMS[1].kit; roundRect(g, W / 2 + 248, 20, 30, 30, 6); g.fill();
  g.fillStyle = '#e8fffb'; g.font = `800 21px ${FONT}`; g.textAlign = 'right';
  g.fillText(TEAMS[0].name, W / 2 - 62, 36);
  g.textAlign = 'left'; g.fillStyle = '#fff1e8';
  g.fillText(TEAMS[1].name, W / 2 + 62, 36);
  g.fillStyle = '#ffffff'; g.font = `900 34px ${FONT}`; g.textAlign = 'center';
  g.fillText(`${G.score[0]} – ${G.score[1]}`, W / 2, 34);
  g.fillStyle = '#ffe45e'; g.font = `800 17px ${FONT}`;
  g.fillText(clockText, W / 2, 54);
  // stamina + momentum, bottom-left / bottom-right above boards
  g.fillStyle = 'rgba(4,18,30,0.75)'; roundRect(g, 18, 706, 196, 34, 9); g.fill();
  g.fillStyle = '#cfe8e2'; g.font = `700 12px ${FONT}`; g.textAlign = 'left';
  g.fillText('STAMINA', 30, 724);
  g.fillStyle = 'rgba(255,255,255,0.2)'; roundRect(g, 96, 716, 104, 10, 5); g.fill();
  g.fillStyle = G.stamina > 0.3 ? '#0fb5a8' : '#ffb02e';
  roundRect(g, 96, 716, 104 * Math.max(0, Math.min(1, G.stamina)), 10, 5); g.fill();
  g.fillStyle = 'rgba(4,18,30,0.75)'; roundRect(g, W - 214, 706, 196, 34, 9); g.fill();
  g.fillStyle = '#cfe8e2'; g.fillText('MOMENTUM', W - 202, 724);
  g.fillStyle = TEAMS[0].kit; roundRect(g, W - 118, 716, 104 * G.momentum, 10, 5); g.fill();
  g.fillStyle = TEAMS[1].kit; roundRect(g, W - 118 + 104 * G.momentum, 716, 104 * (1 - G.momentum), 10, 5); g.fill();
  if (G.muted) {
    g.fillStyle = 'rgba(4,18,30,0.8)'; roundRect(g, 18, 8, 92, 30, 8); g.fill();
    g.fillStyle = '#fff'; g.font = `700 14px ${FONT}`; g.textAlign = 'center';
    g.fillText('MUTED (M)', 64, 24);
  }
}

function drawPower(g, G) {
  if (G.charge <= 0) return;
  const p = G.controlled;
  const w = 74;
  g.fillStyle = 'rgba(4,18,30,0.8)'; roundRect(g, p.x - w / 2, p.y + 26, w, 13, 6); g.fill();
  const grad = g.createLinearGradient(p.x - w / 2, 0, p.x + w / 2, 0);
  grad.addColorStop(0, '#0fb5a8'); grad.addColorStop(0.65, '#ffe45e'); grad.addColorStop(1, '#ff5040');
  g.fillStyle = grad; roundRect(g, p.x - w / 2 + 2, p.y + 28.5, (w - 4) * G.charge, 8, 4); g.fill();
  // aim arrow
  const a = G.aimAngle;
  g.strokeStyle = 'rgba(255,228,94,0.9)'; g.lineWidth = 3; g.setLineDash([7, 6]);
  g.beginPath();
  g.moveTo(G.ball.x + Math.cos(a) * 16, G.ball.y + Math.sin(a) * 16);
  g.lineTo(G.ball.x + Math.cos(a) * (52 + G.charge * 70), G.ball.y + Math.sin(a) * (52 + G.charge * 70));
  g.stroke(); g.setLineDash([]);
}

function panel(g, x, y, w, h) {
  g.fillStyle = 'rgba(4,18,30,0.9)';
  roundRect(g, x, y, w, h, 20); g.fill();
  g.strokeStyle = 'rgba(159,216,210,0.55)'; g.lineWidth = 2;
  roundRect(g, x, y, w, h, 20); g.stroke();
}

function drawMenu(g, G) {
  g.fillStyle = 'rgba(3,12,22,0.45)'; g.fillRect(0, 0, W, H);
  panel(g, W / 2 - 360, 128, 720, 520);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#9fd8d2'; g.font = `800 20px ${FONT}`;
  g.fillText('ONE CITY · ONE DERBY · UNDER THE LIGHTS', W / 2, 176);
  g.fillStyle = '#ffffff'; g.font = `900 76px ${FONT}`;
  g.fillText('FLOODLIGHT', W / 2, 238);
  g.fillStyle = '#0fb5a8'; g.font = `900 76px ${FONT}`;
  g.fillText('DERBY', W / 2, 312);
  g.fillStyle = '#d7ece8'; g.font = `600 20px ${FONT}`;
  g.fillText('Six-a-side arcade soccer. Beat the Rovers before full time.', W / 2, 366);
  // difficulty pills
  const diffs = ['EASY', 'NORMAL', 'HARD'];
  diffs.forEach((d, i) => {
    const bx = W / 2 - 225 + i * 156;
    const active = G.difficulty === i;
    g.fillStyle = active ? '#0fb5a8' : 'rgba(255,255,255,0.1)';
    roundRect(g, bx, 396, 138, 44, 22); g.fill();
    g.fillStyle = active ? '#04222b' : '#d7ece8';
    g.font = `800 18px ${FONT}`;
    g.fillText(d, bx + 69, 419);
  });
  // play button
  const pulse = 1 + Math.sin(G.t * 3.2) * 0.02;
  g.save(); g.translate(W / 2, 492); g.scale(pulse, pulse);
  g.fillStyle = '#ffe45e'; roundRect(g, -150, -32, 300, 64, 32); g.fill();
  g.fillStyle = '#231a02'; g.font = `900 28px ${FONT}`;
  g.fillText('▶  KICK OFF', 0, 2);
  g.restore();
  g.fillStyle = '#a9c8c2'; g.font = `600 16.5px ${FONT}`;
  g.fillText('WASD / Arrows move · Shift sprint · Hold Space shoot · K pass · L through ball', W / 2, 562);
  g.fillText('Q switch player · Tackle with Space/K when defending · P pause · M mute · Mouse aims', W / 2, 590);
  g.fillStyle = '#7fa8a0'; g.font = `600 14.5px ${FONT}`;
  g.fillText('Click KICK OFF or press Enter · 1/2/3 pick difficulty', W / 2, 620);
}

function drawPause(g, G) {
  g.fillStyle = 'rgba(3,12,22,0.55)'; g.fillRect(0, 0, W, H);
  panel(g, W / 2 - 300, 218, 600, 364);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#fff'; g.font = `900 52px ${FONT}`;
  g.fillText('PAUSED', W / 2, 282);
  g.fillStyle = '#d7ece8'; g.font = `600 19px ${FONT}`;
  const lines = [
    'WASD / Arrows — move        Shift — sprint',
    'Hold Space / J — charge shot, release to shoot',
    'K / X — pass        L — through ball / lob',
    'Space / K defending — tackle & pressure',
    'Q / Tab — switch player        Mouse — aim',
    'P / Esc — resume        M — mute',
  ];
  lines.forEach((line, i) => g.fillText(line, W / 2, 348 + i * 34));
}

function drawBanner(g, G) {
  if (!G.banner) return;
  const a = Math.min(1, G.banner.t * 3);
  g.save(); g.globalAlpha = a;
  g.fillStyle = 'rgba(4,18,30,0.72)';
  g.fillRect(0, 318, W, 128);
  g.fillStyle = G.banner.color; g.fillRect(0, 318, W, 5); g.fillRect(0, 441, W, 5);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.font = `900 74px ${FONT}`;
  g.fillText(G.banner.text, W / 2, 368);
  g.fillStyle = '#ffe45e'; g.font = `800 26px ${FONT}`;
  g.fillText(G.banner.sub || '', W / 2, 420);
  g.restore();
}

function drawFullTime(g, G) {
  g.fillStyle = 'rgba(3,12,22,0.5)'; g.fillRect(0, 0, W, H);
  panel(g, W / 2 - 340, 170, 680, 440);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#9fd8d2'; g.font = `800 22px ${FONT}`;
  g.fillText('FULL TIME', W / 2, 228);
  const [a, b] = G.score;
  g.fillStyle = '#fff'; g.font = `900 64px ${FONT}`;
  g.fillText(a > b ? 'FLOODLIGHT WIN!' : a < b ? 'ROVERS TAKE IT' : 'HONOURS EVEN', W / 2, 292);
  g.font = `800 30px ${FONT}`; g.fillStyle = '#d7ece8';
  g.fillText(`${TEAMS[0].name}   ${a} – ${b}   ${TEAMS[1].name}`, W / 2, 356);
  g.font = `600 20px ${FONT}`; g.fillStyle = '#a9c8c2';
  g.fillText(`Shots ${G.stats.shots[0]}–${G.stats.shots[1]}   ·   On target ${G.stats.onTarget[0]}–${G.stats.onTarget[1]}   ·   Tackles ${G.stats.tackles}`, W / 2, 404);
  g.fillText(a > b ? 'The teal half of the city sings into the night.' : a < b ? 'The coral end goes home happy. Run it back?' : 'Nobody blinked. The derby ends level.', W / 2, 442);
  g.fillStyle = '#ffe45e'; roundRect(g, W / 2 - 170, 482, 340, 62, 31); g.fill();
  g.fillStyle = '#231a02'; g.font = `900 26px ${FONT}`;
  g.fillText('↻  PLAY AGAIN', W / 2, 514);
  g.fillStyle = '#7fa8a0'; g.font = `600 15px ${FONT}`;
  g.fillText('Click PLAY AGAIN or press Enter', W / 2, 576);
}

function drawConfetti(g, G) {
  for (const c of G.confetti) {
    g.save();
    g.translate(c.x, c.y); g.rotate(c.rot);
    g.fillStyle = c.color; g.globalAlpha = Math.min(1, c.life);
    g.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2);
    g.restore();
  }
  g.globalAlpha = 1;
}

export function draw(g, G) {
  drawStadium(g, G.t);
  drawPitch(g);
  drawGoal(g, 0); drawGoal(g, 1);
  const sorted = [...G.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(g, p, G);
  drawBall(g, G);
  drawPower(g, G);
  drawConfetti(g, G);
  if (G.state !== 'menu') drawHud(g, G);
  drawBanner(g, G);
  if (G.state === 'menu') drawMenu(g, G);
  if (G.state === 'pause') drawPause(g, G);
  if (G.state === 'fulltime') drawFullTime(g, G);
  if (G.message && G.state === 'play') {
    g.fillStyle = 'rgba(4,18,30,0.8)'; roundRect(g, W / 2 - 190, 668, 380, 36, 10); g.fill();
    g.fillStyle = '#fff'; g.font = `700 17px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(G.message, W / 2, 687);
  }
}
