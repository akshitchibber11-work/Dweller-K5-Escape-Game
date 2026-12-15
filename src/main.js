import { TILE, STAGE_TIME_SEC, BASE_CAMP, getScaledRulesForPlayers, profile, setProfileData, saveProfile } from './config.js';
import { playSound } from './audio.js';
import { generateCaveMap } from './maps/caveMap.js';
import { generateGroceryMap } from './maps/groceryMap.js';
import { createMiner, stepMiner, tryCoopMedikitRevive, updateCoopReviveChannel } from './miner.js';
import { spawnDwellers, updateDwellers } from './dweller.js';
import { makeRoomCode, getInviteUrl, hostOnlineRoom, joinOnlineRoom, sendNet } from './network.js';
import { startMenuScene, setMenuSceneMode, stopMenuScene } from './menuScene.js';
import { playMinecartCutscene } from './cutscene.js';
import { triggerDwellerJumpscare } from './jumpscare.js';
import { renderCavern } from './renderer.js';
import { signInWithGoogle, checkExistingSession, loadCloudProfile } from './supabaseAuth.js';
import { initFlipbook } from './flipbook.js';
import { generateUniqueNodeRecipes, renderRecipeGemsHTML, initCraftingUI } from './crafting.js';
import { initMobileControls } from './mobileControls.js';

saveProfile();
startMenuScene();
initFlipbook();

let isGoogleSignedIn = false;

// 1. Hero PLAY Button -> Opens Disclaimer
document.getElementById('splashPlayBtn').onclick = () => { setMenuSceneMode('STALK');
  playSound(240, 'triangle', 0.22, 0.08, 480);
  document.getElementById('splashPlayWrap').classList.add('hidden');
  document.getElementById('disclaimerModal').classList.remove('hidden');
};

// 2. Disclaimer "I UNDERSTAND" -> Heavy Stone-Brick Cave Doors Open -> 3D Metallic Lobby
document.getElementById('acceptDisclaimerBtn').onclick = () => {
  playSound(95, 'sawtooth', 0.55, 0.11, 42);
  document.getElementById('disclaimerModal').classList.add('hidden');
  const doors = document.getElementById('caveDoorOverlay');
  doors.classList.remove('hidden');
  document.getElementById('lobby').classList.remove('hidden');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    doors.classList.add('open');
    setTimeout(() => doors.classList.add('hidden'), 1000);
  }));
};

function applyGoogleAccount(user) {
  isGoogleSignedIn = true;
  const gName = (user.user_metadata?.full_name || user.email.split('@')[0] || 'MINER').toUpperCase().slice(0, 10);
  profile.playerName = gName;

  const p1Input = document.getElementById('playerNameInput');
  const mpInput = document.getElementById('mpMyNameInput');
  p1Input.value = gName; p1Input.readOnly = true;
  mpInput.value = gName; mpInput.readOnly = true;

  document.getElementById('nameLockHint').textContent = 'Google account (name locked)';
  document.getElementById('mpNameLockTag').textContent = '(GOOGLE LOCKED)';
  document.getElementById('googleAuthBtn').textContent = `✅ ${gName}`;
  const hint = document.getElementById('saveStatusHint');
  hint.textContent = 'GOOGLE CLOUD SAVE ACTIVE';
  hint.className = 'save-ok';
}

checkExistingSession(async (user) => {
  applyGoogleAccount(user);
  const cloudData = await loadCloudProfile(user.id);
  if (cloudData) setProfileData(cloudData);
});

document.getElementById('googleAuthBtn').onclick = () => {
  signInWithGoogle(async (user) => {
    applyGoogleAccount(user);
    const cloudData = await loadCloudProfile(user.id);
    if (cloudData) setProfileData(cloudData);
  });
};

const shopModal = document.getElementById('shopModal');
const soloSetupModal = document.getElementById('soloSetupModal');
const onlineModal = document.getElementById('onlineModal');

document.getElementById('openShopBtn').onclick = () => { saveProfile(); shopModal.classList.remove('hidden'); };
document.getElementById('closeShopBtn').onclick = () => shopModal.classList.add('hidden');
document.getElementById('buyTorchBtn').onclick = () => {
  const cost = profile.torchLv * 60;
  if (profile.coins >= cost && profile.torchLv < 5) { profile.coins -= cost; profile.torchLv += 1; saveProfile(); }
};
document.getElementById('buyMedkitBtn').onclick = () => {
  if (profile.coins >= 50) { profile.coins -= 50; profile.medikits += 1; saveProfile(); }
};

let selectedSuitColor = '#ea580c';
document.querySelectorAll('.swatch').forEach((sw) => {
  sw.onclick = () => {
    selectedSuitColor = sw.getAttribute('data-color');
    document.querySelectorAll('.swatch').forEach((b) => b.classList.toggle('active', b === sw));
  };
});

let selectedMapType = 'CAVE';
document.querySelectorAll('.map-card').forEach((card) => {
  card.onclick = () => {
    selectedMapType = card.getAttribute('data-map');
    document.querySelectorAll('.map-card').forEach((c) => c.classList.toggle('active', c.getAttribute('data-map') === selectedMapType));
  };
});

const sNodes = document.getElementById('cfgNodesSlider');
const sOreQty = document.getElementById('cfgOreQtySlider');
const sOreTypes = document.getElementById('cfgOreTypesSelect');
const sDwell = document.getElementById('cfgDwellerSlider');
const sDwellDiff = document.getElementById('cfgDwellerDiffSelect');
sNodes.oninput = () => (document.getElementById('cfgNodesVal').textContent = sNodes.value);
sOreQty.oninput = () => (document.getElementById('cfgOreQtyVal').textContent = sOreQty.value);
sDwell.oninput = () => (document.getElementById('cfgDwellerVal').textContent = sDwell.value);

