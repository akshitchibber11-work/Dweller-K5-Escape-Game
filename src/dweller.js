import { COLS, ROWS, TILE, BASE_CAMP } from './config.js';
import { playSound } from './audio.js';

let heartbeatTimer = 0;

const DIFFICULTY_SPEEDS = {
  SLOW: 1.12,
  NORMAL: 1.38,
  HARDCORE: 1.82
};

export function spawnDwellers(count, stage, difficulty = 'NORMAL') {
  const corners = [{ c: 5, r: 5 }, { c: COLS - 6, r: 5 }, { c: 5, r: ROWS - 6 }, { c: COLS - 6, r: ROWS - 6 }];
  const baseSpd = DIFFICULTY_SPEEDS[difficulty] || DIFFICULTY_SPEEDS.NORMAL;

  return Array.from({ length: count }, (_, i) => {
    const sp = corners[i % corners.length];
    return {
      x: sp.c * TILE, y: sp.r * TILE, form: 'AMOEBA', morphProgress: 0, state: 'STALKING',
      difficulty, watchTimer: 0, breakTimer: 0,
      speed: baseSpd + Math.min(0.45, (stage - 1) * 0.06), tendrilPhase: i * 1.5
    };
  });
}

export function updateDwellers(dwellers, miners, map, litZones, flares, dt, onSmashBlock, onCatchMiner) {
  if (!miners.length) return;
  const campX = BASE_CAMP.c * TILE + TILE / 2, campY = BASE_CAMP.r * TILE + TILE / 2;

  for (const dw of dwellers) {
    dw.tendrilPhase += 0.14;
    // Ignore miners hidden inside vents!
    const exposedMiners = miners.filter((m) => !m.downed && !m.inVent);
    if (!exposedMiners.length) {
      dw.state = 'STALKING';
      continue;
    }

    const target = exposedMiners.reduce((best, m) =>
      Math.hypot(m.x - dw.x, m.y - dw.y) < Math.hypot(best.x - dw.x, best.y - dw.y) ? m : best
    );

    const dist = Math.hypot(target.x - dw.x, target.y - dw.y);
    const inSafeLight =
      Math.hypot(target.x - campX, target.y - campY) < 92 ||
      litZones.some((lz) => Math.hypot(target.x - lz.x, target.y - lz.y) < lz.r * 0.85) ||
      flares.some((fl) => Math.hypot(target.x - fl.x, target.y - fl.y) < 130);

    if (dist < 280) {
      heartbeatTimer -= dt;
      if (heartbeatTimer <= 0) { heartbeatTimer = Math.max(0.35, dist / 240); playSound(56, 'sine', 0.14, 0.1, 30); }
    }

    const kc = Math.floor(dw.x / TILE), kr = Math.floor(dw.y / TILE);
    const shouldBeHumanoid = map[kr]?.[kc]?.kind === 'bridge' || dw.state === 'HUNTING';
    dw.form = shouldBeHumanoid ? 'HUMANOID' : 'AMOEBA';
    dw.morphProgress += ((shouldBeHumanoid ? 1 : 0) - dw.morphProgress) * 0.08;

    if (inSafeLight || dw.state === 'FLEEING') {
      const dx = dw.x - target.x, dy = dw.y - target.y, d = Math.hypot(dx, dy) || 1;
      moveWithRocks(dw, map, dw.x + (dx / d) * dw.speed * 1.25, dw.y + (dy / d) * dw.speed * 1.25, false, onSmashBlock);
      if (dist > 340) { dw.state = 'STALKING'; dw.watchTimer = 0; }
      continue;
    }

    if (target.lantern < 42 || dw.state === 'HUNTING') {
      dw.state = 'HUNTING';
      const dx = target.x - dw.x, dy = target.y - dw.y;
      const huntMult = dw.difficulty === 'HARDCORE' ? 1.22 : 1.12;
      if (dist > 18) {
        moveWithRocks(dw, map, dw.x + (dx / dist) * (dw.speed * huntMult), dw.y + (dy / dist) * (dw.speed * huntMult), true, onSmashBlock);
      } else {
        onCatchMiner(dw, target);
        return;
      }
    } else if (dist > 140) {
      const dx = target.x - dw.x, dy = dw.y - dw.y;
      moveWithRocks(dw, map, dw.x + (dx / dist) * (dw.speed * 0.82), dw.y + (dy / dist) * (dw.speed * 0.82), true, onSmashBlock);
    } else {
      dw.watchTimer += dt;
      if (dw.watchTimer > 2.6) { dw.state = 'HUNTING'; playSound(540, 'sawtooth', 0.4, 0.08, 120); }
    }
  }
}

function moveWithRocks(dw, map, nx, ny, canSmash, onSmashBlock) {
  const tc = Math.floor(nx / TILE), tr = Math.floor(ny / TILE);
  const tile = map[tr]?.[tc];
  if (!tile) return;

  // Dweller K5 can NEVER enter 'vent' tiles or break 'bedrock' shelving!
  if (tile.kind === 'vent' || tile.kind === 'bedrock') return;

  if (tile.kind === 'floor' || tile.kind === 'bridge') {
    dw.x = nx;
    dw.y = ny;
    dw.breakTimer = 0;
  } else if ((tile.kind === 'block' || tile.kind === 'supply_box') && canSmash) {
    const swingFrames = dw.difficulty === 'HARDCORE' ? 12 : 17;
    dw.breakTimer += 1;
    if (dw.breakTimer >= swingFrames) {
      dw.breakTimer = 0;
      if (dw.difficulty === 'HARDCORE') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            onSmashBlock(tr + dr, tc + dc, true);
          }
        }
      } else {
        onSmashBlock(tr, tc, false);
      }
    }
  }
}