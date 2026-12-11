export function initMobileControls(keys, onPressR, onPressF, onPressE) {
  const zone = document.getElementById('touchJoystickZone');
  const knob = document.getElementById('touchJoyKnob');
  let activeId = null;

  zone.addEventListener('touchstart', (e) => { e.preventDefault(); activeId = e.changedTouches[0].identifier; updateStick(e.changedTouches[0]); }, { passive: false });
  zone.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === activeId) updateStick(t); }, { passive: false });

  function resetStick() {
    activeId = null; knob.style.transform = 'translate(0px, 0px)';
    keys['KeyW'] = false; keys['KeyS'] = false; keys['KeyA'] = false; keys['KeyD'] = false;
  }
  zone.addEventListener('touchend', resetStick);
  zone.addEventListener('touchcancel', resetStick);

  function updateStick(touch) {
    const rect = zone.getBoundingClientRect();
    const dx = Math.max(-32, Math.min(32, touch.clientX - (rect.left + rect.width / 2)));
    const dy = Math.max(-32, Math.min(32, touch.clientY - (rect.top + rect.height / 2)));
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    keys['KeyA'] = dx < -10; keys['KeyD'] = dx > 10; keys['KeyW'] = dy < -10; keys['KeyS'] = dy > 10;
  }

  document.getElementById('mBtnCraft').onclick = onPressR;
  document.getElementById('mBtnFlare').onclick = onPressF;
  document.getElementById('mBtnUse').onclick = onPressE;
}