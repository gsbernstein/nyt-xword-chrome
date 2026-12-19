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

    const prevFocus = document.activeElement;
    btn.click();

    if (
      prevFocus &&
      prevFocus !== document.activeElement &&
      typeof prevFocus.focus === 'function'
    ) {
      prevFocus.focus();
    }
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
