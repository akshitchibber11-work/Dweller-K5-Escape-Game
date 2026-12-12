import { TILE, STAGE_TIME_SEC, BASE_CAMP, getScaledRulesForPlayers, profile, setProfileData, saveProfile } from './config.js';
import { playSound } from './audio.js';
import { generateCaveMap } from './maps/caveMap.js';
import { generateGroceryMap } from './maps/groceryMap.js';
import { createMiner, stepMiner, tryCoopMedikitRevive } from './miner.js';
import { spawnDwellers, updateDwellers } from './dweller.js';
import { makeRoomCode, getInviteUrl, hostOnlineRoom, joinOnlineRoom, sendNet } from './network.js';
import { startMenuScene } from './menuScene.js';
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

document.getElementById('acceptDisclaimerBtn').onclick = () => {
  document.getElementById('disclaimerModal').classList.add('hidden');
  document.getElementById('splashPlayWrap').classList.remove('hidden');
};

checkExistingSession(async (user) => {
  const cloudData = await loadCloudProfile(user.id);
  if (cloudData) setProfileData(cloudData);
  document.getElementById('googleAuthBtn').textContent = `✅ ${user.email.split('@')[0].toUpperCase()}`;
  const hint = document.getElementById('saveStatusHint');
  hint.textContent = 'GOOGLE CLOUD SAVE ACTIVE';
  hint.className = 'save-ok';
});

document.getElementById('googleAuthBtn').onclick = () => {
  signInWithGoogle(async (user) => {
    const cloudData = await loadCloudProfile(user.id);
    if (cloudData) setProfileData(cloudData);
    document.getElementById('googleAuthBtn').textContent = `✅ ${user.email.split('@')[0].toUpperCase()}`;
    const hint = document.getElementById('saveStatusHint');
    hint.textContent = 'GOOGLE CLOUD SAVE ACTIVE';
    hint.className = 'save-ok';
  });
};

document.getElementById('splashPlayBtn').onclick = () => {
  playSound(320, 'triangle', 0.25, 0.08, 640);
  document.getElementById('splashPlayWrap').classList.add('hidden');
  const doors = document.getElementById('batteryDoorOverlay');
  doors.classList.remove('hidden');
  document.getElementById('lobby').classList.remove('hidden');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    doors.classList.add('open');
    setTimeout(() => doors.classList.add('hidden'), 700);
  }));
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
const lobbyRoster = new Map();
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
  document.getElementById('disclaimerModal').classList.add('hidden');
  document.getElementById('lobby').classList.remove('hidden');
  onlineModal.classList.remove('hidden');
  document.getElementById('joinCodeInput').value = autoRoom.toUpperCase();
  document.getElementById('joinStatusText').textContent = `Invite room ${autoRoom.toUpperCase()} ready! Click JOIN.`;
}

function updateLobbyRosterUI() {
  const countEl = document.getElementById('squadCountText');
  const listEl = document.getElementById('squadRosterList');
  if (countEl) countEl.textContent = `${lobbyRoster.size}/5`;
  if (listEl) {
    listEl.innerHTML = Array.from(lobbyRoster.values())
      .map((p, idx) => `<div>#${idx + 1} ${p.name}</div>`)
      .join('');
  }
}

document.getElementById('openOnlineModalBtn').onclick = () => onlineModal.classList.remove('hidden');
document.getElementById('closeOnlineModalBtn').onclick = () => onlineModal.classList.add('hidden');

document.getElementById('createRoomBtn').onclick = () => {
  roomCode = makeRoomCode();
  settings.mapType = selectedMapType;
  document.getElementById('hostStatusText').textContent = 'Connecting to PeerJS signaling...';

  hostOnlineRoom(
    roomCode,
    (code, hostId) => {
      mode = 'ONLINE_COOP'; isHost = true; myPeerId = hostId;
      const p1Name = (document.getElementById('playerNameInput').value.trim() || 'HOST').toUpperCase();
      lobbyRoster.clear();
      lobbyRoster.set(hostId, { id: hostId, name: p1Name, color: selectedSuitColor });
      updateLobbyRosterUI();

      document.getElementById('roomCodeText').textContent = code;
      document.getElementById('hostRoomBox').classList.remove('hidden');
      document.getElementById('hostStatusText').textContent = 'Room live! Play solo now or wait for up to 5 players.';
    },
    (guestPeerId) => {
      const slot = lobbyRoster.size + 1;
      const colors = ['#ea580c', '#9333ea', '#0284c7', '#16a34a', '#dc2626'];
      lobbyRoster.set(guestPeerId, { id: guestPeerId, name: `MINER ${slot}`, color: colors[(slot - 1) % colors.length] });
      updateLobbyRosterUI();
      sendNet({ type: 'ROSTER_SYNC', roster: Array.from(lobbyRoster.values()) });
    },
    (guestPeerId) => {
      lobbyRoster.delete(guestPeerId);
      updateLobbyRosterUI();
      sendNet({ type: 'ROSTER_SYNC', roster: Array.from(lobbyRoster.values()) });
    },
    handleNetMessage,
    (err) => {
      document.getElementById('hostStatusText').textContent = `Peer status: ${err.type}`;
    }
  );
};