let pendingMode = 'SOLO';
document.getElementById('openSoloSetupBtn').onclick = () => {
  pendingMode = 'SOLO';
  document.getElementById('setupModalTitle').textContent = '⛏️ SOLO DESCENT SETUP';
  document.getElementById('p2NameBox').classList.add('hidden');
  soloSetupModal.classList.remove('hidden');
};
document.getElementById('openSamePcSetupBtn').onclick = () => {
  pendingMode = 'SAME_PC_COOP';
  document.getElementById('setupModalTitle').textContent = '⛏️ 2P SPLIT-SCREEN SETUP';
  document.getElementById('p2NameBox').classList.remove('hidden');
  soloSetupModal.classList.remove('hidden');
};
document.getElementById('closeSetupModalBtn').onclick = () => soloSetupModal.classList.add('hidden');

let mode = 'SOLO', isHost = true, myPeerId = 'p1', roomCode = '', zoom = 1.15;
let stage = 1, totalScore = 0, stageTimeLeft = STAGE_TIME_SEC;
let gameActive = false, stageEnded = false, screenShake = 0, usedAdSelfRevive = false;
let settings = { mapType: 'CAVE', nodeCount: 2, oreQty: 26, oreTypes: 'ALL', dwellers: 1, dwellerDiff: 'NORMAL' };

let map = [], mapType = 'CAVE', litZones = [], nodeTowers = [], caveEntrance = null, minecart = null;
let inventory = { fuel: 3, yellow: 0, red: 0, green: 0, blue: 0, batteries: 0, nodeBatteries: {} };
let flares = [], particles = [], bloodDrops = [], miners = [], dwellers = [];

// Among Us-Style Lobby State
const lobbyRoster = new Map();
let myReadyState = false;
let mpSelectedMap = 'CAVE';
let netSyncAccum = 0;
let eventBannerText = '', eventBannerClass = 'status-blue', eventBannerTimer = 0;
const keys = {};

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function getNextUnpoweredNode() {
  return nodeTowers.find((n) => !n.powered && !(inventory.nodeBatteries[n.id] > 0)) || nodeTowers.find((n) => !n.powered) || null;
}

const craftingCtrl = initCraftingUI(() => inventory, getNextUnpoweredNode, (nodeId) => {
  triggerTopAlert(`Battery for Node ${nodeId} connected to inventory!`, 'status-blue', 3.2);
});

function triggerTopAlert(text, cssClass, durationSec = 3.2) {
  eventBannerText = text; eventBannerClass = cssClass; eventBannerTimer = durationSec;
}

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoom = Math.max(0.65, Math.min(2.0, zoom + (e.deltaY < 0 ? 0.12 : -0.12)));
}, { passive: false });

document.getElementById('launchExpeditionBtn').onclick = () => {
  soloSetupModal.classList.add('hidden');
  mode = pendingMode;
  myPeerId = 'p1';
  const count = mode === 'SAME_PC_COOP' ? 2 : 1;
  const scaled = getScaledRulesForPlayers(count, 1);

  settings = {
    mapType: selectedMapType,
    nodeCount: Math.max(scaled.minNodes, parseInt(sNodes.value, 10)),
    oreQty: parseInt(sOreQty.value, 10),
    oreTypes: sOreTypes.value,
    dwellers: Math.max(scaled.minDwellers, parseInt(sDwell.value, 10)),
    dwellerDiff: sDwellDiff.value
  };
  isHost = true; stage = 1; totalScore = 0; usedAdSelfRevive = false;
  startStage(Math.floor(Math.random() * 999999) + 1, count);
};

// Auto-fill Room Code from Invite URL
const autoRoom = new URLSearchParams(window.location.search).get('room');
if (autoRoom) {
  document.getElementById('splashPlayWrap').classList.add('hidden');
  document.getElementById('disclaimerModal').classList.add('hidden');
  document.getElementById('lobby').classList.remove('hidden');
  onlineModal.classList.remove('hidden');
  document.getElementById('joinCodeInput').value = autoRoom.toUpperCase();
  document.getElementById('joinStatusText').textContent = `Invite room ${autoRoom.toUpperCase()} ready! Click JOIN LOBBY.`;
}

function getMinRulesForLobbyCount(count) {
  const p = Math.max(1, Math.min(5, count));
  return { minNodes: p === 1 ? 2 : p + 1, minDwellers: p };
}

function enforceHostLobbySliderMinimums() {
  const count = Math.max(1, lobbyRoster.size);
  const mins = getMinRulesForLobbyCount(count);
  const nSlider = document.getElementById('mpNodesSlider');
  const dSlider = document.getElementById('mpDwellSlider');
  document.getElementById('mpMinNodesHint').textContent = mins.minNodes;
  document.getElementById('mpMinDwellHint').textContent = mins.minDwellers;

  nSlider.min = mins.minNodes;
  if (parseInt(nSlider.value, 10) < mins.minNodes) nSlider.value = mins.minNodes;
  document.getElementById('mpNodesVal').textContent = nSlider.value;

  dSlider.min = mins.minDwellers;
  if (parseInt(dSlider.value, 10) < mins.minDwellers) dSlider.value = mins.minDwellers;
  document.getElementById('mpDwellVal').textContent = dSlider.value;
}

function getCurrentMpHostSettings() {
  const count = Math.max(1, lobbyRoster.size);
  const mins = getMinRulesForLobbyCount(count);
  return {
    mapType: mpSelectedMap,
    nodeCount: Math.max(mins.minNodes, parseInt(document.getElementById('mpNodesSlider').value, 10)),
    oreQty: parseInt(document.getElementById('mpOreQtySlider').value, 10),
    oreTypes: 'ALL',
    dwellers: Math.max(mins.minDwellers, parseInt(document.getElementById('mpDwellSlider').value, 10)),
    dwellerDiff: document.getElementById('mpDiffSelect').value
  };
}

