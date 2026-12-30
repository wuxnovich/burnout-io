// ===== Мобильное управление: джойстик + движение по экрану =====
(function () {
  const isTouch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  const joystick = document.getElementById('joystick');
  const knob = joystick ? joystick.querySelector('.joy-knob') : null;
  const dashBtn = document.getElementById('dashBtn');

  const state = {
    joyPointerId: null,
    joyX: 0,
    joyY: 0,
    joyActive: false,
    fieldPointerId: null,
    fieldOriginX: 0,
    fieldOriginY: 0,
    fieldX: 0,
    fieldY: 0,
    fieldActive: false,
    dashRequested: false
  };

  const DEAD_ZONE = 0.18;  // мёртвая зона джойстика
  const FIELD_DEAD_ZONE = 6;  // сдвиг пальца, после которого фишка едет

  // 'joystick' — только джойстик, 'tap' — только касание экрана.
  function controlMode() {
    try {
      if (typeof window.getGameState === 'function') return window.getGameState().controls;
    } catch (e) {}
    return 'joystick';
  }

  function setKnob(dx, dy) {
    if (!knob) return;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  function joyCenter() {
    const rect = joystick.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  // Предел сдвига ручки зависит от размера джойстика на экране.
  function joyMax() {
    const rect = joystick.getBoundingClientRect();
    const knobRadius = knob ? knob.getBoundingClientRect().width / 2 : 0;
    return Math.max(24, rect.width / 2 - knobRadius * 0.85);
  }

  function updateJoystick(clientX, clientY) {
    const c = joyCenter();
    const max = joyMax();
    let dx = clientX - c.x;
    let dy = clientY - c.y;
    const d = Math.hypot(dx, dy);
    if (d > max) {
      dx = dx / d * max;
      dy = dy / d * max;
    }
    setKnob(dx, dy);
    const nx = dx / max;
    const ny = dy / max;
    const len = Math.hypot(nx, ny);
    if (len < DEAD_ZONE) {
      state.joyX = 0; state.joyY = 0; state.joyActive = false;
      return;
    }
    state.joyX = nx / len;
    state.joyY = ny / len;
    state.joyActive = true;
  }

  function releaseJoystick() {
    state.joyPointerId = null;
    state.joyActive = false;
    state.joyX = 0;
    state.joyY = 0;
    setKnob(0, 0);
  }

  if (joystick) {
    joystick.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (controlMode() !== 'joystick') return;
      state.joyPointerId = e.pointerId;
      try { joystick.setPointerCapture(e.pointerId); } catch (err) {}
      updateJoystick(e.clientX, e.clientY);
    });
    joystick.addEventListener('pointermove', e => {
      if (state.joyPointerId !== e.pointerId) return;
      e.preventDefault();
      updateJoystick(e.clientX, e.clientY);
    });
    const end = e => {
      if (state.joyPointerId !== e.pointerId) return;
      releaseJoystick();
    };
    joystick.addEventListener('pointerup', end);
    joystick.addEventListener('pointercancel', end);
    joystick.addEventListener('lostpointercapture', end);
  }

  // Движение по экрану: касание в любом месте становится центром,
  // а сдвиг пальца в сторону задаёт направление (как плавающий джойстик).
  // Так не нужно водить пальцем по всему экрану.
  function isUiTarget(el) {
    return !!(el && el.closest && el.closest(
      '#dashBtn, #joystick, #ingameSettingsIcon, #mainMenu, #pauseModal, ' +
      '#settingsModal, #rulesModal, #resultModal, #cosmeticsModal, #mpRegionModal, #rotateOverlay'
    ));
  }

  window.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    if (controlMode() !== 'tap') return;
    if (state.fieldPointerId !== null) return;
    if (isUiTarget(e.target)) return;
    state.fieldPointerId = e.pointerId;
    state.fieldOriginX = e.clientX;
    state.fieldOriginY = e.clientY;
    state.fieldX = e.clientX;
    state.fieldY = e.clientY;
    state.fieldActive = true;
  }, { passive: true });

  window.addEventListener('pointermove', e => {
    if (e.pointerId !== state.fieldPointerId) return;
    state.fieldX = e.clientX;
    state.fieldY = e.clientY;
  }, { passive: true });

  const endField = e => {
    if (e.pointerId !== state.fieldPointerId) return;
    state.fieldPointerId = null;
    state.fieldActive = false;
  };
  window.addEventListener('pointerup', endField);
  window.addEventListener('pointercancel', endField);

  if (dashBtn) {
    dashBtn.addEventListener('pointerdown', e => {
      e.preventDefault();
      state.dashRequested = true;
      dashBtn.classList.add('pressed');
    });
    const clear = () => dashBtn.classList.remove('pressed');
    dashBtn.addEventListener('pointerup', clear);
    dashBtn.addEventListener('pointercancel', clear);
    dashBtn.addEventListener('pointerleave', clear);
  }

  // ---- Публичный интерфейс для game.js ----
  window.getTouchMove = function () {
    const mode = controlMode();
    if (mode === 'joystick' && state.joyActive) {
      return { x: state.joyX, y: state.joyY, active: true };
    }
    if (mode === 'tap' && state.fieldActive) {
      const dx = state.fieldX - state.fieldOriginX;
      const dy = state.fieldY - state.fieldOriginY;
      const d = Math.hypot(dx, dy);
      if (d > FIELD_DEAD_ZONE) {
        return { x: dx / d, y: dy / d, active: true };
      }
    }
    return { x: 0, y: 0, active: false };
  };

  window.consumeDashRequest = function () {
    const v = state.dashRequested;
    state.dashRequested = false;
    return v;
  };

  // ---- Горизонтальная ориентация ----
  let landscapeLockTried = false;

  function tryLockLandscape() {
    if (!isTouch || landscapeLockTried) return;
    landscapeLockTried = true;
    try {
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        const p = screen.orientation.lock('landscape');
        if (p && p.catch) p.catch(() => {});
      }
    } catch (e) {}
  }

  function isPortrait() {
    return window.innerHeight > window.innerWidth;
  }

  // В вертикальном положении игра закрыта экраном "Поверните телефон".
  // Поэтому ставим матч на паузу, чтобы игрок не сгорел вслепую.
  function handleOrientation() {
    if (!isTouch || !isPortrait()) return;
    try {
      if (typeof window.getGameState === 'function') {
        const s = window.getGameState();
        if (s.running && !s.paused && !s.gameEnded && typeof window.openPauseMenu === 'function') {
          window.openPauseMenu();
        }
      }
    } catch (e) {}
  }

  if (isTouch) {
    document.addEventListener('pointerdown', tryLockLandscape, { once: true });
    window.addEventListener('orientationchange', () => setTimeout(handleOrientation, 250));
    window.addEventListener('resize', handleOrientation);
  }

  // Показываем джойстик только во время игры и только на сенсорном экране.
  function syncUI() {
    if (!isTouch) return;
    let show = false;
    let joyMode = true;
    try {
      if (typeof window.getGameState === 'function') {
        const s = window.getGameState();
        joyMode = s.controls === 'joystick';
        show = !!(s.running && !s.paused && !s.gameEnded && s.started && (s.controls === 'joystick' || s.controls === 'tap'));
      }
    } catch (e) {
      show = false;
    }
    // В режиме «Касание экрана» джойстик не нужен.
    if (joystick) joystick.classList.toggle('visible', show && joyMode);
    if (dashBtn) dashBtn.classList.toggle('visible', show);
    if (!show) {
      releaseJoystick();
      state.fieldPointerId = null;
      state.fieldActive = false;
      state.dashRequested = false;
    }
  }

  if (isTouch) {
    syncUI();
    setInterval(syncUI, 250);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        releaseJoystick();
        state.fieldActive = false;
        state.fieldPointerId = null;
      }
    });
  } else {
    if (joystick) joystick.classList.remove('visible');
    if (dashBtn) dashBtn.classList.remove('visible');
  }
})();
