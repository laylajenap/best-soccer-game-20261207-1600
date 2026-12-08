// Floodlight Derby — original 6v6 arcade soccer. No libraries, no network.
import { draw, W, H, PITCH, GOAL, TEAMS } from './render.js';
import { Sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sfx = new Sfx();
const params = new URLSearchParams(location.search);
const scene = params.get('scene') || '';
let seed = Number(params.get('seed') || 7) >>> 0;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const CX = W / 2;
const CY = PITCH.y + PITCH.h / 2;
const MATCH_SECONDS = 180; // 3 real minutes = 90 match minutes
const DIFF = [
  { oppSpeed: 168, react: 0.55, gk: 0.55, press: 1 },
  { oppSpeed: 196, react: 0.38, gk: 0.72, press: 2 },
  { oppSpeed: 226, react: 0.24, gk: 0.88, press: 2 },
];

// Formation in pitch fractions for a team attacking +x (mirrored for team 1).
const FORMATION = [
  { role: 'GK', fx: 0.035, fy: 0.5, number: 1 },
  { role: 'DF', fx: 0.2, fy: 0.3, number: 4 },
  { role: 'DF', fx: 0.2, fy: 0.7, number: 5 },
  { role: 'MF', fx: 0.38, fy: 0.38, number: 8 },
  { role: 'MF', fx: 0.38, fy: 0.62, number: 10 },
  { role: 'FW', fx: 0.47, fy: 0.5, number: 9 },
];
const SKINS = ['#f2c79b', '#c98d5e', '#8a5a3b', '#6e4630', '#e8b48c', '#a96f47'];
const HAIRS = ['#1c1c22', '#3a2a1a', '#6b4a2a', '#111111', '#8a6a3a', '#2a2a33'];

const G = {
  t: 0, state: 'menu', difficulty: 1,
  score: [0, 0], clock: 0, stamina: 1, momentum: 0.5,
  players: [], controlled: null, charge: 0, aimAngle: 0,
  banner: null, message: '', messageT: 0, confetti: [],
  stats: { shots: [0, 0], onTarget: [0, 0], tackles: 0 },
  muted: false, freeze: 0, kickoffTeam: 0, lastTouch: 0,
  ball: { x: CX, y: CY, vx: 0, vy: 0, z: 0, vz: 0, spin: 0, owner: null, intended: null, passT: 0 },
};
const keys = new Set();
const mouse = { x: CX + 200, y: CY, down: false, seen: false };
let switchCooldown = 0;
let tackleCooldown = 0;
let aiThink = 0;

function homePos(team, slot) {
  const fx = team === 0 ? slot.fx : 1 - slot.fx;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + slot.fy * PITCH.h };
}

function makePlayers() {
  G.players = [];
  for (let team = 0; team < 2; team++) {
    FORMATION.forEach((slot, i) => {
      const home = homePos(team, slot);
      G.players.push({
        team, role: slot.role, number: slot.number, slot: i,
        x: home.x, y: home.y, hx: home.x, hy: home.y,
        vx: 0, vy: 0, speedNow: 0, face: team === 0 ? 0 : Math.PI,
        phase: rnd() * Math.PI * 2, skin: SKINS[(i + team * 3) % SKINS.length],
        hair: HAIRS[(i * 2 + team) % HAIRS.length],
        diveT: 0, diveDir: 0, celebrate: false, aiT: rnd() * 0.4, tx: home.x, ty: home.y,
      });
    });
  }
}

