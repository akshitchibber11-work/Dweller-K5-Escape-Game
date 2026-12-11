import { COLS, ROWS, TILE, BASE_CAMP, profile } from './config.js';

function drawFacetedGem(ctx, cx, cy, size, color) {
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.85, -size * 0.25); ctx.lineTo(size * 0.55, size); ctx.lineTo(-size * 0.55, size); ctx.lineTo(-size * 0.85, -size * 0.25); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath(); ctx.moveTo(0, -size * 0.65); ctx.lineTo(size * 0.4, -size * 0.15); ctx.lineTo(0, size * 0.35); ctx.lineTo(-size * 0.4, -size * 0.15); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawPixelPickaxe(ctx, miner) {
  if (miner.pickSwing <= 0) return;
  ctx.save(); ctx.translate(miner.x, miner.y - 2); ctx.scale(miner.facing || 1, 1);
  ctx.rotate(-1.1 + (1 - miner.pickSwing) * 1.95);
  ctx.fillStyle = '#78350f';
  for (let x = 4; x <= 16; x += 4) ctx.fillRect(x, -2, 4, 4);
  ctx.fillStyle = '#e4e4e7'; ctx.fillRect(16, -10, 4, 20); ctx.fillRect(12, -12, 4, 4); ctx.fillRect(12, 8, 4, 4);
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
  ctx.fillStyle = '#38bdf8';
  for (const nt of nodeTowers) { ctx.beginPath(); ctx.arc(mx + nt.x * sx, my + nt.y * sy, 2.5, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#ef4444';
  for (const dw of dwellers) { ctx.beginPath(); ctx.arc(mx + dw.x * sx, my + dw.y * sy, 3, 0, Math.PI * 2); ctx.fill(); }
  miners.forEach((m) => {
    ctx.fillStyle = m.id === focusMiner.id ? '#fbbf24' : '#c084fc';
    ctx.beginPath(); ctx.arc(mx + m.x * sx, my + m.y * sy, 3, 0, Math.PI * 2); ctx.fill();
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

function renderViewport(ctx, viewX, viewY, viewW, viewH, focusMiner, state, labelText) {
  const { map, mapType, litZones, nodeTowers, gateOpen, minecart, miners, dwellers, flares, particles, bloodDrops, zoom } = state;

  ctx.save();
  ctx.beginPath(); ctx.rect(viewX, viewY, viewW, viewH); ctx.clip();
  ctx.fillStyle = '#030305'; ctx.fillRect(viewX, viewY, viewW, viewH);

  const z = zoom || 1.15;
  ctx.translate(viewX + viewW / 2, viewY + viewH / 2);
  ctx.scale(z, z);
  ctx.translate(-focusMiner.x, -focusMiner.y);

  // Floor Base (Checkered Supermart Tile vs Dark Cavern Stone)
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
        // Safe Metal Air Vent Grate
        ctx.fillStyle = '#09090b'; ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 4, y + 4, TILE - 8, TILE - 8);
        ctx.fillStyle = '#52525b';
        for (let vy = y + 10; vy <= y + TILE - 12; vy += 6) ctx.fillRect(x + 8, vy, TILE - 16, 2);
        continue;
      }

      const h = cell.height;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x + 4, y + 6, TILE, TILE);

      if (cell.kind === 'supply_box') {
        // Cardboard Grocery Supply Box
        ctx.fillStyle = '#78350f'; ctx.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
        ctx.fillStyle = '#b45309'; ctx.fillRect(x + 3, y - h + 3, TILE - 6, TILE - 6);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1; ctx.strokeRect(x + 3, y - h + 3, TILE - 6, TILE - 6);
        // Packing Tape Cross
        ctx.fillStyle = '#fef3c7'; ctx.fillRect(x + TILE / 2 - 2, y - h + 4, 4, TILE - 8);
      } else {
        // Hard Shelving / Bedrock / Stone Wall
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

  for (const nt of nodeTowers) {
    if (nt.powered && minecart) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(nt.x, nt.y); ctx.lineTo(minecart.x, minecart.y); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.fillStyle = '#27272a'; ctx.fillRect(nt.x - 10, nt.y - 18, 20, 26);
    ctx.strokeStyle = nt.powered ? '#38bdf8' : '#facc15'; ctx.strokeRect(nt.x - 10, nt.y - 18, 20, 26);
    ctx.fillStyle = nt.powered ? '#38bdf8' : '#ef4444'; ctx.beginPath(); ctx.arc(nt.x, nt.y - 22, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '8px "JetBrains Mono"'; ctx.textAlign = 'center';
    ctx.fillText(nt.powered ? `NODE ${nt.id}: ON` : `NODE ${nt.id} [E]`, nt.x, nt.y - 32);
  }

  for (const lz of litZones) { ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(lz.x, lz.y - 2, 5, 0, Math.PI * 2); ctx.fill(); }
  for (const fl of flares) { ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(fl.x, fl.y, 6, 0, Math.PI * 2); ctx.fill(); }

  for (const m of miners) {
    if (m.downed) {
      ctx.fillStyle = '#ef4444'; ctx.fillRect(m.x - 12, m.y - 6, 24, 12);
      ctx.fillStyle = '#ffffff'; ctx.font = '8px "JetBrains Mono"'; ctx.textAlign = 'center'; ctx.fillText('HELP [E]', m.x, m.y - 12);
      continue;
    }
    ctx.save();
    if (m.inVent) ctx.globalAlpha = 0.55; // Semi-transparent inside safe air vent
    ctx.fillStyle = '#1c1917'; ctx.fillRect(m.x - 9, m.y - 12, 18, 20);
    ctx.fillStyle = m.suitColor || '#ea580c'; ctx.fillRect(m.x - 7, m.y - 4, 14, 10);
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(m.x - 8, m.y - 14, 16, 10);
    ctx.fillStyle = '#ffffff'; ctx.font = '8px "JetBrains Mono"'; ctx.textAlign = 'center';
    ctx.fillText(m.inVent ? `${m.name} (VENT)` : m.name, m.x, m.y - 19);
    drawPixelPickaxe(ctx, m);
    ctx.restore();
  }

  for (const dw of dwellers) drawDweller(ctx, dw);
  for (const pt of particles) { ctx.fillStyle = pt.color; ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4); }

  const fogCanvas = document.createElement('canvas');
  fogCanvas.width = COLS * TILE; fogCanvas.height = ROWS * TILE;
  const fCtx = fogCanvas.getContext('2d');
  fCtx.fillStyle = 'rgba(2, 2, 4, 0.94)';
  fCtx.fillRect(0, 0, fogCanvas.width, fogCanvas.height);
  fCtx.globalCompositeOperation = 'destination-out';

  const torchBonus = profile.torchLv * 16;
  const lightSources = [
    { x: campX, y: campY, r: 175 },
    ...nodeTowers.map((nt) => ({ x: nt.x, y: nt.y, r: nt.powered ? 115 : 65 })),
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