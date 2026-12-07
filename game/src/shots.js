// Sunset Strikers — the four staged scenes the screenshots are taken from.
// Each one puts the match in a fixed, readable state: the title with its demo
// behind it, a live passage of play, the moment just after a goal, and the
// final whistle. Nothing here runs the loop; the scene is painted as staged,
// so the same ?shot= and ?seed= always gives the same picture.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { GOAL_HALF, PITCH, PITCH_CX, PITCH_CY } from './config.js';

export function stageShot(name, world) {
  const s = world.state;
  world.reset();
  s.time = 12.5;

  if (name === 'play') {
    s.phase = 'play';
    s.clock = 64.7;
    world.stagePositions({
      'sun-gk-1': [84, 240],
      'sun-df-2': [330, 150],
      'sun-df-3': [330, 330],
      'sun-mf-8': [820, 300],
      'sun-fw-10': [960, 210],
      'emb-gk-1': [1180, 250],
      'emb-df-2': [930, 250],
      'emb-df-3': [1010, 340],
      'emb-mf-8': [700, 180],
      'emb-fw-10': [560, 290],
    });
    const fw = s.players.find((p) => p.id === 'sun-fw-10');
    s.ball.owner = fw;
    s.ball.x = fw.x + 14;
    s.ball.y = fw.y;
    s.controlled = fw;
    s.crowd = 0.4;
    return { screen: SCREEN_PLAY };
  }

  if (name === 'goal') {
    s.phase = 'goal';
    s.clock = 52.3;
    s.score = { sun: 1, emb: 0 };
    s.goalTeam = 'sun';
    s.goalTimer = 1.6;
    s.crowd = 1;
    world.stagePositions({
      'sun-gk-1': [84, 240],
      'sun-df-2': [620, 150],
      'sun-df-3': [620, 330],
      'sun-mf-8': [980, 300],
      'sun-fw-10': [1130, 205],
      'emb-gk-1': [1196, 268],
      'emb-df-2': [1050, 180],
      'emb-df-3': [1080, 330],
      'emb-mf-8': [820, 200],
      'emb-fw-10': [640, 290],
    });
    s.ball.owner = null;
    s.ball.vx = 0;
    s.ball.vy = 0;
    s.ball.x = PITCH.right + 6;
    s.ball.y = PITCH_CY - 12;
    // Confetti over the goal mouth, scattered by the world's own generator.
    const colours = ['#ffd166', '#2f6df6', '#e5484d', '#ffffff', '#12b886', '#f5b301'];
    for (let i = 0; i < 80; i++) {
      s.confetti.push({
        x: PITCH.right - world.rng.range(0, 260),
        y: PITCH.top + world.rng.range(0, 200),
        vx: world.rng.range(-40, 40),
        vy: world.rng.range(-10, 30),
        rot: world.rng.range(0, Math.PI * 2),
        vr: world.rng.range(-3, 3),
        colour: colours[i % colours.length],
        life: 2,
      });
    }
    return { screen: SCREEN_PLAY };
  }

  if (name === 'end') {
    s.phase = 'fulltime';
    s.clock = 0;
    s.score = { sun: 1, emb: 0 };
    s.crowd = 0.7;
    world.stagePositions({
      'sun-gk-1': [84, 240],
      'sun-df-2': [420, 160],
      'sun-df-3': [430, 320],
      'sun-mf-8': [700, 210],
      'sun-fw-10': [900, 260],
      'emb-gk-1': [1180, 240],
      'emb-df-2': [900, 150],
      'emb-df-3': [920, 330],
      'emb-mf-8': [640, 300],
      'emb-fw-10': [480, 200],
    });
    s.ball.owner = null;
    s.ball.vx = 0;
    s.ball.vy = 0;
    s.ball.x = PITCH_CX;
    s.ball.y = PITCH_CY;
    return { screen: SCREEN_OVER };
  }

  // 'start' (and anything unknown): the title screen, clock frozen at 1:30,
  // a demo passage staged behind the panel.
  s.phase = 'title';
  s.clock = 90;
  world.stagePositions({
    'sun-gk-1': [84, 240],
    'sun-df-2': [330, 150],
    'sun-df-3': [330, 330],
    'sun-mf-8': [560, 200],
    'sun-fw-10': [700, 260],
    'emb-gk-1': [1180, 240],
    'emb-df-2': [950, 150],
    'emb-df-3': [950, 330],
    'emb-mf-8': [720, 280],
    'emb-fw-10': [620, 220],
  });
  const mf = s.players.find((p) => p.id === 'sun-mf-8');
  s.ball.owner = mf;
  s.ball.x = mf.x + 14;
  s.ball.y = mf.y;
  s.controlled = mf;
  s.crowd = 0.35;
  return { screen: SCREEN_TITLE };
}

// Re-exported so a scene can ask how wide the mouth is without importing config.
export const MOUTH_HALF = GOAL_HALF;
