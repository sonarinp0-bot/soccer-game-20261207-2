// Sunset Strikers — everything the eye sees, painted on one canvas.
// The view is a television shot of the whole pitch: crowd strips above and below,
// the striped pitch, both goals, the players, the ball, and the scoreboard pill
// across the top. Overlays are drawn for the title, pause, goal and full-time
// moments; the goal banner and the confetti ride on the world state itself.

import {
  BALL_R,
  GOAL_DEPTH,
  GOAL_HALF,
  PITCH,
  PITCH_CX,
  PITCH_CY,
  PLAYER_R,
  TEAMS,
  VIEW_H,
  VIEW_W,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'fulltime';

const CROWD_COLOURS = ['#f4d35e', '#ee964b', '#f95738', '#ffffff', '#8ecae6', '#ffb703'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clockText(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  function draw(state, screen) {
    drawBackdrop(state);
    drawPitch();
    drawGoals();
    drawBall(state);
    drawPlayers(state);
    drawConfetti(state);
    drawScoreboard(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (state.phase === 'goal') drawGoalBanner(state);
    else if (screen === SCREEN_OVER || state.phase === 'fulltime') drawFullTime(state);
  }

  // Dusk sky and two stands of supporters; the crowd bounces with the energy
  // of the moment — flat when nothing happens, wild after a goal.
  function drawBackdrop(state) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, '#1c1445');
    sky.addColorStop(0.35, '#7c2d5e');
    sky.addColorStop(0.6, '#c95d3b');
    sky.addColorStop(1, '#2a1a2e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawStand(state, 0, PITCH.top);
    drawStand(state, PITCH.bottom, VIEW_H);
  }

  function drawStand(state, y0, y1) {
    ctx.fillStyle = '#171226';
    ctx.fillRect(0, y0, VIEW_W, y1 - y0);
    const rows = 2;
    const gap = 13;
    for (let r = 0; r < rows; r++) {
      const y = y0 + 9 + r * gap;
      for (let i = 0; i < 86; i++) {
        const x = 8 + i * 14.8;
        const bounce = Math.sin(state.time * 6 + i * 1.3 + r * 2.1) * state.crowd * 3.5;
        ctx.fillStyle = CROWD_COLOURS[(i * 7 + r * 3) % CROWD_COLOURS.length];
        ctx.beginPath();
        ctx.arc(x, y + bounce, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawPitch() {
    ctx.fillStyle = '#2c8a3e';
    ctx.fillRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    const stripes = 9;
    const w = (PITCH.right - PITCH.left) / stripes;
    for (let i = 0; i < stripes; i++) {
      if (i % 2 === 0) continue;
      ctx.fillStyle = '#34a047';
      ctx.fillRect(PITCH.left + i * w, PITCH.top, w, PITCH.bottom - PITCH.top);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH_CX, PITCH.top);
    ctx.lineTo(PITCH_CX, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and goal areas, both ends.
    for (const side of [1, -1]) {
      const x0 = side === 1 ? PITCH.left : PITCH.right;
      const bx = side === 1 ? PITCH.left : PITCH.right - 132;
      ctx.strokeRect(bx, PITCH_CY - 100, 132, 200);
      const gx = side === 1 ? PITCH.left : PITCH.right - 62;
      ctx.strokeRect(gx, PITCH_CY - 52, 62, 104);
      ctx.beginPath();
      ctx.arc(side === 1 ? PITCH.left + 92 : PITCH.right - 92, PITCH_CY, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGoals() {
    for (const side of [1, -1]) {
      const lineX = side === 1 ? PITCH.left : PITCH.right;
      const netX = side === 1 ? PITCH.left - GOAL_DEPTH : PITCH.right + GOAL_DEPTH;
      // Netting: a light mesh behind the mouth.
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const y = PITCH_CY - GOAL_HALF + (i * GOAL_HALF * 2) / 4;
        ctx.beginPath();
        ctx.moveTo(lineX, y);
        ctx.lineTo(netX, y);
        ctx.stroke();
      }
      for (let i = 0; i <= 2; i++) {
        const x = lineX + ((netX - lineX) * i) / 2;
        ctx.beginPath();
        ctx.moveTo(x, PITCH_CY - GOAL_HALF);
        ctx.lineTo(x, PITCH_CY + GOAL_HALF);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(lineX, PITCH_CY - GOAL_HALF);
      ctx.lineTo(lineX, PITCH_CY + GOAL_HALF);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(lineX - 3, PITCH_CY - GOAL_HALF - 3, 6, 6);
      ctx.fillRect(lineX - 3, PITCH_CY + GOAL_HALF - 3, 6, 6);
    }
  }

  function drawBall(state) {
    const b = state.ball;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(b.x + 2, b.y + 4, BALL_R + 1, BALL_R * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#5b6472';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22252c';
    ctx.beginPath();
    ctx.arc(b.x - 1.5, b.y - 1, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayers(state) {
    for (const p of state.players) {
      const team = TEAMS[p.team];
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(p.x + 2, p.y + 4, PLAYER_R, PLAYER_R * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.role === 'GK' ? team.keeper : team.colour;
      ctx.strokeStyle = team.dark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // The shirt number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.num), p.x, p.y + 0.5);
      // The controlled shirt gets a gold ring, a marker and a stamina bar.
      if (state.controlled === p && state.phase !== 'title') {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_R + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - PLAYER_R - 12);
        ctx.lineTo(p.x - 5, p.y - PLAYER_R - 20);
        ctx.lineTo(p.x + 5, p.y - PLAYER_R - 20);
        ctx.closePath();
        ctx.fill();
        const bw = 34;
        const bx = p.x - bw / 2;
        const by = p.y + PLAYER_R + 7;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        roundRect(ctx, bx - 1, by - 1, bw + 2, 6, 3);
        ctx.fill();
        ctx.fillStyle = p.stamina > 40 ? '#7ee081' : '#ff9f43';
        roundRect(ctx, bx, by, Math.max(0, (bw * p.stamina) / 100), 4, 2);
        ctx.fill();
      }
    }
  }

  function drawConfetti(state) {
    for (const c of state.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = Math.min(1, c.life);
      ctx.fillStyle = c.colour;
      ctx.fillRect(-4, -2.5, 8, 5);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state) {
    const w = 340;
    const x = VIEW_W / 2 - w / 2;
    ctx.fillStyle = 'rgba(10,14,28,0.82)';
    roundRect(ctx, x, 6, w, 34, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, 6, w, 34, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillStyle = '#8db1f8';
    ctx.fillText('SUN', x + 52, 24);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${state.score.sun} – ${state.score.emb}`, x + w / 2 - 28, 24);
    ctx.fillStyle = '#f08a8d';
    ctx.fillText('EMB', x + w - 118, 24);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(clockText(state.clock), x + w - 34, 24);
  }

  function shade() {
    ctx.fillStyle = 'rgba(8,12,26,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function drawTitle(state) {
    shade();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText('SUNSET STRIKERS', VIEW_W / 2, 148);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText('5 v 5  •  90 seconds  •  first to the final whistle', VIEW_W / 2, 196);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Press SPACE or click to kick off', VIEW_W / 2, 252);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '16px sans-serif';
    ctx.fillText('Move  WASD / arrows     Sprint  Shift     Shoot  Space     Pass  X     Pause  P     Click the pitch to shoot there', VIEW_W / 2, 300);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '14px sans-serif';
    ctx.fillText('Sunset Strikers (blue) vs Ember Rovers (red) — a demo match plays behind this screen.', VIEW_W / 2, 332);
  }

  function drawPaused() {
    shade();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, 210);
    ctx.fillStyle = '#ffd166';
    ctx.font = '20px sans-serif';
    ctx.fillText('Press P to resume', VIEW_W / 2, 260);
  }

  function drawGoalBanner(state) {
    const team = TEAMS[state.goalTeam];
    const pop = 1 + 0.12 * Math.sin(state.time * 10);
    ctx.save();
    ctx.translate(VIEW_W / 2, 150);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(10,14,28,0.75)';
    roundRect(ctx, -170, -46, 340, 92, 14);
    ctx.fill();
    ctx.fillStyle = team ? team.colour : '#ffffff';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText('GOAL!', 0, -8);
    ctx.fillStyle = '#ffffff';
    ctx.font = '19px sans-serif';
    ctx.fillText(team ? `${team.name} score!` : '', 0, 28);
    ctx.restore();
  }

  function drawFullTime(state) {
    shade();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText('FULL TIME', VIEW_W / 2, 170);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`SUN ${state.score.sun} – ${state.score.emb} EMB`, VIEW_W / 2, 224);
    const verdict =
      state.score.sun > state.score.emb
        ? 'Sunset Strikers take the sunset derby!'
        : state.score.sun < state.score.emb
          ? 'Ember Rovers steal it at the death!'
          : 'Honours even after ninety seconds.';
    ctx.fillStyle = '#ffffff';
    ctx.font = '19px sans-serif';
    ctx.fillText(verdict, VIEW_W / 2, 268);
    ctx.fillStyle = '#ffd166';
    ctx.font = '20px sans-serif';
    ctx.fillText('Press SPACE to play again', VIEW_W / 2, 312);
  }

  return { draw };
}