function teamPlayers(team) { return G.players.filter(p => p.team === team); }
function goalX(team) { return team === 0 ? PITCH.x + PITCH.w : PITCH.x; } // goal a team attacks
function ownGoalX(team) { return team === 0 ? PITCH.x : PITCH.x + PITCH.w; }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function nearestToBall(team, excludeGK = true) {
  let best = null, bd = 1e9;
  for (const p of teamPlayers(team)) {
    if (excludeGK && p.role === 'GK') continue;
    const d = dist(p, G.ball);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function resetPositions(kickoffTeam) {
  for (const p of G.players) {
    const home = homePos(p.team, FORMATION[p.slot]);
    p.x = home.x; p.y = home.y; p.vx = 0; p.vy = 0; p.celebrate = false; p.diveT = 0;
  }
  const fw = teamPlayers(kickoffTeam).find(p => p.role === 'FW');
  fw.x = CX + (kickoffTeam === 0 ? -26 : 26); fw.y = CY;
  G.ball.x = CX; G.ball.y = CY; G.ball.vx = 0; G.ball.vy = 0; G.ball.z = 0; G.ball.vz = 0;
  G.ball.owner = fw; G.ball.intended = null;
  G.lastTouch = kickoffTeam;
  G.controlled = nearestToBall(0);
  if (kickoffTeam === 0) G.controlled = fw;
  G.charge = 0;
}

function startMatch() {
  G.score = [0, 0]; G.clock = 0; G.stamina = 1; G.momentum = 0.5;
  G.stats = { shots: [0, 0], onTarget: [0, 0], tackles: 0 };
  G.confetti = []; G.banner = null; G.message = '';
  makePlayers();
  resetPositions(0);
  G.state = 'play';
  G.freeze = 0.7;
  showBanner('KICK OFF', `${TEAMS[0].name} vs ${TEAMS[1].name}`, '#0fb5a8');
  sfx.ensure(); sfx.whistle(false);
}

function showBanner(text, sub, color) { G.banner = { text, sub, color, t: 0 }; }
function showMessage(text) { G.message = text; G.messageT = 2.2; }

function spawnConfetti(x, y, colors) {
  for (let i = 0; i < 130; i++) {
    G.confetti.push({
      x: x + (rnd() - 0.5) * 220, y: y - rnd() * 60,
      vx: (rnd() - 0.5) * 190, vy: -60 - rnd() * 190,
      rot: rnd() * Math.PI, vr: (rnd() - 0.5) * 9,
      s: 7 + rnd() * 8, life: 2.2 + rnd() * 1.4,
      color: colors[(rnd() * colors.length) | 0],
    });
  }
}

function giveBall(player) {
  G.ball.owner = player;
  G.ball.intended = null;
  G.ball.vx = 0; G.ball.vy = 0; G.ball.z = 0; G.ball.vz = 0;
  G.lastTouch = player.team;
  if (player.team === 0 && player.role !== 'GK') G.controlled = player;
}

function kickBall(angle, power, lift = 0) {
  const b = G.ball;
  b.vx = Math.cos(angle) * power;
  b.vy = Math.sin(angle) * power;
  b.vz = lift;
  b.owner = null;
  b.passT = 0;
}

function bestPassTarget(from, through = false) {
  const dir = from.team === 0 ? 1 : -1;
  let best = null, bs = -1e9;
  for (const p of teamPlayers(from.team)) {
    if (p === from || p.role === 'GK') continue;
    const ahead = (p.x - from.x) * dir;
    let score = ahead * 1.4 - dist(from, p) * 0.55;
    if (through) score += ahead * 1.6;
    // prefer teammates in space
    let nearestOpp = 1e9;
    for (const o of teamPlayers(1 - from.team)) nearestOpp = Math.min(nearestOpp, dist(p, o));
    score += Math.min(nearestOpp, 160) * 0.5;
    if (mouse.seen && from.team === 0) {
      const want = Math.atan2(mouse.y - from.y, mouse.x - from.x);
      const got = Math.atan2(p.y - from.y, p.x - from.x);
      let diff = Math.abs(want - got); if (diff > Math.PI) diff = Math.PI * 2 - diff;
      score -= diff * 90;
    }
    if (score > bs) { bs = score; best = p; }
  }
  return best;
}

function doPass(from, through = false) {
  const target = bestPassTarget(from, through);
  if (!target) return;
  const dir = from.team === 0 ? 1 : -1;
  const lead = through ? 95 : 26;
  const tx = clamp(target.x + dir * lead + target.vx * 0.35, PITCH.x + 16, PITCH.x + PITCH.w - 16);
  const ty = clamp(target.y + target.vy * 0.35, PITCH.y + 16, PITCH.y + PITCH.h - 16);
  const d = Math.hypot(tx - G.ball.x, ty - G.ball.y);
  const angle = Math.atan2(ty - G.ball.y, tx - G.ball.x);
  G.ball.intended = target;
  kickBall(angle, clamp(240 + d * 1.55, 300, 760), through ? 150 : 0);
  if (through) G.ball.z = 2;
  G.lastTouch = from.team;
  sfx.pass();
}

function doShoot(from, power01) {
  const gx = goalX(from.team);
  let aimY = CY + (rnd() - 0.5) * GOAL.mouth * 0.72;
  if (from.team === 0 && mouse.seen) aimY = clamp(mouse.y, CY - GOAL.mouth / 2 + 8, CY + GOAL.mouth / 2 - 8);
  if (from.team === 1) aimY = CY + (rnd() - 0.5) * GOAL.mouth * (0.55 + G.difficulty * 0.16);
  const angle = from.team === 0 && G.charge > 0 ? G.aimAngle : Math.atan2(aimY - G.ball.y, gx - G.ball.x);
  const power = 520 + power01 * 620;
  G.ball.intended = null;
  kickBall(angle, power, power01 > 0.82 ? 90 : 0);
  G.lastTouch = from.team;
  G.stats.shots[from.team]++;
  const spread = Math.abs(Math.tan(angle)) * Math.abs(gx - G.ball.x);
  if (spread < GOAL.mouth * 0.75) G.stats.onTarget[from.team]++;
  G.momentum = clamp(G.momentum + (from.team === 0 ? 0.06 : -0.06), 0.08, 0.92);
  sfx.kick(power01);
}

function doTackle(p) {
  if (tackleCooldown > 0) return;
  tackleCooldown = 0.55;
  const owner = G.ball.owner;
  const d = dist(p, G.ball);
  p.x += Math.cos(p.face) * 14; p.y += Math.sin(p.face) * 14;
  sfx.tackle();
  if (owner && owner.team !== p.team && d < 46) {
    G.stats.tackles++;
    giveBall(p);
    showMessage('Won it back!');
    G.momentum = clamp(G.momentum + 0.04, 0.08, 0.92);
  } else if (!owner && d < 40) {
    giveBall(p);
  }
}

function switchPlayer() {
  if (switchCooldown > 0) return;
  switchCooldown = 0.25;
  const cands = teamPlayers(0).filter(p => p.role !== 'GK')
    .sort((a, b) => dist(a, G.ball) - dist(b, G.ball));
  const idx = cands.indexOf(G.controlled);
  G.controlled = cands[(idx + 1) % Math.min(3, cands.length)] || cands[0];
  sfx.click();
}

function goalScored(team) {
  G.score[team]++;
  G.momentum = clamp(G.momentum + (team === 0 ? 0.16 : -0.16), 0.05, 0.95);
  const scorer = TEAMS[team];
  showBanner(team === 0 ? 'GOAL!' : 'ROVERS GOAL', `${TEAMS[0].name} ${G.score[0]} – ${G.score[1]} ${TEAMS[1].name}`, scorer.kit);
  spawnConfetti(goalX(team), CY, [scorer.kit, '#ffe45e', '#ffffff', scorer.trim]);
  for (const p of teamPlayers(team)) p.celebrate = true;
  sfx.goal(); sfx.whistle(false);
  G.state = 'goal';
  G.freeze = 2.6;
  G.kickoffTeam = 1 - team;
}

function outOfBounds() {
  const b = G.ball;
  const top = PITCH.y, bottom = PITCH.y + PITCH.h;
  const left = PITCH.x, right = PITCH.x + PITCH.w;
  if (b.y < top - 6 || b.y > bottom + 6) {
    const team = 1 - G.lastTouch;
    b.y = clamp(b.y, top + 14, bottom - 14);
    b.x = clamp(b.x, left + 30, right - 30);
    const taker = nearestToBall(team);
    taker.x = b.x; taker.y = b.y + (b.y < CY ? 18 : -18);
    giveBall(taker);
    showMessage(team === 0 ? 'Throw-in, Floodlight' : 'Throw-in, Rovers');
    G.freeze = Math.max(G.freeze, 0.45);
    return true;
  }
  if (b.x < left - 8 || b.x > right + 8) {
    const defendingTeam = b.x < left ? 0 : 1;
    if (G.lastTouch === defendingTeam) {
      // corner for the attackers
      const team = 1 - defendingTeam;
      b.x = defendingTeam === 0 ? left + 18 : right - 18;
      b.y = b.y < CY ? top + 18 : bottom - 18;
      const taker = nearestToBall(team);
      taker.x = b.x; taker.y = b.y;
      giveBall(taker);
      showMessage(team === 0 ? 'Corner, Floodlight!' : 'Corner, Rovers');
    } else {
      const gk = teamPlayers(defendingTeam).find(p => p.role === 'GK');
      b.x = defendingTeam === 0 ? left + 70 : right - 70;
      b.y = CY;
      gk.x = b.x; gk.y = b.y;
      giveBall(gk);
      showMessage('Goal kick');
    }
    G.freeze = Math.max(G.freeze, 0.55);
    return true;
  }
  return false;
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.speedNow = 0; return; }
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step; p.y += (dy / d) * step;
  p.vx = (dx / d) * speed; p.vy = (dy / d) * speed;
  p.speedNow = speed;
  p.face = Math.atan2(dy, dx);
}

function aiPlayer(p, dt) {
  const diff = DIFF[G.difficulty];
  const b = G.ball;
  const myTeamHasBall = b.owner && b.owner.team === p.team;
  const oppHasBall = b.owner && b.owner.team !== p.team;
  const baseSpeed = p.team === 1 ? diff.oppSpeed : 196;
  const roleSpeed = p.role === 'FW' ? 1.08 : p.role === 'MF' ? 1 : 0.94;

  if (p.role === 'GK') {
    const gx = ownGoalX(p.team) + (p.team === 0 ? 34 : -34);
    const threat = Math.abs(b.x - ownGoalX(p.team)) < 300;
    let ty = CY + clamp((b.y - CY) * 0.62, -GOAL.mouth / 2 + 16, GOAL.mouth / 2 - 16);
    let tx = gx;
    if (b.owner === p) {
      // distribute after a short hold
      p.aiT -= dt;
      if (p.aiT <= 0) { doPass(p, false); p.aiT = 0.6; }
      p.speedNow = 0;
      return;
    }
    if (!b.owner && threat && Math.abs(b.x - ownGoalX(p.team)) < 130 && Math.abs(b.y - CY) < 190) {
      tx = b.x; ty = b.y; // rush the loose ball
    }
    moveToward(p, tx, ty, 235 * (p.team === 1 ? diff.gk + 0.25 : 1), dt);
    return;
  }

  if (b.owner === p) {
    // AI ball carrier (opponent, or a teammate briefly before control switches)
    const gx = goalX(p.team);
    const distGoal = Math.abs(gx - p.x);
    p.aiT -= dt;
    const nearestOpp = Math.min(...teamPlayers(1 - p.team).map(o => dist(p, o)));
    if (distGoal < 300 && Math.abs(p.y - CY) < 260 && p.aiT <= 0) {
      doShoot(p, 0.45 + rnd() * 0.45);
      p.aiT = 0.8;
      return;
    }
    if ((nearestOpp < 78 || rnd() < dt * 0.25) && p.aiT <= 0) {
      doPass(p, rnd() < 0.3);
      p.aiT = 0.7;
      return;
    }
    const weave = Math.sin(G.t * 2.4 + p.phase) * 60;
    moveToward(p, gx, CY + weave, baseSpeed * 0.92, dt);
    return;
  }

  // off-ball shape: home shifted toward the ball
  const shiftX = (b.x - CX) * (myTeamHasBall ? 0.34 : 0.26);
  const shiftY = (b.y - CY) * 0.22;
  let tx = clamp(p.hx + shiftX, PITCH.x + 24, PITCH.x + PITCH.w - 24);
  let ty = clamp(p.hy + shiftY, PITCH.y + 24, PITCH.y + PITCH.h - 24);

  if (oppHasBall) {
    const sorted = teamPlayers(p.team).filter(q => q.role !== 'GK')
      .sort((a, c) => dist(a, b) - dist(c, b));
    const rank = sorted.indexOf(p);
    const pressers = p.team === 1 ? diff.press : 2;
    if (p.team === 0 && p === G.controlled) return; // human controls
    if (rank < pressers) { tx = b.x; ty = b.y; }
    else if (rank === pressers) { tx = (tx + b.x) / 2; ty = (ty + b.y) / 2; }
    // AI tackle attempt
    if (rank === 0 && dist(p, b) < 40 && rnd() < dt * (p.team === 1 ? 2.4 - diff.react * 2 : 1.6)) {
      G.stats.tackles++;
      giveBall(p);
      if (p.team === 1) showMessage('Rovers win it back');
      sfx.tackle();
      return;
    }
  } else if (!b.owner) {
    const sorted = teamPlayers(p.team).filter(q => q.role !== 'GK')
      .sort((a, c) => dist(a, b) - dist(c, b));
    if (sorted[0] === p && !(p.team === 0 && p === G.controlled)) { tx = b.x; ty = b.y; }
  } else if (myTeamHasBall && p.role === 'FW') {
    const dir = p.team === 0 ? 1 : -1;
    tx = clamp(b.x + dir * 210, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    ty = clamp(CY + (p.hy - CY) * 0.7, PITCH.y + 40, PITCH.y + PITCH.h - 40);
  }
  if (p.team === 0 && p === G.controlled) return;
  moveToward(p, tx, ty, baseSpeed * roleSpeed, dt);
}

function updateBall(dt) {
  const b = G.ball;
  if (b.owner) {
    const o = b.owner;
    const ahead = 20;
    b.x = o.x + Math.cos(o.face) * ahead;
    b.y = o.y + Math.sin(o.face) * ahead + 8;
    b.z = 0; b.vz = 0;
    b.spin += o.speedNow * dt * 0.045;
    return;
  }
  b.passT += dt;
  b.x += b.vx * dt; b.y += b.vy * dt;
  const friction = b.z > 1 ? 0.35 : 1.15;
  const damp = Math.exp(-friction * dt);
  b.vx *= damp; b.vy *= damp;
  if (b.z > 0 || b.vz > 0) {
    b.z += b.vz * dt; b.vz -= 620 * dt;
    if (b.z <= 0) { b.z = 0; b.vz = Math.abs(b.vz) > 130 ? -b.vz * 0.38 : 0; }
  }
  b.spin += Math.hypot(b.vx, b.vy) * dt * 0.03;
  const speed = Math.hypot(b.vx, b.vy);

  // goal posts
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    for (const py of [CY - GOAL.mouth / 2, CY + GOAL.mouth / 2]) {
      if (Math.hypot(b.x - gx, b.y - py) < 13 && b.z < 40) {
        b.vx = -b.vx * 0.72; b.vy = (b.y - py) * 6;
        b.x += Math.sign(b.vx || 1) * 8;
        sfx.post(); showMessage('Off the post!');
      }
    }
  }
  // goal?
  if (Math.abs(b.y - CY) < GOAL.mouth / 2 - 4 && b.z < 46) {
    if (b.x > PITCH.x + PITCH.w + 6) { goalScored(0); return; }
    if (b.x < PITCH.x - 6) { goalScored(1); return; }
  }
  // goalkeeper save
  for (const gk of G.players.filter(p => p.role === 'GK')) {
    if (speed > 260 && dist(gk, b) < 34 && b.z < 52) {
      const saveChance = gk.team === 1 ? DIFF[G.difficulty].gk : 0.78;
      if (rnd() < saveChance) {
        gk.diveT = 0.55; gk.diveDir = Math.sign(b.y - gk.y) || 1;
        const away = gk.team === 0 ? 1 : -1;
        b.vx = away * (190 + rnd() * 160);
        b.vy = (b.y - CY) * 2.4 + (rnd() - 0.5) * 160;
        b.intended = null;
        sfx.save(); showMessage(gk.team === 0 ? 'Big save!' : 'Saved by the Rovers keeper');
        G.momentum = clamp(G.momentum + (gk.team === 0 ? 0.05 : -0.05), 0.08, 0.92);
        return;
      }
    }
  }
  if (outOfBounds()) return;
  // pickup / interception
  if (b.z < 26) {
    for (const p of G.players) {
      const d = dist(p, b);
      const reach = p === b.intended ? 30 : 24;
      if (d < reach && (speed < 430 || p === b.intended || p.role === 'GK')) {
        if (p.role === 'GK') p.aiT = 0.55;
        giveBall(p);
        return;
      }
      if (d < 17 && speed >= 430 && p.role !== 'GK' && rnd() < 0.5) {
        b.vx *= -0.25; b.vy += (rnd() - 0.5) * 220; // block / deflection
        G.lastTouch = p.team;
        return;
      }
    }
  }
  if (speed < 14 && b.z === 0) { b.vx = 0; b.vy = 0; }
}

function updateControlled(dt) {
  const p = G.controlled;
  if (!p) return;
  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  const sprinting = (keys.has('shift')) && G.stamina > 0.02 && (dx || dy);
  G.stamina = clamp(G.stamina + (sprinting ? -dt * 0.34 : dt * 0.16), 0, 1);
  if (dx || dy) {
    const len = Math.hypot(dx, dy);
    const speed = (sprinting ? 318 : 238) * (G.ball.owner === p ? 0.94 : 1);
    p.x = clamp(p.x + (dx / len) * speed * dt, PITCH.x + 14, PITCH.x + PITCH.w - 14);
    p.y = clamp(p.y + (dy / len) * speed * dt, PITCH.y + 14, PITCH.y + PITCH.h - 14);
    p.vx = (dx / len) * speed; p.vy = (dy / len) * speed;
    p.speedNow = speed;
    p.face = Math.atan2(dy, dx);
  } else {
    p.speedNow = 0; p.vx = 0; p.vy = 0;
  }
  // aim: mouse if seen, else facing / toward goal
  if (mouse.seen) G.aimAngle = Math.atan2(mouse.y - G.ball.y, mouse.x - G.ball.x);
  else G.aimAngle = Math.atan2(CY - G.ball.y, goalX(0) - G.ball.x);
  if (G.charge > 0) G.charge = clamp(G.charge + dt * 1.5, 0, 1);
}

function separatePlayers() {
  for (let i = 0; i < G.players.length; i++) {
    for (let j = i + 1; j < G.players.length; j++) {
      const a = G.players[i], c = G.players[j];
      const dx = c.x - a.x, dy = c.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 26) {
        const push = (26 - d) / 2;
        a.x -= (dx / d) * push; a.y -= (dy / d) * push;
        c.x += (dx / d) * push; c.y += (dy / d) * push;
      }
    }
    const p = G.players[i];
    p.x = clamp(p.x, PITCH.x - 6, PITCH.x + PITCH.w + 6);
    p.y = clamp(p.y, PITCH.y + 10, PITCH.y + PITCH.h - 10);
  }
}

