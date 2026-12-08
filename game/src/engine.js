// Core match simulation: physics, possession, AI decisions, set pieces.
import { PITCH, GOAL, DIFFICULTIES, FORMATION, homePosition, nearestPlayer, clamp, dist } from './ai.js';

export const TEAMS = [
  { name: 'DERBY', short: 'DER', shirt: '#d92632', trim: '#ffffff', shorts: '#ffffff', socks: '#d92632', skin: ['#f2c49b', '#c68642', '#8d5524', '#ffdbac', '#e0ac69', '#6b4423'] },
  { name: 'ROVERS', short: 'ROV', shirt: '#1450c8', trim: '#ffd23f', shorts: '#0d2f73', socks: '#ffd23f', skin: ['#8d5524', '#ffdbac', '#c68642', '#f2c49b', '#6b4423', '#e0ac69'] },
];

const MATCH_SECONDS = 120; // two real minutes = 90 match minutes
const BALL_R = 9;

function makePlayers() {
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let slot = 0; slot < 6; slot++) {
      players.push({
        team, slot, role: FORMATION[slot].role, number: FORMATION[slot].number,
        x: 0, y: 0, vx: 0, vy: 0, face: team === 0 ? 1 : -1,
        runPhase: Math.random() * 6.28, speedNow: 0, dive: 0, diveDir: 0,
        stamina: 1, kickCooldown: 0, tackleCooldown: 0, decision: Math.random() * 0.4,
      });
    }
  }
  return players;
}

export class Game {
  constructor(sound) {
    this.sound = sound;
    this.players = makePlayers();
    this.ball = { x: 640, y: 400, vx: 0, vy: 0, spin: 0, owner: null, lastTouch: 0, shotBy: -1 };
    this.mode = 'menu'; // menu | play | goal | restart | fulltime
    this.paused = false;
    this.difficulty = 1;
    this.score = [0, 0];
    this.elapsed = 0;
    this.time = 0;
    this.active = this.players[5]; // Derby striker
    this.charge = 0;
    this.charging = false;
    this.banner = null;
    this.confetti = [];
    this.stats = { shots: [0, 0], onTarget: [0, 0], possession: [0, 0] };
    this.restartTimer = 0;
    this.goalTimer = 0;
    this.kickoffTeam = 0;
    this.crowdExcite = 0;
    this.lineUp();
  }

  get diff() { return DIFFICULTIES[this.difficulty]; }
  get minute() { return Math.min(90, Math.floor((this.elapsed / MATCH_SECONDS) * 90)); }

  lineUp() {
    // Both teams stand in formation, ball on the centre spot.
    for (const p of this.players) {
      const h = homePosition(p.team, p.slot, { x: 640, y: 400 });
      p.x = h.x; p.y = h.y; p.vx = 0; p.vy = 0;
      p.face = p.team === 0 ? 1 : -1;
      p.dive = 0;
    }
    this.ball.x = 640; this.ball.y = 400;
    this.ball.vx = 0; this.ball.vy = 0; this.ball.owner = null;
  }

  kickoff(team) {
    this.lineUp();
    const taker = this.players[team * 6 + 5];
    taker.x = 640 - (team === 0 ? 18 : -18);
    taker.y = 400;
    this.ball.owner = taker;
    this.ball.lastTouch = team;
    if (team === 0) this.active = taker;
    this.mode = 'play';
    this.banner = { text: 'KICK OFF', sub: TEAMS[team].name + ' to play', t: 1.4 };
    this.sound.whistle(false);
  }

  startMatch() {
    this.score = [0, 0];
    this.elapsed = 0;
    this.stats = { shots: [0, 0], onTarget: [0, 0], possession: [0, 0] };
    this.confetti = [];
    this.paused = false;
    this.kickoff(0);
  }

  cycleDifficulty(step = 1) {
    this.difficulty = (this.difficulty + step + 3) % 3;
    this.sound.click();
  }

