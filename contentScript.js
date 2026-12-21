(() => {
  'use strict';

  const DOUBLE_TAP_MS = 350;
  const MAX_TAP_DURATION_MS = 250;
  const SOUND_FILES = {
    pen: 'sounds/pen-click.mp3',
    pencil: 'sounds/pencil-scratch.mp3',
  };
  const SOUND_VOLUME = 0.7;

  const heldShiftCodes = new Set();
  const heldOtherKeys = new Set();
  const heldKeysPressedWithMeta = new Set();
  let shiftDownTime = null;
  let otherKeyPressed = false;
  let lastShiftTapTime = null;
  let audioCtx = null;
  const rawAudioPromises = {};
  const decodedBuffers = {};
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

  function getSoundUrl(key) {
    const file = SOUND_FILES[key];
    if (!file) {
      return null;
    }

    if (
      typeof chrome === 'undefined' ||
      !chrome?.runtime ||
      typeof chrome.runtime.getURL !== 'function'
    ) {
      return null;
    }

    try {
      return chrome.runtime.getURL(file);
    } catch {
      return null;
    }
  }

  function preloadSoundBytes(key) {
    if (rawAudioPromises[key]) {
      return rawAudioPromises[key];
    }

    const url = getSoundUrl(key);
    if (!url || typeof fetch !== 'function') {
      return Promise.resolve(null);
    }

    const pending = fetch(url)
      .then((response) => {
        if (!response || !response.ok) {
          return null;
        }
        return response.arrayBuffer();
      })
      .catch(() => null)
      .then((bytes) => {
        if (!bytes && rawAudioPromises[key] === pending) {
          delete rawAudioPromises[key];
        }
        return bytes;
      });

    rawAudioPromises[key] = pending;
    return pending;
  }

  function getDecodedBuffer(ctx, key) {
    if (decodedBuffers[key]) {
      return Promise.resolve(decodedBuffers[key]);
    }

    return preloadSoundBytes(key)
      .then((arrayBuffer) => {
        if (!arrayBuffer) {
          return null;
        }
        return ctx.decodeAudioData(arrayBuffer.slice(0));
      })
      .then((buffer) => {
        if (buffer) {
          decodedBuffers[key] = buffer;
        }
        return buffer || null;
      })
      .catch(() => null);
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

  function playSound(key) {
    withAudioContext((ctx) => {
      getDecodedBuffer(ctx, key)
        .then((buffer) => {
          if (!buffer) {
            return;
          }
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          const gain = ctx.createGain();
          gain.gain.value = SOUND_VOLUME;
          src.connect(gain).connect(ctx.destination);
          src.start(ctx.currentTime);
        })
        .catch(() => {});
    });
  }

  preloadSoundBytes('pen');
  preloadSoundBytes('pencil');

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
    playSound(isPencilNowActive ? 'pencil' : 'pen');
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

  function isVisibleElement(el) {
    if (!el || el.nodeType !== 1) {
      return false;
    }

    if (el.hidden || el.getAttribute('aria-hidden') === 'true') {
      return false;
    }

    const style = window.getComputedStyle(el);
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.opacity === '0' ||
      style.pointerEvents === 'none'
    ) {
      return false;
    }

    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function isEditableElement(el) {
    if (!el || el.nodeType !== 1) {
      return false;
    }

    const target = el.closest(
      'input, textarea, select, [contenteditable="true"], [contenteditable=""]'
    );
    if (!target || target.getAttribute('aria-hidden') === 'true') {
      return false;
    }

    const rect = target.getBoundingClientRect();
    return rect.width > 1 && rect.height > 1;
  }

  function hasOpenOverlayOrInput(eventTarget) {
    if (
      isEditableElement(eventTarget) ||
      isEditableElement(document.activeElement)
    ) {
      return true;
    }

    const rebusInputs = document.querySelectorAll(
      '[class*="rebus" i] input, input[class*="rebus" i]'
    );
    for (const input of rebusInputs) {
      if (isVisibleElement(input)) {
        return true;
      }
    }

    const overlays = document.querySelectorAll(
      '[role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="menu"], [class*="xwd__modal--body"], [class*="xwd__modal--content"], [class*="pz-moment__paused"], [class*="xwd__menu--open"]'
    );
    for (const overlay of overlays) {
      if (isVisibleElement(overlay)) {
        return true;
      }
    }

    const expandedTriggers = document.querySelectorAll(
      'button[aria-expanded="true"], [role="button"][aria-expanded="true"]'
    );
    for (const trigger of expandedTriggers) {
      if (isVisibleElement(trigger)) {
        return true;
      }
    }

    return false;
  }

  function isPauseCandidate(btn) {
    if (!btn || btn.nodeType !== 1) {
      return false;
    }

    if (
      btn.closest('[role="dialog"], [role="alertdialog"], [aria-modal="true"]')
    ) {
      return false;
    }

    if (btn.disabled || btn.getAttribute('aria-disabled') === 'true') {
      return false;
    }

    if (!isVisibleElement(btn)) {
      return false;
    }

    const labelText = [
      btn.getAttribute('aria-label') || '',
      btn.getAttribute('title') || '',
      btn.textContent || '',
    ].join(' ');
    if (/\b(resume|play|unpause|start)\b/i.test(labelText)) {
      return false;
    }

    return true;
  }

  function findPauseButton() {
    const selectors = [
      'button[aria-label*="pause" i]',
      '[role="button"][aria-label*="pause" i]',
      'button[title*="pause" i]',
      'button[class*="pause" i]',
      '[class*="timer" i] button',
    ];

    for (const selector of selectors) {
      const matches = document.querySelectorAll(selector);
      for (const el of matches) {
        if (isPauseCandidate(el)) {
          return el;
        }
      }
    }

    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
      if (!isPauseCandidate(btn)) {
        continue;
      }

      const ariaLabel = btn.getAttribute('aria-label') || '';
      const title = btn.getAttribute('title') || '';
      const text = btn.textContent || '';
      if (
        /\bpause\b/i.test(ariaLabel) ||
        /\bpause\b/i.test(title) ||
        /\bpause\b/i.test(text)
      ) {
        return btn;
      }

      const descendants = btn.querySelectorAll('[class]');
      for (const el of descendants) {
        if (/pause/i.test(getElementClassString(el))) {
          return btn;
        }
      }
    }

    return null;
  }

  function pausePuzzle() {
    const btn = findPauseButton();
    if (!btn) {
      console.debug('[xword+] Pause button not found on page');
      return false;
    }

    btn.click();
    return true;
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

  window.addEventListener('keydown', (e) => {
    if (
      e.key !== 'Escape' ||
      e.repeat ||
      e.isComposing ||
      e.defaultPrevented ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.shiftKey
    ) {
      return;
    }

    if (hasOpenOverlayOrInput(e.target)) {
      return;
    }

    if (pausePuzzle()) {
      e.preventDefault();
    }
  });
})();