function update(dt) {
  G.t += dt;
  if (G.banner) { G.banner.t += dt; if (G.banner.t > 2.4 && G.state === 'play') G.banner = null; }
  if (G.messageT > 0) { G.messageT -= dt; if (G.messageT <= 0) G.message = ''; }
  for (const c of G.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 300 * dt; c.rot += c.vr * dt; c.life -= dt;
  }
  G.confetti = G.confetti.filter(c => c.life > 0 && c.y < H + 30);
  for (const p of G.players) if (p.diveT > 0) p.diveT -= dt;
  switchCooldown = Math.max(0, switchCooldown - dt);
  tackleCooldown = Math.max(0, tackleCooldown - dt);

  if (G.state === 'menu' || G.state === 'fulltime' || G.state === 'pause') return;
  if (G.state === 'goal') {
    G.freeze -= dt;
    for (const p of G.players) p.speedNow = p.celebrate ? 60 : 0;
    if (G.freeze <= 0) {
      if (G.clock >= 90 * 60) { endMatch(); return; }
      resetPositions(G.kickoffTeam);
      G.state = 'play'; G.freeze = 0.6; G.banner = null;
      sfx.whistle(false);
    }
    return;
  }
  if (G.state !== 'play') return;
  if (G.freeze > 0) { G.freeze -= dt; return; }

  G.clock += dt * (90 * 60 / MATCH_SECONDS);
  if (G.clock >= 90 * 60) { G.clock = 90 * 60; endMatch(); return; }
  // possession momentum drift
  if (G.ball.owner) G.momentum = clamp(G.momentum + (G.ball.owner.team === 0 ? dt * 0.008 : -dt * 0.008), 0.08, 0.92);

  updateControlled(dt);
  for (const p of G.players) {
    if (p === G.controlled && p.team === 0 && G.ball.owner !== p) {
      // controlled player may still need GK-style logic never; skip AI
      if (p.role !== 'GK') continue;
    }
    if (p === G.controlled && G.ball.owner === p) continue;
    aiPlayer(p, dt);
  }
  // if a teammate somehow holds the ball, control already switched in giveBall
  updateBall(dt);
  separatePlayers();
}

