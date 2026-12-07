// Sunset Strikers — the match itself: players, ball, clock, goals.
// Pure state and fixed-step updates; nothing here touches the DOM or the canvas,
// so a headless run can simulate a whole match by stepping it.
//
// How a match flows: title (an attract demo, clock frozen) -> play (90 seconds)
// -> goal (a short celebration) -> play again, until the clock hits zero and the
// match ends in fulltime. The ball is either owned by a player (dribbled) or free
// (flying, bouncing, waiting to be picked up or caught).

import {
  AI_SPEED,
  BALL_R,
  GK_CATCH_RADIUS,
  GK_CATCH_SPEED,
  GK_SPEED,
  GOAL_CELEBRATION,
  GOAL_DEPTH,
  GOAL_HALF,
  IDLE_TAKEOVER,
  KICK_COOLDOWN,
  MATCH_SECONDS,
  PASS_SPEED,
  PICKUP_RADIUS,
  PITCH,
  PITCH_CX,
  PITCH_CY,
  PLAYER_R,
  SHOOT_RANGE,
  SHOT_MAX,
  SHOT_MIN,
  SPRINT_DRAIN,
  SPRINT_REGEN,
  SPRINT_SPEED,
  STAMINA_MAX,
  STEAL_CHANCE,
  STEAL_COOLDOWN,
  STEAL_RADIUS,
  TEAMS,
  VIEW_H,
  WALK_SPEED,
} from './config.js';

// Where each shirt starts: a keeper, two defenders, a midfielder and a striker.
// SUN defends the left goal and attacks right; EMB is the mirror image.
function formation(teamKey) {
  const dir = TEAMS[teamKey].attacks;
  const gx = dir === 1 ? PITCH.left + 26 : PITCH.right - 26;
  const dx = dir === 1 ? PITCH.left + 262 : PITCH.right - 262;
  const mx = dir === 1 ? PITCH_CX - 100 : PITCH_CX + 100;
  const fx = dir === 1 ? PITCH_CX + 100 : PITCH_CX - 100;
  return [
    { role: 'GK', num: 1, hx: gx, hy: PITCH_CY },
    { role: 'DF', num: 2, hx: dx, hy: PITCH.top + 104 },
    { role: 'DF', num: 3, hx: dx, hy: PITCH.bottom - 104 },
    { role: 'MF', num: 8, hx: mx, hy: PITCH_CY },
    { role: 'FW', num: 10, hx: fx, hy: PITCH_CY },
  ];
}

