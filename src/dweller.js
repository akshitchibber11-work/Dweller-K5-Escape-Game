import { COLS, ROWS, TILE, BASE_CAMP } from './config.js';

export function spawnDwellers(count, stage, difficulty = 'NORMAL') {
  const mult = difficulty === 'SLOW' ? 0.68 : difficulty === 'HARDCORE' ? 1.08 : 0.84;
  const list = [];
  for (let i = 0; i < count; i++) {
    const col = COLS - 4 - (i % 4) * 3;
    const row = ROWS - 4 - Math.floor(i / 2) * 3;
    list.push({
      id: `dw_${i + 1}`,
      x: col * TILE + TILE / 2,
      y: row * TILE + TILE / 2,
      state: 'ROAMING',
      speed: (68 + stage * 5) * mult,
      chaseSpeed: (118 + stage * 6) * mult,
      tendrilPhase: Math.random() * Math.PI * 2,
      morphProgress: 0,
      fleeTimer: 0,
      lightStandTimer: 0,
      forgetCooldown: 0,
      trackedId: null,
      breakCd: 0,
      wanderX: (COLS / 2) * TILE,
      wanderY: (ROWS / 2) * TILE
    });
  }
  return list;
}

function isProtectedByTrueLight(miner, campX, campY, litZones, flares) {
  if (!miner) return false;
  if (Math.hypot(miner.x - campX, miner.y - campY) < 96) return true;
  if ((litZones || []).some((lz) => Math.hypot(miner.x - lz.x, miner.y - lz.y) < (lz.r || 95))) return true;
  if ((flares || []).some((fl) => Math.hypot(miner.x - fl.x, miner.y - fl.y) < 135)) return true;
  // Note: Battery nodes (nodeTowers) do NOT protect players
  return false;
}

