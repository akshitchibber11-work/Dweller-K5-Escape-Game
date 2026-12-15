import { COLS, ROWS, TILE, BASE_CAMP, profile } from './config.js';

function drawFacetedGem(ctx, cx, cy, size, color) {
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.85, -size * 0.25); ctx.lineTo(size * 0.55, size); ctx.lineTo(-size * 0.55, size); ctx.lineTo(-size * 0.85, -size * 0.25); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath(); ctx.moveTo(0, -size * 0.65); ctx.lineTo(size * 0.4, -size * 0.15); ctx.lineTo(0, size * 0.35); ctx.lineTo(-size * 0.4, -size * 0.15); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawPixelPickaxe(ctx, miner) {
  if ((miner.pickSwing || 0) <= 0) return;
  ctx.save();
  ctx.translate(miner.x + (miner.facing || 1) * 4, miner.y - 2);
  ctx.scale((miner.facing || 1) * 0.68, 0.68);
  ctx.rotate(-1.15 + (1 - miner.pickSwing) * 2.1);
  ctx.fillStyle = '#78350f';
  for (let x = 3; x <= 12; x += 3) ctx.fillRect(x, -1.5, 3, 3);
  ctx.fillStyle = '#e4e4e7';
  ctx.fillRect(12, -7, 3, 14);
  ctx.fillRect(9, -8.5, 3, 3);
  ctx.fillRect(9, 5.5, 3, 3);
  ctx.restore();
}

function drawVArrow(ctx, fromX, fromY, toX, toY, color, distRadius = 42) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const ax = fromX + Math.cos(angle) * distRadius;
  const ay = fromY + Math.sin(angle) * distRadius;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(angle);
  ctx.strokeStyle = color; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-8, -7); ctx.lineTo(4, 0); ctx.lineTo(-8, 7); ctx.stroke();
  ctx.restore();
}

function drawMinimap(ctx, viewX, viewY, viewW, focusMiner, miners, dwellers, nodeTowers) {
  const mmW = 116, mmH = 84;
  const mx = viewX + viewW - mmW - 12, my = viewY + 12;

  ctx.save();
  ctx.fillStyle = 'rgba(24, 24, 27, 0.82)'; ctx.strokeStyle = '#52525b'; ctx.lineWidth = 1.5;
  ctx.fillRect(mx, my, mmW, mmH); ctx.strokeRect(mx, my, mmW, mmH);

  const sx = mmW / (COLS * TILE), sy = mmH / (ROWS * TILE);
  const blinkOn = Math.sin(Date.now() * 0.009) > 0;

  // Battery Nodes on side minimap: blinking red when unpowered, solid green when fixed!
  for (const nt of nodeTowers) {
    if (nt.powered) {
      ctx.fillStyle = '#4ade80';
    } else {
      ctx.fillStyle = blinkOn ? '#ef4444' : 'rgba(239, 68, 68, 0.28)';
    }
    ctx.beginPath();
    ctx.arc(mx + nt.x * sx, my + nt.y * sy, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ef4444';
  for (const dw of dwellers) { ctx.beginPath(); ctx.arc(mx + dw.x * sx, my + dw.y * sy, 3, 0, Math.PI * 2); ctx.fill(); }

  miners.forEach((m) => {
    if (m.downed) {
      const px = mx + m.x * sx, py = my + m.y * sy;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - 3.5, py - 1, 7, 2);
      ctx.fillRect(px - 1, py - 3.5, 2, 7);
    } else {
      ctx.fillStyle = m.id === focusMiner.id ? '#fbbf24' : '#c084fc';
      ctx.beginPath(); ctx.arc(mx + m.x * sx, my + m.y * sy, 3, 0, Math.PI * 2); ctx.fill();
    }
  });
  ctx.restore();
}

function drawDweller(ctx, dw) {
  ctx.save(); ctx.translate(dw.x, dw.y);
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 36);
  aura.addColorStop(0, 'rgba(153, 27, 27, 0.75)'); aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fill();

  if (dw.morphProgress < 0.5) {
    ctx.fillStyle = '#09090b'; ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2, r = 15 + Math.sin(dw.tendrilPhase + i * 1.9) * 6;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#ef4444'; ctx.stroke();
  } else {
    const stride = Math.sin(dw.tendrilPhase * 1.6) * 5;
    ctx.fillStyle = '#070709';
    ctx.fillRect(-7, -2, 4, 18 + stride); ctx.fillRect(3, -2, 4, 18 - stride); ctx.fillRect(-9, -26, 18, 24);
  }
  ctx.fillStyle = '#ef4444'; ctx.fillRect(-6, -16, 4, 3); ctx.fillRect(2, -16, 4, 3);
  ctx.restore();
}