function renderAmongUsLobby() {
  const players = Array.from(lobbyRoster.values());
  const readyCount = players.filter((p) => p.ready).length;
  const allReady = players.length > 0 && readyCount === players.length;

  document.getElementById('squadCountText').textContent = `${players.length}/5`;
  document.getElementById('mpReadySummaryBadge').textContent = `READY: ${readyCount}/${players.length}`;

  const listEl = document.getElementById('squadRosterList');
  listEl.innerHTML = players.map((p) => {
    const hostTag = p.isHost ? '<span style="color:#fbbf24; font-weight:800;">[HOST]</span> ' : '';
    const statusHtml = p.ready ? '<span class="mp-tick">✓ READY</span>' : '<span class="mp-wait">✕ NOT READY</span>';
    const kickBtn = (isHost && !p.isHost) ? `<button type="button" class="mp-kick-btn" data-kick-id="${p.id}">KICK</button>` : '';
    return `<div class="mp-player-row"><div class="mp-player-left"><span class="mp-suit-dot" style="background:${p.color};"></span><span>${hostTag}<strong>${p.name}</strong></span></div><div>${statusHtml}${kickBtn}</div></div>`;
  }).join('');

  listEl.querySelectorAll('.mp-kick-btn').forEach((btn) => {
    btn.onclick = () => {
      const targetId = btn.getAttribute('data-kick-id');
      lobbyRoster.delete(targetId);
      sendNet({ type: 'KICK_PLAYER', targetId });
      broadcastLobbyState();
    };
  });

  if (isHost) {
    enforceHostLobbySliderMinimums();
    const startBtn = document.getElementById('startOnlineRoomBtn');
    startBtn.classList.remove('hidden');
    startBtn.disabled = !allReady;
    startBtn.textContent = allReady ? `▶ START MATCH (${players.length} PLAYER${players.length > 1 ? 'S' : ''})` : `⏳ WAITING FOR ALL READY (${readyCount}/${players.length})`;
  }
}

function broadcastLobbyState() {
  if (!isHost) return;
  const rosterArr = Array.from(lobbyRoster.values());
  const hostCfg = getCurrentMpHostSettings();
  renderAmongUsLobby();
  sendNet({ type: 'LOBBY_STATE', roster: rosterArr, hostSettings: hostCfg });
}

function showActiveMpLobbyUI() {
  document.getElementById('mpEntryView').classList.add('hidden');
  document.getElementById('mpActiveLobbyView').classList.remove('hidden');
  document.getElementById('roomCodeText').textContent = roomCode;
  document.getElementById('mpHostSettingsPanel').classList.toggle('hidden', !isHost);
  document.getElementById('mpGuestSettingsSummary').classList.toggle('hidden', isHost);
  document.getElementById('startOnlineRoomBtn').classList.toggle('hidden', !isHost);

  const mpInput = document.getElementById('mpMyNameInput');
  if (isGoogleSignedIn) { mpInput.value = profile.playerName; mpInput.readOnly = true; }
  else { mpInput.value = document.getElementById('playerNameInput').value.trim().toUpperCase() || 'MINER'; mpInput.readOnly = false; }
}

function sendMyLoadoutUpdate() {
  const rawName = isGoogleSignedIn ? profile.playerName : (document.getElementById('mpMyNameInput').value.trim().toUpperCase() || 'MINER');
  if (isHost) {
    const meEntry = lobbyRoster.get(myPeerId);
    if (meEntry) { meEntry.name = rawName; meEntry.color = selectedSuitColor; meEntry.ready = myReadyState; broadcastLobbyState(); }
  } else {
    sendNet({ type: 'UPDATE_PLAYER', id: myPeerId, name: rawName, color: selectedSuitColor, ready: myReadyState });
  }
}

document.getElementById('mpMyNameInput').oninput = () => sendMyLoadoutUpdate();
document.querySelectorAll('.mp-swatch').forEach((sw) => {
  sw.onclick = () => {
    selectedSuitColor = sw.getAttribute('data-color');
    document.querySelectorAll('.mp-swatch').forEach((b) => b.classList.toggle('active', b === sw));
    sendMyLoadoutUpdate();
  };
});

document.getElementById('mpToggleReadyBtn').onclick = () => {
  myReadyState = !myReadyState;
  const btn = document.getElementById('mpToggleReadyBtn');
  btn.classList.toggle('is-ready', myReadyState);
  btn.classList.toggle('not-ready', !myReadyState);
  btn.textContent = myReadyState ? '✓ READY — CLICK TO UNREADY' : '✕ NOT READY — CLICK TO READY';
  playSound(myReadyState ? 620 : 280, 'triangle', 0.14, 0.06, myReadyState ? 880 : 180);
  sendMyLoadoutUpdate();
};

document.querySelectorAll('.mp-map-btn').forEach((btn) => {
  btn.onclick = () => {
    if (!isHost) return;
    mpSelectedMap = btn.getAttribute('data-map');
    document.querySelectorAll('.mp-map-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-map') === mpSelectedMap));
    broadcastLobbyState();
  };
});
['mpNodesSlider', 'mpDwellSlider', 'mpOreQtySlider', 'mpDiffSelect'].forEach((id) => {
  document.getElementById(id).oninput = () => {
    document.getElementById('mpNodesVal').textContent = document.getElementById('mpNodesSlider').value;
    document.getElementById('mpDwellVal').textContent = document.getElementById('mpDwellSlider').value;
    document.getElementById('mpOreQtyVal').textContent = document.getElementById('mpOreQtySlider').value;
    broadcastLobbyState();
  };
});

document.getElementById('openOnlineModalBtn').onclick = () => onlineModal.classList.remove('hidden');
document.getElementById('closeOnlineModalBtn').onclick = () => onlineModal.classList.add('hidden');

