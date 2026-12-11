import { playJumpscareAudio } from './audio.js';

const jumpscareCanvas = document.getElementById('jumpscareCanvas');
const jCtx = jumpscareCanvas.getContext('2d');
let jumpscareActive = false;

export function triggerDwellerJumpscare(victimSuitColor, onComplete) {
  if (jumpscareActive) { if (onComplete) onComplete(); return; }
  jumpscareActive = true;
  jumpscareCanvas.classList.remove('hidden');
  playJumpscareAudio();

  const w = jumpscareCanvas.width;
  const h = jumpscareCanvas.height;
  const startTs = performance.now();
  const durationMs = 2100;
  const suitCol = victimSuitColor || '#9333ea';

  const splatters = Array.from({ length: 65 }, () => ({
    x: Math.random() * w, y: Math.random() * h,
    r: 8 + Math.random() * 34, dripLen: 15 + Math.random() * 95,
    dripSpeed: 2.5 + Math.random() * 6.5, delay: Math.random() * 600
  }));

  function frame(now) {
    const elapsed = now - startTs;
    const progress = Math.min(1, elapsed / durationMs);
    const lunge = 0.72 + Math.pow(progress, 0.35) * 0.42;

    jCtx.save();
    jCtx.clearRect(0, 0, w, h);

    // Intense Horror Strobe Flash
    const strobe = Math.floor(elapsed / 42) % 2 === 0;
    jCtx.fillStyle = strobe ? '#050406' : '#290609';
    jCtx.fillRect(0, 0, w, h);

    jCtx.translate(w / 2 + (Math.random() - 0.5) * 34, h / 2 + (Math.random() - 0.5) * 34);
    jCtx.scale(lunge, lunge);

    // Towering Hooded Dweller Silhouette
    const bodyGrad = jCtx.createLinearGradient(0, -250, 0, 260);
    bodyGrad.addColorStop(0, '#1f1f23');
    bodyGrad.addColorStop(0.5, '#0e0e12');
    bodyGrad.addColorStop(1, '#030304');
    jCtx.fillStyle = bodyGrad;
    jCtx.strokeStyle = '#3f3f46';
    jCtx.lineWidth = 4;

    jCtx.beginPath();
    jCtx.moveTo(-210, -245); jCtx.lineTo(225, -245);
    jCtx.lineTo(235, -75); jCtx.lineTo(355, -25); jCtx.lineTo(340, 245); jCtx.lineTo(255, 245); jCtx.lineTo(245, 45);
    jCtx.lineTo(205, 245); jCtx.lineTo(-215, 245);
    jCtx.lineTo(-245, 35); jCtx.lineTo(-255, 245); jCtx.lineTo(-345, 245); jCtx.lineTo(-335, -45); jCtx.lineTo(-220, -85);
    jCtx.closePath();
    jCtx.fill();
    jCtx.stroke();

    // Wide Open Cavernous Maw
    const jawOpen = Math.sin(progress * Math.PI) * 35;
    jCtx.fillStyle = '#020203';
    jCtx.fillRect(-175, -25, 345, 220 + jawOpen);
    jCtx.strokeStyle = '#991b1b';
    jCtx.strokeRect(-175, -25, 345, 220 + jawOpen);

    // Victim Miner (in Player's Chosen Suit Color!) Being Pulled Inside the Maw!
    const pullDepth = Math.min(1, progress * 1.35);
    const minerScale = Math.max(0.25, 1.15 - pullDepth * 0.75);
    const minerY = 135 - pullDepth * 65;

    jCtx.save();
    jCtx.translate((Math.random() - 0.5) * 10, minerY);
    jCtx.scale(minerScale, minerScale);
    jCtx.fillStyle = suitCol;
    jCtx.fillRect(-34, -20, 68, 56);
    jCtx.fillStyle = '#fed7aa';
    jCtx.fillRect(-24, -56, 48, 36);
    jCtx.fillStyle = '#f59e0b';
    jCtx.fillRect(-28, -72, 56, 20);
    // Panicked Eyes
    jCtx.fillStyle = '#000000';
    jCtx.fillRect(-14, -42, 8, 10);
    jCtx.fillRect(6, -42, 8, 10);
    jCtx.restore();

    // Jagged Upper & Lower Teeth Closing Around the Maw
    jCtx.fillStyle = '#e4e4e7';
    const biteClamp = progress > 0.72 ? (progress - 0.72) * 140 : 0;
    [-155, -105, -45, 15, 75, 130].forEach((tx, idx) => {
      const len = (idx % 2 === 0 ? 58 : 42) + biteClamp;
      jCtx.beginPath(); jCtx.moveTo(tx - 18, -25); jCtx.lineTo(tx + 18, -25); jCtx.lineTo(tx, -25 + len); jCtx.closePath(); jCtx.fill();
    });
    const lowerJawY = 195 + jawOpen - biteClamp;
    [-145, -90, -35, 20, 80, 135].forEach((tx, idx) => {
      const len = (idx % 2 === 1 ? 62 : 44) + biteClamp;
      jCtx.beginPath(); jCtx.moveTo(tx - 18, lowerJawY); jCtx.lineTo(tx + 18, lowerJawY); jCtx.lineTo(tx, lowerJawY - len); jCtx.closePath(); jCtx.fill();
    });

    // Piercing Red Eyes + White Pupils
    jCtx.shadowColor = '#ef4444'; jCtx.shadowBlur = 32; jCtx.fillStyle = '#ef4444';
    jCtx.beginPath(); jCtx.ellipse(-88, -125, 46, 18, -0.08, 0, Math.PI * 2); jCtx.fill();
    jCtx.beginPath(); jCtx.ellipse(82, -121, 46, 18, 0.08, 0, Math.PI * 2); jCtx.fill();
    jCtx.fillStyle = '#ffffff';
    jCtx.beginPath(); jCtx.ellipse(-88, -125, 12, 6, 0, 0, Math.PI * 2); jCtx.ellipse(82, -121, 12, 6, 0, 0, Math.PI * 2); jCtx.fill();
    jCtx.shadowBlur = 0;
    jCtx.restore();

    // Randomized Blood Splatter Over Screen
    for (const sp of splatters) {
      if (elapsed < sp.delay) continue;
      const dripY = sp.y + ((elapsed - sp.delay) / 1000) * sp.dripSpeed * 28;
      jCtx.fillStyle = 'rgba(185, 28, 28, 0.88)';
      jCtx.beginPath(); jCtx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); jCtx.fill();
      jCtx.fillStyle = 'rgba(220, 38, 38, 0.92)';
      jCtx.fillRect(sp.x - sp.r * 0.28, sp.y, sp.r * 0.56, Math.min(sp.dripLen, dripY - sp.y));
    }

    if (elapsed < durationMs) requestAnimationFrame(frame);
    else { jumpscareActive = false; jumpscareCanvas.classList.add('hidden'); if (onComplete) onComplete(); }
  }
  requestAnimationFrame(frame);
}