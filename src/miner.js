import { TILE, WALK_SPEED, SPRINT_SPEED, BASE_CAMP, profile, saveProfile } from './config.js';
import { playSound } from './audio.js';

export function createMiner(id, name, suitColor, startX, startY) {
  return {
    id, name, suitColor: suitColor || '#ea580c',
    x: startX, y: startY, facing: 1, hopY: 0,
    lantern: 100, minePulse: 0, pickSwing: 0, mineCd: 0,
    inVent: false,
    downed: false, dead: false, bleedTimer: 14.0, reviveProgress: 0, isBeingRevived: false, bleedTrailTimer: 0, dropStepAccum: 0
  };
}

export function stepMiner(m, keys, controls, ctxState, dt) {
  if (!m) return;
  const { map, litZones, flares, bloodDrops, onMineBlock, onSlipValley, onBleedOut } = ctxState;

  if (m.bleedTrailTimer > 0) m.bleedTrailTimer = Math.max(0, m.bleedTrailTimer - dt);

  if (m.dead) {
    let gx = 0, gy = 0;
    if (keys[controls.left]) gx -= 1;
    if (keys[controls.right]) gx += 1;
    if (keys[controls.up]) gy -= 1;
    if (keys[controls.down]) gy += 1;
    if (gx !== 0 || gy !== 0) {
      if (gx !== 0) m.facing = gx > 0 ? 1 : -1;
      const glen = Math.hypot(gx, gy);
      const gSpd = SPRINT_SPEED * 1.15;
      m.x = Math.max(TILE, Math.min((map[0]?.length - 2 || 30) * TILE, m.x + (gx / glen) * gSpd));
      m.y = Math.max(TILE, Math.min((map.length - 2 || 20) * TILE, m.y + (gy / glen) * gSpd));
    }
    m.inVent = false;
    return;
  }

  if (m.downed) {
    m.bleedTimer = Math.max(0, m.bleedTimer - dt);
    if (m.bleedTimer <= 0 && onBleedOut) onBleedOut(m);
    return;
  }

  let ax = 0, ay = 0;
  if (keys[controls.left]) ax -= 1;
  if (keys[controls.right]) ax += 1;
  if (keys[controls.up]) ay -= 1;
  if (keys[controls.down]) ay += 1;

  if (ax !== 0 || ay !== 0) {
    if (ax !== 0) m.facing = ax > 0 ? 1 : -1;
    const len = Math.hypot(ax, ay);
    const speed = (keys['ShiftLeft'] || keys['ShiftRight']) ? SPRINT_SPEED : WALK_SPEED;
    const nx = m.x + (ax / len) * speed;
    const ny = m.y + (ay / len) * speed;

    const tc = Math.floor(nx / TILE);
    const tr = Math.floor(ny / TILE);
    const targetTile = map[tr]?.[tc];

    if (targetTile && (targetTile.kind === 'floor' || targetTile.kind === 'bridge' || targetTile.kind === 'vent')) {
      const movedDist = Math.hypot(nx - m.x, ny - m.y);
      m.x = nx; m.y = ny;
      m.inVent = targetTile.kind === 'vent';

      if (m.bleedTrailTimer > 0) {
        m.dropStepAccum += movedDist;
        if (m.dropStepAccum >= 16) {
          m.dropStepAccum = 0;
          bloodDrops.push({ x: m.x + (Math.random() - 0.5) * 14, y: m.y + (Math.random() - 0.5) * 14, r: 2.5 + Math.random() * 2.5, life: 4.5, maxLife: 4.5 });
        }
      }
    } else if (targetTile && targetTile.kind === 'hell_valley') {
      playSound(90, 'sawtooth', 0.4, 0.12, 30);
      m.x = BASE_CAMP.c * TILE + TILE / 2; m.y = BASE_CAMP.r * TILE + TILE / 2;
      if (onSlipValley) onSlipValley();
    } else if (targetTile && (targetTile.kind === 'block' || targetTile.kind === 'supply_box')) {
      if (m.mineCd <= 0) {
        m.mineCd = 16; m.minePulse = 1.0; m.pickSwing = 1.0;
        onMineBlock(tr, tc);
      }
    }
  }

  if (m.mineCd > 0) m.mineCd--;
  if (m.minePulse > 0) m.minePulse = Math.max(0, m.minePulse - 0.08);
  if (m.pickSwing > 0) m.pickSwing = Math.max(0, m.pickSwing - 0.09);

  const campX = BASE_CAMP.c * TILE + TILE / 2, campY = BASE_CAMP.r * TILE + TILE / 2;
  const nearCamp = Math.hypot(m.x - campX, m.y - campY) < 95;
  const nearLitZone = litZones.some((lz) => Math.hypot(m.x - lz.x, m.y - lz.y) < lz.r);
  const nearFlare = flares.some((fl) => Math.hypot(m.x - fl.x, m.y - fl.y) < 135);

  const drainPerSec = Math.max(3.5, 7.2 - profile.torchLv * 0.9);
  m.lantern = (nearCamp || nearLitZone || nearFlare)
    ? Math.min(100, m.lantern + 28 * dt)
    : Math.max(6, m.lantern - drainPerSec * dt);
}

export function tryCoopMedikitRevive(miners, spawnParticles) {
  if (miners.length < 2 || profile.medikits <= 0) return;
  for (let i = 0; i < miners.length; i++) {
    const rescuer = miners[i], patient = miners[1 - i];
    if (!rescuer.downed && patient.downed && Math.hypot(rescuer.x - patient.x, rescuer.y - patient.y) < 58) {
      profile.medikits -= 1; saveProfile();
      patient.downed = false; patient.bleedTimer = 20.0; patient.lantern = 100;
      playSound(520, 'triangle', 0.3, 0.09, 1040);
      spawnParticles(patient.x, patient.y, '#4ade80', 24);
      break;
    }
  }
}
export function updateCoopReviveChannel(miners, reviverId, keys, dt, spawnParticles) {
  for (const t of miners) {
    if (!t.downed || t.dead) { t.reviveProgress = 0; t.isBeingRevived = false; continue; }
    const rescuer = miners.find((r) => !r.downed && !r.dead && r.id === reviverId && Math.hypot(r.x - t.x, r.y - t.y) < 58);
    if (rescuer && profile.medikits > 0 && (keys['KeyE'] || t.reviveProgress > 0)) {
      t.isBeingRevived = true;
      t.reviveProgress = (t.reviveProgress || 0) + dt;
      if (spawnParticles && Math.random() < 0.45) {
        spawnParticles(t.x + (Math.random() - 0.5) * 24, t.y - 6, '#4ade80', 1, 'plus');
      }
      if (t.reviveProgress >= 3.0) {
        profile.medikits -= 1; saveProfile();
        t.downed = false; t.dead = false; t.bleedTimer = 14.0; t.reviveProgress = 0; t.isBeingRevived = false; t.lantern = 100;
        playSound(760, 'triangle', 0.3, 0.1, 1280);
        if (spawnParticles) spawnParticles(t.x, t.y, '#4ade80', 12, 'plus');
      }
    } else {
      t.isBeingRevived = false;
      t.reviveProgress = Math.max(0, (t.reviveProgress || 0) - dt * 1.5);
    }
  }
}
