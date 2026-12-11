import { COLS, ROWS, TILE, BASE_CAMP } from '../config.js';
import { createRNG } from './caveMap.js';

export function generateGroceryMap(seed, stageNum, oreQty = 26, oreTypesMode = 'ALL', nodeCount = 2) {
  const rng = createRNG(seed);
  const grid = [];

  // Initialize tiled supermart floor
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

  // Build Unbreakable Heavy Steel Supermarket Shelving Aisles (Hard Blocks)
  const shelfRows = [4, 5, 9, 10, 21, 22, 26, 27];
  for (const sr of shelfRows) {
    for (let c = 3; c < COLS - 3; c++) {
      // Cross-aisle walkways every 7 columns and central checkout lobby
      if (c % 7 === 0 || c % 7 === 1 || Math.abs(c - BASE_CAMP.c) <= 3) continue;
      grid[sr][c].kind = 'bedrock';
      grid[sr][c].hp = 999;
      grid[sr][c].height = 22;
    }
  }

  // Place Safe Air Vents in Corridors (Miners can hide inside; Dweller K5 can NEVER enter!)
  const ventCoords = [
    { c: 7, r: 7 }, { c: 15, r: 7 }, { c: 29, r: 7 }, { c: 36, r: 7 },
    { c: 7, r: 24 }, { c: 15, r: 24 }, { c: 29, r: 24 }, { c: 36, r: 24 },
    { c: 10, r: 16 }, { c: 33, r: 16 }
  ];
  for (const vc of ventCoords) {
    if (grid[vc.r]?.[vc.c] && grid[vc.r][vc.c].kind === 'floor') {
      grid[vc.r][vc.c].kind = 'vent';
    }
  }

  // Place Breakable Cardboard Supply Boxes along shelves & stockrooms
  const supplyBoxes = [];
  for (let r = 2; r < ROWS - 2; r++) {
    for (let c = 2; c < COLS - 2; c++) {
      if (grid[r][c].kind !== 'floor') continue;
      if (Math.hypot(c - BASE_CAMP.c, r - BASE_CAMP.r) < 4) continue;
      // Place supply boxes adjacent to shelving aisles
      const nearShelf =
        grid[r - 1]?.[c]?.kind === 'bedrock' ||
        grid[r + 1]?.[c]?.kind === 'bedrock';
      if (nearShelf && rng() < 0.34) {
        grid[r][c].kind = 'supply_box';
        grid[r][c].hp = 2;
        grid[r][c].maxHp = 2;
        grid[r][c].height = 14;
        supplyBoxes.push(grid[r][c]);
      }
    }
  }

  // Shuffle supply boxes and embed ores + flare fuel
  for (let i = supplyBoxes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [supplyBoxes[i], supplyBoxes[j]] = [supplyBoxes[j], supplyBoxes[i]];
  }
  const orePool = oreTypesMode === 'NO_BLUE' ? ['yellow', 'red', 'green'] : ['yellow', 'red', 'green', 'blue'];
  const count = Math.min(oreQty, supplyBoxes.length);
  for (let i = 0; i < count; i++) supplyBoxes[i].gem = orePool[i % orePool.length];
  for (let i = count; i < Math.min(count + 10, supplyBoxes.length); i++) supplyBoxes[i].gem = 'fuel';

  // Electric Node Towers at Store Corners & Back Stockrooms
  const nodeSpots = [
    { c: 4, r: 2 }, { c: COLS - 5, r: 2 },
    { c: 4, r: ROWS - 3 }, { c: COLS - 5, r: ROWS - 3 },
    { c: 4, r: 16 }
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

  // Flickering Overhead Store Lights
  const litZones = [
    { c: 12, r: 13 }, { c: 31, r: 13 }, { c: 12, r: 19 }, { c: 31, r: 19 }
  ].map((lz) => ({ x: lz.c * TILE + TILE / 2, y: lz.r * TILE + TILE / 2, r: 78 }));

  return {
    mapType: 'GROCERY',
    grid,
    litZones,
    nodeTowers,
    caveEntrance: { x: (BASE_CAMP.c - 6) * TILE + TILE / 2, y: BASE_CAMP.r * TILE + TILE / 2 }
  };
}