const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

export function playSound(freq, type, dur, vol = 0.06, endFreq = null) {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), audioCtx.currentTime + dur);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + dur);
}

export function playJumpscareAudio() {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const now = audioCtx.currentTime;
  const sub = audioCtx.createOscillator();
  const subGain = audioCtx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(95, now);
  sub.frequency.exponentialRampToValueAtTime(20, now + 1.5);
  subGain.gain.setValueAtTime(0.32, now);
  subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
  sub.connect(subGain);
  subGain.connect(audioCtx.destination);
  sub.start(now);
  sub.stop(now + 1.55);

  [390, 560, 810, 1140].forEach((freq, idx) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = idx % 2 === 0 ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.linearRampToValueAtTime(freq * 1.42, now + 0.35);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.38, now + 1.9);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 1.9);
  });
}