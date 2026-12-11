const PAGES = [
  {
    title: 'PAGE 1: TORCH & DWELLER RADAR',
    caption: 'Your lantern drains slowly. Watch the corner grey minimap and red V-arrows—when Dweller K5 approaches, drop a Flare [F] or run!',
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#09090b'; ctx.fillRect(0, 0, w, h);
      const g = ctx.createRadialGradient(170, 120, 10, 170, 120, 90);
      g.addColorStop(0, 'rgba(251, 191, 36, 0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(170, 120, 90, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ea580c'; ctx.fillRect(158, 110, 24, 24);
      ctx.fillStyle = '#18181b'; ctx.fillRect(390, 70, 40, 82);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(398, 86, 9, 4); ctx.fillRect(415, 86, 9, 4);
    }
  },
  {
    title: 'PAGE 2: COLOR-CODED BATTERY RECIPE',
    caption: 'Check the colored gems in the top HUD bar. Walk into stone walls to mine Yellow, Red, Green, and Blue ores.',
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#09090b'; ctx.fillRect(0, 0, w, h);
      ['#facc15', '#f43f5e', '#4ade80', '#38bdf8'].forEach((col, i) => {
        const bx = 110 + i * 95;
        ctx.fillStyle = '#a8a29e'; ctx.fillRect(bx, 80, 54, 54);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(bx + 27, 107, 12, 0, Math.PI * 2); ctx.fill();
      });
    }
  },
  {
    title: 'PAGE 3: 3×3 CRAFTING GRID [R]',
    caption: 'Press [R] to open the 3×3 crafting table, place the matching colored ores into the grid, and craft a Battery.',
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#09090b'; ctx.fillRect(0, 0, w, h);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { ctx.strokeStyle = '#fbbf24'; ctx.strokeRect(180 + c * 40, 56 + r * 40, 34, 34); }
      ctx.fillStyle = '#facc15'; ctx.fillRect(189, 65, 16, 16);
      ctx.fillStyle = '#f43f5e'; ctx.fillRect(229, 105, 16, 16);
      ctx.fillStyle = '#4ade80'; ctx.fillRect(355, 96, 46, 34);
    }
  },
  {
    title: 'PAGE 4: WIRE NODE TOWERS & ESCAPE',
    caption: 'Walk to each Node Tower and press [E] to apply your Battery. Once all nodes glow cyan, board the Minecart [E]!',
    draw: (ctx, w, h) => {
      ctx.fillStyle = '#09090b'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(160, 115); ctx.lineTo(390, 115); ctx.stroke();
      ctx.fillStyle = '#27272a'; ctx.fillRect(145, 90, 30, 50);
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(160, 84, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f3f46'; ctx.fillRect(370, 100, 54, 28);
    }
  }
];

export function initFlipbook() {
  const modal = document.getElementById('flipbookModal');
  const canvas = document.getElementById('flipbookCanvas');
  const ctx = canvas.getContext('2d');
  let pageIdx = 0;

  function renderPage() {
    const p = PAGES[pageIdx];
    document.getElementById('bookPageIndicator').textContent = `PAGE ${pageIdx + 1} / ${PAGES.length}`;
    document.getElementById('flipbookCaption').textContent = p.caption;
    p.draw(ctx, canvas.width, canvas.height);
    ctx.fillStyle = '#fbbf24'; ctx.font = '800 13px "JetBrains Mono"'; ctx.textAlign = 'center';
    ctx.fillText(p.title, canvas.width / 2, 26);
  }

  document.getElementById('openGuideBtn').onclick = () => { pageIdx = 0; renderPage(); modal.classList.remove('hidden'); };
  document.getElementById('bookPrevBtn').onclick = () => { pageIdx = (pageIdx - 1 + PAGES.length) % PAGES.length; renderPage(); };
  document.getElementById('bookNextBtn').onclick = () => { pageIdx = (pageIdx + 1) % PAGES.length; renderPage(); };
  document.getElementById('bookCloseBtn').onclick = () => modal.classList.add('hidden');
}