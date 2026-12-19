(() => {
  'use strict';

  const DOUBLE_TAP_MS = 350;
  const MAX_TAP_DURATION_MS = 250;

  const heldShiftCodes = new Set();
  const heldOtherKeys = new Set();
  const heldKeysPressedWithMeta = new Set();
  let shiftDownTime = null;
  let otherKeyPressed = false;
  let lastShiftTapTime = null;
  let audioCtx = null;
  let noiseBuffer = null;
  let scratchBuffer = null;
  let fallbackPencilActive = false;

  function getAudioContext() {
    if (audioCtx) {
      return audioCtx;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }

    try {
      audioCtx = new AudioCtx();
      return audioCtx;
    } catch {
      return null;
    }
  }

  function getNoiseBuffer(ctx) {
    if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
      return noiseBuffer;
    }

    const length = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buffer;
    return noiseBuffer;
  }

  function getScratchBuffer(ctx) {
    if (scratchBuffer && scratchBuffer.sampleRate === ctx.sampleRate) {
      return scratchBuffer;
    }

    const length = Math.floor(ctx.sampleRate * 0.15);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const grain = 0.55 + 0.45 * Math.sin(i * 0.09) * Math.cos(i * 0.037);
      data[i] = (Math.random() * 2 - 1) * grain;
    }
    scratchBuffer = buffer;
    return scratchBuffer;
  }

  function withAudioContext(fn) {
    const ctx = getAudioContext();
    if (!ctx) {
      return;
    }

    if (ctx.state === 'suspended') {
      try {
        const res = ctx.resume();
        if (res && typeof res.then === 'function') {
          res
            .then(() => {
              try {
                fn(ctx);
              } catch {
                // Ignore audio playback errors
              }
            })
            .catch(() => {});
          return;
        }
      } catch {
        return;
      }
    }

    try {
      fn(ctx);
    } catch {
      // Ignore audio playback errors
    }
  }

  function playPenClick() {
    withAudioContext((ctx) => {
      const now = ctx.currentTime;
      const noise = getNoiseBuffer(ctx);

      // Transient 1: initial small latch click + plastic body thump
      const src1 = ctx.createBufferSource();
      src1.buffer = noise;
      const filter1 = ctx.createBiquadFilter();
      filter1.type = 'bandpass';
      filter1.frequency.setValueAtTime(2800, now);
      filter1.Q.setValueAtTime(2.4, now);
      const gain1 = ctx.createGain();
      gain1.gain.setValueAtTime(0.001, now);
      gain1.gain.linearRampToValueAtTime(0.14, now + 0.001);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.01);
      src1.connect(filter1).connect(gain1).connect(ctx.destination);
      src1.start(now);
      src1.stop(now + 0.015);

      const thump = ctx.createOscillator();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(950, now);
      thump.frequency.exponentialRampToValueAtTime(420, now + 0.01);
      const thumpGain = ctx.createGain();
      thumpGain.gain.setValueAtTime(0.001, now);
      thumpGain.gain.linearRampToValueAtTime(0.06, now + 0.001);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.012);
      thump.connect(thumpGain).connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.015);

      // Transient 2: sharper main retractable pen click + snap
      const t2 = now + 0.022;
      const src2 = ctx.createBufferSource();
      src2.buffer = noise;
      const filter2 = ctx.createBiquadFilter();
      filter2.type = 'bandpass';
      filter2.frequency.setValueAtTime(4300, t2);
      filter2.Q.setValueAtTime(1.8, t2);
      const gain2 = ctx.createGain();
      gain2.gain.setValueAtTime(0.001, t2);
      gain2.gain.linearRampToValueAtTime(0.24, t2 + 0.001);
      gain2.gain.exponentialRampToValueAtTime(0.001, t2 + 0.014);
      src2.connect(filter2).connect(gain2).connect(ctx.destination);
      src2.start(t2);
      src2.stop(t2 + 0.02);

      const snap = ctx.createOscillator();
      snap.type = 'sine';
      snap.frequency.setValueAtTime(2500, t2);
      snap.frequency.exponentialRampToValueAtTime(1400, t2 + 0.012);
      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(0.001, t2);
      snapGain.gain.linearRampToValueAtTime(0.07, t2 + 0.001);
      snapGain.gain.exponentialRampToValueAtTime(0.001, t2 + 0.014);
      snap.connect(snapGain).connect(ctx.destination);
      snap.start(t2);
      snap.stop(t2 + 0.02);
    });
  }

  function playPencilScratch() {
    withAudioContext((ctx) => {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = getScratchBuffer(ctx);

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(1100, now);
      highpass.Q.setValueAtTime(0.7, now);

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.Q.setValueAtTime(1.5, now);
      bandpass.frequency.setValueAtTime(1900, now);
      bandpass.frequency.linearRampToValueAtTime(3300, now + 0.055);
      bandpass.frequency.linearRampToValueAtTime(2400, now + 0.12);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.015);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.055);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.095);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.125);

      src.connect(highpass).connect(bandpass).connect(gain).connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.135);
    });
  }

  function getExplicitPencilState(btn) {
    const ariaPressed = btn.getAttribute('aria-pressed');
    if (ariaPressed === 'true') return true;
    if (ariaPressed === 'false') return false;

    const ariaChecked = btn.getAttribute('aria-checked');
    if (ariaChecked === 'true') return true;
    if (ariaChecked === 'false') return false;

    const dataState = (btn.getAttribute('data-state') || '').toLowerCase();
    if (dataState === 'on' || dataState === 'active' || dataState === 'true') {
      return true;
    }
    if (
      dataState === 'off' ||
      dataState === 'inactive' ||
      dataState === 'false'
    ) {
      return false;
    }

    const dataActive = (btn.getAttribute('data-active') || '').toLowerCase();
    if (
      dataActive === 'on' ||
      dataActive === 'active' ||
      dataActive === 'true'
    ) {
      return true;
    }
    if (
      dataActive === 'off' ||
      dataActive === 'inactive' ||
      dataActive === 'false'
    ) {
      return false;
    }

    return null;
  }

  function getElementClassString(el) {
    return typeof el.className === 'string'
      ? el.className
      : el.getAttribute('class') || '';
  }

  function hasActivePencilClass(btn) {
    const activePattern = /(?:^|[\s_-])(active|selected|pressed)(?:$|[\s_-])/i;
    if (activePattern.test(getElementClassString(btn))) {
      return true;
    }

    const descendants = btn.querySelectorAll('[class]');
    for (const el of descendants) {
      if (activePattern.test(getElementClassString(el))) {
        return true;
      }
    }

    return false;
  }

  function playToggleSound(isPencilNowActive) {
    if (isPencilNowActive) {
      playPencilScratch();
    } else {
      playPenClick();
    }
  }

  function getKeyId(e) {
    return e.code || e.key;
  }

  function findPencilButton() {
    const selectors = [
      'button[aria-label*="pencil" i]',
      '[role="button"][aria-label*="pencil" i]',
      'button[class*="pencil" i]',
    ];

    for (const selector of selectors) {
      const match = document.querySelector(selector);
      if (match) {
        return match;
      }
    }

    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
      const ariaLabel = btn.getAttribute('aria-label') || '';
      const title = btn.getAttribute('title') || '';
      const text = btn.textContent || '';
      if (
        /pencil/i.test(ariaLabel) ||
        /pencil/i.test(title) ||
        /pencil/i.test(text)
      ) {
        return btn;
      }

      const descendants = btn.querySelectorAll('[class]');
      for (const el of descendants) {
        const className =
          typeof el.className === 'string'
            ? el.className
            : el.getAttribute('class') || '';
        if (/pencil/i.test(className)) {
          return btn;
        }
      }
    }

    return null;
  }

  function togglePencil() {
    const btn = findPencilButton();
    if (!btn) {
      console.debug('[xword+] Pencil button not found on page');
      return;
    }

    if (btn.disabled || btn.getAttribute('aria-disabled') === 'true') {
      return;
    }

    const explicitBefore = getExplicitPencilState(btn);
    const classBefore = hasActivePencilClass(btn);

    // Initialize/resume AudioContext synchronously inside the keyup gesture
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch {
        // Ignore resume errors
      }
    }

    const prevFocus = document.activeElement;
    btn.click();

    if (
      prevFocus &&
      prevFocus !== document.activeElement &&
      typeof prevFocus.focus === 'function'
    ) {
      prevFocus.focus();
    }

    function resolveAndPlay(attempt) {
      const currentBtn = btn.isConnected ? btn : findPencilButton();
      const explicitAfter = currentBtn
        ? getExplicitPencilState(currentBtn)
        : null;
      const classAfter = currentBtn ? hasActivePencilClass(currentBtn) : null;

      if (explicitAfter !== null) {
        if (
          explicitBefore !== null &&
          explicitAfter === explicitBefore &&
          attempt === 0
        ) {
          Promise.resolve().then(() => resolveAndPlay(1));
          return;
        }
        fallbackPencilActive = explicitAfter;
        playToggleSound(explicitAfter);
        return;
      }

      if (classAfter !== null && classAfter !== classBefore) {
        fallbackPencilActive = classAfter;
        playToggleSound(classAfter);
        return;
      }

      if (attempt === 0) {
        Promise.resolve().then(() => resolveAndPlay(1));
        return;
      }

      fallbackPencilActive = !fallbackPencilActive;
      playToggleSound(fallbackPencilActive);
    }

    resolveAndPlay(0);
  }

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Shift') {
        const code = e.code || 'Shift';
        if (e.repeat) {
          otherKeyPressed = true;
          lastShiftTapTime = null;
        } else if (
          heldShiftCodes.size === 0 &&
          !e.ctrlKey &&
          !e.altKey &&
          !e.metaKey &&
          heldOtherKeys.size === 0
        ) {
          heldShiftCodes.add(code);
          shiftDownTime = performance.now();
          otherKeyPressed = false;
        } else {
          heldShiftCodes.add(code);
          otherKeyPressed = true;
          lastShiftTapTime = null;
        }
      } else {
        const id = getKeyId(e);
        if (e.metaKey && e.key !== 'Meta' && !heldOtherKeys.has(id)) {
          heldKeysPressedWithMeta.add(id);
        }
        heldOtherKeys.add(id);
        otherKeyPressed = true;
        lastShiftTapTime = null;
      }
    },
    { capture: true }
  );

  window.addEventListener(
    'keyup',
    (e) => {
      if (e.key === 'Shift') {
        const code = e.code || 'Shift';
        heldShiftCodes.delete(code);
        if (heldShiftCodes.size === 0) {
          const now = performance.now();
          const isShortTap =
            shiftDownTime !== null && now - shiftDownTime <= MAX_TAP_DURATION_MS;
          if (!otherKeyPressed && isShortTap) {
            if (
              lastShiftTapTime !== null &&
              now - lastShiftTapTime <= DOUBLE_TAP_MS
            ) {
              lastShiftTapTime = null;
              togglePencil();
            } else {
              lastShiftTapTime = now;
            }
          } else {
            lastShiftTapTime = null;
          }
          shiftDownTime = null;
          otherKeyPressed = false;
        }
      } else {
        const id = getKeyId(e);
        heldOtherKeys.delete(id);
        heldKeysPressedWithMeta.delete(id);
        if (e.key === 'Meta') {
          for (const metaKeyId of heldKeysPressedWithMeta) {
            heldOtherKeys.delete(metaKeyId);
          }
          heldKeysPressedWithMeta.clear();
        }
      }
    },
    { capture: true }
  );

  window.addEventListener(
    'mousedown',
    () => {
      if (heldShiftCodes.size > 0) {
        otherKeyPressed = true;
        lastShiftTapTime = null;
      }
    },
    { capture: true }
  );

  window.addEventListener('blur', (e) => {
    if (e.target !== window) {
      return;
    }
    heldShiftCodes.clear();
    heldOtherKeys.clear();
    heldKeysPressedWithMeta.clear();
    shiftDownTime = null;
    otherKeyPressed = false;
    lastShiftTapTime = null;
  });
})();
