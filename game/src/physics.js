// physics.js — one clear job: how the ball and the players move.
// No rendering, no AI decisions, no match rules beyond the pitch itself.

import { PITCH, BALL, PLAYER } from './config.js';

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// A ball that rolls: friction shrinks its velocity, then it stops dead.
export function updateBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.pow(BALL.friction, dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  // The shot's visual lift fades as the ball settles.
  if (ball.lift > 0) ball.lift = Math.max(0, ball.lift - dt * 1.4);
}

// The touchlines bounce the ball back in play; the goal lines do not:
// a ball crossing a goal line is a goal, a goal kick or a corner.
export function bounceTouchlines(ball) {
  if (ball.y < PITCH.top + BALL.radius) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.bottom - BALL.radius) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
}

// Where the ball crossed a goal line, if it did. Returns 'home', 'away' or null:
// 'home' means the ball entered the home (left) goal, 'away' the away (right) goal.
export function crossedGoalLine(ball) {
  const inMouth =
    ball.y > (PITCH.top + PITCH.bottom) / 2 - PITCH.goalHalfWidth &&
    ball.y < (PITCH.top + PITCH.bottom) / 2 + PITCH.goalHalfWidth;
  if (ball.x < PITCH.left - 2 && inMouth) return 'home';
  if (ball.x > PITCH.right + 2 && inMouth) return 'away';
  return null;
}

// True when the ball crossed a goal line outside the goal mouth.
export function crossedBehind(ball) {
  const inMouth =
    ball.y > (PITCH.top + PITCH.bottom) / 2 - PITCH.goalHalfWidth &&
    ball.y < (PITCH.top + PITCH.bottom) / 2 + PITCH.goalHalfWidth;
  if (inMouth) return null;
  if (ball.x < PITCH.left - BALL.radius) return 'home';
  if (ball.x > PITCH.right + BALL.radius) return 'away';
  return null;
}

// A loose ball rolls to the nearest player who can take it.
export function nearestPlayerToBall(players, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    const d = distance(player.x, player.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return { player: best, distance: bestDist };
}

// Move a player, keeping them on the pitch (goalkeepers may step into the mouth).
export function movePlayer(player, dx, dy, dt, speed) {
  player.x = clamp(player.x + dx * speed * dt, PITCH.left + PLAYER.radius, PITCH.right - PLAYER.radius);
  player.y = clamp(player.y + dy * speed * dt, PITCH.top + PLAYER.radius, PITCH.bottom - PLAYER.radius);
  player.moving = Math.hypot(dx, dy) > 0.01;
  if (player.moving) player.facing = Math.atan2(dy, dx);
}

// A dribbled ball sticks just ahead of its owner's feet.
export function dribbleBall(ball, owner) {
  const ahead = 16;
  ball.x = owner.x + Math.cos(owner.facing) * ahead;
  ball.y = owner.y + Math.sin(owner.facing) * ahead;
  ball.vx = 0;
  ball.vy = 0;
  ball.lift = 0;
}

// Kick the ball from a player toward a point, at a given speed.
export function kickBall(ball, from, targetX, targetY, speed, lift) {
  const dx = targetX - from.x;
  const dy = targetY - from.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.lift = lift || 0;
  ball.lastTouch = from.team;
}

// Pick the teammate best placed to receive a pass in a direction.
export function bestPassTarget(passer, teammates, dirX, dirY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const len = Math.hypot(dx, dy) || 1;
    const alignment = (dx * dirX + dy * dirY) / len; // 1 = straight ahead
    const score = alignment * 2 - len / 600;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}
