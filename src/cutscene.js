import { playSound } from './audio.js';

const csCanvas = document.getElementById('cutsceneCanvas');
const cCtx = csCanvas.getContext('2d');

export function playMinecartCutscene(miners, stageNum, isExitingStage, onComplete) {
  csCanvas.classList.remove('hidden');
  playSound(120, 'sawtooth', 1.4, 0.06, 75);

  const w = csCanvas.width, h = csCanvas.height;
  const startTs = performance.now(), durationMs = 3000;
  const sparks = [], wallPillars = Array.from({ length: 14 }, (_, i) => i * 95);

  function frame(now) {
    const elapsed = now - startTs, progress = Math.min(1, elapsed / durationMs);
    cCtx.save();
    const bg = cCtx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, w * 0.7);
    bg.addColorStop(0, '#27272a'); bg.addColorStop(0.55, '#121215'); bg.addColorStop(1, '#040406');
    cCtx.fillStyle = bg; cCtx.fillRect(0, 0, w, h);

    const speed = isExitingStage ? 18 : Math.max(3, 18 * (1 - progress * 0.75));
    cCtx.fillStyle = '#1c1917';
    for (let i = 0; i < wallPillars.length; i++) {
      wallPillars[i] = (wallPillars[i] - speed + w + 200) % (w + 200) - 100;
      cCtx.fillRect(wallPillars[i], 0, 36, h);
    }

    const railY = h * 0.78;
    cCtx.fillStyle = '#a1a1aa'; cCtx.fillRect(0, railY + 6, w, 6);

    const cartX = w * 0.5, cartY = railY - 58 + Math.sin(elapsed * 0.04) * 3;
    miners.forEach((m, idx) => {
      const mx = cartX + (miners.length > 1 ? (idx === 0 ? -48 : 48) : 0), my = cartY - 12;
      cCtx.fillStyle = m.suitColor || '#ea580c'; cCtx.fillRect(mx - 28, my - 34, 56, 46);
      cCtx.fillStyle = '#fed7aa'; cCtx.fillRect(mx - 22, my - 72, 44, 38);
      cCtx.fillStyle = '#f59e0b'; cCtx.fillRect(mx - 26, my - 86, 52, 22);
      cCtx.fillStyle = '#09090b'; cCtx.fillRect(mx + 6, my - 58, 6, 8);
      cCtx.fillStyle = '#ffffff'; cCtx.font = '800 14px "JetBrains Mono"'; cCtx.textAlign = 'center';
      cCtx.fillText(m.name, mx, my - 102);
    });

    cCtx.fillStyle = '#3f3f46';
    cCtx.beginPath(); cCtx.moveTo(cartX - 135, cartY - 10); cCtx.lineTo(cartX + 135, cartY - 10); cCtx.lineTo(cartX + 110, cartY + 54); cCtx.lineTo(cartX - 110, cartY + 54); cCtx.closePath(); cCtx.fill();
    cCtx.strokeStyle = '#a1a1aa'; cCtx.lineWidth = 4; cCtx.stroke();

    if (Math.random() < 0.65) sparks.push({ x: cartX - 75, y: railY + 4, vx: -5 - Math.random() * 5, vy: -3 - Math.random() * 4, life: 20 });
    for (let i = sparks.length - 1; i >= 0; i--) {
      sparks[i].x += sparks[i].vx; sparks[i].y += sparks[i].vy; sparks[i].vy += 0.25;
      cCtx.fillStyle = '#fbbf24'; cCtx.fillRect(sparks[i].x, sparks[i].y, 5, 5);
      if (--sparks[i].life <= 0) sparks.splice(i, 1);
    }

    cCtx.fillStyle = '#000000'; cCtx.fillRect(0, 0, w, 50); cCtx.fillRect(0, h - 50, w, 50);
    cCtx.fillStyle = '#fbbf24'; cCtx.font = '800 14px "JetBrains Mono"'; cCtx.textAlign = 'center';
    cCtx.fillText(isExitingStage ? `CIRCUIT COMPLETE — DESCENDING TO DEPTH ${stageNum + 1}...` : `DESCENDING INTO DEPTH ${stageNum}...`, w / 2, 32);
    cCtx.restore();

    if (elapsed < durationMs) requestAnimationFrame(frame);
    else { csCanvas.classList.add('hidden'); if (onComplete) onComplete(); }
  }
  requestAnimationFrame(frame);
}