  // ---- scene staging for deterministic screenshots ----
  stage(scene) {
    if (scene === 'menu') {
      this.mode = 'menu';
      this.lineUp();
      // A neat line-up either side of the centre circle.
      this.players.forEach((p, i) => {
        const slot = i % 6;
        p.x = p.team === 0 ? 205 : 1075;
        p.y = 250 + slot * 60;
        p.face = p.team === 0 ? 1 : -1;
      });
      this.ball.x = 640; this.ball.y = 400;
    } else if (scene === 'attack') {
      this.mode = 'play';
      this.score = [2, 1];
      this.elapsed = (67 / 90) * MATCH_SECONDS;
      this.stats = { shots: [9, 6], onTarget: [5, 3], possession: [58, 42] };
      const spots = [
        [150, 400], [430, 300], [450, 510], [650, 270], [680, 520], [905, 405],
        [1135, 395], [980, 285], [985, 515], [745, 245], [790, 545], [720, 400],
      ];
      this.players.forEach((p, i) => { p.x = spots[i][0]; p.y = spots[i][1]; p.face = p.team === 0 ? 1 : -1; });
      this.active = this.players[5];
      this.ball.owner = this.active;
      this.ball.x = 928; this.ball.y = 412; this.ball.vx = 0; this.ball.vy = 0;
      this.ball.lastTouch = 0;
      this.banner = null;
    } else if (scene === 'goal') {
      this.stage('attack');
      this.score = [3, 1];
      this.elapsed = (68.5 / 90) * MATCH_SECONDS;
      this.mode = 'goal';
      this.goalTimer = 99;
      this.ball.owner = null;
      this.ball.x = 1206; this.ball.y = 372; this.ball.vx = 0; this.ball.vy = 0;
      this.players[6].x = 1128; this.players[6].y = 452;
      this.players[6].dive = 1; this.players[6].diveDir = -1;
      this.active.x = 1010; this.active.y = 380;
      this.banner = { text: 'GOAL!', sub: 'DERBY 3 - 1 ROVERS', t: 99 };
      this.crowdExcite = 1;
      this.spawnConfetti(220);
      // Pre-advance confetti so the screenshot is full of colour.
      for (let i = 0; i < 40; i++) this.updateConfetti(1 / 60);
    } else if (scene === 'fulltime') {
      this.stage('attack');
      this.score = [3, 1];
      this.elapsed = MATCH_SECONDS;
      this.stats = { shots: [12, 8], onTarget: [7, 4], possession: [57, 43] };
      this.mode = 'fulltime';
      this.banner = null;
      this.ball.owner = null;
      this.ball.x = 640; this.ball.y = 400;
      this.spawnConfetti(90);
      for (let i = 0; i < 25; i++) this.updateConfetti(1 / 60);
    }
  }

  spawnConfetti(n) {
    const colors = ['#ffd23f', '#d92632', '#ffffff', '#3fa7ff', '#37d67a', '#ff7ab6'];
    for (let i = 0; i < n; i++) {
      this.confetti.push({
        x: 120 + Math.random() * 1040,
        y: 60 + Math.random() * 260,
        vx: (Math.random() - 0.5) * 90,
        vy: 40 + Math.random() * 130,
        rot: Math.random() * 6.28,
        vr: (Math.random() - 0.5) * 9,
        w: 5 + Math.random() * 6,
        h: 3 + Math.random() * 5,
        color: colors[i % colors.length],
        life: 3.5 + Math.random() * 2,
      });
    }
  }

  updateConfetti(dt) {
    for (const c of this.confetti) {
      c.x += c.vx * dt + Math.sin(this.time * 3 + c.rot) * 22 * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < 810);
  }

