// Formation shape, pressing targets and difficulty tuning for Floodlight Derby.
export const PITCH = { x: 90, y: 112, w: 1100, h: 576 };
export const GOAL = { top: 338, bottom: 462, depth: 30 };

export const DIFFICULTIES = [
  { name: 'Easy', aiSpeed: 0.78, react: 0.55, press: 0.45, shotErr: 46, tackle: 0.35 },
  { name: 'Normal', aiSpeed: 0.92, react: 0.8, press: 0.75, shotErr: 30, tackle: 0.55 },
  { name: 'Hard', aiSpeed: 1.05, react: 1.1, press: 1.0, shotErr: 16, tackle: 0.78 },
];

// Base formation in team-local coordinates: u runs own goal -> opponent goal,
// v runs across the pitch. Roles: GK, two defenders, two midfielders, striker.
export const FORMATION = [
  { role: 'GK', u: 0.035, v: 0.5, number: 1 },
  { role: 'DF', u: 0.22, v: 0.28, number: 4 },
  { role: 'DF', u: 0.22, v: 0.72, number: 5 },
  { role: 'MF', u: 0.45, v: 0.3, number: 8 },
  { role: 'MF', u: 0.45, v: 0.7, number: 10 },
  { role: 'FW', u: 0.68, v: 0.5, number: 9 },
];

export function homePosition(team, slot, ball) {
  const dir = team === 0 ? 1 : -1;
  const f = FORMATION[slot];
  // The whole block slides toward the ball, more for outfield players.
  const slide = slot === 0 ? 0.05 : 0.16;
  const ballU = team === 0
    ? (ball.x - PITCH.x) / PITCH.w
    : 1 - (ball.x - PITCH.x) / PITCH.w;
  const u = Math.min(0.92, Math.max(0.02, f.u + (ballU - 0.5) * slide * 2));
  const ballV = (ball.y - PITCH.y) / PITCH.h;
  const v = Math.min(0.94, Math.max(0.06, f.v + (ballV - 0.5) * (slot === 0 ? 0.35 : 0.22)));
  const x = team === 0 ? PITCH.x + u * PITCH.w : PITCH.x + (1 - u) * PITCH.w;
  return { x, y: PITCH.y + v * PITCH.h, dir };
}

export function nearestPlayer(players, team, x, y, excludeGoalkeeper = true) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    if (excludeGoalkeeper && p.slot === 0) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
