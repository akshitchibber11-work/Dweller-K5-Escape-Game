let rafId = null;
let sceneMode = 'CHASE'; // 'CHASE' (Home Hero) | 'STALK' (Disclaimer/Lobby) | 'STOPPED' (In-Game)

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
  let lastAct = 0;

  const pillars = Array.from({ length: 10 }, (_, i) => ({
    x: i * 240,
    w: 52 + (i % 3) * 26
  }));

  function drawPixelMiner(mx, groundY, suitColor, runPhase, isRunning, scale = 1) {
    const bounce = isRunning ? Math.abs(Math.sin(runPhase)) * 5 * scale : 0;
    const my = groundY - bounce;

    // Lantern cone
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
    const dwY = groundY - bounce - (isLunging ? 16 : 0);

    const glow = ctx.createRadialGradient(dwX, dwY - 56, 8, dwX, dwY - 56, 145);
    glow.addColorStop(0, 'rgba(220, 38, 38, 0.32)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(dwX, dwY - 56, 145, 0, Math.PI * 2);
    ctx.fill();

    // Long shadow legs
    const leg = isRunning ? Math.sin(stridePhase) * 18 : 0;
    ctx.strokeStyle = '#07070a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(dwX - 6, dwY - 34);
    ctx.lineTo(dwX + leg, groundY);
    ctx.moveTo(dwX + 6, dwY - 34);
    ctx.lineTo(dwX - leg, groundY);
    ctx.stroke();

    // Tall hunched pitch-black body
    ctx.fillStyle = '#07070a';
    ctx.fillRect(dwX - 18, dwY - 102, 36, 70);

    // Reaching clawed arms
    const reach = isLunging ? 26 : (isRunning ? Math.cos(stridePhase) * 10 : 0);
    ctx.strokeStyle = '#07070a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(dwX + 10, dwY - 86);
    ctx.lineTo(dwX + 42 + reach, dwY - 62 + (isLunging ? 18 : 0));
    ctx.moveTo(dwX + 6, dwY - 78);
    ctx.lineTo(dwX + 36 - reach * 0.5, dwY - 50 + (isLunging ? 18 : 0));
    ctx.stroke();

    // Glowing crimson eyes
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

    // Calm STALK mode (used once PLAY is clicked so Disclaimer/Lobby stays calm & clean)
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

    // 3-ACT CINEMATIC HORROR CHASE LOOP (21-second full cycle: 7s per Act)
    const cycleSec = (t * 0.32) % 21;
    const act = cycleSec < 7 ? 1 : (cycleSec < 14 ? 2 : 3);
    const actProgress = (cycleSec % 7) / 7; // 0.0 -> 1.0

    if (act !== lastAct) {
      lastAct = act;
      if (act === 2) bloodSplatterAlpha = 0;
    }

    const scrollSpd = act === 3 && actProgress > 0.55 ? 1.5 : 5.8;
    for (const p of pillars) {
      p.x -= scrollSpd;
      if (p.x + p.w < -60) p.x = w + 120;
      ctx.fillStyle = '#0b0b10';
      ctx.fillRect(p.x, 0, p.w, groundY);
    }

    // Cavern ground + minecart rails in Act 3
    ctx.fillStyle = '#0e0e14';
    ctx.fillRect(0, groundY, w, h - groundY);
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, groundY, w, 4);

    if (act === 1) {
      // ACT 1: Aggressive Dweller chasing 2 panicked miners across the entire screen
      const leadX = -80 + actProgress * (w + 340);
      drawPixelMiner(leadX, groundY, '#ea580c', t * 4.2, true, 1);
      drawPixelMiner(leadX - 72, groundY, '#9333ea', t * 4.2 + 1.5, true, 1);
      drawDweller(leadX - 185 + Math.sin(t * 2.2) * 14, groundY, t * 3.8, true, false);
    } else if (act === 2) {
      // ACT 2: Dweller pounces on trailing miner (quick non-aggressive blood splatter) while front miner keeps sprinting!
      const frontX = w * 0.25 + actProgress * (w * 0.85);
      drawPixelMiner(frontX, groundY, '#ea580c', t * 4.6, true, 1);

      const victimX = w * 0.16 + Math.min(actProgress, 0.42) * (w * 0.55);
      if (actProgress < 0.42) {
        drawPixelMiner(victimX, groundY, '#9333ea', t * 4.4 + 1.2, true, 1);
        drawDweller(victimX - 95 + actProgress * 140, groundY, t * 4.1, true, false);
      } else {
        // Trigger subtle screen blood splatter once upon pounce
        if (actProgress < 0.46 && bloodSplatterAlpha <= 0.05) {
          bloodSplatterAlpha = 0.42;
          bloodDrops = Array.from({ length: 9 }, () => ({
            x: w * (0.28 + Math.random() * 0.44),
            y: h * (0.22 + Math.random() * 0.48),
            r: 4 + Math.random() * 9
          }));
        }
        drawDweller(victimX, groundY, t * 2.5, false, true);
      }
    } else {
      // ACT 3: Surviving miner jumps into a minecart and escapes while Dweller stops & watches!
      ctx.fillStyle = '#52525b';
      ctx.fillRect(0, groundY - 3, w, 3);

      const stopX = w * 0.46;
      const cartX = w * 0.12 + actProgress * (w * 1.05);
      const dwX = Math.min(stopX, cartX - 155);
      const dwStillRunning = dwX < stopX - 2;

      // Minecart body & spinning wheels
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

      // Miner riding inside the minecart
      drawPixelMiner(cartX, groundY - 12, '#ea580c', 0, false, 0.92);

      // Dweller runs until stopX, then stands still watching the miner escape
      drawDweller(dwX, groundY, t * 3.8, dwStillRunning, false);
    }

    // Quick subtle crimson lens splatter from Act 2 pounce
    if (bloodSplatterAlpha > 0.01) {
      ctx.fillStyle = `rgba(185, 28, 28, ${bloodSplatterAlpha})`;
      for (const b of bloodDrops) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }
      bloodSplatterAlpha *= 0.965;
    }

    // Edge vignette
    const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(5, 5, 8, 0.82)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);
}