// Host can launch the room anytime (1 player solo up to 5 players max!)
document.getElementById('startOnlineRoomBtn').onclick = () => {
  onlineModal.classList.add('hidden');
  const playerCount = Math.max(1, lobbyRoster.size);
  const scaled = getScaledRulesForPlayers(playerCount, 1);

  settings = {
    mapType: selectedMapType,
    nodeCount: scaled.minNodes,
    oreQty: 22 + playerCount * 8,
    oreTypes: 'ALL',
    dwellers: scaled.minDwellers,
    dwellerDiff: sDwellDiff.value
  };

  const seed = Math.floor(Math.random() * 999999) + 1;
  stage = 1; totalScore = 0; usedAdSelfRevive = false;
  const rosterArr = Array.from(lobbyRoster.values());
  sendNet({ type: 'INIT_STAGE', seed, stage, totalScore, settings, roster: rosterArr });
  startStage(seed, playerCount, rosterArr);
};

document.getElementById('copyCodeBtn').onclick = () => {
  navigator.clipboard.writeText(getInviteUrl(roomCode));
  document.getElementById('copyCodeBtn').textContent = 'LINK COPIED!';
};

document.getElementById('joinRoomBtn').onclick = () => {
  const code = document.getElementById('joinCodeInput').value.trim().toUpperCase();
  if (code.length < 4) return;
  document.getElementById('joinStatusText').textContent = `Joining room ${code}...`;

  joinOnlineRoom(
    code,
    (assignedId, isLoopback) => {
      if (isLoopback) {
        // Joined own hosted room in the same tab: keep Host privileges & add second miner to squad!
        document.getElementById('joinStatusText').textContent = 'Connected to your own Host room (2/5)! Click START EXPEDITION.';
        return;
      }
      roomCode = code; mode = 'ONLINE_COOP'; isHost = false; myPeerId = assignedId;
      const myName = (document.getElementById('playerNameInput').value.trim() || 'MINER').toUpperCase();
      sendNet({ type: 'JOIN_PROFILE', id: assignedId, name: myName, color: selectedSuitColor });
      document.getElementById('joinStatusText').textContent = 'Joined! Waiting for Host to start...';
    },
    handleNetMessage,
    (err) => {
      document.getElementById('joinStatusText').textContent = err.message || `Error: ${err.type}`;
    },
    (loopbackId) => {
      if (!lobbyRoster.has(loopbackId)) {
        const p2Name = (document.getElementById('p2NameInput').value.trim() || 'MINER 2').toUpperCase();
        lobbyRoster.set(loopbackId, { id: loopbackId, name: p2Name, color: '#9333ea' });
        updateLobbyRosterUI();
      }
    }
  );
};

