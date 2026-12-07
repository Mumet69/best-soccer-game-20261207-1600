// main.js — one clear job: run the match.
// It owns the state machine (kickoff → play → goal → full time), possession,
// shooting and passing, and the clock. Physics, AI, rendering and sound live
// in their own files; this file only wires them together.

import { VIEW, PITCH, MATCH, TEAMS, FORMATION, PLAYER } from './config.js';
import { Input } from './input.js';
import {
  clamp,
  distance,
  updateBall,
  bounceTouchlines,
  crossedGoalLine,
  crossedBehind,
  nearestPlayerToBall,
  movePlayer,
  dribbleBall,
  kickBall,
  bestPassTarget,
} from './physics.js';
import { formationSpot, steerToward, goalkeeperMove, outfieldAiMove, aiWithBall } from './ai.js';
import {
  drawSky,
  drawCrowd,
  drawPitch,
  drawGoals,
  drawPlayers,
  drawBall,
  drawScoreboard,
  drawBanner,
  drawHelpBar,
  drawFullTime,
} from './render.js';
import { SoundBank } from './audio.js';

const CENTRE = { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2 };

function makePlayer(team, slot, number) {
  const base = FORMATION[slot];
  return {
    team,
    slot,
    role: base.role,
    number,
    x: 0,
    y: 0,
    facing: team === 'home' ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    moving: false,
    tackleAt: -10,
  };
}

function placeTeam(players, attacksRight) {
  for (const player of players) {
    const spot = formationSpot(player, CENTRE, attacksRight);
    player.x = spot.x;
    player.y = spot.y;
    player.facing = attacksRight ? 0 : Math.PI;
    player.stamina = PLAYER.staminaMax;
  }
}

