// Sunset Strikers — every number the match runs on, in one place.
// The view is a fixed 1280x480 television shot. The pitch sits inside it with
// room for the crowd strips above and below and the goals hanging off each end.

export const VIEW_W = 1280;
export const VIEW_H = 480;

// Playable rectangle, in canvas pixels.
export const PITCH = { left: 48, right: 1232, top: 46, bottom: 434 };
export const PITCH_CX = (PITCH.left + PITCH.right) / 2;
export const PITCH_CY = (PITCH.top + PITCH.bottom) / 2;

// Goal mouth, centred on the pitch's middle line. The net hangs past the line.
export const GOAL_HALF = 62;
export const GOAL_DEPTH = 14;

export const MATCH_SECONDS = 90;
export const STEP = 1 / 60;

export const BALL_R = 7;
export const PLAYER_R = 11;

export const WALK_SPEED = 168;
export const SPRINT_SPEED = 248;
export const AI_SPEED = 178;
export const GK_SPEED = 205;

export const STAMINA_MAX = 100;
export const SPRINT_DRAIN = 26;
export const SPRINT_REGEN = 16;

export const STEAL_RADIUS = 18;
export const STEAL_CHANCE = 0.5;
export const STEAL_COOLDOWN = 0.35;
export const PICKUP_RADIUS = 15;
export const KICK_COOLDOWN = 1.4;
export const SHOOT_RANGE = 260;
export const SHOT_MIN = 520;
export const SHOT_MAX = 780;
export const GK_CATCH_SPEED = 680;
export const GK_CATCH_RADIUS = 34;
export const PASS_SPEED = 460;
export const GOAL_CELEBRATION = 2.4;
export const IDLE_TAKEOVER = 2.5;

export const TEAMS = {
  sun: {
    key: 'sun',
    name: 'Sunset Strikers',
    short: 'SUN',
    colour: '#2f6df6',
    dark: '#1d4fd7',
    light: '#8db1f8',
    keeper: '#f5b301',
    attacks: 1,
  },
  emb: {
    key: 'emb',
    name: 'Ember Rovers',
    short: 'EMB',
    colour: '#e5484d',
    dark: '#b3272c',
    light: '#f08a8d',
    keeper: '#12b886',
    attacks: -1,
  },
};