function endMatch() {
  G.state = 'fulltime';
  G.banner = null;
  sfx.whistle(true);
  if (G.score[0] > G.score[1]) spawnConfetti(CX, 300, [TEAMS[0].kit, '#ffe45e', '#ffffff']);
}

// ---------- staged scenes for screenshots ----------
function stageScene(name) {
  makePlayers();
  if (name === 'menu') {
    resetPositions(0);
    G.state = 'menu'; G.score = [0, 0]; G.clock = 0;
    return;
  }
  if (name === 'attack') {
    resetPositions(0);
    G.state = 'play'; G.score = [2, 1]; G.clock = 67 * 60 + 24; G.stamina = 0.72; G.momentum = 0.64;
    const fw = teamPlayers(0).find(p => p.role === 'FW');
    fw.x = 952; fw.y = 492; fw.face = -0.32;
    giveBall(fw); G.controlled = fw;
    G.ball.x = fw.x + 20; G.ball.y = fw.y + 4;
    G.charge = 0.62; mouse.seen = true; mouse.x = 1188; mouse.y = 392;
    G.aimAngle = Math.atan2(mouse.y - G.ball.y, mouse.x - G.ball.x);
    const spots = [
      [0, 'MF', 838, 330], [0, 'MF', 872, 612], [0, 'DF', 640, 300], [0, 'DF', 612, 560], [0, 'GK', 140, 436],
      [1, 'GK', 1146, 420], [1, 'DF', 1036, 352], [1, 'DF', 1018, 548], [1, 'MF', 906, 428], [1, 'MF', 782, 520], [1, 'FW', 700, 392],
    ];
    const used = new Map();
    for (const [team, role, x, y] of spots) {
      const key = team + role;
      const idx = used.get(key) || 0; used.set(key, idx + 1);
      const p = teamPlayers(team).filter(q => q.role === role)[idx];
      if (p) { p.x = x; p.y = y; p.face = team === 0 ? 0.2 : Math.PI - 0.2; }
    }
    G.freeze = 9999; // staged: hold the pose
    return;
  }
  if (name === 'goal') {
    resetPositions(0);
    G.state = 'goal'; G.score = [3, 1]; G.clock = 78 * 60 + 41; G.momentum = 0.78; G.stamina = 0.58;
    G.freeze = 9999;
    showBanner('GOAL!', `${TEAMS[0].name} 3 – 1 ${TEAMS[1].name}`, TEAMS[0].kit);
    G.banner.t = 1;
    for (const p of teamPlayers(0)) p.celebrate = true;
    const fw = teamPlayers(0).find(p => p.role === 'FW');
    fw.x = 1046; fw.y = 470;
    G.ball.x = 1172; G.ball.y = 428; G.ball.owner = null;
    spawnConfetti(1120, 400, [TEAMS[0].kit, '#ffe45e', '#ffffff', TEAMS[0].trim]);
    for (const c of G.confetti) { c.y += rnd() * 240; c.vy = 40 + rnd() * 80; }
    return;
  }
  if (name === 'fulltime') {
    resetPositions(0);
    G.state = 'fulltime'; G.score = [3, 1]; G.clock = 90 * 60;
    G.stats = { shots: [11, 7], onTarget: [7, 4], tackles: 9 };
    spawnConfetti(CX, 260, [TEAMS[0].kit, '#ffe45e', '#ffffff']);
    for (const c of G.confetti) { c.y += rnd() * 200; c.vy = 30 + rnd() * 70; }
    return;
  }
  resetPositions(0);
  G.state = 'menu';
}