  // ---- actions ----
  aimDirection(input) {
    const axis = input.axis();
    if (axis.x !== 0 || axis.y !== 0) return axis;
    if (input.mouse.active) {
      const dx = input.mouse.x - this.active.x;
      const dy = input.mouse.y - this.active.y;
      const len = Math.hypot(dx, dy);
      if (len > 12) return { x: dx / len, y: dy / len };
    }
    return { x: 1, y: 0 };
  }

  shoot(player, dir, power) {
    const speed = 430 + power * 620;
    this.ball.owner = null;
    this.ball.x = player.x + dir.x * 18;
    this.ball.y = player.y + dir.y * 14;
    this.ball.vx = dir.x * speed;
    this.ball.vy = dir.y * speed;
    this.ball.spin = dir.y * 2.2;
    this.ball.lastTouch = player.team;
    this.ball.shotBy = player.team;
    player.kickCooldown = 0.35;
    this.stats.shots[player.team]++;
    // On target if the trajectory crosses the goal mouth.
    const goalX = player.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
    if (Math.abs(dir.x) > 0.05 && Math.sign(dir.x) === (player.team === 0 ? 1 : -1)) {
      const t = (goalX - this.ball.x) / this.ball.vx;
      const yAt = this.ball.y + this.ball.vy * t;
      if (t > 0 && yAt > GOAL.top && yAt < GOAL.bottom) this.stats.onTarget[player.team]++;
    }
    this.sound.kick(power);
  }

  pass(player, through = false, aim = null) {
    const mates = this.players.filter((p) => p.team === player.team && p !== player && p.slot !== 0);
    let target = null;
    let best = -Infinity;
    for (const m of mates) {
      const dx = m.x - player.x;
      const dy = m.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      let score = -d * 0.6;
      if (aim) score += ((dx / d) * aim.x + (dy / d) * aim.y) * 420;
      if (through) score += (player.team === 0 ? dx : -dx) * 0.9;
      if (score > best) { best = score; target = m; }
    }
    if (!target) return;
    const lead = through ? 0.55 : 0.18;
    const tx = target.x + target.vx * lead + (through ? (player.team === 0 ? 130 : -130) : 0);
    const ty = target.y + target.vy * lead;
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = clamp(d * 2.1, 300, 720);
    this.ball.owner = null;
    this.ball.x = player.x + (dx / d) * 16;
    this.ball.y = player.y + (dy / d) * 12;
    this.ball.vx = (dx / d) * speed;
    this.ball.vy = (dy / d) * speed;
    this.ball.spin = 0;
    this.ball.lastTouch = player.team;
    this.ball.shotBy = -1;
    player.kickCooldown = 0.3;
    if (player.team === 0) this.active = target;
    this.sound.pass();
  }

  tackle(player) {
    if (player.tackleCooldown > 0) return;
    player.tackleCooldown = 0.55;
    const owner = this.ball.owner;
    this.sound.tackle();
    if (owner && owner.team !== player.team && dist(player, owner) < 46) {
      const behind = (owner.x - player.x) * owner.face < -14;
      if (behind && Math.random() < 0.45) {
        this.freeKick(owner.team, owner.x, owner.y, 'FOUL! Free kick');
        return;
      }
      this.ball.owner = player;
      this.ball.lastTouch = player.team;
      this.ball.vx = 0; this.ball.vy = 0;
      if (player.team === 0) this.active = player;
    } else {
      // Lunge toward the ball.
      const dx = this.ball.x - player.x;
      const dy = this.ball.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      player.vx += (dx / d) * 190;
      player.vy += (dy / d) * 190;
    }
  }