export function updateDwellers(dwellers, miners, map, litZones, flares, dt, onBreakBlock, onHitMiner) {
  const campX = BASE_CAMP.c * TILE + TILE / 2;
  const campY = BASE_CAMP.r * TILE + TILE / 2;
  const trueLights = [
    { x: campX, y: campY, r: 96 },
    ...(litZones || []),
    ...(flares || []).map((fl) => ({ x: fl.x, y: fl.y, r: 135 }))
  ];

  for (const dw of dwellers) {
    dw.tendrilPhase += dt * 7;
    if (dw.breakCd > 0) dw.breakCd -= dt;
    if (dw.forgetCooldown > 0) dw.forgetCooldown = Math.max(0, dw.forgetCooldown - dt);

    if (dw.state === 'FLEEING') {
      dw.morphProgress = Math.max(0, dw.morphProgress - dt * 2.5);
      dw.fleeTimer = (dw.fleeTimer || 4.0) - dt;
      const p0 = miners[0] || { x: campX, y: campY };
      const away = Math.atan2(dw.y - p0.y, dw.x - p0.x);
      const nx = dw.x + Math.cos(away) * dw.chaseSpeed * 1.15 * dt;
      const ny = dw.y + Math.sin(away) * dw.chaseSpeed * 1.15 * dt;
      const tc = Math.floor(nx / TILE), tr = Math.floor(ny / TILE);
      if (map[tr]?.[tc] && map[tr][tc].kind !== 'bedrock') {
        dw.x = nx;
        dw.y = ny;
      }
      if (dw.fleeTimer <= 0) dw.state = 'ROAMING';
      continue;
    }

    // Dynamically pick the NEAREST valid player (so if a friend stands closer while watching, Dweller trails them)
    let nearestTarget = null;
    let nearestDist = Infinity;
    if (dw.forgetCooldown <= 0) {
      for (const m of miners) {
        if (m.downed || m.inVent) continue;
        const d = Math.hypot(m.x - dw.x, m.y - dw.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestTarget = m;
        }
      }
    }

    // Track whether the currently hunted player stands inside a true light source for > 3.0 seconds
    if (dw.state === 'HUNTING' && nearestTarget) {
      if (dw.trackedId !== nearestTarget.id) {
        dw.trackedId = nearestTarget.id;
        dw.lightStandTimer = 0;
      }
      const inSafeLight = isProtectedByTrueLight(nearestTarget, campX, campY, litZones, flares);
      if (inSafeLight) {
        dw.lightStandTimer += dt;
        if (dw.lightStandTimer >= 3.0) {
          // Forget player tracking after > 3 seconds in light and wander away before hunting again
          dw.state = 'ROAMING';
          dw.trackedId = null;
          dw.lightStandTimer = 0;
          dw.forgetCooldown = 6.0;
          const awayAng = Math.atan2(dw.y - nearestTarget.y, dw.x - nearestTarget.x) + (Math.random() - 0.5) * 0.9;
          dw.wanderX = Math.max(TILE * 2, Math.min((COLS - 3) * TILE, dw.x + Math.cos(awayAng) * 320));
          dw.wanderY = Math.max(TILE * 2, Math.min((ROWS - 3) * TILE, dw.y + Math.sin(awayAng) * 320));
          nearestTarget = null;
        }
      } else {
        dw.lightStandTimer = 0;
      }
    } else {
      dw.lightStandTimer = 0;
    }

    if (dw.forgetCooldown <= 0 && nearestTarget && nearestDist < 310) {
      dw.state = 'HUNTING';
      dw.trackedId = nearestTarget.id;
    } else if (dw.state === 'HUNTING' && (!nearestTarget || nearestDist > 360)) {
      dw.state = 'ROAMING';
      dw.trackedId = null;
    }

    let goalX = dw.wanderX;
    let goalY = dw.wanderY;
    let spd = dw.speed;

    if (dw.state === 'HUNTING' && nearestTarget) {
      dw.morphProgress = Math.min(1, dw.morphProgress + dt * 3);
      goalX = nearestTarget.x;
      goalY = nearestTarget.y;
      spd = dw.chaseSpeed;
    } else {
      dw.morphProgress = Math.max(0, dw.morphProgress - dt * 2);
      if (Math.hypot(dw.wanderX - dw.x, dw.wanderY - dw.y) < 28) {
        dw.wanderX = (3 + Math.floor(Math.random() * (COLS - 6))) * TILE;
        dw.wanderY = (3 + Math.floor(Math.random() * (ROWS - 6))) * TILE;
      }
    }

    const ang = Math.atan2(goalY - dw.y, goalX - dw.x);
    const nx = dw.x + Math.cos(ang) * spd * dt;
    const ny = dw.y + Math.sin(ang) * spd * dt;
    const tc = Math.floor(nx / TILE);
    const tr = Math.floor(ny / TILE);
    const cell = map[tr]?.[tc];

    if (cell) {
      if (cell.kind === 'floor' || cell.kind === 'bridge' || cell.kind === 'vent') {
        dw.x = nx;
        dw.y = ny;
      } else if ((cell.kind === 'block' || cell.kind === 'supply_box') && dw.breakCd <= 0) {
        dw.breakCd = 0.45;
        if (onBreakBlock) onBreakBlock(tr, tc, false);
      } else {
        dw.wanderX = (3 + Math.floor(Math.random() * (COLS - 6))) * TILE;
        dw.wanderY = (3 + Math.floor(Math.random() * (ROWS - 6))) * TILE;
      }
    }

    // Repel Dweller ONLY from true light sources (NOT battery nodes)
    for (const lz of trueLights) {
      const safeR = (lz.r || 95) + 10;
      const distToLight = Math.hypot(dw.x - lz.x, dw.y - lz.y);
      if (distToLight < safeR && distToLight > 0.01) {
        const pushAng = Math.atan2(dw.y - lz.y, dw.x - lz.x);
        dw.x = lz.x + Math.cos(pushAng) * safeR;
        dw.y = lz.y + Math.sin(pushAng) * safeR;
      }
    }

    // Attack nearest player if not standing inside a true light source
    if (nearestTarget && !isProtectedByTrueLight(nearestTarget, campX, campY, litZones, flares)) {
      if (Math.hypot(nearestTarget.x - dw.x, nearestTarget.y - dw.y) < 24) {
        if (onHitMiner) onHitMiner(dw, nearestTarget);
      }
    }
  }
}