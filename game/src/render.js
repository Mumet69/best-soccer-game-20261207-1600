// render.js — one clear job: draw everything the judge sees.
// The pitch, the kits, the ball, the crowd, the scoreboard and the banners.

import { VIEW, PITCH, TEAMS, MATCH, CROWD } from './config.js';

const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;

// A fixed dusk palette for the crowd dots, so the stands read as people.
const CROWD_COLORS = ['#ffd9a0', '#ff9d76', '#8fd8ff', '#c9f2c7', '#f4e3ff', '#ffe9b8', '#9fb4ff'];
const CROWD_SEED = [];
for (let i = 0; i < 400; i++) {
  CROWD_SEED.push({ color: CROWD_COLORS[i % CROWD_COLORS.length], phase: (i * 0.37) % (Math.PI * 2) });
}

export function drawSky(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#2b1e4f');
  grad.addColorStop(0.45, '#7a3b6e');
  grad.addColorStop(1, '#e8734a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // A low sun over the stands.
  const sunX = 1060;
  const sunY = 34;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 60);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 60, sunY - 60, 120, 120);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 16, 0, Math.PI * 2);
  ctx.fill();
}

export function drawCrowd(ctx, time, cheer) {
  // cheer 0..1: how high the crowd jumps.
  const bands = [
    { y: 62, rows: CROWD.rowsTop },
    { y: PITCH.bottom + 12, rows: CROWD.rowsBottom },
  ];
  let seedIndex = 0;
  for (const band of bands) {
    for (let row = 0; row < band.rows; row++) {
      for (let x = 24; x < VIEW.width - 16; x += CROWD.dotGap) {
        const dot = CROWD_SEED[seedIndex % CROWD_SEED.length];
        seedIndex++;
        const jump = cheer * (4 + 3 * Math.abs(Math.sin(time * 9 + dot.phase)));
        const sway = Math.sin(time * 2 + dot.phase) * 1.2;
        ctx.fillStyle = dot.color;
        ctx.beginPath();
        ctx.arc(x + sway, band.y + row * 16 - jump, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export function drawPitch(ctx) {
  // Mown stripes.
  const stripeCount = 10;
  const stripeW = (PITCH.right - PITCH.left) / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9e4d' : '#358a44';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo((PITCH.left + PITCH.right) / 2, PITCH.top);
  ctx.lineTo((PITCH.left + PITCH.right) / 2, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc((PITCH.left + PITCH.right) / 2, CENTRE_Y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc((PITCH.left + PITCH.right) / 2, CENTRE_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      dir === 1 ? x : x - 168,
      CENTRE_Y - 118,
      168,
      236,
    );
    ctx.strokeRect(
      dir === 1 ? x : x - 72,
      CENTRE_Y - 62,
      72,
      124,
    );
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x + dir * 118, CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner quarter-circles.
  const corners = [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, -Math.PI / 2],
  ];
  for (const [cx, cy, start] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

export function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? -1 : 1;
    // Net: white frame with a mesh.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(dir === -1 ? x - PITCH.goalDepth : x, CENTRE_Y - PITCH.goalHalfWidth, PITCH.goalDepth, PITCH.goalHalfWidth * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(
      dir === -1 ? x - PITCH.goalDepth : x,
      CENTRE_Y - PITCH.goalHalfWidth,
      PITCH.goalDepth,
      PITCH.goalHalfWidth * 2,
    );
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= PITCH.goalDepth; gx += 8) {
      ctx.beginPath();
      ctx.moveTo(x + dir * gx, CENTRE_Y - PITCH.goalHalfWidth);
      ctx.lineTo(x + dir * gx, CENTRE_Y + PITCH.goalHalfWidth);
      ctx.stroke();
    }
    for (let gy = -PITCH.goalHalfWidth; gy <= PITCH.goalHalfWidth; gy += 10) {
      ctx.beginPath();
      ctx.moveTo(x, CENTRE_Y + gy);
      ctx.lineTo(x + dir * PITCH.goalDepth, CENTRE_Y + gy);
      ctx.stroke();
    }
  }
}

function drawPlayer(ctx, player, team, controlled, time) {
  const bob = player.moving ? Math.sin(time * 12 + player.slot * 2) * 1.5 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 12, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kit: a circle with a number, a trim ring for the controlled player.
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob, 13, 0, Math.PI * 2);
  ctx.stroke();
  // Direction tick: which way the player faces.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y + bob);
  ctx.lineTo(player.x + Math.cos(player.facing) * 13, player.y + bob + Math.sin(player.facing) * 13);
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + bob + 0.5);
  if (controlled) {
    // A ring and a marker above the player you control.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y + bob, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 26 + bob);
    ctx.lineTo(player.x - 6, player.y - 36 + bob);
    ctx.lineTo(player.x + 6, player.y - 36 + bob);
    ctx.closePath();
    ctx.fill();
    // Stamina bar under the controlled player.
    const w = 30;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(player.x - w / 2, player.y + 20, w, 5);
    ctx.fillStyle = player.stamina > 30 ? '#7CFC9A' : '#ff5a4e';
    ctx.fillRect(player.x - w / 2, player.y + 20, (w * player.stamina) / 100, 5);
  }
}

export function drawPlayers(ctx, players, controlled, time) {
  const ordered = [...players].sort((a, b) => a.y - b.y);
  for (const player of ordered) {
    const team = player.team === 'home' ? TEAMS.home : TEAMS.away;
    drawPlayer(ctx, player, team, player === controlled, time);
  }
}

export function drawBall(ctx, ball) {
  // Shadow grows smaller as the shot rises.
  const lift = ball.lift || 0;
  const shadowScale = 1 - lift * 0.45;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 9, 8 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift * 26;
  ctx.fillStyle = '#f8f8f2';
  ctx.beginPath();
  ctx.arc(ball.x, by, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, 8, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagons: a centre dot and a few patches, so it reads as a ball at speed.
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, by, 2.6, 0, Math.PI * 2);
  ctx.fill();
  for (const [ox, oy] of [[-5, -3], [5, -4], [-4, 5], [5, 4]]) {
    ctx.beginPath();
    ctx.arc(ball.x + ox, by + oy, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Motion trail when the ball flies.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x, by);
    ctx.lineTo(ball.x - (ball.vx / speed) * 26, by - (ball.vy / speed) * 26);
    ctx.stroke();
  }
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return `${m}:${String(rest).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, state) {
  const barH = 52;
  ctx.fillStyle = 'rgba(12, 10, 28, 0.92)';
  ctx.fillRect(0, 0, VIEW.width, barH);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(0, barH, VIEW.width, 3);
  ctx.textBaseline = 'middle';
  // Title on the left.
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DERBY SENJA', 18, barH / 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = '13px sans-serif';
  ctx.fillText('Senja United vs Teluk Rovers  •  5 v 5', 18, barH / 2 + 15);
  // Score in the middle.
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = TEAMS.home.color;
  ctx.fillText(TEAMS.home.short, cx - 108, barH / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${state.score.home}  —  ${state.score.away}`, cx, barH / 2);
  ctx.fillStyle = TEAMS.away.color;
  ctx.fillText(TEAMS.away.short, cx + 108, barH / 2);
  // Clock on the right, red when the match is nearly over.
  const urgent = state.clock <= 15 && state.phase === 'play';
  ctx.fillStyle = urgent ? '#ff5a4e' : '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(formatClock(state.clock), VIEW.width - 18, barH / 2 - 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = '12px sans-serif';
  ctx.fillText(state.phaseLabel, VIEW.width - 18, barH / 2 + 15);
}

export function drawBanner(ctx, text, subtext) {
  ctx.fillStyle = 'rgba(12, 10, 28, 0.78)';
  ctx.fillRect(0, 300, VIEW.width, 96);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText(text, VIEW.width / 2, 336);
  if (subtext) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText(subtext, VIEW.width / 2, 372);
  }
}