function makePlayer(teamKey, slot, index) {
  return {
    id: `${teamKey}-${slot.role.toLowerCase()}-${slot.num}`,
    team: teamKey,
    role: slot.role,
    num: slot.num,
    x: slot.hx,
    y: slot.hy,
    vx: 0,
    vy: 0,
    hx: slot.hx,
    hy: slot.hy,
    faceX: TEAMS[teamKey].attacks,
    faceY: 0,
    stamina: STAMINA_MAX,
    sprint: false,
    evade: 0,
    stealCd: 0,
    kickCd: 0,
    pickCd: 0,
    catchCd: 0,
    holdT: 0,
    wobble: index * 1.7,
  };
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(rng) {
  const players = [];
  for (const teamKey of ['sun', 'emb']) {
    formation(teamKey).forEach((slot, i) => players.push(makePlayer(teamKey, slot, i)));
  }

  const state = {
    clock: MATCH_SECONDS,
    phase: 'title',
    score: { sun: 0, emb: 0 },
    ball: { x: PITCH_CX, y: PITCH_CY, vx: 0, vy: 0, owner: null, passTarget: null },
    players,
    controlled: players.find((p) => p.team === 'sun' && p.role === 'FW'),
    goalTimer: 0,
    goalTeam: null,
    confetti: [],
    crowd: 0.25,
    time: 0,
    idle: 0,
    controlTimer: 0,
    shots: { sun: 0, emb: 0 },
    saves: { sun: 0, emb: 0 },
  };

  const world = { state, rng, step, reset, kickoff, stagePositions };

  kickoff('sun');
  return world;

  // -- setup ---------------------------------------------------------------

  function reset() {
    state.clock = MATCH_SECONDS;
    state.phase = 'title';
    state.score = { sun: 0, emb: 0 };
    state.goalTimer = 0;
    state.goalTeam = null;
    state.confetti = [];
    state.crowd = 0.25;
    state.time = 0;
    state.idle = 0;
    state.shots = { sun: 0, emb: 0 };
    state.saves = { sun: 0, emb: 0 };
    kickoff('sun');
  }

  // Put every shirt on its home mark and give the ball to one team's midfielder.
  function kickoff(teamKey) {
    for (const p of state.players) {
      p.x = p.hx;
      p.y = p.hy;
      p.vx = 0;
      p.vy = 0;
      p.stamina = STAMINA_MAX;
      p.stealCd = 0;
      p.kickCd = 0;
      p.pickCd = 0;
      p.catchCd = 0;
      p.holdT = 0;
      p.evade = 0;
      p.faceX = TEAMS[p.team].attacks;
      p.faceY = 0;
    }
    const taker = state.players.find((p) => p.team === teamKey && p.role === 'MF');
    // The taker stands on the centre spot with the ball at his feet: leaving
    // him on his home mark would put an opponent on him before the whistle.
    taker.x = PITCH_CX;
    taker.y = PITCH_CY;
    state.ball.x = PITCH_CX;
    state.ball.y = PITCH_CY;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.owner = taker;
    state.ball.passTarget = null;
    state.controlled = taker;
    state.controlTimer = 0;
  }

  // Used by the screenshot scenes: drop the players at given spots.
  function stagePositions(spots) {
    for (const p of state.players) {
      const spot = spots[p.id];
      if (!spot) continue;
      p.x = spot[0];
      p.y = spot[1];
      p.vx = 0;
      p.vy = 0;
    }
  }

  // -- per-frame -------------------------------------------------------------

  function step(dt, cmd, demo) {
    const events = { scored: null, ended: false, saved: null };
    state.time += dt;
    updateConfetti(dt);
    state.crowd = Math.max(0.12, state.crowd - dt * 0.08);

    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      if (state.goalTimer <= 0) {
        const conceded = state.goalTeam === 'sun' ? 'emb' : 'sun';
        kickoff(conceded);
        state.phase = demo ? 'title' : 'play';
        if (demo) state.score = { sun: 0, emb: 0 };
      }
      return events;
    }
    if (state.phase === 'paused' || state.phase === 'fulltime') return events;

    if (state.phase === 'title') {
      demoStep(dt);
      return events;
    }

    // play
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'fulltime';
      state.crowd = state.score.sun > state.score.emb ? 1 : 0.5;
      events.ended = true;
      return events;
    }
    playStep(dt, cmd || {});
    return events;
  }

  // The attract demo behind the title screen: everyone is AI, the clock never
  // moves, and a goal just resets the scoreboard and kicks off again.
  function demoStep(dt) {
    playStep(dt, {}, true);
    if (state.phase === 'goal') {
      state.goalTimer = Math.min(state.goalTimer, 1.2);
    }
  }

  function playStep(dt, cmd, demo) {
    const ball = state.ball;
    const hasCmd = cmd.mx || cmd.my || cmd.shoot || cmd.pass || cmd.click;
    state.idle = hasCmd ? 0 : state.idle + dt;

    pickControlled(dt);

    for (const p of state.players) {
      p.stealCd = Math.max(0, p.stealCd - dt);
      p.kickCd = Math.max(0, p.kickCd - dt);
      p.pickCd = Math.max(0, p.pickCd - dt);
      p.catchCd = Math.max(0, p.catchCd - dt);
      p.evade = Math.max(0, p.evade - dt);
      const isControlled = !demo && p === state.controlled;
      if (isControlled && state.idle < IDLE_TAKEOVER) driveHuman(p, cmd, dt);
      else driveAi(p, dt);
      integrate(p, dt);
    }

    if (!demo && state.controlled && ball.owner === state.controlled) {
      if (cmd.shoot) shootAt(state.controlled, cmd.click || goalPoint(state.controlled.team));
      else if (cmd.pass) passBall(state.controlled);
      else if (cmd.click) shootAt(state.controlled, cmd.click);
    }

    moveBall(dt);
    trySteals();
    tryPickups();
    tryKeeperCatch();
    checkGoal();
    distributeKeeper(dt);
  }

  // The controlled shirt is the SUN outfielder nearest the ball; it follows the
  // ball as possession changes, so the human is never stranded far from play.
  function pickControlled(dt) {
    state.controlTimer -= dt;
    const owner = state.ball.owner;
    if (owner && owner.team === 'sun' && owner.role !== 'GK') {
      state.controlled = owner;
      state.controlTimer = 0.4;
      return;
    }
    if (state.controlTimer > 0) return;
    state.controlTimer = 0.4;
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== 'sun' || p.role === 'GK') continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) state.controlled = best;
  }

  function driveHuman(p, cmd, dt) {
    const len = Math.hypot(cmd.mx || 0, cmd.my || 0);
    let speed = WALK_SPEED;
    p.sprint = false;
    if (cmd.sprint && p.stamina > 1 && len > 0) {
      speed = SPRINT_SPEED;
      p.sprint = true;
      p.stamina = Math.max(0, p.stamina - SPRINT_DRAIN * dt);
    } else {
      p.stamina = Math.min(STAMINA_MAX, p.stamina + SPRINT_REGEN * dt);
    }
    if (p.evade > 0) speed += 45;
    if (len > 0) {
      const nx = (cmd.mx || 0) / len;
      const ny = (cmd.my || 0) / len;
      p.vx += (nx * speed - p.vx) * Math.min(1, 14 * dt);
      p.vy += (ny * speed - p.vy) * Math.min(1, 14 * dt);
      p.faceX = nx;
      p.faceY = ny;
    } else {
      p.vx *= Math.max(0, 1 - 10 * dt);
      p.vy *= Math.max(0, 1 - 10 * dt);
    }
  }

  // One brain for every shirt the human is not driving.
  function driveAi(p, dt) {
    const ball = state.ball;
    const goalX = p.team === 'sun' ? PITCH.right : PITCH.left;
    const ownGoalX = p.team === 'sun' ? PITCH.left : PITCH.right;
    let tx = p.hx;
    let ty = p.hy;
    let speed = AI_SPEED;

    if (p.role === 'GK') {
      if (ball.owner === p) {
        // Holding the ball: stay put, the distribution step passes it out.
        tx = p.x;
        ty = p.y;
        speed = 0;
      } else if (ball.owner && ball.owner.team !== p.team && dist(ball.owner.x, ball.owner.y, ownGoalX, PITCH_CY) < 300) {
        // A carrier bearing down on the goal gets charged: standing on the
        // line and waiting lets him walk the ball over it.
        tx = ball.owner.x;
        ty = ball.owner.y;
        speed = GK_SPEED;
      } else {
        const towardUs = ball.vx * (ownGoalX < PITCH_CX ? -1 : 1) > 0;
        const slow = Math.hypot(ball.vx, ball.vy) < 300;
        const near = dist(p.x, p.y, ball.x, ball.y) < 175;
        // Never abandon the goalmouth while an attacker is on the ball:
        // a rushed keeper who misses leaves an empty net behind him.
        let foeOnBall = false;
        for (const q of state.players) {
          if (q.team !== p.team && dist(q.x, q.y, ball.x, ball.y) < 60) foeOnBall = true;
        }
        if (!ball.owner && towardUs && slow && near && !foeOnBall) {
          // Rush only a slow ball: a fast shot is past the keeper already.
          tx = ball.x;
          ty = ball.y;
          speed = GK_SPEED;
        } else {
          tx = ownGoalX + (ownGoalX < PITCH_CX ? 16 : -16);
          // A fast ball coming at the goal is read, not chased: the keeper
          // moves to where it will cross the line, not where it is now.
          const ballSpeed = Math.hypot(ball.vx, ball.vy);
          const comingAtUs = !ball.owner && ballSpeed > 300 && ball.vx * (ownGoalX < PITCH_CX ? -1 : 1) > 0;
          if (comingAtUs && Math.abs(ball.vx) > 1) {
            const tHit = Math.abs(ball.x - ownGoalX) / Math.abs(ball.vx);
            ty = clamp(
              ball.y + ball.vy * tHit,
              PITCH_CY - GOAL_HALF + 6,
              PITCH_CY + GOAL_HALF - 6,
            );
          } else {
            ty = clamp(ball.y, PITCH_CY - 70, PITCH_CY + 70);
          }
          speed = GK_SPEED;
        }
      }
    } else if (ball.owner === p) {
      // Dribble at the goal with a little zig-zag; shoot in range, pass when pressed.
      // Dribbling is slower than running free, so a carrier who dawdles gets caught.
      const wob = Math.sin(state.time * 2.2 + p.wobble) * 34;
      tx = goalX;
      ty = clamp(PITCH_CY + wob, PITCH.top + 30, PITCH.bottom - 30);
      speed = p.evade > 0 ? AI_SPEED * 0.92 + 45 : AI_SPEED * 0.92;
      const dGoal = dist(p.x, p.y, goalX, PITCH_CY);
      if (dGoal < SHOOT_RANGE && p.kickCd <= 0 && rng.chance(dt * 2.6)) {
        shootAt(p, goalPoint(p.team));
      } else {
        const presser = nearestOpponent(p, 30);
        if (presser && p.kickCd <= 0 && rng.chance(dt * 0.9)) passBall(p);
      }
    } else if (ball.owner && ball.owner.team === p.team) {
      // A teammate has it: push up into space, ahead of the ball.
      const dir = TEAMS[p.team].attacks;
      tx = clamp(p.hx + dir * 130, PITCH.left + 20, PITCH.right - 20);
      ty = clamp(p.hy + (ball.y - PITCH_CY) * 0.25, PITCH.top + 20, PITCH.bottom - 20);
      speed = AI_SPEED * 0.85;
    } else if (ball.owner) {
      // Chasing: the two nearest shirts press the carrier, the rest fall back.
      const carrier = ball.owner;
      const pressers = state.players
        .filter((q) => q.team === p.team && q.role !== 'GK')
        .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y))
        .slice(0, 2);
      if (pressers.includes(p)) {
        tx = carrier.x;
        ty = carrier.y;
        speed = AI_SPEED * 1.06;
      } else {
        tx = p.hx * 0.6 + ball.x * 0.4;
        ty = p.hy * 0.6 + ball.y * 0.4;
        speed = AI_SPEED * 0.8;
      }
    } else {
      // Loose ball: the two nearest shirts of each team go for it.
      const rank = rankToBall(p);
      if (rank < 2) {
        tx = ball.x;
        ty = ball.y;
        speed = AI_SPEED * 1.05;
      } else {
        tx = p.hx * 0.7 + ball.x * 0.3;
        ty = p.hy * 0.7 + ball.y * 0.3;
        speed = AI_SPEED * 0.8;
      }
    }

    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 6 && speed > 0) {
      p.vx += ((dx / d) * speed - p.vx) * Math.min(1, 10 * dt);
      p.vy += ((dy / d) * speed - p.vy) * Math.min(1, 10 * dt);
      p.faceX = dx / d;
      p.faceY = dy / d;
    } else {
      p.vx *= Math.max(0, 1 - 8 * dt);
      p.vy *= Math.max(0, 1 - 8 * dt);
    }
  }

  function integrate(p, dt) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.left - 8, PITCH.right + 8);
    p.y = clamp(p.y, PITCH.top, PITCH.bottom);
  }

  function nearestOpponent(p, maxD) {
    let best = null;
    let bestD = maxD;
    for (const q of state.players) {
      if (q.team === p.team) continue;
      const d = dist(p.x, p.y, q.x, q.y);
      if (d < bestD) {
        bestD = d;
        best = q;
      }
    }
    return best;
  }

  // How many teammates are closer to the ball than this shirt.
  function rankToBall(p) {
    let rank = 0;
    const d = dist(p.x, p.y, state.ball.x, state.ball.y);
    for (const q of state.players) {
      if (q.team === p.team && q !== p && dist(q.x, q.y, state.ball.x, state.ball.y) < d) rank++;
    }
    return rank;
  }

  function goalPoint(teamKey) {
    const gx = teamKey === 'sun' ? PITCH.right : PITCH.left;
    return { x: gx, y: PITCH_CY + rng.range(-34, 34) };
  }

  function shootAt(p, target) {
    if (state.ball.owner !== p || p.kickCd > 0) return;
    const d = dist(p.x, p.y, target.x, target.y);
    const speed = clamp(SHOT_MIN + d * 0.3, SHOT_MIN, SHOT_MAX);
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    // A longer shot sprays wider: the spread is the price of distance.
    const spread = rng.range(-1, 1) * (55 + d * 0.18);
    const nx = dx / len;
    const ny = dy / len;
    state.ball.owner = null;
    state.ball.passTarget = null;
    state.ball.vx = (nx * speed - ny * spread) || 0;
    state.ball.vy = (ny * speed + nx * spread) || 0;
    p.kickCd = KICK_COOLDOWN;
    p.faceX = nx;
    p.faceY = ny;
    state.shots[p.team]++;
  }

  function passBall(p) {
    if (state.ball.owner !== p || p.kickCd > 0) return;
    // The best receiver is the teammate most in line with where the passer faces.
    let best = null;
    let bestScore = -Infinity;
    for (const q of state.players) {
      if (q.team !== p.team || q === p || q.role === 'GK') continue;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 430) continue;
      const align = (dx * p.faceX + dy * p.faceY) / d;
      const score = align * 2 - d / 430;
      if (score > bestScore) {
        bestScore = score;
        best = q;
      }
    }
    if (!best) return;
    const dx = best.x - p.x;
    const dy = best.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    state.ball.owner = null;
    state.ball.passTarget = best;
    state.ball.vx = (dx / len) * PASS_SPEED;
    state.ball.vy = (dy / len) * PASS_SPEED;
    p.kickCd = 0.7;
  }

  function moveBall(dt) {
    const ball = state.ball;
    if (ball.owner) {
      const o = ball.owner;
      // The ball rides at the carrier's feet, not a stride ahead: a defender
      // standing on the ball's path is on the carrier too.
      ball.x = o.x + o.faceX * 12;
      ball.y = o.y + o.faceY * 12;
      ball.vx = o.vx;
      ball.vy = o.vy;
      if (o.role === 'GK') {
        // A keeper holding the ball stands on his own line: the ball rides in
        // front of him, so keep it inside the pitch or his own hold would
        // count as an own goal.
        ball.x = clamp(ball.x, PITCH.left + BALL_R, PITCH.right - BALL_R);
        return;
      }
      // A dribbled ball counts the same as a shot one: if its leading edge is
      // over the line inside the mouth, that is a goal — it must never sit
      // inside the net waiting for a tackle to decide it. Over the line
      // outside the mouth, it is out: a goal kick to the defending keeper.
      if (ball.x + BALL_R > PITCH.right) {
        if (Math.abs(ball.y - PITCH_CY) < GOAL_HALF - 2) scoreGoal('sun', ball);
        else goalKick('emb', ball);
      } else if (ball.x - BALL_R < PITCH.left) {
        if (Math.abs(ball.y - PITCH_CY) < GOAL_HALF - 2) scoreGoal('emb', ball);
        else goalKick('sun', ball);
      }
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const damp = Math.exp(-1.4 * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    if (Math.hypot(ball.vx, ball.vy) < 12) {
      ball.vx = 0;
      ball.vy = 0;
    }
    // Top and bottom walls always bounce.
    if (ball.y - BALL_R < PITCH.top) {
      ball.y = PITCH.top + BALL_R;
      ball.vy = Math.abs(ball.vy) * 0.55;
    } else if (ball.y + BALL_R > PITCH.bottom) {
      ball.y = PITCH.bottom - BALL_R;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
    // The end lines are not walls: inside the mouth it is a goal, outside it
    // the ball is out and the defending keeper takes a goal kick. A missed
    // shot therefore restarts from the keeper instead of rebounding into a
    // tap-in at the line.
    if (ball.x - BALL_R < PITCH.left) {
      if (Math.abs(ball.y - PITCH_CY) < GOAL_HALF - 2) scoreGoal('emb', ball);
      else goalKick('sun', ball);
    } else if (ball.x + BALL_R > PITCH.right) {
      if (Math.abs(ball.y - PITCH_CY) < GOAL_HALF - 2) scoreGoal('sun', ball);
      else goalKick('emb', ball);
    }
  }

  // The ball is out past the goal line: the defending keeper gathers it and
  // plays it out, the way a goal kick restarts the match. The nearest
  // opponents are held off for half a second so the keeper can play it out
  // instead of being robbed on the spot.
  function goalKick(teamKey, ball) {
    const keeper = state.players.find((p) => p.team === teamKey && p.role === 'GK');
    if (!keeper) return;
    ball.owner = keeper;
    ball.passTarget = null;
    ball.vx = 0;
    ball.vy = 0;
    keeper.holdT = 0.7;
    keeper.pickCd = 0.3;
    for (const q of state.players) {
      if (q.team !== teamKey) q.stealCd = Math.max(q.stealCd, 0.5);
    }
  }

  function scoreGoal(teamKey, ball) {
    // The leading edge crossed the line inside the mouth: that is the goal.
    // (A centre-crossing rule could never fire — the wall bounce clamps the
    // centre a radius short of the line.)
    state.score[teamKey]++;
    state.phase = 'goal';
    state.goalTeam = teamKey;
    state.goalTimer = GOAL_CELEBRATION;
    state.crowd = 1;
    ball.vx = 0;
    ball.vy = 0;
    ball.x = teamKey === 'sun' ? PITCH.right + GOAL_DEPTH / 2 : PITCH.left - GOAL_DEPTH / 2;
    spawnConfetti(ball.x, ball.y);
  }

  function spawnConfetti(x, y) {
    const colours = ['#ffd166', '#2f6df6', '#e5484d', '#ffffff', '#12b886', '#f5b301'];
    for (let i = 0; i < 90; i++) {
      state.confetti.push({
        x: x + rng.range(-30, 30),
        y: y + rng.range(-40, 10),
        vx: rng.range(-90, 90),
        vy: rng.range(-160, -20),
        rot: rng.range(0, Math.PI * 2),
        vr: rng.range(-6, 6),
        colour: colours[i % colours.length],
        life: rng.range(1.6, 2.6),
      });
    }
  }

  function updateConfetti(dt) {
    for (const c of state.confetti) {
      c.vy += 260 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
    }
    state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < VIEW_H + 20);
  }

  // A defender who gets a foot on the carrier — or on the ball at his feet —
  // has a 50% chance to take it; a failed tackle lets the carrier burst away.
  // A keeper holding the ball cannot be tackled: he gathered it, and the
  // challenge would be a foul — so a save is a save, not a scramble.
  function trySteals() {
    const ball = state.ball;
    const carrier = ball.owner;
    if (!carrier || carrier.role === 'GK') return;
    for (const q of state.players) {
      if (q.team === carrier.team || q.stealCd > 0) continue;
      const onCarrier = dist(q.x, q.y, carrier.x, carrier.y) < STEAL_RADIUS;
      const onBall = dist(q.x, q.y, ball.x, ball.y) < STEAL_RADIUS - 2;
      if (onCarrier || onBall) {
        // A keeper smothers better than an outfielder: he gets a faster,
        // surer challenge, or a carrier who beats him walks into an open net.
        const isKeeper = q.role === 'GK';
        q.stealCd = isKeeper ? 0.3 : STEAL_COOLDOWN;
        if (rng.chance(isKeeper ? 0.7 : STEAL_CHANCE)) {
          ball.owner = q;
          q.pickCd = 0.25;
          carrier.kickCd = 0.5;
        } else {
          carrier.evade = 0.18;
        }
      }
    }
  }

  function tryPickups() {
    const ball = state.ball;
    if (ball.owner) return;
    const speed = Math.hypot(ball.vx, ball.vy);
    let best = null;
    let bestD = PICKUP_RADIUS;
    for (const q of state.players) {
      if (q.pickCd > 0) continue;
      if (ball.passTarget && q !== ball.passTarget && speed > 60) continue;
      const d = dist(q.x, q.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = q;
      }
    }
    if (best) {
      ball.owner = best;
      ball.passTarget = null;
      ball.vx = 0;
      ball.vy = 0;
      best.pickCd = 0.25;
    }
  }

  // The keeper can only gather a ball he can reach before it is past him:
  // a fast shot is already gone, so he stays on his line and watches it in.
  function tryKeeperCatch() {
    const ball = state.ball;
    if (ball.owner) return;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed >= GK_CATCH_SPEED) return;
    for (const q of state.players) {
      if (q.role !== 'GK' || q.catchCd > 0) continue;
      if (dist(q.x, q.y, ball.x, ball.y) < GK_CATCH_RADIUS) {
        // One attempt per approach: a keeper who fumbles does not get a retry
        // on the same ball, so a well-placed shot still beats him.
        q.catchCd = 0.8;
        if (rng.chance(0.85)) {
          ball.owner = q;
          ball.passTarget = null;
          ball.vx = 0;
          ball.vy = 0;
          q.holdT = 0.7;
          q.pickCd = 0.3;
          state.saves[q.team]++;
          return;
        }
      }
    }
  }

  // A keeper who has gathered the ball waits a beat, then rolls it out to a defender.
  function distributeKeeper(dt) {
    const ball = state.ball;
    const owner = ball.owner;
    if (!owner || owner.role !== 'GK') return;
    owner.holdT -= dt;
    if (owner.holdT > 0) return;
    const mate = state.players
      .filter((q) => q.team === owner.team && q.role === 'DF')
      .sort((a, b) => dist(owner.x, owner.y, a.x, a.y) - dist(owner.x, owner.y, b.x, b.y))[0];
    if (!mate) return;
    const dx = mate.x - owner.x;
    const dy = mate.y - owner.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.owner = null;
    ball.passTarget = mate;
    ball.vx = (dx / len) * PASS_SPEED;
    ball.vy = (dy / len) * PASS_SPEED;
  }

  // A loose ball that runs into a shirt without being picked up deflects off
  // the body instead of passing through it.
  function checkGoal() {
    const ball = state.ball;
    if (ball.owner) return;
    for (const q of state.players) {
      const d = dist(q.x, q.y, ball.x, ball.y);
      if (d < PLAYER_R + BALL_R - 1 && d > 0.01) {
        const nx = (ball.x - q.x) / d;
        const ny = (ball.y - q.y) / d;
        ball.x = q.x + nx * (PLAYER_R + BALL_R);
        ball.y = q.y + ny * (PLAYER_R + BALL_R);
        const along = ball.vx * nx + ball.vy * ny;
        if (along < 0) {
          ball.vx -= 1.5 * along * nx;
          ball.vy -= 1.5 * along * ny;
          ball.vx *= 0.5;
          ball.vy *= 0.5;
        }
      }
    }
  }
}