  freeKick(team, x, y, label) {
    this.mode = 'restart';
    this.restartTimer = 1.5;
    this.banner = { text: label, sub: TEAMS[team].name + ' ball', t: 1.5 };
    this.ball.owner = null;
    this.ball.x = clamp(x, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    this.ball.y = clamp(y, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    this.ball.vx = 0; this.ball.vy = 0;
    const taker = nearestPlayer(this.players, team, this.ball.x, this.ball.y);
    taker.x = this.ball.x - (team === 0 ? 20 : -20);
    taker.y = this.ball.y;
    this.pendingOwner = taker;
    if (team === 0) this.active = taker;
    this.sound.whistle(false);
  }

  switchPlayer() {
    const candidates = this.players
      .filter((p) => p.team === 0 && p.slot !== 0 && p !== this.active)
      .sort((a, b) => dist(a, this.ball) - dist(b, this.ball));
    if (candidates.length) this.active = candidates[0];
  }

  goalScored(team) {
    this.score[team]++;
    this.mode = 'goal';
    this.goalTimer = 3.2;
    this.kickoffTeam = 1 - team;
    this.banner = {
      text: 'GOAL!',
      sub: TEAMS[0].name + ' ' + this.score[0] + ' - ' + this.score[1] + ' ' + TEAMS[1].name,
      t: 3.2,
    };
    this.crowdExcite = 1;
    this.spawnConfetti(team === 0 ? 240 : 120);
    this.sound.goal();
    this.sound.whistle(false);
  }

  outOfBounds() {
    const b = this.ball;
    const left = PITCH.x;
    const right = PITCH.x + PITCH.w;
    const top = PITCH.y;
    const bottom = PITCH.y + PITCH.h;
    if (b.y < top - 4 || b.y > bottom + 4) {
      const team = 1 - b.lastTouch;
      this.freeKick(team, clamp(b.x, left + 40, right - 40), b.y < top ? top + 16 : bottom - 16, 'THROW-IN');
      return true;
    }
    if (b.x < left - 6 || b.x > right + 6) {
      const defendingTeam = b.x < left ? 0 : 1;
      const inMouth = b.y > GOAL.top && b.y < GOAL.bottom;
      if (inMouth && b.x > left - GOAL.depth - 6 && b.x < right + GOAL.depth + 6) return false;
      if (b.lastTouch === defendingTeam) {
        const team = 1 - defendingTeam;
        const cx = b.x < left ? left + 26 : right - 26;
        const cy = b.y < 400 ? top + 26 : bottom - 26;
        this.freeKick(team, cx, cy, 'CORNER');
      } else {
        const gx = defendingTeam === 0 ? left + 95 : right - 95;
        this.freeKick(defendingTeam, gx, 400, 'GOAL KICK');
      }
      return true;
    }
    return false;
  }

  // ---- per-frame update ----
  update(dt, input) {
    this.time += dt;
    this.crowdExcite = Math.max(0, this.crowdExcite - dt * 0.25);
    this.updateConfetti(dt);
    if (this.banner) {
      this.banner.t -= dt;
      if (this.banner.t <= 0 && this.mode === 'play') this.banner = null;
    }
    for (const p of this.players) {
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
      p.dive = Math.max(0, p.dive - dt * 1.4);
    }

    if (this.mode === 'menu' || this.mode === 'fulltime') {
      for (const p of this.players) p.runPhase += dt * 2;
      return;
    }
    if (this.mode === 'goal') {
      this.goalTimer -= dt;
      this.updateBall(dt, true);
      for (const p of this.players) {
        p.runPhase += dt * (p.team === this.ball.lastTouch ? 9 : 2);
        if (p.team === this.ball.lastTouch && p.slot !== 0) {
          p.y += Math.sin(this.time * 7 + p.slot) * 22 * dt;
        }
      }
      if (this.goalTimer <= 0) {
        if (this.elapsed >= MATCH_SECONDS) this.finish();
        else this.kickoff(this.kickoffTeam);
      }
      return;
    }
    if (this.mode === 'restart') {
      this.restartTimer -= dt;
      if (this.restartTimer <= 0) {
        this.mode = 'play';
        this.banner = null;
        if (this.pendingOwner) {
          this.ball.owner = this.pendingOwner;
          this.pendingOwner = null;
        }
      }
      return;
    }

    // play
    this.elapsed += dt;
    if (this.elapsed >= MATCH_SECONDS) { this.finish(); return; }
    if (this.ball.owner) this.stats.possession[this.ball.owner.team] += dt;

    this.handlePlayerInput(dt, input);
    this.updateAI(dt);
    this.updateBall(dt, false);
    this.checkPossession();
    if (this.mode === 'play') this.outOfBounds();
  }

  finish() {
    this.mode = 'fulltime';
    this.banner = null;
    this.ball.owner = null;
    this.sound.whistle(true);
    if (this.score[0] > this.score[1]) this.spawnConfetti(160);
  }

  handlePlayerInput(dt, input) {
    const p = this.active;
    const axis = input.axis();
    const sprinting = input.down('shift') && p.stamina > 0.02 && (axis.x || axis.y);
    if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 0.32);
    else p.stamina = Math.min(1, p.stamina + dt * 0.14);
    const speed = sprinting ? 305 : 215;
    const targetVx = axis.x * speed;
    const targetVy = axis.y * speed;
    const blend = Math.min(1, dt * 10);
    p.vx += (targetVx - p.vx) * blend;
    p.vy += (targetVy - p.vy) * blend;
    if (axis.x !== 0) p.face = Math.sign(axis.x);

    const hasBall = this.ball.owner === p;
    const shootHeld = input.down(' ', 'j') || input.mouse.down;
    if (hasBall && shootHeld) {
      this.charging = true;
      this.charge = Math.min(1, this.charge + dt * 1.7);
    } else if (this.charging) {
      if (hasBall) this.shoot(p, this.aimDirection(input), 0.25 + this.charge * 0.75);
      this.charging = false;
      this.charge = 0;
    }
    if (!hasBall && input.hit(' ', 'j')) this.tackle(p);
    if (hasBall && input.hit('k', 'x')) this.pass(p, false, this.aimDirection(input));
    if (hasBall && input.hit('l')) this.pass(p, true, this.aimDirection(input));
    if (input.hit('q', 'tab')) this.switchPlayer();
  }

  moveToward(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      p.vx *= 0.8; p.vy *= 0.8;
      return;
    }
    const s = Math.min(speed, d * 3.2);
    const blend = Math.min(1, dt * 6);
    p.vx += ((dx / d) * s - p.vx) * blend;
    p.vy += ((dy / d) * s - p.vy) * blend;
    if (Math.abs(dx) > 6) p.face = Math.sign(dx);
  }