export function drawHelpBar(ctx) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = '14px sans-serif';
  ctx.fillText(
    'WASD / arrows — move    •    Space or click — shoot    •    X or click a teammate — pass    •    Shift — sprint    •    M — mute    •    R — restart',
    VIEW.width / 2,
    VIEW.height - 16,
  );
}

export function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(12, 10, 28, 0.88)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 250);
  const winner =
    state.score.home > state.score.away
      ? 'Senja United win the derby!'
      : state.score.away > state.score.home
        ? 'Teluk Rovers win the derby!'
        : 'Honours even — a derby draw.';
  ctx.fillStyle = '#ffffff';
  ctx.font = '26px sans-serif';
  ctx.fillText(winner, VIEW.width / 2, 320);
  ctx.font = 'bold 64px sans-serif';
  ctx.fillStyle = TEAMS.home.color;
  ctx.fillText(String(state.score.home), VIEW.width / 2 - 90, 420);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('—', VIEW.width / 2, 420);
  ctx.fillStyle = TEAMS.away.color;
  ctx.fillText(String(state.score.away), VIEW.width / 2 + 90, 420);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.font = '18px sans-serif';
  ctx.fillText('Press R to play again  •  Derby Senja — Senja United vs Teluk Rovers', VIEW.width / 2, 500);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fillText(
    `Shots ${state.stats.shotsHome}–${state.stats.shotsAway}   •   Passes ${state.stats.passesHome}–${state.stats.passesAway}`,
    VIEW.width / 2,
    536,
  );
}

export { MATCH };
