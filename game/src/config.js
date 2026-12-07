// config.js — every tunable number for Derby Senja lives here.
// One clear job: the pitch, the teams, the match rules, the tuning.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits between two crowd stands; the top strip holds the scoreboard.
export const PITCH = {
  left: 70,
  top: 112,
  right: 1210,
  bottom: 608,
  goalDepth: 26,
  goalHalfWidth: 62,
};

export const MATCH = {
  durationSeconds: 120, // a 2:00 derby
  playersPerTeam: 5,
  goalCelebrationSeconds: 2.6,
  kickoffCountdownSeconds: 1.2,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'SENJA UTD',
    short: 'SEN',
    color: '#ff7a1a', // sunset orange
    dark: '#c85a00',
    trim: '#ffd166',
    attacksRight: true,
  },
  away: {
    key: 'away',
    name: 'TELUK ROV',
    short: 'TEL',
    color: '#0fb5a6', // bay teal
    dark: '#078a7d',
    trim: '#b8fff4',
    attacksRight: false,
  },
};

// Formation spots, in fractions of the pitch (0..1 across, 0..1 down),
// from the home team's point of view (home attacks right).
// Roles: 0 goalkeeper, 1-2 defenders, 3 midfielder, 4 forward.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.26 },
  { role: 'DF', x: 0.28, y: 0.74 },
  { role: 'MF', x: 0.52, y: 0.5 },
  { role: 'FW', x: 0.74, y: 0.5 },
];

export const PLAYER = {
  radius: 13,
  walkSpeed: 168,
  sprintSpeed: 246,
  sprintDrain: 34, // stamina points per second while sprinting
  sprintRegen: 16, // stamina points per second while not sprinting
  staminaMax: 100,
  controlRadius: 26, // how close the ball must be to be dribbled
  tackleRadius: 24,
  tackleCooldownSeconds: 0.9,
  passSpeed: 520,
  shotSpeed: 780,
  shotRise: 0.55, // visual lift of a shot, 0..1
};

export const BALL = {
  radius: 8,
  friction: 0.62, // velocity kept per second (exponential damp)
  stopSpeed: 6,
  maxSpeed: 900,
};

export const CROWD = {
  rowsTop: 2,
  rowsBottom: 2,
  dotGap: 26,
};