// ---------- input ----------
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
}

canvas.addEventListener('mousemove', e => {
  const pos = canvasPos(e);
  mouse.x = pos.x; mouse.y = pos.y; mouse.seen = true;
});
canvas.addEventListener('mousedown', e => {
  sfx.ensure();
  const pos = canvasPos(e);
  mouse.x = pos.x; mouse.y = pos.y; mouse.seen = true; mouse.down = true;
  if (G.state === 'menu') {
    // difficulty pills
    for (let i = 0; i < 3; i++) {
      const bx = W / 2 - 225 + i * 156;
      if (pos.x >= bx && pos.x <= bx + 138 && pos.y >= 396 && pos.y <= 440) {
        G.difficulty = i; sfx.click(); return;
      }
    }
    if (pos.x >= W / 2 - 150 && pos.x <= W / 2 + 150 && pos.y >= 460 && pos.y <= 524) startMatch();
    return;
  }
  if (G.state === 'fulltime') {
    if (pos.x >= W / 2 - 170 && pos.x <= W / 2 + 170 && pos.y >= 482 && pos.y <= 544) startMatch();
    return;
  }
  if (G.state === 'play' && G.ball.owner === G.controlled) G.charge = Math.max(G.charge, 0.08);
});
window.addEventListener('mouseup', () => {
  if (mouse.down && G.state === 'play' && G.charge > 0 && G.ball.owner === G.controlled) {
    doShoot(G.controlled, G.charge);
  }
  mouse.down = false;
  G.charge = 0;
});

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k === ' ' ? 'space' : k);
  sfx.ensure();
  if (k === 'm') { G.muted = sfx.toggleMute(); return; }
  if (G.state === 'menu') {
    if (k === '1') G.difficulty = 0;
    if (k === '2') G.difficulty = 1;
    if (k === '3') G.difficulty = 2;
    if (k === 'enter' || k === ' ') startMatch();
    return;
  }
  if (G.state === 'fulltime') {
    if (k === 'enter' || k === ' ') startMatch();
    return;
  }
  if (k === 'p' || k === 'escape') {
    G.state = G.state === 'pause' ? 'play' : 'pause';
    return;
  }
  if (G.state !== 'play') return;
  const mine = G.ball.owner === G.controlled;
  if (k === 'q' || k === 'tab') switchPlayer();
  if ((k === ' ' || k === 'j')) {
    if (mine) G.charge = Math.max(G.charge, 0.08);
    else doTackle(G.controlled);
  }
  if (k === 'k' || k === 'x') {
    if (mine) doPass(G.controlled, false);
    else doTackle(G.controlled);
  }
  if (k === 'l' && mine) doPass(G.controlled, true);
});
window.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  keys.delete(k === ' ' ? 'space' : k);
  if ((k === ' ' || k === 'j') && G.state === 'play' && G.charge > 0 && G.ball.owner === G.controlled) {
    doShoot(G.controlled, G.charge);
    G.charge = 0;
  }
});

// ---------- boot + loop ----------
stageScene(scene || 'menu');
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  draw(ctx, G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