function drawMinerCharacter(ctx, m) {
  if (m.downed) {
    ctx.fillStyle = m.suitColor || '#ea580c'; ctx.fillRect(m.x - 13, m.y - 4, 18, 9);
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(m.x + 5, m.y - 5, 8, 9);
    const cx = m.x, cy = m.y - 20, r = 9;
    ctx.save();
    ctx.fillStyle = '#fca5a5'; ctx.font = 'bold 9px "JetBrains Mono"'; ctx.textAlign = 'center';
    ctx.fillText(`${Math.max(0, m.bleedTimer || 0).toFixed(1)}s`, cx, cy - 13);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    const prog = Math.min(1, (m.reviveProgress || 0) / 3.0);
    if (prog > 0) {
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = prog > 0 ? '#4ade80' : '#ffffff';
    ctx.fillRect(cx - 4.5, cy - 1.2, 9, 2.4);
    ctx.fillRect(cx - 1.2, cy - 4.5, 2.4, 9);
    ctx.restore();
    return;
  }

  // Track movement direction so eyes cling to the running side of the face
  const dx = m.x - (m._prevX ?? m.x);
  const dy = m.y - (m._prevY ?? m.y);
  const isMoving = Math.hypot(dx, dy) > 0.15;
  if (Math.abs(dx) > 0.15) m._lookDirX = dx > 0 ? 1 : -1;
  else if (m._lookDirX === undefined) m._lookDirX = m.facing >= 0 ? 1 : -1;
  if (Math.abs(dy) > 0.15) m._lookDirY = dy > 0 ? 1 : -1;
  else if (!isMoving) m._lookDirY = 0;
  m._prevX = m.x;
  m._prevY = m.y;

  const dirX = m._lookDirX;
  const dirY = m._lookDirY || 0;
  const bob = isMoving ? Math.abs(Math.sin(Date.now() * 0.02)) * 1.5 : 0;
  const legStride = isMoving ? Math.sin(Date.now() * 0.024) * 3.5 : 0;

  ctx.save();
  if (m.inVent) ctx.globalAlpha = 0.55;

  // Animated dark boots/legs
  ctx.fillStyle = '#18181b';
  ctx.fillRect(m.x - 6, m.y + 5 + legStride, 5, 5);
  ctx.fillRect(m.x + 1, m.y + 5 - legStride, 5, 5);

  // Backpack oxygen/battery pack on opposite side of facing direction
  ctx.fillStyle = '#334155';
  ctx.fillRect(dirX > 0 ? m.x - 11 : m.x + 7, m.y - 6 - bob, 4, 10);

  // Colored Hazmat Torso + utility belt
  ctx.fillStyle = m.suitColor || '#ea580c';
  ctx.fillRect(m.x - 8, m.y - 7 - bob, 16, 12);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(m.x - 8, m.y + 1 - bob, 16, 2);

  // Head / Face Base (warm skin/visor framing) + Hard-Hat Helmet
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(m.x - 7, m.y - 16 - bob, 14, 9);

  // Rounded Mining Helmet Top + Rim + Glowing Headlamp
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(m.x - 8, m.y - 20 - bob, 16, 5);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(m.x - 9, m.y - 16 - bob, 18, 2);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(dirX > 0 ? m.x + 5 : m.x - 8, m.y - 19 - bob, 3, 3);

  // Two Black Dotted Eyes clinging to the running side of the face!
  const eyeBaseX = dirX > 0 ? m.x + 1 : m.x - 6;
  const eyeY = m.y - 12 - bob + (dirY * 1.2);
  ctx.fillStyle = '#09090b';
  ctx.fillRect(eyeBaseX, eyeY, 2, 2.5);
  ctx.fillRect(eyeBaseX + 3.5, eyeY, 2, 2.5);

  // Name Label
  ctx.fillStyle = '#ffffff';
  ctx.font = '8px "JetBrains Mono"';
  ctx.textAlign = 'center';
  ctx.fillText(m.inVent ? `${m.name} (VENT)` : m.name, m.x, m.y - 24 - bob);

  drawPixelPickaxe(ctx, m);
  ctx.restore();
}

function renderViewport(ctx, viewX, viewY, viewW, viewH, focusMiner, state, labelText) {
  const { map, mapType, litZones, nodeTowers, gateOpen, minecart, miners, dwellers, flares, particles, bloodDrops, zoom } = state;

  ctx.save();
  ctx.beginPath(); ctx.rect(viewX, viewY, viewW, viewH); ctx.clip();
  ctx.fillStyle = '#030305'; ctx.fillRect(viewX, viewY, viewW, viewH);

  const z = zoom || 1.15;
  ctx.translate(viewX + viewW / 2, viewY + viewH / 2);
  ctx.scale(z, z);
  ctx.translate(-focusMiner.x, -focusMiner.y);

  ctx.fillStyle = mapType === 'GROCERY' ? '#18181c' : '#141318';
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);

  if (mapType === 'GROCERY') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    for (let r = 1; r < ROWS - 1; r++) {
      for (let c = 1; c < COLS - 1; c++) {
        if ((r + c) % 2 === 0) ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
      }
    }
  }

  for (const bd of bloodDrops) {
    ctx.fillStyle = `rgba(220, 38, 38, ${Math.max(0, bd.life / bd.maxLife) * 0.85})`;
    ctx.beginPath(); ctx.arc(bd.x, bd.y, bd.r, 0, Math.PI * 2); ctx.fill();
  }

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = map[r][c], x = c * TILE, y = r * TILE;
      if (cell.kind === 'floor') continue;

      if (cell.kind === 'vent') {
        ctx.fillStyle = '#09090b'; ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
        ctx.fillStyle = '#52525b';
        for (let vy = y + 10; vy <= y + TILE - 12; vy += 6) ctx.fillRect(x + 8, vy, TILE - 16, 2);
        continue;
      }

      const h = cell.height;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x + 4, y + 6, TILE, TILE);

      if (cell.kind === 'supply_box') {
        ctx.fillStyle = '#78350f'; ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
        ctx.fillStyle = '#b45309'; ctx.fillRect(x + 3, y - h + 3, TILE - 6, TILE - 6);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1; ctx.strokeRect(x + 3, y - h + 3, TILE - 6, TILE - 6);
        ctx.fillStyle = '#fef3c7'; ctx.fillRect(x + TILE / 2 - 2, y - h + 4, 4, TILE - 8);
      } else {
        const isGroceryShelf = mapType === 'GROCERY' && cell.kind === 'bedrock';
        ctx.fillStyle = isGroceryShelf ? '#064e3b' : (cell.kind === 'bedrock' ? '#18181b' : '#78716c');
        ctx.fillRect(x, y, TILE, TILE);

        const topGrad = ctx.createLinearGradient(x, y - h, x + TILE, y - h + TILE);
        if (isGroceryShelf) {
          topGrad.addColorStop(0, '#10b981'); topGrad.addColorStop(1, '#065f46');
        } else {
          topGrad.addColorStop(0, cell.kind === 'bedrock' ? '#3f3f46' : '#e7e5e4');
          topGrad.addColorStop(1, cell.kind === 'bedrock' ? '#18181b' : '#a8a29e');
        }
        ctx.fillStyle = topGrad; ctx.fillRect(x, y - h, TILE, TILE);
        ctx.strokeStyle = 'rgba(9, 9, 11, 0.45)'; ctx.strokeRect(x, y - h, TILE, TILE);
      }

      if ((cell.kind === 'block' || cell.kind === 'supply_box') && cell.hp < cell.maxHp) {
        ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 8, y - h + 6); ctx.lineTo(x + 22, y - h + 22); ctx.lineTo(x + 34, y - h + 36); ctx.stroke();
      }
      if (cell.gem) {
        const gCol = cell.gem === 'yellow' ? '#facc15' : cell.gem === 'blue' ? '#38bdf8' : cell.gem === 'red' ? '#f43f5e' : cell.gem === 'green' ? '#4ade80' : '#f59e0b';
        drawFacetedGem(ctx, x + 15, y - h + 15, 6, gCol);
        drawFacetedGem(ctx, x + 30, y - h + 27, 4.5, gCol);
      }
    }
  }

  const campX = BASE_CAMP.c * TILE + TILE / 2, campY = BASE_CAMP.r * TILE + TILE / 2;
  if (minecart) {
    ctx.fillStyle = '#3f3f46'; ctx.fillRect(minecart.x - 20, minecart.y - 4, 40, 16);
    ctx.strokeStyle = gateOpen ? '#4ade80' : '#ef4444'; ctx.lineWidth = 2; ctx.strokeRect(minecart.x - 20, minecart.y - 4, 40, 16);
    ctx.fillStyle = gateOpen ? '#4ade80' : '#fbbf24'; ctx.font = '8px "JetBrains Mono"'; ctx.textAlign = 'center';
    ctx.fillText(gateOpen ? 'BOARD CART [E]' : 'GATE LOCKED', minecart.x, minecart.y - 12);
  }

  ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(campX, campY, 8, 0, Math.PI * 2); ctx.fill();

  const blinkPulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.009);
  for (const nt of nodeTowers) {
    if (nt.powered && minecart) {
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(nt.x, nt.y); ctx.lineTo(minecart.x, minecart.y); ctx.stroke(); ctx.setLineDash([]);
    }

    // Small-radius faint light around battery node: blinking red when unpowered, faint working green when powered
    const nodeGlowR = 34;
    const nGrad = ctx.createRadialGradient(nt.x, nt.y - 10, 2, nt.x, nt.y - 10, nodeGlowR);
    if (nt.powered) {
      nGrad.addColorStop(0, 'rgba(74, 222, 128, 0.34)');
      nGrad.addColorStop(1, 'rgba(74, 222, 128, 0)');
    } else {
      nGrad.addColorStop(0, `rgba(239, 68, 68, ${(0.12 + blinkPulse * 0.26).toFixed(2)})`);
      nGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    }
    ctx.fillStyle = nGrad;
    ctx.beginPath();
    ctx.arc(nt.x, nt.y - 10, nodeGlowR, 0, Math.PI * 2);
    ctx.fill();

    // Node Tower Housing & Beacon Indicator
    ctx.fillStyle = '#27272a'; ctx.fillRect(nt.x - 10, nt.y - 18, 20, 26);
    ctx.strokeStyle = nt.powered ? '#4ade80' : (blinkPulse > 0.45 ? '#ef4444' : '#7f1d1d');
    ctx.lineWidth = 1.5;
    ctx.strokeRect(nt.x - 10, nt.y - 18, 20, 26);

    ctx.fillStyle = nt.powered ? '#4ade80' : `rgba(239, 68, 68, ${(0.25 + blinkPulse * 0.75).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(nt.x, nt.y - 22, 5.5, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = nt.powered ? '#86efac' : '#fca5a5';
    ctx.font = '8px "JetBrains Mono"'; ctx.textAlign = 'center';
    ctx.fillText(nt.powered ? `NODE ${nt.id}: ON` : `NODE ${nt.id} [E]`, nt.x, nt.y - 32);
  }

  for (const lz of litZones) { ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(lz.x, lz.y - 2, 5, 0, Math.PI * 2); ctx.fill(); }
  for (const fl of flares) { ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(fl.x, fl.y, 6, 0, Math.PI * 2); ctx.fill(); }

  for (const m of miners) drawMinerCharacter(ctx, m);

  for (const dw of dwellers) drawDweller(ctx, dw);
  for (const pt of particles) { ctx.fillStyle = pt.color; if (pt.shape === 'plus') { ctx.fillRect(pt.x - 4, pt.y - 1.2, 8, 2.4); ctx.fillRect(pt.x - 1.2, pt.y - 4, 2.4, 8); } else { ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4); } }

  const fogCanvas = document.createElement('canvas');
  fogCanvas.width = COLS * TILE; fogCanvas.height = ROWS * TILE;
  const fCtx = fogCanvas.getContext('2d');
  fCtx.fillStyle = 'rgba(2, 2, 4, 0.94)';
  fCtx.fillRect(0, 0, fogCanvas.width, fogCanvas.height);
  fCtx.globalCompositeOperation = 'destination-out';

  const torchBonus = profile.torchLv * 16;
  const lightSources = [
    { x: campX, y: campY, r: 175 },
    // Small faint radius around battery nodes (36px)
    ...nodeTowers.map((nt) => ({ x: nt.x, y: nt.y, r: nt.powered ? 42 : 34 })),
    ...litZones.map((lz) => ({ x: lz.x, y: lz.y, r: lz.r })),
    ...flares.map((fl) => ({ x: fl.x, y: fl.y, r: 170 })),
    ...miners.map((m) => ({ x: m.x, y: m.y, r: 58 + m.lantern * 1.45 + torchBonus }))
  ];

  for (const ls of lightSources) {
    const grad = fCtx.createRadialGradient(ls.x, ls.y, ls.r * 0.14, ls.x, ls.y, ls.r);
    grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(0.65, 'rgba(0,0,0,0.72)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    fCtx.fillStyle = grad; fCtx.beginPath(); fCtx.arc(ls.x, ls.y, ls.r, 0, Math.PI * 2); fCtx.fill();
  }
  ctx.drawImage(fogCanvas, 0, 0);

  for (const dw of dwellers) {
    if (Math.hypot(dw.x - focusMiner.x, dw.y - focusMiner.y) < 240) {
      drawVArrow(ctx, focusMiner.x, focusMiner.y, dw.x, dw.y, '#ef4444', 44);
    }
  }
  const partner = miners.find((m) => m.id !== focusMiner.id);
  if (partner && Math.hypot(partner.x - focusMiner.x, partner.y - focusMiner.y) > 90) {
    drawVArrow(ctx, focusMiner.x, focusMiner.y, partner.x, partner.y, '#c084fc', 38);
  }

  ctx.restore();

  if (labelText) {
    ctx.fillStyle = 'rgba(14, 14, 18, 0.82)'; ctx.fillRect(viewX + 10, viewY + 10, 140, 22);
    ctx.fillStyle = '#fbbf24'; ctx.font = '800 10px "JetBrains Mono"'; ctx.textAlign = 'left';
    ctx.fillText(labelText, viewX + 18, viewY + 24);
  }
  drawMinimap(ctx, viewX, viewY, viewW, focusMiner, miners, dwellers, nodeTowers);
}

export function renderCavern(ctx, canvas, state) {
  ctx.save();
  if (state.screenShake > 0) ctx.translate((Math.random() - 0.5) * state.screenShake, (Math.random() - 0.5) * state.screenShake);
  if (!state.miners.length || !state.map.length) { ctx.restore(); return; }

  if (state.mode === 'SAME_PC_COOP' && state.miners.length >= 2) {
    const halfW = canvas.width / 2;
    renderViewport(ctx, 0, 0, halfW - 2, canvas.height, state.miners[0], state, `P1: ${state.miners[0].name}`);
    renderViewport(ctx, halfW + 2, 0, halfW - 2, canvas.height, state.miners[1], state, `P2: ${state.miners[1].name}`);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(halfW - 2, 0, 4, canvas.height);
  } else {
    const focus = state.isHost ? state.miners[0] : (state.miners[1] || state.miners[0]);
    renderViewport(ctx, 0, 0, canvas.width, canvas.height, focus, state, focus.name);
  }
  ctx.restore();
}