document.getElementById('createRoomBtn').onclick = () => {
  roomCode = makeRoomCode();
  document.getElementById('hostStatusText').textContent = 'Connecting to PeerJS signaling...';

  hostOnlineRoom(
    roomCode,
    (code, hostId) => {
      mode = 'ONLINE_COOP'; isHost = true; myPeerId = hostId; myReadyState = false;
      const p1Name = isGoogleSignedIn ? profile.playerName : (document.getElementById('playerNameInput').value.trim().toUpperCase() || 'HOST');
      lobbyRoster.clear();
      lobbyRoster.set(hostId, { id: hostId, name: p1Name, color: selectedSuitColor, isHost: true, ready: false });
      showActiveMpLobbyUI();
      broadcastLobbyState();
    },
    (guestPeerId) => {
      const slot = lobbyRoster.size + 1;
      lobbyRoster.set(guestPeerId, { id: guestPeerId, name: `MINER ${slot}`, color: '#0284c7', isHost: false, ready: false });
      broadcastLobbyState();
    },
    (guestPeerId) => {
      lobbyRoster.delete(guestPeerId);
      broadcastLobbyState();
    },
    handleNetMessage,
    (err) => {
      document.getElementById('hostStatusText').textContent = `Peer status: ${err.type}`;
    }
  );
};

document.getElementById('startOnlineRoomBtn').onclick = () => {
  if (!isHost) return;
  onlineModal.classList.add('hidden');
  const playerCount = Math.max(1, lobbyRoster.size);
  settings = getCurrentMpHostSettings();
  const seed = Math.floor(Math.random() * 999999) + 1;
  stage = 1; totalScore = 0; usedAdSelfRevive = false;
  const rosterArr = Array.from(lobbyRoster.values());
  sendNet({ type: 'INIT_STAGE', seed, stage, totalScore, settings, roster: rosterArr });
  startStage(seed, playerCount, rosterArr);
};

document.getElementById('copyCodeBtn').onclick = () => {
  navigator.clipboard.writeText(getInviteUrl(roomCode));
  document.getElementById('copyCodeBtn').textContent = 'LINK COPIED!';
  setTimeout(() => (document.getElementById('copyCodeBtn').textContent = 'COPY LINK'), 2000);
};

document.getElementById('joinRoomBtn').onclick = () => {
  const code = document.getElementById('joinCodeInput').value.trim().toUpperCase();
  if (code.length < 4) return;
  document.getElementById('joinStatusText').textContent = `Joining room ${code}...`;

  joinOnlineRoom(
    code,
    (assignedId, isLoopback) => {
      if (isLoopback) { showActiveMpLobbyUI(); return; }
      roomCode = code; mode = 'ONLINE_COOP'; isHost = false; myPeerId = assignedId; myReadyState = false;
      showActiveMpLobbyUI();
      sendMyLoadoutUpdate();
    },
    handleNetMessage,
    (err) => {
      document.getElementById('joinStatusText').textContent = err.message || `Error: ${err.type}`;
    },
    (loopbackId) => {
      if (!lobbyRoster.has(loopbackId)) {
        lobbyRoster.set(loopbackId, { id: loopbackId, name: 'MINER 2', color: '#9333ea', isHost: false, ready: true });
        broadcastLobbyState();
      }
    }
  );
};

document.getElementById('leaveMpLobbyBtn').onclick = () => {
  if (!isHost) sendNet({ type: 'PLAYER_LEFT_LOBBY', id: myPeerId });
  else sendNet({ type: 'HOST_CANCELED_MATCH' });
  location.reload();
};

function returnToSameMultiplayerLobby() {
  gameActive = false;
  stageEnded = true;
  document.getElementById('gameScreen').classList.add('hidden');
  document.getElementById('endOverlay').classList.add('hidden');
  document.getElementById('hostCancelOverlay').classList.add('hidden');
  document.getElementById('lobby').classList.remove('hidden');
  setMenuSceneMode('STALK');

  if (mode === 'ONLINE_COOP' && lobbyRoster.size > 0) {
    myReadyState = false;
    const rBtn = document.getElementById('mpToggleReadyBtn');
    if (rBtn) {
      rBtn.classList.remove('is-ready');
      rBtn.classList.add('not-ready');
      rBtn.textContent = '✕ NOT READY — CLICK TO READY';
    }
    if (isHost) {
      for (const entry of lobbyRoster.values()) {
        entry.ready = false;
      }
      onlineModal.classList.remove('hidden');
      showActiveMpLobbyUI();
      broadcastLobbyState();
    } else {
      onlineModal.classList.remove('hidden');
      showActiveMpLobbyUI();
      renderAmongUsLobby();
      sendMyLoadoutUpdate();
    }
  }
}

function triggerHostCanceledSequence() {
  stageEnded = true;
  const overlay = document.getElementById('hostCancelOverlay');
  const secText = document.getElementById('hostCancelSecText');
  overlay.classList.remove('hidden');
  let remainingMs = 10000;
  secText.textContent = `${(remainingMs / 1000).toFixed(1)}s remaining`;
  const iv = setInterval(() => {
    remainingMs = Math.max(0, remainingMs - 100);
    secText.textContent = `${(remainingMs / 1000).toFixed(1)}s remaining`;
    if (remainingMs <= 0) {
      clearInterval(iv);
      returnToSameMultiplayerLobby();
    }
  }, 100);
}

document.getElementById('hostCancelMatchBtn').onclick = () => {
  sendNet({ type: 'HOST_CANCELED_MATCH' });
  triggerHostCanceledSequence();
};