  updateAI(dt) {
    const owner = this.ball.owner;
    const diff = this.diff;
    // Closest chaser per team (excluding the human-controlled player).
    const chaser = [null, null];
    for (let team = 0; team < 2; team++) {
      let bestD = Infinity;
      for (const p of this.players) {
        if (p.team !== team || p.slot === 0 || p === this.active) continue;
        const d = dist(p, this.ball);
        if (d < bestD) { bestD = d; chaser[team] = p; }
      }
    }

    for (const p of this.players) {
      if (p === this.active && this.mode === 'play') {
        this.integrate(p, dt);
        continue;
      }
      const isOpponent = p.team === 1;
      const baseSpeed = (isOpponent ? 205 * diff.aiSpeed : 198) * (p.slot === 0 ? 1.15 : 1);
      p.decision -= dt;

      if (p.slot === 0) {
        this.updateGoalkeeper(p, dt, baseSpeed);
        this.integrate(p, dt);
        continue;
      }

      if (owner === p) {
        // AI ball carrier: dribble toward goal, decide to pass or shoot.
        const goalX = p.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
        const wobble = Math.sin(this.time * 1.7 + p.slot * 2.1) * 90;
        this.moveToward(p, goalX, 400 + wobble, baseSpeed * 0.92, dt);
        if (p.decision <= 0) {
          p.decision = 0.45 / (isOpponent ? diff.react : 1);
          const distGoal = Math.abs(goalX - p.x);
          const nearestFoe = nearestPlayer(this.players, 1 - p.team, p.x, p.y);
          const pressured = nearestFoe && dist(nearestFoe, p) < 85;
          if (distGoal < 330 && Math.random() < 0.75) {
            const err = (Math.random() - 0.5) * 2 * (isOpponent ? diff.shotErr : 34);
            const tx = goalX;
            const ty = 400 + err;
            const dx = tx - p.x;
            const dy = ty - p.y;
            const d = Math.hypot(dx, dy) || 1;
            this.shoot(p, { x: dx / d, y: dy / d }, 0.55 + Math.random() * 0.4);
          } else if (pressured && Math.random() < 0.8) {
            this.pass(p, Math.random() < 0.25);
          }
        }
      } else if (owner && owner.team === p.team) {
        // Support run: hold shape, push up a little.
        const h = homePosition(p.team, p.slot, this.ball);
        const push = p.team === 0 ? 55 : -55;
        this.moveToward(p, h.x + push, h.y, baseSpeed * 0.85, dt);
      } else if (chaser[p.team] === p && (!owner || owner.team !== p.team)) {
        // Press the ball carrier / chase the loose ball.
        const pressSpeed = baseSpeed * (isOpponent ? 0.8 + diff.press * 0.35 : 1);
        this.moveToward(p, this.ball.x, this.ball.y, pressSpeed, dt);
        if (owner && owner.team !== p.team && dist(p, owner) < 40 && p.tackleCooldown <= 0) {
          const chance = isOpponent ? diff.tackle : 0.5;
          if (Math.random() < chance) this.tackle(p);
          else p.tackleCooldown = 0.8;
        }
      } else {
        const h = homePosition(p.team, p.slot, this.ball);
        this.moveToward(p, h.x, h.y, baseSpeed * 0.8, dt);
      }
      this.integrate(p, dt);
    }
  }

