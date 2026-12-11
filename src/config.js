import { currentUser, saveCloudProfile } from './supabaseAuth.js';

export const COLS = 44;
export const ROWS = 32;
export const TILE = 44;
export const STAGE_TIME_SEC = 240;
export const ROOM_PREFIX = 'DWELLERK5_';

export const WALK_SPEED = 1.75;
export const SPRINT_SPEED = 2.25;
export const BASE_CAMP = { c: 22, r: 16 };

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