export class DerbySenja {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.sounds = new SoundBank();
    this.input.onFirstGesture = () => this.sounds.unlock();
    this.time = 0;
    this.cheer = 0;
    this.lastTickSecond = -1;
    this.frozen = false; // ?shot= scenes freeze the match for a clean screenshot
    this.resetMatch();
    this.stageShotScene();
  }

  resetMatch() {
    this.players = [];
    for (let slot = 0; slot < MATCH.playersPerTeam; slot++) {
      this.players.push(makePlayer('home', slot, slot + 1));
      this.players.push(makePlayer('away', slot, slot + 1));
    }
    placeTeam(this.players.filter((p) => p.team === 'home'), true);
    placeTeam(this.players.filter((p) => p.team === 'away'), false);
    this.ball = { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, lift: 0, lastTouch: 'home' };
    this.ballOwner = null;
    this.score = { home: 0, away: 0 };
    this.clock = MATCH.durationSeconds;
    this.phase = 'kickoff';
    this.phaseTime = 0;
    this.phaseLabel = 'KICK-OFF';
    this.goalScorer = null;
    this.controlled = this.players.find((p) => p.team === 'home' && p.role === 'FW');
    this.stats = { shotsHome: 0, shotsAway: 0, passesHome: 0, passesAway: 0 };
    this.cheer = 0;
    this.kickoffTeam = 'home';
    this.restartCountdown();
  }

  restartCountdown() {
    this.phase = 'kickoff';
    this.phaseTime = 0;
    this.phaseLabel = 'KICK-OFF';
    this.ball.x = CENTRE.x;
    this.ball.y = CENTRE.y;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.lift = 0;
    this.ballOwner = null;
    const kickoffPlayer = this.players.find(
      (p) => p.team === this.kickoffTeam && p.role === 'MF',
    );
    if (kickoffPlayer) {
      kickoffPlayer.x = CENTRE.x - (this.kickoffTeam === 'home' ? 24 : -24);
      kickoffPlayer.y = CENTRE.y;
    }
    for (const player of this.players) {
      if (player.role === 'GK') continue;
      const spot = formationSpot(player, CENTRE, player.team === 'home');
      player.x = spot.x;
      player.y = spot.y;
    }
  }

  // ?shot=kickoff|play|goal|fulltime stages a frozen scene for screenshots.
  // These are real states of the same match code, only the clock is held.
  stageShotScene() {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (!shot) return;
    this.frozen = true;
    if (shot === 'play') {
      this.phase = 'play';
      this.phaseLabel = '1ST HALF';
      this.clock = 83;
      this.score = { home: 1, away: 0 };
      this.ball.x = CENTRE.x + 120;
      this.ball.y = CENTRE.y - 60;
      this.ball.vx = 180;
      this.ball.vy = 60;
      this.ball.lift = 0.25;
      this.cheer = 0.15;
      const carrier = this.players.find((p) => p.team === 'home' && p.role === 'FW');
      carrier.x = CENTRE.x + 90;
      carrier.y = CENTRE.y - 40;
      carrier.facing = 0.3;
      this.ballOwner = null;
      this.controlled = carrier;
    } else if (shot === 'goal') {
      this.phase = 'goal';
      this.phaseLabel = 'GOAL!';
      this.clock = 47;
      this.score = { home: 2, away: 1 };
      this.goalScorer = this.players.find((p) => p.team === 'home' && p.role === 'FW');
      this.ball.x = PITCH.right - 6;
      this.ball.y = CENTRE.y + 8;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.lift = 0;
      this.cheer = 1;
      this.phaseTime = 0.8;
      this.controlled = this.goalScorer;
    } else if (shot === 'fulltime') {
      this.phase = 'fulltime';
      this.phaseLabel = 'FULL TIME';
      this.clock = 0;
      this.score = { home: 2, away: 1 };
      this.stats = { shotsHome: 9, shotsAway: 6, passesHome: 34, passesAway: 29 };
      this.cheer = 0.35;
    }
    // 'kickoff' needs no staging: the match already opens that way.
  }

  homePlayers() {
    return this.players.filter((p) => p.team === 'home');
  }

  awayPlayers() {
    return this.players.filter((p) => p.team === 'away');
  }

  switchControlToNearest() {
    // The player controls the home outfield player nearest the ball.
    let best = null;
    let bestDist = Infinity;
    for (const player of this.homePlayers()) {
      if (player.role === 'GK') continue;
      const d = distance(player.x, player.y, this.ball.x, this.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (best) this.controlled = best;
  }

  update(dt) {
    this.time += dt;
    this.cheer = Math.max(0, this.cheer - dt * 0.35);
    if (this.frozen) return;

    // Restart and mute work in every phase, including the full-time screen.
    if (this.input.pressed('KeyR')) {
      this.resetMatch();
      this.input.endFrame();
      return;
    }
    if (this.input.pressed('KeyM')) this.sounds.toggleMute();

    this.phaseTime += dt;
    if (this.phase === 'kickoff') {
      if (this.phaseTime >= MATCH.kickoffCountdownSeconds) {
        this.phase = 'play';
        this.phaseLabel = this.clock > MATCH.durationSeconds / 2 ? '1ST HALF' : '2ND HALF';
        this.sounds.whistle(1);
        this.ballOwner = this.players.find((p) => p.team === this.kickoffTeam && p.role === 'MF');
      }
      this.input.endFrame();
      return;
    }
    if (this.phase === 'goal') {
      if (this.phaseTime >= MATCH.goalCelebrationSeconds) {
        this.kickoffTeam = this.goalScorer && this.goalScorer.team === 'home' ? 'away' : 'home';
        this.restartCountdown();
      }
      this.input.endFrame();
      return;
    }
    if (this.phase === 'fulltime') {
      this.input.endFrame();
      return;
    }

    // The clock runs only while the ball is in play.
    this.clock -= dt;
    const wholeSecond = Math.ceil(this.clock);
    if (this.clock <= 10 && this.clock > 0 && wholeSecond !== this.lastTickSecond) {
      this.lastTickSecond = wholeSecond;
      this.sounds.tick();
    }
    if (this.clock <= 0) {
      this.clock = 0;
      this.phase = 'fulltime';
      this.phaseLabel = 'FULL TIME';
      this.sounds.whistle(3);
      this.sounds.cheer(3);
      this.cheer = 0.8;
      this.input.endFrame();
      return;
    }

    this.updatePossession(dt);
    this.updatePlayers(dt);
    this.updateBallAndLines(dt);
    this.input.endFrame();
  }

  updatePossession(dt) {
    const ball = this.ball;
    if (!this.ballOwner) {
      updateBall(ball, dt);
      const { player, distance: d } = nearestPlayerToBall(this.players, ball);
      if (player && d < PLAYER.controlRadius) {
        this.ballOwner = player;
        ball.vx = 0;
        ball.vy = 0;
      }
    } else {
      dribbleBall(ball, this.ballOwner);
    }
  }

  updatePlayers(dt) {
    const ball = this.ball;
    for (const player of this.players) {
      const isControlled = player === this.controlled && this.phase === 'play';
      if (isControlled) {
        this.updateControlled(player, dt);
        continue;
      }
      if (player.role === 'GK') {
        const dir = goalkeeperMove(player, ball, player.team === 'home', dt);
        movePlayer(player, dir.x, dir.y, dt, PLAYER.walkSpeed * 0.85);
        continue;
      }
      const teammates = player.team === 'home' ? this.homePlayers() : this.awayPlayers();
      const opponents = player.team === 'home' ? this.awayPlayers() : this.homePlayers();
      if (this.ballOwner === player) {
        const decision = aiWithBall(player, teammates, opponents, ball, player.team === 'home');
        if (decision.action === 'shoot') {
          this.shoot(player);
        } else if (decision.action === 'pass') {
          this.pass(player, null);
        } else {
          const dir = steerToward(player, decision.x, decision.y);
          movePlayer(player, dir.x, dir.y, dt, PLAYER.walkSpeed);
        }
        continue;
      }
      const dir = outfieldAiMove(player, teammates, opponents, ball, this.ballOwner, player.team === 'home');
      const speed = this.ballOwner && this.ballOwner.team !== player.team ? PLAYER.walkSpeed * 1.12 : PLAYER.walkSpeed;
      movePlayer(player, dir.x, dir.y, dt, speed);
    }
    this.tryTackles(dt);
    if (this.ballOwner && this.ballOwner.team !== 'home') this.switchControlToNearest();
  }

  updateControlled(player, dt) {
    const move = this.input.moveVector();
    const sprinting = this.input.sprinting && player.stamina > 1 && (move.x !== 0 || move.y !== 0);
    if (sprinting) {
      player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
    } else {
      player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.sprintRegen * dt);
    }
    const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    movePlayer(player, move.x, move.y, dt, speed);

    const click = this.input.takeClick();
    if (this.ballOwner === player) {
      if (this.input.pressed('KeyX') || this.input.pressed('Space')) {
        if (this.input.pressed('Space')) this.shoot(player);
        else this.pass(player, null);
      } else if (click) {
        const inAttackingBox = this.isInAttackingBox(click.x, click.y, player.team);
        if (inAttackingBox) this.shootAt(player, click.x, click.y);
        else this.pass(player, click);
      }
    } else if (click && this.ballOwner && this.ballOwner.team === 'home') {
      // Click a teammate to pass to them directly.
      const mate = this.homePlayers().find(
        (p) => p !== this.ballOwner && distance(p.x, p.y, click.x, click.y) < 34,
      );
      if (mate) this.pass(this.ballOwner, click);
    }
  }

  isInAttackingBox(x, y, team) {
    const goalX = team === 'home' ? PITCH.right : PITCH.left;
    return team === 'home'
      ? x > goalX - 190 && Math.abs(y - CENTRE.y) < 130
      : x < goalX + 190 && Math.abs(y - CENTRE.y) < 130;
  }

  pass(passer, clickPoint) {
    const teammates = passer.team === 'home' ? this.homePlayers() : this.awayPlayers();
    let target = null;
    if (clickPoint) {
      target = teammates
        .filter((p) => p !== passer)
        .reduce((best, p) => {
          const d = distance(p.x, p.y, clickPoint.x, clickPoint.y);
          return !best || d < best.d ? { player: p, d } : best;
        }, null);
      target = target && target.d < 120 ? target.player : null;
    }
    if (!target) {
      const dirX = passer.team === 'home' ? 1 : -1;
      const dirY = Math.sin(passer.facing);
      target = bestPassTarget(passer, teammates, dirX, dirY);
    }
    if (!target) return;
    const leadX = target.x + (target.x - passer.x) * 0.12;
    const leadY = target.y + (target.y - passer.y) * 0.12;
    kickBall(this.ball, passer, leadX, leadY, PLAYER.passSpeed, 0.08);
    this.ballOwner = null;
    if (passer.team === 'home') this.stats.passesHome++;
    else this.stats.passesAway++;
    this.sounds.kick(0.5);
  }

  shoot(player) {
    const goalX = player.team === 'home' ? PITCH.right : PITCH.left;
    const aimY = CENTRE.y + (Math.random() - 0.5) * PITCH.goalHalfWidth * 1.4;
    this.shootAt(player, goalX, aimY);
  }

  shootAt(player, x, y) {
    kickBall(this.ball, player, x, y, PLAYER.shotSpeed, PLAYER.shotRise);
    this.ballOwner = null;
    if (player.team === 'home') this.stats.shotsHome++;
    else this.stats.shotsAway++;
    this.sounds.kick(1);
  }

  tryTackles(dt) {
    if (!this.ballOwner) return;
    const carrier = this.ballOwner;
    const opponents = carrier.team === 'home' ? this.awayPlayers() : this.homePlayers();
    for (const opp of opponents) {
      if (this.time - opp.tackleAt < PLAYER.tackleCooldownSeconds) continue;
      if (distance(opp.x, opp.y, carrier.x, carrier.y) < PLAYER.tackleRadius) {
        opp.tackleAt = this.time;
        // A tackle knocks the ball loose in front of the carrier.
        const dx = carrier.x - opp.x;
        const dy = carrier.y - opp.y;
        const len = Math.hypot(dx, dy) || 1;
        this.ball.vx = (dx / len) * 260;
        this.ball.vy = (dy / len) * 260;
        this.ball.x = carrier.x + (dx / len) * 30;
        this.ball.y = carrier.y + (dy / len) * 30;
        this.ballOwner = null;
        this.sounds.kick(0.4);
        break;
      }
    }
  }

  updateBallAndLines(dt) {
    const ball = this.ball;
    if (!this.ballOwner) {
      updateBall(ball, dt);
      bounceTouchlines(ball);
    }
    const goalSide = crossedGoalLine(ball);
    if (goalSide) {
      const scoringTeam = goalSide === 'home' ? 'away' : 'home';
      this.score[scoringTeam]++;
      this.goalScorer = this.ballOwner;
      this.phase = 'goal';
      this.phaseTime = 0;
      this.phaseLabel = 'GOAL!';
      this.cheer = 1;
      this.sounds.cheer(2.6);
      this.sounds.whistle(1);
      this.ballOwner = null;
      return;
    }
    const behindSide = crossedBehind(ball);
    if (behindSide) {
      // Out behind the goal: a goal kick for the defending team.
      const defendingTeam = behindSide === 'home' ? 'home' : 'away';
      const keeper = this.players.find((p) => p.team === defendingTeam && p.role === 'GK');
      const goalX = defendingTeam === 'home' ? PITCH.left : PITCH.right;
      const dir = defendingTeam === 'home' ? 1 : -1;
      ball.x = goalX + dir * 60;
      ball.y = CENTRE.y + (Math.random() - 0.5) * 60;
      ball.vx = 0;
      ball.vy = 0;
      ball.lift = 0;
      this.ballOwner = keeper;
      if (defendingTeam === 'home') this.switchControlToNearest();
    }
  }

  render() {
    const ctx = this.ctx;
    drawSky(ctx, this.time);
    drawCrowd(ctx, this.time, this.cheer);
    drawPitch(ctx);
    drawGoals(ctx);
    drawPlayers(ctx, this.players, this.phase === 'play' ? this.controlled : null, this.time);
    drawBall(ctx, this.ball);
    drawScoreboard(ctx, {
      score: this.score,
      clock: this.clock,
      phase: this.phase,
      phaseLabel: this.phaseLabel,
    });
    if (this.phase === 'kickoff') {
      drawBanner(ctx, 'KICK-OFF', `${TEAMS.home.name} vs ${TEAMS.away.name} — first to the final whistle`);
    } else if (this.phase === 'goal') {
      const scorerTeam = this.score.home > this.score.away ? TEAMS.home : TEAMS.away;
      drawBanner(ctx, 'GOAL!', `${scorerTeam.name} score — ${this.score.home} : ${this.score.away}`);
    } else if (this.phase === 'fulltime') {
      drawFullTime(ctx, { score: this.score, stats: this.stats });
      return;
    }
    drawHelpBar(ctx);
  }

  frame(now) {
    const dt = Math.min(0.05, (now - (this.lastNow || now)) / 1000 || 0.016);
    this.lastNow = now;
    this.update(dt);
    this.render();
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    requestAnimationFrame((t) => this.frame(t));
  }
}

const canvas = document.getElementById('pitch');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const game = new DerbySenja(canvas);
// Exposed for debugging and automated play-tests; not used by the game itself.
window.__derby = game;
game.start();
