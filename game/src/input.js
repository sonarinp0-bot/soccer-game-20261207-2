// Sunset Strikers — keyboard and mouse. The loop reads a fresh command every
// frame: a movement vector, whether sprint is held, and the edge-triggered
// actions (shoot, pass, pause, confirm) plus the last pitch click.
// A click on the pitch is converted to canvas coordinates, so the game can
// shoot at the exact spot the player pointed at.

export const ACTION_SHOOT = 1;
export const ACTION_PASS = 2;
export const ACTION_PAUSE = 4;
export const ACTION_CONFIRM = 8;

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let lastInputAt = 0;

  function markInput() {
    lastInputAt = performance.now();
  }

  function onKeyDown(e) {
    if (e.repeat) return;
    if (MOVE_KEYS[e.code]) {
      keys.add(e.code);
      markInput();
      e.preventDefault();
      return;
    }
    markInput();
    if (e.code === 'Space') {
      actions |= ACTION_SHOOT | ACTION_CONFIRM;
      e.preventDefault();
    } else if (e.code === 'KeyX') {
      actions |= ACTION_PASS;
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (e.code === 'Enter') {
      actions |= ACTION_CONFIRM;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.add(e.code);
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onPointerDown(e) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    click = { x, y };
    actions |= ACTION_CONFIRM;
    markInput();
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('blur', onBlur);

  return {
    // Normalised movement vector from the held movement keys.
    direction() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const d = MOVE_KEYS[code];
        if (!d) continue;
        x += d[0];
        y += d[1];
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },

    sprinting() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },

    // The actions pressed since the last call; reading them clears them.
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },

    // The last pitch click since the last call, in canvas pixels.
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },

    // Seconds since the player last touched a key or the mouse.
    idleSeconds() {
      return (performance.now() - lastInputAt) / 1000;
    },

    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('blur', onBlur);
    },
  };
}
