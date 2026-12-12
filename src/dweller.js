import { COLS, ROWS, TILE, BASE_CAMP } from './config.js';
import { playSound } from './audio.js';

let heartbeatTimer = 0;

const DIFFICULTY_SPEEDS = {
  SLOW: 1.12,
  NORMAL: 1.38,
  HARDCORE: 1.82
};

// Open corridor spawn corners that are guaranteed clear in BOTH Cave & Grocery Store maps
const SAFE_SPAWN_CORNERS = [
  { c: 2, r: 2 },
  { c: COLS - 3, r: 2 },
  { c: 2, r: ROWS - 3 },
  { c: COLS - 3, r: ROWS - 3 }
];

export function spawnDwellers(count, stage, difficulty = 'NORMAL') {
  const baseSpd = DIFFICULTY_SPEEDS[difficulty] || DIFFICULTY_SPEEDS.NORMAL;

  return Array.from({ length: count }, (_, i) => {
    const sp = SAFE_SPAWN_CORNERS[i % SAFE_SPAWN_CORNERS.length];
    return {
      x: sp.c * TILE + TILE / 2,
      y: sp.r * TILE + TILE / 2,
      form: 'AMOEBA',
      morphProgress: 0,
      state: 'STALKING',
      difficulty,
      watchTimer: 0,
      breakTimer: 0,
      repathTimer: 0,
      nextStepTile: null,
      speed: baseSpd + Math.min(0.45, (stage - 1) * 0.06),
      tendrilPhase: i * 1.5
    };
  });
}

// Strict 4-directional BFS shortest-path solver (eliminates diagonal corner snagging on green shelves)
function findNextStepBFS(map, startC, startR, goalC, goalR, canSmashBlocks) {
  if (startC === goalC && startR === goalR) return { c: goalC, r: goalR };

  const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const parent = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  const queue = [{ c: startC, r: startR }];
  visited[startR][startC] = true;

  const dirs = [
    { dc: 1, dr: 0 },
    { dc: -1, dr: 0 },
    { dc: 0, dr: 1 },
    { dc: 0, dr: -1 }
  ];

  let found = false;
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.c === goalC && cur.r === goalR) {
      found = true;
      break;
    }

    for (const d of dirs) {
      const nc = cur.c + d.dc;
      const nr = cur.r + d.dr;
      if (nc <= 0 || nc >= COLS - 1 || nr <= 0 || nr >= ROWS - 1 || visited[nr][nc]) continue;

      const tile = map[nr][nc];
      if (!tile || tile.kind === 'bedrock' || tile.kind === 'vent' || tile.kind === 'hell_valley') continue;

      const isBreakable = tile.kind === 'block' || tile.kind === 'supply_box';
      if (isBreakable && !canSmashBlocks) continue;

      visited[nr][nc] = true;
      parent[nr][nc] = cur;
      queue.push({ c: nc, r: nr });
    }
  }

  if (!found) return null;

  let step = { c: goalC, r: goalR };
  while (parent[step.r][step.c] && !(parent[step.r][step.c].c === startC && parent[step.r][step.c].r === startR)) {
    step = parent[step.r][step.c];
  }
  return step;
}

