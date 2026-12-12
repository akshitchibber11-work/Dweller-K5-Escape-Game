let rafId = null;
let sceneMode = 'CHASE'; // 'CHASE' | 'STALK' | 'STOPPED'

export function setMenuSceneMode(nextMode) {
  sceneMode = nextMode;
  if (nextMode === 'STOPPED') {
    stopMenuScene();
  } else if (!rafId) {
    startMenuScene();
  }
}

export function stopMenuScene() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

export function startMenuScene() {
  const canvas = document.getElementById('menuSceneCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (rafId !== null) return;

  let t = 0;
  let bloodSplatterAlpha = 0;
  let bloodDrops = [];
  let pounceTriggered = false;
  let lastAct = 0;

  const pillars = Array.from({ length: 10 }, (_, i) => ({
    x: i * 240,
    w: 52 + (i % 3) * 26
  }));

  function drawPixelMiner(mx, groundY, suitColor, runPhase, isRunning, scale = 1, isDowned = false) {
    if (isDowned) {
      ctx.fillStyle = suitColor;
      ctx.fillRect(mx - 18 * scale, groundY - 10 * scale, 24 * scale, 10 * scale);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(mx + 6 * scale, groundY - 11 * scale, 11 * scale, 11 * scale);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(mx - 4 * scale, groundY - 2 * scale, 22 * scale, 4 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const bounce = isRunning ? Math.abs(Math.sin(runPhase)) * 5 * scale : 0;
    const my = groundY - bounce;

    const flicker = 0.9 + Math.sin(t * 11 + runPhase) * 0.1;
    const cone = ctx.createRadialGradient(mx + 22 * scale, my - 22 * scale, 4, mx + 75 * scale, my - 22 * scale, 145 * scale * flicker);
    cone.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
    cone.addColorStop(0.55, 'rgba(245, 158, 11, 0.10)');
    cone.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.arc(mx + 45 * scale, my - 22 * scale, 145 * scale * flicker, 0, Math.PI * 2);
    ctx.fill();

    // Small pixelated running legs
    const stride = isRunning ? Math.sin(runPhase) * 9 * scale : 0;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(mx - 7 * scale + stride, groundY - 12 * scale, 6 * scale, 12 * scale);
    ctx.fillRect(mx + 2 * scale - stride, groundY - 12 * scale, 6 * scale, 12 * scale);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(mx - 7 * scale + stride, groundY - 3 * scale, 7 * scale, 3 * scale);
    ctx.fillRect(mx + 2 * scale - stride, groundY - 3 * scale, 7 * scale, 3 * scale);

    // Torso & helmet
    ctx.fillStyle = suitColor;
    ctx.fillRect(mx - 10 * scale, my - 34 * scale, 20 * scale, 22 * scale);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(mx - 9 * scale, my - 48 * scale, 18 * scale, 13 * scale);

    // Visor + two dotted eyes
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(mx + 1 * scale, my - 45 * scale, 9 * scale, 6 * scale);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(mx + 3 * scale, my - 43 * scale, 2 * scale, 2 * scale);
    ctx.fillRect(mx + 7 * scale, my - 43 * scale, 2 * scale, 2 * scale);

    // Held lantern
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(mx + 12 * scale, my - 24 * scale, 6 * scale, 8 * scale);
  }

  function drawDweller(dwX, groundY, stridePhase, isRunning, isLunging = false) {
    const bounce = isRunning ? Math.abs(Math.cos(stridePhase)) * 8 : 0;
    const dwY = groundY - bounce - (isLunging ? 12 : 0);

    const glow = ctx.createRadialGradient(dwX, dwY - 56, 8, dwX, dwY - 56, 155);
    glow.addColorStop(0, 'rgba(220, 38, 38, 0.36)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(dwX, dwY - 56, 155, 0, Math.PI * 2);
    ctx.fill();

    const leg = isRunning ? Math.sin(stridePhase) * 18 : 0;
    ctx.strokeStyle = '#07070a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(dwX - 6, dwY - 34);
    ctx.lineTo(dwX + leg, groundY);
    ctx.moveTo(dwX + 6, dwY - 34);
    ctx.lineTo(dwX - leg, groundY);
    ctx.stroke();

    ctx.fillStyle = '#07070a';
    ctx.fillRect(dwX - 18, dwY - 102, 36, 70);

    const reach = isLunging ? 28 : (isRunning ? Math.cos(stridePhase) * 11 : 0);
    ctx.strokeStyle = '#07070a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(dwX + 10, dwY - 86);
    ctx.lineTo(dwX + 44 + reach, dwY - 60 + (isLunging ? 24 : 0));
    ctx.moveTo(dwX + 6, dwY - 78);
    ctx.lineTo(dwX + 38 - reach * 0.4, dwY - 48 + (isLunging ? 24 : 0));
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 18;
    ctx.fillRect(dwX + 2, dwY - 92, 9, 5);
    ctx.fillRect(dwX + 14, dwY - 92, 9, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(dwX + 6, dwY - 91, 3, 3);
    ctx.fillRect(dwX + 18, dwY - 91, 3, 3);
    ctx.shadowBlur = 0;
  }

  function frame() {
    if (sceneMode === 'STOPPED') {
      rafId = null;
      return;
    }

    if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }

    const w = canvas.width;
    const h = canvas.height;
    const groundY = Math.floor(h * 0.78);
    t += 0.05;

    ctx.fillStyle = '#050508';
    ctx.fillRect(0, 0, w, h);

    if (sceneMode === 'STALK') {
      for (let i = 0; i < pillars.length; i++) {
        ctx.fillStyle = '#0b0b10';
        ctx.fillRect((i * 210) % w, 0, 58, groundY);
      }
      ctx.fillStyle = '#0e0e14';
      ctx.fillRect(0, groundY, w, h - groundY);
      drawDweller(w * 0.22, groundY, 0, false, false);
      drawPixelMiner(w * 0.76, groundY, '#ea580c', 0, false, 1);
      drawPixelMiner(w * 0.83, groundY, '#9333ea', 0, false, 1);
      rafId = requestAnimationFrame(frame);
      return;
    }

    // 3-ACT CINEMATIC HORROR CHASE LOOP (21-second cycle: 7s per Act)
    const cycleSec = (t * 0.32) % 21;
    const act = cycleSec < 7 ? 1 : (cycleSec < 14 ? 2 : 3);
    const actProgress = (cycleSec % 7) / 7;

    if (act !== lastAct) {
      lastAct = act;
      if (act === 2) {
        pounceTriggered = false;
        bloodSplatterAlpha = 0;
      }
    }

    const scrollSpd = 6.2;
    for (const p of pillars) {
      p.x -= scrollSpd;
      if (p.x + p.w < -60) p.x = w + 120;
      ctx.fillStyle = '#0b0b10';
      ctx.fillRect(p.x, 0, p.w, groundY);
    }

    ctx.fillStyle = '#0e0e14';
    ctx.fillRect(0, groundY, w, h - groundY);
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, groundY, w, 4);

    if (act === 1) {
      // ACT 1: Dweller runs behind both miners across the screen
      const leadX = -80 + actProgress * (w + 340);
      drawPixelMiner(leadX, groundY, '#ea580c', t * 4.2, true, 1);
      drawPixelMiner(leadX - 72, groundY, '#9333ea', t * 4.2 + 1.5, true, 1);
      drawDweller(leadX - 185 + Math.sin(t * 2.2) * 14, groundY, t * 3.8, true, false);
    } else if (act === 2) {
      // ACT 2:
      // Phase A (0 -> 0.36): Dweller catches trailing purple miner at killSpotX
      // Phase B (0.36 -> 1.0): Blood splatter triggers on screen & Dweller IMMEDIATELY resumes running after orange miner off-screen!
      const killSpotX = w * 0.34;
      const frontX = w * 0.44 + actProgress * (w * 0.72); // Orange miner runs to right edge (w * 1.16)
      drawPixelMiner(frontX, groundY, '#ea580c', t * 4.8, true, 1, false);

      if (actProgress < 0.36) {
        const sub = actProgress / 0.36;
        const victimX = w * 0.16 + sub * (killSpotX - w * 0.16);
        const dwX = w * 0.02 + sub * (killSpotX - 24 - w * 0.02);
        drawPixelMiner(victimX, groundY, '#9333ea', t * 4.6, true, 1, false);
        drawDweller(dwX, groundY, t * 4.4, true, false);
      } else {
        if (!pounceTriggered) {
          pounceTriggered = true;
          bloodSplatterAlpha = 0.75;
          bloodDrops = Array.from({ length: 15 }, () => ({
            x: w * (0.22 + Math.random() * 0.56),
            y: h * (0.16 + Math.random() * 0.56),
            r: 6 + Math.random() * 14,
            vy: 0.45 + Math.random() * 1.1
          }));
        }
        // Downed purple miner remains on floor while Dweller sprints immediately after orange miner off the right edge
        const chaseSub = (actProgress - 0.36) / 0.64;
        const dwChaseX = killSpotX + chaseSub * (w * 1.08 - killSpotX);
        drawPixelMiner(killSpotX, groundY, '#9333ea', 0, false, 1, true);
        drawDweller(dwChaseX, groundY, t * 4.9, true, chaseSub < 0.08);
      }
    } else {
      // ACT 3: Miner rides minecart escaping while Dweller runs aggressively behind the minecart
      ctx.fillStyle = '#52525b';
      ctx.fillRect(0, groundY - 3, w, 3);

      const cartX = -60 + actProgress * (w + 320);
      const dwX = cartX - 135 + Math.sin(t * 2.6) * 12;

      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(cartX - 24, groundY - 24, 48, 18);
      ctx.strokeStyle = '#a1a1aa';
      ctx.lineWidth = 2;
      ctx.strokeRect(cartX - 24, groundY - 24, 48, 18);
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(cartX - 14, groundY - 5, 5, 0, Math.PI * 2);
      ctx.arc(cartX + 14, groundY - 5, 5, 0, Math.PI * 2);
      ctx.fill();

      drawPixelMiner(cartX, groundY - 12, '#ea580c', 0, false, 0.92, false);
      drawDweller(dwX, groundY, t * 4.3, true, false);
    }

    if (bloodSplatterAlpha > 0.01) {
      ctx.fillStyle = `rgba(220, 38, 38, ${bloodSplatterAlpha})`;
      for (const b of bloodDrops) {
        b.y += b.vy;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      bloodSplatterAlpha *= 0.972;
    }

    const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(5, 5, 8, 0.82)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);
}