// ai.js — one clear job: decide where every non-controlled player runs.
// Teammates shape up for a pass; opponents press, mark and guard the goal.

import { PITCH, FORMATION, PLAYER } from './config.js';
import { clamp, distance } from './physics.js';

function pitchX(frac, attacksRight) {
  const x = PITCH.left + frac * (PITCH.right - PITCH.left);
  return attacksRight ? x : PITCH.right - (x - PITCH.left);
}

// A player's home spot, shifted toward the ball so the team stays compact.
export function formationSpot(player, ball, attacksRight) {
  const base = FORMATION[player.slot];
  const shift = 0.22; // how far the shape leans toward the ball
  const ballFracX = (ball.x - PITCH.left) / (PITCH.right - PITCH.left);
  const ballFracY = (ball.y - PITCH.top) / (PITCH.bottom - PITCH.top);
  const fx = clamp(base.x + (ballFracX - 0.5) * shift, 0.03, 0.97);
  const fy = clamp(base.y + (ballFracY - 0.5) * shift * 0.6, 0.08, 0.92);
  return {
    x: pitchX(fx, attacksRight),
    y: PITCH.top + fy * (PITCH.bottom - PITCH.top),
  };
}

// Steer a player toward a point; returns a unit direction vector.
export function steerToward(player, tx, ty) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 4) return { x: 0, y: 0 };
  return { x: dx / len, y: dy / len };
}

// The goalkeeper patrols the goal mouth and rushes a close, fast ball.
export function goalkeeperMove(keeper, ball, attacksRight, dt) {
  const goalX = attacksRight ? PITCH.left : PITCH.right;
  const centreY = (PITCH.top + PITCH.bottom) / 2;
  const ballClose = distance(ball.x, ball.y, goalX, centreY) < 190;
  const ballFast = Math.hypot(ball.vx, ball.vy) > 320;
  if (ballClose && ballFast) {
    // Dive: rush the ball.
    return steerToward(keeper, ball.x, ball.y);
  }
  const guardX = attacksRight ? goalX + 34 : goalX - 34;
  const guardY = clamp(centreY + (ball.y - centreY) * 0.32, centreY - 52, centreY + 52);
  return steerToward(keeper, guardX, guardY);
}

// One AI outfield player: press the carrier, mark a runner, or hold shape.
export function outfieldAiMove(player, teammates, opponents, ball, ballOwner, attacksRight) {
  const spot = formationSpot(player, ball, attacksRight);
  const myTeamHasBall = ballOwner && ballOwner.team === player.team;

  if (!myTeamHasBall && ballOwner) {
    // We are defending. The closest outfield player presses the carrier.
    let closest = null;
    let closestDist = Infinity;
    for (const mate of teammates) {
      if (mate.role === 'GK') continue;
      const d = distance(mate.x, mate.y, ballOwner.x, ballOwner.y);
      if (d < closestDist) {
        closestDist = d;
        closest = mate;
      }
    }
    if (closest === player) {
      return steerToward(player, ballOwner.x, ballOwner.y);
    }
    // The rest mark the nearest opponent, goal-side.
    let mark = null;
    let markDist = Infinity;
    for (const opp of opponents) {
      if (opp.role === 'GK') continue;
      const d = distance(player.x, player.y, opp.x, opp.y);
      if (d < markDist) {
        markDist = d;
        mark = opp;
      }
    }
    if (mark) {
      const goalX = attacksRight ? PITCH.right : PITCH.left;
      const mx = mark.x + (goalX - mark.x) * 0.12;
      const my = mark.y + ((PITCH.top + PITCH.bottom) / 2 - mark.y) * 0.1;
      return steerToward(player, mx, my);
    }
    return steerToward(player, spot.x, spot.y);
  }

  if (myTeamHasBall) {
    // We are attacking. The forward pushes up; the midfielder offers a lane.
    if (player.role === 'FW') {
      const goalX = attacksRight ? PITCH.right : PITCH.left;
      const pushX = attacksRight
        ? Math.min(goalX - 130, spot.x + 70)
        : Math.max(goalX + 130, spot.x - 70);
      return steerToward(player, pushX, spot.y);
    }
    if (player.role === 'MF') {
      // Offer a passing lane: drift sideways, away from the carrier.
      const laneY = ball.y < (PITCH.top + PITCH.bottom) / 2 ? spot.y + 46 : spot.y - 46;
      return steerToward(player, spot.x, laneY);
    }
    return steerToward(player, spot.x, spot.y);
  }

  // Loose ball: the closest outfield player chases it.
  let closest = null;
  let closestDist = Infinity;
  for (const mate of teammates) {
    if (mate.role === 'GK') continue;
    const d = distance(mate.x, mate.y, ball.x, ball.y);
    if (d < closestDist) {
      closestDist = d;
      closest = mate;
    }
  }
  if (closest === player) return steerToward(player, ball.x, ball.y);
  return steerToward(player, spot.x, spot.y);
}

// AI with the ball: dribble upfield, pass when pressed, shoot when close.
export function aiWithBall(player, teammates, opponents, ball, attacksRight) {
  const goalX = attacksRight ? PITCH.right : PITCH.left;
  const goalY = (PITCH.top + PITCH.bottom) / 2;
  const distToGoal = distance(player.x, player.y, goalX, goalY);
  const presser = opponents
    .filter((o) => o.role !== 'GK')
    .reduce((best, o) => {
      const d = distance(o.x, o.y, player.x, player.y);
      return !best || d < best.d ? { player: o, d } : best;
    }, null);

  if (distToGoal < 260) return { action: 'shoot' };
  if (presser && presser.d < 46) return { action: 'pass' };
  if (player.role === 'FW' && distToGoal < 420 && Math.random() < 0.25) {
    return { action: 'shoot' };
  }
  return { action: 'dribble', x: goalX, y: goalY };
}

export { PLAYER };
