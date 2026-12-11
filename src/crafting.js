import { playSound } from './audio.js';

const COLOR_HEX = { yellow: '#facc15', red: '#f43f5e', green: '#4ade80', blue: '#38bdf8' };

export function generateRandomBatteryRecipe(includeBlue = true) {
  const pool = includeBlue ? ['yellow', 'red', 'green', 'blue'] : ['yellow', 'red', 'green'];
  const recipe = { yellow: 0, red: 0, green: 0, blue: 0 };
  for (let i = 0; i < 3; i++) {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    recipe[pick] += 1;
  }
  return recipe;
}

export function renderRecipeGemsHTML(recipe) {
  let html = '<span>BATTERY:</span>';
  Object.entries(recipe).forEach(([ore, count]) => {
    for (let i = 0; i < count; i++) {
      html += `<span class="gem-icon" style="background:${COLOR_HEX[ore]}; box-shadow:0 0 6px ${COLOR_HEX[ore]};"></span>`;
    }
  });
  return html;
}

export function initCraftingUI(getInventory, getRecipe, onCraftSuccess) {
  const modal = document.getElementById('craftingModal');
  const gridEl = document.getElementById('craftGrid3x3');
  const outputSlot = document.getElementById('craftOutputSlot');
  const takeBtn = document.getElementById('takeCraftedBtn');

  let selectedOre = 'yellow';
  const gridState = Array(9).fill(null);

  gridEl.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement('div');
    cell.className = 'grid-cell';
    cell.onclick = () => {
      const inv = getInventory();
      if (gridState[i]) { inv[gridState[i]] += 1; gridState[i] = null; }
      else if (inv[selectedOre] > 0) { inv[selectedOre] -= 1; gridState[i] = selectedOre; }
      refreshCraftingView();
    };
    gridEl.appendChild(cell);
  }

  document.querySelectorAll('.ore-slot').forEach((btn) => {
    btn.onclick = () => {
      selectedOre = btn.getAttribute('data-ore');
      document.querySelectorAll('.ore-slot').forEach((b) => b.classList.toggle('active', b === btn));
    };
  });

  function clearGrid(returnOres = true) {
    const inv = getInventory();
    for (let i = 0; i < 9; i++) {
      if (gridState[i] && returnOres) inv[gridState[i]] += 1;
      gridState[i] = null;
    }
    refreshCraftingView();
  }

  document.getElementById('clearGridBtn').onclick = () => clearGrid(true);

  function checkMatchesRecipe() {
    const req = getRecipe();
    const placed = { yellow: 0, red: 0, green: 0, blue: 0 };
    gridState.forEach((o) => { if (o) placed[o] += 1; });
    return placed.yellow === req.yellow && placed.red === req.red && placed.green === req.green && placed.blue === req.blue;
  }

  function refreshCraftingView() {
    const inv = getInventory();
    document.getElementById('invY').textContent = inv.yellow;
    document.getElementById('invR').textContent = inv.red;
    document.getElementById('invG').textContent = inv.green;
    document.getElementById('invB').textContent = inv.blue;

    Array.from(gridEl.children).forEach((cell, idx) => {
      const ore = gridState[idx];
      cell.innerHTML = ore ? `<span class="gem-icon" style="background:${COLOR_HEX[ore]}; width:16px; height:16px;"></span>` : '';
    });

    const valid = checkMatchesRecipe();
    outputSlot.textContent = valid ? '🔋 BATTERY' : 'EMPTY';
    takeBtn.disabled = !valid;
  }

  takeBtn.onclick = () => {
    if (!checkMatchesRecipe()) return;
    clearGrid(false);
    const inv = getInventory();
    inv.batteries += 1;
    playSound(760, 'triangle', 0.16, 0.08, 1140);
    refreshCraftingView();
    if (onCraftSuccess) onCraftSuccess();
  };

  function toggleCrafting() {
    const opening = modal.classList.contains('hidden');
    if (opening) {
      document.getElementById('craftRecipeVisual').innerHTML = renderRecipeGemsHTML(getRecipe());
      refreshCraftingView();
      modal.classList.remove('hidden');
    } else {
      clearGrid(true);
      modal.classList.add('hidden');
    }
  }

  document.getElementById('openCraftHudBtn').onclick = toggleCrafting;
  document.getElementById('closeCraftBtn').onclick = toggleCrafting;

  return { toggleCrafting, isOpen: () => !modal.classList.contains('hidden') };
}