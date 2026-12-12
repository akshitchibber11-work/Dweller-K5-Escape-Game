import { currentUser, saveCloudProfile } from './supabaseAuth.js';

export let COLS = 44;
export let ROWS = 32;
export const TILE = 44;
export const STAGE_TIME_SEC = 240;
export const ROOM_PREFIX = 'DK5_V3_';

export const WALK_SPEED = 1.75;
export const SPRINT_SPEED = 2.25;
export let BASE_CAMP = { c: 22, r: 16 };

// Scales map dimensions, minimum battery nodes, and minimum dwellers for 1 to 5 players
export function getScaledRulesForPlayers(playerCount, stageNum = 1) {
  const p = Math.max(1, Math.min(5, playerCount));
  const dims = [
    null,
    { cols: 44, rows: 32, minNodes: 2, minDwellers: 1 }, // 1 player
    { cols: 52, rows: 38, minNodes: 3, minDwellers: 2 }, // 2 players
    { cols: 60, rows: 44, minNodes: 4, minDwellers: 4 }, // 3 players
    { cols: 68, rows: 50, minNodes: 5, minDwellers: 5 }, // 4 players
    { cols: 76, rows: 56, minNodes: 6, minDwellers: 6 }  // 5 players (max)
  ][p];

  COLS = dims.cols;
  ROWS = dims.rows;
  BASE_CAMP = { c: Math.floor(COLS / 2), r: Math.floor(ROWS / 2) };

  return {
    cols: COLS,
    rows: ROWS,
    minNodes: dims.minNodes + Math.floor((stageNum - 1) / 2),
    minDwellers: dims.minDwellers + Math.floor((stageNum - 1) / 3)
  };
}

export let profile = { coins: 0, bestScore: 0, torchLv: 1, medikits: 0 };

export function setProfileData(data) {
  if (!data) return;
  profile.coins = data.coins ?? 0;
  profile.bestScore = data.best_score ?? data.bestScore ?? 0;
  profile.torchLv = data.torch_lv ?? data.torchLv ?? 1;
  profile.medikits = data.medikits ?? 0;
  refreshProfileUI();
}

export function refreshProfileUI() {
  const ids = {
    menuCoinsText: profile.coins,
    topCoinsText: profile.coins,
    bestScoreText: profile.bestScore,
    torchLvText: profile.torchLv,
    medkitCountText: profile.medikits,
    shopCoinsText: profile.coins,
    shopTorchLv: profile.torchLv,
    shopMedkitOwned: profile.medikits,
    torchCostText: profile.torchLv * 60
  };
  Object.entries(ids).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  });
}

export function saveProfile() {
  refreshProfileUI();
  if (currentUser) saveCloudProfile(currentUser.id, profile);
}