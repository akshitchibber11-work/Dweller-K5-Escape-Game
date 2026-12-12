import { COLS, ROWS, TILE, BASE_CAMP } from '../config.js';

export function createRNG(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function generateCaveMap(seed, stageNum, oreQty = 26, oreTypesMode = 'ALL', nodeCount = 2) {
  const rng = createRNG(seed);
  const grid = [];
  const baseBlockHp = 3 + Math.floor((stageNum - 1) / 2);

  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const isBorder = r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1;
      const isObsidian = !isBorder && rng() < Math.min(0.18, (stageNum - 1) * 0.03 + (nodeCount - 2) * 0.02);
      row.push({
        kind: (isBorder || isObsidian) ? 'bedrock' : 'block',
        hp: (isBorder || isObsidian) ? 999 : baseBlockHp,
        maxHp: baseBlockHp,
        gem: null,
        height: (isBorder || isObsidian) ? 24 : 16 + Math.floor(rng() * 5),
        theme: 'CAVE'
      });
    }
    grid.push(row);
  }

  for (let r = BASE_CAMP.r - 3; r <= BASE_CAMP.r + 3; r++) {
    for (let c = BASE_CAMP.c - 3; c <= BASE_CAMP.c + 3; c++) {
      if (grid[r]?.[c]) { grid[r][c].kind = 'floor'; grid[r][c].hp = 0; grid[r][c].height = 0; }
    }
  }

  const tunnelRow = BASE_CAMP.r;
  const portalCol = Math.max(2, BASE_CAMP.c - 6);
  for (let c = portalCol; c <= BASE_CAMP.c; c++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (grid[tunnelRow + dr]?.[c]) { grid[tunnelRow + dr][c].kind = 'floor'; grid[tunnelRow + dr][c].hp = 0; grid[tunnelRow + dr][c].height = 0; }
    }
  }

  // Dynamic destinations scaled across the larger COLS x ROWS arena
  const targets = [
    { c: 5, r: 5 }, { c: COLS - 6, r: 5 },
    { c: 5, r: ROWS - 6 }, { c: COLS - 6, r: ROWS - 6 },
    { c: Math.floor(COLS * 0.25), r: BASE_CAMP.r },
    { c: Math.floor(COLS * 0.75), r: BASE_CAMP.r },
    { c: BASE_CAMP.c, r: 5 },
    { c: BASE_CAMP.c, r: ROWS - 6 }
  ];
  const openSpots = [];
  const walkSteps = Math.floor((COLS + ROWS) * 0.85);

  for (const t of targets) {
    let wc = BASE_CAMP.c, wr = BASE_CAMP.r;
    for (let step = 0; step < walkSteps; step++) {
      const brush = rng() < 0.35 ? 2 : 1;
      for (let dr = -brush; dr <= brush; dr++) {
        for (let dc = -brush; dc <= brush; dc++) {
          const nr = wr + dr, nc = wc + dc;
          if (nr > 1 && nr < ROWS - 2 && nc > 1 && nc < COLS - 2) {
            grid[nr][nc].kind = 'floor'; grid[nr][nc].hp = 0; grid[nr][nc].height = 0;
          }
        }
      }
      if (rng() < 0.62) wc += Math.sign(t.c - wc); else wr += Math.sign(t.r - wr);
    }
    if (Math.hypot(t.c - BASE_CAMP.c, t.r - BASE_CAMP.r) > 6) {
      openSpots.push({ x: t.c * TILE + TILE / 2, y: t.r * TILE + TILE / 2 });
    }
  }

  for (let i = openSpots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [openSpots[i], openSpots[j]] = [openSpots[j], openSpots[i]];
  }

  const nodeTowers = openSpots.slice(0, Math.min(openSpots.length, nodeCount)).map((sp, idx) => ({
    id: idx + 1, x: sp.x, y: sp.y, powered: false, recipe: null
  }));
  const litZones = openSpots.slice(0, Math.min(5, openSpots.length)).map((sp) => ({ x: sp.x, y: sp.y, r: 85 }));

  const blockList = [];
  for (let r = 2; r < ROWS - 2; r++) {
    for (let c = 2; c < COLS - 2; c++) {
      if (grid[r][c].kind === 'block') blockList.push(grid[r][c]);
    }
  }
  for (let i = blockList.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [blockList[i], blockList[j]] = [blockList[j], blockList[i]];
  }

  const orePool = oreTypesMode === 'NO_BLUE' ? ['yellow', 'red', 'green'] : ['yellow', 'red', 'green', 'blue'];
  const scaledOreCount = Math.max(oreQty, nodeCount * 6);
  const count = Math.min(scaledOreCount, blockList.length);
  for (let i = 0; i < count; i++) blockList[i].gem = orePool[i % orePool.length];
  for (let i = count; i < Math.min(count + 14, blockList.length); i++) blockList[i].gem = 'fuel';

  return {
    mapType: 'CAVE',
    grid,
    litZones,
    nodeTowers,
    caveEntrance: { x: portalCol * TILE + TILE / 2, y: tunnelRow * TILE + TILE / 2 }
  };
}