function handleNetMessage(msg, senderId) {
  if (msg.type === 'JOIN_PROFILE' && isHost) {
    if (lobbyRoster.has(msg.id)) {
      const entry = lobbyRoster.get(msg.id);
      entry.name = msg.name; entry.color = msg.color;
      updateLobbyRosterUI();
      sendNet({ type: 'ROSTER_SYNC', roster: Array.from(lobbyRoster.values()) });
    }
  } else if (msg.type === 'ROSTER_SYNC') {
    document.getElementById('joinStatusText').textContent = `In Squad (${msg.roster.length}/5). Waiting for Host...`;
  } else if (msg.type === 'INIT_STAGE') {
    onlineModal.classList.add('hidden');
    stage = msg.stage; totalScore = msg.totalScore; settings = msg.settings;
    getScaledRulesForPlayers(msg.roster.length, stage);
    startStage(msg.seed, msg.roster.length, msg.roster);
  } else if (msg.type === 'CLIENT_POS' && isHost) {
    const targetM = miners.find((m) => m.id === msg.id);
    if (targetM) Object.assign(targetM, msg.miner);
  } else if (msg.type === 'WORLD_DELTA') {
    msg.miners.forEach((rm) => {
      const lm = miners.find((m) => m.id === rm.id);
      if (lm && lm.id !== myPeerId) Object.assign(lm, rm);
      else if (lm && lm.id === myPeerId) { lm.downed = rm.downed; lm.bleedTimer = rm.bleedTimer; }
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
  document.getElementById('lobby').classList.add('hidden');
  document.getElementById('gameScreen').classList.remove('hidden');
  document.getElementById('endOverlay').classList.add('hidden');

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

function spawnParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 3.5;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 24, color });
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
  if (actor && !actor.downed && inventory.fuel > 0) {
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
    if (m.downed) continue;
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
        stage += 1; usedAdSelfRevive = false;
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
  document.getElementById('medkitSelfReviveBtn').classList.toggle('hidden', profile.medikits <= 0);
  document.getElementById('endMedkitCnt').textContent = profile.medikits;
  document.getElementById('adSelfReviveBtn').classList.toggle('hidden', usedAdSelfRevive);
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

document.getElementById('adSelfReviveBtn').onclick = () => {
  if (usedAdSelfRevive) return;
  usedAdSelfRevive = true;
  document.getElementById('endOverlay').classList.add('hidden');
  const adOverlay = document.getElementById('adOverlay'); adOverlay.classList.remove('hidden');
  let sec = 3; document.getElementById('adCountdownText').textContent = sec;
  const iv = setInterval(() => {
    sec -= 1; document.getElementById('adCountdownText').textContent = sec;
    if (sec <= 0) { clearInterval(iv); adOverlay.classList.add('hidden'); applySelfRevive(); if (mode === 'ONLINE_COOP') sendNet({ type: 'SELF_REVIVE' }); }
  }, 1000);
};

document.getElementById('endShopBtn').onclick = () => { saveProfile(); shopModal.classList.remove('hidden'); };
document.getElementById('retryBtn').onclick = () => { stage = 1; totalScore = 0; usedAdSelfRevive = false; startStage(Math.floor(Math.random() * 999999) + 1, miners.length); };
document.getElementById('exitBtn').onclick = () => location.reload();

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
        stageEnded = true;
        triggerDwellerJumpscare(m.suitColor, () => showGameOverModal(`${m.name} BLED OUT!`));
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

    for (let i = flares.length - 1; i >= 0; i--) if (--flares[i].life <= 0) flares.splice(i, 1);
    for (let i = bloodDrops.length - 1; i >= 0; i--) if ((bloodDrops[i].life -= dt) <= 0) bloodDrops.splice(i, 1);

    // Lightweight 15 Hz Delta Sync (Supports 1,000+ Concurrent Players on Vercel + PeerJS)
    netSyncAccum += dt;
    if (mode === 'ONLINE_COOP' && !isHost && netSyncAccum >= 0.065) {
      netSyncAccum = 0;
      sendNet({ type: 'CLIENT_POS', id: myPeerId, miner: myMiner });
    }

    if (isHost) {
      updateDwellers(dwellers, miners, map, litZones, flares, dt, (r, c, isAoE) => damageBlock(r, c, true, true, isAoE), (dw, target) => {
        screenShake = 18;
        if (miners.length > 1) {
          target.downed = true; target.bleedTimer = 20.0; dw.state = 'FLEEING';
        } else {
          stageEnded = true;
          triggerDwellerJumpscare(target.suitColor, () => showGameOverModal('DEVOURED BY DWELLER K5!'));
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

  const vig = document.getElementById('screenVignette');
  const kdBox = document.getElementById('knockdownBanner');
  if (me && me.downed) {
    vig.className = 'vignette-overlay vignette-blood-splatter';
    kdBox.classList.remove('hidden');
    document.getElementById('kdTimerText').textContent = me.bleedTimer.toFixed(1);
    document.getElementById('kdBarFill').style.width = `${(me.bleedTimer / 20.0) * 100}%`;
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