export function updateDwellers(dwellers, miners, map, litZones, flares, dt, onSmashBlock, onCatchMiner) {
  if (!miners.length) return;
  const campX = BASE_CAMP.c * TILE + TILE / 2;
  const campY = BASE_CAMP.r * TILE + TILE / 2;

  for (const dw of dwellers) {
    dw.tendrilPhase += 0.14;
    dw.repathTimer = Math.max(0, (dw.repathTimer || 0) - dt);

    // Unstick safeguard if ever spawned or pushed onto an impassable tile
    const curC = Math.floor(dw.x / TILE);
    const curR = Math.floor(dw.y / TILE);
    const curTile = map[curR]?.[curC];
    if (!curTile || curTile.kind === 'bedrock' || curTile.kind === 'vent') {
      dw.x = 2 * TILE + TILE / 2;
      dw.y = 2 * TILE + TILE / 2;
      dw.nextStepTile = null;
    }

    const exposedMiners = miners.filter((m) => !m.downed && !m.inVent);
    if (!exposedMiners.length) {
      dw.state = 'STALKING';
      continue;
    }

    const target = exposedMiners.reduce((best, m) =>
      Math.hypot(m.x - dw.x, m.y - dw.y) < Math.hypot(best.x - dw.x, best.y - dw.y) ? m : best
    );

    const dist = Math.hypot(target.x - dw.x, target.y - dw.y);

    // Instant head-on collision kill (triggers immediately if player crashes into Dweller K5)
    if (dist <= 26) {
      dw.state = 'HUNTING';
      onCatchMiner(dw, target);
      return;
    }

    const inSafeLight =
      Math.hypot(target.x - campX, target.y - campY) < 92 ||
      litZones.some((lz) => Math.hypot(target.x - lz.x, target.y - lz.y) < lz.r * 0.85) ||
      flares.some((fl) => Math.hypot(target.x - fl.x, target.y - fl.y) < 130);

    if (dist < 280) {
      heartbeatTimer -= dt;
      if (heartbeatTimer <= 0) {
        heartbeatTimer = Math.max(0.35, dist / 240);
        playSound(56, 'sine', 0.14, 0.1, 30);
      }
    }

    const shouldBeHumanoid = curTile?.kind === 'bridge' || dw.state === 'HUNTING';
    dw.form = shouldBeHumanoid ? 'HUMANOID' : 'AMOEBA';
    dw.morphProgress += ((shouldBeHumanoid ? 1 : 0) - dw.morphProgress) * 0.08;

    if (inSafeLight || dw.state === 'FLEEING') {
      routeWithBFS(dw, map, 2, 2, dw.speed * 1.2, false, onSmashBlock);
      if (dist > 340) { dw.state = 'STALKING'; dw.watchTimer = 0; }
      continue;
    }

    const goalC = Math.floor(target.x / TILE);
    const goalR = Math.floor(target.y / TILE);

    if (target.lantern < 42 || dw.state === 'HUNTING') {
      dw.state = 'HUNTING';
      const huntMult = dw.difficulty === 'HARDCORE' ? 1.22 : 1.12;
      if (dist > 20) {
        routeWithBFS(dw, map, goalC, goalR, dw.speed * huntMult, true, onSmashBlock);
      } else {
        onCatchMiner(dw, target);
        return;
      }
    } else if (dist > 140) {
      routeWithBFS(dw, map, goalC, goalR, dw.speed * 0.85, true, onSmashBlock);
    } else {
      dw.watchTimer += dt;
      if (dw.watchTimer > 2.6) {
        dw.state = 'HUNTING';
        playSound(540, 'sawtooth', 0.4, 0.08, 120);
      }
    }
  }
}

function routeWithBFS(dw, map, goalC, goalR, moveSpeed, canSmash, onSmashBlock) {
  const curC = Math.floor(dw.x / TILE);
  const curR = Math.floor(dw.y / TILE);

  const reachedWaypoint =
    dw.nextStepTile &&
    Math.hypot(dw.x - (dw.nextStepTile.c * TILE + TILE / 2), dw.y - (dw.nextStepTile.r * TILE + TILE / 2)) < 5;

  if (dw.repathTimer <= 0 || !dw.nextStepTile || reachedWaypoint) {
    dw.repathTimer = 0.25;
    dw.nextStepTile =
      findNextStepBFS(map, curC, curR, goalC, goalR, false) ||
      findNextStepBFS(map, curC, curR, goalC, goalR, canSmash);
  }

  if (!dw.nextStepTile) return;

  const wpX = dw.nextStepTile.c * TILE + TILE / 2;
  const wpY = dw.nextStepTile.r * TILE + TILE / 2;
  const dx = wpX - dw.x;
  const dy = wpY - dw.y;
  const d = Math.hypot(dx, dy) || 1;
  const stepDist = Math.min(moveSpeed, d);

  const nx = dw.x + (dx / d) * stepDist;
  const ny = dw.y + (dy / d) * stepDist;
  const targetTile = map[dw.nextStepTile.r]?.[dw.nextStepTile.c];

  if (!targetTile || targetTile.kind === 'vent' || targetTile.kind === 'bedrock') {
    dw.repathTimer = 0;
    return;
  }

  if (targetTile.kind === 'floor' || targetTile.kind === 'bridge') {
    dw.x = nx;
    dw.y = ny;
    dw.breakTimer = 0;
  } else if ((targetTile.kind === 'block' || targetTile.kind === 'supply_box') && canSmash) {
    const swingFrames = dw.difficulty === 'HARDCORE' ? 12 : 17;
    dw.breakTimer += 1;
    if (dw.breakTimer >= swingFrames) {
      dw.breakTimer = 0;
      if (dw.difficulty === 'HARDCORE') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            onSmashBlock(dw.nextStepTile.r + dr, dw.nextStepTile.c + dc, true);
          }
        }
      } else {
        onSmashBlock(dw.nextStepTile.r, dw.nextStepTile.c, false);
      }
    }
  }
}