  updateGoalkeeper(p, dt, baseSpeed) {
    const goalX = p.team === 0 ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
    const ballComing = (p.team === 0 && this.ball.vx < -260) || (p.team === 1 && this.ball.vx > 260);
    const nearGoal = Math.abs(this.ball.x - goalX) < 330;
    if (!this.ball.owner && ballComing && nearGoal && Math.abs(this.ball.vx) > 1) {
      // Predict where the shot crosses the keeper's line and dive at it.
      const t = (goalX - this.ball.x) / this.ball.vx;
      if (t > 0 && t < 0.9) {
        const targetY = clamp(this.ball.y + this.ball.vy * t, GOAL.top + 8, GOAL.bottom - 8);
        if (Math.abs(targetY - p.y) > 26 && p.dive <= 0) {
          p.dive = 1;
          p.diveDir = Math.sign(targetY - p.y);
          this.sound.save();
        }
        this.moveToward(p, goalX, targetY, baseSpeed * 2.1, dt);
        return;
      }
    }
    if (this.ball.owner === p) {
      // Distribute quickly.
      if (p.decision <= 0) {
        p.decision = 0.7;
        this.pass(p, true);
      }
      this.moveToward(p, goalX, 400, baseSpeed, dt);
      return;
    }
    const trackY = clamp(400 + (this.ball.y - 400) * 0.55, GOAL.top + 14, GOAL.bottom - 14);
    const advance = Math.abs(this.ball.x - goalX) < 260 ? 34 : 0;
    this.moveToward(p, goalX + (p.team === 0 ? advance : -advance), trackY, baseSpeed * 1.25, dt);
    p.face = p.team === 0 ? 1 : -1;
  }

