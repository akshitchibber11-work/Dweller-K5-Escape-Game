import { COLS, ROWS, TILE, BASE_CAMP } from '../config.js';
import { createRNG } from './caveMap.js';

export function generateGroceryMap(seed, stageNum, oreQty = 26, oreTypesMode = 'ALL', nodeCount = 2) {
  const rng = createRNG(seed);
  const grid = [];

  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      const isBorder = r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1;
      row.push({
        kind: isBorder ? 'bedrock' : 'floor',
        hp: isBorder ? 999 : 0,
        maxHp: 0,
        gem: null,
        height: isBorder ? 24 : 0,
        theme: 'GROCERY'
      });
    }
    grid.push(row);
  }

  // Dynamic Shelving Aisles scaling across any ROWS x COLS size
  for (let r = 4; r < ROWS - 4; r += 5) {
    if (Math.abs(r - BASE_CAMP.r) <= 3) continue;
    for (let sr = r; sr <= r + 1 && sr < ROWS - 3; sr++) {
      for (let c = 3; c < COLS - 3; c++) {
        if (c % 7 === 0 || c % 7 === 1 || Math.abs(c - BASE_CAMP.c) <= 3) continue;
        grid[sr][c].kind = 'bedrock';
        grid[sr][c].hp = 999;
        grid[sr][c].height = 22;
      }
    }
  }

  // Safe Air Vents distributed along aisles
  for (let r = 7; r < ROWS - 4; r += 7) {
    for (let c = 7; c < COLS - 4; c += 8) {
      if (grid[r]?.[c] && grid[r][c].kind === 'floor' && Math.hypot(c - BASE_CAMP.c, r - BASE_CAMP.r) > 4) {
        grid[r][c].kind = 'vent';
      }
    }
  }

  // Breakable Cardboard Supply Boxes along shelving aisles
  const supplyBoxes = [];
  for (let r = 2; r < ROWS - 2; r++) {
    for (let c = 2; c < COLS - 2; c++) {
      if (grid[r][c].kind !== 'floor' || Math.hypot(c - BASE_CAMP.c, r - BASE_CAMP.r) < 4) continue;
      const nearShelf = grid[r - 1]?.[c]?.kind === 'bedrock' || grid[r + 1]?.[c]?.kind === 'bedrock';
      if (nearShelf && rng() < 0.34) {
        grid[r][c].kind = 'supply_box';
        grid[r][c].hp = 2;
        grid[r][c].maxHp = 2;
        grid[r][c].height = 14;
        supplyBoxes.push(grid[r][c]);
      }
    }
  }

  for (let i = supplyBoxes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [supplyBoxes[i], supplyBoxes[j]] = [supplyBoxes[j], supplyBoxes[i]];
  }
  const orePool = oreTypesMode === 'NO_BLUE' ? ['yellow', 'red', 'green'] : ['yellow', 'red', 'green', 'blue'];
  const scaledOreCount = Math.max(oreQty, nodeCount * 6);
  const count = Math.min(scaledOreCount, supplyBoxes.length);
  for (let i = 0; i < count; i++) supplyBoxes[i].gem = orePool[i % orePool.length];
  for (let i = count; i < Math.min(count + 14, supplyBoxes.length); i++) supplyBoxes[i].gem = 'fuel';

  const nodeSpots = [
    { c: 4, r: 2 }, { c: COLS - 5, r: 2 },
    { c: 4, r: ROWS - 3 }, { c: COLS - 5, r: ROWS - 3 },
    { c: 4, r: BASE_CAMP.r }, { c: COLS - 5, r: BASE_CAMP.r },
    { c: BASE_CAMP.c, r: 2 }, { c: BASE_CAMP.c, r: ROWS - 3 }
  ];
  for (let i = nodeSpots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [nodeSpots[i], nodeSpots[j]] = [nodeSpots[j], nodeSpots[i]];
  }

  const nodeTowers = nodeSpots.slice(0, Math.min(nodeSpots.length, nodeCount)).map((sp, idx) => ({
    id: idx + 1,
    x: sp.c * TILE + TILE / 2,
    y: sp.r * TILE + TILE / 2,
    powered: false,
    recipe: null
  }));

  const litZones = [
    { c: Math.floor(COLS * 0.28), r: Math.floor(ROWS * 0.35) },
    { c: Math.floor(COLS * 0.72), r: Math.floor(ROWS * 0.35) },
    { c: Math.floor(COLS * 0.28), r: Math.floor(ROWS * 0.65) },
    { c: Math.floor(COLS * 0.72), r: Math.floor(ROWS * 0.65) }
  ].map((lz) => ({ x: lz.c * TILE + TILE / 2, y: lz.r * TILE + TILE / 2, r: 82 }));

  return {
    mapType: 'GROCERY',
    grid,
    litZones,
    nodeTowers,
    caveEntrance: { x: Math.max(2, BASE_CAMP.c - 6) * TILE + TILE / 2, y: BASE_CAMP.r * TILE + TILE / 2 }
  };
}