function handleNetMessage(msg) {
  if (msg.type === 'UPDATE_PLAYER' && isHost) {
    const entry = lobbyRoster.get(msg.id);
    if (entry) { entry.name = msg.name; entry.color = msg.color; entry.ready = msg.ready; broadcastLobbyState(); }
  } else if ((msg.type === 'PLAYER_LEFT_LOBBY' || msg.type === 'PLAYER_LEFT_GAME') && isHost) { miners = miners.filter((m) => m.id !== msg.id);
    lobbyRoster.delete(msg.id); broadcastLobbyState();
  } else if (msg.type === 'KICK_PLAYER') {
    if (msg.targetId === myPeerId) {
      alert('You were kicked from the lobby by the Host.');
      location.reload();
    }
  } else if (msg.type === 'LOBBY_STATE' && !isHost) {
    lobbyRoster.clear();
    msg.roster.forEach((r) => lobbyRoster.set(r.id, r));
    renderAmongUsLobby();
    const cfg = msg.hostSettings;
    if (cfg) {
      document.getElementById('mpGuestSettingsSummary').innerHTML =
        `<strong>👑 HOST MATCH SETTINGS:</strong><br/>MAP: <strong>${cfg.mapType === 'GROCERY' ? 'DISTORTED STORE' : 'ABYSSAL CAVE'}</strong> • NODES: <strong>${cfg.nodeCount}</strong> • DWELLERS: <strong>${cfg.dwellers}</strong> (${cfg.dwellerDiff})`;
    }
  } else if (msg.type === 'INIT_STAGE') {
    onlineModal.classList.add('hidden');
    stage = msg.stage; totalScore = msg.totalScore; settings = msg.settings;
    getScaledRulesForPlayers(msg.roster.length, stage);
    startStage(msg.seed, msg.roster.length, msg.roster);
  } else if (msg.type === 'CLIENT_POS' && isHost) {
    const targetM = miners.find((m) => m.id === msg.id);
    if (targetM) Object.assign(targetM, msg.miner);
  } else if (msg.type === 'RETURN_TO_LOBBY') { returnToSameMultiplayerLobby(); } else if (msg.type === 'HOST_CANCELED_MATCH') {
    triggerHostCanceledSequence();
  } else if (msg.type === 'WORLD_DELTA') {
    msg.miners.forEach((rm) => {
      const lm = miners.find((m) => m.id === rm.id);
      if (lm && lm.id !== myPeerId) Object.assign(lm, rm);
      else if (lm && lm.id === myPeerId) { lm.downed = rm.downed; lm.dead = rm.dead; lm.bleedTimer = rm.bleedTimer; }
    });
    dwellers = msg.dwellers;
    inventory = msg.inventory;
    nodeTowers = msg.nodeTowers;
    stageTimeLeft = msg.stageTimeLeft;
  } else if (msg.type === 'DAMAGE_BLOCK') {
    damageBlock(msg.r, msg.c, false, msg.byMonster, msg.instantBreak);
  } else if (msg.type === 'WIRE_NODE') {
    const n = nodeTowers.find((t) => t.id === msg.nodeId);
    if (n) { n.powered = true; triggerTopAlert(`Node ${n.id} Cleared!`, 'status-blue', 3.5); }
  } else if (msg.type === 'SELF_REVIVE') {
    applySelfRevive();
  }
}

function startStage(seed, playerCount = 1, customRoster = null) {
  const scaled = getScaledRulesForPlayers(playerCount, stage);
  const finalNodes = Math.max(scaled.minNodes, settings.nodeCount);
  const finalDwellers = Math.max(scaled.minDwellers, settings.dwellers);

  const gen = settings.mapType === 'GROCERY'
    ? generateGroceryMap(seed, stage, settings.oreQty, settings.oreTypes, finalNodes)
    : generateCaveMap(seed, stage, settings.oreQty, settings.oreTypes, finalNodes);

  map = gen.grid;
  mapType = gen.mapType;
  litZones = gen.litZones;
  nodeTowers = gen.nodeTowers;
  caveEntrance = gen.caveEntrance;

  const uniqueRecipes = generateUniqueNodeRecipes(nodeTowers.length, settings.oreTypes === 'ALL');
  nodeTowers.forEach((nt, idx) => { nt.recipe = uniqueRecipes[idx]; });

  stageTimeLeft = STAGE_TIME_SEC; stageEnded = true; flares = []; particles = []; bloodDrops = [];
  inventory = { fuel: 3, yellow: 0, red: 0, green: 0, blue: 0, batteries: 0, nodeBatteries: {} };
  eventBannerTimer = 0;

  const campX = BASE_CAMP.c * TILE + TILE / 2, campY = BASE_CAMP.r * TILE + TILE / 2;
  minecart = { x: campX - 42, y: campY };

  const p1Name = (document.getElementById('playerNameInput').value.trim() || 'MINER 1').toUpperCase();
  const p2Name = (document.getElementById('p2NameInput').value.trim() || 'MINER 2').toUpperCase();

  if (customRoster && customRoster.length > 0) {
    miners = customRoster.map((r, idx) => createMiner(r.id, r.name, r.color, campX + (idx - 1) * 14, campY));
  } else if (mode === 'SAME_PC_COOP') {
    miners = [
      createMiner('p1', p1Name, selectedSuitColor, campX - 16, campY),
      createMiner('p2', p2Name, '#9333ea', campX + 16, campY)
    ];
  } else {
    miners = [createMiner(myPeerId, p1Name, selectedSuitColor, campX, campY)];
  }

  dwellers = spawnDwellers(finalDwellers, stage, settings.dwellerDiff || 'NORMAL');
  stopMenuScene(); document.getElementById('lobby').classList.add('hidden');
  document.getElementById('gameScreen').classList.remove('hidden');
  document.getElementById('endOverlay').classList.add('hidden');
  document.getElementById('hostCancelMatchBtn').classList.toggle('hidden', !(mode === 'ONLINE_COOP' && isHost));

  if (!gameActive) { gameActive = true; requestAnimationFrame(loop); }

  playMinecartCutscene(miners, stage, false, () => {
    stageEnded = false; lastTick = Date.now();
    const firstNode = nodeTowers[0];
    const banner = document.getElementById('objectiveBanner');
    document.getElementById('objPopTitle').textContent = `DEPTH ${stage} (${miners.length}P) — ${nodeTowers.length} NODES`;
    document.getElementById('objPopBody').innerHTML = firstNode
      ? renderRecipeGemsHTML(firstNode.recipe, `NODE 1 RECIPE`)
      : 'ESCAPE THE CAVERN';
    banner.style.opacity = '1'; banner.classList.remove('hidden');
    setTimeout(() => { banner.style.opacity = '0'; setTimeout(() => banner.classList.add('hidden'), 520); }, 4200);
  });
}