  integrate(p, dt) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x - 14, PITCH.x + PITCH.w + 14);
    p.y = clamp(p.y, PITCH.y - 10, PITCH.y + PITCH.h + 10);
    p.speedNow = Math.hypot(p.vx, p.vy);
    p.runPhase += dt * (2 + p.speedNow * 0.055);
  }

  updateBall(dt, inNet) {
    const b = this.ball;
    if (b.owner) {
      const o = b.owner;
      const dribble = 20 + Math.min(16, o.speedNow * 0.05);
      const tx = o.x + o.face * dribble;
      const ty = o.y + 12 + Math.sin(o.runPhase * 2) * 2;
      b.x += (tx - b.x) * Math.min(1, dt * 14);
      b.y += (ty - b.y) * Math.min(1, dt * 14);
      b.vx = o.vx;
      b.vy = o.vy;
      return;
    }
    // Curve from spin, then friction.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 1) {
      const curve = b.spin * dt * 60;
      const nx = -b.vy / speed;
      const ny = b.vx / speed;
      b.vx += nx * curve;
      b.vy += ny * curve;
    }
    const friction = Math.pow(0.42, dt);
    b.vx *= friction;
    b.vy *= friction;
    b.spin *= Math.pow(0.5, dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // Post collisions (four posts).
    const posts = [
      { x: PITCH.x, y: GOAL.top }, { x: PITCH.x, y: GOAL.bottom },
      { x: PITCH.x + PITCH.w, y: GOAL.top }, { x: PITCH.x + PITCH.w, y: GOAL.bottom },
    ];
    for (const post of posts) {
      const dx = b.x - post.x;
      const dy = b.y - post.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < BALL_R + 5) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) {
          b.vx -= 1.72 * dot * nx;
          b.vy -= 1.72 * dot * ny;
          b.x = post.x + nx * (BALL_R + 5);
          b.y = post.y + ny * (BALL_R + 5);
          this.sound.post();
        }
      }
    }

    // Net: stop the ball inside the goal box.
    if (inNet || (b.y > GOAL.top && b.y < GOAL.bottom)) {
      if (b.x < PITCH.x - GOAL.depth + BALL_R) { b.x = PITCH.x - GOAL.depth + BALL_R; b.vx = Math.abs(b.vx) * 0.2; }
      if (b.x > PITCH.x + PITCH.w + GOAL.depth - BALL_R) { b.x = PITCH.x + PITCH.w + GOAL.depth - BALL_R; b.vx = -Math.abs(b.vx) * 0.2; }
      if (b.x < PITCH.x && (b.y < GOAL.top + BALL_R || b.y > GOAL.bottom - BALL_R)) b.vy *= -0.3;
      if (b.x > PITCH.x + PITCH.w && (b.y < GOAL.top + BALL_R || b.y > GOAL.bottom - BALL_R)) b.vy *= -0.3;
    }

    // Goal!
    if (this.mode === 'play' && b.y > GOAL.top && b.y < GOAL.bottom) {
      if (b.x < PITCH.x - BALL_R) this.goalScored(1);
      else if (b.x > PITCH.x + PITCH.w + BALL_R) this.goalScored(0);
    }
  }

  checkPossession() {
    const b = this.ball;
    if (b.owner || this.mode !== 'play') return;
    const speed = Math.hypot(b.vx, b.vy);
    for (const p of this.players) {
      if (p.kickCooldown > 0) continue;
      const reach = p.slot === 0 ? 34 : 24;
      if (dist(p, b) < reach) {
        if (p.slot === 0 && speed > 330) {
          // Parry: punch the shot away instead of catching.
          const away = p.team === 0 ? 1 : -1;
          b.vx = away * (260 + Math.random() * 160);
          b.vy = (b.y < 400 ? -1 : 1) * (120 + Math.random() * 160);
          b.lastTouch = p.team;
          p.kickCooldown = 0.4;
          this.sound.save();
          return;
        }
        if (speed < 560 || p.slot === 0) {
          b.owner = p;
          b.lastTouch = p.team;
          b.shotBy = -1;
          if (p.team === 0 && p.slot !== 0) this.active = p;
          return;
        }
      }
    }
  }
}
