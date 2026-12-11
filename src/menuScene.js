export function startMenuScene() {
  const menuCanvas = document.getElementById('menuSceneCanvas');
  const mCtx = menuCanvas.getContext('2d');
  const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

  window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });

  function resize() {
    menuCanvas.width = window.innerWidth;
    menuCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  function renderMenu(time) {
    const w = menuCanvas.width;
    const h = menuCanvas.height;

    const bgGrad = mCtx.createRadialGradient(w * 0.5, h * 0.45, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bgGrad.addColorStop(0, '#161116');
    bgGrad.addColorStop(0.45, '#09080c');
    bgGrad.addColorStop(1, '#020203');
    mCtx.fillStyle = bgGrad;
    mCtx.fillRect(0, 0, w, h);

    // Jagged Subterranean Rock Pillars
    for (let i = 0; i < 12; i++) {
      const bx = w * (0.04 + i * 0.08);
      const by = h * (0.12 + Math.sin(i * 0.9) * 0.08);
      const rockGrad = mCtx.createLinearGradient(bx, by, bx + 95, by + 190);
      rockGrad.addColorStop(0, '#1f1d24');
      rockGrad.addColorStop(1, '#050507');
      mCtx.fillStyle = rockGrad;
      mCtx.fillRect(bx, by, 92, 170 + (i % 3) * 45);
    }

    // Lurking Dweller Silhouette with Cursor-Tracking White Eye Pupils
    const dwX = w * 0.21;
    const dwY = h * 0.44 + Math.sin(time * 0.0025) * 3;
    mCtx.save();
    mCtx.translate(dwX, dwY);

    const dwAura = mCtx.createRadialGradient(0, -20, 8, 0, -20, 135);
    dwAura.addColorStop(0, 'rgba(185, 28, 28, 0.35)');
    dwAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    mCtx.fillStyle = dwAura;
    mCtx.beginPath();
    mCtx.arc(0, -20, 135, 0, Math.PI * 2);
    mCtx.fill();

    // Tall Creepy Silhouette
    mCtx.fillStyle = '#050507';
    mCtx.fillRect(-20, -76, 40, 102);
    mCtx.fillRect(-28, -58, 8, 96);
    mCtx.fillRect(20, -58, 8, 96);
    mCtx.fillRect(-15, 26, 10, 68);
    mCtx.fillRect(5, 26, 10, 68);

    // Glowing Crimson Eye Sockets
    mCtx.fillStyle = '#ef4444';
    mCtx.shadowColor = '#ef4444';
    mCtx.shadowBlur = 18;
    mCtx.fillRect(-14, -58, 11, 6);
    mCtx.fillRect(3, -58, 11, 6);
    mCtx.shadowBlur = 0;

    // White Inner Eye Dots Tracking Mouse Cursor!
    const angle = Math.atan2(mouse.y - (dwY - 55), mouse.x - dwX);
    const pupilOffX = Math.cos(angle) * 3.2;
    const pupilOffY = Math.sin(angle) * 1.6;
    mCtx.fillStyle = '#ffffff';
    mCtx.fillRect(-10 + pupilOffX, -56.5 + pupilOffY, 3, 3);
    mCtx.fillRect(7 + pupilOffX, -56.5 + pupilOffY, 3, 3);
    mCtx.restore();

    // Two Foreground Miners Gazing into the Dark Cavern
    [{ x: w * 0.78, y: h * 0.76, scale: 1.2 }, { x: w * 0.85, y: h * 0.81, scale: 1.1 }].forEach((mp) => {
      mCtx.save();
      mCtx.translate(mp.x, mp.y);
      mCtx.scale(mp.scale, mp.scale);
      const glow = mCtx.createRadialGradient(0, -10, 5, 0, -10, 130);
      glow.addColorStop(0, 'rgba(251, 191, 36, 0.25)');
      glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      mCtx.fillStyle = glow;
      mCtx.beginPath(); mCtx.arc(0, -10, 130, 0, Math.PI * 2); mCtx.fill();

      mCtx.fillStyle = '#1c1917'; mCtx.fillRect(-18, -24, 36, 42);
      mCtx.fillStyle = '#ea580c'; mCtx.fillRect(-14, -6, 28, 22);
      mCtx.fillStyle = '#f59e0b'; mCtx.fillRect(-16, -28, 32, 20);
      mCtx.fillStyle = '#fef08a'; mCtx.fillRect(-14, -22, 8, 6);
      mCtx.restore();
    });

    if (!document.getElementById('lobby').classList.contains('hidden') || !document.getElementById('splashPlayWrap').classList.contains('hidden')) {
      requestAnimationFrame(renderMenu);
    }
  }
  requestAnimationFrame(renderMenu);
}