function spawnParticles(x, y, color, count, shape = 'square') {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 3.5;
    if (shape === 'plus') { particles.push({ x, y, vx: (Math.random()-0.5)*0.6, vy: -(0.8+Math.random()), life: 30, color, shape: 'plus' }); } else { particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 24, color, shape: 'square' }); }
  }
}

function damageBlock(r, c, broadcast = true, byMonster = false, instantBreak = false) {
  const cell = map[r]?.[c];
  if (!cell || (cell.kind !== 'block' && cell.kind !== 'supply_box')) return;
  cell.hp = instantBreak ? 0 : cell.hp - 1;
  screenShake = Math.max(screenShake, byMonster ? 6 : 2);
  playSound(byMonster ? 110 : 220, 'square', 0.08, 0.05, 75);
  spawnParticles(c * TILE + TILE / 2, r * TILE + TILE / 2, '#a8a29e', 7);

  if (cell.hp <= 0) {
    const gem = cell.gem; cell.kind = 'floor'; cell.height = 0;
    spawnParticles(c * TILE + TILE / 2, r * TILE + TILE / 2, '#d6d3d1', 15);
    if (!byMonster && gem) {
      inventory[gem] += 1; totalScore += gem === 'fuel' ? 30 : 120;
      const gCol = gem === 'yellow' ? '#facc15' : gem === 'blue' ? '#38bdf8' : gem === 'red' ? '#f43f5e' : gem === 'green' ? '#4ade80' : '#f59e0b';
      playSound(780, 'triangle', 0.16, 0.08, 1220);
      spawnParticles(c * TILE + TILE / 2, r * TILE + TILE / 2, gCol, 20);
    }
  }
  if (broadcast && mode === 'ONLINE_COOP') sendNet({ type: 'DAMAGE_BLOCK', r, c, byMonster, instantBreak });
}

function triggerFlare() {
  if (!gameActive || stageEnded) return;
  const actor = miners.find((m) => m.id === myPeerId) || miners[0];
  if (actor && !actor.downed && !actor.dead && inventory.fuel > 0) {
    inventory.fuel -= 1; actor.lantern = 100;
    flares.push({ x: actor.x, y: actor.y, life: 720 });
    playSound(640, 'triangle', 0.25, 0.08, 980);
    dwellers.forEach((dw) => { if (Math.hypot(dw.x - actor.x, dw.y - actor.y) < 250) dw.state = 'FLEEING'; });
  }
}

function handleInteractKey() {
  if (!gameActive || stageEnded) return;
  tryCoopMedikitRevive(miners, spawnParticles);

  for (const m of miners) {
    if (m.downed || m.dead) continue;
    for (const nt of nodeTowers) {
      if (!nt.powered && Math.hypot(m.x - nt.x, m.y - nt.y) < 48) {
        if ((inventory.nodeBatteries[nt.id] || 0) >= 1) {
          inventory.nodeBatteries[nt.id] -= 1;
          inventory.batteries = Math.max(0, inventory.batteries - 1);
          nt.powered = true;
          totalScore += 350;
          playSound(840, 'triangle', 0.25, 0.09, 1320);
          spawnParticles(nt.x, nt.y, '#38bdf8', 24);

          const allDone = nodeTowers.every((n) => n.powered);
          if (allDone) {
            triggerTopAlert(`Node ${nt.id} Cleared — Batteries connected! You Must now escape!`, 'status-green', 5.0);
          } else {
            triggerTopAlert(`Node ${nt.id} Cleared! Batteries connected!`, 'status-blue', 3.5);
          }
          if (mode === 'ONLINE_COOP') sendNet({ type: 'WIRE_NODE', nodeId: nt.id });
          return;
        } else {
          triggerTopAlert(`Need Node ${nt.id}'s specific Battery! Press [R]`, 'status-red', 2.5);
        }
      }
    }

    const allPowered = nodeTowers.every((n) => n.powered);
    if (allPowered && minecart && Math.hypot(m.x - minecart.x, m.y - minecart.y) < 55) {
      stageEnded = true;
      const coinsEarned = inventory.red * 5 + inventory.yellow * 8 + inventory.green * 12 + inventory.blue * 15 + stage * 25;
      profile.coins += coinsEarned;
      totalScore += Math.floor(stageTimeLeft) * 5 + coinsEarned * 10;
      if (totalScore > profile.bestScore) profile.bestScore = totalScore;
      saveProfile();

      playMinecartCutscene(miners, stage, true, () => {
        stage += 1;
        const nextSeed = Math.floor(Math.random() * 999999) + 1;
        const rosterArr = miners.map((pm) => ({ id: pm.id, name: pm.name, color: pm.suitColor }));
        if (mode === 'ONLINE_COOP' && isHost) {
          sendNet({ type: 'INIT_STAGE', seed: nextSeed, stage, totalScore, settings, roster: rosterArr });
        }
        startStage(nextSeed, miners.length, rosterArr);
      });
      return;
    }
  }
}

