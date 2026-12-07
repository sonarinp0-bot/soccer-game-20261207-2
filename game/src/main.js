// Sunset Strikers — boot and the one loop.
// Input is read every frame, the world advances in fixed 1/60 s steps (several
// in a slow frame, none in a fast one), and the renderer paints what is there.
// The match moves between four screens: title, play, paused and full time.
//
// ?seed=N fixes the random pattern. ?shot=start|play|goal|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. The world is also left on window.__game
// so a play-test can read the clock, the phase, the ball and the score.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_PASS,
  ACTION_PAUSE,
  ACTION_SHOOT,
  createInput,
} from './input.js';
import {
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import { createSounds } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sounds = createSounds();
window.__game = { world };

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastScored = null;
  // Edge-triggered actions (shoot, pass, click) are latched here and cleared
  // only by a world step that consumes them: a press that lands on a frame
  // with no step to run must not be eaten, or shots would vanish on slow frames.
  let latchedShoot = false;
  let latchedPass = false;
  let latchedClick = null;

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and the goals.
  function announce(message) {
    status.textContent = message;
  }

  function clearLatched() {
    latchedShoot = false;
    latchedPass = false;
    latchedClick = null;
  }

  function startMatch() {
    world.reset();
    world.state.phase = 'play';
    accumulator = 0;
    lastScored = null;
    clearLatched();
    screen = SCREEN_PLAY;
    sounds.click();
    announce('Playing. Sunset Strikers against Ember Rovers, ninety seconds.');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    sounds.whistle(3);
    const s = world.state.score;
    announce(`Full time. Sunset Strikers ${s.sun}, Ember Rovers ${s.emb}.`);
  }

  // Screen changes happen every frame; movement is read fresh for each step,
  // and the latched shoot/pass/click ride along until a step consumes them.
  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_SHOOT) latchedShoot = true;
    if (actions & ACTION_PASS) latchedPass = true;
    if (click) latchedClick = click;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startMatch();
      return { mx: 0, my: 0, sprint: false };
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.state.phase = 'paused';
      clearLatched();
      announce('Paused.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      world.state.phase = 'play';
      announce('Playing.');
    }
    const dir = input.direction();
    return { mx: dir.x, my: dir.y, sprint: input.sprinting() };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const move = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        const demo = screen === SCREEN_TITLE;
        const before = world.state.goalTeam;
        const shotsBefore = world.state.shots.sun + world.state.shots.emb;
        const cmd = {
          mx: move.mx,
          my: move.my,
          sprint: move.sprint,
          shoot: latchedShoot,
          pass: latchedPass,
          click: screen === SCREEN_PLAY && !demo ? latchedClick : null,
        };
        const events = world.step(STEP, cmd, demo);
        clearLatched();
        if (world.state.shots.sun + world.state.shots.emb > shotsBefore) sounds.kick();
        if (world.state.phase === 'goal' && before !== world.state.goalTeam) {
          sounds.goal();
          sounds.whistle(1);
          lastScored = world.state.goalTeam;
          const team = lastScored === 'sun' ? 'Sunset Strikers' : 'Ember Rovers';
          announce(`Goal! ${team} score.`);
        }
        if (events.ended) endMatch();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
  }

  // Leaving the tab pauses a running game rather than letting the clock run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.state.phase = 'paused';
      announce('Paused.');
    }
  });

  announce('Sunset Strikers. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