initMobileControls(keys, () => craftingCtrl.toggleCrafting(), triggerFlare, handleInteractKey);

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && gameActive) e.preventDefault();
  if (e.code === 'KeyR' && !e.repeat && gameActive && !stageEnded) craftingCtrl.toggleCrafting();
  if (e.code === 'KeyE' && !e.repeat) handleInteractKey();
  if ((e.code === 'KeyF' || e.code === 'Space') && !e.repeat) triggerFlare();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function showGameOverModal(msg) {
  stageEnded = true;
  document.getElementById('endOverlay').classList.remove('hidden');
  document.getElementById('endSub').textContent = msg;
  document.getElementById('endCoinsEarned').textContent = `+0 🪙`;
  document.getElementById('endScore').textContent = totalScore;
  const medBtn = document.getElementById('medkitSelfReviveBtn');
  medBtn.disabled = profile.medikits <= 0;
  medBtn.style.opacity = profile.medikits <= 0 ? '0.45' : '1';
  document.getElementById('endMedkitCnt').textContent = profile.medikits;
  document.getElementById('shareReviveBtn').classList.toggle('hidden', usedAdSelfRevive);
}

function applySelfRevive() {
  const campX = BASE_CAMP.c * TILE + TILE / 2, campY = BASE_CAMP.r * TILE + TILE / 2;
  miners.forEach((m, i) => { m.downed = false; m.bleedTimer = 20.0; m.lantern = 100; m.bleedTrailTimer = 14.0; m.x = campX + (i - 1) * 12; m.y = campY; });
  dwellers.forEach((dw) => (dw.state = 'FLEEING'));
  document.getElementById('endOverlay').classList.add('hidden');
  stageEnded = false; lastTick = Date.now();
}

document.getElementById('medkitSelfReviveBtn').onclick = () => {
  if (profile.medikits <= 0) return;
  profile.medikits -= 1; saveProfile(); applySelfRevive();
  if (mode === 'ONLINE_COOP') sendNet({ type: 'SELF_REVIVE' });
};

document.getElementById('shareReviveBtn').onclick = () => {
  if (usedAdSelfRevive) return;
  usedAdSelfRevive = true;
  const shareUrl = mode === 'ONLINE_COOP' && roomCode ? getInviteUrl(roomCode) : (window.location.origin + window.location.pathname);
  const shareMsg = `🕯️ I almost got devoured by Dweller K5! Join me & see if you can survive: ${shareUrl}`;
  if (navigator.share) {
    navigator.share({ title: 'Dweller K5 — Cave Dweller Survival', text: shareMsg, url: shareUrl }).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(shareMsg).catch(() => {});
  }
  document.getElementById('endOverlay').classList.add('hidden');
  const adOverlay = document.getElementById('adOverlay'); adOverlay.classList.remove('hidden');
  let sec = 2; document.getElementById('adCountdownText').textContent = sec;
  const iv = setInterval(() => {
    sec -= 1; document.getElementById('adCountdownText').textContent = sec;
    if (sec <= 0) { clearInterval(iv); adOverlay.classList.add('hidden'); applySelfRevive(); if (mode === 'ONLINE_COOP') sendNet({ type: 'SELF_REVIVE' }); }
  }, 1000);
};

document.getElementById('endShopBtn').onclick = () => { saveProfile(); shopModal.classList.remove('hidden'); };
document.getElementById('retryBtn').onclick = () => { stage = 1; totalScore = 0; usedAdSelfRevive = false; startStage(Math.floor(Math.random() * 999999) + 1, miners.length); };
function handleLeaveCurrentMatch() {
  if (mode === 'ONLINE_COOP') {
    if (isHost) {
      // Host returns everyone back to the same active Multiplayer Lobby
      sendNet({ type: 'RETURN_TO_LOBBY' });
      returnToSameMultiplayerLobby();
    } else {
      // Guest leaves active match and returns to the same Multiplayer Lobby (or leaves via Leave Lobby button)
      sendNet({ type: 'PLAYER_LEFT_GAME', id: myPeerId });
      returnToSameMultiplayerLobby();
    }
  } else {
    gameActive = false;
    stageEnded = true;
    document.getElementById('gameScreen').classList.add('hidden');
    document.getElementById('endOverlay').classList.add('hidden');
    document.getElementById('lobby').classList.remove('hidden');
    setMenuSceneMode('STALK');
  }
}

document.getElementById('exitBtn').onclick = handleLeaveCurrentMatch;
const bottomLeaveBtn = document.getElementById('bottomLeaveMatchBtn');
if (bottomLeaveBtn) bottomLeaveBtn.onclick = handleLeaveCurrentMatch;
let lastTick = Date.now();
function loop() {
  const now = Date.now(), dt = (now - lastTick) / 1000; lastTick = now;
  const gateOpen = nodeTowers.length > 0 && nodeTowers.every((n) => n.powered);

  if (eventBannerTimer > 0) eventBannerTimer = Math.max(0, eventBannerTimer - dt);

  if (gameActive && !stageEnded && !craftingCtrl.isOpen()) {
    if (screenShake > 0) screenShake--;
    for (let i = particles.length - 1; i >= 0; i--) { particles[i].x += particles[i].vx; particles[i].y += particles[i].vy; if (--particles[i].life <= 0) particles.splice(i, 1); }

    stageTimeLeft = Math.max(0, stageTimeLeft - dt);
    if (stageTimeLeft <= 0) showGameOverModal('TIME RAN OUT IN THE ABYSS!');

    const mCtxState = {
      map, litZones, flares, bloodDrops,
      onMineBlock: (r, c) => damageBlock(r, c, true, false, false),
      onSlipValley: () => { screenShake = 14; },
      onBleedOut: (m) => {
        m.dead = true; if (!miners.some((pm) => !pm.dead)) { stageEnded = true; showGameOverModal(`${m.name} BLED OUT!`); }
      }
    };

    const myMiner = miners.find((m) => m.id === myPeerId) || miners[0];
    if (mode === 'SOLO') {
      stepMiner(myMiner, keys, { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' }, mCtxState, dt);
      if (!keys['KeyW'] && !keys['KeyS'] && !keys['KeyA'] && !keys['KeyD']) stepMiner(myMiner, keys, { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }, mCtxState, dt);
    } else if (mode === 'SAME_PC_COOP') {
      stepMiner(miners[0], keys, { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' }, mCtxState, dt);
      stepMiner(miners[1], keys, { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }, mCtxState, dt);
    } else {
      stepMiner(myMiner, keys, { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' }, mCtxState, dt);
    }

    updateCoopReviveChannel(miners, myPeerId, keys, dt, spawnParticles); for (let i = flares.length - 1; i >= 0; i--) if (--flares[i].life <= 0) flares.splice(i, 1);
    for (let i = bloodDrops.length - 1; i >= 0; i--) if ((bloodDrops[i].life -= dt) <= 0) bloodDrops.splice(i, 1);

    netSyncAccum += dt;
    if (mode === 'ONLINE_COOP' && !isHost && netSyncAccum >= 0.065) {
      netSyncAccum = 0;
      sendNet({ type: 'CLIENT_POS', id: myPeerId, miner: myMiner });
    }

    if (isHost) {
      updateDwellers(dwellers, miners, map, litZones, flares, dt, (r, c, isAoE) => damageBlock(r, c, true, true, isAoE), (dw, target) => {
        
        if (miners.length > 1) {
          target.downed = true; target.bleedTimer = 14.0; dw.state = 'FLEEING';
        } else {
          if (!target.downed && !target.dead && !target._jumpscaring) {
          target._jumpscaring = true;
          dw.state = 'FLEEING';
          const enterReviveState = () => {
            target._jumpscaring = false;
            target.downed = true;
            target.bleedTimer = 14.0;
          };
          if (target.id === myPeerId) {
            triggerDwellerJumpscare(target.suitColor, enterReviveState);
          } else {
            enterReviveState();
          }
        }
        }
      });
      if (mode === 'ONLINE_COOP' && netSyncAccum >= 0.065) {
        netSyncAccum = 0;
        sendNet({ type: 'WORLD_DELTA', miners, dwellers, inventory, nodeTowers, stageTimeLeft });
      }
    }
  }

  const poweredCount = nodeTowers.filter((n) => n.powered).length;
  const nextNode = getNextUnpoweredNode();
  document.getElementById('stageNumText').textContent = stage;
  document.getElementById('objectiveText').textContent = `NODES: ⚡ ${poweredCount}/${nodeTowers.length}`;
  document.getElementById('recipeVisualWrap').innerHTML = nextNode
    ? renderRecipeGemsHTML(nextNode.recipe, `NODE ${nextNode.id}`)
    : renderRecipeGemsHTML(null);

  document.getElementById('hudCoinsText').textContent = profile.coins;
  document.getElementById('cntFuel').textContent = inventory.fuel;
  document.getElementById('cntMed').textContent = profile.medikits;
  document.getElementById('cntYellow').textContent = inventory.yellow;
  document.getElementById('cntRed').textContent = inventory.red;
  document.getElementById('cntGreen').textContent = inventory.green;
  document.getElementById('cntBlue').textContent = inventory.blue;
  document.getElementById('cntBat').textContent = inventory.batteries;

  const m = String(Math.floor(stageTimeLeft / 60)).padStart(2, '0');
  const s = String(Math.floor(stageTimeLeft % 60)).padStart(2, '0');
  document.getElementById('timerText').textContent = `${m}:${s}`;

  const me = miners.find((pm) => pm.id === myPeerId) || miners[0];
  const partner = miners.find((pm) => pm.id !== me?.id && pm.downed);
  if (me) document.getElementById('lanternGaugeFill').style.width = `${Math.round(me.lantern)}%`;

  const dangerInd = document.getElementById('dangerIndicator');
  const isChasing = dwellers.some((d) => d.state === 'HUNTING');
  if (isChasing) {
    dangerInd.textContent = 'Dweller K5 is chasing you!';
    dangerInd.className = 'status-red';
  } else if (eventBannerTimer > 0) {
    dangerInd.textContent = eventBannerText;
    dangerInd.className = eventBannerClass;
  } else if (gateOpen) {
    dangerInd.textContent = 'You Must now escape!';
    dangerInd.className = 'status-green';
  } else if (me && me.inVent) {
    dangerInd.textContent = 'HIDDEN IN AIR VENT (SAFE)';
    dangerInd.className = 'status-blue';
  } else if (me) {
    if (me.lantern >= 75) {
      dangerInd.textContent = 'Torch Battery FULL';
      dangerInd.className = 'status-green';
    } else if (me.lantern >= 35) {
      dangerInd.textContent = 'Torch Battery HALF';
      dangerInd.className = 'status-blue';
    } else {
      dangerInd.textContent = 'Torch Battery LOW';
      dangerInd.className = 'status-red';
    }
  }

  const auD = document.getElementById('auDeathBanner'); if (auD) auD.classList.toggle('hidden', !(me && me.dead)); const vig = document.getElementById('screenVignette');
  const kdBox = document.getElementById('knockdownBanner');
  if (me && me.downed) {
    vig.className = 'vignette-overlay vignette-blood-eyes';
    kdBox.classList.remove('hidden');
    document.getElementById('kdTimerText').textContent = me.bleedTimer.toFixed(2);
    document.getElementById('kdBarFill').style.width = `${(me.bleedTimer / 14.0) * 100}%`;
  } else if (partner) {
    vig.className = 'vignette-overlay vignette-partner-down';
    kdBox.classList.remove('hidden');
    document.getElementById('kdTimerText').textContent = partner.bleedTimer.toFixed(1);
    document.getElementById('kdBarFill').style.width = `${(partner.bleedTimer / 20.0) * 100}%`;
  } else {
    vig.className = 'vignette-overlay';
    kdBox.classList.add('hidden');
  }

  renderCavern(ctx, canvas, {
    mode, isHost, zoom, map, mapType, litZones, nodeTowers, gateOpen, caveEntrance, minecart, miners, dwellers, flares, particles, bloodDrops, screenShake
  });
  if (gameActive) requestAnimationFrame(loop);
}